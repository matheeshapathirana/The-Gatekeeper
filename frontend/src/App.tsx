import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { CodePage } from './auth/CodePage';
import { GuestOnly } from './auth/GuestOnly';
import { LoginPage } from './auth/LoginPage';
import { RegisterPage } from './auth/RegisterPage';
import { RequireAuth } from './auth/RequireAuth';
import { AuthLayout } from './components/AuthLayout';
import { Badge } from './components/ui/badge';
import { Button, buttonVariants } from './components/ui/button';
import { Card } from './components/ui/card';
import { DesktopShell } from './desktop/DesktopShell';
import { MailApp } from './mail/MailApp';

type ApiStatus = 'checking' | 'online' | 'offline';

function Home() {
  const { user, logout } = useAuth();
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
  // async function logoutEverywhere() {
  //   try {
  //     await logoutAll();
  //   } finally {
  //     setUser(null);
  //   }
  // }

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
          <Link to="/desk" className={buttonVariants({ size: 'sm' })}>
            Open desk
          </Link>
          <Button size="sm" variant="neutral" onClick={() => void logout()}>
            Log out
          </Button>
          {/*<Button size="sm" variant="neutral" onClick={() => void logoutEverywhere()}>*/}
          {/*  Log out everywhere*/}
          {/*</Button>*/}
        </div>
      </Card>
    </AuthLayout>
  );
}

function App() {
  return (
    <Routes>
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/login/code"
        element={
          <GuestOnly>
            <CodePage />
          </GuestOnly>
        }
      />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Home />
          </RequireAuth>
        }
      />
      <Route
        path="/desk"
        element={
          <RequireAuth>
            <DesktopShell>
              <MailApp />
            </DesktopShell>
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
