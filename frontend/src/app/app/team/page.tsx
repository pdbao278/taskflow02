'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  DndContext, closestCorners, PointerSensor, KeyboardSensor,
  useSensor, useSensors, DragOverlay, useDroppable
} from '@dnd-kit/core';
import {
  SortableContext, verticalListSortingStrategy, useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { LayoutDashboard, MessageSquare, Clock, Plus, Search, X as XIcon, User } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { TaskSlideOver } from '@/features/tasks/components/TaskSlideOver';
import { CreateTaskSheet } from '@/features/tasks/components/CreateTaskSheet';
import { toast } from 'sonner';

// Priority badge per design-system 3.4
const PRIORITY_STYLES: Record<string, string> = {
  URGENT: 'bg-rose-600 text-white',
  HIGH: 'bg-orange-500 text-white',
  MEDIUM: 'bg-sky-500 text-white',
  LOW: 'bg-slate-400 text-white',
};

const COLUMNS = [
  { id: 'TODO', title: 'Cần làm', bg: 'bg-slate-50', border: 'border-slate-200', dot: 'bg-slate-400' },
  { id: 'IN_PROGRESS', title: 'Đang làm', bg: 'bg-blue-50', border: 'border-blue-200', dot: 'bg-blue-500' },
  { id: 'IN_REVIEW', title: 'Chờ duyệt', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500' },
  { id: 'DONE', title: 'Hoàn thành', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
];

// ===================== Droppable Column Wrapper =====================
function DroppableColumn({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`p-2 flex-1 overflow-y-auto space-y-2 min-h-[120px] rounded-lg transition-colors ${isOver ? 'bg-indigo-50/60 ring-2 ring-indigo-300/30' : ''}`}>
      {children}
    </div>
  );
}

// ===================== Draggable Task Card =====================
function TaskCard({ task, onClick, canDrag }: { task: any; onClick: () => void; canDrag: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
    disabled: !canDrag
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const now = new Date();
  const isOverdue = task.due_date && new Date(task.due_date) < now && task.status !== 'DONE';
  const assigneeName: string | null = task.assignee?.name ?? null;

  const displayAssigneeName = task.isAssigneeRemoved ? '[Removed User]' : assigneeName;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={!canDrag ? "Chỉ assignee hoặc Manager mới có thể kéo thả trạng thái." : undefined}
      className={`bg-white rounded-lg border border-slate-200 p-3 ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed opacity-80'} select-none
        hover:border-indigo-300 hover:shadow-sm transition-all duration-150
        ${isDragging ? 'shadow-lg border-indigo-400 rotate-1' : ''}
      `}
    >
      <div className="flex items-center gap-1 mb-2">
        {task.project && (
          <span
            className="text-[10px] font-bold uppercase tracking-wider truncate"
            style={{ color: task.project.color }}
          >{task.project.name}</span>
        )}
        <span className={`ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded uppercase flex-shrink-0 ${PRIORITY_STYLES[task.priority] || 'bg-slate-400 text-white'}`}>
          {task.priority}
        </span>
      </div>
      <div className="flex items-center gap-2 mb-2">
        <p className="text-sm font-medium text-slate-800 leading-snug line-clamp-2 flex-1">{task.title}</p>
        {isOverdue && (
          <span className="text-[9px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded uppercase flex-shrink-0 shadow-sm animate-pulse">Quá hạn</span>
        )}
      </div>
      <div className="flex items-center justify-between text-slate-400">
        <div className="flex items-center gap-2 text-xs">
          {task.due_date && (
            <span className={`flex items-center gap-1 ${isOverdue ? 'text-rose-500 font-medium' : ''}`}>
              <Clock className="w-3 h-3" />
              {new Date(task.due_date).getDate()}/{new Date(task.due_date).getMonth() + 1}
              {isOverdue && <span className="bg-rose-100 text-rose-600 px-1 rounded text-[9px] font-bold ml-0.5">!</span>}
            </span>
          )}
          {task._count?.comments > 0 && (
            <span className="flex items-center gap-0.5">
              <MessageSquare className="w-3 h-3" />
              {task._count.comments}
            </span>
          )}
        </div>
        {displayAssigneeName ? (
          <div className="flex items-center gap-1 flex-shrink-0 max-w-[50%]">
            <Avatar className="w-5 h-5 flex-shrink-0">
              <AvatarFallback className={`text-[9px] font-bold ${task.isAssigneeRemoved ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'}`}>
                {displayAssigneeName === '[Removed User]' ? 'RM' : displayAssigneeName.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span className={`text-[11px] truncate font-medium ${task.isAssigneeRemoved ? 'text-rose-600' : 'text-slate-500'}`}>
              {displayAssigneeName}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1 flex-shrink-0" title="Chưa giao">
            <div className="w-5 h-5 rounded-full border-2 border-dashed border-slate-200 flex items-center justify-center">
              <User className="w-2.5 h-2.5 text-slate-300" />
            </div>
            <span className="text-[11px] text-slate-400 italic">Chưa giao</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ===================== Main Page =====================
export default function TeamBoardPage() {
  const { workspace } = useAuthStore();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Filters (FR-08)
  const [filterAssignee, setFilterAssignee] = useState('');
  const [filterProject, setFilterProject] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterDueFrom, setFilterDueFrom] = useState('');
  const [filterDueTo, setFilterDueTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [members, setMembers] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);

  // Debounce search 300ms (FR-08, FR-12)
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const handleSearchChange = (val: string) => {
    setSearchInput(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => setSearchQuery(val), 300);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const fetchTasks = useCallback(async () => {
    if (!workspace) return;
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterAssignee) params.set('assigneeId', filterAssignee);
      if (filterProject) params.set('projectId', filterProject);
      if (filterPriority) params.set('priority', filterPriority);
      if (searchQuery) params.set('search', searchQuery);
      const url = `/tasks${params.toString() ? `?${params}` : ''}`;
      const data = await apiClient<any[]>(url);
      let result = Array.isArray(data) ? data : [];

      // Client-side due date range filter (FR-08)
      if (filterDueFrom) {
        const from = new Date(filterDueFrom);
        result = result.filter(t => t.due_date && new Date(t.due_date) >= from);
      }
      if (filterDueTo) {
        const to = new Date(filterDueTo);
        to.setHours(23, 59, 59, 999);
        result = result.filter(t => t.due_date && new Date(t.due_date) <= to);
      }

      setTasks(result);
    } catch { toast.error('Không thể tải bảng team.'); }
    finally { setLoading(false); }
  }, [workspace, filterAssignee, filterProject, filterPriority, searchQuery, filterDueFrom, filterDueTo]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  useEffect(() => {
    const handleTaskCreated = () => fetchTasks();
    window.addEventListener('taskCreated', handleTaskCreated);
    return () => window.removeEventListener('taskCreated', handleTaskCreated);
  }, [fetchTasks]);

  useEffect(() => {
    if (!workspace) return;
    const fetchMeta = async () => {
      try {
        const [m, p] = await Promise.all([
          apiClient<any>(`/workspaces/${workspace.id}/members`),
          apiClient<any[]>('/projects'),
        ]);
        const memberList = Array.isArray(m) ? m : (m.members ?? m.items ?? []);
        // Only ACTIVE members in filters (not PENDING invites)
        setMembers(memberList.filter((mem: any) => mem.status !== 'PENDING'));
        setProjects(Array.isArray(p) ? p : []);
      } catch {}
    };
    fetchMeta();
  }, [workspace]);

  // Guard: MEMBER blocked per PRD FR-08
  if (workspace && workspace.role === 'MEMBER') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center">
        <LayoutDashboard className="w-12 h-12 text-slate-300" />
        <div>
          <p className="font-semibold text-slate-700">Không có quyền truy cập</p>
          <p className="text-sm text-slate-500 mt-1">Tính năng này chỉ dành cho Manager và Admin.</p>
        </div>
      </div>
    );
  }

  const clearAllFilters = () => {
    setFilterAssignee('');
    setFilterProject('');
    setFilterPriority('');
    setFilterDueFrom('');
    setFilterDueTo('');
    setSearchInput('');
    setSearchQuery('');
  };

  const hasActiveFilters = filterAssignee || filterProject || filterPriority || filterDueFrom || filterDueTo || searchQuery;

  const handleDragStart = ({ active }: any) => setActiveId(active.id);

  const handleDragEnd = async ({ active, over }: any) => {
    setActiveId(null);
    if (!over) return;

    const taskId = active.id as string;
    const overId = over.id as string;
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // Determine target status: drop on column or on another task
    const isColumn = COLUMNS.some(c => c.id === overId);
    const overTask = tasks.find(t => t.id === overId);
    const targetStatus = isColumn ? overId : overTask?.status;

    if (!targetStatus || targetStatus === task.status) return;

    // Optimistic update
    const prevTasks = [...tasks];
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: targetStatus } : t));

    try {
      await apiClient(`/tasks/${taskId}/status`, { method: 'PATCH', data: { status: targetStatus } });
      toast.success(`Đã chuyển sang "${COLUMNS.find(c => c.id === targetStatus)?.title}"`);
    } catch (err: any) {
      toast.error('Không thể đổi trạng thái. Đã hoàn tác.');
      setTasks(prevTasks); // Rollback
    }
  };

  const activeTask = tasks.find(t => t.id === activeId);

  const currentUser = useAuthStore.getState().user;
  const isMember = workspace?.role === 'MEMBER';

  return (
    <div className="flex flex-col h-full">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-heading">Bảng Team</h1>
          <p className="text-sm text-slate-500 mt-1">Kéo thả để cập nhật trạng thái.</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          Tạo Task
        </Button>
      </div>

      {/* Filter toolbar (FR-08) */}
      <div className="space-y-3 mb-5">
        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={e => handleSearchChange(e.target.value)}
            placeholder="Tìm kiếm task theo tiêu đề..."
            className="w-full pl-9 pr-9 py-2 text-sm border border-slate-200 rounded-lg bg-white outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"
          />
          {searchInput && (
            <button
              onClick={() => { setSearchInput(''); setSearchQuery(''); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter row */}
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={filterAssignee}
            onChange={e => setFilterAssignee(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:border-indigo-300 outline-none focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">Tất cả thành viên</option>
            <option value="unassigned">Chưa giao</option>
            {members.map((m: any) => (
              <option key={m.user?.id || m.userId} value={m.user?.id || m.userId}>
                {m.user?.name || m.name}
              </option>
            ))}
          </select>

          <select
            value={filterProject}
            onChange={e => setFilterProject(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:border-indigo-300 outline-none focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">Tất cả dự án</option>
            {projects.map((p: any) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <select
            value={filterPriority}
            onChange={e => setFilterPriority(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:border-indigo-300 outline-none focus:ring-2 focus:ring-indigo-100"
          >
            <option value="">Tất cả mức ưu tiên</option>
            <option value="URGENT">Khẩn cấp</option>
            <option value="HIGH">Cao</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="LOW">Thấp</option>
          </select>

          {/* Due date range (FR-08 G-02) */}
          <div className="flex items-center gap-1.5 text-sm">
            <span className="text-slate-500 text-xs whitespace-nowrap">Hạn từ</span>
            <input
              type="date"
              value={filterDueFrom}
              onChange={e => setFilterDueFrom(e.target.value)}
              className="border border-slate-200 rounded-lg px-2 py-1.5 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"
            />
            <span className="text-slate-400 text-xs">—</span>
            <input
              type="date"
              value={filterDueTo}
              onChange={e => setFilterDueTo(e.target.value)}
              className="border border-slate-200 rounded-lg px-2 py-1.5 text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-300"
            />
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="text-sm text-slate-500 hover:text-indigo-600 px-2 py-1 transition-colors flex items-center gap-1"
            >
              <XIcon className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>
      </div>

      {/* Kanban skeleton */}
      {loading && (
        <div className="flex gap-4 overflow-x-auto flex-1 items-start">
          {COLUMNS.map(col => (
            <div key={col.id} className={`w-72 flex-shrink-0 rounded-xl border ${col.border} p-3 space-y-2`}>
              <Skeleton className="h-6 w-24 mb-2" />
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-white rounded-lg border border-slate-100 p-3 space-y-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Kanban board */}
      {!loading && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto flex-1 items-start pb-4 min-h-0">
            {COLUMNS.map(col => {
              const colTasks = tasks.filter(t => t.status === col.id);
              return (
                <div
                  key={col.id}
                  className={`w-72 min-w-[280px] flex-shrink-0 rounded-xl border ${col.border} ${col.bg} flex flex-col max-h-full`}
                >
                  <div className="flex items-center justify-between px-3 py-3 border-b border-inherit">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                      <span className="text-sm font-semibold text-slate-700">{col.title}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-100">
                      {colTasks.length}
                    </span>
                  </div>

                  {/* Droppable column with useDroppable hook — enables drop on empty columns */}
                  <DroppableColumn id={col.id}>
                    <SortableContext
                      id={col.id}
                      items={colTasks.map(t => t.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {colTasks.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 py-8 text-slate-400 text-xs">
                          <LayoutDashboard className="w-6 h-6 opacity-30" />
                          Kéo task vào đây
                        </div>
                      ) : colTasks.map(t => {
                        const isAssigneeRemoved = t.assignee_id && !members.some(m => (m.user?.id || m.userId || m.user_id) === t.assignee_id);
                        const isAssignee = t.assigneeId === currentUser?.id || t.assignee?.id === currentUser?.id || (t.assignee && t.assignee.userId === currentUser?.id);
                        const canDrag = !isMember || isAssignee;
                        return (
                          <TaskCard
                            key={t.id}
                            task={{ ...t, isAssigneeRemoved }}
                            onClick={() => setSelectedTaskId(t.id)}
                            canDrag={canDrag}
                          />
                        );
                      })}
                    </SortableContext>
                  </DroppableColumn>
                </div>
              );
            })}
          </div>

          <DragOverlay>
            {activeTask && (
              <div className="bg-white rounded-lg border-2 border-indigo-400 shadow-2xl p-3 w-72 rotate-2 opacity-95">
                <p className="text-sm font-medium text-slate-800">{activeTask.title}</p>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {selectedTaskId && (
        <TaskSlideOver
          taskId={selectedTaskId}
          open={!!selectedTaskId}
          onClose={() => { setSelectedTaskId(null); fetchTasks(); }}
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
