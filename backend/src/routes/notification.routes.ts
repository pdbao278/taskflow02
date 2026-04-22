import { Router, Request, Response, NextFunction } from 'express';
import { NotificationService } from '../services/notification.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

const ws = (req: Request) => {
  if (!req.workspace) throw { status: 403, message: 'Cần tham gia workspace.' };
  return req.workspace.workspaceId;
};
const handle = (fn: (req: Request, res: Response) => Promise<any>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await fn(req, res); }
    catch (err: any) { res.status(err.status || 500).json({ success: false, error: err.message }); }
  };

// GET /api/notifications
router.get('/', handle(async (req, res) => {
  const page = parseInt(req.query.page as string) || 1;
  const data = await NotificationService.getNotifications(ws(req), req.user!.id, page);
  res.json({ success: true, data });
}));

// GET /api/notifications/count — polling endpoint (FR-09)
// MUST be before /:id
router.get('/count', handle(async (req, res) => {
  const data = await NotificationService.getUnreadCount(ws(req), req.user!.id);
  res.json({ success: true, data });
}));

// PATCH /api/notifications/read-all
// MUST be before /:id to avoid conflict
router.patch('/read-all', handle(async (req, res) => {
  await NotificationService.markAllAsRead(ws(req), req.user!.id);
  res.json({ success: true });
}));

// PATCH /api/notifications/:id/read
router.patch('/:id/read', handle(async (req, res) => {
  await NotificationService.markAsRead(ws(req), String(req.params.id), req.user!.id);
  res.json({ success: true });
}));

// PATCH /api/notifications/:id/unread
router.patch('/:id/unread', handle(async (req, res) => {
  await NotificationService.markAsUnread(ws(req), String(req.params.id), req.user!.id);
  res.json({ success: true });
}));

export default router;
