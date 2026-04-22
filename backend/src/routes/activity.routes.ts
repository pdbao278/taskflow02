import { Router, Request, Response, NextFunction } from 'express';
import { ActivityService } from '../services/activity.service';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();
router.use(authMiddleware);

// GET /api/tasks/:id/activities
router.get('/:id/activities', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.workspace) throw new Error('Bạn cần tham gia một workspace.');
    const workspaceId = req.workspace.workspaceId;
    const taskId = req.params.id as string;
    
    const logs = await ActivityService.getLogs(workspaceId, taskId);
    
    res.status(200).json({ success: true, data: logs });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export default router;
