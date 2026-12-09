import type { NextFunction, Request, Response } from 'express';
import { RoleSchema, type UserRole } from '../types/domain.js';

declare global {
  namespace Express {
    interface Request {
      userRole?: UserRole;
      actorName?: string;
    }
  }
}

export function attachRoleContext(req: Request, _res: Response, next: NextFunction): void {
  const headerRole = req.header('x-resq-role');
  const parsed = RoleSchema.safeParse(headerRole);
  req.userRole = parsed.success ? parsed.data : 'Emergency Coordinator';
  req.actorName = req.header('x-resq-user')?.trim() || req.userRole;
  next();
}

export function requireRoles(allowed: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const role = req.userRole || 'Viewer';
    if (!allowed.includes(role)) {
      res.status(403).json({
        error: `Access denied for role "${role}". Required role: ${allowed.join(', ')}.`,
      });
      return;
    }
    next();
  };
}
