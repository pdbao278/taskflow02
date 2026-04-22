import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';

/**
 * Role-based access control middleware.
 * Check if the authenticated user has the required role in their workspace.
 * Must be used AFTER authMiddleware.
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Chưa đăng nhập.' });
      return;
    }

    if (!req.workspace) {
      res.status(403).json({ success: false, error: 'Bạn chưa thuộc workspace nào.' });
      return;
    }

    const userRole = req.workspace.role as Role;

    if (!allowedRoles.includes(userRole)) {
      res.status(403).json({ success: false, error: 'Không có quyền truy cập.' });
      return;
    }

    next();
  };
}
