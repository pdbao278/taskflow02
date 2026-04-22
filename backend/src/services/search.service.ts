import prisma from '../lib/prisma';
import { Role } from '@prisma/client';

export class SearchService {
  /**
   * GET /api/search?q={query}&limit=10 (FR-12)
   * Permission: Member thấy task của mình; Manager/Admin thấy tất cả
   */
  static async searchTasks(
    workspaceId: string,
    userId: string,
    userRole: string,
    query: string,
    limit = 10
  ) {
    if (!query?.trim()) return { tasks: [], total: 0 };

    const where: any = {
      workspace_id: workspaceId,
      deleted_at: null,
      title: { contains: query.trim(), mode: 'insensitive' }
    };

    // Member: chỉ thấy task của mình
    if (userRole === Role.MEMBER) {
      where.assignee_id = userId;
    }

    const tasks = await prisma.task.findMany({
      where,
      take: limit,
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        project: { select: { id: true, name: true, color: true } },
        assignee: { select: { id: true, name: true } },
      },
      orderBy: { updated_at: 'desc' }
    });

    return { tasks, total: tasks.length };
  }
}
