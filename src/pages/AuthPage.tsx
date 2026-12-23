import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Church,
  Eye,
  EyeOff,
  Guitar,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useApp, postLoginPath } from '../context/AppContext';
import { BRAZIL_STATES } from '../data/geo';
import { useCities } from '../lib/useCities';
import { cn } from '../lib/utils';
import {
  Button,
  Field,
  Input,
  Logo,
  Select,
  asset,
} from '../components/ui';

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isLogin = mode === 'login';
  const { login, loginAs, signup, db } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [roles, setRoles] = useState<Array<'musician' | 'church'>>(
    searchParams.get('perfil') === 'musico' ? ['musician'] : ['church'],
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState('SP');
  const [city, setCity] = useState('São Paulo');
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const { cities, loading: loadingCities } = useCities(state);

  const demoAccounts = useMemo(
    () =>
      db.accounts
        .filter((account) =>
          [
            'ana@harmonylink.app',
            'igreja@harmonylink.app',
            'isabela@harmonylink.app',
            'admin@harmonylink.app',
          ].includes(account.user.email),
        )
        .map((account) => {
          const presentation: Record<string, { title: string; description: string; icon: typeof Guitar }> = {
            'ana@harmonylink.app': {
              title: 'Músico',
              description: 'Ana Clara · vocal e violão',
              icon: Guitar,
            },
            'igreja@harmonylink.app': {
              title: 'Igreja',
              description: 'Comunidade da Graça · São Paulo',
              icon: Church,
            },
            'isabela@harmonylink.app': {
              title: 'Músico + Igreja',
              description: 'Isabela Martins · perfil híbrido',
              icon: UserRound,
            },
            'admin@harmonylink.app': {
              title: 'Administração',
              description: 'Backoffice Harmony Conecta',
              icon: ShieldCheck,
            },
          };
          return { account, ...presentation[account.user.email] };
        }),
    [db.accounts],
  );

  function toggleRole(role: 'musician' | 'church') {
    setRoles((current) => {
      if (current.includes(role)) {
        if (current.length === 1) return current;
        return current.filter((item) => item !== role);
      }
      return [...current, role];
    });
  }

  function handleState(nextState: string) {
    setState(nextState);
    const fallback = BRAZIL_STATES.find((item) => item.uf === nextState)?.name ?? '';
    setCity(fallback);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        const logged = await login(email, password);
        navigate(postLoginPath(logged), { replace: true });
      } else {
        if (!roles.length) throw new Error('Escolha pelo menos um tipo de perfil.');
        if (!state || !city) throw new Error('Selecione seu estado e sua cidade.');
        if (password.length < 8) throw new Error('A senha deve ter pelo menos 8 caracteres.');
        const created = await signup({
          name,
          email,
          password,
          roles,
          state,
          city,
          lgpdConsent: consent,
          marketingOptIn: marketing,
        });
        navigate(created.roles.length > 1 ? '/escolher-perfil' : postLoginPath(created), {
          replace: true,
        });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível continuar.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(demoEmail: string) {
    setError('');
    setLoading(true);
    try {
      const logged = await loginAs(demoEmail);
      navigate(postLoginPath(logged), { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Conta indisponível.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <img src={asset('images/stage-lights.jpg')} alt="" className="auth-visual__bg" />
        <div className="auth-visual__shade" />
        <div className="auth-visual__content">
          <Link to="/" aria-label="Voltar ao início">
            <Logo light />
          </Link>
          <div className="auth-visual__quote">
            <Sparkles size={20} />
            <blockquote>
              “A música é o silêncio que encontra uma forma bonita de servir.”
            </blockquote>
            <span>— Comunidade Harmony Conecta</span>
          </div>
          <div className="auth-visual__foot">
            <ShieldCheck size={16} />
            <span>Seus dados protegidos, sua história respeitada.</span>
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-main__top">
          <Link to="/" className="auth-back">
            <ArrowLeft size={15} /> Voltar ao site
          </Link>
          <span className="auth-main__secure"><LockKeyhole size={12} /> Ambiente seguro</span>
        </div>

        <div className="auth-card">
          <div className="auth-card__mobile-logo">
            <Logo />
          </div>
          <p className="eyebrow">{isLogin ? 'Bem-vindo de volta' : 'Comece por aqui'}</p>
          <h1>{isLogin ? 'Entre na sua harmonia.' : 'Sua próxima conexão começa agora.'}</h1>
          <p className="auth-card__lead">
            {isLogin
              ? 'Acesse sua agenda, seus encontros e as pessoas que fazem parte da sua jornada musical.'
              : 'Crie seu perfil em poucos minutos e encontre a comunidade certa para servir com arte.'}
          </p>

          {isLogin ? (
            <>
              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <Field label="E-mail" htmlFor="email">
                  <span className="input-wrap">
                    <Mail size={15} className="input-wrap__icon" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </span>
                </Field>
                <Field label="Senha" htmlFor="password">
                  <span className="password-wrap">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Sua senha"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </Field>
                <div className="auth-form__row">
                  <label className="checkbox">
                    <input type="checkbox" defaultChecked />
                    <span className="checkbox__box"><span /></span>
                    <span>Lembrar de mim</span>
                  </label>
                  <button type="button" className="auth-link" onClick={() => setError('No ambiente de demonstração, use uma das contas abaixo ou crie uma nova conta.')}>
                    Esqueci minha senha
                  </button>
                </div>
                {error && <p className="form-alert" role="alert">{error}</p>}
                <Button type="submit" size="lg" block disabled={loading}>
                  {loading ? 'Entrando...' : 'Entrar na minha conta'} {!loading && <ArrowRight size={16} />}
                </Button>
              </form>

              <button
                type="button"
                className="demo-toggle"
                onClick={() => setShowDemo((current) => !current)}
              >
                <Sparkles size={14} />
                {showDemo ? 'Ocultar contas de demonstração' : 'Explorar com uma conta de demonstração'}
              </button>

              {showDemo && (
                <div className="demo-accounts">
                  {demoAccounts.map((item) => (
                    <button
                      key={item.account.user.id}
                      type="button"
                      className="demo-account"
                      onClick={() => handleDemoLogin(item.account.user.email)}
                      disabled={loading}
                    >
                      <span className="demo-account__icon"><item.icon size={16} /></span>
                      <span><strong>{item.title}</strong><small>{item.description}</small></span>
                      <ArrowRight size={14} />
                    </button>
                  ))}
                  <p className="demo-accounts__note">
                    Senha para todas: <code>harmony123</code>
                  </p>
                </div>
              )}

              <p className="auth-switch">
                Ainda não tem uma conta? <Link to="/criar-conta">Criar conta gratuita</Link>
              </p>
            </>
          ) : (
            <>
              <div className="role-picker">
                <button
                  type="button"
                  className={cn('role-option', roles.includes('church') && 'is-active')}
                  onClick={() => toggleRole('church')}
                >
                  <span><Church size={18} /></span>
                  <div><strong>Sou igreja</strong><small>Quero encontrar músicos</small></div>
                  <span className="role-option__check">{roles.includes('church') ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  className={cn('role-option', roles.includes('musician') && 'is-active')}
                  onClick={() => toggleRole('musician')}
                >
                  <span><Guitar size={18} /></span>
                  <div><strong>Sou músico</strong><small>Quero servir e ser encontrado</small></div>
                  <span className="role-option__check">{roles.includes('musician') ? '✓' : ''}</span>
                </button>
              </div>
              <p className="role-picker__hint">Selecione um ou os dois perfis — você poderá alternar entre eles.</p>

              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <Field label={roles.includes('church') && !roles.includes('musician') ? 'Nome da igreja' : 'Nome completo'} htmlFor="name">
                  <Input
                    id="name"
                    autoComplete="name"
                    placeholder={roles.includes('church') ? 'Ex.: Igreja Comunidade da Graça' : 'Como você gosta de ser chamado'}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </Field>
                <Field label="E-mail" htmlFor="signup-email">
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="voce@exemplo.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </Field>
                <Field
                  label="Senha"
                  htmlFor="signup-password"
                  hint="Mínimo de 8 caracteres. Use letras, números e símbolos."
                >
                  <span className="password-wrap">
                    <Input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Crie uma senha segura"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </span>
                </Field>
                <div className="form-grid">
                  <Field label="Estado" htmlFor="signup-state">
                    <Select
                      id="signup-state"
                      value={state}
                      onChange={(event) => handleState(event.target.value)}
                    >
                      {BRAZIL_STATES.map((item) => (
                        <option key={item.uf} value={item.uf}>{item.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Cidade"
                    htmlFor="signup-city"
                    hint={loadingCities ? 'Buscando cidades...' : undefined}
                  >
                    <Select
                      id="signup-city"
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                    >
                      {!cities.includes(city) && city && <option value={city}>{city}</option>}
                      {cities.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <label className="checkbox auth-consent">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                  />
                  <span className="checkbox__box"><span /></span>
                  <span>
                    Concordo com os <Link to="/termos">Termos de Uso</Link> e a{' '}
                    <Link to="/privacidade">Política de Privacidade</Link>. Autorizo o tratamento
                    dos dados necessários para conectar músicos e igrejas, incluindo o contexto
                    religioso do meu perfil, conforme a LGPD.
                  </span>
                </label>
                <label className="checkbox auth-consent auth-consent--optional">
                  <input
                    type="checkbox"
                    checked={marketing}
                    onChange={(event) => setMarketing(event.target.checked)}
                  />
                  <span className="checkbox__box"><span /></span>
                  <span>Quero receber novidades e dicas musicais por e-mail. Posso sair quando quiser.</span>
                </label>

                {error && <p className="form-alert" role="alert">{error}</p>}
                <Button type="submit" size="lg" block disabled={loading}>
                  {loading ? 'Criando sua conta...' : 'Criar conta gratuita'} {!loading && <ArrowRight size={16} />}
                </Button>
              </form>

              <p className="auth-switch">
                Já tem uma conta? <Link to="/entrar">Entrar</Link>
              </p>
            </>
          )}

          <div className="auth-privacy">
            <ShieldCheck size={13} />
            <span>Protegido por políticas de privacidade alinhadas à LGPD · Você no controle</span>
          </div>
        </div>
      </main>
    </div>
  );
}
