import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.tsx';
import { AuthProvider } from './auth/AuthContext.tsx';
import { gameBus } from './events/gameBus.ts';
import './index.css';
import { startUiScale } from './lib/uiScale.ts';

startUiScale();

// Until the day flow lands nothing starts a day, so dev builds expose the bus to drive the desk from the console.
if (import.meta.env.DEV) (window as unknown as { gameBus: typeof gameBus }).gameBus = gameBus;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
