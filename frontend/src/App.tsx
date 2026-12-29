import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './lib/store';
import { AppShell } from './components/layout/AppShell';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { PublicForm } from './pages/PublicForm';
import { Dashboard } from './pages/Dashboard';
import { Schedules } from './pages/Schedules';
import { Events } from './pages/Events';
import { EventDetail } from './pages/EventDetail';
import { Templates } from './pages/Templates';
import { Availability } from './pages/Availability';
import { Swaps } from './pages/Swaps';
import { Volunteers } from './pages/Volunteers';
import { VolunteerProfile } from './pages/VolunteerProfile';
import { Approvals } from './pages/Approvals';
import { FormBuilder } from './pages/FormBuilder';
import { Teams } from './pages/Teams';
import { Departments } from './pages/Departments';
import { Worship } from './pages/Worship';
import { Engagement } from './pages/Engagement';
import { Care } from './pages/Care';
import { Reports } from './pages/Reports';
import { Birthdays } from './pages/Birthdays';
import { Settings } from './pages/Settings';
import { Notifications } from './pages/Notifications';
import { MySchedule } from './pages/MySchedule';

const Protected: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session } = useApp();
  const location = useLocation();
  if (!session) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <>{children}</>;
};

const ScrollTop: React.FC = () => {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
};

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter basename={basename}>
        <ScrollTop />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<PublicForm />} />
          <Route
            path="/app"
            element={
              <Protected>
                <AppShell />
              </Protected>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="escalas" element={<Schedules />} />
            <Route path="eventos" element={<Events />} />
            <Route path="eventos/:eventId" element={<EventDetail />} />
            <Route path="modelos" element={<Templates />} />
            <Route path="disponibilidade" element={<Availability />} />
            <Route path="trocas" element={<Swaps />} />
            <Route path="voluntarios" element={<Volunteers />} />
            <Route path="voluntarios/:volunteerId" element={<VolunteerProfile />} />
            <Route path="triagem" element={<Approvals />} />
            <Route path="formulario" element={<FormBuilder />} />
            <Route path="equipes" element={<Teams />} />
            <Route path="departamentos" element={<Departments />} />
            <Route path="repertorio" element={<Worship />} />
            <Route path="engajamento" element={<Engagement />} />
            <Route path="cuidado" element={<Care />} />
            <Route path="relatorios" element={<Reports />} />
            <Route path="aniversariantes" element={<Birthdays />} />
            <Route path="configuracoes" element={<Settings />} />
            <Route path="notificacoes" element={<Notifications />} />
            <Route path="minha-agenda" element={<MySchedule />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
