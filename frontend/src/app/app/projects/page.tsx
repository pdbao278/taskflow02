'use client';

import { useEffect, useState, useCallback } from 'react';
import { FolderOpen, Plus, Archive, Trash2, MoreHorizontal, CheckCircle2 } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export default function ProjectsPage() {
  const { workspace } = useAuthStore();
  const router = useRouter();
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [viewTab, setViewTab] = useState<'active' | 'archived'>('active');

  const [form, setForm] = useState({ name: '', description: '', color: '#4F46E5' });
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const isManagerOrAdmin = workspace?.role !== 'MEMBER';

  const fetchProjects = useCallback(async () => {
    if (!workspace) return;
    try {
      setLoading(true);
      const data = await apiClient<any[]>('/projects');
      setProjects(data);
    } catch { toast.error('Không thể tải danh sách dự án.'); }
    finally { setLoading(false); }
  }, [workspace]);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  useEffect(() => {
    const handleTaskCreated = () => fetchProjects();
    window.addEventListener('taskCreated', handleTaskCreated);
    return () => window.removeEventListener('taskCreated', handleTaskCreated);
  }, [fetchProjects]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    try {
      setSubmitting(true);
      await apiClient('/projects', { method: 'POST', data: form });
      toast.success('Tạo dự án thành công!');
      setShowForm(false);
      setForm({ name: '', description: '', color: '#4F46E5' });
      fetchProjects();
    } catch (err: any) {
      toast.error(err.message || 'Có lỗi xảy ra.');
    } finally { setSubmitting(false); }
  };

  const handleArchive = async (id: string, isArchived: boolean) => {
    try {
      await apiClient(`/projects/${id}/archive`, { method: 'PATCH' });
      toast.success(isArchived ? 'Đã hủy lưu trữ dự án.' : 'Đã lưu trữ dự án.');
      fetchProjects();
    } catch { toast.error('Có lỗi xảy ra.'); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient(`/projects/${deleteTarget}`, { method: 'DELETE' });
      toast.success('Đã xóa dự án.');
      setDeleteTarget(null);
      fetchProjects();
    } catch { toast.error('Có lỗi xảy ra.'); }
  };

  const COLORS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#14B8A6'];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Dự án</h1>
          <p className="text-sm text-slate-500 mt-1">Quản lý các dự án trong workspace.</p>
        </div>
        {isManagerOrAdmin && (
          <Button onClick={() => setShowForm(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Tạo Dự Án
          </Button>
        )}
      </div>

      <div className="flex items-center gap-4 border-b border-slate-200 mb-6">
        <button
          onClick={() => setViewTab('active')}
          className={`pb-2 text-sm font-medium border-b-2 transition-colors ${viewTab === 'active' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          Đang chạy
        </button>
        <button
          onClick={() => setViewTab('archived')}
          className={`pb-2 text-sm font-medium border-b-2 transition-colors ${viewTab === 'archived' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          Lưu trữ
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-800 mb-4">Tạo dự án mới</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tên dự án *</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Website Redesign..."
                maxLength={100}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Mô tả</label>
              <textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Mô tả dự án..."
                rows={2}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none resize-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Màu sắc</label>
              <div className="flex gap-2 flex-wrap">
                {COLORS.map(c => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setForm(f => ({ ...f, color: c }))}
                    className={`w-7 h-7 rounded-full transition-transform hover:scale-110 ${form.color === c ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />Đang tạo...</span>
                ) : 'Tạo dự án'}
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Hủy</Button>
            </div>
          </form>
        </div>
      )}

      {/* Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex gap-3 mb-4">
                <Skeleton className="w-10 h-10 rounded-lg flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state — design-system 7.1 */}
      {!loading && projects.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <FolderOpen className="w-12 h-12 text-slate-300" />
          <div>
            <p className="font-medium text-slate-700">Chưa có project nào.</p>
            <p className="text-sm text-slate-500 mt-1">Tạo project đầu tiên để bắt đầu.</p>
          </div>
          {isManagerOrAdmin && (
            <Button onClick={() => setShowForm(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Tạo Project
            </Button>
          )}
        </div>
      )}

      {/* Project grid */}
      {!loading && projects.filter(p => viewTab === 'archived' ? !!p.archived_at : !p.archived_at).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.filter(p => viewTab === 'archived' ? !!p.archived_at : !p.archived_at).map(p => {
            const rate = p.taskStats?.total > 0
              ? Math.round((p.taskStats.done / p.taskStats.total) * 100) : 0;

            return (
              <div
                key={p.id}
                className={`bg-white rounded-xl border border-slate-200 hover:shadow-md transition-all duration-150 overflow-hidden
                  ${p.archived_at ? 'opacity-60' : ''}
                `}
              >
                <div className="p-5">
                  <div className="flex items-start gap-3 mb-3">
                    <div
                      className="w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center text-white font-bold text-lg"
                      style={{ backgroundColor: p.color }}
                    >
                      {p.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3
                          className="font-semibold text-slate-800 truncate cursor-pointer hover:text-indigo-600"
                          onClick={() => router.push(`/app/projects/${p.id}`)}
                        >{p.name}</h3>
                        {p.archived_at && (
                          <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold uppercase flex-shrink-0">
                            Lưu trữ
                          </span>
                        )}
                      </div>
                      {p.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{p.description}</p>
                      )}
                    </div>
                    {isManagerOrAdmin && (
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex items-center justify-center w-8 h-8 rounded-md hover:bg-slate-100 transition-colors text-slate-500 flex-shrink-0">
                          <MoreHorizontal className="w-4 h-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleArchive(p.id, !!p.archived_at)}>
                            <Archive className="w-4 h-4 mr-2" />
                            {p.archived_at ? 'Hủy lưu trữ' : 'Lưu trữ'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>

                  {/* Task stats */}
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      {p.taskStats?.done ?? 0}/{p.taskStats?.total ?? 0} task hoàn thành
                    </span>
                    <span className="font-semibold text-slate-700">{rate}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
