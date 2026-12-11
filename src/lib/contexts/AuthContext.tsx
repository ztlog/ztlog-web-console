'use client';

import { createContext, useContext, useState, useEffect, useSyncExternalStore, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken, saveTokens, clearTokens } from '@/lib/api/client';
import { authApi } from '@/lib/api/auth';
import { LoginResponse, UserInfo } from '@/lib/api/types';

interface AuthContextType {
  token: string | null;
  login: (tokenInfo: LoginResponse) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** 로그인한 사용자 정보 (GET /v1/user/info). 불러오는 중이거나 실패하면 null */
  user: UserInfo | null;
  userLoading: boolean;
  userError: string;
}

/** 사용자 정보 조회 결과. 로그아웃하면 null로 비워 다음 로그인 때 다시 불러온다. */
interface UserState {
  info: UserInfo | null;
  error: string;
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

  const isAuthenticated = !!token;
  const [userState, setUserState] = useState<UserState | null>(null);

  useEffect(() => {
    const handleAuthExpired = () => {
      setToken(null);
      setUserState(null);
      clearTokens();
      router.push('/login');
    };
    window.addEventListener('auth:expired', handleAuthExpired);
    return () => window.removeEventListener('auth:expired', handleAuthExpired);
  }, [router]);

  // 토큰 문자열이 아니라 로그인 여부에 맞춰 불러온다. 백엔드가 액세스 토큰을 재발급할 때마다 다시 부르지 않도록 하기 위함이다.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    authApi.getUserInfo()
      .then(res => {
        if (cancelled) return;
        setUserState({ info: res.data ?? null, error: res.data ? '' : '사용자 정보를 불러오지 못했습니다.' });
      })
      .catch(() => {
        if (!cancelled) setUserState({ info: null, error: '사용자 정보를 불러오지 못했습니다.' });
      });
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const user = isAuthenticated ? userState?.info ?? null : null;
  const userLoading = isAuthenticated && !userState;
  const userError = isAuthenticated ? userState?.error ?? '' : '';

  const login = (tokenInfo: LoginResponse) => {
    setToken(tokenInfo.accessToken);
    saveTokens(tokenInfo.accessToken, tokenInfo.refreshToken);
  };

  const logout = () => {
    setToken(null);
    setUserState(null);
    clearTokens();
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ token, login, logout, isAuthenticated, isLoading, user, userLoading, userError }}>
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
