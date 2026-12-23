import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Inbox, ShieldCheck, Star, Wallet } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Booking } from '../../../types';
import {
  cn,
  formatBRL,
  ratingWindowOpen,
  todayISO,
} from '../../../lib/utils';
import { Badge, EmptyState, Tabs } from '../../../components/ui';
import { BookingCard } from '../../../components/BookingCard';
import {
  CancelBookingModal,
  PaymentModal,
  ReviewModal,
} from '../../../components/BookingModals';

type TabValue = 'all' | 'pending' | 'approved' | 'history';

export default function ChurchRequests() {
  const { church, db } = useApp();
  const [tab, setTab] = useState<TabValue>('all');
  const [payment, setPayment] = useState<Booking | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);

  const churchId = church?.id;
  const bookings = useMemo(
    () =>
      db.bookings
        .filter((booking) => booking.churchId === churchId)
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return a.date.localeCompare(b.date);
        }),
    [churchId, db.bookings],
  );

  if (!church) return null;

  const pending = bookings.filter((booking) => booking.status === 'pending');
  const approved = bookings.filter(
    (booking) => booking.status === 'approved' && booking.date >= todayISO(),
  );
  const awaitingPayment = approved.filter(
    (booking) => booking.feeCents > 0 && booking.paymentStatus === 'pending',
  );
  const history = bookings.filter((booking) =>
    ['completed', 'declined', 'cancelled'].includes(booking.status),
  );
  const availableReviews = bookings.filter(
    (booking) =>
      booking.status === 'completed' &&
      ratingWindowOpen(booking) &&
      !db.reviews.some(
        (item) => item.bookingId === booking.id && item.authorRole === 'church',
      ),
  );
  const protectedTotal = bookings
    .filter((booking) => booking.paymentStatus === 'paid')
    .reduce((sum, booking) => sum + booking.feeCents, 0);

  const filtered =
    tab === 'all'
      ? bookings
      : tab === 'pending'
        ? pending
        : tab === 'approved'
          ? approved
          : history;

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">Agenda do ministério</p>
          <h2>Seus convites, em <em>harmonia.</em></h2>
          <p className="page-head__lead">
            Acompanhe respostas, confirme pagamentos protegidos e cuide de cada encontro.
          </p>
        </div>
        <div className="page-head__meta">
          {awaitingPayment.length > 0 ? (
            <Badge tone="warning" dot>{awaitingPayment.length} pagamento(s) pendente(s)</Badge>
          ) : (
            <Badge tone="success" dot>Nenhuma pendência</Badge>
          )}
        </div>
      </div>

      <div className="request-summary-row">
        <div className="request-summary-row__item">
          <span><CheckCircle2 size={15} /></span>
          <div><strong>{approved.length}</strong><small>confirmados</small></div>
        </div>
        <div className="request-summary-row__item">
          <span><Clock size={15} /></span>
          <div><strong>{pending.length}</strong><small>aguardando resposta</small></div>
        </div>
        <div className="request-summary-row__item">
          <span><Wallet size={15} /></span>
          <div><strong>{formatBRL(protectedTotal)}</strong><small>em cachês pagos</small></div>
        </div>
        <div className="request-summary-row__item">
          <span><ShieldCheck size={15} /></span>
          <div><strong>100%</strong><small>pagamentos protegidos</small></div>
        </div>
      </div>

      {availableReviews.length > 0 && (
        <button type="button" className="review-banner" onClick={() => setReview(availableReviews[0])}>
          <span className="review-banner__icon"><Star size={18} /></span>
          <div>
            <strong>Avalie seus últimos encontros</strong>
            <p>Há {availableReviews.length} experiência(s) esperando pelo seu retorno.</p>
          </div>
          <span className="review-banner__cta">Avaliar agora</span>
        </button>
      )}

      <div className="filter-bar">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'Todas', count: bookings.length },
            { value: 'pending', label: 'Aguardando', count: pending.length },
            { value: 'approved', label: 'Confirmadas', count: approved.length },
            { value: 'history', label: 'Histórico', count: history.length },
          ]}
        />
        <div className="filter-bar__summary">
          <span><CalendarDays size={13} /> Próximo evento: {approved[0] ? approved[0].date.split('-').reverse().join('/') : 'a definir'}</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel panel--flat">
          <EmptyState
            icon={tab === 'pending' ? <Clock size={22} /> : <Inbox size={22} />}
            title={
              tab === 'pending'
                ? 'Nenhum convite aguardando'
                : tab === 'approved'
                  ? 'Nenhum evento confirmado'
                  : 'Nenhuma solicitação por aqui'
            }
            description="Encontre músicos disponíveis e envie um convite com os detalhes do próximo culto."
            action={tab === 'all' ? <a href="#/app/igreja/buscar" className="btn btn--primary">Buscar músicos</a> : undefined}
          />
        </div>
      ) : (
        <div className={cn('booking-list', tab === 'history' && 'booking-list--history')}>
          {filtered.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              perspective="church"
              onCancel={setCancel}
              onPay={setPayment}
              onReview={setReview}
            />
          ))}
        </div>
      )}

      <div className="policy-note">
        <ShieldCheck size={15} />
        <p>
          <strong>Pagamento protegido.</strong> O valor do cachê fica retido pelo Harmony Conecta e é
          repassado ao músico após a realização do evento. A taxa de intermediação de 8% é
          transparente e já aparece no convite.
        </p>
      </div>

      <PaymentModal booking={payment} open={Boolean(payment)} onClose={() => setPayment(null)} />
      <CancelBookingModal booking={cancel} open={Boolean(cancel)} onClose={() => setCancel(null)} asMusician={false} />
      <ReviewModal booking={review} open={Boolean(review)} onClose={() => setReview(null)} asMusician={false} />
    </div>
  );
}
