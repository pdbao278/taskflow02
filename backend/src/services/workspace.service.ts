import prisma from '../lib/prisma';
import { Role } from '@prisma/client';

export class WorkspaceService {
  /**
   * Khởi tạo workspace mới (luồng Onboarding).
   * Người tạo sẽ được tự động thêm vào làm ADMIN.
   */
  static async createWorkspace(name: string, userId: string) {
    if (!name || name.trim() === '') {
      throw new Error('Tên workspace không hợp lệ.');
    }

    const workspace = await prisma.workspace.create({
      data: {
        name,
        created_by: userId,
        members: {
          create: {
            user_id: userId,
            role: Role.ADMIN, // Creator is ADMIN
          }
        }
      },
      include: {
        members: true
      }
    });

    return workspace;
  }

  /**
   * Lấy danh sách tất cả workspaces mà user hiện tại đang tham gia.
   */
  static async getUserWorkspaces(userId: string) {
    const memberships = await prisma.workspaceMember.findMany({
      where: { user_id: userId },
      include: {
        workspace: {
          select: { id: true, name: true, created_by: true }
        }
      },
      orderBy: { joined_at: 'desc' }
    });

    return memberships.map(m => ({
      id: m.workspace.id,
      name: m.workspace.name,
      role: m.role,
      isCreator: m.workspace.created_by === userId
    }));
  }

  /**
   * Lấy thông tin chi tiết về workspace đang active của user.
   */
  static async getCurrentWorkspaceInfo(workspaceId: string, userId: string) {
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        _count: {
          select: { members: true }
        }
      }
    });

    if (!workspace) throw new Error('Workspace không tồn tại.');

    const membership = await prisma.workspaceMember.findUnique({
      where: { workspace_id_user_id: { workspace_id: workspaceId, user_id: userId } }
    });

    if (!membership) throw new Error('Không có quyền truy cập workspace này.');

    return {
      id: workspace.id,
      name: workspace.name,
      memberCount: workspace._count.members,
      myRole: membership.role
    };
  }

  /**
   * Cập nhật tên workspace (dành cho Admin).
   */
  static async updateWorkspaceName(workspaceId: string, newName: string) {
    if (!newName || newName.trim() === '') {
       throw new Error('Tên workspace không được để trống.');
    }

    const updated = await prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: newName }
    });

    return updated;
  }
}
