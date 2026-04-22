import prisma from '../lib/prisma';

export class ProjectService {
  static async createProject(workspaceId: string, data: { name: string; description?: string; color?: string }) {
    if (!data.name?.trim()) throw { status: 400, message: 'Tên project không được để trống.' };

    return await prisma.project.create({
      data: {
        workspace_id: workspaceId,
        name: data.name.trim(),
        description: data.description,
        color: data.color || '#4F46E5',
      },
      include: { _count: { select: { tasks: { where: { deleted_at: null } } } } }
    });
  }

  static async getProjects(workspaceId: string) {
    const projects = await prisma.project.findMany({
      where: { workspace_id: workspaceId, deleted_at: null },
      include: {
        _count: { select: { tasks: { where: { deleted_at: null } } } },
        tasks: {
          where: { deleted_at: null },
          select: { status: true }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    return projects.map(p => ({
      ...p,
      taskStats: {
        total: p.tasks.length,
        done: p.tasks.filter(t => t.status === 'DONE').length
      }
    }));
  }

  static async getProjectById(workspaceId: string, projectId: string) {
    const p = await prisma.project.findFirst({
      where: { id: projectId, workspace_id: workspaceId, deleted_at: null },
      include: {
        tasks: {
          where: { deleted_at: null },
          select: { status: true }
        }
      }
    });
    if (!p) throw { status: 404, message: 'Dự án không tồn tại.' };
    return {
      ...p,
      taskStats: {
        total: p.tasks.length,
        done: p.tasks.filter(t => t.status === 'DONE').length
      }
    };
  }

  static async updateProject(
    workspaceId: string,
    projectId: string,
    data: { name?: string; description?: string; color?: string }
  ) {
    const p = await prisma.project.findFirst({ where: { id: projectId, workspace_id: workspaceId, deleted_at: null } });
    if (!p) throw { status: 404, message: 'Dự án không tồn tại.' };

    return await prisma.project.update({
      where: { id: projectId },
      data
    });
  }

  /**
   * Archive / Unarchive project (FR-03)
   * archived: task cũ vẫn update được, không tạo task mới
   */
  static async toggleArchive(workspaceId: string, projectId: string) {
    const p = await prisma.project.findFirst({ where: { id: projectId, workspace_id: workspaceId, deleted_at: null } });
    if (!p) throw { status: 404, message: 'Dự án không tồn tại.' };

    return await prisma.project.update({
      where: { id: projectId },
      data: { archived_at: p.archived_at ? null : new Date() }
    });
  }

  /**
   * Soft delete project (NFR-07)
   */
  static async deleteProject(workspaceId: string, projectId: string) {
    const p = await prisma.project.findFirst({ where: { id: projectId, workspace_id: workspaceId, deleted_at: null } });
    if (!p) throw { status: 404, message: 'Dự án không tồn tại.' };

    return await prisma.project.update({
      where: { id: projectId },
      data: { deleted_at: new Date() }
    });
  }
}
