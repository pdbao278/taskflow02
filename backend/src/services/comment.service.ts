import prisma from '../lib/prisma';
import { logActivity } from '../lib/activity-logger';
import { ActivityType, NotificationType } from '@prisma/client';
import { sanitize } from '../lib/sanitize';

export class CommentService {
  /**
   * POST /tasks/:id/comments (FR-06)
   * Parse @mentions, trigger MENTIONED notification
   */
  static async createComment(
    workspaceId: string,
    taskId: string,
    userId: string,
    content: string
  ) {
    if (!content?.trim()) throw { status: 400, message: 'Nội dung bình luận không được để trống.' };

    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null },
      include: { assignee: { select: { id: true } } }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại.' };

    const cleanContent = sanitize(content);

    const comment = await prisma.comment.create({
      data: {
        workspace_id: workspaceId,
        task_id: taskId,
        user_id: userId,
        content: cleanContent,
      },
      include: {
        user: { select: { id: true, name: true, email: true } }
      }
    });

    // Log activity: COMMENTED
    await logActivity(prisma, {
      workspaceId, taskId, userId,
      type: ActivityType.COMMENTED,
    });

    // Parse @username mentions (e.g., @linh → find user by name)
    const mentionRegex = /@([a-zA-Z0-9_\u00C0-\u024F]+)/g;
    const mentions = [...cleanContent.matchAll(mentionRegex)].map(m => m[1].toLowerCase());
    const notifiedUsers = new Set<string>();

    if (mentions.length > 0) {
      // Find workspace members whose name starts with mention
      const members = await prisma.workspaceMember.findMany({
        where: { workspace_id: workspaceId },
        include: { user: { select: { id: true, name: true } } }
      });

      const actor = members.find(m => m.user_id === userId);

      for (const mention of mentions) {
        const found = members.find(m =>
          m.user.name.toLowerCase().startsWith(mention) && m.user_id !== userId
        );
        if (found && !notifiedUsers.has(found.user_id)) {
          notifiedUsers.add(found.user_id);
          await prisma.notification.create({
            data: {
              workspace_id: workspaceId,
              user_id: found.user_id,
              type: NotificationType.MENTIONED,
              reference_id: taskId,
              message: `${actor?.user.name ?? 'Ai đó'} đã nhắc đến bạn trong task "${task.title}".`,
            }
          });
        }
      }
    }

    // Notify task assignee if different from commenter and not already notified via mention
    if (task.assignee_id && task.assignee_id !== userId && !notifiedUsers.has(task.assignee_id)) {
      const actor = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      await prisma.notification.create({
        data: {
          workspace_id: workspaceId,
          user_id: task.assignee_id,
          type: NotificationType.COMMENTED,
          reference_id: taskId,
          message: `${actor?.name ?? 'Ai đó'} đã comment vào task "${task.title}" của bạn.`,
        }
      });
    }

    return { ...comment, mentions: [...mentions] };
  }

  /**
   * GET /tasks/:id/comments — sort oldest-first (FR-06)
   */
  static async getComments(workspaceId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, workspace_id: workspaceId, deleted_at: null }
    });
    if (!task) throw { status: 404, message: 'Task không tồn tại.' };

    return await prisma.comment.findMany({
      where: { task_id: taskId, workspace_id: workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true } }
      },
      orderBy: { created_at: 'asc' }
    });
  }
}
