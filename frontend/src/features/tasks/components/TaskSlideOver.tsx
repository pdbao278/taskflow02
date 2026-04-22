'use client';

import { useEffect, useState, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import { vi as viLocale } from 'date-fns/locale';
import { Loader2, X, Trash2, AlertTriangle } from 'lucide-react';

import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';

// Status badge per design-system 3.3
const STATUS_STYLES: Record<string, string> = {
  TODO: 'bg-slate-100 text-slate-600',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  IN_REVIEW: 'bg-amber-100 text-amber-700',
  DONE: 'bg-emerald-100 text-emerald-700',
};
const STATUS_OPTIONS = [
  { value: 'TODO', label: 'Cần làm' },
  { value: 'IN_PROGRESS', label: 'Đang làm' },
  { value: 'IN_REVIEW', label: 'Chờ duyệt' },
  { value: 'DONE', label: 'Hoàn thành' },
];

// Priority badge per design-system 3.4
const PRIORITY_STYLES: Record<string, string> = {
  URGENT: 'bg-rose-600 text-white',
  HIGH: 'bg-orange-500 text-white',
  MEDIUM: 'bg-sky-500 text-white',
  LOW: 'bg-slate-400 text-white',
};

// Activity type labels
const ACT_LABELS: Record<string, (a: any) => React.ReactNode> = {
  CREATED: () => 'đã tạo công việc này',
  STATUS_CHANGED: (a) => {
    const labels: Record<string, string> = {
      TODO: 'Cần làm',
      IN_PROGRESS: 'Đang làm',
      IN_REVIEW: 'Chờ duyệt',
      DONE: 'Hoàn thành'
    };
    const oldVal = labels[a.old_value] || a.old_value;
    const newVal = labels[a.new_value] || a.new_value;
    return (
      <>
        đã thay đổi trạng thái từ <s className="text-slate-400">{oldVal}</s> sang <b>{newVal}</b>
      </>
    );
  },
  ASSIGNED: (a) => {
    if (!a.new_value) return 'đã xóa người phụ trách';
    return 'đã cập nhật người phụ trách';
  },
  EDITED: (a) => {
    const fields: Record<string, string> = {
      title: 'tiêu đề',
      description: 'mô tả',
      project_id: 'dự án'
    };
    return `đã chỉnh sửa ${fields[a.field_changed] || a.field_changed}`;
  },
  PRIORITY_CHANGED: (a) => {
    const prios: Record<string, string> = {
      LOW: 'Thấp',
      MEDIUM: 'Trung bình',
      HIGH: 'Cao',
      URGENT: 'Khẩn cấp'
    };
    const oldVal = prios[a.old_value] || a.old_value;
    const newVal = prios[a.new_value] || a.new_value;
    return (
      <>
        đã đổi độ ưu tiên từ <s className="text-slate-400">{oldVal}</s> sang <b>{newVal}</b>
      </>
    );
  },
  DUE_DATE_CHANGED: () => 'đã cập nhật hạn chót',
  COMMENTED: () => 'đã bình luận',
  DELETED: () => <span className="text-rose-600 font-medium">đã xóa công việc này vào thùng rác</span>,
  RESTORED: () => <span className="text-emerald-600 font-medium">đã khôi phục công việc này từ thùng rác</span>,
};

interface Props {
  taskId: string;
  open: boolean;
  onClose: () => void;
  readOnly?: boolean;
}

export function TaskSlideOver({ taskId, open, onClose, readOnly = false }: Props) {
  const { user, workspace } = useAuthStore();
  const [task, setTask] = useState<any>(null);
  const [loadingTask, setLoadingTask] = useState(true);
  const [projects, setProjects] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'details' | 'comments' | 'activity'>('details');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [commenting, setCommenting] = useState(false);
  // @mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  const { register, handleSubmit, reset, setValue } = useForm<any>();
  const commentsEndRef = useRef<HTMLDivElement>(null);

  // Load task + meta
  useEffect(() => {
    if (!open || !taskId || !workspace) return;
    setLoadingTask(true);
    setActiveTab('details');

    const load = async () => {
      try {
        const [taskData, projs, mems] = await Promise.all([
          apiClient<any>(`/tasks/${taskId}`),
          apiClient<any[]>('/projects'),
          apiClient<any>(`/workspaces/${workspace.id}/members`),
        ]);
        setTask(taskData);
        setProjects(projs ?? []);
        const memberList = Array.isArray(mems) ? mems : (mems.members ?? mems.items ?? []);
        // Only ACTIVE members (not PENDING invites) for assignment and mentions
        setMembers(memberList.filter((m: any) => m.status !== 'PENDING'));

        reset({
          title: taskData.title,
          description: taskData.description || '',
          priority: taskData.priority,
          assigneeId: taskData.assignee_id || '',
          projectId: taskData.project_id,
          dueDate: taskData.due_date ? taskData.due_date.substring(0, 10) : '',
        });
      } catch (e: any) {
        toast.error('Không thể tải thông tin task.');
        onClose();
      } finally {
        setLoadingTask(false);
      }
    };
    load();
  }, [open, taskId, workspace]);

  const fetchComments = async () => {
    if (!taskId) return;
    try {
      const data = await apiClient<any[]>(`/tasks/${taskId}/comments`);
      setComments(Array.isArray(data) ? data : []);
    } catch {}
  };

  const fetchActivities = async () => {
    if (!taskId) return;
    try {
      const data = await apiClient<any[]>(`/tasks/${taskId}/activities`);
      setActivities(Array.isArray(data) ? data : []);
    } catch {}
  };

  // Load comments/activities when switching tabs
  useEffect(() => {
    if (!open || !taskId) return;
    if (activeTab === 'comments') fetchComments();
    if (activeTab === 'activity') fetchActivities();
  }, [activeTab, open, taskId]);

  // Auto-scroll comments to bottom
  useEffect(() => {
    if (activeTab === 'comments') {
      setTimeout(() => commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [comments, activeTab]);

  const handleSave = async (data: any) => {
    if (!task) return;
    try {
      setSaving(true);
      await apiClient(`/tasks/${task.id}`, { method: 'PATCH', data });
      toast.success('Đã lưu cập nhật!');
    } catch (err: any) {
      toast.error(err.message || 'Lỗi lưu công việc');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    try {
      setDeleting(true);
      await apiClient(`/tasks/${task.id}`, { method: 'DELETE' });
      toast.success(`Đã xóa task "${task.title}".`);
      setConfirmDelete(false);
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Không thể xóa task.');
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!task) return;
    const prevStatus = task.status;
    // Optimistic UI
    setTask((prev: any) => ({ ...prev, status: newStatus }));
    try {
      await apiClient(`/tasks/${task.id}/status`, { method: 'PATCH', data: { status: newStatus } });
      toast.success('Đã cập nhật trạng thái!');
    } catch (err: any) {
      setTask((prev: any) => ({ ...prev, status: prevStatus }));
      toast.error('Không thể đổi trạng thái. Đã hoàn tác.');
    }
  };

  const handlePostComment = async () => {
    if (!newComment.trim() || !task) return;
    try {
      setCommenting(true);
      await apiClient(`/tasks/${task.id}/comments`, { method: 'POST', data: { content: newComment } });
      setNewComment('');
      setMentionQuery(null);
      fetchComments();
      fetchActivities();
    } catch (err: any) {
      toast.error(err.message || 'Không thể gửi bình luận');
    } finally {
      setCommenting(false);
    }
  };

  // @mention autocomplete helpers
  const activeMembers = members.filter((m: any) => m.status !== 'PENDING');
  const mentionResults = mentionQuery !== null
    ? activeMembers.filter((m: any) => {
        const name = (m.user?.name || m.name || '').toLowerCase();
        return name.includes(mentionQuery.toLowerCase());
      }).slice(0, 5)
    : [];

  const handleCommentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setNewComment(val);
    // Detect @mention trigger
    const cursor = e.target.selectionStart ?? val.length;
    const textBefore = val.slice(0, cursor);
    const atMatch = textBefore.match(/@([\p{L}\p{N}]*)$/u);
    if (atMatch) {
      setMentionQuery(atMatch[1]);
      setMentionIndex(0);
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (memberName: string) => {
    const textarea = commentRef.current;
    if (!textarea) return;
    const cursor = textarea.selectionStart ?? newComment.length;
    const textBefore = newComment.slice(0, cursor);
    const textAfter = newComment.slice(cursor);
    const replaced = textBefore.replace(/@[\p{L}\p{N}]*$/u, `@${memberName} `);
    setNewComment(replaced + textAfter);
    setMentionQuery(null);
    setTimeout(() => {
      textarea.focus();
      const pos = replaced.length;
      textarea.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleCommentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery !== null && mentionResults.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIndex(i => Math.min(i + 1, mentionResults.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIndex(i => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const m = mentionResults[mentionIndex];
        insertMention(m.user?.name || m.name);
      }
      else if (e.key === 'Escape') { setMentionQuery(null); }
    } else if (e.key === 'Enter' && e.ctrlKey) {
      handlePostComment();
    }
  };

  const isManagerOrAdmin = workspace?.role === 'ADMIN' || workspace?.role === 'MANAGER';
  const isCreator = task?.created_by === user?.id;
  const isAssignee = task?.assignee_id === user?.id || task?.assignee?.id === user?.id;

  const canChangeStatus = !readOnly && (isManagerOrAdmin || isAssignee);
  const canEditDetails = !readOnly && (isManagerOrAdmin || isCreator);
  const canChangeAssignee = !readOnly && isManagerOrAdmin;

  const isAssigneeRemoved = task?.assignee_id && !members.some(m => (m.user?.id || m.userId || m.user_id) === task.assignee_id);

  // Render @mentions bold in comment content
  const renderComment = (content: string) => {
    const parts = content.split(/(@[\p{L}\p{N}]+)/gu);
    return parts.map((part, i) =>
      part.startsWith('@')
        ? <strong key={i} className="text-indigo-600 font-semibold">{part}</strong>
        : <span key={i}>{part}</span>
    );
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      {/* design-system 5.3: w-[480px] sm:max-w-[480px], overlay backdrop-blur-sm */}
      <SheetContent
        side="right"
        className="w-full sm:w-[480px] sm:max-w-[480px] p-0 flex flex-col overflow-hidden"
      >
        {loadingTask ? (
          <div className="p-6 space-y-4">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-24" />
            <div className="space-y-3 mt-6">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="space-y-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-9 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        ) : task ? (
          <>
            {/* Header */}
            <div className="px-6 pt-5 pb-0 border-b border-slate-200 bg-white">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1 min-w-0">
                  {/* Status selector */}
                  <select
                    value={task.status}
                    onChange={e => canChangeStatus && handleStatusChange(e.target.value)}
                    disabled={!canChangeStatus}
                    title={!canChangeStatus ? 'Chỉ assignee hoặc Manager mới có thể đổi trạng thái' : undefined}
                    className={`text-xs font-semibold px-2 py-1 rounded mb-2 border-0 outline-none ${
                        !canChangeStatus ? 'opacity-80 cursor-default' : 'cursor-pointer'
                    } ${STATUS_STYLES[task.status]}`}
                  >
                    {STATUS_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <h2 className="text-lg font-bold text-slate-900 font-heading leading-snug">
                    {task.title}
                  </h2>
                  {task.project && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: task.project.color }}
                      />
                      <span className="text-xs text-slate-500">{task.project.name}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 -mb-px">
                {(['details', 'comments', 'activity'] as const).map(tab => {
                  const label = tab === 'details' ? 'Chi tiết' : tab === 'comments' ? 'Bình luận' : 'Hoạt động';
                  const count = tab === 'comments' ? comments.length : tab === 'activity' ? activities.length : null;
                  return (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-1.5 ${
                        activeTab === tab
                          ? 'border-indigo-600 text-indigo-600'
                          : 'border-transparent text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {label}
                      {count !== null && count > 0 && (
                        <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded-full text-slate-600">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto">
              {/* Details tab */}
              {activeTab === 'details' && (
                <form id="task-detail-form" onSubmit={handleSubmit(handleSave)} className="p-6">
                  <fieldset disabled={!canEditDetails} className="space-y-5">
                    <div className="space-y-1.5">
                    <Label htmlFor="title">Tiêu đề *</Label>
                    <input
                      id="title"
                      {...register('title', { required: true })}
                      maxLength={200}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none"
                      placeholder="Tiêu đề công việc..."
                    />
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
                    <Label htmlFor="assigneeId">Người phụ trách</Label>
                    <select
                      id="assigneeId"
                      {...register('assigneeId')}
                      disabled={!canChangeAssignee}
                      className={`w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none ${!canChangeAssignee ? 'bg-slate-50 opacity-80 cursor-not-allowed' : ''}`}
                    >
                      <option value="">-- Chưa giao --</option>
                      {isAssigneeRemoved && (
                          <option value={task.assignee_id}>[Removed User]</option>
                      )}
                      {members.map((m: any) => {
                        const uid = m.user?.id || m.userId || m.user_id;
                        const uname = m.user?.name || m.name;
                        return <option key={uid} value={uid}>{uname}</option>;
                      })}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="projectId">Dự án</Label>
                    <select
                      id="projectId"
                      {...register('projectId')}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none"
                    >
                      {projects.map((p: any) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="description">Mô tả</Label>
                    <textarea
                      id="description"
                      {...register('description')}
                      rows={5}
                      maxLength={5000}
                      placeholder="Mô tả chi tiết công việc..."
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none resize-none disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                  </fieldset>
                </form>
              )}

              {/* Comments tab */}
              {activeTab === 'comments' && (
                <div className="flex flex-col h-full">
                  <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    {comments.length === 0 && (
                      <div className="text-center py-12 text-sm text-slate-500">
                        <p>Chưa có bình luận nào.</p>
                        <p className="text-xs mt-1 text-slate-400">Nhập @tên để nhắc đến đồng nghiệp.</p>
                      </div>
                    )}
                    {comments.map(c => (
                      <div key={c.id} className="flex gap-3">
                        <Avatar className="w-8 h-8 flex-shrink-0">
                          <AvatarFallback className="text-[10px] bg-indigo-100 text-indigo-700 font-bold">
                            {c.user.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-baseline gap-2 mb-1">
                            <span className="text-sm font-semibold text-slate-800">{c.user.name}</span>
                            <span className="text-xs text-slate-400">
                                {format(new Date(c.created_at), 'HH:mm dd/MM/yyyy')} 
                                <span className="ml-1 opacity-70">
                                  ({formatDistanceToNow(new Date(c.created_at), { addSuffix: true, locale: viLocale })})
                                </span>
                            </span>
                          </div>
                          <div className="bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-700 border border-slate-100 whitespace-pre-wrap">
                            {renderComment(c.content)}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={commentsEndRef} />
                  </div>
                  {/* Comment input with @mention autocomplete */}
                  {!readOnly && (
                    <div className="p-4 border-t border-slate-100 bg-white">
                      <div className="flex gap-2">
                      <Avatar className="w-8 h-8 flex-shrink-0">
                        <AvatarFallback className="text-[10px] bg-indigo-600 text-white font-bold">
                          {user?.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 flex gap-2 relative">
                        <div className="flex-1 relative">
                          <textarea
                            ref={commentRef}
                            value={newComment}
                            onChange={handleCommentChange}
                            onKeyDown={handleCommentKeyDown}
                            rows={2}
                            placeholder="Viết bình luận... (Dùng @tên để nhắc đến)"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none resize-none"
                          />
                          {/* @mention autocomplete dropdown */}
                          {mentionQuery !== null && mentionResults.length > 0 && (
                            <div className="absolute bottom-full left-0 mb-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg z-50 py-1 max-h-40 overflow-y-auto">
                              {mentionResults.map((m: any, idx: number) => {
                                const name = m.user?.name || m.name;
                                const email = m.user?.email || m.email;
                                return (
                                  <button
                                    key={m.userId || m.user?.id}
                                    type="button"
                                    onClick={() => insertMention(name)}
                                    className={`w-full text-left px-3 py-2 flex items-center gap-2 text-sm transition-colors ${
                                      idx === mentionIndex ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'
                                    }`}
                                  >
                                    <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                                      {name?.slice(0, 1).toUpperCase()}
                                    </span>
                                    <span className="font-medium truncate">{name}</span>
                                    <span className="text-xs text-slate-400 truncate ml-auto">{email}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <Button
                          size="sm"
                          className="self-end bg-indigo-600 hover:bg-indigo-700"
                          disabled={!newComment.trim() || commenting}
                          onClick={handlePostComment}
                        >
                          {commenting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Gửi'}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

              {/* Activity tab */}
              {activeTab === 'activity' && (
                <div className="p-4 space-y-3">
                  {activities.length === 0 && (
                    <div className="text-center py-12 text-sm text-slate-500">Chưa có hoạt động nào.</div>
                  )}
                  {activities.map(a => (
                    <div key={a.id} className="flex gap-3 group">
                      <div className="flex-shrink-0 mt-1">
                        <Avatar className="w-7 h-7">
                          <AvatarFallback className="text-[9px] bg-slate-100 text-slate-600 font-bold">
                            {a.user.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex-1 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100 text-sm">
                        <span className="font-semibold text-slate-800">{a.user.name}</span>
                        {' '}
                        <span className="text-slate-600">
                          {ACT_LABELS[a.action_type]?.(a) ?? a.action_type}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {format(new Date(a.created_at), 'HH:mm dd/MM/yyyy')}
                          <span className="ml-1 opacity-70">
                            ({formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: viLocale })})
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer — save + delete button for details tab */}
            {activeTab === 'details' && (
              <div className="px-6 py-4 border-t border-slate-200 bg-white flex-shrink-0">
                {/* Confirm delete dialog */}
                {!readOnly && confirmDelete && (
                  <div className="mb-3 bg-rose-50 border border-rose-200 rounded-lg p-3 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-rose-700">Xóa task này?</p>
                      <p className="text-xs text-rose-600 mt-0.5">Task sẽ vào thùng rác và có thể khôi phục.</p>
                      <div className="flex gap-2 mt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs"
                          onClick={() => setConfirmDelete(false)}
                        >Hủy</Button>
                        <Button
                          size="sm"
                          className="text-xs bg-rose-600 hover:bg-rose-700 text-white"
                          disabled={deleting}
                          onClick={handleDelete}
                        >
                          {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Xóa task'}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  {/* Delete button (Manager/Admin only) */}
                  {!readOnly && (workspace?.role === 'ADMIN' || workspace?.role === 'MANAGER') && !confirmDelete && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa task
                    </Button>
                  )}
                  {confirmDelete && <div />}
                  <div className="flex gap-3 ml-auto">
                    <Button variant="outline" onClick={onClose}>Đóng</Button>
                    {canEditDetails && (
                      <Button
                        form="task-detail-form"
                        type="submit"
                        disabled={saving}
                        className="bg-indigo-600 hover:bg-indigo-700"
                      >
                        {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Đang lưu...</> : 'Lưu cập nhật'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
