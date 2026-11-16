import { Navigate, Route, Routes } from 'react-router';
import { CodePage } from './auth/CodePage';
import { GuestOnly } from './auth/GuestOnly';
import { LoginPage } from './auth/LoginPage';
import { RegisterPage } from './auth/RegisterPage';
import { RequireAuth } from './auth/RequireAuth';
import { DeskPage } from './desktop/DeskPage';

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
