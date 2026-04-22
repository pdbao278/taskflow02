'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { Loader2, Plus } from 'lucide-react';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function CreateTaskSheet({ open, onClose }: Props) {
  const { workspace, user } = useAuthStore();
  const [projects, setProjects] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const isMember = workspace?.role === 'MEMBER';

  const { register, handleSubmit, reset } = useForm<any>({
    defaultValues: {
      title: '', description: '', priority: 'MEDIUM', projectId: '', assigneeId: '', dueDate: ''
    }
  });

  useEffect(() => {
    if (!open || !workspace) return;
    const fetchMeta = async () => {
      try {
        const [projs, mems] = await Promise.all([
          apiClient<any[]>('/projects'),
          apiClient<any>(`/workspaces/${workspace.id}/members`),
        ]);
        const activeProjs = (projs ?? []).filter(p => !p.archived_at);
        setProjects(activeProjs);
        const memberList = Array.isArray(mems) ? mems : (mems.members ?? mems.items ?? []);
        // Only show ACTIVE members (not PENDING invites) for assignment
        setMembers(memberList.filter((m: any) => m.status !== 'PENDING'));
        // Set default project
        if (activeProjs.length > 0) {
          reset((prev: any) => ({ ...prev, projectId: activeProjs[0].id }));
        }
        // Force assignee for MEMBER
        if (workspace.role === 'MEMBER' && user?.id) {
          reset((prev: any) => ({ ...prev, assigneeId: user.id }));
        }
      } catch {}
    };
    fetchMeta();
  }, [open, workspace, user]);

  const onSubmit = async (data: any) => {
    if (!data.title.trim()) { toast.error('Tiêu đề không được trống.'); return; }
    if (!data.projectId) { toast.error('Vui lòng chọn dự án.'); return; }
    try {
      setSaving(true);
      await apiClient('/tasks', {
        method: 'POST',
        data: {
          title: data.title,
          description: data.description || undefined,
          priority: data.priority,
          projectId: data.projectId,
          assigneeId: isMember ? user?.id : (data.assigneeId || undefined),
          dueDate: data.dueDate || undefined,
        }
      });
      toast.success('Tạo task thành công!');
      reset({ title: '', description: '', priority: 'MEDIUM', projectId: projects[0]?.id || '', assigneeId: '', dueDate: '' });
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Không thể tạo task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:w-[480px] sm:max-w-[480px] p-0 flex flex-col overflow-hidden">
        <SheetHeader className="p-6 pb-4 border-b border-slate-200">
          <SheetTitle className="text-lg font-bold text-slate-900 font-heading">Tạo công việc mới</SheetTitle>
        </SheetHeader>

        <form id="create-task-form" onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="title">Tiêu đề *</Label>
            <input
              id="title"
              {...register('title', { required: true })}
              maxLength={200}
              placeholder="Thiết kế màn hình login..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="projectId">Dự án *</Label>
            <select
              id="projectId"
              {...register('projectId')}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none"
            >
              <option value="">-- Chọn dự án --</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="priority">Độ ưu tiên</Label>
              <select
                id="priority"
                {...register('priority')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none"
              >
                <option value="LOW">Thấp</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="HIGH">Cao</option>
                <option value="URGENT">Khẩn cấp</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Hạn chót</Label>
              <input
                id="dueDate"
                type="date"
                {...register('dueDate')}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assigneeId">Giao cho {isMember && '(Chỉ định cho bạn)'}</Label>
            <select
              id="assigneeId"
              {...register('assigneeId')}
              disabled={isMember}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="">-- Chưa giao --</option>
              {members.map((m: any) => {
                const uid = m.user?.id || m.userId || m.user_id;
                const uname = m.user?.name || m.name;
                return <option key={uid} value={uid}>{uname}</option>;
              })}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Mô tả</Label>
            <textarea
              id="description"
              {...register('description')}
              rows={4}
              maxLength={5000}
              placeholder="Mô tả chi tiết..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none resize-none"
            />
          </div>
        </form>

        <div className="px-6 py-4 border-t border-slate-200 bg-white flex justify-end gap-3 flex-shrink-0">
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button
            form="create-task-form"
            type="submit"
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 gap-2"
          >
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Đang tạo...</> : <><Plus className="w-4 h-4" />Tạo task</>}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
