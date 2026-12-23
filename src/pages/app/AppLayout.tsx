import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  NavLink,
  Navigate,
  Outlet,
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Church,
  Heart,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Music2,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Avatar, Badge, Button, Logo, PremiumBadge } from '../../components/ui';
import { cn, isPremiumActive } from '../../lib/utils';
import type { Role } from '../../types';

type NavItem = { label: string; to: string; icon: typeof Home; end?: boolean; badge?: number };

const pageTitles: Record<string, { title: string; subtitle?: string }> = {
  '/app/musico': { title: 'Visão geral' },
  '/app/musico/agenda': { title: 'Minha agenda' },
  '/app/musico/solicitacoes': { title: 'Solicitações' },
  '/app/musico/perfil': { title: 'Meu perfil' },
  '/app/musico/plano': { title: 'Plano Premium' },
  '/app/igreja': { title: 'Visão geral' },
  '/app/igreja/buscar': { title: 'Buscar músicos' },
  '/app/igreja/solicitacoes': { title: 'Solicitações' },
  '/app/igreja/favoritos': { title: 'Favoritos' },
  '/app/igreja/perfil': { title: 'Meu perfil' },
  '/app/igreja/plano': { title: 'Plano Premium' },
  '/app/notificacoes': { title: 'Notificações' },
  '/app/privacidade': { title: 'Privacidade e dados' },
  '/app/admin': { title: 'Visão geral' },
  '/app/admin/vouchers': { title: 'Vouchers' },
  '/app/admin/pessoas': { title: 'Pessoas' },
  '/app/admin/financeiro': { title: 'Financeiro' },
};

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useApp();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const { user, selectRole, currentRole } = useApp();
  const allowed = Boolean(user?.roles.includes(role));
  useEffect(() => {
    if (allowed && currentRole !== role) selectRole(role);
  }, [allowed, currentRole, role, selectRole]);
  if (!allowed) {
    const home =
      user?.roles.includes('admin')
        ? '/app/admin'
        : user?.roles.includes('church')
          ? '/app/igreja'
          : '/app/musico';
    return <Navigate to={home} replace />;
  }
  return <>{children}</>;
}

export function AppIndex() {
  const { user, currentRole } = useApp();
  if (!user) return <Navigate to="/entrar" replace />;
  if (user.roles.includes('admin')) return <Navigate to="/app/admin" replace />;
  if (user.roles.length !== 1 || !currentRole) return <Navigate to="/escolher-perfil" replace />;
  return <Navigate to={currentRole === 'musician' ? '/app/musico' : '/app/igreja'} replace />;
}

export function AppLayout() {
  const {
    user,
    currentRole,
    musician,
    church,
    notifications,
    unreadCount,
    logout,
    db,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [accountOpen, setAccountOpen] = useState(false);

  const pendingCount = useMemo(() => {
    if (currentRole === 'musician' && musician) {
      return db.bookings.filter(
        (booking) => booking.musicianId === musician.id && booking.status === 'pending',
      ).length;
    }
    if (currentRole === 'church' && church) {
      return db.bookings.filter(
        (booking) =>
          booking.churchId === church.id &&
          (booking.status === 'pending' ||
            (booking.status === 'approved' && booking.paymentStatus === 'pending' && booking.feeCents > 0)),
      ).length;
    }
    return 0;
  }, [church, currentRole, db.bookings, musician]);

  const navItems: NavItem[] = useMemo(() => {
    if (currentRole === 'musician') {
      return [
        { label: 'Visão geral', to: '/app/musico', icon: LayoutDashboard, end: true },
        { label: 'Minha agenda', to: '/app/musico/agenda', icon: CalendarDays },
        { label: 'Solicitações', to: '/app/musico/solicitacoes', icon: Inbox, badge: pendingCount },
        { label: 'Meu perfil', to: '/app/musico/perfil', icon: UserRound },
        { label: 'Premium', to: '/app/musico/plano', icon: Sparkles },
      ];
    }
    if (currentRole === 'church') {
      return [
        { label: 'Visão geral', to: '/app/igreja', icon: LayoutDashboard, end: true },
        { label: 'Buscar músicos', to: '/app/igreja/buscar', icon: Search },
        { label: 'Solicitações', to: '/app/igreja/solicitacoes', icon: Inbox, badge: pendingCount },
        { label: 'Favoritos', to: '/app/igreja/favoritos', icon: Heart },
        { label: 'Meu perfil', to: '/app/igreja/perfil', icon: Church },
        { label: 'Premium', to: '/app/igreja/plano', icon: Sparkles },
      ];
    }
    return [
      { label: 'Visão geral', to: '/app/admin', icon: LayoutDashboard, end: true },
      { label: 'Vouchers', to: '/app/admin/vouchers', icon: Ticket },
      { label: 'Pessoas', to: '/app/admin/pessoas', icon: Users },
      { label: 'Financeiro', to: '/app/admin/financeiro', icon: Wallet },
    ];
  }, [currentRole, pendingCount]);

  const mobileItems = navItems.slice(0, 5);
  const mobileLabel = (label: string) => {
    const map: Record<string, string> = {
      'Visão geral': 'Início',
      'Minha agenda': 'Agenda',
      'Buscar músicos': 'Buscar',
      'Solicitações': 'Pedidos',
      'Meu perfil': 'Perfil',
      'Favoritos': 'Favoritos',
      'Premium': 'Premium',
      'Vouchers': 'Vouchers',
      'Pessoas': 'Pessoas',
      'Financeiro': 'Financeiro',
    };
    return map[label] ?? label.split(' ')[0];
  };
  const meta = pageTitles[location.pathname] ?? { title: 'Harmony Conecta' };
  const premium = isPremiumActive(user);
  const profileName =
    currentRole === 'musician' ? musician?.name ?? user?.name : church?.name ?? user?.name;
  const profilePhoto =
    currentRole === 'musician' ? musician?.photoUrl ?? user?.avatarUrl : church?.photoUrl ?? user?.avatarUrl;
  const roleLabel =
    currentRole === 'admin' ? 'Administração' : currentRole === 'church' ? 'Igreja' : 'Músico';
  const workspaceLabel =
    currentRole === 'admin'
      ? 'Espaço administrativo'
      : currentRole === 'church'
        ? 'Espaço da igreja'
        : 'Espaço do músico';

  useEffect(() => {
    setAccountOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  useEffect(() => {
    document.title = `${meta.title} · Harmony Conecta`;
  }, [meta.title]);

  useEffect(() => {
    if (!accountOpen) return;
    const close = () => setAccountOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [accountOpen]);

  if (!user) return <Navigate to="/entrar" replace />;

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="app-sidebar__brand">
          <Link to="/"><Logo light /></Link>
        </div>

        <div className="app-sidebar__workspace">
          <span className="app-sidebar__workspace-label">{workspaceLabel}</span>
          <div className="app-sidebar__workspace-card">
            <Avatar src={profilePhoto} name={profileName ?? user.name} size="sm" verified />
            <div>
              <strong title={profileName}>{profileName}</strong>
              <span>{roleLabel}</span>
            </div>
            {premium ? <PremiumBadge /> : <span className="workspace-free">Free</span>}
          </div>
        </div>

        <nav className="app-nav" aria-label="Menu principal">
          <span className="app-nav__label">Menu</span>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn('app-nav__item', isActive && 'is-active')}
            >
              <item.icon size={17} strokeWidth={1.8} />
              <span>{item.label}</span>
              {item.badge ? <span className="app-nav__badge">{item.badge}</span> : null}
            </NavLink>
          ))}
          <span className="app-nav__label app-nav__label--secondary">Conta</span>
          <NavLink to="/app/notificacoes" className={({ isActive }) => cn('app-nav__item', isActive && 'is-active')}>
            <Bell size={17} strokeWidth={1.8} />
            <span>Notificações</span>
            {unreadCount > 0 && <span className="app-nav__badge">{unreadCount}</span>}
          </NavLink>
          <NavLink to="/app/privacidade" className={({ isActive }) => cn('app-nav__item', isActive && 'is-active')}>
            <ShieldCheck size={17} strokeWidth={1.8} />
            <span>Privacidade e dados</span>
          </NavLink>
          {user.roles.length > 1 && currentRole !== 'admin' && (
            <Link to="/escolher-perfil" className="app-nav__item">
              <Users size={17} strokeWidth={1.8} />
              <span>Trocar de perfil</span>
            </Link>
          )}
          {user.roles.includes('admin') && currentRole !== 'admin' && (
            <Link to="/app/admin" className="app-nav__item">
              <Shield size={17} strokeWidth={1.8} />
              <span>Administração</span>
            </Link>
          )}
        </nav>

        <div className="app-sidebar__bottom">
          {!premium && currentRole !== 'admin' && (
            <Link
              to={currentRole === 'church' ? '/app/igreja/plano' : '/app/musico/plano'}
              className="sidebar-premium"
            >
              <span className="sidebar-premium__icon"><Sparkles size={15} /></span>
              <div>
                <strong>Harmony Premium</strong>
                <span>Mais alcance, mais encontros</span>
              </div>
              <ChevronDown size={13} className="sidebar-premium__arrow" />
            </Link>
          )}
          <button
            type="button"
            className="app-sidebar__account"
            onClick={() => logout()}
          >
            <Avatar src={user.avatarUrl} name={user.name} size="sm" />
            <div>
              <strong>{user.name}</strong>
              <span>{premium ? 'Plano Premium' : 'Plano Gratuito'}</span>
            </div>
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="app-frame">
        <header className="app-topbar">
          <div className="app-topbar__title">
            <button className="app-topbar__back" type="button" onClick={() => navigate(-1)} aria-label="Voltar">
              <ChevronDown size={17} className="rotate-90" />
            </button>
            <div>
              <h1>{meta.title}</h1>
              <p>{new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date())}</p>
            </div>
          </div>
          <div className="app-topbar__actions">
            {currentRole === 'church' && (
              <Link to="/app/igreja/buscar" className="topbar-search">
                <Search size={15} />
                <span>Buscar músicos...</span>
                <kbd>⌘ K</kbd>
              </Link>
            )}
            <Link to="/app/notificacoes" className="topbar-icon" aria-label="Notificações">
              <Bell size={18} />
              {unreadCount > 0 && <span className="topbar-icon__dot">{unreadCount}</span>}
            </Link>
            <div className="topbar-account" onClick={(event) => event.stopPropagation()}>
              <button
                type="button"
                className="topbar-account__button"
                onClick={() => setAccountOpen((current) => !current)}
                aria-expanded={accountOpen}
              >
                <Avatar src={profilePhoto} name={profileName ?? user.name} size="sm" />
                <span title={profileName}>{profileName?.split(' ').slice(0, 2).join(' ')}</span>
                <ChevronDown size={13} />
              </button>
              {accountOpen && (
                <div className="topbar-account__menu">
                  <div className="topbar-account__head">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  {currentRole === 'musician' && (
                    <Link to="/app/musico/perfil"><UserRound size={14} /> Meu perfil</Link>
                  )}
                  {currentRole === 'church' && (
                    <Link to="/app/igreja/perfil"><Church size={14} /> Perfil da igreja</Link>
                  )}
                  <Link to="/app/privacidade"><ShieldCheck size={14} /> Privacidade</Link>
                  {user.roles.length > 1 && currentRole !== 'admin' && (
                    <Link to="/escolher-perfil"><Users size={14} /> Trocar perfil</Link>
                  )}
                  <button type="button" onClick={() => logout()}><LogOut size={14} /> Sair da conta</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>

        <nav className="app-bottom-nav" aria-label="Navegação móvel">
          {mobileItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cn('app-bottom-nav__item', isActive && 'is-active')}
            >
              <span className="app-bottom-nav__icon">
                <item.icon size={19} />
                {item.badge ? <span className="app-bottom-nav__badge">{item.badge}</span> : null}
              </span>
              <span>{mobileLabel(item.label)}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
