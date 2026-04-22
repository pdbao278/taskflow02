import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { AuthUser, WorkspaceContext } from '../types';

/**
 * JWT authentication middleware.
 * Reads access_token from httpOnly cookie, verifies it,
 * and attaches user + workspace context to req.
 */
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.access_token;

    if (!token) {
      res.status(401).json({ success: false, error: 'Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.' });
      return;
    }

    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET not configured');
    }

    const decoded = jwt.verify(token, secret) as { userId: string; email: string; name: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      res.status(401).json({ success: false, error: 'Người dùng không tồn tại.' });
      return;
    }

    req.user = user as AuthUser;

    // Attach workspace context if user has a workspace membership
    const requestedWorkspaceId = req.headers['x-workspace-id'] as string;
    
    let membership;
    if (requestedWorkspaceId) {
      membership = await prisma.workspaceMember.findFirst({
        where: { user_id: user.id, workspace_id: requestedWorkspaceId },
        select: { workspace_id: true, role: true },
      });
    }

    if (!membership) {
      membership = await prisma.workspaceMember.findFirst({
        where: { user_id: user.id },
        select: { workspace_id: true, role: true },
        orderBy: { joined_at: 'desc' },
      });
    }

    if (membership) {
      req.workspace = {
        workspaceId: membership.workspace_id,
        role: membership.role,
      } as WorkspaceContext;
    }

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ success: false, error: 'Token đã hết hạn.' });
      return;
    }
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ success: false, error: 'Token không hợp lệ.' });
      return;
    }
    next(error);
  }
}
