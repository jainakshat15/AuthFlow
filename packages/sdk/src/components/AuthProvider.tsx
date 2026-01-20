'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { AuthFlowClient } from '../client';
import type { AuthFlowConfig, User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
  config: AuthFlowConfig;
}

export function AuthProvider({ children, config }: AuthProviderProps) {
  const [client] = useState(() => new AuthFlowClient(config));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkSession();
  }, []);

  const checkSession = async () => {
    try {
      const sessionUser = await client.getSession();
      setUser(sessionUser);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const result = await client.login({ email, password });
    setUser(result.user);
    await checkSession();
  };

  const register = async (email: string, password: string, name?: string) => {
    const result = await client.register({ email, password, name });
    setUser(result.user);
    await checkSession();
  };

  const logout = async () => {
    await client.logout();
    setUser(null);
  };

  const refreshSession = async () => {
    await checkSession();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
