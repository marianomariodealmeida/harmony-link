import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import Landing from './pages/Landing';
import {
  AppIndex,
  AppLayout,
  RequireAuth,
  RoleGate,
} from './pages/app/AppLayout';
import { Logo, Toasts } from './components/ui';

const AuthPage = lazy(() => import('./pages/AuthPage'));
const RoleSelectPage = lazy(() => import('./pages/RoleSelectPage'));
const PublicMusicianPage = lazy(() => import('./pages/PublicMusicianPage'));
const PrivacyPolicy = lazy(() =>
  import('./pages/LegalPages').then((module) => ({ default: module.PrivacyPolicy })),
);
const TermsPage = lazy(() =>
  import('./pages/LegalPages').then((module) => ({ default: module.TermsPage })),
);
const SecurityPage = lazy(() =>
  import('./pages/LegalPages').then((module) => ({ default: module.SecurityPage })),
);
const AboutPage = lazy(() =>
  import('./pages/LegalPages').then((module) => ({ default: module.AboutPage })),
);
const MusicianDashboard = lazy(() => import('./pages/app/musician/MusicianDashboard'));
const MusicianAgenda = lazy(() => import('./pages/app/musician/MusicianAgenda'));
const MusicianRequests = lazy(() => import('./pages/app/musician/MusicianRequests'));
const MusicianProfile = lazy(() => import('./pages/app/musician/MusicianProfile'));
const ChurchDashboard = lazy(() => import('./pages/app/church/ChurchDashboard'));
const ChurchSearch = lazy(() => import('./pages/app/church/ChurchSearch'));
const ChurchRequests = lazy(() => import('./pages/app/church/ChurchRequests'));
const ChurchFavorites = lazy(() => import('./pages/app/church/ChurchFavorites'));
const ChurchProfile = lazy(() => import('./pages/app/church/ChurchProfile'));
const PlanPage = lazy(() =>
  import('./components/PlanPage').then((module) => ({ default: module.PlanPage })),
);
const NotificationsPage = lazy(() => import('./pages/app/NotificationsPage'));
const PrivacyPage = lazy(() => import('./pages/app/PrivacyPage'));
const AdminDashboard = lazy(() => import('./pages/app/admin/AdminDashboard'));
const AdminVouchers = lazy(() => import('./pages/app/admin/AdminVouchers'));
const AdminPeople = lazy(() => import('./pages/app/admin/AdminPeople'));
const AdminFinance = lazy(() => import('./pages/app/admin/AdminFinance'));

function PageLoader() {
  return (
    <div className="page-loader">
      <Logo />
      <LoaderCircle size={22} className="page-loader__spinner" />
      <span>Afine os últimos detalhes…</span>
    </div>
  );
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);
  return null;
}

function NotFound() {
  return (
    <div className="not-found">
      <span>404</span>
      <h1>Essa nota não está na partitura.</h1>
      <p>A página que você procura pode ter mudado de lugar ou nunca ter existido.</p>
      <Link to="/" className="btn btn--primary">
        <ArrowLeft size={15} /> Voltar ao início
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/entrar" element={<AuthPage mode="login" />} />
        <Route path="/criar-conta" element={<AuthPage mode="signup" />} />
        <Route path="/escolher-perfil" element={<RoleSelectPage />} />
        <Route path="/musicos/:slug" element={<PublicMusicianPage />} />
        <Route path="/privacidade" element={<PrivacyPolicy />} />
        <Route path="/termos" element={<TermsPage />} />
        <Route path="/seguranca" element={<SecurityPage />} />
        <Route path="/sobre" element={<AboutPage />} />

        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<AppIndex />} />
          <Route
            path="musico"
            element={
              <RoleGate role="musician">
                <MusicianDashboard />
              </RoleGate>
            }
          />
          <Route
            path="musico/agenda"
            element={
              <RoleGate role="musician">
                <MusicianAgenda />
              </RoleGate>
            }
          />
          <Route
            path="musico/solicitacoes"
            element={
              <RoleGate role="musician">
                <MusicianRequests />
              </RoleGate>
            }
          />
          <Route
            path="musico/perfil"
            element={
              <RoleGate role="musician">
                <MusicianProfile />
              </RoleGate>
            }
          />
          <Route
            path="musico/plano"
            element={
              <RoleGate role="musician">
                <PlanPage role="musician" />
              </RoleGate>
            }
          />
          <Route
            path="igreja"
            element={
              <RoleGate role="church">
                <ChurchDashboard />
              </RoleGate>
            }
          />
          <Route
            path="igreja/buscar"
            element={
              <RoleGate role="church">
                <ChurchSearch />
              </RoleGate>
            }
          />
          <Route
            path="igreja/solicitacoes"
            element={
              <RoleGate role="church">
                <ChurchRequests />
              </RoleGate>
            }
          />
          <Route
            path="igreja/favoritos"
            element={
              <RoleGate role="church">
                <ChurchFavorites />
              </RoleGate>
            }
          />
          <Route
            path="igreja/perfil"
            element={
              <RoleGate role="church">
                <ChurchProfile />
              </RoleGate>
            }
          />
          <Route
            path="igreja/plano"
            element={
              <RoleGate role="church">
                <PlanPage role="church" />
              </RoleGate>
            }
          />
          <Route path="notificacoes" element={<NotificationsPage />} />
          <Route path="privacidade" element={<PrivacyPage />} />
          <Route
            path="admin"
            element={
              <RoleGate role="admin">
                <AdminDashboard />
              </RoleGate>
            }
          />
          <Route
            path="admin/vouchers"
            element={
              <RoleGate role="admin">
                <AdminVouchers />
              </RoleGate>
            }
          />
          <Route
            path="admin/pessoas"
            element={
              <RoleGate role="admin">
                <AdminPeople />
              </RoleGate>
            }
          />
          <Route
            path="admin/financeiro"
            element={
              <RoleGate role="admin">
                <AdminFinance />
              </RoleGate>
            }
          />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      <Toasts />
    </HashRouter>
  );
}
