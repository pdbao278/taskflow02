import { useAuthStore } from '@/store/auth.store';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface FetchConfig extends RequestInit {
  data?: any;
}

let isRefreshing = false;
let refreshSubscribers: ((error: Error | null) => void)[] = [];

function onRefreshed(error: Error | null) {
  refreshSubscribers.forEach((cb) => cb(error));
  refreshSubscribers = [];
}

function addRefreshSubscriber(cb: (error: Error | null) => void) {
  refreshSubscribers.push(cb);
}

export async function apiClient<T>(endpoint: string, config: FetchConfig = {}): Promise<T> {
  let { data, method, headers, ...customConfig } = config;

  const getHeaders = () => {
    const defaultHeaders: any = {};
    if (data && !(data instanceof FormData)) {
      defaultHeaders['Content-Type'] = 'application/json';
    }
    
    // Attach workspace context
    const workspaceId = useAuthStore.getState().workspace?.id;
    if (workspaceId) {
      defaultHeaders['x-workspace-id'] = workspaceId;
    }
    
    return { ...defaultHeaders, ...headers };
  };

  const executeRequest = async (): Promise<Response> => {
    return fetch(`${API_URL}${endpoint}`, {
      method: method || (data ? 'POST' : 'GET'),
      body: data instanceof FormData ? data : data ? JSON.stringify(data) : undefined,
      headers: getHeaders(),
      credentials: 'include', // Important for sending httpOnly cookies
      ...customConfig,
    });
  };

  let response = await executeRequest();

  // Handle 401 Unauthorized (Token Expired)
  if (response.status === 401 && endpoint !== '/auth/login' && endpoint !== '/auth/refresh') {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshResponse = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });
        
        if (!refreshResponse.ok) {
          throw new Error('Refresh failed');
        }
        
        isRefreshing = false;
        onRefreshed(null);
        // Retry original request
        response = await executeRequest();
      } catch (refreshError: any) {
        isRefreshing = false;
        onRefreshed(refreshError);
        // Dispatch custom event to trigger logout/redirect globally
        if (typeof window !== 'undefined') {
           window.dispatchEvent(new CustomEvent('auth:expired'));
        }
        throw new Error('Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
      }
    } else {
      // If already refreshing, wait for it to finish then retry
      await new Promise<void>((resolve, reject) => {
        addRefreshSubscriber((err) => {
          if (err) return reject(err);
          resolve();
        });
      });
      response = await executeRequest();
    }
  }

  const result = await response.json();
  
  if (!response.ok || !result.success) {
    const err: any = new Error(result.error || result.message || 'Đã có lỗi xảy ra');
    err.status = response.status;
    err.data = result.data;
    throw err;
  }

  return result.data as T;
}
