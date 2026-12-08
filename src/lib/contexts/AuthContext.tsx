'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const stored = getAccessToken();
    setToken(stored);
    setIsLoading(false);
  }, []);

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
