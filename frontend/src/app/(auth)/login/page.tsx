'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [lockedUntil, setLockedUntil] = useState<Date | null>(null);
  const [lockTimeLeft, setLockTimeLeft] = useState('');
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  // Calculate remaining lock time
  useEffect(() => {
    if (!lockedUntil) return;
    const updateTime = () => {
      const now = new Date();
      if (now >= lockedUntil) {
        setLockedUntil(null);
        setLockTimeLeft('');
        return;
      }
      const diffStr = new Date(lockedUntil.getTime() - now.getTime()).toISOString().substr(14, 5);
      setLockTimeLeft(diffStr);
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  const onSubmit = async (data: LoginForm) => {
    try {
      setIsLoading(true);
      const res = await apiClient<{ user: any; workspace?: any }>('/auth/login', { data });
      
      setAuth(res.user, res.workspace);
      toast.success('Đăng nhập thành công!');
      
      if (res.workspace) {
        router.push('/app/my-tasks');
      } else {
        router.push('/onboarding');
      }
    } catch (error: any) {
      if (error.status === 423 && error.data?.lockedUntil) {
        setLockedUntil(new Date(error.data.lockedUntil));
        toast.error('Tài khoản đã bị khóa do đăng nhập sai nhiều lần.');
      } else {
        toast.error(error.message || 'Đăng nhập thất bại');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-2 relative group">
        <Label htmlFor="email" className="text-slate-700 font-medium">Email</Label>
        <Input 
          id="email" 
          placeholder="name@company.com" 
          {...register('email')}
          className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
        />
        {errors.email && <p className="text-sm text-red-500 mt-1">{errors.email.message}</p>}
      </div>

      <div className="space-y-2 relative group">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-slate-700 font-medium">Mật khẩu</Label>
        </div>
        <Input 
          id="password" 
          type="password" 
          placeholder="••••••••" 
          {...register('password')}
          disabled={!!lockedUntil}
          className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50 disabled:bg-slate-100"
        />
        {errors.password && <p className="text-sm text-red-500 mt-1">{errors.password.message}</p>}
      </div>

      {lockedUntil && (
        <div className="bg-rose-50 text-rose-600 px-4 py-3 rounded-lg text-sm font-medium flex items-center justify-between border border-rose-100">
          <span>Tài khoản tạm khóa. Thử lại sau:</span>
          <span className="font-mono bg-white px-2 py-1 rounded shadow-sm">{lockTimeLeft}</span>
        </div>
      )}

      <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] transition-all text-white font-medium h-11" disabled={isLoading || !!lockedUntil}>
        {isLoading ? 'Đang xử lý...' : 'Đăng nhập'}
      </Button>

      <p className="text-center text-sm text-slate-500 mt-6">
        Chưa có tài khoản?{' '}
        <Link href="/register" className="text-indigo-600 hover:text-indigo-800 font-semibold transition-colors">
          Đăng ký ngay
        </Link>
      </p>
    </form>
  );
}
