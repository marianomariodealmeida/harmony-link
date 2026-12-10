import { useEffect, useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Lock,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { AvailabilityPeriod } from '../../../types';
import {
  PERIOD_LABELS,
  cn,
  formatDateBR,
  formatDateShort,
  isoDate,
  todayISO,
} from '../../../lib/utils';
import { Badge, Button, EmptyState } from '../../../components/ui';

const periods: AvailabilityPeriod[] = ['morning', 'afternoon', 'evening', 'fullday'];
const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function AvailabilityCalendar({ compact = false }: { compact?: boolean }) {
  const {
    musician,
    db,
    addAvailability,
    removeAvailability,
    addToast,
  } = useApp();
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(todayISO());
  const [chosen, setChosen] = useState<AvailabilityPeriod[]>([]);
  const [saving, setSaving] = useState(false);

  const slots = useMemo(
    () => db.availability.filter((slot) => slot.musicianId === musician?.id),
    [db.availability, musician?.id],
  );

  const approvedBookings = useMemo(
    () =>
      db.bookings.filter(
        (booking) => booking.musicianId === musician?.id && booking.status === 'approved',
      ),
    [db.bookings, musician?.id],
  );

  const existingOpenForSelected = useMemo(
    () =>
      slots
        .filter((slot) => slot.date === selected && slot.status === 'open')
        .map((slot) => slot.period),
    [selected, slots],
  );

  useEffect(() => {
    setChosen(existingOpenForSelected);
  }, [selected, existingOpenForSelected.join('|')]);

  if (!musician) return null;

  const reservedFor = (date: string): AvailabilityPeriod[] => {
    const bookedSlots = slots
      .filter((slot) => slot.date === date && slot.status === 'booked')
      .map((slot) => slot.period);
    const bookings = approvedBookings
      .filter((booking) => booking.date === date)
      .map((booking) => booking.period);
    return Array.from(new Set([...bookedSlots, ...bookings]));
  };

  const monthStart = startOfMonth(cursor);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(endOfMonth(cursor));
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  const selectedReserved = reservedFor(selected);
  const selectedPast = selected < todayISO();

  function togglePeriod(period: AvailabilityPeriod) {
    if (selectedPast || selectedReserved.includes(period)) return;
    setChosen((current) => {
      if (current.includes(period)) return current.filter((item) => item !== period);
      if (period === 'fullday') return ['fullday'];
      const withoutFullDay = current.filter((item) => item !== 'fullday');
      return [...withoutFullDay, period];
    });
  }

  function save() {
    if (!musician) return;
    setSaving(true);
    try {
      const existing = slots.filter((slot) => slot.date === selected && slot.status === 'open');
      const toRemove = existing.filter((slot) => !chosen.includes(slot.period));
      const toAdd = chosen.filter(
        (period) =>
          !existing.some((slot) => slot.period === period) && !selectedReserved.includes(period),
      );
      toRemove.forEach((slot) => removeAvailability(slot.id));
      if (toAdd.length) addAvailability([selected], toAdd);
      addToast({
        title: 'Agenda atualizada',
        description: toAdd.length
          ? `${toAdd.length} turno(s) aberto(s) em ${formatDateBR(selected)}.`
          : 'Sua disponibilidade foi atualizada.',
        tone: 'success',
      });
    } catch (caught) {
      addToast({
        title: 'Não foi possível salvar',
        description: caught instanceof Error ? caught.message : 'Tente novamente.',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  const openCount = slots.filter((slot) => slot.status === 'open' && slot.date >= todayISO()).length;
  const bookedCount = approvedBookings.length;
  const unsaved =
    chosen.slice().sort().join('|') !== existingOpenForSelected.slice().sort().join('|');

  if (compact) {
    return (
      <div className="availability-compact">
        <div className="availability-compact__head">
          <div><span>Próximos 14 dias</span><strong>{openCount} turnos abertos</strong></div>
          <Badge tone="success" dot>{bookedCount} {bookedCount === 1 ? 'confirmado' : 'confirmados'}</Badge>
        </div>
        <div className="availability-strip">
          {Array.from({ length: 14 }).map((_, index) => {
            const date = new Date();
            date.setDate(date.getDate() + index);
            const dateISO = isoDate(date);
            const daySlots = slots.filter((slot) => slot.date === dateISO && slot.status === 'open');
            return (
              <button
                type="button"
                key={dateISO}
                className={cn('availability-strip__day', daySlots.length > 0 && 'is-open', isToday(date) && 'is-today')}
                onClick={() => {
                  setSelected(dateISO);
                  setCursor(startOfMonth(date));
                }}
                title={`${formatDateBR(dateISO)} · ${daySlots.length ? daySlots.map((slot) => PERIOD_LABELS[slot.period]).join(', ') : 'Sem disponibilidade'}`}
              >
                <span>{format(date, 'EEEEEE', { locale: ptBR })}</span>
                <strong>{format(date, 'dd')}</strong>
                <i className={daySlots.length ? 'has-slots' : ''} />
              </button>
            );
          })}
        </div>
        <div className="availability-compact__legend">
          <span><i className="dot dot--open" /> Disponível</span>
          <span><i className="dot dot--booked" /> Reservado</span>
        </div>
      </div>
    );
  }

  return (
    <div className="agenda-layout">
      <section className="calendar-card">
        <div className="calendar-card__head">
          <div>
            <span className="kicker">Disponibilidade</span>
            <h2>{format(cursor, 'MMMM yyyy', { locale: ptBR })}</h2>
          </div>
          <div className="calendar-card__nav">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setCursor((current) => subMonths(current, 1))}
              aria-label="Mês anterior"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="calendar-card__today"
              onClick={() => {
                setCursor(startOfMonth(new Date()));
                setSelected(todayISO());
              }}
            >
              Hoje
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setCursor((current) => addMonths(current, 1))}
              aria-label="Próximo mês"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="calendar-grid calendar-grid--weekdays">
          {weekDays.map((day) => <span key={day}>{day}</span>)}
        </div>
        <div className="calendar-grid calendar-grid--days">
          {days.map((day) => {
            const dateISO = isoDate(day);
            const dayOpen = slots.filter((slot) => slot.date === dateISO && slot.status === 'open');
            const dayBooked = reservedFor(dateISO);
            const outside = !isSameMonth(day, cursor);
            const isSelected = dateISO === selected;
            return (
              <button
                key={dateISO}
                type="button"
                className={cn(
                  'calendar-day',
                  outside && 'is-outside',
                  isSelected && 'is-selected',
                  isToday(day) && 'is-today',
                  dateISO < todayISO() && 'is-past',
                )}
                onClick={() => setSelected(dateISO)}
              >
                <span>{format(day, 'd')}</span>
                <span className="calendar-day__marks">
                  {dayOpen.length > 0 && <i className="mark mark--open" />}
                  {dayBooked.length > 0 && <i className="mark mark--booked" />}
                </span>
                {dayOpen.length > 0 && !isSelected && (
                  <small className="calendar-day__label">Aberto</small>
                )}
              </button>
            );
          })}
        </div>
        <div className="calendar-legend">
          <span><i className="dot dot--open" /> Disponível</span>
          <span><i className="dot dot--booked" /> Reservado</span>
          <span><i className="dot dot--today" /> Hoje</span>
        </div>
      </section>

      <aside className="agenda-panel">
        <div className="agenda-panel__head">
          <div>
            <span className="kicker">Dia selecionado</span>
            <h3>{formatDateBR(selected)}</h3>
            <p>{format(parseISO(selected), 'EEEE', { locale: ptBR })}</p>
          </div>
          <span className="agenda-panel__calendar-icon"><CalendarDays size={18} /></span>
        </div>

        {selectedPast ? (
          <div className="agenda-panel__notice">
            <Info size={14} /> Não é possível alterar datas passadas.
          </div>
        ) : (
          <>
            <p className="agenda-panel__hint">
              Marque os turnos em que você pode servir. Você receberá convites apenas para esses
              períodos.
            </p>
            <div className="period-list">
              {periods.map((period) => {
                const reserved = selectedReserved.includes(period);
                const active = chosen.includes(period);
                const bookedHere = db.bookings.find(
                  (booking) =>
                    booking.musicianId === musician.id &&
                    booking.date === selected &&
                    booking.period === period &&
                    booking.status === 'approved',
                );
                return (
                  <button
                    key={period}
                    type="button"
                    className={cn('period-row', active && 'is-active', reserved && 'is-reserved')}
                    onClick={() => togglePeriod(period)}
                    disabled={reserved}
                  >
                    <span className="period-row__check">{active && <Check size={12} strokeWidth={3} />}</span>
                    <div>
                      <strong>{PERIOD_LABELS[period]}</strong>
                      <span>
                        {period === 'fullday' ? 'Disponível o dia todo' : period === 'morning' ? '09h às 12h' : period === 'afternoon' ? '14h às 18h' : '19h às 22h'}
                      </span>
                    </div>
                    {reserved ? (
                      <span className="period-row__status"><Lock size={11} /> {bookedHere ? 'Confirmado' : 'Reservado'}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="agenda-panel__actions">
              <Button variant="primary" block onClick={save} disabled={!unsaved || saving}>
                {saving ? 'Salvando...' : unsaved ? 'Salvar disponibilidade' : 'Agenda atualizada'}
              </Button>
              {existingOpenForSelected.length > 0 && (
                <button
                  type="button"
                  className="agenda-panel__clear"
                  onClick={() => {
                    setChosen([]);
                  }}
                >
                  Fechar todos os turnos deste dia
                </button>
              )}
            </div>
          </>
        )}

        <div className="agenda-panel__tip">
          <Sparkles size={14} />
          <p><strong>Dica Harmony.</strong> Perfis com disponibilidade para os próximos 30 dias recebem até 3x mais convites.</p>
        </div>
      </aside>
    </div>
  );
}

export default function MusicianAgenda() {
  const { musician, db } = useApp();
  const upcoming = useMemo(
    () =>
      db.availability
        .filter(
          (slot) =>
            slot.musicianId === musician?.id &&
            slot.date >= todayISO() &&
            slot.status === 'open',
        )
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 8),
    [db.availability, musician?.id],
  );
  const events = useMemo(
    () =>
      db.bookings
        .filter(
          (booking) =>
            booking.musicianId === musician?.id &&
            booking.status === 'approved' &&
            booking.date >= todayISO(),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [db.bookings, musician?.id],
  );
  const openCount = db.availability.filter(
    (slot) => slot.musicianId === musician?.id && slot.status === 'open' && slot.date >= todayISO(),
  ).length;

  if (!musician) return null;

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">Sua agenda</p>
          <h2>Abra espaço para o que importa.</h2>
          <p className="page-head__lead">
            Mostre quando você está disponível. As igrejas só conseguem convidar você para os
            turnos que estiverem abertos.
          </p>
        </div>
        <div className="page-head__meta">
          <Badge tone="success" dot>{openCount} turnos abertos</Badge>
          <Badge tone="neutral">{events.length} eventos confirmados</Badge>
        </div>
      </div>

      <AvailabilityCalendar />

      <div className="agenda-lists">
        <section className="panel panel--flat">
          <div className="panel__head">
            <div><h3>Disponibilidade aberta</h3><p>Seus próximos turnos livres.</p></div>
            <Badge tone="soft">{upcoming.length}</Badge>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarDays size={20} />}
              title="Nenhum turno aberto"
              description="Selecione uma data no calendário para abrir sua agenda."
            />
          ) : (
            <div className="slot-list">
              {upcoming.map((slot) => (
                <div key={slot.id} className="slot-item">
                  <span className="slot-item__date">
                    <strong>{format(parseISO(slot.date), 'dd')}</strong>
                    <span>{format(parseISO(slot.date), 'MMM', { locale: ptBR })}</span>
                  </span>
                  <div>
                    <strong>{format(parseISO(slot.date), "EEEE, dd 'de' MMMM", { locale: ptBR })}</strong>
                    <span><Clock size={11} /> {PERIOD_LABELS[slot.period]}</span>
                  </div>
                  <Badge tone="success">Aberto</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel panel--flat">
          <div className="panel__head">
            <div><h3>Eventos confirmados</h3><p>Compromissos que já estão na sua agenda.</p></div>
            <Badge tone="gold">{events.length}</Badge>
          </div>
          {events.length === 0 ? (
            <EmptyState
              compact
              icon={<CalendarDays size={20} />}
              title="Nenhum evento ainda"
              description="Quando você aprovar um convite, ele aparecerá aqui."
            />
          ) : (
            <div className="slot-list">
              {events.map((event) => {
                const church = db.churches.find((item) => item.id === event.churchId);
                return (
                  <div key={event.id} className="event-line">
                    <span className="event-line__dot" />
                    <div>
                      <strong>{church?.name}</strong>
                      <span>{formatDateShort(event.date)} · {PERIOD_LABELS[event.period]}</span>
                    </div>
                    <Badge tone="success">Confirmado</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
