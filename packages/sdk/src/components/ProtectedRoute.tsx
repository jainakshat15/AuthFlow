'use client';

import React, { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
  fallback?: ReactNode;
}

export function ProtectedRoute({ children, redirectTo, fallback }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return fallback || <div>Loading...</div>;
  }

  if (!user) {
    if (redirectTo && typeof window !== 'undefined') {
      window.location.href = redirectTo;
    }
    return fallback || <div>Please log in to access this page.</div>;
  }

  return <>{children}</>;
}
