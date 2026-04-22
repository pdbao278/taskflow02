import { Router, Request, Response, NextFunction } from 'express';
import { MemberService } from '../services/member.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { Role } from '@prisma/client';

const router = Router();

// ==========================================
// PUBLIC INVITE ROUTES (/api/invites)
// Mounted separately in app.ts, but handled here for convenience
// ==========================================
export const invitePublicRouter = Router();

invitePublicRouter.get('/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.params.token as string;
    const info = await MemberService.getInviteInfo(token);
    res.status(200).json({ success: true, data: info });
  } catch (error: any) {
    res.status(404).json({ success: false, error: error.message });
  }
});

// Protect accept endpoint
invitePublicRouter.use('/:token/accept', authMiddleware);
invitePublicRouter.post('/:token/accept', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.params.token as string;
    const userId = req.user!.id;
    const email = req.user!.email;

    await MemberService.acceptInvite(token, userId, email);
    res.status(200).json({ success: true, data: { message: 'Gia nhập workspace thành công.' } });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// ==========================================
// PROTECTED WORKSPACE MEMBER ROUTES (/api/workspaces/:wid/members)
// ==========================================
router.use('/:wid/members', authMiddleware);

// GET ALL MEMBERS
router.get('/:wid/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const wid = req.params.wid as string;
    // Basic isolation check
    if (req.workspace?.workspaceId !== wid) {
      throw new Error('Bạn không có quyền truy cập workspace này.');
    }

    const members = await MemberService.getMembers(wid);
    res.status(200).json({ success: true, data: members });
  } catch (error: any) {
    res.status(403).json({ success: false, error: error.message });
  }
});

// INVITE NEW MEMBER (ADMIN ONLY)
router.post('/:wid/members/invite', requireRole(Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const wid = req.params.wid as string;
    const { email, role } = req.body;
    if (!email || !role) {
      throw new Error('Thiếu email hoặc role.');
    }
    if (role === Role.ADMIN) {
      throw new Error('Không thể mời quyền ADMIN. Chỉ có thể mời ROLE MANAGER hoặc MEMBER.');
    }

    const result = await MemberService.inviteMember(
      wid,
      email,
      role,
      req.user!.id,
      req.user!.name
    );

    res.status(201).json({ success: true, data: result });
  } catch (error: any) {
    // 409 for existing member or pending invite
    if (error.message.includes('đã là thành viên') || error.message.includes('lời mời chờ')) {
      res.status(409).json({ success: false, error: error.message });
      return;
    }
    res.status(400).json({ success: false, error: error.message });
  }
});

// CHANGE ROLE (ADMIN ONLY)
router.patch('/:wid/members/:userId/role', requireRole(Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const wid = req.params.wid as string;
    const userId = req.params.userId as string;
    const { role } = req.body;
    await MemberService.changeRole(wid, userId, role);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// REMOVE MEMBER (ADMIN ONLY)
router.delete('/:wid/members/:userId', requireRole(Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const wid = req.params.wid as string;
    const userId = req.params.userId as string;
    await MemberService.removeMember(wid, userId, req.user!.id);
    res.status(200).json({ success: true });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export default router;
