import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Workspace {
  id: string;
  name: string;
  role: 'ADMIN' | 'MANAGER' | 'MEMBER';
}

interface AuthState {
  user: User | null;
  workspace: Workspace | null;
  isHydrated: boolean;
  setAuth: (user: User, workspace?: Workspace | null) => void;
  setWorkspace: (workspace: Workspace) => void;
  logout: () => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      workspace: null,
      isHydrated: false,
      setAuth: (user, workspace = null) => set({ user, workspace }),
      setWorkspace: (workspace) => set({ workspace }),
      logout: () => set({ user: null, workspace: null }),
      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'auth-storage',
      onRehydrateStorage: () => (state) => {
        if (state) state.setHydrated();
      },
    }
  )
);
