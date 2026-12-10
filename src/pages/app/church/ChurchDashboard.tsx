import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Heart,
  Inbox,
  MapPin,
  Music2,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Booking } from '../../../types';
import {
  PERIOD_LABELS,
  cn,
  formatBRL,
  formatDateBR,
  formatDateShort,
  googleCalendarUrl,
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
  Rating,
  Stat,
  asset,
} from '../../../components/ui';
import { MusicianCard } from '../../../components/MusicianCard';
import {
  CancelBookingModal,
  NewRequestModal,
  PaymentModal,
  ReviewModal,
  UpgradeGateModal,
} from '../../../components/BookingModals';

export default function ChurchDashboard() {
  const { user, church, db, getMusicianById, toggleFavorite, isFavorite, notifications } = useApp();
  const navigate = useNavigate();
  const [quickInstrument, setQuickInstrument] = useState('');
  const [quickDate, setQuickDate] = useState('');
  const [invite, setInvite] = useState<string | null>(null);
  const [payment, setPayment] = useState<Booking | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);
  const [upgradeFeature, setUpgradeFeature] = useState('');
  const [favoriteBusy, setFavoriteBusy] = useState<string | null>(null);

  const premium = user ? isPremiumActive(user) : false;
  const favoriteIds = useMemo(
    () =>
      church
        ? db.favorites.filter((favorite) => favorite.churchId === church.id).map((favorite) => favorite.musicianId)
        : [],
    [church, db.favorites],
  );

  const bookings = useMemo(
    () => (church ? db.bookings.filter((booking) => booking.churchId === church.id) : []),
    [church, db.bookings],
  );
  const approved = bookings
    .filter((booking) => booking.status === 'approved' && booking.date >= todayISO())
    .sort((a, b) => a.date.localeCompare(b.date));
  const pending = bookings.filter((booking) => booking.status === 'pending');
  const awaitingPayment = approved.filter(
    (booking) => booking.feeCents > 0 && booking.paymentStatus === 'pending',
  );
  const next = approved[0];
  const nextMusician = next ? getMusicianById(next.musicianId) : null;
  const awaitingReview = bookings.filter(
    (booking) =>
      ratingWindowOpen(booking) &&
      !db.reviews.some(
        (item) => item.bookingId === booking.id && item.authorRole === 'church',
      ),
  );

  const recommended = useMemo(() => {
    if (!church) return [];
    return [...db.musicians]
      .sort((a, b) => {
        const aFav = favoriteIds.includes(a.id) ? 1 : 0;
        const bFav = favoriteIds.includes(b.id) ? 1 : 0;
        const aPremium = a.rating >= 4.85 ? 1 : 0;
        const bPremium = b.rating >= 4.85 ? 1 : 0;
        return bFav - aFav || bPremium - aPremium || b.rating - a.rating;
      })
      .slice(0, 3);
  }, [church, db.musicians, favoriteIds]);

  if (!church || !user) return null;
  const unread = notifications.filter((notification) => !notification.readAt).length;

  function searchNow(event: React.FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (quickInstrument) params.set('instrumento', quickInstrument);
    if (quickDate) params.set('data', quickDate);
    navigate(`/app/igreja/buscar${params.toString() ? `?${params}` : ''}`);
  }

  function handleFavorite(musicianId: string) {
    if (!premium) {
      setUpgradeFeature('Favoritos ilimitados');
      return;
    }
    setFavoriteBusy(musicianId);
    try {
      toggleFavorite(musicianId);
    } finally {
      setFavoriteBusy(null);
    }
  }

  const pendingInvitations = pending.slice(0, 2);

  return (
    <>
      <div className="page-stack">
        <div className="page-head dashboard-welcome">
          <div>
            <p className="eyebrow">Sua comunidade em harmonia</p>
            <h2>Que bom ter você, {church.name.split(' ').slice(-1)[0]}. <em>Vamos encontrar música?</em></h2>
            <p className="page-head__lead">
              {pending.length > 0
                ? `${pending.length} convite(s) aguardando resposta. Enquanto isso, que tal descobrir novos talentos?`
                : 'Sua equipe está em dia. Encontre novos músicos e prepare o próximo encontro.'}
            </p>
          </div>
          <div className="dashboard-welcome__actions">
            <Link to="/app/igreja/buscar" className="btn btn--primary">
              <Search size={16} /> Buscar músicos
            </Link>
            <Link to="/app/igreja/solicitacoes" className="btn btn--outline">
              Minhas solicitações
            </Link>
          </div>
        </div>

        <div className="stats-grid stats-grid--four">
          <Stat
            label="Próximos encontros"
            value={approved.length}
            icon={<CalendarDays size={16} />}
            trend={next ? `Próximo em ${formatDateShort(next.date)}` : 'Agenda livre'}
          />
          <Stat
            label="Convites aguardando"
            value={pending.length}
            icon={<Inbox size={16} />}
            trend={pending.length ? 'Aguardando resposta' : 'Todos respondidos'}
          />
          <Stat
            label="Músicos favoritos"
            value={favoriteIds.length}
            icon={<Heart size={16} />}
            trend={premium ? 'Acesso Premium ativo' : 'Disponível no Premium'}
          />
          <Stat
            label="Equipe disponível"
            value={recommended.length}
            icon={<Users size={16} />}
            trend="Perto da sua igreja"
          />
        </div>

        <div className="church-search-banner">
          <div className="church-search-banner__copy">
            <span className="church-search-banner__icon"><Search size={17} /></span>
            <div>
              <h3>Para quem você precisa de música?</h3>
              <p>Encontre disponibilidade real para a data do seu próximo culto.</p>
            </div>
          </div>
          <form className="church-search-form" onSubmit={searchNow}>
            <div className="church-search-form__field">
              <Music2 size={14} />
              <select value={quickInstrument} onChange={(event) => setQuickInstrument(event.target.value)}>
                <option value="">Instrumento ou voz</option>
                {['Voz / Vocal', 'Violão', 'Guitarra', 'Teclado / Piano', 'Bateria', 'Baixo', 'Violino'].map((instrument) => (
                  <option key={instrument} value={instrument}>{instrument}</option>
                ))}
              </select>
            </div>
            <div className="church-search-form__field">
              <CalendarDays size={14} />
              <input type="date" value={quickDate} onChange={(event) => setQuickDate(event.target.value)} min={todayISO()} />
            </div>
            <Button type="submit" variant="gold" size="sm">Buscar <ArrowRight size={14} /></Button>
          </form>
        </div>

        <div className="dashboard-columns">
          <div className="dashboard-main">
            {next ? (
              <section className="next-event next-event--church">
                <div className="next-event__date">
                  <span>{formatDateShort(next.date).split(' ')[1]?.toUpperCase()}</span>
                  <strong>{next.date.slice(-2)}</strong>
                  <small>{PERIOD_LABELS[next.period]}</small>
                </div>
                <div className="next-event__media next-event__media--portrait">
                  <img src={asset(nextMusician?.photoUrl || 'images/musician-singer.jpg')} alt="" />
                  <span className="next-event__badge"><CheckCircle2 size={12} /> Confirmado</span>
                </div>
                <div className="next-event__body">
                  <span className="kicker">Seu próximo encontro</span>
                  <h3>{nextMusician?.name}</h3>
                  <p><MapPin size={13} /> {church.neighborhood}, {church.city} · {formatDateBR(next.date)}</p>
                  <div className="next-event__actions">
                    <a
                      href={googleCalendarUrl(next, nextMusician?.name ?? 'Músico', church.name)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn--soft btn--sm"
                    >
                      <CalendarDays size={13} /> Google Agenda
                    </a>
                    {next.feeCents > 0 && next.paymentStatus === 'pending' ? (
                      <Button variant="gold" size="sm" onClick={() => setPayment(next)}>
                        <ShieldCheck size={14} /> Pagar {formatBRL(next.feeCents + next.platformFeeCents)}
                      </Button>
                    ) : (
                      <Link to="/app/igreja/solicitacoes" className="btn btn--soft btn--sm">
                        Ver detalhes <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </div>
              </section>
            ) : (
              <section className="next-event next-event--empty">
                <div className="next-event__empty-icon"><Music2 size={24} /></div>
                <div>
                  <span className="kicker">Agenda livre</span>
                  <h3>O próximo encontro pode começar agora.</h3>
                  <p>Encontre músicos disponíveis e envie seu primeiro convite.</p>
                </div>
                <Link to="/app/igreja/buscar" className="btn btn--primary btn--sm">Buscar músicos</Link>
              </section>
            )}

            <section className="panel panel--flat dashboard-section">
              <div className="panel__head">
                <div><h3>Convites recentes</h3><p>Acompanhe as respostas da sua equipe.</p></div>
                <Link to="/app/igreja/solicitacoes" className="text-link">Ver todos</Link>
              </div>
              {pendingInvitations.length === 0 && awaitingPayment.length === 0 ? (
                <EmptyState
                  compact
                  icon={<CheckCircle2 size={21} />}
                  title="Tudo em ordem"
                  description="Nenhum convite aguardando resposta. Que tal descobrir novos músicos para o próximo culto?"
                  action={<Link to="/app/igreja/buscar" className="btn btn--outline btn--sm">Explorar músicos</Link>}
                />
              ) : (
                <div className="church-request-list">
                  {pendingInvitations.map((booking) => {
                    const musician = getMusicianById(booking.musicianId);
                    return (
                      <div className="church-request" key={booking.id}>
                        <Avatar src={musician?.photoUrl} name={musician?.name ?? 'Músico'} size="md" verified />
                        <div>
                          <strong>{musician?.name}</strong>
                          <span>{formatDateBR(booking.date)} · {PERIOD_LABELS[booking.period]}</span>
                          <p>{musician?.instruments.slice(0, 2).join(' · ')}</p>
                        </div>
                        <Badge tone="warning">Aguardando</Badge>
                        <Link to="/app/igreja/solicitacoes" className="icon-btn" aria-label="Ver solicitação">
                          <ChevronRight size={16} />
                        </Link>
                      </div>
                    );
                  })}
                  {awaitingPayment.map((booking) => {
                    const musician = getMusicianById(booking.musicianId);
                    return (
                      <div className="church-request church-request--payment" key={booking.id}>
                        <Avatar src={musician?.photoUrl} name={musician?.name ?? 'Músico'} size="md" verified />
                        <div>
                          <strong>{musician?.name} aceitou!</strong>
                          <span>{formatDateBR(booking.date)} · {PERIOD_LABELS[booking.period]}</span>
                          <p>Finalize o pagamento protegido para confirmar.</p>
                        </div>
                        <Button variant="gold" size="sm" onClick={() => setPayment(booking)}>
                          Pagar
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <div className="panel__head panel__head--outside">
                <div><h3>Músicos que combinam com você</h3><p>Uma curadoria baseada na sua região e nos seus favoritos.</p></div>
                <Link to="/app/igreja/buscar" className="text-link">Ver todos <ArrowRight size={12} /></Link>
              </div>
              <div className="recommended-grid">
                {recommended.map((musician) => (
                  <MusicianCard
                    key={musician.id}
                    musician={musician}
                    isFavorite={favoriteIds.includes(musician.id)}
                    onFavorite={() => handleFavorite(musician.id)}
                    footer={
                      <Button
                        variant="primary"
                        size="sm"
                        block
                        onClick={() => setInvite(musician.id)}
                        style={{ marginTop: 12 }}
                      >
                        Convidar para um culto <ArrowRight size={13} />
                      </Button>
                    }
                  />
                ))}
              </div>
            </section>

            {awaitingReview.length > 0 && (
              <button type="button" className="review-banner" onClick={() => setReview(awaitingReview[0])}>
                <span className="review-banner__icon"><Star size={18} /></span>
                <div>
                  <strong>Avalie seu último encontro</strong>
                  <p>Seu retorno ajuda outros líderes a encontrarem a equipe certa.</p>
                </div>
                <span className="review-banner__cta">Avaliar agora</span>
              </button>
            )}
          </div>

          <aside className="dashboard-side">
            <section className="church-side-card">
              <div className="church-side-card__cover">
                <img src={asset(church.photoUrl || 'images/church-interior.jpg')} alt="" />
                <span className="church-side-card__badge"><BadgeCheckIcon /> Perfil verificado</span>
              </div>
              <div className="church-side-card__body">
                <Avatar src={church.photoUrl} name={church.name} size="lg" />
                <strong>{church.name}</strong>
                <span>{church.denomination} · {church.neighborhood}</span>
                <Rating value={church.rating} count={church.reviewCount} />
                <div className="church-side-card__stats">
                  <div><strong>{church.serviceTimes.length}</strong><span>cultos</span></div>
                  <div><strong>{favoriteIds.length}</strong><span>favoritos</span></div>
                  <div><strong>{bookings.length}</strong><span>convites</span></div>
                </div>
                <Link to="/app/igreja/perfil" className="btn btn--outline btn--sm btn--block">Editar perfil da igreja</Link>
              </div>
            </section>

            <section className="vip-card">
              <div className="vip-card__head">
                <span><Sparkles size={15} /></span>
                <PremiumBadge>Alertas VIP</PremiumBadge>
              </div>
              <h3>Os músicos mais procurados, primeiro para você.</h3>
              <p>Receba um aviso assim que um talento disputado abrir a agenda na sua região.</p>
              <div className="vip-alert">
                <Avatar src="images/avatar-daniel.jpg" name="Daniel Rocha" size="sm" />
                <div><strong>Daniel Rocha</strong><span>Abriu 3 datas para dezembro</span></div>
                <span className="vip-alert__dot" />
              </div>
              {premium ? (
                <Badge tone="success">Alertas ativos</Badge>
              ) : (
                <Link to="/app/igreja/plano" className="btn btn--gold btn--sm btn--block">Ativar alertas VIP</Link>
              )}
            </section>

            <section className="ad-slot ad-slot--cream">
              <span className="ad-slot__label">Patrocinado · Academia Harmonia</span>
              <div className="ad-slot__art"><Music2 size={26} /></div>
              <h4>Aulas para o seu ministério.</h4>
              <p>Primeira aula experimental gratuita para equipes de louvor.</p>
              <a href="https://example.com" target="_blank" rel="noreferrer">Agendar aula <ArrowUpRight size={12} /></a>
            </section>

            <div className="side-links">
              <Link to="/app/notificacoes"><Sparkles size={14} /> Central de avisos {unread > 0 && <span>{unread}</span>}</Link>
              <Link to="/app/igreja/favoritos"><Heart size={14} /> Meus favoritos</Link>
            </div>
          </aside>
        </div>
      </div>

      <NewRequestModal
        musician={invite ? getMusicianById(invite) ?? null : null}
        open={Boolean(invite)}
        onClose={() => setInvite(null)}
      />
      <PaymentModal booking={payment} open={Boolean(payment)} onClose={() => setPayment(null)} />
      <CancelBookingModal booking={cancel} open={Boolean(cancel)} onClose={() => setCancel(null)} asMusician={false} />
      <ReviewModal booking={review} open={Boolean(review)} onClose={() => setReview(null)} asMusician={false} />
      <UpgradeGateModal
        open={Boolean(upgradeFeature)}
        onClose={() => setUpgradeFeature('')}
        feature={upgradeFeature}
        role="church"
      />
    </>
  );
}

function BadgeCheckIcon() {
  return <CheckCircle2 size={11} />;
}
