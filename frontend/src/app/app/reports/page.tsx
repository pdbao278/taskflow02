'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BarChart2, AlertCircle, CheckCircle2, TrendingUp, ArrowRight } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

export default function ReportsPage() {
  const { workspace } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [weekly, setWeekly] = useState<any[]>([]);
  const [memberStats, setMemberStats] = useState<any[]>([]);

  useEffect(() => {
    if (workspace && workspace.role === 'MEMBER') {
      router.replace('/app/my-tasks');
    }
  }, [workspace, router]);

  // Guard: MEMBER
  if (workspace && workspace.role === 'MEMBER') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center animate-pulse">
        <Skeleton className="w-12 h-12 rounded-full mb-2" />
        <Skeleton className="h-4 w-48" />
        <p className="text-sm text-slate-500 mt-2">Đang chuyển hướng về Việc của tôi...</p>
      </div>
    );
  }

  useEffect(() => {
    if (!workspace) return;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [weeklyData, statsData] = await Promise.all([
          apiClient<{ weeks: any[] }>('/reports/weekly-completion'),
          apiClient<{ members: any[] }>('/reports/member-stats'),
        ]);
        setWeekly(weeklyData.weeks.map(w => ({ name: w.label, completed: w.completed })));
        setMemberStats(statsData.members);
      } catch (err: any) {
        if (workspace.role !== 'MEMBER') {
          toast.error('Không thể tải báo cáo.');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [workspace]);

  const totalCompleted = weekly.reduce((s, w) => s + w.completed, 0);
  const totalOverdue = memberStats.reduce((s, m) => s + m.overdue, 0);
  const bestMember = [...memberStats].sort((a, b) => b.completionRate - a.completionRate)[0];

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-heading">Báo cáo năng suất</h1>
        <p className="text-sm text-slate-500 mt-1">Theo dõi tiến độ hoàn thành công việc của đội ngũ.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {loading ? (
          [1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 p-5">
              <Skeleton className="h-12 w-12 rounded-xl mb-3" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-8 w-1/2" />
            </div>
          ))
        ) : (
          <>
            <SummaryCard
              icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
              bg="bg-emerald-100"
              label="Task hoàn thành (4 tuần)"
              value={String(totalCompleted)}
            />
            <SummaryCard
              icon={<AlertCircle className="w-6 h-6 text-rose-600" />}
              bg="bg-rose-100"
              label="Task quá hạn hiện tại"
              value={String(totalOverdue)}
            />
            <SummaryCard
              icon={<TrendingUp className="w-6 h-6 text-indigo-600" />}
              bg="bg-indigo-100"
              label="Thành viên hiệu quả nhất"
              value={bestMember?.name ?? '—'}
              small
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-semibold text-slate-800 mb-5">Task hoàn thành theo tuần</h2>
          {loading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)', fontSize: 13 }}
                    cursor={{ fill: '#f1f5f9' }}
                  />
                  <Bar dataKey="completed" name="Hoàn thành" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Member stats */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 overflow-auto">
          <h2 className="text-base font-semibold text-slate-800 mb-5">Tiến độ thành viên</h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
            </div>
          ) : memberStats.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-500">Chưa có dữ liệu</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs font-semibold text-slate-500 uppercase border-b border-slate-100">
                  <th className="py-3 text-left">Thành viên</th>
                  <th className="py-3 text-center">Giao</th>
                  <th className="py-3 text-center text-emerald-600">Xong</th>
                  <th className="py-3 text-center text-rose-600">Quá hạn</th>
                  <th className="py-3 text-right">% Hoàn thành</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {memberStats.map(m => (
                  <tr
                    key={m.userId}
                    className="hover:bg-indigo-50/40 cursor-pointer transition-colors"
                    onClick={() => router.push(`/app/my-tasks?memberId=${m.userId}&memberName=${encodeURIComponent(m.name)}`)}
                    title={`Xem task của ${m.name}`}
                  >
                    <td className="py-3 font-medium text-slate-800">
                      <div className="flex items-center gap-2 group">
                        <span>{m.name}</span>
                        <ArrowRight className="w-3 h-3 text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </td>
                    <td className="py-3 text-center text-slate-600">{m.assigned}</td>
                    <td className="py-3 text-center font-semibold text-emerald-600">{m.completed}</td>
                    <td className="py-3 text-center">
                      {m.overdue > 0 ? (
                        <span className="bg-rose-100 text-rose-700 px-2 py-0.5 rounded text-xs font-bold">{m.overdue}</span>
                      ) : <span className="text-slate-400">0</span>}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="font-semibold text-slate-700">{m.completionRate}%</span>
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${m.completionRate}%` }} />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ icon, bg, label, value, small }: { icon: React.ReactNode; bg: string; label: string; value: string; small?: boolean }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start gap-4">
      <div className={`p-3 rounded-xl flex-shrink-0 ${bg}`}>{icon}</div>
      <div>
        <p className="text-sm text-slate-500 mb-1">{label}</p>
        <p className={`font-bold text-slate-900 ${small ? 'text-xl' : 'text-3xl'}`}>{value}</p>
      </div>
    </div>
  );
}
