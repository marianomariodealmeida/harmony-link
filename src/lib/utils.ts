import { addDays, format, formatDistanceToNowStrict, parseISO, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import type { AvailabilityPeriod, Booking, Plan, User } from '../types';

export const PLATFORM_FEE_RATE = 0.08;

export const PERIOD_LABELS: Record<AvailabilityPeriod, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
  fullday: 'Dia inteiro',
};

export const PERIOD_TIMES: Record<AvailabilityPeriod, string> = {
  morning: '09:00',
  afternoon: '15:00',
  evening: '19:00',
  fullday: '09:00',
};

export function isoDate(date: Date) {
  return format(date, 'yyyy-MM-dd');
}

export function todayISO() {
  return isoDate(new Date());
}

export function daysFromNow(days: number) {
  return isoDate(addDays(startOfDay(new Date()), days));
}

export function formatDateBR(value: string) {
  return format(parseISO(value), "dd 'de' MMMM", { locale: ptBR });
}

export function formatDateShort(value: string) {
  return format(parseISO(value), "dd MMM", { locale: ptBR });
}

export function formatWeekday(value: string) {
  return format(parseISO(value), 'EEEE', { locale: ptBR });
}

export function formatDateNumber(value: string) {
  return format(parseISO(value), 'dd');
}

export function formatMonth(value: string | Date) {
  return format(typeof value === 'string' ? parseISO(value) : value, 'MMMM', { locale: ptBR });
}

export function timeAgo(value: string) {
  return formatDistanceToNowStrict(new Date(value), { locale: ptBR, addSuffix: true });
}

export function formatBRL(cents: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}

export function formatBRLShort(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

export function uid(prefix = '') {
  return `${prefix}${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function isPremiumActive(user: Pick<User, 'plan' | 'premiumUntil'> | null | undefined) {
  if (!user || user.plan !== 'premium') return false;
  if (!user.premiumUntil) return true;
  return new Date(user.premiumUntil).getTime() > Date.now();
}

export function planLabel(plan: Plan) {
  return plan === 'premium' ? 'Premium' : 'Gratuito';
}

export function eventStart(date: string, period: AvailabilityPeriod) {
  return new Date(`${date}T${PERIOD_TIMES[period]}:00-03:00`);
}

export function ratingReleaseAt(booking: Pick<Booking, 'date' | 'period'>) {
  return new Date(eventStart(booking.date, booking.period).getTime() + 12 * 60 * 60 * 1000);
}

export function canCancel(booking: Pick<Booking, 'date' | 'period' | 'status'>) {
  if (booking.status !== 'approved') return false;
  const cutoff = new Date(eventStart(booking.date, booking.period).getTime() - 48 * 60 * 60 * 1000);
  return Date.now() <= cutoff.getTime();
}

export function cancellationDeadline(booking: Pick<Booking, 'date' | 'period'>) {
  return new Date(eventStart(booking.date, booking.period).getTime() - 48 * 60 * 60 * 1000);
}

export function ratingWindowOpen(booking: Pick<Booking, 'date' | 'period' | 'status'>) {
  if (booking.status !== 'completed') return false;
  return Date.now() >= ratingReleaseAt(booking).getTime();
}

export function bookingStatusMeta(status: Booking['status']) {
  switch (status) {
    case 'pending':
      return { label: 'Aguardando resposta', tone: 'warning' };
    case 'approved':
      return { label: 'Confirmado', tone: 'success' };
    case 'declined':
      return { label: 'Recusado', tone: 'danger' };
    case 'cancelled':
      return { label: 'Cancelado', tone: 'danger' };
    case 'completed':
      return { label: 'Realizado', tone: 'neutral' };
  }
}

export function generateVoucherCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `HARMONY-${suffix}`;
}

export function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function readImageFile(file: File, maxSize = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('A imagem deve ter menos de 8 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('Não foi possível processar a imagem.'));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      image.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      image.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function getStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in private browsing; the session keeps working in memory.
  }
}

export function removeStored(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // no-op
  }
}

export function googleCalendarUrl(booking: Booking, musicianName: string, churchName: string) {
  const start = eventStart(booking.date, booking.period);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const compact = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${musicianName} · ${churchName}`,
    dates: `${compact(start)}/${compact(end)}`,
    details: `Apresentação confirmada pelo Harmony Conecta.${booking.message ? `\n\nMensagem: ${booking.message}` : ''}`,
    location: booking.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadCalendarInvite(booking: Booking, musicianName: string, churchName: string) {
  const start = eventStart(booking.date, booking.period);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const compact = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Harmony Conecta//Agenda//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@harmonylink.app`,
    `DTSTAMP:${compact(new Date())}`,
    `DTSTART:${compact(start)}`,
    `DTEND:${compact(end)}`,
    `SUMMARY:${musicianName} · ${churchName}`,
    `DESCRIPTION:Apresentação confirmada pelo Harmony Conecta.`,
    `LOCATION:${booking.location.replace(/,/g, '\\,')}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `harmony-link-${booking.date}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
