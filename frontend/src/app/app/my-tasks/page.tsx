'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ClipboardList, CheckCircle2, Clock, Plus, ArrowLeft, Eye } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { TaskSlideOver } from '@/features/tasks/components/TaskSlideOver';
import { CreateTaskSheet } from '@/features/tasks/components/CreateTaskSheet';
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

export default function MyTasksPage() {
  const { user, workspace } = useAuthStore();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    searchParams.get('taskId')
  );
  const [showCreate, setShowCreate] = useState(false);

  // Read-only member view from Reports (US-05)
  const memberId = searchParams.get('memberId');
  const memberName = searchParams.get('memberName');
  const isReadOnlyView = !!(memberId && memberName);

  const fetchTasks = async () => {
    if (!workspace) return;
    try {
      setLoading(true);
      let url: string;
      if (isReadOnlyView && memberId) {
        // Manager xem task của member cụ thể (read-only)
        const params = new URLSearchParams({ assigneeId: memberId });
        if (filter) params.set('status', filter);
        url = `/tasks?${params}`;
      } else {
        url = filter ? `/tasks/my-tasks?status=${filter}` : '/tasks/my-tasks';
      }
      const data = await apiClient<any[]>(url);
      setTasks(data);
    } catch (e: any) {
      toast.error('Không thể tải danh sách task.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTasks(); }, [workspace, filter, memberId]);

  useEffect(() => {
    const handleTaskCreated = () => fetchTasks();
    window.addEventListener('taskCreated', handleTaskCreated);
    return () => window.removeEventListener('taskCreated', handleTaskCreated);
  }, []);

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const isOverdue = (task: any) =>
    task.due_date && new Date(task.due_date) < now && task.status !== 'DONE';

  const overdue = tasks.filter(isOverdue);
  const upcoming = tasks.filter(t => !isOverdue(t));

  const filterOptions = [
    { label: 'Tất cả', value: '' },
    { label: 'Cần làm', value: 'TODO' },
    { label: 'Đang làm', value: 'IN_PROGRESS' },
  ];

  return (
    <div>
      {/* Read-only view banner (Manager xem task của member) */}
      {isReadOnlyView && (
        <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-lg p-3 flex items-center gap-3">
          <Eye className="w-4 h-4 text-indigo-600 flex-shrink-0" />
          <span className="text-sm text-indigo-700">
            Đang xem task của <strong>{memberName}</strong> (chế độ xem)
          </span>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto gap-1.5 text-indigo-600 border-indigo-200"
            onClick={() => router.back()}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại báo cáo
          </Button>
        </div>
      )}

      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">
            {isReadOnlyView ? `Task của ${memberName}` : 'Việc của tôi'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isReadOnlyView ? 'Danh sách công việc được giao cho thành viên này.' : 'Tất cả công việc được giao cho bạn.'}
          </p>
        </div>
        {/* Hide create button in read-only mode */}
        {!isReadOnlyView && (
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Tạo Task
          </Button>
        )}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 mb-6 flex-wrap">
        {filterOptions.map(opt => (
          <button
            key={opt.value}
            onClick={() => setFilter(opt.value)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === opt.value
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Loading skeleton — 5 items per design-system 7.2 */}
      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 flex gap-3">
              <Skeleton className="h-4 w-4 mt-0.5 rounded flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded" />
                  <Skeleton className="h-5 w-20 rounded" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state — per design-system 7.1 */}
      {!loading && tasks.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-20 text-center">
          <ClipboardList className="w-12 h-12 text-slate-300" />
          <div>
            <p className="font-medium text-slate-700">Bạn chưa có task nào.</p>
            <p className="text-sm text-slate-500 mt-1">Hãy liên hệ Manager để được assign công việc.</p>
          </div>
        </div>
      )}

      {/* Task list */}
      {!loading && tasks.length > 0 && (
        <div className="space-y-6">
          {/* Overdue section */}
          {overdue.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <h2 className="text-sm font-semibold text-rose-600 uppercase tracking-wider">Quá hạn</h2>
                <span className="text-xs bg-rose-100 text-rose-600 px-2 py-0.5 rounded font-medium">{overdue.length}</span>
              </div>
              <div className="space-y-2">
                {overdue.map(task => <TaskRow key={task.id} task={task} overdue onClick={() => setSelectedTaskId(task.id)} />)}
              </div>
            </section>
          )}

          {/* Other tasks */}
          {upcoming.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2 h-2 rounded-full bg-slate-300" />
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Công việc</h2>
              </div>
              <div className="space-y-2">
                {upcoming.map(task => <TaskRow key={task.id} task={task} onClick={() => setSelectedTaskId(task.id)} />)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Task Detail Slide-over */}
      {selectedTaskId && (
        <TaskSlideOver
          taskId={selectedTaskId}
          open={!!selectedTaskId}
          onClose={() => { setSelectedTaskId(null); fetchTasks(); }}
          readOnly={isReadOnlyView}
        />
      )}

      {/* Create Task Sheet */}
      <CreateTaskSheet
        open={showCreate}
        onClose={() => { setShowCreate(false); fetchTasks(); }}
      />
    </div>
  );
}

function TaskRow({ task, overdue, onClick }: { task: any; overdue?: boolean; onClick: () => void }) {
  const dueDate = task.due_date ? new Date(task.due_date) : null;

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-white rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm transition-all duration-150 p-4 flex items-start gap-4 group"
    >
      <div className={`w-4 h-4 rounded border-2 mt-0.5 flex-shrink-0 ${overdue ? 'border-rose-400' : 'border-slate-300 group-hover:border-indigo-400'}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-slate-800 text-sm truncate">{task.title}</span>
          {overdue && (
            <span className="text-[10px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded uppercase flex-shrink-0">Quá hạn</span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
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
          {dueDate && (
            <span className={`text-xs flex items-center gap-1 ${overdue ? 'text-rose-500 font-medium' : 'text-slate-400'}`}>
              <Clock className="w-3 h-3" />
              {dueDate.getDate()}/{dueDate.getMonth() + 1}/{dueDate.getFullYear()}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${PRIORITY_STYLES[task.priority] || ''}`}>
          {task.priority}
        </span>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${STATUS_STYLES[task.status] || ''}`}>
          {STATUS_LABELS[task.status] || task.status}
        </span>
      </div>
    </button>
  );
}
