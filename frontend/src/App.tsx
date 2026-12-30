import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './lib/store';
import { ThemeProvider } from './lib/theme';
import { AppShell } from './components/layout/AppShell';
import { Auth } from './pages/Auth';

const PublicForm = React.lazy(() => import('./pages/PublicForm').then((m) => ({ default: m.PublicForm })));
const ScaleToken = React.lazy(() => import('./pages/ScaleToken').then((m) => ({ default: m.ScaleToken })));
const Dashboard = React.lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Schedules = React.lazy(() => import('./pages/Schedules').then((m) => ({ default: m.Schedules })));
const Events = React.lazy(() => import('./pages/Events').then((m) => ({ default: m.Events })));
const EventDetail = React.lazy(() => import('./pages/EventDetail').then((m) => ({ default: m.EventDetail })));
const Templates = React.lazy(() => import('./pages/Templates').then((m) => ({ default: m.Templates })));
const Availability = React.lazy(() => import('./pages/Availability').then((m) => ({ default: m.Availability })));
const Swaps = React.lazy(() => import('./pages/Swaps').then((m) => ({ default: m.Swaps })));
const Volunteers = React.lazy(() => import('./pages/Volunteers').then((m) => ({ default: m.Volunteers })));
const VolunteerProfile = React.lazy(() => import('./pages/VolunteerProfile').then((m) => ({ default: m.VolunteerProfile })));
const Approvals = React.lazy(() => import('./pages/Approvals').then((m) => ({ default: m.Approvals })));
const FormBuilder = React.lazy(() => import('./pages/FormBuilder').then((m) => ({ default: m.FormBuilder })));
const Teams = React.lazy(() => import('./pages/Teams').then((m) => ({ default: m.Teams })));
const Departments = React.lazy(() => import('./pages/Departments').then((m) => ({ default: m.Departments })));
const Worship = React.lazy(() => import('./pages/Worship').then((m) => ({ default: m.Worship })));
const Engagement = React.lazy(() => import('./pages/Engagement').then((m) => ({ default: m.Engagement })));
const Care = React.lazy(() => import('./pages/Care').then((m) => ({ default: m.Care })));
const Reports = React.lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const Birthdays = React.lazy(() => import('./pages/Birthdays').then((m) => ({ default: m.Birthdays })));
const Settings = React.lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const WhatsApp = React.lazy(() => import('./pages/WhatsApp').then((m) => ({ default: m.WhatsApp })));
const Notifications = React.lazy(() => import('./pages/Notifications').then((m) => ({ default: m.Notifications })));
const MySchedule = React.lazy(() => import('./pages/MySchedule').then((m) => ({ default: m.MySchedule })));

const PageLoader: React.FC = () => (
  <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', gap: 12 }}>
    <div
      style={{
        width: 30,
        height: 30,
        borderRadius: '50%',
        border: '3px solid var(--line)',
        borderTopColor: 'var(--primary)',
        animation: 'spin 0.8s linear infinite',
      }}
    />
    <span className="tiny" style={{ fontWeight: 600 }}>
      Carregando…
    </span>
  </div>
);

const Protected: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { session } = useApp();
  const location = useLocation();
  if (!session) return <Navigate to="/" state={{ from: location.pathname }} replace />;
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
    <ThemeProvider>
      <AppProvider>
        <BrowserRouter basename={basename}>
        <ScrollTop />
        <React.Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Auth />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/cadastro" element={<PublicForm />} />
          {/* links enviados no WhatsApp: /escala/confirmar/<token> e /escala/indisponibilidade/<token> */}
          <Route path="/escala/:acao/:token" element={<ScaleToken />} />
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
            <Route path="whatsapp" element={<WhatsApp />} />
            <Route path="configuracoes" element={<Settings />} />
            <Route path="notificacoes" element={<Notifications />} />
            <Route path="minha-agenda" element={<MySchedule />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </React.Suspense>
        </BrowserRouter>
      </AppProvider>
    </ThemeProvider>
  );
}
