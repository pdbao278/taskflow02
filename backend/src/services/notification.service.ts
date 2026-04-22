import prisma from '../lib/prisma';

export class NotificationService {
  static async getNotifications(workspaceId: string, userId: string, page = 1, pageSize = 20) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where: { workspace_id: workspaceId, user_id: userId },
        orderBy: { created_at: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.notification.count({ where: { workspace_id: workspaceId, user_id: userId } })
    ]);

    const unreadCount = items.filter(n => !n.read_at).length;
    return { items, unreadCount, total, page, pageSize };
  }

  /**
   * GET /notifications/count — unread count for polling (FR-09)
   */
  static async getUnreadCount(workspaceId: string, userId: string) {
    const count = await prisma.notification.count({
      where: { workspace_id: workspaceId, user_id: userId, read_at: null }
    });
    return { unreadCount: count };
  }

  static async markAsRead(workspaceId: string, notifId: string, userId: string) {
    const n = await prisma.notification.findFirst({
      where: { id: notifId, workspace_id: workspaceId, user_id: userId }
    });
    if (!n) throw { status: 404, message: 'Thông báo không tồn tại.' };

    return await prisma.notification.update({
      where: { id: notifId },
      data: { read_at: new Date() }
    });
  }

  static async markAllAsRead(workspaceId: string, userId: string) {
    await prisma.notification.updateMany({
      where: { workspace_id: workspaceId, user_id: userId, read_at: null },
      data: { read_at: new Date() }
    });
  }

  static async markAsUnread(workspaceId: string, notifId: string, userId: string) {
    const n = await prisma.notification.findFirst({
      where: { id: notifId, workspace_id: workspaceId, user_id: userId }
    });
    if (!n) throw { status: 404, message: 'Thông báo không tồn tại.' };

    return await prisma.notification.update({
      where: { id: notifId },
      data: { read_at: null }
    });
  }
}
