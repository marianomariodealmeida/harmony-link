import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Church, Guitar, LogOut, Plus, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Avatar, Badge, Button, Logo, asset } from '../components/ui';
import { isPremiumActive } from '../lib/utils';

export default function RoleSelectPage() {
  const { user, musician, church, selectRole, addRoleProfile, logout } = useApp();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/entrar" replace />;
  if (user.roles.includes('admin')) return <Navigate to="/app/admin" replace />;

  function choose(role: 'musician' | 'church') {
    const exists = role === 'musician' ? Boolean(musician) : Boolean(church);
    if (!exists) addRoleProfile(role);
    selectRole(role);
    navigate(role === 'musician' ? '/app/musico' : '/app/igreja');
  }

  const hasBoth = Boolean(musician && church);
  const premium = isPremiumActive(user);

  return (
    <div className="role-select">
      <header className="role-select__header">
        <Link to="/" aria-label="Harmony Conecta"><Logo /></Link>
        <div className="role-select__user">
          <Avatar src={user.avatarUrl} name={user.name} size="sm" />
          <div><strong>{user.name}</strong><span>{user.email}</span></div>
          {premium && <Badge tone="gold">Premium</Badge>}
          <button type="button" onClick={logout} className="icon-btn" aria-label="Sair">
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <main className="role-select__main">
        <div className="role-select__intro">
          <p className="eyebrow">Um login, dois caminhos</p>
          <h1>
            {hasBoth ? 'Por onde vamos começar?' : 'Como você quer entrar hoje?'}
          </h1>
          <p>
            {hasBoth
              ? 'Sua conta tem um perfil de músico e de igreja. Escolha o contexto desta sessão — você pode alternar quando quiser.'
              : 'Sua conta tem mais de um caminho possível. Escolha o perfil que deseja acessar agora.'}
          </p>
        </div>

        <div className="role-select__grid">
          <button
            type="button"
            className="role-card role-card--musician"
            onClick={() => choose('musician')}
          >
            <div className="role-card__media">
              <img src={asset(musician?.photoUrl || 'images/musician-singer.jpg')} alt="" />
              <div className="role-card__shade" />
              <span className="role-card__icon"><Guitar size={19} /></span>
              <span className="role-card__label">{musician ? 'Músico' : 'Criar perfil'}</span>
            </div>
            <div className="role-card__body">
              <div className="role-card__title">
                <h2>{musician?.name ?? 'Meu perfil de músico'}</h2>
                {musician && <span className="role-card__rating">★ {musician.rating.toFixed(1)}</span>}
              </div>
              <p>
                {musician
                  ? `${musician.instruments.slice(0, 2).join(' · ') || 'Complete seus instrumentos'} · ${musician.city}`
                  : 'Abra sua agenda, mostre seu portfólio e encontre igrejas que precisam da sua música.'}
              </p>
              <span className="role-card__action">
                {musician ? 'Entrar como músico' : 'Criar perfil de músico'}
                {musician ? <ArrowRight size={16} /> : <Plus size={16} />}
              </span>
            </div>
          </button>

          <button
            type="button"
            className="role-card role-card--church"
            onClick={() => choose('church')}
          >
            <div className="role-card__media">
              <img src={asset(church?.photoUrl || 'images/church-modern.jpg')} alt="" />
              <div className="role-card__shade" />
              <span className="role-card__icon"><Church size={19} /></span>
              <span className="role-card__label">{church ? 'Igreja' : 'Criar perfil'}</span>
            </div>
            <div className="role-card__body">
              <div className="role-card__title">
                <h2>{church?.name ?? 'Meu perfil de igreja'}</h2>
                {church && <span className="role-card__rating">★ {church.rating.toFixed(1)}</span>}
              </div>
              <p>
                {church
                  ? `${church.denomination} · ${church.neighborhood || 'Complete o endereço'}, ${church.city}`
                  : 'Encontre músicos disponíveis, monte sua equipe e cuide da agenda do seu ministério.'}
              </p>
              <span className="role-card__action">
                {church ? 'Entrar como igreja' : 'Criar perfil de igreja'}
                {church ? <ArrowRight size={16} /> : <Plus size={16} />}
              </span>
            </div>
          </button>
        </div>

        <div className="role-select__footer">
          <ShieldCheck size={14} />
          <span>Você pode alternar entre perfis a qualquer momento pelo menu lateral.</span>
          <Link to="/"><ArrowLeft size={13} /> Voltar ao início</Link>
        </div>
      </main>
    </div>
  );
}
