'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Trash2, AlertCircle, RefreshCcw } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// Status badge per design-system 3.3
const STATUS_STYLES: Record<string, string> = {
  TODO: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  IN_REVIEW: 'bg-amber-100 text-amber-700',
  DONE: 'bg-emerald-100 text-emerald-700',
};
const STATUS_LABELS: Record<string, string> = {
  TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', IN_REVIEW: 'Chờ duyệt', DONE: 'Hoàn thành'
};

// Priority badge per design-system 3.4
const PRIORITY_STYLES: Record<string, string> = {
  URGENT: 'bg-rose-600 text-white',
  HIGH: 'bg-orange-500 text-white',
  MEDIUM: 'bg-sky-500 text-white',
  LOW: 'bg-slate-400 text-white',
};

export default function TrashPage() {
  const { workspace } = useAuthStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (workspace && workspace.role !== 'ADMIN') {
      router.replace('/app/my-tasks');
    }
  }, [workspace, router]);

  // Lấy danh sách task đã xoá
  const fetchTrashedTasks = async () => {
    if (!workspace) return;
    try {
      setLoading(true);
      const data = await apiClient<any[]>('/tasks/trash');
      setTasks(data);
    } catch (e: any) {
      toast.error('Không thể tải thùng rác. ' + (e.message || ''));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTrashedTasks(); }, [workspace]);

  // Phục hồi task
  const restoreTask = async (taskId: string) => {
    try {
      await apiClient(`/tasks/${taskId}/restore`, { method: 'PATCH' });
      toast.success('Đã phục hồi task thành công.');
      setTasks(prev => prev.filter(t => t.id !== taskId));
    } catch (e: any) {
      toast.error(e.message || 'Lỗi khi khôi phục task.');
    }
  };

  // Guard: Not ADMIN
  if (workspace && workspace.role !== 'ADMIN') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center animate-pulse">
        <Skeleton className="w-12 h-12 rounded-full mb-2" />
        <Skeleton className="h-4 w-48" />
        <p className="text-sm text-slate-500 mt-2">Đang chuyển hướng về Việc của tôi...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Thùng rác</h1>
          <p className="text-sm text-slate-500 mt-1">Các công việc đã bị xoá. Sẽ tự động biến mất theo chính sách lưu trữ.</p>
        </div>
      </div>

      {workspace?.role === 'ADMIN' && (
        <>
          {/* Loading skeleton */}
          {loading && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 flex gap-3">
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <div className="flex gap-2">
                      <Skeleton className="h-5 w-16 rounded" />
                      <Skeleton className="h-5 w-20 rounded" />
                    </div>
                  </div>
                  <Skeleton className="h-9 w-28 rounded-lg" />
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!loading && tasks.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
              <Trash2 className="w-12 h-12 text-slate-300" />
              <div>
                <p className="font-medium text-slate-700">Thùng rác trống.</p>
                <p className="text-sm text-slate-500 mt-1">Không có task nào bị xoá.</p>
              </div>
            </div>
          )}

          {/* Task list */}
          {!loading && tasks.length > 0 && (
            <div className="space-y-3">
              {tasks.map(task => (
                <div
                  key={task.id}
                  className="w-full text-left bg-white rounded-xl border border-rose-200 p-4 pl-5 border-l-4 hover:shadow-sm transition-all flex items-center justify-between gap-4 group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <s className="font-medium text-slate-500 text-sm truncate">{task.title}</s>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      {task.project && (
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: task.project.color }} />
                          {task.project.name}
                        </span>
                      )}
                      {task.assignee && (
                        <span className="text-xs text-slate-400 flex items-center gap-1">
                          <span className="w-4 h-4 rounded-full bg-indigo-100 text-indigo-700 text-[9px] font-bold inline-flex items-center justify-center flex-shrink-0">
                            {task.assignee.name?.slice(0, 1).toUpperCase()}
                          </span>
                          {task.assignee.name}
                        </span>
                      )}
                      
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase flex-shrink-0 ${PRIORITY_STYLES[task.priority] || ''}`}>
                        {task.priority}
                      </span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded flex-shrink-0 ${STATUS_STYLES[task.status] || ''}`}>
                        {STATUS_LABELS[task.status] || task.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Button variant="outline" size="sm" onClick={() => restoreTask(task.id)} className="gap-2 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 border-indigo-200">
                      <RefreshCcw className="w-3.5 h-3.5" />
                      Khôi phục
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
