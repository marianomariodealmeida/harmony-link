import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  Inbox,
  Lock,
  MapPin,
  MessageSquare,
  Music2,
  Plus,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Booking } from '../../../types';
import {
  PERIOD_LABELS,
  canCancel,
  cn,
  formatBRLShort,
  formatDateBR,
  formatDateShort,
  isPremiumActive,
  ratingWindowOpen,
  todayISO,
} from '../../../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PremiumBadge,
  Progress,
  Rating,
  Stat,
  asset,
} from '../../../components/ui';
import {
  CancelBookingModal,
  RespondRequestModal,
  ReviewModal,
} from '../../../components/BookingModals';
import { AvailabilityCalendar } from './MusicianAgenda';

export default function MusicianDashboard() {
  const { user, musician, church, db, getChurchById, notifications } = useApp();
  const [respond, setRespond] = useState<{ booking: Booking; decision: 'approved' | 'declined' } | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);

  if (!musician || !user) return null;

  const premium = isPremiumActive(user);
  const now = new Date();
  const greeting = now.getHours() < 12 ? 'Bom dia' : now.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = musician.name.split(' ')[0];

  const musicianBookings = db.bookings.filter((booking) => booking.musicianId === musician.id);
  const pending = musicianBookings.filter((booking) => booking.status === 'pending');
  const approved = musicianBookings
    .filter((booking) => booking.status === 'approved' && booking.date >= todayISO())
    .sort((a, b) => a.date.localeCompare(b.date));
  const completed = musicianBookings.filter((booking) => booking.status === 'completed');
  const nextEvent = approved[0];
  const nextChurch = nextEvent ? getChurchById(nextEvent.churchId) : null;
  const reviews = db.reviews
    .filter((review) => review.targetId === musician.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);
  const unread = notifications.filter((notification) => !notification.readAt).length;

  const openSlots = db.availability.filter(
    (slot) => slot.musicianId === musician.id && slot.status === 'open' && slot.date >= todayISO(),
  );
  const profileChecks = [
    Boolean(musician.photoUrl),
    Boolean(musician.bio),
    musician.instruments.length > 0,
    musician.styles.length > 0,
    Boolean(musician.instagramUrl || musician.youtubeUrl || musician.spotifyUrl),
    openSlots.length > 0,
  ];
  const profileCompletion = Math.round((profileChecks.filter(Boolean).length / profileChecks.length) * 100);

  const awaitingReview = completed
    .filter((booking) => ratingWindowOpen(booking))
    .filter(
      (booking) =>
        !db.reviews.some(
          (review) => review.bookingId === booking.id && review.authorRole === 'musician',
        ),
    );

  const recentPending = pending.slice(0, 2);
  const reviewAvg = musician.rating;

  return (
    <>
      <div className="page-stack">
        <div className="page-head dashboard-welcome">
          <div>
            <p className="eyebrow">Sua jornada musical</p>
            <h2>{greeting}, {firstName}. <em>Vamos servir?</em></h2>
            <p className="page-head__lead">
              {pending.length > 0
                ? `Você tem ${pending.length} ${pending.length === 1 ? 'convite esperando' : 'convites esperando'} por uma resposta.`
                : 'Sua agenda está em dia. Que tal abrir novos espaços para encontros?'}
            </p>
          </div>
          <div className="dashboard-welcome__actions">
            <Link to="/app/musico/agenda" className="btn btn--primary">
              <Plus size={16} /> Abrir disponibilidade
            </Link>
            <Link to="/app/musico/solicitacoes" className="btn btn--outline">
              Ver solicitações
            </Link>
          </div>
        </div>

        <div className="stats-grid stats-grid--four">
          <Stat
            label="Próximos encontros"
            value={approved.length}
            icon={<CalendarDays size={16} />}
            trend={approved.length ? 'Sua agenda está viva' : 'Abra sua agenda'}
          />
          <Stat
            label="Convites pendentes"
            value={pending.length}
            icon={<Inbox size={16} />}
            trend={pending.length ? 'Responda com carinho' : 'Tudo respondido'}
          />
          <Stat
            label="Sua avaliação"
            value={musician.rating ? musician.rating.toFixed(1) : '—'}
            icon={<Star size={16} />}
            trend={`${musician.reviewCount} avaliações recebidas`}
          />
          <div className={cn('stat', !premium && 'stat--locked')}>
            <div className="stat__top">
              <span>Visualizações do perfil</span>
              <span className="stat__icon">{premium ? <Eye size={16} /> : <Lock size={13} />}</span>
            </div>
            <strong className="stat__value">{premium ? musician.views : '•••'}</strong>
            {premium ? (
              <span className="stat__trend"><TrendingUp size={11} /> +18% nos últimos 30 dias</span>
            ) : (
              <Link to="/app/musico/plano" className="stat__locked-link">Ver com o Premium <ArrowUpRight size={11} /></Link>
            )}
          </div>
        </div>

        <div className="dashboard-columns">
          <div className="dashboard-main">
            {nextEvent ? (
              <section className="next-event">
                <div className="next-event__date">
                  <span>{formatDateShort(nextEvent.date).split(' ')[1]?.toUpperCase()}</span>
                  <strong>{nextEvent.date.slice(-2)}</strong>
                  <small>{PERIOD_LABELS[nextEvent.period]}</small>
                </div>
                <div className="next-event__media">
                  <img src={asset(nextChurch?.photoUrl || 'images/church-interior.jpg')} alt="" />
                  <span className="next-event__badge"><CheckCircle2 size={12} /> Confirmado</span>
                </div>
                <div className="next-event__body">
                  <span className="kicker">Seu próximo encontro</span>
                  <h3>{nextChurch?.name}</h3>
                  <p><MapPin size={13} /> {nextChurch?.neighborhood}, {nextChurch?.city} · {formatDateBR(nextEvent.date)}</p>
                  <div className="next-event__actions">
                    <Link to="/app/musico/solicitacoes" className="btn btn--soft btn--sm">
                      Ver detalhes <ArrowRight size={13} />
                    </Link>
                    {canCancel(nextEvent) && (
                      <button
                        type="button"
                        className="next-event__cancel"
                        onClick={() => setCancel(nextEvent)}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <section className="next-event next-event--empty">
                <div className="next-event__empty-icon"><Music2 size={24} /></div>
                <div>
                  <span className="kicker">Sua próxima história</span>
                  <h3>Um novo encontro pode começar hoje.</h3>
                  <p>Abra as datas em que você pode servir e deixe as igrejas encontrarem você.</p>
                </div>
                <Link to="/app/musico/agenda" className="btn btn--primary btn--sm">
                  Abrir agenda
                </Link>
              </section>
            )}

            <section className="panel panel--flat dashboard-section">
              <div className="panel__head">
                <div>
                  <h3>Convites esperando por você</h3>
                  <p>Um “sim” pode transformar o culto de alguém.</p>
                </div>
                {pending.length > 2 && (
                  <Link to="/app/musico/solicitacoes" className="text-link">Ver todos</Link>
                )}
              </div>
              {recentPending.length === 0 ? (
                <EmptyState
                  compact
                  icon={<CheckCircle2 size={21} />}
                  title="Nenhum convite pendente"
                  description="Sua caixa está em dia. Continue com a agenda aberta para receber novas oportunidades."
                />
              ) : (
                <div className="request-mini-list">
                  {recentPending.map((booking) => {
                    const targetChurch = getChurchById(booking.churchId);
                    return (
                      <div className="request-mini" key={booking.id}>
                        <Avatar src={targetChurch?.photoUrl} name={targetChurch?.name ?? 'Igreja'} size="md" verified />
                        <div className="request-mini__content">
                          <div className="request-mini__title">
                            <strong>{targetChurch?.name}</strong>
                            <Badge tone="warning">Novo</Badge>
                          </div>
                          <span><CalendarDays size={12} /> {formatDateBR(booking.date)} · {PERIOD_LABELS[booking.period]}</span>
                          <p>{booking.message}</p>
                        </div>
                        <div className="request-mini__actions">
                          <Button variant="ghost" size="sm" onClick={() => setRespond({ booking, decision: 'declined' })}>
                            Recusar
                          </Button>
                          <Button variant="primary" size="sm" onClick={() => setRespond({ booking, decision: 'approved' })}>
                            Aprovar
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="panel panel--flat dashboard-section">
              <div className="panel__head">
                <div><h3>Sua disponibilidade</h3><p>Abra os turnos e permita que a música aconteça.</p></div>
                <Link to="/app/musico/agenda" className="text-link">Gerenciar agenda</Link>
              </div>
              <AvailabilityCalendar compact />
            </section>

            <section className="panel panel--flat dashboard-section">
              <div className="panel__head">
                <div><h3>Histórico de avaliações</h3><p>O que as comunidades dizem sobre a sua arte.</p></div>
                <Link to="/app/musico/perfil#avaliacoes" className="text-link">Ver todas</Link>
              </div>
              {reviews.length === 0 ? (
                <EmptyState compact icon={<Star size={20} />} title="Sua primeira avaliação está por vir" description="Depois de um encontro, a igreja poderá deixar um retorno sobre a experiência." />
              ) : (
                <div className="review-list">
                  {reviews.map((review) => {
                    const author = getChurchById(review.authorId);
                    return (
                      <div className="review-row" key={review.id}>
                        <Avatar src={author?.photoUrl} name={author?.name ?? 'Igreja'} size="sm" />
                        <div>
                          <div className="review-row__top">
                            <strong>{author?.name}</strong>
                            <span>{new Date(review.createdAt).toLocaleDateString('pt-BR')}</span>
                          </div>
                          <Rating value={review.rating} />
                          <p>“{review.comment}”</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className="dashboard-side">
            <section className="profile-strength panel panel--flat">
              <div className="profile-strength__top">
                <Avatar src={musician.photoUrl} name={musician.name} size="lg" verified />
                <div>
                  <strong>{musician.name}</strong>
                  <span>{musician.instruments.join(' · ') || 'Complete seu perfil'}</span>
                  <Rating value={reviewAvg} count={musician.reviewCount} />
                </div>
              </div>
              <Progress value={profileCompletion} label="Perfil completo" />
              <p>
                {profileCompletion === 100
                  ? 'Seu perfil está completo e pronto para ser encontrado.'
                  : 'Perfis completos aparecem mais e geram mais confiança.'}
              </p>
              <Link to="/app/musico/perfil" className="text-link">
                Editar meu perfil <ArrowRight size={12} />
              </Link>
            </section>

            {awaitingReview.length > 0 && (
              <button type="button" className="review-callout" onClick={() => setReview(awaitingReview[0])}>
                <span className="review-callout__icon"><Star size={17} /></span>
                <div>
                  <strong>Sua opinião importa</strong>
                  <p>Você tem {awaitingReview.length} encontro(s) para avaliar. Leva menos de um minuto.</p>
                </div>
                <ArrowRight size={15} />
              </button>
            )}

            {!premium ? (
              <section className="premium-upsell">
                <div className="premium-upsell__glow" />
                <span className="premium-upsell__icon"><Sparkles size={18} /></span>
                <PremiumBadge>Harmony Premium</PremiumBadge>
                <h3>Que o seu dom encontre mais palcos.</h3>
                <ul>
                  <li><CheckCircle2 size={13} /> Destaque no topo das buscas</li>
                  <li><CheckCircle2 size={13} /> Vídeos em alta resolução</li>
                  <li><CheckCircle2 size={13} /> Saiba quem visitou seu perfil</li>
                </ul>
                <Link to="/app/musico/plano" className="btn btn--gold btn--sm btn--block">
                  Conhecer o Premium <ArrowRight size={14} />
                </Link>
                <span className="premium-upsell__small">A partir de R$ 29/mês · cancele quando quiser</span>
              </section>
            ) : (
              <section className="premium-active">
                <PremiumBadge>Premium ativo</PremiumBadge>
                <h3>Seu perfil está em destaque.</h3>
                <p>Continue com a agenda atualizada para aproveitar ao máximo o seu alcance.</p>
                <Link to="/app/musico/plano" className="text-link">Gerenciar plano</Link>
              </section>
            )}

            <section className="ad-slot ad-slot--cream">
              <span className="ad-slot__label">Patrocinado · Casa da Música</span>
              <div className="ad-slot__art"><Music2 size={26} /></div>
              <h4>Seu próximo timbre começa aqui.</h4>
              <p>10% off em acessórios com o cupom HARMONY.</p>
              <a href="https://example.com" target="_blank" rel="noreferrer">Conhecer a loja <ArrowUpRight size={12} /></a>
            </section>

            <div className="side-links">
              <Link to="/app/notificacoes"><MessageSquare size={14} /> Central de avisos {unread > 0 && <span>{unread}</span>}</Link>
              <Link to="/app/privacidade"><Lock size={14} /> Privacidade e dados</Link>
            </div>
          </aside>
        </div>

      </div>

      <RespondRequestModal
        booking={respond?.booking ?? null}
        open={Boolean(respond)}
        onClose={() => setRespond(null)}
        decision={respond?.decision ?? 'approved'}
      />
      <CancelBookingModal
        booking={cancel}
        open={Boolean(cancel)}
        onClose={() => setCancel(null)}
        asMusician
      />
      <ReviewModal
        booking={review}
        open={Boolean(review)}
        onClose={() => setReview(null)}
        asMusician
      />
    </>
  );
}
