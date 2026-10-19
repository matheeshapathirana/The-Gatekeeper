import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { logoutAll } from './api/auth';
import { RequireAuth } from './auth/RequireAuth';
import { useAuth } from './auth/AuthContext';
import { AuthLayout } from './components/AuthLayout';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card } from './components/ui/card';

type ApiStatus = 'checking' | 'online' | 'offline';

function Home() {
  const { user, setUser, logout } = useAuth();
  const [apiStatus, setApiStatus] = useState<ApiStatus>('checking');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((res) => setApiStatus(res.ok ? 'online' : 'offline'))
      .catch(() => {
        if (!controller.signal.aborted) setApiStatus('offline');
      });

    return () => controller.abort();
  }, []);

  // Ends every session of this account (the server raises the token version), then this one.
  async function logoutEverywhere() {
    try {
      await logoutAll();
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthLayout>
      <Card>
        <Badge>Signed in</Badge>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-[44px] leading-none uppercase">Welcome, {user?.displayName}!</h1>
          <p className="text-lg text-muted">Ravenmoor cyber-safety desk. The game is under construction.</p>
        </div>
        <p className="text-sm text-muted">
          API status: <strong className="text-ink">{apiStatus}</strong>
        </p>
        <div className="flex flex-wrap gap-4">
          <Button size="sm" onClick={() => void logout()}>
            Log out
          </Button>
          <Button size="sm" variant="neutral" onClick={() => void logoutEverywhere()}>
            Log out everywhere
          </Button>
        </div>
      </Card>
    </AuthLayout>
  );
}

// Stand-ins until the real pages arrive with the next task.
function Placeholder({ title }: { title: string }) {
  return (
    <AuthLayout>
      <Card>
        <h1 className="font-display text-[44px] leading-none">{title}</h1>
      </Card>
    </AuthLayout>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/register" element={<Placeholder title="Register" />} />
      <Route path="/login" element={<Placeholder title="Login" />} />
      <Route path="/login/code" element={<Placeholder title="Code" />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Home />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
