import prisma from '../lib/prisma';

export class ReportService {
  /**
   * GET /api/reports/weekly-completion (FR-11, US-05)
   * 4 tuần gần nhất, tasks completed (status=DONE, updated_at in range)
   */
  static async getWeeklyCompletion(workspaceId: string) {
    const weeks: { label: string; startDate: Date; endDate: Date; completed: number }[] = [];
    const now = new Date();

    // Tìm ngày Thứ 2 của tuần hiện tại
    const currentMonday = new Date(now);
    const day = currentMonday.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    currentMonday.setDate(currentMonday.getDate() + diff);
    currentMonday.setHours(0, 0, 0, 0);

    // Lấy 3 tuần trước đó + 1 tuần hiện tại (tổng cộng 4 tuần)
    for (let i = 3; i >= 0; i--) {
      const start = new Date(currentMonday);
      start.setDate(currentMonday.getDate() - i * 7);
      
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);

      const startDay = `${start.getDate().toString().padStart(2, '0')}/${(start.getMonth() + 1).toString().padStart(2, '0')}`;
      const endDay = `${end.getDate().toString().padStart(2, '0')}/${(end.getMonth() + 1).toString().padStart(2, '0')}`;

      const count = await prisma.task.count({
        where: {
          workspace_id: workspaceId,
          status: 'DONE',
          deleted_at: null,
          updated_at: { gte: start, lte: end }
        }
      });

      weeks.push({
        label: `${startDay}–${endDay}`,
        startDate: start,
        endDate: end,
        completed: count
      });
    }

    return { weeks };
  }

  /**
   * GET /api/reports/member-stats (FR-11, US-05)
   */
  static async getMemberStats(workspaceId: string) {
    const members = await prisma.workspaceMember.findMany({
      where: { workspace_id: workspaceId },
      include: { user: { select: { id: true, name: true, email: true } } }
    });

    const tasks = await prisma.task.findMany({
      where: { workspace_id: workspaceId, deleted_at: null },
      select: { assignee_id: true, status: true, due_date: true }
    });

    const now = new Date();

    const stats = members.map(m => {
      const mine = tasks.filter(t => t.assignee_id === m.user_id);
      const completed = mine.filter(t => t.status === 'DONE').length;
      const assigned = mine.length;
      const overdue = mine.filter(t =>
        t.status !== 'DONE' && t.due_date && t.due_date < now
      ).length;
      const completionRate = assigned > 0 ? Math.round((completed / assigned) * 100 * 10) / 10 : 0;

      return {
        userId: m.user_id,
        name: m.user.name,
        email: m.user.email,
        assigned,
        completed,
        overdue,
        completionRate,
      };
    });

    return { members: stats };
  }
}
