'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';

const onboardingSchema = z.object({
  workspaceName: z.string().min(2, 'Tên cần ít nhất 2 ký tự').max(50, 'Tên quá dài'),
});

type OnboardingForm = z.infer<typeof onboardingSchema>;

export default function OnboardingPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { user, setWorkspace } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
  });

  const onSubmit = async (data: OnboardingForm) => {
    try {
      setIsLoading(true);
      const res = await apiClient<any>('/workspaces', { data: { name: data.workspaceName } });
      
      // We expect the backend to return the created workspace, but we need the workspace object with role context.
      // Easiest is to quickly fetch `/workspaces/current` or manually assemble here since creator is ADMIN.
      setWorkspace({
        id: res.id,
        name: res.name,
        role: 'ADMIN'
      });

      toast.success('Thiết lập workspace thành công!');
      router.push('/app/my-tasks');
    } catch (error: any) {
      toast.error(error.message || 'Thiết lập thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p>Vui lòng đăng nhập...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 relative overflow-hidden">
      <div className="w-full max-w-lg p-8 relative z-10">
        <div className="bg-white/80 backdrop-blur-xl border border-white/20 shadow-xl rounded-2xl p-8 mb-8">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Chào mừng, {user.name}! 👋</h1>
            <p className="text-slate-500">Hãy tạo không gian làm việc đầu tiên của bạn để bắt đầu tổ chức công việc.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2 relative group">
              <Label htmlFor="workspaceName" className="text-slate-700 font-medium shrink-0">Tên Không Gian Làm Việc</Label>
              <Input 
                id="workspaceName" 
                placeholder="Vd: My Company, Team Alpha" 
                {...register('workspaceName')}
                className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
              />
              {errors.workspaceName && <p className="text-sm text-red-500 mt-1">{errors.workspaceName.message}</p>}
            </div>

            <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 h-11 transition-all text-white font-medium" disabled={isLoading}>
              {isLoading ? 'Đang tạo...' : 'Bắt đầu ngay'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
