import { Router, Request, Response, NextFunction } from 'express';
import { WorkspaceService } from '../services/workspace.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { Role } from '@prisma/client';

const router = Router();

router.use(authMiddleware);

// CREATE (Onboarding)
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name } = req.body;
    const userId = req.user!.id;

    const workspace = await WorkspaceService.createWorkspace(name, userId);
    
    res.status(201).json({
      success: true,
      data: workspace
    });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// GET ALL WORKSPACES
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const workspaces = await WorkspaceService.getUserWorkspaces(userId);
    res.status(200).json({
      success: true,
      data: workspaces
    });
  } catch (error: any) {
    next(error);
  }
});

// GET CURRENT INFO
router.get('/current', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace?.workspaceId;
    if (!workspaceId) {
      res.status(403).json({ success: false, error: 'Chưa có workspace. Cần onboarding.' });
      return;
    }

    const info = await WorkspaceService.getCurrentWorkspaceInfo(workspaceId, req.user!.id);
    
    res.status(200).json({
      success: true,
      data: info
    });
  } catch (error: any) {
    next(error);
  }
});

// PATCH CURRENT NAME (ADMIN ONLY)
router.patch('/current', requireRole(Role.ADMIN), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const workspaceId = req.workspace!.workspaceId;
    const { name } = req.body;
    
    await WorkspaceService.updateWorkspaceName(workspaceId, name);

    res.status(200).json({
      success: true,
      data: { id: workspaceId, name }
    });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export default router;
