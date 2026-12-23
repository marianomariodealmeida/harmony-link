import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Instagram,
  MapPin,
  Music2,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PERIOD_LABELS,
  formatBRLShort,
  formatDateBR,
  todayISO,
} from '../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  Logo,
  PremiumBadge,
  Rating,
  asset,
} from '../components/ui';
import { NewRequestModal } from '../components/BookingModals';

export default function PublicMusicianPage() {
  const { slug } = useParams();
  const { db, user, church, getChurchById } = useApp();
  const [inviteOpen, setInviteOpen] = useState(false);
  const musician = db.musicians.find((item) => item.slug === slug);

  if (!musician) {
    return (
      <div className="public-not-found">
        <Logo />
        <h1>Este perfil não foi encontrado.</h1>
        <p>O músico pode ter atualizado o endereço ou pausado o perfil.</p>
        <Link to="/" className="btn btn--primary">Voltar ao início <ArrowRight size={15} /></Link>
      </div>
    );
  }

  const reviews = db.reviews
    .filter((review) => review.targetId === musician.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const availability = db.availability
    .filter((slot) => slot.musicianId === musician.id && slot.status === 'open' && slot.date >= todayISO())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8);
  const isOwnProfile = user && db.musicians.some((item) => item.userId === user.id && item.id === musician.id);
  const canInvite = Boolean(church);

  return (
    <div className="public-profile">
      <header className="public-nav">
        <div className="container public-nav__inner">
          <Link to="/"><Logo /></Link>
          <nav>
            <Link to="/">Início</Link>
            <a href="#sobre">Sobre</a>
            <a href="#portfolio">Portfólio</a>
            <a href="#avaliacoes">Avaliações</a>
          </nav>
          <div className="public-nav__actions">
            {user ? (
              <Link to={user.roles.includes('church') ? '/app/igreja' : '/app/musico'} className="btn btn--outline btn--sm">
                Meu painel <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link to="/entrar" className="public-nav__login">Entrar</Link>
                <Link to="/criar-conta" className="btn btn--primary btn--sm">Criar conta</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="container public-main">
        <Link to={user ? (user.roles.includes('church') ? '/app/igreja/buscar' : '/app/musico') : '/'} className="public-back">
          <ArrowLeft size={14} /> {user ? 'Voltar ao painel' : 'Voltar ao início'}
        </Link>

        <div className="public-profile-layout">
          <div className="public-profile-main">
            <section className="public-profile-hero">
              <div className="public-profile-hero__media">
                <img src={asset(musician.photoUrl)} alt={musician.name} />
                <div className="public-profile-hero__shade" />
                <div className="public-profile-hero__badges">
                  <Badge tone={musician.availabilityTag === 'volunteer' ? 'success' : 'gold'}>
                    {musician.availabilityTag === 'volunteer' ? 'Voluntário' : `Cachê a partir de ${formatBRLShort(musician.feeMin)}`}
                  </Badge>
                  {musician.rating >= 4.85 && <PremiumBadge>Destaque</PremiumBadge>}
                </div>
              </div>
              <div className="public-profile-hero__info">
                <div className="public-profile-hero__name">
                  <h1>{musician.name}</h1>
                  {musician.verified && <Badge tone="navy"><Check size={10} /> Verificado</Badge>}
                </div>
                <p className="public-profile-hero__roles">{musician.instruments.join(' · ')}</p>
                <div className="public-profile-hero__meta">
                  <span><MapPin size={14} /> {musician.city}, {musician.state}</span>
                  <span><CalendarDays size={14} /> {musician.experienceYears} anos de experiência</span>
                </div>
                <Rating value={musician.rating} count={musician.reviewCount} size="md" />
                <p className="public-profile-hero__bio">{musician.bio}</p>
                <div className="public-profile-hero__styles">
                  {musician.styles.map((style) => <span key={style}>{style}</span>)}
                </div>
              </div>
            </section>

            <section className="public-section" id="portfolio">
              <div className="public-section__head">
                <p className="eyebrow">Portfólio</p>
                <h2>Ouça antes de <em>convidar.</em></h2>
              </div>
              <div className="public-media">
                {musician.youtubeUrl && (
                  <a href={musician.youtubeUrl} target="_blank" rel="noreferrer" className="public-media__link">
                    <span className="public-media__icon"><Youtube size={18} /></span>
                    <div><strong>YouTube</strong><span>Assista ao trabalho</span></div>
                    <ArrowRight size={15} />
                  </a>
                )}
                {musician.instagramUrl && (
                  <a href={musician.instagramUrl} target="_blank" rel="noreferrer" className="public-media__link">
                    <span className="public-media__icon"><Instagram size={18} /></span>
                    <div><strong>Instagram</strong><span>Acompanhe o dia a dia</span></div>
                    <ArrowRight size={15} />
                  </a>
                )}
                {musician.spotifyUrl && (
                  <a href={musician.spotifyUrl} target="_blank" rel="noreferrer" className="public-media__link">
                    <span className="public-media__icon"><Music2 size={18} /></span>
                    <div><strong>Spotify</strong><span>Escute as músicas</span></div>
                    <ArrowRight size={15} />
                  </a>
                )}
              </div>
              {musician.videoUrls.length > 0 && (
                <div className="public-video-grid">
                  {musician.videoUrls.map((url, index) => {
                    const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(url);
                    return (
                      <div className="public-video" key={`${url.slice(0, 24)}-${index}`}>
                        {isVideo ? (
                          <video src={asset(url)} controls preload="metadata" />
                        ) : (
                          <>
                            <img src={asset(url)} alt="Mídia do portfólio" />
                            <span className="public-video__play"><Play size={20} fill="currentColor" /></span>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="public-section" id="sobre">
              <div className="public-section__head">
                <p className="eyebrow">Sobre</p>
                <h2>A história por trás da <em>música.</em></h2>
              </div>
              <div className="public-about">
                <div className="public-about__quote">
                  <Sparkles size={19} />
                  <blockquote>“Servir com música é cuidar do encontro entre as pessoas e o sagrado.”</blockquote>
                </div>
                <p>{musician.bio}</p>
                <div className="public-about__facts">
                  <div><strong>{musician.experienceYears}</strong><span>anos de experiência</span></div>
                  <div><strong>{musician.responseRate}%</strong><span>taxa de resposta</span></div>
                  <div><strong>{musician.reviewCount}</strong><span>avaliações</span></div>
                </div>
              </div>
            </section>

            <section className="public-section" id="avaliacoes">
              <div className="public-section__head">
                <p className="eyebrow">Avaliações</p>
                <h2>Quem já viveu o <em>encontro.</em></h2>
              </div>
              <div className="public-reviews">
                <div className="public-reviews__score">
                  <strong>{musician.rating.toFixed(1)}</strong>
                  <Rating value={musician.rating} size="md" />
                  <span>{musician.reviewCount} avaliações</span>
                </div>
                <div className="public-reviews__list">
                  {reviews.map((review) => {
                    const author = getChurchById(review.authorId);
                    return (
                      <article key={review.id} className="public-review">
                        <Avatar src={author?.photoUrl} name={author?.name ?? 'Igreja'} size="sm" />
                        <div>
                          <div><strong>{author?.name}</strong><Rating value={review.rating} /></div>
                          <p>“{review.comment}”</p>
                        </div>
                      </article>
                    );
                  })}
                  {reviews.length === 0 && <p className="muted-note">Ainda não há avaliações públicas.</p>}
                </div>
              </div>
            </section>
          </div>

          <aside className="public-profile-side">
            <div className="public-booking-card">
              <span className="public-booking-card__eyebrow">Disponibilidade</span>
              <h3>Convido para o seu culto?</h3>
              {availability.length > 0 ? (
                <>
                  <p>{availability.length} turnos abertos nos próximos dias.</p>
                  <div className="public-dates">
                    {availability.slice(0, 4).map((slot) => (
                      <div key={slot.id}>
                        <CalendarDays size={13} />
                        <strong>{formatDateBR(slot.date)}</strong>
                        <span>{PERIOD_LABELS[slot.period]}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p>No momento, este músico não tem datas abertas.</p>
              )}
              {isOwnProfile ? (
                <Link to="/app/musico" className="btn btn--primary btn--block">Ir para o meu painel <ArrowRight size={14} /></Link>
              ) : canInvite ? (
                <Button variant="primary" block onClick={() => setInviteOpen(true)} disabled={availability.length === 0}>
                  Convidar para um culto <ArrowRight size={14} />
                </Button>
              ) : (
                <Link to={user ? '/escolher-perfil' : '/criar-conta'} className="btn btn--primary btn--block">
                  Criar conta para convidar <ArrowRight size={14} />
                </Link>
              )}
              <div className="public-booking-card__trust">
                <ShieldCheck size={13} /> Pagamento protegido e avaliações verificadas
              </div>
            </div>

            <div className="public-location-card">
              <span className="public-location-card__icon"><MapPin size={17} /></span>
              <div><strong>{musician.city}, {musician.state}</strong><p>Localização aproximada. O endereço do evento é compartilhado apenas após a confirmação.</p></div>
            </div>

            <div className="public-side-cta">
              <Star size={18} fill="currentColor" />
              <h4>Reputação construída com cuidado.</h4>
              <p>Avaliações só são liberadas 12 horas após o encontro — pelos dois lados.</p>
            </div>
          </aside>
        </div>
      </main>

      <footer className="public-footer">
        <div className="container public-footer__inner">
          <Logo />
          <span>© {new Date().getFullYear()} Harmony Conecta · Música que conecta propósito.</span>
          <div>
            <Link to="/privacidade">Privacidade</Link>
            <Link to="/termos">Termos</Link>
          </div>
        </div>
      </footer>

      <NewRequestModal
        musician={musician}
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
    </div>
  );
}
