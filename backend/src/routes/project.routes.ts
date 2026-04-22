import { Router, Request, Response, NextFunction } from 'express';
import { ProjectService } from '../services/project.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { Role } from '@prisma/client';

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

// GET /api/projects
router.get('/', handle(async (req, res) => {
  const projects = await ProjectService.getProjects(ws(req));
  res.json({ success: true, data: projects });
}));

// GET /api/projects/:id
router.get('/:id', handle(async (req, res) => {
  const p = await ProjectService.getProjectById(ws(req), String(req.params.id));
  res.json({ success: true, data: p });
}));

// POST /api/projects (Admin/Manager)
router.post('/', requireRole(Role.ADMIN, Role.MANAGER), handle(async (req, res) => {
  const p = await ProjectService.createProject(ws(req), req.body);
  res.status(201).json({ success: true, data: p });
}));

// PATCH /api/projects/:id — edit name/desc/color
router.patch('/:id', requireRole(Role.ADMIN, Role.MANAGER), handle(async (req, res) => {
  const p = await ProjectService.updateProject(ws(req), String(req.params.id), req.body);
  res.json({ success: true, data: p });
}));

// PATCH /api/projects/:id/archive — toggle archive (FR-03)
router.patch('/:id/archive', requireRole(Role.ADMIN, Role.MANAGER), handle(async (req, res) => {
  const p = await ProjectService.toggleArchive(ws(req), String(req.params.id));
  res.json({ success: true, data: p });
}));

// DELETE /api/projects/:id — soft delete (NFR-07)
router.delete('/:id', requireRole(Role.ADMIN, Role.MANAGER), handle(async (req, res) => {
  await ProjectService.deleteProject(ws(req), String(req.params.id));
  res.json({ success: true });
}));

export default router;
