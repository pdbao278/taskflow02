import prisma from '../lib/prisma';
import { ActivityType, NotificationType, Role } from '@prisma/client';
import { logActivity } from '../lib/activity-logger';
import { sanitize, sanitizeRichText } from '../lib/sanitize';

type TaskFilters = {
  projectId?: string;
  assigneeId?: string;
  status?: string;
  priority?: string;
  search?: string;
};

export class TaskService {
  /**
   * Tạo task mới (FR-04, US-01)
   * Auto log CREATED, trigger ASSIGNED notification
   */
  static async createTask(
    workspaceId: string,
    creatorId: string,
    data: {
      projectId: string;
      title: string;
      description?: string;
      priority?: string;
      assigneeId?: string;
      dueDate?: string;
    }
  ) {
    const cleanTitle = data.title ? sanitize(data.title).trim() : '';
    if (!cleanTitle) {
      throw { status: 400, message: 'Tiêu đề task không được để trống hoặc chứa nội dung không hợp lệ.' };
    }
    if (cleanTitle.length > 200) {
      throw { status: 422, message: 'Tiêu đề không quá 200 ký tự.' };
    }
    if (data.description && data.description.length > 5000) {
      throw { status: 422, message: 'Mô tả không quá 5000 ký tự.' };
    }

    // Check project exists and not archived/deleted
    const project = await prisma.project.findFirst({
      where: { id: data.projectId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!project) throw { status: 404, message: 'Dự án không tồn tại.' };
    if (project.archived_at) {
      throw { status: 400, message: 'Không thể tạo task trong dự án đã lưu trữ.' };
    }

    const task = await prisma.task.create({
      data: {
        workspace_id: workspaceId,
        project_id: data.projectId,
        title: cleanTitle,
        description: data.description ? sanitizeRichText(data.description) : null,
        status: 'TODO',
        priority: (data.priority as any) || 'MEDIUM',
        assignee_id: data.assigneeId || null,
        due_date: data.dueDate ? new Date(data.dueDate) : null,
        created_by: creatorId,
      },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true, color: true } },
        creator: { select: { id: true, name: true } },
      }
    });

    // Activity: CREATED
    await logActivity(prisma, {
      workspaceId, taskId: task.id, userId: creatorId,
      type: ActivityType.CREATED,
    });

    // Notification: ASSIGNED
    if (task.assignee_id && task.assignee_id !== creatorId) {
      const creator = await prisma.user.findUnique({ where: { id: creatorId }, select: { name: true } });
      await prisma.notification.create({
        data: {
          workspace_id: workspaceId,
          user_id: task.assignee_id,
          type: NotificationType.ASSIGNED,
          reference_id: task.id,
          message: `${creator?.name ?? 'Ai đó'} đã assign task "${task.title}" cho bạn.`,
        }
      });
    }

    return task;
  }

  /**
   * GET /tasks — list with filters (FR-04, FR-08)
   * Filters: projectId, assigneeId, status, priority, search
   */
  static async getTasks(workspaceId: string, filters: TaskFilters) {
    const where: any = { workspace_id: workspaceId, deleted_at: null };

    if (filters.projectId) where.project_id = filters.projectId;
    if (filters.assigneeId === 'unassigned') where.assignee_id = null;
    else if (filters.assigneeId) where.assignee_id = filters.assigneeId;
    if (filters.status) where.status = filters.status;
    if (filters.priority) where.priority = filters.priority;
    if (filters.search) where.title = { contains: filters.search, mode: 'insensitive' };

    return await prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true, color: true } },
        _count: { select: { comments: true } },
      },
      orderBy: { created_at: 'desc' }
    });
  }

  /**
   * GET /tasks/my-tasks (FR-07, US-03)
   * Sort: overdue ↑ → due_date ASC → no due_date ↓
   * Exclude DONE tasks
   */
  static async getMyTasks(workspaceId: string, userId: string, statusFilter?: string) {
    const where: any = {
      workspace_id: workspaceId,
      assignee_id: userId,
      deleted_at: null,
      status: { not: 'DONE' },
    };
    if (statusFilter) where.status = statusFilter;

    const tasks = await prisma.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true, color: true } },
        _count: { select: { comments: true } },
      },
    });

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Sort: overdue first, then by due_date ASC, then no-due last
    return tasks.sort((a, b) => {
      const aOverdue = a.due_date && a.due_date < now;
      const bOverdue = b.due_date && b.due_date < now;

      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;

      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;

      return a.due_date.getTime() - b.due_date.getTime();
    });
  }

  /**
   * GET /tasks/:id — chi tiết task
   */
  static async getTaskById(workspaceId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true } },
        project: { select: { id: true, name: true, color: true } },
        _count: { select: { comments: true } },
      }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại hoặc đã bị xóa.' };
    return task;
  }

  /**
   * PATCH /tasks/:id — edit fields (FR-04)
   * Logs: EDITED, ASSIGNED, PRIORITY_CHANGED, DUE_DATE_CHANGED
   */
  static async updateTask(
    workspaceId: string,
    taskId: string,
    userId: string,
    userRole: string,
    data: Record<string, any>
  ) {
    const old = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!old) throw { status: 404, message: 'Task không tồn tại.' };

    const updateData: any = {};
    const logs: Promise<void>[] = [];

    if (data.title !== undefined) {
      const cleanTitle = sanitize(data.title).trim();
      if (!cleanTitle) throw { status: 400, message: 'Tiêu đề không được để trống hoặc chứa nội dung không hợp lệ.' };
      updateData.title = cleanTitle;
      if (cleanTitle !== old.title) {
        logs.push(logActivity(prisma, {
          workspaceId, taskId, userId, type: ActivityType.EDITED,
          fieldChanged: 'title', oldValue: old.title, newValue: cleanTitle
        }));
      }
    }
    if (data.description !== undefined) {
      updateData.description = data.description ? sanitizeRichText(data.description) : null;
    }
    if (data.priority !== undefined && data.priority !== old.priority) {
      updateData.priority = data.priority;
      logs.push(logActivity(prisma, {
        workspaceId, taskId, userId, type: ActivityType.PRIORITY_CHANGED,
        fieldChanged: 'priority', oldValue: old.priority, newValue: data.priority
      }));
    }
    if (data.dueDate !== undefined) {
      const newDue = data.dueDate ? new Date(data.dueDate) : null;
      updateData.due_date = newDue;
      const oldDue = old.due_date?.toISOString() ?? null;
      const newDueStr = newDue?.toISOString() ?? null;
      if (oldDue !== newDueStr) {
        logs.push(logActivity(prisma, {
          workspaceId, taskId, userId, type: ActivityType.DUE_DATE_CHANGED,
          fieldChanged: 'due_date', oldValue: oldDue, newValue: newDueStr
        }));
      }
    }
    if (data.assigneeId !== undefined && data.assigneeId !== old.assignee_id) {
      updateData.assignee_id = data.assigneeId || null;
      logs.push(logActivity(prisma, {
        workspaceId, taskId, userId, type: ActivityType.ASSIGNED,
        fieldChanged: 'assignee_id', oldValue: old.assignee_id, newValue: data.assigneeId
      }));
      if (data.assigneeId && data.assigneeId !== userId) {
        const actor = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
        logs.push((async () => {
          await prisma.notification.create({
            data: {
              workspace_id: workspaceId,
              user_id: data.assigneeId,
              type: NotificationType.ASSIGNED,
              reference_id: taskId,
              message: `${actor?.name ?? 'Ai đó'} đã assign task "${old.title}" cho bạn.`,
            }
          });
        })());
      }
    }
    if (data.projectId !== undefined) {
      updateData.project_id = data.projectId;
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data: updateData,
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true, color: true } },
      }
    });

    await Promise.all(logs);
    return task;
  }

  /**
   * PATCH /tasks/:id/status — đổi status (FR-05, US-02)
   * Permission: Assignee hoặc Manager/Admin
   */
  static async updateTaskStatus(
    workspaceId: string,
    taskId: string,
    userId: string,
    userRole: string,
    newStatus: string
  ) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại.' };

    // Permission check (PRD FR-05, US-02)
    const canChange =
      userRole === Role.ADMIN ||
      userRole === Role.MANAGER ||
      task.assignee_id === userId;

    if (!canChange) {
      throw { status: 403, message: 'Chỉ assignee hoặc Manager mới có thể đổi trạng thái.' };
    }

    const valid = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
    if (!valid.includes(newStatus)) {
      throw { status: 400, message: 'Trạng thái không hợp lệ.' };
    }

    const oldStatus = task.status;
    const updated = await prisma.task.update({
      where: { id: taskId },
      data: { status: newStatus as any },
      include: { assignee: { select: { id: true, name: true } } }
    });

    await logActivity(prisma, {
      workspaceId, taskId, userId,
      type: ActivityType.STATUS_CHANGED,
      fieldChanged: 'status',
      oldValue: oldStatus,
      newValue: newStatus,
    });

    return updated;
  }

  /**
   * DELETE /tasks/:id — soft delete (Manager/Admin)
   */
  static async deleteTask(workspaceId: string, taskId: string, userId: string, userRole: string) {
    if (userRole !== Role.MANAGER && userRole !== Role.ADMIN) {
      throw { status: 403, message: 'Không có quyền xóa task.' };
    }
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại.' };

    return await prisma.$transaction(async (tx) => {
      const updatedTask = await tx.task.update({
        where: { id: taskId },
        data: { deleted_at: new Date() }
      });

      await logActivity(tx as any, {
        workspaceId,
        taskId,
        userId,
        type: 'DELETED' as any,
      });

      return updatedTask;
    });
  }

  /**
   * GET /tasks/trash — lấy danh sách task đã xoá mềm (US-07)
   */
  static async getTrashedTasks(workspaceId: string, userRole: string) {
    if (userRole !== Role.ADMIN) {
      throw { status: 403, message: 'Không có quyền xem thùng rác.' };
    }
    
    return await prisma.task.findMany({
      where: { workspace_id: workspaceId, deleted_at: { not: null } },
      include: {
        assignee: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, name: true, color: true } },
      },
      orderBy: { deleted_at: 'desc' }
    });
  }

  /**
   * PATCH /tasks/:id/restore — khôi phục task đã xoá mềm (US-07)
   */
  static async restoreTask(workspaceId: string, taskId: string, userId: string, userRole: string) {
    if (userRole !== Role.ADMIN) {
      throw { status: 403, message: 'Không có quyền khôi phục task.' };
    }

    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: { not: null } }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại trong thùng rác.' };

    return await prisma.$transaction(async (tx) => {
      const restoredTask = await tx.task.update({
        where: { id: taskId },
        data: { deleted_at: null }
      });

      await logActivity(tx as any, {
        workspaceId,
        taskId,
        userId,
        type: 'RESTORED' as any,
      });

      return restoredTask;
    });
  }
}
