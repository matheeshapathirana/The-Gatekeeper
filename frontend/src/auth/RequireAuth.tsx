import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from './AuthContext';

// Shows its children to signed-in players and sends everyone else to the login page.
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();

  if (status === 'loading') return null;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
