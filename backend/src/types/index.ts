// API Response type — standard format per AGENTS.md
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// Augment Express Request to include authenticated user info
export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface WorkspaceContext {
  workspaceId: string;
  role: 'ADMIN' | 'MANAGER' | 'MEMBER';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      workspace?: WorkspaceContext;
    }
  }
}
