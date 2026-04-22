import { Router, Request, Response, NextFunction } from 'express';
import { CommentService } from '../services/comment.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router({ mergeParams: true });
router.use(authMiddleware);

const handle = (fn: (req: Request, res: Response) => Promise<any>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await fn(req, res); }
    catch (err: any) { res.status(err.status || 500).json({ success: false, error: err.message }); }
  };

// GET /api/tasks/:id/comments
router.get('/:taskId/comments', handle(async (req, res) => {
  if (!req.workspace) return res.status(403).json({ success: false, error: 'Cần tham gia workspace.' });
  const comments = await CommentService.getComments(req.workspace.workspaceId, req.params.taskId as string);
  res.json({ success: true, data: comments });
}));

// POST /api/tasks/:id/comments
router.post('/:taskId/comments', handle(async (req, res) => {
  if (!req.workspace) return res.status(403).json({ success: false, error: 'Cần tham gia workspace.' });
  const comment = await CommentService.createComment(
    req.workspace.workspaceId,
    req.params.taskId as string,
    req.user!.id,
    req.body.content
  );
  res.status(201).json({ success: true, data: comment });
}));

export default router;
