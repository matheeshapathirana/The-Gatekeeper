import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { CodePage } from './auth/CodePage';
import { GuestOnly } from './auth/GuestOnly';
import { LoginPage } from './auth/LoginPage';
import { RegisterPage } from './auth/RegisterPage';
import { RequireAuth } from './auth/RequireAuth';
import { DeskPage } from './desktop/DeskPage';

const BASE_TITLE = 'The Gatekeeper';

const PAGE_TITLES: Record<string, string> = {
  '/register': 'Register',
  '/login': 'Sign in',
  '/login/code': 'Enter code',
  '/desk': 'Desk',
};

function useDocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = PAGE_TITLES[pathname];
    document.title = page ? `${page} | ${BASE_TITLE}` : BASE_TITLE;
  }, [pathname]);
}

function App() {
  useDocumentTitle();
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
        element={<Navigate to="/desk" replace />}
      />
      <Route
        path="/desk"
        element={
          <RequireAuth>
            <DeskPage />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/desk" replace />} />
    </Routes>
  );
}

export default App;
