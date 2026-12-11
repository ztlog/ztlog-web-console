'use client';

import { createContext, useContext, useState, useEffect, useSyncExternalStore, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken, saveTokens, clearTokens } from '@/lib/api/client';
import { LoginResponse } from '@/lib/api/types';

interface AuthContextType {
  token: string | null;
  login: (tokenInfo: LoginResponse) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const subscribeNothing = () => () => {};

/** 서버 렌더링과 hydration 중에는 false, 브라우저에 마운트된 뒤에는 true */
function useIsClient(): boolean {
  return useSyncExternalStore(subscribeNothing, () => true, () => false);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: 아직 로그인·로그아웃하지 않아 저장된 토큰(localStorage)을 그대로 쓰는 상태
  const [tokenOverride, setToken] = useState<string | null | undefined>(undefined);
  const router = useRouter();
  // 토큰은 브라우저 저장소에 있으므로 마운트 전(서버 렌더링·hydration)에는 로딩 상태로 둔다.
  const isClient = useIsClient();
  const isLoading = !isClient;
  const token = tokenOverride !== undefined ? tokenOverride : isClient ? getAccessToken() : null;

  useEffect(() => {
    const handleAuthExpired = () => {
      setToken(null);
      clearTokens();
      router.push('/login');
    };
    window.addEventListener('auth:expired', handleAuthExpired);
    return () => window.removeEventListener('auth:expired', handleAuthExpired);
  }, [router]);

  const login = (tokenInfo: LoginResponse) => {
    setToken(tokenInfo.accessToken);
    saveTokens(tokenInfo.accessToken, tokenInfo.refreshToken);
  };

  const logout = () => {
    setToken(null);
    clearTokens();
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ token, login, logout, isAuthenticated: !!token, isLoading }}>
      {!isLoading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
