import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, setUnauthorizedHandler } from '../api/client';
import type { DecodedJwt, Role, User } from '../types';
import { decodeJwt, isTokenExpired } from '../utils/jwt';
import { useToast } from './ToastContext';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  decodedJwt: DecodedJwt | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: (reason?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = 'elibrary_jwt_token';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [decodedJwt, setDecodedJwt] = useState<DecodedJwt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { showToast } = useToast();

  const logout = useCallback(
    (reason?: string) => {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(null);
      setDecodedJwt(null);
      if (reason) {
        showToast('warning', 'Session Ended', reason);
      }
    },
    [showToast]
  );

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your JWT session expired or became invalid. Please sign in again.');
    });
  }, [logout]);

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      const stored = localStorage.getItem(TOKEN_KEY);
      if (!stored || isTokenExpired(stored)) {
        if (stored) localStorage.removeItem(TOKEN_KEY);
        if (active) {
          setToken(null);
          setUser(null);
          setDecodedJwt(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const validation = await authApi.validate(stored);
        if (!validation.valid) {
          throw new Error('Invalid token');
        }
        const profile = await authApi.me();
        if (active) {
          setToken(stored);
          setUser(profile);
          setDecodedJwt(decodeJwt(stored));
        }
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        if (active) {
          setToken(null);
          setUser(null);
          setDecodedJwt(null);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await authApi.login(username, password);
      localStorage.setItem(TOKEN_KEY, res.token);
      setToken(res.token);
      setDecodedJwt(decodeJwt(res.token));
      setUser({
        id: res.userId,
        username: res.username,
        role: (res.role?.replace('ROLE_', '') as Role) || 'USER',
      });
      showToast('success', `Welcome back, ${res.username}`, `Authenticated with role ${res.role}`);
    },
    [showToast]
  );

  const register = useCallback(
    async (username: string, password: string) => {
      await authApi.register(username, password);
      showToast('success', 'Account Created', 'Registration successful. Please sign in with your credentials.');
    },
    [showToast]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        decodedJwt,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === 'ADMIN',
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
