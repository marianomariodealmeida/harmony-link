import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Inbox, Star, XCircle } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Booking } from '../../../types';
import {
  cn,
  ratingWindowOpen,
  todayISO,
} from '../../../lib/utils';
import { Badge, EmptyState, Tabs } from '../../../components/ui';
import { BookingCard } from '../../../components/BookingCard';
import {
  CancelBookingModal,
  RespondRequestModal,
  ReviewModal,
} from '../../../components/BookingModals';

type TabValue = 'all' | 'pending' | 'approved' | 'history';

export default function MusicianRequests() {
  const { musician, db } = useApp();
  const [tab, setTab] = useState<TabValue>('all');
  const [respond, setRespond] = useState<{ booking: Booking; decision: 'approved' | 'declined' } | null>(null);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const [review, setReview] = useState<Booking | null>(null);

  const musicianId = musician?.id;

  const bookings = useMemo(
    () =>
      db.bookings
        .filter((booking) => booking.musicianId === musicianId)
        .sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return b.date.localeCompare(a.date);
        }),
    [db.bookings, musicianId],
  );

  if (!musician) return null;

  const pending = bookings.filter((booking) => booking.status === 'pending');
  const approved = bookings.filter(
    (booking) => booking.status === 'approved' && booking.date >= todayISO(),
  );
  const history = bookings.filter((booking) =>
    ['completed', 'declined', 'cancelled'].includes(booking.status),
  );
  const availableReviews = bookings.filter(
    (booking) =>
      booking.status === 'completed' &&
      ratingWindowOpen(booking) &&
      !db.reviews.some(
        (reviewItem) =>
          reviewItem.bookingId === booking.id && reviewItem.authorRole === 'musician',
      ),
  );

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
          <p className="eyebrow">Convites e encontros</p>
          <h2>Suas solicitações, com <em>cuidado.</em></h2>
          <p className="page-head__lead">
            Responda com atenção, combine os detalhes e mantenha o diálogo aberto com cada igreja.
          </p>
        </div>
        <div className="page-head__meta">
          <Badge tone={pending.length ? 'warning' : 'success'} dot>
            {pending.length} aguardando resposta
          </Badge>
        </div>
      </div>

      {availableReviews.length > 0 && (
        <button
          type="button"
          className="review-banner"
          onClick={() => setReview(availableReviews[0])}
        >
          <span className="review-banner__icon"><Star size={18} /></span>
          <div>
            <strong>Sua avaliação está liberada</strong>
            <p>
              {availableReviews.length === 1
                ? 'Um encontro recente espera pelo seu retorno.'
                : `${availableReviews.length} encontros recentes esperam pelo seu retorno.`}
            </p>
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
            { value: 'pending', label: 'Pendentes', count: pending.length },
            { value: 'approved', label: 'Confirmadas', count: approved.length },
            { value: 'history', label: 'Histórico', count: history.length },
          ]}
        />
        <div className="filter-bar__summary">
          <span><CheckCircle2 size={13} /> {approved.length} {approved.length === 1 ? 'encontro confirmado' : 'encontros confirmados'}</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel panel--flat">
          <EmptyState
            icon={tab === 'pending' ? <Clock size={22} /> : tab === 'history' ? <XCircle size={22} /> : <Inbox size={22} />}
            title={
              tab === 'pending'
                ? 'Nenhum convite aguardando'
                : tab === 'approved'
                  ? 'Nenhum evento confirmado'
                  : tab === 'history'
                    ? 'Seu histórico ainda está vazio'
                    : 'Nenhuma solicitação por aqui'
            }
            description={
              tab === 'pending'
                ? 'Quando uma igreja enviar um convite, ele aparecerá aqui para você aprovar ou recusar.'
                : 'Abra sua agenda para que as igrejas possam encontrar você e enviar novos convites.'
            }
          />
        </div>
      ) : (
        <div className={cn('booking-list', tab === 'history' && 'booking-list--history')}>
          {filtered.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              perspective="musician"
              onApprove={(item) => setRespond({ booking: item, decision: 'approved' })}
              onDecline={(item) => setRespond({ booking: item, decision: 'declined' })}
              onCancel={setCancel}
              onReview={setReview}
            />
          ))}
        </div>
      )}

      <div className="policy-note">
        <CalendarDays size={15} />
        <p>
          <strong>Política de cancelamento.</strong> Depois de aceitar um convite, você pode cancelar
          até 48 horas antes do início do evento. Cancelamentos fora desse prazo devem ser
          combinados diretamente com a igreja.
        </p>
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
    </div>
  );
}
