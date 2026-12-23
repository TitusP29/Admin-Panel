import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { AuditLogModel, UserModel } from '../models/index.ts';
import { hashPassword, verifyPassword } from '../utils/crypto.ts';
import { authRateLimiter } from '../middleware/security.ts';
import { requireAuth, requireDatabase, signAccessToken } from '../middleware/auth.ts';

export const authRouter = Router();

const setupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180),
  password: z.string().min(12).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(1).max(128),
});

authRouter.get('/status', requireDatabase, async (_req: Request, res: Response) => {
  const count = await UserModel.countDocuments();
  res.json({ setupRequired: count === 0 });
});

/**
 * One-time bootstrap endpoint to create the very first Super Administrator.
 * Locks itself permanently once at least one user exists in MongoDB.
 */
authRouter.post(
  '/setup',
  authRateLimiter,
  requireDatabase,
  async (req: Request, res: Response) => {
    const existingCount = await UserModel.countDocuments();
    if (existingCount > 0) {
      res.status(409).json({
        error: 'Initial setup is already complete. Please sign in instead.',
      });
      return;
    }

    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Provide a valid name, email, and password (minimum 12 characters).',
      });
      return;
    }

    const { name, email, password } = parsed.data;
    const passwordHash = hashPassword(password);

    const admin = await UserModel.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'super_admin',
      companyScopeAll: true,
      companyIds: [],
      permissions: {
        edit_content: true,
        publish_live: true,
        manage_seo: true,
        manage_backups: true,
        deploy_code: true,
        manage_users: true,
        view_security: true,
      },
      mfaEnabled: false,
    });

    await AuditLogModel.create({
      actorId: admin._id,
      actorName: admin.name,
      actorRole: admin.role,
      companyName: 'Platform Auth',
      category: 'access',
      action: 'Initial Super Admin created',
      summary: `Bootstrapped primary administrator account (${admin.email}).`,
    });

    const token = signAccessToken(admin._id.toString(), 'super_admin');
    res.status(201).json({
      token,
      user: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        companyScopeAll: true,
        companyIds: [],
        permissions: admin.permissions,
      },
    });
  }
);

authRouter.post(
  '/login',
  authRateLimiter,
  requireDatabase,
  async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and password are required.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const user = await UserModel.findOne({ email }).select('+passwordHash');

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    user.lastActiveAt = new Date();
    await user.save();

    const token = signAccessToken(user._id.toString(), user.role);
    res.json({
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        companyScopeAll: user.companyScopeAll,
        companyIds: (user.companyIds || []).map((id: unknown) => String(id)),
        permissions: user.permissions,
      },
    });
  }
);

authRouter.get('/me', requireDatabase, requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.authUser });
});
