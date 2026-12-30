import React, { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Cake,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Music4,
  Search,
  Settings,
  Sparkles,
  Moon,
  Sun,
  Trophy,
  UserRound,
  Users,
  UsersRound,
  Wand2,
  X,
  Boxes,
  CalendarCheck2,
  MessageCircle,
} from 'lucide-react';
import { useApp, useLookups } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { Avatar, Btn, ToastHost } from '../ui';
import { ErrorBoundary } from '../ErrorBoundary';
import { cn, formatDate, monthLabel, monthKey, todayISO } from '../../lib/utils';
import seal from '../../assets/mepb-seal.png';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  end?: boolean;
}

export const AppShell: React.FC = () => {
  const { db, role, me, session, logout, updateVolunteer } = useApp();
  const { resolved: theme, toggle: toggleTheme } = useTheme();
  const look = useLookups();
  const nav = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const pendingApprovals = db.volunteers.filter((v) => v.status === 'pending').length;
  const openSwaps = db.swaps.filter((s) => s.status === 'open').length;
  const unread = db.notifications.filter((n) => !n.read).length;
  const myOpenSwaps = db.swaps.filter(
    (s) => s.status === 'open' && me && (s.requesterId === me.id || s.candidates.includes(me.id)),
  ).length;

  const isManager = role === 'admin' || role === 'leader';

  const groups: { label: string; items: NavEntry[] }[] = useMemo(() => {
    if (!isManager) {
      return [
        {
          label: 'Meu serviço',
          items: [
            { to: '/app', label: 'Início', icon: <LayoutDashboard size={18} />, end: true },
            { to: '/app/minha-agenda', label: 'Minha agenda', icon: <CalendarCheck2 size={18} /> },
            { to: '/app/disponibilidade', label: 'Disponibilidade', icon: <CalendarRange size={18} /> },
            { to: '/app/trocas', label: 'Trocas', icon: <ArrowLeftRight size={18} />, badge: myOpenSwaps },
          ],
        },
        {
          label: 'Equipe',
          items: [
            { to: '/app/escalas', label: 'Escalas do mês', icon: <CalendarDays size={18} /> },
            { to: '/app/repertorio', label: 'Repertório', icon: <Music4 size={18} /> },
            { to: '/app/equipes', label: 'Times & tags', icon: <UsersRound size={18} /> },
            { to: '/app/engajamento', label: 'Meu engajamento', icon: <Trophy size={18} /> },
            { to: '/app/cuidado', label: 'Como estou', icon: <HeartPulse size={18} /> },
          ],
        },
      ];
    }
    return [
      {
        label: 'Principal',
        items: [
          { to: '/app', label: 'Dashboard', icon: <LayoutDashboard size={18} />, end: true },
          { to: '/app/escalas', label: 'Escalas', icon: <CalendarDays size={18} /> },
          { to: '/app/eventos', label: 'Eventos', icon: <CalendarRange size={18} /> },
          { to: '/app/disponibilidade', label: 'Disponibilidade', icon: <CalendarCheck2 size={18} /> },
          { to: '/app/trocas', label: 'Trocas', icon: <ArrowLeftRight size={18} />, badge: openSwaps },
        ],
      },
      {
        label: 'Pessoas',
        items: [
          { to: '/app/voluntarios', label: 'Voluntários', icon: <Users size={18} /> },
          { to: '/app/triagem', label: 'Triagem', icon: <ClipboardCheck size={18} />, badge: pendingApprovals },
          { to: '/app/formulario', label: 'Formulário', icon: <Wand2 size={18} /> },
          { to: '/app/equipes', label: 'Times & tags', icon: <UsersRound size={18} /> },
          { to: '/app/aniversariantes', label: 'Aniversariantes', icon: <Cake size={18} /> },
        ],
      },
      {
        label: 'Estrutura',
        items: [
          { to: '/app/departamentos', label: 'Ministérios & funções', icon: <Boxes size={18} /> },
          { to: '/app/modelos', label: 'Templates de culto', icon: <Sparkles size={18} /> },
          { to: '/app/repertorio', label: 'Repertório', icon: <Music4 size={18} /> },
        ],
      },
      {
        label: 'Gestão',
        items: [
          ...(role === 'admin'
            ? [{ to: '/app/whatsapp', label: 'WhatsApp', icon: <MessageCircle size={18} /> }]
            : []),
          { to: '/app/relatorios', label: 'Relatórios', icon: <BarChart3 size={18} /> },
          { to: '/app/engajamento', label: 'Engajamento', icon: <Trophy size={18} /> },
          { to: '/app/cuidado', label: 'Cuidado pastoral', icon: <HeartPulse size={18} /> },
          { to: '/app/configuracoes', label: 'Configurações', icon: <Settings size={18} /> },
        ],
      },
    ];
  }, [isManager, openSwaps, pendingApprovals, myOpenSwaps, role]);

  const titles: Record<string, string> = {
    '/app': 'Visão geral',
    '/app/escalas': 'Escalas',
    '/app/eventos': 'Eventos',
    '/app/disponibilidade': 'Disponibilidade',
    '/app/trocas': 'Trocas de escala',
    '/app/voluntarios': 'Voluntários',
    '/app/triagem': 'Triagem de cadastros',
    '/app/formulario': 'Formulário de cadastro',
    '/app/equipes': 'Times & tags',
    '/app/aniversariantes': 'Aniversariantes',
    '/app/departamentos': 'Ministérios & funções',
    '/app/modelos': 'Templates de culto',
    '/app/repertorio': 'Repertório & cifras',
    '/app/relatorios': 'Relatórios',
    '/app/engajamento': 'Engajamento',
    '/app/cuidado': 'Cuidado pastoral',
    '/app/whatsapp': 'WhatsApp',
    '/app/configuracoes': 'Configurações',
    '/app/minha-agenda': 'Minha agenda',
  };
  const current =
    titles[location.pathname] ||
    (location.pathname.startsWith('/app/eventos/') ? 'Detalhe do evento' : 'Painel');

  const results = useMemo(() => {
    if (!search.trim()) return [];
    const q = search.toLowerCase();
    return db.volunteers
      .filter((v) => v.name.toLowerCase().includes(q) || v.email.toLowerCase().includes(q))
      .slice(0, 5);
  }, [db.volunteers, search]);

  const navClick = () => setOpen(false);

  return (
    <div className="shell">
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(4, 33, 32,.35)', zIndex: 35 }}
        />
      )}
      <aside className={cn('sidebar', open && 'open')}>
        <div className="row between">
          <Link to="/app" className="brand" onClick={navClick}>
            <div className="brand-mark seal">
              <img src={seal} alt="MEPB" />
            </div>
            <div>
              <div className="brand-name">MEPB</div>
              <div className="brand-tag">voluntários</div>
            </div>
          </Link>
          <button className="btn btn-ghost btn-icon btn-sm hide-desktop" onClick={() => setOpen(false)} aria-label="Fechar menu">
            <X size={18} />
          </button>
        </div>

        <button className="church-switch">
          <span className="church-avatar">
            <img src={seal} alt="" />
          </span>
          <span className="grow" style={{ minWidth: 0 }}>
            <span className="strong truncate" style={{ fontSize: 13, display: 'block' }}>
              {db.settings.name}
            </span>
            <span className="tiny" style={{ fontWeight: 500 }}>
              {db.settings.city}
            </span>
          </span>
          <ChevronDown size={15} style={{ color: 'var(--muted)' }} />
        </button>

        <nav className="nav">
          {groups.map((g) => (
            <div key={g.label}>
              <div className="nav-label">{g.label}</div>
              {g.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={navClick}
                  className={({ isActive }) => cn('nav-item', isActive && 'active')}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {!!item.badge && <span className="nav-pill">{item.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="side-card">
            <div className="row gap-6" style={{ color: 'var(--primary)', fontWeight: 750, fontSize: 12 }}>
              <Sparkles size={14} /> Escala do mês
            </div>
            <div style={{ marginTop: 6, lineHeight: 1.45 }}>
              {db.events.filter((e) => e.date.startsWith(monthKey(todayISO()))).length} cultos em{' '}
              {monthLabel(monthKey(todayISO()))}. Gere a escala automática em 1 clique.
            </div>
            <Btn variant="soft" size="sm" className="mt-12" block onClick={() => nav('/app/escalas')}>
              Abrir escalas
            </Btn>
          </div>

          <div className="user-chip">
            <Avatar name={me?.name || 'Usuário'} color={me?.avatarColor} photo={me?.photo} size={34} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="strong truncate" style={{ fontSize: 12.5 }}>
                {me?.name || 'Usuário'}
              </div>
              <div className="tiny truncate" style={{ fontWeight: 500 }}>
                {session?.isMaster
                  ? 'ADM Master'
                  : role === 'admin'
                    ? 'Administrador'
                    : role === 'leader'
                      ? 'Líder de ministério'
                      : 'Voluntário'}
              </div>
            </div>
            <button
              className="btn btn-ghost btn-icon btn-sm"
              aria-label="Sair"
              title="Sair"
              onClick={() => {
                void logout();
                nav('/');
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Abrir menu">
            <Menu size={19} />
          </button>
          <div className="strong hide-mobile" style={{ fontSize: 15, letterSpacing: '-0.01em' }}>
            {current}
          </div>
          <div style={{ position: 'relative', marginLeft: 'auto' }}>
            <div className="search">
              <Search size={16} />
              <input
                placeholder="Buscar voluntário, função..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              />
            </div>
            {searchOpen && results.length > 0 && (
              <div className="card pad-sm" style={{ position: 'absolute', top: 46, right: 0, width: 300, zIndex: 50, boxShadow: 'var(--sh-md)' }}>
                {results.map((v) => (
                  <div key={v.id} className="list-row click" onClick={() => nav(`/app/voluntarios/${v.id}`)}>
                    <Avatar name={v.name} color={v.avatarColor} photo={v.photo} size={28} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="strong truncate" style={{ fontSize: 12.5 }}>
                        {v.name}
                      </div>
                      <div className="tiny truncate" style={{ fontWeight: 500 }}>
                        {look.dep(v.departmentIds[0])?.name}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="row gap-8">
            <span className="chip lg hide-mobile" style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}>
              <Sun size={14} style={{ color: 'var(--accent)' }} />
              {formatDate(todayISO(), { weekday: true })}
            </span>
            <button
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="icon-btn" onClick={() => nav('/app/notificacoes')} aria-label="Notificações">
              <Bell size={18} />
              {unread > 0 && <span className="dot" />}
            </button>
            <button
              className="btn btn-ghost btn-icon"
              style={{ width: 40, height: 40, border: '1px solid var(--line)', background: 'var(--surface)' }}
              onClick={() => nav('/app/configuracoes')}
              aria-label="Meu perfil"
            >
              <Avatar name={me?.name || 'Usuário'} color={me?.avatarColor} photo={me?.photo} size={30} />
            </button>
          </div>
        </header>

        <main className="page">
          <ErrorBoundary key={location.pathname} compact>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <nav className="mobile-nav">
        {isManager
          ? [
              { to: '/app', icon: <LayoutDashboard size={19} />, label: 'Início', end: true },
              { to: '/app/escalas', icon: <CalendarDays size={19} />, label: 'Escalas' },
              { to: '/app/voluntarios', icon: <Users size={19} />, label: 'Pessoas' },
              { to: '/app/relatorios', icon: <BarChart3 size={19} />, label: 'Dados' },
              { to: '/app/configuracoes', icon: <UserRound size={19} />, label: 'Perfil' },
            ].map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn(isActive && 'active')}>
                {i.icon}
                {i.label}
              </NavLink>
            ))
          : [
              { to: '/app', icon: <LayoutDashboard size={19} />, label: 'Início', end: true },
              { to: '/app/minha-agenda', icon: <CalendarDays size={19} />, label: 'Agenda' },
              { to: '/app/disponibilidade', icon: <CalendarCheck2 size={19} />, label: 'Disponível' },
              { to: '/app/trocas', icon: <ArrowLeftRight size={19} />, label: 'Trocas' },
              { to: '/app/cuidado', icon: <HeartPulse size={19} />, label: 'Cuidar' },
            ].map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn(isActive && 'active')}>
                {i.icon}
                {i.label}
              </NavLink>
            ))}
      </nav>

      <ToastHost />
    </div>
  );
};
