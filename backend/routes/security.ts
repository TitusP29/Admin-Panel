import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  AuditLogModel,
  SecurityAlertModel,
  UserModel,
} from '../models/index.ts';
import { hashPassword } from '../utils/crypto.ts';
import {
  canAccessCompany,
  requireAuth,
  requireDatabase,
  requirePermission,
} from '../middleware/auth.ts';

export const securityRouter = Router();

securityRouter.use(requireDatabase, requireAuth);

const alertStateSchema = z.object({
  state: z.enum(['open', 'acknowledged', 'resolved']),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180),
  password: z.string().min(12).max(128),
  role: z.enum(['operations', 'content_editor', 'client_viewer']),
  companyScopeAll: z.boolean().default(false),
  companyIds: z.array(z.string()).default([]),
});

securityRouter.get(
  '/alerts',
  requirePermission('view_security'),
  async (req: Request, res: Response) => {
    const user = req.authUser!;
    const filter =
      user.role === 'super_admin' || user.companyScopeAll
        ? {}
        : { companyId: { $in: user.companyIds.filter((id) => mongoose.isValidObjectId(id)) } };

    const alerts = await SecurityAlertModel.find(filter)
      .sort({ detectedAt: -1 })
      .limit(100)
      .lean();
    res.json({ alerts });
  }
);

securityRouter.patch(
  '/alerts/:id',
  requirePermission('view_security'),
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }

    const parsed = alertStateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid alert state.' });
      return;
    }

    const alert = await SecurityAlertModel.findById(id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }

    if (!canAccessCompany(req.authUser!, alert.companyId.toString())) {
      res.status(403).json({ error: 'Access denied for this company alert.' });
      return;
    }

    alert.state = parsed.data.state;
    alert.resolvedAt = parsed.data.state === 'resolved' ? new Date() : null;
    await alert.save();

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyId: alert.companyId,
      companyName: 'Security Center',
      category: 'security',
      action: `Marked alert ${parsed.data.state}`,
      summary: alert.title,
    });

    res.json({ alert });
  }
);

securityRouter.get('/audit-logs', async (req: Request, res: Response) => {
  const user = req.authUser!;
  const filter =
    user.role === 'super_admin' || user.companyScopeAll
      ? {}
      : { companyId: { $in: user.companyIds.filter((id) => mongoose.isValidObjectId(id)) } };

  const logs = await AuditLogModel.find(filter)
    .sort({ timestamp: -1 })
    .limit(200)
    .lean();

  res.json({ logs });
});

securityRouter.get(
  '/users',
  requirePermission('manage_users'),
  async (_req: Request, res: Response) => {
    const users = await UserModel.find({}).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ users });
  }
);

securityRouter.post(
  '/users',
  requirePermission('manage_users'),
  async (req: Request, res: Response) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();
    const exists = await UserModel.exists({ email });
    if (exists) {
      res.status(409).json({ error: 'A user with that email already exists.' });
      return;
    }

    const validIds = data.companyIds.filter((cid) => mongoose.isValidObjectId(cid));
    const permissions =
      data.role === 'operations'
        ? {
            edit_content: true,
            publish_live: true,
            manage_seo: true,
            manage_backups: true,
            deploy_code: true,
            manage_users: false,
            view_security: true,
          }
        : data.role === 'content_editor'
          ? {
              edit_content: true,
              publish_live: false,
              manage_seo: true,
              manage_backups: false,
              deploy_code: false,
              manage_users: false,
              view_security: false,
            }
          : {
              edit_content: false,
              publish_live: false,
              manage_seo: false,
              manage_backups: false,
              deploy_code: false,
              manage_users: false,
              view_security: false,
            };

    const user = await UserModel.create({
      name: data.name,
      email,
      passwordHash: hashPassword(data.password),
      role: data.role,
      companyScopeAll: data.companyScopeAll,
      companyIds: data.companyScopeAll ? [] : validIds,
      permissions,
    });

    await AuditLogModel.create({
      actorId: req.authUser!.id,
      actorName: req.authUser!.name,
      actorRole: req.authUser!.role,
      companyName: 'Platform RBAC',
      category: 'access',
      action: 'Created platform user',
      summary: `Provisioned ${data.role} account for ${email}.`,
    });

    const safeUser = await UserModel.findById(user._id).lean();
    res.status(201).json({ user: safeUser });
  }
);
