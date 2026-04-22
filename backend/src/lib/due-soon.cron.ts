import cron from 'node-cron';
import prisma from './prisma';
import { NotificationType } from '@prisma/client';

/**
 * DUE_SOON cron job — FR-09
 * Chạy mỗi giờ, kiểm tra task có due_date trong vòng 24h tới
 * và gửi notification DUE_SOON cho assignee (nếu chưa gửi hôm nay)
 */
export function startDueSoonCron() {
  // Mỗi giờ vào phút 0 — schedule: '0 * * * *'
  cron.schedule('0 * * * *', async () => {
    try {
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      // Task có due_date trong khoảng (now, now+24h], chưa DONE, có assignee
      const tasks = await prisma.task.findMany({
        where: {
          deleted_at: null,
          status: { not: 'DONE' },
          assignee_id: { not: null },
          due_date: { gt: now, lte: in24h },
        },
        select: { id: true, title: true, assignee_id: true, workspace_id: true },
      });

      for (const task of tasks) {
        if (!task.assignee_id) continue;

        // Kiểm tra đã gửi DUE_SOON cho task này trong 24h qua chưa (tránh spam)
        const startOfToday = new Date(now);
        startOfToday.setHours(0, 0, 0, 0);

        const existing = await prisma.notification.findFirst({
          where: {
            workspace_id: task.workspace_id,
            user_id: task.assignee_id,
            type: NotificationType.DUE_SOON,
            reference_id: task.id,
            created_at: { gte: startOfToday },
          },
        });

        if (existing) continue; // Đã gửi hôm nay rồi, bỏ qua

        await prisma.notification.create({
          data: {
            workspace_id: task.workspace_id,
            user_id: task.assignee_id,
            type: NotificationType.DUE_SOON,
            reference_id: task.id,
            message: `Task "${task.title}" sẽ đến hạn trong vòng 24 giờ.`,
          },
        });
      }

      if (tasks.length > 0) {
        console.log(`[DUE_SOON cron] Processed ${tasks.length} tasks.`);
      }
    } catch (err) {
      console.error('[DUE_SOON cron] Error:', err);
    }
  });

  console.log('✅ DUE_SOON cron job started (runs every hour)');
}
