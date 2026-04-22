import prisma from '../lib/prisma';
import { ActivityType } from '@prisma/client';

export class ActivityService {
  /**
   * Lấy danh sách activity log của 1 task
   */
  static async getLogs(workspaceId: string, taskId: string) {
    // Basic task check
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!task) throw new Error('Task không tồn tại.');

    return await prisma.activityLog.findMany({
      where: { task_id: taskId, workspace_id: workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true } }
      },
      orderBy: { created_at: 'desc' }
    });
  }
}
