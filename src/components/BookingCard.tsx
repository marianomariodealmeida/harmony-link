import { useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  Wallet,
  X,
} from 'lucide-react';
import type { Booking } from '../types';
import { useApp } from '../context/AppContext';
import {
  PERIOD_LABELS,
  bookingStatusMeta,
  canCancel,
  cn,
  downloadCalendarInvite,
  formatBRL,
  formatDateBR,
  formatDateNumber,
  formatMonth,
  googleCalendarUrl,
  ratingReleaseAt,
  ratingWindowOpen,
} from '../lib/utils';
import { Avatar, Badge, Button } from './ui';

export function BookingCard({
  booking,
  perspective,
  onApprove,
  onDecline,
  onCancel,
  onReview,
  onPay,
}: {
  booking: Booking;
  perspective: 'musician' | 'church';
  onApprove?: (booking: Booking) => void;
  onDecline?: (booking: Booking) => void;
  onCancel?: (booking: Booking) => void;
  onReview?: (booking: Booking) => void;
  onPay?: (booking: Booking) => void;
}) {
  const { getChurchById, getMusicianById, db } = useApp();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const church = getChurchById(booking.churchId);
  const musician = getMusicianById(booking.musicianId);
  const targetName = perspective === 'musician' ? church?.name ?? 'Igreja' : musician?.name ?? 'Músico';
  const targetPhoto = perspective === 'musician' ? church?.photoUrl : musician?.photoUrl;
  const status = bookingStatusMeta(booking.status);
  const alreadyReviewed = db.reviews.some(
    (review) =>
      review.bookingId === booking.id &&
      review.authorRole === (perspective === 'musician' ? 'musician' : 'church'),
  );
  const reviewOpen = ratingWindowOpen(booking) && !alreadyReviewed;
  const ratingHours = Math.max(
    0,
    Math.ceil((ratingReleaseAt(booking).getTime() - Date.now()) / (60 * 60 * 1000)),
  );
  const targetMusicianName = musician?.name ?? 'Músico';
  const targetChurchName = church?.name ?? 'Igreja';

  return (
    <article className={cn('booking-card', `booking-card--${booking.status}`)}>
      <div className="booking-card__date">
        <span>{formatMonth(booking.date).slice(0, 3)}</span>
        <strong>{formatDateNumber(booking.date)}</strong>
        <small>{PERIOD_LABELS[booking.period]}</small>
      </div>

      <div className="booking-card__body">
        <div className="booking-card__head">
          <div className="booking-card__who">
            <Avatar src={targetPhoto} name={targetName} size="sm" verified />
            <div>
              <strong>{targetName}</strong>
              <span>
                {perspective === 'musician'
                  ? church?.denomination ?? 'Igreja'
                  : musician?.instruments.slice(0, 2).join(' · ') ?? 'Música'}
              </span>
            </div>
          </div>
          <Badge tone={status.tone as 'success' | 'warning' | 'danger' | 'neutral'}>{status.label}</Badge>
        </div>

        <div className="booking-card__meta">
          <span><Clock size={13} /> {formatDateBR(booking.date)} · {PERIOD_LABELS[booking.period]}</span>
          <span><MapPin size={13} /> {booking.location}</span>
        </div>

        <div className="booking-card__message">
          <MessageSquare size={13} />
          <p>“{booking.message}”</p>
        </div>

        {booking.responseMessage && (
          <div className="booking-card__response">
            <CheckCircle2 size={13} />
            <p><strong>Resposta:</strong> {booking.responseMessage}</p>
          </div>
        )}

        {booking.feeCents > 0 && (
          <div className="booking-card__fee">
            <span><Wallet size={13} /> Cachê protegido</span>
            <strong>{formatBRL(booking.feeCents)}</strong>
            <Badge tone={booking.paymentStatus === 'paid' ? 'success' : booking.paymentStatus === 'refunded' ? 'neutral' : 'warning'}>
              {booking.paymentStatus === 'paid' ? 'Pago' : booking.paymentStatus === 'refunded' ? 'Devolvido' : 'Aguardando pagamento'}
            </Badge>
          </div>
        )}

        {booking.status === 'cancelled' && booking.cancelReason && (
          <div className="booking-card__cancelled">
            <AlertCircle size={13} />
            <span>Motivo do cancelamento: {booking.cancelReason}</span>
          </div>
        )}

        <div className="booking-card__actions">
          <div className="booking-card__actions-left">
            {booking.status === 'approved' && (
              <div className="calendar-menu">
                <button
                  type="button"
                  className="btn btn--soft btn--sm"
                  onClick={() => setCalendarOpen((current) => !current)}
                >
                  <CalendarPlus size={14} /> Adicionar à agenda <ChevronDown size={12} />
                </button>
                {calendarOpen && (
                  <div className="calendar-menu__pop">
                    <a
                      href={googleCalendarUrl(booking, targetMusicianName, targetChurchName)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Google Agenda
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        downloadCalendarInvite(booking, targetMusicianName, targetChurchName);
                        setCalendarOpen(false);
                      }}
                    >
                      Apple Calendar (.ics)
                    </button>
                  </div>
                )}
              </div>
            )}
            {booking.status === 'completed' && (
              <>
                {alreadyReviewed ? (
                  <span className="booking-card__done"><Check size={13} /> Avaliado</span>
                ) : reviewOpen ? (
                  <Button variant="soft" size="sm" onClick={() => onReview?.(booking)}>
                    <Star size={14} /> Avaliar encontro
                  </Button>
                ) : (
                  <span className="booking-card__waiting">
                    <Clock size={13} /> Avaliação abre em {ratingHours}h
                  </span>
                )}
              </>
            )}
          </div>

          <div className="booking-card__actions-right">
            {perspective === 'church' &&
              booking.status === 'approved' &&
              booking.feeCents > 0 &&
              booking.paymentStatus === 'pending' && (
                <Button variant="gold" size="sm" onClick={() => onPay?.(booking)}>
                  <ShieldCheck size={14} /> Pagar cachê
                </Button>
              )}
            {perspective === 'musician' && booking.status === 'pending' && (
              <>
                <Button variant="ghost" size="sm" onClick={() => onDecline?.(booking)}>
                  <X size={14} /> Recusar
                </Button>
                <Button variant="primary" size="sm" onClick={() => onApprove?.(booking)}>
                  <Check size={14} /> Aprovar convite
                </Button>
              </>
            )}
            {perspective === 'church' && booking.status === 'pending' && (
              <Button variant="ghost" size="sm" onClick={() => onCancel?.(booking)}>
                <X size={14} /> Cancelar solicitação
              </Button>
            )}
            {perspective === 'musician' && booking.status === 'approved' && canCancel(booking) && (
              <button type="button" className="booking-card__cancel-link" onClick={() => onCancel?.(booking)}>
                Cancelar evento
              </button>
            )}
            {perspective === 'church' && booking.status === 'approved' && (
              <button type="button" className="booking-card__cancel-link" onClick={() => onCancel?.(booking)}>
                Cancelar
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
