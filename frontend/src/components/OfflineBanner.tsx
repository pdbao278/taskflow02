'use client';

import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Offline banner — hiển thị khi mất kết nối (requirements.md 11)
 * Tự ẩn khi kết nối lại
 */
export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div className="fixed top-0 inset-x-0 z-[100] bg-amber-500 text-white py-2.5 px-4 flex items-center justify-center gap-2 text-sm font-medium shadow-lg animate-in slide-in-from-top">
      <WifiOff className="w-4 h-4 flex-shrink-0" />
      <span>Bạn đang offline. Một số tính năng có thể không hoạt động.</span>
    </div>
  );
}
