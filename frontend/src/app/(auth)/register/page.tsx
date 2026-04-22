'use client';

import { useState } from 'react';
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

const registerSchema = z.object({
  name: z.string().min(2, 'Tên cần ít nhất 2 ký tự').max(50, 'Tên quá dài'),
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    try {
      setIsLoading(true);
      const res = await apiClient<{ user: any; needsOnboarding: boolean }>('/auth/register', { data });
      
      setAuth(res.user, null);
      toast.success('Đăng ký thành công!');
      
      if (res.needsOnboarding) {
        router.push('/onboarding');
      } else {
        router.push('/app/my-tasks');
      }
    } catch (error: any) {
      toast.error(error.message || 'Đăng ký thất bại');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="name" className="text-slate-700 font-medium">Họ và tên</Label>
        <Input 
          id="name" 
          placeholder="Vd: Nguyễn Văn A" 
          {...register('name')}
          className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
        />
        {errors.name && <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email" className="text-slate-700 font-medium">Email</Label>
        <Input 
          id="email" 
          placeholder="name@company.com" 
          {...register('email')}
          className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
        />
        {errors.email && <p className="text-sm text-red-500 mt-1">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password" className="text-slate-700 font-medium">Mật khẩu</Label>
        <Input 
          id="password" 
          type="password" 
          placeholder="Thiết lập mật khẩu mạnh" 
          {...register('password')}
          className="transition-all duration-300 focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
        />
        {errors.password && <p className="text-sm text-red-500 mt-1">{errors.password.message}</p>}
      </div>

      <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] transition-all text-white font-medium h-11 mt-2" disabled={isLoading}>
        {isLoading ? 'Đang tạo...' : 'Tạo tài khoản'}
      </Button>

      <p className="text-center text-sm text-slate-500 mt-6">
        Đã có tài khoản?{' '}
        <Link href="/login" className="text-indigo-600 hover:text-indigo-800 font-semibold transition-colors">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
