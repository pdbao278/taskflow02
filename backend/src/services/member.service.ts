import prisma from '../lib/prisma';
import { sendInviteEmail } from '../lib/brevo';
import crypto from 'crypto';
import { Role, InviteStatus } from '@prisma/client';

export class MemberService {
  /**
   * Lấy danh sách members trong workspace hiện tại.
   */
  static async getMembers(workspaceId: string) {
    const members = await prisma.workspaceMember.findMany({
      where: { workspace_id: workspaceId },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { joined_at: 'asc' }
    });

    const activeMembers = members.map(m => ({
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      role: m.role,
      status: 'ACTIVE'
    }));

    const pendingInvites = await prisma.inviteToken.findMany({
      where: { workspace_id: workspaceId, status: InviteStatus.PENDING, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'asc' }
    });

    const pending = pendingInvites.map(i => ({
      userId: `pending_${i.id}`, // Placeholder ID
      name: i.email, // Use email as name for pending
      email: i.email,
      role: i.role,
      status: 'PENDING'
    }));

    return [...activeMembers, ...pending];
  }

  /**
   * Khởi tạo quá trình mời Member mới (Gửi email).
   */
  static async inviteMember(workspaceId: string, email: string, role: Role, inviterId: string, inviterName: string) {
    // 1. Check if user is already a member
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const isMember = await prisma.workspaceMember.findUnique({
        where: { workspace_id_user_id: { workspace_id: workspaceId, user_id: existingUser.id } }
      });
      if (isMember) {
        throw new Error('Email này đã là thành viên của workspace.');
      }
    }

    // 2. Check if a valid pending invite exists
    const existingInvite = await prisma.inviteToken.findFirst({
      where: { workspace_id: workspaceId, email, status: InviteStatus.PENDING, expires_at: { gt: new Date() } }
    });
    if (existingInvite) {
      throw new Error('Email này đang có lời mời chờ xác nhận.');
    }

    // 3. Create fresh invite token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 48); // 48 hours validity

    const newInvite = await prisma.inviteToken.create({
      data: {
        workspace_id: workspaceId,
        email,
        role,
        token,
        expires_at: expiresAt,
        invited_by: inviterId
      }
    });

    const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
    
    // Create invite link: frontendUrl/invite?token=xxx
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const inviteLink = `${frontendUrl}/invite?token=${token}`;

    // Fire & forget email send
    sendInviteEmail({
      to: email,
      inviteLink,
      workspaceName: workspace!.name,
      inviterName
    });

    return {
      id: newInvite.id,
      email: newInvite.email,
      status: 'PENDING',
      expires_at: newInvite.expires_at
    };
  }

  /**
   * Thay đổi role member
   */
  static async changeRole(workspaceId: string, targetUserId: string, newRole: Role) {
    return await prisma.workspaceMember.update({
      where: { workspace_id_user_id: { workspace_id: workspaceId, user_id: targetUserId } },
      data: { role: newRole }
    });
  }

  /**
   * Loại bỏ thành viên khỏi workspace
   */
  static async removeMember(workspaceId: string, targetUserId: string, adminId: string) {
    if (targetUserId === adminId) {
      throw new Error('Bạn không thể tự xóa chính mình khỏi workspace.');
    }

    // PRD Edge Case: Assignee bị xóa → task về "chưa giao" (assignee_id = null)
    // Manager sẽ thấy task unassigned và re-assign
    await prisma.task.updateMany({
      where: { workspace_id: workspaceId, assignee_id: targetUserId, deleted_at: null },
      data: { assignee_id: null },
    });
    
    await prisma.workspaceMember.delete({
      where: { workspace_id_user_id: { workspace_id: workspaceId, user_id: targetUserId } }
    });
  }

  /**
   * Xem chi tiết thư mời (dành cho người bấm link /invite?token=)
   */
  static async getInviteInfo(token: string) {
    const invite = await prisma.inviteToken.findUnique({
      where: { token },
      include: { workspace: true }
    });

    if (!invite || invite.status !== InviteStatus.PENDING || invite.expires_at < new Date()) {
      throw new Error('Link mời đã hết hạn hoặc không hợp lệ.');
    }

    return {
      email: invite.email,
      workspaceName: invite.workspace.name,
      role: invite.role
    };
  }

  /**
   * User đã login click chấp nhận gia nhập workspace
   */
  static async acceptInvite(token: string, userId: string, loggedInEmail: string) {
    const invite = await prisma.inviteToken.findUnique({ where: { token } });
    if (!invite || invite.status !== InviteStatus.PENDING || invite.expires_at < new Date()) {
      throw new Error('Link mời đã hết hạn hoặc không hợp lệ. Vui lòng liên hệ Admin để được mời lại.');
    }

    if (invite.email !== loggedInEmail) {
      throw new Error('Email đăng nhập không khớp với email được mời.');
    }

    // Atomically create membership and mark accepted
    await prisma.$transaction(async (tx) => {
      await tx.workspaceMember.create({
        data: {
          workspace_id: invite.workspace_id,
          user_id: userId,
          role: invite.role
        }
      });

      await tx.inviteToken.update({
        where: { id: invite.id },
        data: { status: InviteStatus.ACCEPTED, accepted_at: new Date() }
      });
    });
  }
}
