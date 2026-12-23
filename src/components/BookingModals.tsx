import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Clock,
  CreditCard,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AvailabilityPeriod, Booking, Musician } from '../types';
import {
  PERIOD_LABELS,
  canCancel,
  cancellationDeadline,
  cn,
  eventStart,
  formatBRL,
  formatDateBR,
  formatDateShort,
  ratingReleaseAt,
  ratingWindowOpen,
} from '../lib/utils';
import { Avatar, Badge, Button, Field, Input, Modal, Select, Textarea } from './ui';

function FeeBreakdown({ feeCents, platformFeeCents }: { feeCents: number; platformFeeCents: number }) {
  const total = feeCents + platformFeeCents;
  return (
    <div className="fee-box">
      <div><span>Cachê do músico</span><strong>{formatBRL(feeCents)}</strong></div>
      <div><span>Taxa de proteção Harmony <em>8%</em></span><strong>{formatBRL(platformFeeCents)}</strong></div>
      <div className="fee-box__total"><span>Total protegido</span><strong>{formatBRL(total)}</strong></div>
      <p><ShieldCheck size={12} /> O repasse ao músico acontece após o evento. Em caso de cancelamento dentro da política, o valor é devolvido.</p>
    </div>
  );
}

export function NewRequestModal({
  musician,
  open,
  onClose,
  initialDate,
  initialPeriod,
}: {
  musician: Musician | null;
  open: boolean;
  onClose: () => void;
  initialDate?: string;
  initialPeriod?: AvailabilityPeriod;
}) {
  const { db, church, createRequest, user } = useApp();
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState<AvailabilityPeriod | ''>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const slots = useMemo(() => {
    if (!musician) return [];
    return db.availability
      .filter(
        (slot) =>
          slot.musicianId === musician.id &&
          slot.status === 'open' &&
          slot.date >= new Date().toISOString().slice(0, 10),
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [db.availability, musician]);

  const dateOptions = useMemo(() => Array.from(new Set(slots.map((slot) => slot.date))), [slots]);
  const periodsForDate = slots.filter((slot) => slot.date === date).map((slot) => slot.period);

  useEffect(() => {
    if (!open) return;
    const preferred = initialDate && dateOptions.includes(initialDate) ? initialDate : dateOptions[0] ?? '';
    setDate(preferred);
    const availablePeriods = slots
      .filter((slot) => slot.date === preferred)
      .map((slot) => slot.period);
    setPeriod(
      initialPeriod && availablePeriods.includes(initialPeriod)
        ? initialPeriod
        : availablePeriods[0] ?? '',
    );
    setMessage('');
    setError('');
  }, [open, initialDate, initialPeriod, dateOptions, slots]);

  useEffect(() => {
    if (!date) return;
    const available = slots.filter((slot) => slot.date === date).map((slot) => slot.period);
    if (!available.includes(period as AvailabilityPeriod)) setPeriod(available[0] ?? '');
  }, [date, period, slots]);

  if (!musician) return null;
  const feeCents = musician.availabilityTag === 'fee' ? musician.feeMin * 100 : 0;
  const platformFee = Math.round(feeCents * 0.08);

  async function submit() {
    if (!user || !church) {
      setError('Entre com um perfil de igreja para enviar o convite.');
      return;
    }
    if (!date || !period) {
      setError('Escolha uma data disponível para o músico.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Escreva uma mensagem com pelo menos 10 caracteres para dar contexto.');
      return;
    }
    setSending(true);
    try {
      createRequest({ musicianId: musician!.id, date, period: period as AvailabilityPeriod, message: message.trim() });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível enviar o convite.');
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Convidar para um culto"
      eyebrow={`Convite para ${musician.name}`}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={submit} disabled={sending || !church}>
            {sending ? 'Enviando...' : 'Enviar solicitação'} <MessageCircle size={15} />
          </Button>
        </>
      }
    >
      <div className="request-modal__profile">
        <Avatar src={musician.photoUrl} name={musician.name} size="md" verified />
        <div>
          <strong>{musician.name}</strong>
          <span>{musician.instruments.join(' · ')} · {musician.city}, {musician.state}</span>
        </div>
        <Badge tone={musician.availabilityTag === 'volunteer' ? 'success' : 'gold'}>
          {musician.availabilityTag === 'volunteer' ? 'Voluntário' : 'Cachê'}
        </Badge>
      </div>

      {!church ? (
        <div className="form-alert" style={{ marginTop: 18 }}>
          Você precisa estar em um perfil de igreja para enviar um convite.
        </div>
      ) : dateOptions.length === 0 ? (
        <div className="request-modal__empty">
          <CalendarDays size={22} />
          <strong>Sem datas abertas no momento</strong>
          <p>Este músico ainda não abriu a agenda. Salve o perfil e volte em breve.</p>
        </div>
      ) : (
        <>
          <div className="form-grid form-grid--modal">
            <Field label="Data disponível">
              <Select value={date} onChange={(event) => setDate(event.target.value)}>
                {dateOptions.map((option) => (
                  <option key={option} value={option}>{formatDateBR(option)}</option>
                ))}
              </Select>
            </Field>
            <Field label="Turno">
              <Select value={period} onChange={(event) => setPeriod(event.target.value as AvailabilityPeriod)}>
                {periodsForDate.map((option) => (
                  <option key={option} value={option}>{PERIOD_LABELS[option]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Mensagem para o músico"
            hint="Conte sobre o culto, o tema, o horário de ensaio e o repertório desejado."
          >
            <Textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Olá! Gostaríamos de convidar você para..."
              maxLength={500}
            />
          </Field>
          {feeCents > 0 && <FeeBreakdown feeCents={feeCents} platformFeeCents={platformFee} />}
          {feeCents === 0 && (
            <p className="request-modal__volunteer">
              <Sparkles size={13} /> Este é um perfil voluntário. Nenhum valor de cachê será cobrado.
            </p>
          )}
          {error && <p className="form-alert" style={{ marginTop: 14 }}>{error}</p>}
        </>
      )}
    </Modal>
  );
}

export function RespondRequestModal({
  booking,
  open,
  onClose,
  decision,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
  decision: 'approved' | 'declined';
}) {
  const { getChurchById, respondRequest } = useApp();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const targetChurch = booking ? getChurchById(booking.churchId) : null;

  useEffect(() => {
    if (open) {
      setMessage('');
      setError('');
    }
  }, [open]);

  if (!booking) return null;

  function submit() {
    try {
      respondRequest(booking!.id, decision, message.trim() || undefined);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível responder.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={decision === 'approved' ? 'Confirmar presença' : 'Recusar solicitação'}
      eyebrow={`${targetChurch?.name ?? 'Igreja'} · ${formatDateBR(booking.date)}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Voltar</Button>
          <Button variant={decision === 'approved' ? 'primary' : 'danger'} onClick={submit}>
            {decision === 'approved' ? 'Sim, eu vou' : 'Confirmar recusa'}
          </Button>
        </>
      }
    >
      <div className="respond-summary">
        <div><CalendarDays size={16} /><span>{formatDateBR(booking.date)} · {PERIOD_LABELS[booking.period]}</span></div>
        <div><Clock size={16} /><span>Ensaio recomendado com 30 min de antecedência</span></div>
      </div>
      <div className="respond-message">
        <span className="respond-message__label">Mensagem da igreja</span>
        <p>“{booking.message}”</p>
      </div>
      {decision === 'approved' ? (
        <Field label="Mensagem de confirmação" optional hint="Ex.: chego às 17h30 para o ensaio. Podem me enviar o repertório?">
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Com alegria! Estarei lá..."
            maxLength={300}
          />
        </Field>
      ) : (
        <Field label="Motivo ou mensagem" optional hint="Uma mensagem gentil ajuda a igreja a se organizar.">
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Infelizmente não consigo neste dia..."
            maxLength={300}
          />
        </Field>
      )}
      <p className="modal-policy">
        <Lock size={12} />
        {decision === 'approved'
          ? 'Ao confirmar, o evento entra na sua agenda. Cancelamentos só são permitidos até 48h antes.'
          : 'A igreja será avisada imediatamente e poderá buscar outra pessoa.'}
      </p>
      {error && <p className="form-alert" style={{ marginTop: 12 }}>{error}</p>}
    </Modal>
  );
}

export function CancelBookingModal({
  booking,
  open,
  onClose,
  asMusician,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
  asMusician: boolean;
}) {
  const { cancelBooking, getMusicianById, getChurchById } = useApp();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  if (!booking) return null;
  const targetMusician = getMusicianById(booking.musicianId);
  const targetChurch = getChurchById(booking.churchId);
  const allowed = !asMusician || canCancel(booking);

  function submit() {
    try {
      cancelBooking(booking!.id, reason.trim() || undefined);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível cancelar.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancelar este encontro?"
      eyebrow={`${targetMusician?.name} · ${targetChurch?.name}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Manter evento</Button>
          <Button variant="danger" onClick={submit} disabled={!allowed}>Confirmar cancelamento</Button>
        </>
      }
    >
      <div className="cancel-warning">
        <AlertTriangle size={17} />
        <div>
          <strong>{booking.status === 'approved' ? 'O evento já está confirmado.' : 'A solicitação ainda aguarda resposta.'}</strong>
          <p>A outra parte será notificada imediatamente. Esta ação não pode ser desfeita.</p>
        </div>
      </div>
      {asMusician && booking.status === 'approved' && (
        <div className={cn('cancel-deadline', !allowed && 'is-expired')}>
          <Clock size={14} />
          {allowed
            ? `Você pode cancelar até ${cancellationDeadline(booking).toLocaleString('pt-BR')}.`
            : 'O prazo de 48 horas antes do evento já encerrou. Entre em contato diretamente com a igreja.'}
        </div>
      )}
      {booking.feeCents > 0 && booking.paymentStatus === 'paid' && (
        <p className="modal-policy">
          <Wallet size={12} /> O valor protegido será devolvido à igreja conforme a política de cancelamento.
        </p>
      )}
      <Field label="Motivo do cancelamento" optional>
        <Textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Conte o que aconteceu para ajudar a igreja a se organizar..."
          maxLength={300}
        />
      </Field>
      {error && <p className="form-alert" style={{ marginTop: 12 }}>{error}</p>}
    </Modal>
  );
}

export function ReviewModal({
  booking,
  open,
  onClose,
  asMusician,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
  asMusician: boolean;
}) {
  const { getMusicianById, getChurchById, submitReview, db } = useApp();
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setRating(5);
      setComment('');
      setError('');
    }
  }, [open]);

  if (!booking) return null;
  const targetMusician = getMusicianById(booking.musicianId);
  const targetChurch = getChurchById(booking.churchId);
  const target = asMusician ? targetChurch : targetMusician;
  const alreadyReviewed = db.reviews.some(
    (review) =>
      review.bookingId === booking.id &&
      review.authorRole === (asMusician ? 'musician' : 'church'),
  );
  const available = ratingWindowOpen(booking) && !alreadyReviewed;

  function submit() {
    if (!target) return;
    try {
      submitReview({
        bookingId: booking!.id,
        targetId: target.id,
        rating,
        comment: comment.trim(),
      });
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível avaliar.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Como foi esse encontro?"
      eyebrow={asMusician ? targetChurch?.name : targetMusician?.name}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Agora não</Button>
          <Button variant="primary" onClick={submit} disabled={!available || alreadyReviewed}>
            Enviar avaliação
          </Button>
        </>
      }
    >
      {alreadyReviewed ? (
        <div className="review-locked">
          <Check size={18} />
          <strong>Você já avaliou este encontro.</strong>
          <p>Obrigado por contribuir com a confiança da comunidade.</p>
        </div>
      ) : !available ? (
        <div className="review-locked">
          <Clock size={18} />
          <strong>A avaliação ainda não está disponível.</strong>
          <p>A janela abre exatamente 12 horas após o horário do evento, em {ratingReleaseAt(booking).toLocaleString('pt-BR')}.</p>
        </div>
      ) : (
        <>
          <div className="rating-input">
            <span>Qual nota você dá para esta experiência?</span>
            <div className="rating-input__stars" onMouseLeave={() => setHover(0)}>
              {Array.from({ length: 5 }).map((_, index) => {
                const value = index + 1;
                return (
                  <button
                    key={value}
                    type="button"
                    onMouseEnter={() => setHover(value)}
                    onClick={() => setRating(value)}
                    aria-label={`${value} estrelas`}
                    className={value <= (hover || rating) ? 'is-active' : ''}
                  >
                    <Star size={28} fill="currentColor" strokeWidth={1.5} />
                  </button>
                );
              })}
            </div>
            <strong>{rating} de 5 {rating === 5 ? '· Excelente' : rating >= 4 ? '· Muito bom' : rating >= 3 ? '· Bom' : '· Pode melhorar'}</strong>
          </div>
          <Field label="Comentário" optional hint={`${comment.length}/200 caracteres`}>
            <Textarea
              value={comment}
              onChange={(event) => setComment(event.target.value.slice(0, 200))}
              placeholder="Conte como foi a comunicação, o cuidado e a experiência musical..."
              maxLength={200}
            />
          </Field>
          <p className="modal-policy">
            <ShieldCheck size={12} /> Sua avaliação é pública e ajuda toda a comunidade. Ela não pode ser editada depois do envio.
          </p>
          {error && <p className="form-alert" style={{ marginTop: 12 }}>{error}</p>}
        </>
      )}
    </Modal>
  );
}

export function PaymentModal({
  booking,
  open,
  onClose,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
}) {
  const { payBooking, getMusicianById } = useApp();
  const [method, setMethod] = useState<'pix' | 'card'>('pix');
  const [error, setError] = useState('');
  if (!booking) return null;
  const targetMusician = getMusicianById(booking.musicianId);
  const total = booking.feeCents + booking.platformFeeCents;

  function submit() {
    try {
      payBooking(booking!.id);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível concluir o pagamento.');
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Pagamento protegido"
      eyebrow={`${targetMusician?.name} · ${formatDateShort(booking.date)}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Agora não</Button>
          <Button variant="gold" onClick={submit}>
            Pagar {formatBRL(total)} <Lock size={14} />
          </Button>
        </>
      }
    >
      <div className="payment-secure">
        <ShieldCheck size={18} />
        <p>O Harmony Conecta retém o valor até a realização do evento e repassa 92% ao músico com segurança.</p>
      </div>
      <FeeBreakdown feeCents={booking.feeCents} platformFeeCents={booking.platformFeeCents} />
      <div className="payment-methods">
        <button type="button" className={cn('payment-method', method === 'pix' && 'is-active')} onClick={() => setMethod('pix')}>
          <span className="payment-method__icon">PIX</span>
          <div><strong>PIX instantâneo</strong><span>Aprovação imediata</span></div>
          <span className="payment-method__radio" />
        </button>
        <button type="button" className={cn('payment-method', method === 'card' && 'is-active')} onClick={() => setMethod('card')}>
          <span className="payment-method__icon"><CreditCard size={16} /></span>
          <div><strong>Cartão de crédito</strong><span>Em até 3x sem juros</span></div>
          <span className="payment-method__radio" />
        </button>
      </div>
      {method === 'card' && (
        <div className="payment-card-fields">
          <Field label="Número do cartão">
            <Input placeholder="0000 0000 0000 0000" inputMode="numeric" />
          </Field>
          <div className="form-grid">
            <Field label="Validade"><Input placeholder="MM/AA" /></Field>
            <Field label="CVV"><Input placeholder="123" inputMode="numeric" /></Field>
          </div>
        </div>
      )}
      <p className="modal-policy">
        <Lock size={12} /> O pagamento online ainda não está disponível. Combine o cachê diretamente com o músico por enquanto.
      </p>
      {error && <p className="form-alert" style={{ marginTop: 12 }}>{error}</p>}
    </Modal>
  );
}

export function UpgradeGateModal({
  open,
  onClose,
  feature,
  role,
}: {
  open: boolean;
  onClose: () => void;
  feature: string;
  role: 'musician' | 'church';
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Este recurso é Premium"
      eyebrow="Harmony Premium"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Agora não</Button>
          <a href={role === 'church' ? '#/app/igreja/plano' : '#/app/musico/plano'} className="btn btn--gold">
            Conhecer o Premium <Sparkles size={15} />
          </a>
        </>
      }
    >
      <div className="upgrade-gate">
        <span className="upgrade-gate__icon"><Sparkles size={23} /></span>
        <h3>{feature}</h3>
        <p>
          {role === 'church'
            ? 'Com o plano Igreja Premium, sua equipe ganha favoritos ilimitados, convites em lote e alertas VIP de disponibilidade.'
            : 'Com o Músico Premium, seu perfil aparece no topo das buscas, com vídeos em alta resolução e estatísticas exclusivas.'}
        </p>
        <ul>
          <li><Check size={14} /> Sem fidelidade, cancele quando quiser</li>
          <li><Check size={14} /> Ativação imediata do perfil</li>
          <li><Check size={14} /> 7 dias de garantia</li>
        </ul>
      </div>
    </Modal>
  );
}

export function bookingTiming(booking: Booking) {
  return {
    start: eventStart(booking.date, booking.period),
    ratingRelease: ratingReleaseAt(booking),
  };
}
