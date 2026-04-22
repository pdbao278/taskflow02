import { Router, Request, Response, NextFunction } from 'express';
import { TaskService } from '../services/task.service';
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
    catch (err: any) {
      const status = err.status || 500;
      const message = err.message || 'Đã có lỗi xảy ra từ máy chủ.';
      res.status(status).json({ success: false, error: message });
    }
  };

// POST /api/tasks — tạo task (FR-04)
router.post('/', handle(async (req, res) => {
  const workspaceId = ws(req);
  const task = await TaskService.createTask(workspaceId, req.user!.id, req.body);
  res.status(201).json({ success: true, data: task });
}));

// GET /api/tasks/my-tasks — việc của tôi (FR-07, US-03)
// MUST be before /:id route
router.get('/my-tasks', handle(async (req, res) => {
  const workspaceId = ws(req);
  const tasks = await TaskService.getMyTasks(
    workspaceId,
    req.user!.id,
    req.query.status as string | undefined
  );
  res.json({ success: true, data: tasks });
}));

// GET /api/tasks/trash — việc đã xoá mềm (US-07)
// MUST be before /:id route
router.get('/trash', requireRole(Role.ADMIN), handle(async (req, res) => {
  const workspaceId = ws(req);
  const tasks = await TaskService.getTrashedTasks(workspaceId, req.workspace!.role);
  res.json({ success: true, data: tasks });
}));

// GET /api/tasks — list with filters (FR-08)
router.get('/', handle(async (req, res) => {
  const workspaceId = ws(req);
  const { projectId, assigneeId, status, priority, search } = req.query as Record<string, string>;
  const tasks = await TaskService.getTasks(workspaceId, { projectId, assigneeId, status, priority, search });
  res.json({ success: true, data: tasks });
}));

// GET /api/tasks/:id — chi tiết
router.get('/:id', handle(async (req, res) => {
  const workspaceId = ws(req);
  const task = await TaskService.getTaskById(workspaceId, String(req.params.id));
  res.json({ success: true, data: task });
}));

// PATCH /api/tasks/:id — edit fields (FR-04)
router.patch('/:id', handle(async (req, res) => {
  const workspaceId = ws(req);
  const task = await TaskService.updateTask(
    workspaceId,
    String(req.params.id),
    req.user!.id,
    req.workspace!.role,
    req.body
  );
  res.json({ success: true, data: task });
}));

// PATCH /api/tasks/:id/status — đổi status (FR-05, US-02)
router.patch('/:id/status', handle(async (req, res) => {
  const workspaceId = ws(req);
  const { status } = req.body;
  const task = await TaskService.updateTaskStatus(
    workspaceId,
    String(req.params.id),
    req.user!.id,
    req.workspace!.role,
    status
  );
  res.json({ success: true, data: task });
}));

// PATCH /api/tasks/:id/restore — restore task (US-07)
router.patch('/:id/restore', requireRole(Role.ADMIN), handle(async (req, res) => {
  const workspaceId = ws(req);
  const task = await TaskService.restoreTask(workspaceId, String(req.params.id), req.user!.id, req.workspace!.role);
  res.json({ success: true, data: task });
}));

// DELETE /api/tasks/:id — soft delete (Manager/Admin)
router.delete('/:id', requireRole(Role.MANAGER, Role.ADMIN), handle(async (req, res) => {
  const workspaceId = ws(req);
  await TaskService.deleteTask(workspaceId, String(req.params.id), req.user!.id, req.workspace!.role);
  res.json({ success: true });
}));

export default router;
