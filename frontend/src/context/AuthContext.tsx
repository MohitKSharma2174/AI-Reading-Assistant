'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  login as apiLogin,
  signup as apiSignup,
  getCurrentUser,
  getToken,
  removeToken,
  User
} from '../lib/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  loginUser: (email: string, pass: string) => Promise<void>;
  signupUser: (email: string, pass: string) => Promise<void>;
  verifySession: () => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();

  const verifySession = useCallback(async (): Promise<boolean> => {
    const token = getToken();
    if (!token) {
      setIsAuthenticated(false);
      setUser(null);
      setLoading(false);
      return false;
    }

    try {
      const u = await getCurrentUser();
      setUser(u);
      setIsAuthenticated(true);
      return true;
    } catch {
      removeToken();
      setUser(null);
      setIsAuthenticated(false);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // Load user session on mount
  useEffect(() => {
    verifySession();
  }, [verifySession]);

  const loginUser = async (email: string, pass: string) => {
    await apiLogin(email, pass);
    try {
      const u = await getCurrentUser();
      setUser(u);
      setIsAuthenticated(true);
    } catch {
      // Fallback user object if /me fails
      const fallbackUser: User = {
        id: 1,
        email,
        created_at: new Date().toISOString(),
      };
      setUser(fallbackUser);
      setIsAuthenticated(true);
    }
  };

  const signupUser = async (email: string, pass: string) => {
    await apiSignup(email, pass);
    // Automatically log in after successful signup
    await loginUser(email, pass);
  };

  const logout = () => {
    removeToken();
    setUser(null);
    setIsAuthenticated(false);
    router.push('/');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        loading,
        loginUser,
        signupUser,
        verifySession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
