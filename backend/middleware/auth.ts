import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { serverEnv } from '../config/env.ts';
import { isDatabaseConnected } from '../config/db.ts';
import { PermissionKey, UserModel, UserRole } from '../models/index.ts';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyScopeAll: boolean;
  companyIds: string[];
  permissions: Record<PermissionKey, boolean>;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, serverEnv.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: serverEnv.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function requireDatabase(_req: Request, res: Response, next: NextFunction): void {
  if (!isDatabaseConnected()) {
    res.status(503).json({
      error:
        'MongoDB is not connected yet. Set MONGODB_URI in backend/.env or environment secrets and restart the server.',
    });
    return;
  }
  next();
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is missing.' });
    return;
  }

  try {
    const payload = jwt.verify(token, serverEnv.jwtSecret, {
      algorithms: ['HS256'],
    }) as { sub?: string };

    if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    const user = await UserModel.findById(payload.sub).lean<{
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
      role: UserRole;
      companyScopeAll: boolean;
      companyIds: mongoose.Types.ObjectId[];
      permissions: Record<PermissionKey, boolean>;
    }>();

    if (!user) {
      res.status(401).json({ error: 'Account no longer exists.' });
      return;
    }

    req.authUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      companyScopeAll: Boolean(user.companyScopeAll),
      companyIds: (user.companyIds || []).map((id) => id.toString()),
      permissions: user.permissions,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requirePermission(permission: PermissionKey) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.authUser.role === 'super_admin' || req.authUser.permissions?.[permission]) {
      next();
      return;
    }
    res.status(403).json({ error: `Missing required permission: ${permission}.` });
  };
}

export function canAccessCompany(user: AuthUser, companyId: string): boolean {
  if (user.role === 'super_admin' || user.companyScopeAll) {
    return true;
  }
  return user.companyIds.includes(companyId);
}
