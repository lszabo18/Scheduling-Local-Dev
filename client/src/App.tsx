import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { MsalAuthenticationTemplate } from '@azure/msal-react';
import { InteractionType } from '@azure/msal-browser';
import { Root } from './components/Root';
import { Dashboard } from './pages/Dashboard';
import { AvailableStaff } from './pages/AvailableStaff';
import { Schedule } from './pages/Schedule';
import { WeeklySchedule } from './pages/WeeklySchedule';
import { NewVisit } from './pages/NewVisit';
import { Patients } from './pages/Patients';
import { CliniciansManagement } from './pages/CliniciansManagement';
import { LOGIN_SCOPES } from './auth/authConfig';

const AUTH_ENABLED = import.meta.env.VITE_AUTH_ENABLED === 'true';

function AuthRequired({ children }: { children: React.ReactNode }) {
  if (!AUTH_ENABLED) return <>{children}</>;
  return (
    <MsalAuthenticationTemplate
      interactionType={InteractionType.Redirect}
      authenticationRequest={{ scopes: LOGIN_SCOPES }}
    >
      {children}
    </MsalAuthenticationTemplate>
  );
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <AuthRequired><Root /></AuthRequired>,
    children: [
      { index: true,             element: <Dashboard /> },
      { path: 'available-staff', element: <AvailableStaff /> },
      { path: 'schedule',         element: <WeeklySchedule /> },
      { path: 'schedule/monthly', element: <Schedule /> },
      { path: 'new-visit',       element: <NewVisit /> },
      { path: 'patients',        element: <Patients /> },
      { path: 'clinicians',      element: <CliniciansManagement /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
