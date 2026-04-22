'use client';

import { useEffect, useState, useCallback } from 'react';
import { Settings, UserPlus, MoreHorizontal, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

// ===================== Countdown Timer Component =====================
function CountdownTimer({ timestamp }: { timestamp: string }) {
  const [timeLeft, setTimeLeft] = useState<number>(0);

  useEffect(() => {
    if (!timestamp) return;
    const expiresAt = new Date(timestamp).getTime() + 48 * 60 * 60 * 1000;
    
    const update = () => {
      const now = Date.now();
      const diff = expiresAt - now;
      setTimeLeft(diff > 0 ? diff : 0);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [timestamp]);

  if (timeLeft <= 0) {
    return <span className="text-[10px] font-bold text-rose-500 bg-rose-100 flex items-center gap-1 px-1.5 py-0.5 rounded">Hết hạn</span>;
  }

  const h = Math.floor(timeLeft / (1000 * 60 * 60));
  const m = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  const s = Math.floor((timeLeft % (1000 * 60)) / 1000);

  return (
    <span className="text-[10px] bg-orange-100 text-orange-600 font-bold px-1.5 py-0.5 rounded font-mono shadow-inner border border-orange-200">
      {h.toString().padStart(2, '0')}:{m.toString().padStart(2, '0')}:{s.toString().padStart(2, '0')}
    </span>
  );
}

// Role badge per design-system 3.5
const ROLE_STYLES: Record<string, string> = {
  ADMIN: 'bg-violet-100 text-violet-700 font-bold',
  MANAGER: 'bg-indigo-100 text-indigo-700',
  MEMBER: 'bg-slate-100 text-slate-600',
};

export default function MembersPage() {
  const { workspace, user } = useAuthStore();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviting, setInviting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);

  // Guard: Admin only
  if (workspace && workspace.role !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <Settings className="w-12 h-12 text-slate-300" />
        <div>
          <p className="font-semibold text-slate-700">Không có quyền truy cập</p>
          <p className="text-sm text-slate-500 mt-1">Chỉ Admin mới có thể quản lý thành viên.</p>
        </div>
      </div>
    );
  }

  const fetchMembers = useCallback(async () => {
    if (!workspace) return;
    try {
      setLoading(true);
      const data = await apiClient<any>(`/workspaces/${workspace.id}/members`);
      const list = Array.isArray(data) ? data : (data.members ?? data.items ?? []);
      setMembers(list);
    } catch { toast.error('Không thể tải danh sách thành viên.'); }
    finally { setLoading(false); }
  }, [workspace]);

  useEffect(() => { fetchMembers(); }, [fetchMembers]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      setInviting(true);
      await apiClient(`/workspaces/${workspace!.id}/members/invite`, { method: 'POST', data: { email: inviteEmail, role: inviteRole } });
      toast.success(`Đã gửi lời mời đến ${inviteEmail}!`);
      setInviteEmail('');
      fetchMembers();
    } catch (err: any) {
      toast.error(err.message || 'Không thể gửi lời mời.');
    } finally { setInviting(false); }
  };

  const handleChangeRole = async (memberId: string, newRole: string) => {
    try {
      await apiClient(`/workspaces/${workspace!.id}/members/${memberId}/role`, { method: 'PATCH', data: { role: newRole } });
      toast.success('Đã cập nhật quyền thành viên!');
      fetchMembers();
    } catch (err: any) {
      toast.error(err.message || 'Không thể đổi quyền.');
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    try {
      await apiClient(`/workspaces/${workspace!.id}/members/${removeTarget}`, { method: 'DELETE' });
      toast.success('Đã xóa thành viên!');
      setRemoveTarget(null);
      fetchMembers();
    } catch (err: any) {
      toast.error(err.message || 'Không thể xóa thành viên.');
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Quản lý thành viên</h1>
        <p className="text-sm text-slate-500 mt-1">Mời và quản lý thành viên trong workspace.</p>
      </div>

      {/* Invite form */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-800 mb-4 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-indigo-600" />
          Mời thành viên mới
        </h2>
        <form onSubmit={handleInvite} className="flex gap-3 flex-wrap">
          <input
            type="email"
            value={inviteEmail}
            onChange={e => setInviteEmail(e.target.value)}
            placeholder="email@example.com"
            required
            className="flex-1 min-w-48 border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none"
          />
          <select
            value={inviteRole}
            onChange={e => setInviteRole(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-300 outline-none bg-white"
          >
            <option value="MEMBER">Member</option>
            <option value="MANAGER">Manager</option>
            <option value="ADMIN">Admin</option>
          </select>
          <Button type="submit" disabled={inviting} className="gap-2">
            {inviting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Gửi lời mời
          </Button>
        </form>
      </div>

      {/* Members list */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Thành viên hiện tại</h2>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-50">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center gap-4 px-6 py-4">
                <Skeleton className="w-10 h-10 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <Skeleton className="h-6 w-20 rounded" />
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <UserPlus className="w-10 h-10 text-slate-300" />
            <div>
              <p className="font-medium text-slate-700">Bạn đang là thành viên duy nhất.</p>
              <p className="text-sm text-slate-500 mt-1">Mời đồng nghiệp vào workspace.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="divide-y divide-slate-50">
              {members.filter((m: any) => m.status !== 'PENDING').map((m: any) => {
                const uid = m.user?.id || m.userId || m.user_id;
                const uname = m.user?.name || m.name;
                const uemail = m.user?.email || m.email;
                const role = m.role;
                const isSelf = uid === user?.id;

                return (
                  <div key={uid || uemail} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition-colors">
                    <Avatar className="w-10 h-10 flex-shrink-0">
                      <AvatarFallback className="font-bold text-sm bg-indigo-100 text-indigo-700">
                        {uname?.slice(0, 2).toUpperCase() || '??'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-800">{uname}</span>
                        {isSelf && <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">Bạn</span>}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{uemail}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      {isSelf ? (
                        <span className={`text-xs px-2 py-1 rounded font-medium ${ROLE_STYLES[role] || 'bg-slate-100 text-slate-600'}`}>
                          {role}
                        </span>
                      ) : (
                        <select
                          value={role}
                          onChange={e => handleChangeRole(uid, e.target.value)}
                          className={`text-xs px-2 py-1 rounded font-medium border-0 outline-none cursor-pointer ${ROLE_STYLES[role] || 'bg-slate-100 text-slate-600'}`}
                        >
                          <option value="MEMBER">MEMBER</option>
                          <option value="MANAGER">MANAGER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      )}
                      {!isSelf && (
                        <button
                          onClick={() => setRemoveTarget(uid)}
                          className="text-xs text-slate-400 hover:text-rose-500 transition-colors px-2 py-1 rounded hover:bg-rose-50"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {members.some((m: any) => m.status === 'PENDING') && (
              <>
                <div className="px-6 py-4 border-y border-slate-100 bg-slate-50/50">
                  <h3 className="font-semibold text-slate-700 text-sm">Đang chờ xác nhận</h3>
                </div>
                <div className="divide-y divide-slate-50">
                  {members.filter((m: any) => m.status === 'PENDING').map((m: any) => {
                    const uname = m.user?.name || m.name;
                    const uemail = m.user?.email || m.email;
                    const role = m.role;

                    return (
                      <div key={uemail} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/50 transition-colors">
                        <Avatar className="w-10 h-10 flex-shrink-0 opacity-60">
                          <AvatarFallback className="font-bold text-sm bg-amber-100 text-amber-700">
                            ✉
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm text-slate-500 italic">{uname}</span>
                            <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-medium">Đang chờ</span>
                            {(m.created_at || m.joined_at) && (
                              <CountdownTimer timestamp={m.created_at || m.joined_at} />
                            )}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{uemail}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs px-2 py-1 rounded font-medium opacity-60 ${ROLE_STYLES[role] || 'bg-slate-100 text-slate-600'}`}>
                            {role}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Confirm remove dialog */}
      <AlertDialog open={!!removeTarget} onOpenChange={() => setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa thành viên?</AlertDialogTitle>
            <AlertDialogDescription>
              Thành viên này sẽ bị xóa khỏi workspace. Task đã assign vẫn được giữ nguyên.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90" onClick={handleRemoveMember}>
              Xóa thành viên
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
