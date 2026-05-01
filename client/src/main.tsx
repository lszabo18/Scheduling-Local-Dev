import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MsalProvider } from '@azure/msal-react';
import { Toaster } from 'sonner';
import './index.css';
import App from './App';
import { msalInstance } from './auth/authConfig';

const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {AUTH_ENABLED && msalInstance ? (
      <MsalProvider instance={msalInstance}>
        <App />
        <Toaster richColors position="top-right" />
      </MsalProvider>
    ) : (
      <>
        <App />
        <Toaster richColors position="top-right" />
      </>
    )}
  </StrictMode>
);
