import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from './AuthContext';

// The login and register pages are for signed-out players; anyone signed in goes home.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();

  if (status === 'loading') return null;
  if (user) return <Navigate to="/" replace />;
  return children;
}
