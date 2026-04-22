import { Router, Request, Response, NextFunction } from 'express';
import { ReportService } from '../services/report.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { Role } from '@prisma/client';

const router = Router();
router.use(authMiddleware);
router.use(requireRole(Role.ADMIN, Role.MANAGER));

const ws = (req: Request) => {
  if (!req.workspace) throw { status: 403, message: 'Cần tham gia workspace.' };
  return req.workspace.workspaceId;
};
const handle = (fn: (req: Request, res: Response) => Promise<any>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try { await fn(req, res); }
    catch (err: any) { res.status(err.status || 500).json({ success: false, error: err.message }); }
  };

// GET /api/reports/weekly-completion
router.get('/weekly-completion', handle(async (req, res) => {
  const data = await ReportService.getWeeklyCompletion(ws(req));
  res.json({ success: true, data });
}));

// GET /api/reports/member-stats
router.get('/member-stats', handle(async (req, res) => {
  const data = await ReportService.getMemberStats(ws(req));
  res.json({ success: true, data });
}));

export default router;
