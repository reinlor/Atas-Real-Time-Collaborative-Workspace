import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getCurrentUser, logoutUser } from '@/features/auth/api/authApi';
import type { AuthUser } from '@/features/auth/types/auth.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  setUser: (user: AuthUser | null) => void;
  login: (user: AuthUser) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setUser = useCallback((nextUser: AuthUser | null) => {
    setUserState(nextUser);
  }, []);

  const login = useCallback((nextUser: AuthUser) => {
    setUserState(nextUser);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    setIsLoading(true);
    try {
      const nextUser = await getCurrentUser();
      setUserState(nextUser);
      return nextUser;
    } catch {
      setUserState(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutUser();
    } finally {
      setUserState(null);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    const loadUser = async () => {
      try {
        const currentUser = await getCurrentUser(controller.signal);
        if (isActive) setUserState(currentUser);
      } catch {
        if (isActive) setUserState(null);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadUser();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, setUser, login, logout, refreshUser }),
    [user, isLoading, setUser, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
