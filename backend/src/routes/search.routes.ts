import { Router, Request, Response, NextFunction } from 'express';
import { SearchService } from '../services/search.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

const handle = (fn: (req: Request, res: Response) => Promise<any>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await fn(req, res); }
    catch (err: any) { res.status(err.status || 500).json({ success: false, error: err.message }); }
  };

// GET /api/search?q=xxx&limit=10
router.get('/', handle(async (req, res) => {
  if (!req.workspace) {
    return res.status(403).json({ success: false, error: 'Cần tham gia workspace.' });
  }
  const q = req.query.q as string;
  const limit = parseInt(req.query.limit as string) || 10;

  const data = await SearchService.searchTasks(
    req.workspace.workspaceId,
    req.user!.id,
    req.workspace.role,
    q,
    Math.min(limit, 10) // cap at 10 per PRD FR-12
  );
  res.json({ success: true, data });
}));

export default router;
