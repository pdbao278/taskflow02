'use client';

import { useEffect, useState, useCallback, startTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  ClipboardList, Users, FolderOpen, BarChart2, Settings,
  Bell, LogOut, Menu, X, ChevronRight, Trash2, ChevronsUpDown, Check, Plus
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { apiClient } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuGroup } from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CreateTaskSheet } from '@/features/tasks/components/CreateTaskSheet';

const queryClient = new QueryClient();

function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, workspace, setWorkspace, isHydrated, logout } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showGlobalCreate, setShowGlobalCreate] = useState(false);

  // Auth + workspace check
  useEffect(() => {
    if (!isHydrated) return;
    if (!user) { router.replace('/login'); return; }

    const init = async () => {
      try {
        let ws = workspace;
        if (!ws) {
          const data = await apiClient<any>('/workspaces/current');
          ws = { id: data.id, name: data.name, role: data.myRole };
          setWorkspace(ws);
        }
      } catch {
        router.replace('/onboarding');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [user, workspace, isHydrated, router, setWorkspace]);

  // Multi-tab logout via BroadcastChannel (requirements.md 4.4)
  useEffect(() => {
    const bc = new BroadcastChannel('taskflow_auth');
    bc.onmessage = (e) => {
      if (e.data?.type === 'auth:logout') {
        logout();
        router.replace('/login');
      }
    };
    
    // Listen to local auth:expired from api-client
    const handleExpired = () => {
      logout();
      router.replace('/login');
    };
    window.addEventListener('auth:expired', handleExpired);

    return () => {
      bc.close();
      window.removeEventListener('auth:expired', handleExpired);
    };
  }, [router, logout]);

  // Notification unread count — TanStack Query polling every 10s (FR-09)
  const { data: countData } = useQuery({
    queryKey: ['notification-count', workspace?.id],
    queryFn: () => apiClient<{ unreadCount: number }>('/notifications/count'),
    refetchInterval: 10_000,
    enabled: !!workspace,
  });
  const unreadCount = countData?.unreadCount ?? 0;

  // Fetch all user workspaces for switcher
  const { data: workspaces = [] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiClient<any[]>('/workspaces'),
    enabled: !!user,
  });

  const handleSwitchWorkspace = (ws: any) => {
    if (workspace?.id === ws.id) return;
    startTransition(() => {
      setWorkspace({ id: ws.id, name: ws.name, role: ws.role });
      queryClient.clear();
      router.push('/app/my-tasks');
      setSidebarOpen(false);
    });
  };

  const [notifications, setNotifications] = useState<any[]>([]);
  const fetchNotifications = useCallback(async () => {
    if (!workspace) return;
    try {
      const data = await apiClient<{ items: any[] }>('/notifications?pageSize=30');
      setNotifications(data.items);
    } catch {}
  }, [workspace]);

  const toggleReadStatus = async (id: string, isRead: boolean) => {
    try {
      const endpoint = isRead ? `/notifications/${id}/unread` : `/notifications/${id}/read`;
      await apiClient(endpoint, { method: 'PATCH' });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read_at: isRead ? null : new Date() } : n));
      queryClient.invalidateQueries({ queryKey: ['notification-count'] });
    } catch {}
  };

  const markAllRead = async () => {
    try {
      await apiClient('/notifications/read-all', { method: 'PATCH' });
      setNotifications(prev => prev.map(n => ({ ...n, read_at: new Date() })));
      queryClient.invalidateQueries({ queryKey: ['notification-count'] });
    } catch {}
  };

  const handleLogout = async () => {
    try {
      await apiClient('/auth/logout', { method: 'POST' });
    } finally {
      const bc = new BroadcastChannel('taskflow_auth');
      bc.postMessage({ type: 'auth:logout' });
      bc.close();
      logout();
      router.replace('/login');
    }
  };

  if (!isHydrated || loading) {
    return (
      <div className="flex h-screen">
        <div className="w-60 bg-slate-900 p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full bg-slate-700" />
          ))}
        </div>
        <div className="flex-1 p-8 space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!user || !workspace) return null;

  const isAdmin = workspace.role === 'ADMIN';
  const isManagerOrAdmin = workspace.role !== 'MEMBER';

  // Nav items per design-system 9
  const navItems = [
    { label: 'Việc của tôi', href: '/app/my-tasks', icon: ClipboardList, always: true },
    { label: 'Team Board', href: '/app/team', icon: Users, always: false, guard: isManagerOrAdmin },
    { label: 'Dự án', href: '/app/projects', icon: FolderOpen, always: true },
    { label: 'Báo cáo', href: '/app/reports', icon: BarChart2, always: false, guard: isManagerOrAdmin },
    { label: 'Thành viên', href: '/app/settings/members', icon: Settings, always: false, guard: isAdmin },
    { label: 'Thùng rác', href: '/app/trash', icon: Trash2, always: false, guard: isAdmin },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 font-sans">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — 240px per design-system 8.1 */}
      <aside className={`
        w-60 flex-shrink-0 bg-[#0F172A] flex flex-col
        fixed lg:relative inset-y-0 left-0 z-50
        transition-transform duration-300 lg:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-700">
          <span className="font-bold text-lg text-white tracking-tight font-heading">TaskFlow</span>
          <button onClick={() => setSidebarOpen(false)} className="text-slate-400 hover:text-white lg:hidden">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="px-4 py-3 border-b border-slate-700">
          <div className="text-xs text-slate-400 mb-1">Workspace</div>
          <DropdownMenu>
            <DropdownMenuTrigger className="w-full flex items-center justify-between text-left p-2 -mx-2 rounded-md hover:bg-slate-800 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-white truncate">{workspace.name}</div>
                <div className="mt-1 flex items-center gap-2">
                  {workspace.role === 'ADMIN' && <span className="text-[10px] bg-violet-100/10 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded">ADMIN</span>}
                  {workspace.role === 'MANAGER' && <span className="text-[10px] bg-indigo-100/10 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded">MANAGER</span>}
                  {workspace.role === 'MEMBER' && <span className="text-[10px] bg-slate-800 text-slate-300 border border-slate-600 px-2 py-0.5 rounded">MEMBER</span>}
                </div>
              </div>
              <ChevronsUpDown className="w-4 h-4 text-slate-400 flex-shrink-0 ml-2" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60 bg-slate-800 border-slate-700 text-white shadow-xl" align="start">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs text-slate-400 font-normal">Chuyển đổi Workspace</DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-slate-700" />
                <div className="max-h-[300px] overflow-y-auto">
                  {workspaces.map((ws: any) => (
                    <DropdownMenuItem 
                      key={ws.id} 
                      onClick={() => handleSwitchWorkspace(ws)}
                      className={`flex items-center justify-between cursor-pointer focus:bg-slate-700 focus:text-white ${workspace.id === ws.id ? 'bg-slate-700' : ''}`}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium truncate">{ws.name}</span>
                        <span className="text-[10px] text-slate-400">{ws.role}</span>
                      </div>
                      {workspace.id === ws.id && <Check className="w-4 h-4 text-indigo-400 ml-2 flex-shrink-0" />}
                    </DropdownMenuItem>
                  ))}
                </div>
              </DropdownMenuGroup>
              <DropdownMenuSeparator className="bg-slate-700" />
              <DropdownMenuItem 
                onClick={() => router.push('/onboarding')}
                className="cursor-pointer text-indigo-300 focus:bg-slate-700 focus:text-indigo-300"
              >
                <Plus className="w-4 h-4 mr-2" />
                Tạo Workspace mới
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Global Create Task Action */}
        {isManagerOrAdmin && (
          <div className="px-4 py-3 border-b border-slate-700">
            <button
              onClick={() => setShowGlobalCreate(true)}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Tasks
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.filter(n => n.always || n.guard).map(item => {
            const isActive = pathname === item.href || pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                  transition-all duration-150
                  ${isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }
                `}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
                {isActive && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {/* User info + logout */}
        <div className="border-t border-slate-700 p-4">
          <div className="flex items-center gap-3">
            <Avatar className="w-8 h-8 border-2 border-slate-600">
              <AvatarFallback className="bg-indigo-600 text-white text-xs font-bold">
                {user.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-white truncate">{user.name}</div>
              <div className="text-xs text-slate-400 truncate">{user.email}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Đăng xuất"
              className="text-slate-400 hover:text-rose-400 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-6 gap-4 sticky top-0 z-30 flex-shrink-0">
          {/* Mobile hamburger */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-slate-500 lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Global search (FR-12) */}
          <div className="flex-1 max-w-lg relative">
            <GlobalSearch workspaceId={workspace.id} userRole={workspace.role} />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Notification bell */}
            <Popover>
              <PopoverTrigger
                onClick={fetchNotifications}
                className="relative flex items-center justify-center w-9 h-9 rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
                )}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0 rounded-xl overflow-hidden shadow-xl border-slate-200">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b">
                  <span className="font-semibold text-sm text-slate-800">Thông báo</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                    >
                      Đánh dấu tất cả đã đọc
                    </button>
                  )}
                </div>
                <div className="max-h-[350px] overflow-y-auto divide-y divide-slate-50">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      <Bell className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      Không có thông báo mới.
                    </div>
                  ) : notifications.map(n => (
                    <div
                      key={n.id}
                      className={`w-full text-left px-4 py-3 flex gap-3 transition-colors group ${
                        n.read_at ? 'bg-white opacity-60' : 'bg-indigo-50/40 hover:bg-indigo-50'
                      }`}
                    >
                      <button 
                        onClick={() => toggleReadStatus(n.id, !!n.read_at)}
                        className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 cursor-pointer ${n.read_at ? 'bg-slate-300 hover:bg-indigo-400' : 'bg-indigo-500 hover:bg-indigo-600'}`}
                        title={n.read_at ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}
                      />
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm ${!n.read_at ? 'font-medium text-slate-900' : 'text-slate-600'}`}>
                          {n.message}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {new Date(n.created_at).toLocaleString('vi-VN')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          <div className="max-w-[1440px] mx-auto px-8 py-6">
            {children}
          </div>
        </main>
      </div>

      <CreateTaskSheet
        open={showGlobalCreate}
        onClose={() => {
          setShowGlobalCreate(false);
          window.dispatchEvent(new Event('taskCreated'));
        }}
      />
    </div>
  );
}

// Global Search component (FR-12, debounce 300ms)
function GlobalSearch({ workspaceId, userRole }: { workspaceId: string; userRole: string }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!query.trim()) { setResults([]); setOpen(false); return; }
    const t = setTimeout(async () => {
      try {
        setSearching(true);
        const data = await apiClient<{ tasks: any[] }>(`/search?q=${encodeURIComponent(query)}`);
        setResults(data.tasks);
        setOpen(true);
      } catch {} finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-slate-100 rounded-full px-3 py-2 group focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-300 transition-all">
        <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          placeholder="Tìm kiếm công việc..."
          className="bg-transparent flex-1 text-sm outline-none text-slate-800 placeholder:text-slate-400 min-w-0"
        />
        {searching && (
          <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin flex-shrink-0" />
        )}
      </div>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-slate-500">
              <svg className="w-8 h-8 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <p className="text-sm">Không tìm thấy task nào với từ khóa này.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-50">
              {results.map(task => (
                <li key={task.id}>
                  <button
                    onMouseDown={() => {
                      setOpen(false);
                      setQuery('');
                      // Navigate to task (open slide-over via state — for now go to my-tasks)
                      router.push(`/app/my-tasks?taskId=${task.id}`);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-indigo-50 transition-colors flex items-center gap-3"
                  >
                    <div
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: task.project?.color || '#4F46E5' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800 truncate">{task.title}</div>
                      <div className="text-xs text-slate-400">{task.project?.name}</div>
                    </div>
                    <StatusBadge status={task.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// Status badge per design-system 3.3
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    TODO: 'bg-slate-100 text-slate-600',
    IN_PROGRESS: 'bg-blue-100 text-blue-700',
    IN_REVIEW: 'bg-amber-100 text-amber-700',
    DONE: 'bg-emerald-100 text-emerald-700',
  };
  const labels: Record<string, string> = {
    TODO: 'Todo', IN_PROGRESS: 'In Progress', IN_REVIEW: 'In Review', DONE: 'Done'
  };
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded flex-shrink-0 ${map[status] || 'bg-slate-100 text-slate-600'}`}>
      {labels[status] || status}
    </span>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AppLayoutInner>{children}</AppLayoutInner>
    </QueryClientProvider>
  );
}
