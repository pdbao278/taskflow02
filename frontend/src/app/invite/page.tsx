'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';

function InviteContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const router = useRouter();
  const { user } = useAuthStore();
  
  const [inviteInfo, setInviteInfo] = useState<{email: string; workspaceName: string; role: string} | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Link mời không hợp lệ.');
      setLoading(false);
      return;
    }

    const fetchInvite = async () => {
      try {
        const res = await apiClient<any>(`/invites/${token}`);
        setInviteInfo(res);
      } catch (err: any) {
        setError(err.message || 'Không thể tải thông tin lời mời.');
      } finally {
        setLoading(false);
      }
    };

    fetchInvite();
  }, [token]);

  const handleAccept = async () => {
    if (!user) {
      toast.info('Bạn cần đăng nhập bằng tài khoản được mời.');
      router.push('/login');
      return;
    }

    if (user.email !== inviteInfo?.email) {
      toast.error('Email đăng nhập hiện tại không đúng với email được mời.');
      return;
    }

    try {
      setAccepting(true);
      await apiClient(`/invites/${token}/accept`, { method: 'POST' });
      toast.success(`Đã gia nhập workspace: ${inviteInfo.workspaceName}`);
      
      // Need to re-fetch auth context or redirect to reload context
      window.location.href = '/app/my-tasks'; 
    } catch (err: any) {
      toast.error(err.message || 'Không thể chấp nhận lời mời.');
    } finally {
      setAccepting(false);
    }
  };

  if (loading) return <div className="text-center text-slate-500">Đang kiểm tra thông tin...</div>;
  if (error) return <div className="text-center text-red-500 font-medium">{error}</div>;

  return (
    <div className="bg-white/80 backdrop-blur-xl border border-white/20 shadow-xl rounded-2xl p-8 max-w-md w-full relative z-10 text-center">
      <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-6 text-2xl">
        👋
      </div>
      <h1 className="text-2xl font-bold mb-2">Lời Mời Gia Nhập</h1>
      <p className="text-slate-600 mb-6">
        Bạn được mời tham gia nhóm <strong className="text-slate-900">{inviteInfo?.workspaceName}</strong> với vai trò <strong className="text-slate-900">{inviteInfo?.role}</strong>.
      </p>

      {user ? (
        user.email === inviteInfo?.email ? (
          <Button onClick={handleAccept} disabled={accepting} className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-medium">
            {accepting ? 'Đang xử lý...' : 'Chấp nhận gia nhập'}
          </Button>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-amber-600 font-medium bg-amber-50 p-3 rounded-lg">Bạn đang đăng nhập bằng {user.email}. Vui lòng đăng nhập bằng {inviteInfo?.email} để chấp nhận.</p>
            <Button variant="outline" className="w-full border-slate-300" onClick={() => router.push('/login')}>Đổi tài khoản</Button>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <Button onClick={() => router.push('/login')} className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-medium">Đăng nhập để nhận</Button>
          <Button onClick={() => router.push('/register')} variant="outline" className="w-full h-11 text-slate-700 border-slate-300 hover:bg-slate-50">Tạo tài khoản mới</Button>
        </div>
      )}
    </div>
  );
}

export default function InvitePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 relative overflow-hidden">
      <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-[128px] opacity-20 animate-blob"></div>
      <div className="absolute bottom-[-20%] left-[20%] w-96 h-96 bg-emerald-500 rounded-full mix-blend-multiply filter blur-[128px] opacity-20 animate-blob"></div>
      
      <Suspense fallback={<div className="text-slate-500">Đang tải...</div>}>
         <InviteContent />
      </Suspense>
    </div>
  );
}
