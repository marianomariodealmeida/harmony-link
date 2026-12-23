import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { addMonths, max } from 'date-fns';
import type {
  AppNotification,
  Availability,
  AvailabilityPeriod,
  Booking,
  Church,
  DemoDatabase,
  Favorite,
  LgpdRequest,
  Musician,
  Role,
  SearchFilters,
  ToastMessage,
  User,
  Voucher,
  VoucherAudience,
} from '../types';
import {
  DEMO_PASSWORD,
  DEMO_ACCOUNTS,
  createSeedDatabase,
} from '../data/seed';
import { CITY_COORDS, haversineKm } from '../data/geo';
import { supabase, authRedirectUrl } from '../lib/supabase';
import {
  canCancel,
  formatBRL,
  generateVoucherCode,
  getStored,
  isPremiumActive,
  isoDate,
  ratingReleaseAt,
  removeStored,
  setStored,
  slugify,
  uid,
} from '../lib/utils';

/**
 * Demo-first application store.
 *
 * This provider makes every product flow fully explorable without credentials,
 * persisting a versioned snapshot in localStorage. The production database
 * contract (tables, RLS, RPCs, storage and Edge Functions) lives in /supabase
 * and is documented in docs/ARCHITECTURE.md. Wiring this store to Supabase's
 * PostgREST/RPC endpoints is the remaining step for a live deployment.
 */
const DB_KEY = 'harmony-link:db:v4';
const SESSION_KEY = 'harmony-link:session:v4';
const ROLE_KEY = 'harmony-link:role:v4';

interface SignupInput {
  name: string;
  email: string;
  password: string;
  roles: Array<'musician' | 'church'>;
  state: string;
  city: string;
  lgpdConsent: boolean;
  marketingOptIn: boolean;
}

interface RequestInput {
  musicianId: string;
  date: string;
  period: AvailabilityPeriod;
  message: string;
  batchId?: string;
}

interface VoucherInput {
  quantity: number;
  audience: VoucherAudience;
  campaign: string;
  notes?: string;
  expiresInDays: number;
}

interface AppContextValue {
  db: DemoDatabase;
  user: User | null;
  currentRole: Role | null;
  musician: Musician | null;
  church: Church | null;
  notifications: AppNotification[];
  unreadCount: number;
  toasts: ToastMessage[];
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  loginAs: (email: string) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  logout: () => void;
  selectRole: (role: Role) => void;
  addRoleProfile: (role: 'musician' | 'church') => void;
  updateUser: (patch: Partial<User>) => void;
  updateMusician: (patch: Partial<Musician>) => void;
  updateChurch: (patch: Partial<Church>) => void;
  addAvailability: (dates: string[], periods: AvailabilityPeriod[]) => number;
  removeAvailability: (id: string) => void;
  createRequest: (input: RequestInput) => Booking;
  respondRequest: (bookingId: string, decision: 'approved' | 'declined', message?: string) => void;
  cancelBooking: (bookingId: string, reason?: string) => void;
  payBooking: (bookingId: string) => void;
  submitReview: (input: {
    bookingId: string;
    targetId: string;
    rating: number;
    comment: string;
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  toggleFavorite: (musicianId: string) => boolean;
  isFavorite: (musicianId: string) => boolean;
  redeemVoucher: (code: string) => Voucher;
  generateVouchers: (input: VoucherInput) => Voucher[];
  activatePremium: (months?: number) => void;
  cancelPremium: () => void;
  exportData: () => void;
  requestDeletion: () => void;
  getMusicianById: (id: string) => Musician | undefined;
  getChurchById: (id: string) => Church | undefined;
  getUserForMusician: (musician: Musician) => User | undefined;
  isPremiumUser: (user: User | undefined | null) => boolean;
  searchMusicians: (filters: SearchFilters, origin?: [number, number]) => Musician[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizePlans(db: DemoDatabase): DemoDatabase {
  const now = Date.now();
  return {
    ...db,
    accounts: db.accounts.map((account) => {
      const user = account.user;
      if (user.plan === 'premium' && user.premiumUntil && new Date(user.premiumUntil).getTime() <= now) {
        return { ...account, user: { ...user, plan: 'free', premiumUntil: undefined } };
      }
      return account;
    }),
    vouchers: db.vouchers.map((voucher) =>
      voucher.status === 'active' &&
      voucher.expiresAt &&
      new Date(voucher.expiresAt).getTime() <= now
        ? { ...voucher, status: 'expired' }
        : voucher,
    ),
  };
}

function loadDatabase(): DemoDatabase {
  const stored = getStored<DemoDatabase | null>(DB_KEY, null);
  if (!stored || stored.version !== 4 || !Array.isArray(stored.accounts)) {
    return createSeedDatabase();
  }
  return normalizePlans(stored);
}

function postLoginPath(user: User): string {
  if (user.roles.includes('admin')) return '/app/admin';
  if (user.roles.length === 2) return '/escolher-perfil';
  if (user.roles.length === 0) return '/escolher-perfil';
  return user.roles[0] === 'musician' ? '/app/musico' : '/app/igreja';
}

export { postLoginPath };

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DemoDatabase>(loadDatabase);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    getStored<string | null>(SESSION_KEY, null),
  );
  const [currentRole, setCurrentRole] = useState<Role | null>(() =>
    getStored<Role | null>(ROLE_KEY, null),
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef<Record<string, number>>({});

  const user = useMemo(
    () => db.accounts.find((account) => account.user.id === currentUserId)?.user ?? null,
    [db.accounts, currentUserId],
  );

  const musician = useMemo(
    () => (user ? db.musicians.find((item) => item.userId === user.id) ?? null : null),
    [db.musicians, user],
  );
  const church = useMemo(
    () => (user ? db.churches.find((item) => item.userId === user.id) ?? null : null),
    [db.churches, user],
  );
  const notifications = useMemo(
    () =>
      db.notifications
        .filter((notification) => notification.userId === currentUserId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [db.notifications, currentUserId],
  );

  useEffect(() => {
    setStored(DB_KEY, db);
  }, [db]);

  useEffect(() => {
    if (currentUserId) setStored(SESSION_KEY, currentUserId);
    else removeStored(SESSION_KEY);
  }, [currentUserId]);

  useEffect(() => {
    if (currentRole) setStored(ROLE_KEY, currentRole);
    else removeStored(ROLE_KEY);
  }, [currentRole]);

  // Guarantees that complimentary access returns to free after its expiry,
  // even if the app stays open for a long session.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setDb((current) => {
        let changed = false;
        const accounts = current.accounts.map((account) => {
          if (
            account.user.plan === 'premium' &&
            account.user.premiumUntil &&
            new Date(account.user.premiumUntil).getTime() <= Date.now()
          ) {
            changed = true;
            return {
              ...account,
              user: { ...account.user, plan: 'free' as const, premiumUntil: undefined },
            };
          }
          return account;
        });
        return changed ? { ...current, accounts } : current;
      });
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = uid('toast-');
    setToasts((current) => [...current.slice(-2), { ...toast, id }]);
    timers.current[id] = window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
      delete timers.current[id];
    }, 4800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    window.clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  useEffect(
    () => () => {
      Object.values(timers.current).forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  const notify = useCallback(
    (
      userId: string,
      type: AppNotification['type'],
      title: string,
      body: string,
      href?: string,
    ) => {
      const notification: AppNotification = {
        id: uid('n-'),
        userId,
        type,
        title,
        body,
        href,
        createdAt: new Date().toISOString(),
      };
      setDb((current) => ({ ...current, notifications: [notification, ...current.notifications] }));
    },
    [],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      // Conta real no Supabase (Harmony Conecta) tem prioridade; contas de
      // demonstração locais continuam funcionando como fallback.
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (!error && data.user) {
          const meta = data.user.user_metadata ?? {};
          const isAdmin = data.user.app_metadata?.role === 'admin';
          const metaRoles = (Array.isArray(meta.roles) ? meta.roles : []).filter(
            (role: unknown): role is 'musician' | 'church' =>
              role === 'musician' || role === 'church',
          );
          const roles: Role[] = isAdmin
            ? ['admin', ...metaRoles]
            : metaRoles.length
              ? metaRoles
              : ['church'];
          const existing = db.accounts.find(
            (item) => item.user.email.toLowerCase() === normalizedEmail,
          );
          if (existing) {
            const updatedUser = { ...existing.user, roles };
            setDb((current) => ({
              ...current,
              accounts: current.accounts.map((item) =>
                item.user.id === existing.user.id ? { ...item, user: updatedUser } : item,
              ),
            }));
            setCurrentUserId(existing.user.id);
            setCurrentRole(roles.length === 1 ? roles[0] : null);
            return updatedUser;
          }
          const name =
            typeof meta.full_name === 'string' && meta.full_name.trim()
              ? meta.full_name.trim()
              : normalizedEmail.split('@')[0];
          const state = typeof meta.state === 'string' && meta.state ? meta.state : 'SP';
          const city = typeof meta.city === 'string' && meta.city ? meta.city : 'São Paulo';
          const newUser: User = {
            id: data.user.id,
            email: normalizedEmail,
            name,
            roles,
            state,
            city,
            plan: 'free',
            lgpdConsentAt: new Date().toISOString(),
            marketingOptIn: Boolean(meta.marketing_opt_in),
            createdAt: data.user.created_at ?? new Date().toISOString(),
          };
          const coords = CITY_COORDS[city] ?? CITY_COORDS['São Paulo'];
          setDb((current) => ({
            ...current,
            accounts: [...current.accounts, { user: newUser, password: '' }],
            musicians: roles.includes('musician')
              ? [
                  ...current.musicians,
                  {
                    id: uid('m-'), userId: newUser.id,
                    slug: `${slugify(name)}-${uid()}`, name, photoUrl: '',
                    instruments: [], styles: [], bio: '', experienceYears: 0,
                    city, state, lat: coords[0], lng: coords[1],
                    availabilityTag: 'volunteer' as const, feeMin: 0, rating: 0,
                    reviewCount: 0, views: 0, responseRate: 100, verified: false,
                    videoUrls: [], memberSince: isoDate(new Date()),
                  },
                ]
              : current.musicians,
            churches: roles.includes('church')
              ? [
                  ...current.churches,
                  {
                    id: uid('c-'), userId: newUser.id, name,
                    denomination: 'Não denominacional', unit: '', address: '',
                    neighborhood: '', state, city, lat: coords[0], lng: coords[1],
                    photoUrl: '', serviceTimes: [], description: '', rating: 0,
                    reviewCount: 0, verified: false, memberSince: isoDate(new Date()),
                  },
                ]
              : current.churches,
          }));
          setCurrentUserId(newUser.id);
          setCurrentRole(roles.length === 1 ? roles[0] : null);
          return newUser;
        }
        if (error && /email not confirmed/i.test(error.message)) {
          throw new Error('Confirme seu e-mail pelo link que enviamos e tente entrar de novo.');
        }
      }
      const account = db.accounts.find(
        (item) => item.user.email.toLowerCase() === normalizedEmail,
      );
      if (!account || account.password !== password) {
        throw new Error('E-mail ou senha incorretos. Confira os dados e tente novamente.');
      }
      setCurrentUserId(account.user.id);
      setCurrentRole(account.user.roles.length === 1 ? account.user.roles[0] : null);
      return account.user;
    },
    [db.accounts],
  );

  const loginAs = useCallback(
    async (email: string) => {
      const account = db.accounts.find(
        (item) => item.user.email.toLowerCase() === email.toLowerCase(),
      );
      if (!account) throw new Error('Conta de demonstração indisponível.');
      setCurrentUserId(account.user.id);
      setCurrentRole(account.user.roles.length === 1 ? account.user.roles[0] : null);
      return account.user;
    },
    [db.accounts],
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const normalizedEmail = input.email.trim().toLowerCase();
      if (db.accounts.some((account) => account.user.email.toLowerCase() === normalizedEmail)) {
        throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
      }
      if (!input.lgpdConsent) {
        throw new Error('É necessário aceitar a Política de Privacidade para criar a conta.');
      }
      // Cria a conta real no Supabase do Harmony Conecta (o trigger do banco
      // monta o perfil a partir destes metadados). A cópia local abaixo mantém
      // a experiência atual do app enquanto o restante é ligado ao banco.
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: input.password,
          options: {
            emailRedirectTo: authRedirectUrl(),
            data: {
              full_name: input.name.trim(),
              roles: input.roles,
              state: input.state,
              city: input.city,
              lgpd_consent: input.lgpdConsent,
              marketing_opt_in: input.marketingOptIn,
              consent_version: '2026-12-10',
            },
          },
        });
        if (error) {
          if (/already registered|already exists/i.test(error.message)) {
            throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
          }
          throw new Error(`Não foi possível criar a conta: ${error.message}`);
        }
        // Com confirmação por e-mail ativa, o Supabase devolve um usuário sem
        // identidades quando o e-mail já existe (proteção contra enumeração).
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
        }
      }
      const newUser: User = {
        id: uid('u-'),
        email: normalizedEmail,
        name: input.name.trim(),
        roles: input.roles,
        state: input.state,
        city: input.city,
        plan: 'free',
        lgpdConsentAt: new Date().toISOString(),
        marketingOptIn: input.marketingOptIn,
        createdAt: new Date().toISOString(),
        isDemo: true,
      };
      const newAccount = { user: newUser, password: input.password };
      const coords = CITY_COORDS[input.city] ?? CITY_COORDS['São Paulo'];
      const newMusician: Musician | null = input.roles.includes('musician')
        ? {
            id: uid('m-'),
            userId: newUser.id,
            slug: `${slugify(input.name)}-${uid()}`,
            name: input.name,
            photoUrl: '',
            instruments: [],
            styles: [],
            bio: '',
            experienceYears: 0,
            city: input.city,
            state: input.state,
            lat: coords[0],
            lng: coords[1],
            availabilityTag: 'volunteer',
            feeMin: 0,
            rating: 0,
            reviewCount: 0,
            views: 0,
            responseRate: 100,
            verified: false,
            videoUrls: [],
            memberSince: isoDate(new Date()),
          }
        : null;
      const newChurch: Church | null = input.roles.includes('church')
        ? {
            id: uid('c-'),
            userId: newUser.id,
            name: input.name,
            denomination: 'Não denominacional',
            unit: '',
            address: '',
            neighborhood: '',
            state: input.state,
            city: input.city,
            lat: coords[0],
            lng: coords[1],
            photoUrl: '',
            serviceTimes: [],
            description: '',
            rating: 0,
            reviewCount: 0,
            verified: false,
            memberSince: isoDate(new Date()),
          }
        : null;
      setDb((current) => ({
        ...current,
        accounts: [...current.accounts, newAccount],
        musicians: newMusician ? [...current.musicians, newMusician] : current.musicians,
        churches: newChurch ? [...current.churches, newChurch] : current.churches,
      }));
      setCurrentUserId(newUser.id);
      setCurrentRole(newUser.roles.length === 1 ? newUser.roles[0] : null);
      return newUser;
    },
    [db.accounts],
  );

  const logout = useCallback(() => {
    void supabase?.auth.signOut();
    setCurrentUserId(null);
    setCurrentRole(null);
  }, []);

  const selectRole = useCallback((role: Role) => {
    setCurrentRole(role);
  }, []);

  const addRoleProfile = useCallback(
    (role: 'musician' | 'church') => {
      if (!user) return;
      const coords = CITY_COORDS[user.city] ?? CITY_COORDS['São Paulo'];
      setDb((current) => {
        const existingProfile =
          role === 'musician'
            ? current.musicians.find((item) => item.userId === user.id)
            : current.churches.find((item) => item.userId === user.id);
        const nextMusician =
          role === 'musician' && !existingProfile
            ? {
                id: uid('m-'),
                userId: user.id,
                slug: `${slugify(user.name)}-${uid()}`,
                name: user.name,
                photoUrl: '',
                instruments: [],
                styles: [],
                bio: '',
                experienceYears: 0,
                city: user.city,
                state: user.state,
                lat: coords[0],
                lng: coords[1],
                availabilityTag: 'volunteer' as const,
                feeMin: 0,
                rating: 0,
                reviewCount: 0,
                views: 0,
                responseRate: 100,
                verified: false,
                videoUrls: [],
                memberSince: isoDate(new Date()),
              }
            : null;
        const nextChurch =
          role === 'church' && !existingProfile
            ? {
                id: uid('c-'),
                userId: user.id,
                name: user.name,
                denomination: 'Não denominacional',
                unit: '',
                address: '',
                neighborhood: '',
                state: user.state,
                city: user.city,
                lat: coords[0],
                lng: coords[1],
                photoUrl: '',
                serviceTimes: [],
                description: '',
                rating: 0,
                reviewCount: 0,
                verified: false,
                memberSince: isoDate(new Date()),
              }
            : null;
        return {
          ...current,
          accounts: current.accounts.map((account) =>
            account.user.id === user.id
              ? {
                  ...account,
                  user: {
                    ...account.user,
                    roles: Array.from(new Set([...account.user.roles, role])) as Role[],
                  },
                }
              : account,
          ),
          musicians: nextMusician ? [...current.musicians, nextMusician] : current.musicians,
          churches: nextChurch ? [...current.churches, nextChurch] : current.churches,
        };
      });
      setCurrentRole(role);
    },
    [user],
  );

  const updateUser = useCallback(
    (patch: Partial<User>) => {
      if (!currentUserId) return;
      setDb((current) => ({
        ...current,
        accounts: current.accounts.map((account) =>
          account.user.id === currentUserId
            ? { ...account, user: { ...account.user, ...patch } }
            : account,
        ),
      }));
    },
    [currentUserId],
  );

  const updateMusician = useCallback(
    (patch: Partial<Musician>) => {
      if (!musician) return;
      setDb((current) => ({
        ...current,
        musicians: current.musicians.map((item) =>
          item.id === musician.id ? { ...item, ...patch } : item,
        ),
      }));
    },
    [musician],
  );

  const updateChurch = useCallback(
    (patch: Partial<Church>) => {
      if (!church) return;
      setDb((current) => ({
        ...current,
        churches: current.churches.map((item) =>
          item.id === church.id ? { ...item, ...patch } : item,
        ),
      }));
    },
    [church],
  );

  const addAvailability = useCallback(
    (dates: string[], periods: AvailabilityPeriod[]) => {
      if (!musician) throw new Error('Apenas músicos podem abrir a agenda.');
      let added = 0;
      setDb((current) => {
        const existing = new Set(
          current.availability
            .filter((slot) => slot.musicianId === musician.id)
            .map((slot) => `${slot.date}:${slot.period}`),
        );
        const slots: Availability[] = [];
        dates.forEach((date) => {
          periods.forEach((period) => {
            if (!existing.has(`${date}:${period}`)) {
              existing.add(`${date}:${period}`);
              slots.push({
                id: uid('av-'),
                musicianId: musician.id,
                date,
                period,
                status: 'open',
              });
              added += 1;
            }
          });
        });
        return { ...current, availability: [...current.availability, ...slots] };
      });
      return added;
    },
    [musician],
  );

  const removeAvailability = useCallback(
    (id: string) => {
      if (!musician) return;
      const slot = db.availability.find((item) => item.id === id);
      if (slot?.status === 'booked') {
        throw new Error('Esta data já faz parte de um evento confirmado.');
      }
      setDb((current) => ({
        ...current,
        availability: current.availability.filter((item) => item.id !== id),
      }));
    },
    [db.availability, musician],
  );

  const createRequest = useCallback(
    (input: RequestInput) => {
      if (!church || !user) throw new Error('Entre como igreja para enviar uma solicitação.');
      const targetMusician = db.musicians.find((item) => item.id === input.musicianId);
      if (!targetMusician) throw new Error('Músico não encontrado.');
      const duplicate = db.bookings.some(
        (booking) =>
          booking.churchId === church.id &&
          booking.musicianId === targetMusician.id &&
          booking.date === input.date &&
          ['pending', 'approved'].includes(booking.status),
      );
      if (duplicate) {
        throw new Error('Já existe uma solicitação ativa para este músico nesta data.');
      }
      const feeCents =
        targetMusician.availabilityTag === 'fee' ? targetMusician.feeMin * 100 : 0;
      const request: Booking = {
        id: uid('b-'),
        batchId: input.batchId,
        churchId: church.id,
        musicianId: targetMusician.id,
        date: input.date,
        period: input.period,
        status: 'pending',
        message: input.message,
        feeCents,
        platformFeeCents: Math.round(feeCents * 0.08),
        paymentStatus: feeCents > 0 ? 'pending' : 'not_required',
        createdAt: new Date().toISOString(),
        location: `${church.name} · ${church.neighborhood || church.unit || church.city}, ${church.city}`,
      };
      setDb((current) => ({ ...current, bookings: [request, ...current.bookings] }));
      const targetUser = db.accounts.find((account) => account.user.id === targetMusician.userId);
      if (targetUser) {
        notify(
          targetUser.user.id,
          'request',
          'Nova solicitação de agenda',
          `${church.name} quer sua música em ${input.date.split('-').reverse().join('/')}.`,
          '/app/musico/solicitacoes',
        );
      }
      addToast({
        title: 'Solicitação enviada',
        description: `${targetMusician.name} receberá seu convite.`,
        tone: 'success',
      });
      return request;
    },
    [addToast, church, db.accounts, db.bookings, db.musicians, notify, user],
  );

  const respondRequest = useCallback(
    (bookingId: string, decision: 'approved' | 'declined', message?: string) => {
      if (!musician || !user) throw new Error('Apenas o músico convidado pode responder.');
      const booking = db.bookings.find((item) => item.id === bookingId);
      if (!booking || booking.musicianId !== musician.id) {
        throw new Error('Solicitação não encontrada.');
      }
      if (booking.status !== 'pending') throw new Error('Esta solicitação já foi respondida.');
      if (decision === 'approved') {
        const overlapping = db.bookings.some(
          (item) =>
            item.id !== booking.id &&
            item.musicianId === musician.id &&
            item.date === booking.date &&
            item.status === 'approved' &&
            (item.period === booking.period ||
              item.period === 'fullday' ||
              booking.period === 'fullday'),
        );
        if (overlapping) {
          throw new Error('Este horário já está reservado por outro evento confirmado.');
        }
        const available = db.availability.some(
          (slot) =>
            slot.musicianId === musician.id &&
            slot.date === booking.date &&
            slot.status === 'open' &&
            (slot.period === booking.period ||
              slot.period === 'fullday' ||
              booking.period === 'fullday'),
        );
        if (!available) {
          throw new Error('Este horário não está mais disponível na sua agenda.');
        }
      }
      setDb((current) => ({
        ...current,
        bookings: current.bookings.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: decision,
                responseMessage: message,
                respondedAt: new Date().toISOString(),
              }
            : item,
        ),
        availability:
          decision === 'approved'
            ? current.availability.map((slot) =>
                slot.musicianId === musician.id &&
                slot.date === booking.date &&
                (slot.period === booking.period ||
                  slot.period === 'fullday' ||
                  booking.period === 'fullday')
                  ? { ...slot, status: 'booked' as const }
                  : slot,
              )
            : current.availability,
      }));
      const targetChurch = db.churches.find((item) => item.id === booking.churchId);
      if (targetChurch) {
        notify(
          targetChurch.userId,
          decision === 'approved' ? 'approval' : 'request',
          decision === 'approved' ? 'Sua solicitação foi aceita' : 'Solicitação recusada',
          decision === 'approved'
            ? `${musician.name} confirmou presença. A agenda já está sincronizada.`
            : `${musician.name} enviou uma resposta sobre o convite.`,
          '/app/igreja/solicitacoes',
        );
      }
      addToast({
        title: decision === 'approved' ? 'Presença confirmada' : 'Solicitação recusada',
        description:
          decision === 'approved'
            ? 'A igreja foi notificada e o evento entrou na sua agenda.'
            : 'A igreja foi notificada com a sua mensagem.',
        tone: decision === 'approved' ? 'success' : 'info',
      });
    },
    [addToast, db.bookings, db.churches, musician, notify, user],
  );

  const cancelBooking = useCallback(
    (bookingId: string, reason?: string) => {
      if (!user) return;
      const booking = db.bookings.find((item) => item.id === bookingId);
      if (!booking) throw new Error('Evento não encontrado.');
      const asMusician = musician && booking.musicianId === musician.id;
      const asChurch = church && booking.churchId === church.id;
      if (!asMusician && !asChurch) throw new Error('Você não participa deste evento.');
      if (booking.status === 'approved' && asMusician && !canCancel(booking)) {
        throw new Error('O prazo de cancelamento de 48 horas já encerrou.');
      }
      if (!['pending', 'approved'].includes(booking.status)) {
        throw new Error('Este evento não pode mais ser cancelado.');
      }
      setDb((current) => ({
        ...current,
        bookings: current.bookings.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: 'cancelled',
                cancelledAt: new Date().toISOString(),
                cancelReason: reason,
                paymentStatus: item.paymentStatus === 'paid' ? 'refunded' : item.paymentStatus,
              }
            : item,
        ),
        availability: current.availability.map((slot) =>
          slot.musicianId === booking.musicianId &&
          slot.date === booking.date &&
          slot.status === 'booked'
            ? { ...slot, status: 'open' as const }
            : slot,
        ),
      }));
      const targetMusician = db.musicians.find((item) => item.id === booking.musicianId);
      const targetChurch = db.churches.find((item) => item.id === booking.churchId);
      if (asChurch && targetMusician) {
        notify(
          targetMusician.userId,
          'request',
          'Um evento foi cancelado',
          `${church?.name ?? 'A igreja'} cancelou o encontro. ${reason ? `Motivo: ${reason}` : ''}`,
          '/app/musico/solicitacoes',
        );
      }
      if (asMusician && targetChurch) {
        notify(
          targetChurch.userId,
          'request',
          'Evento cancelado pelo músico',
          `${musician?.name ?? 'O músico'} cancelou a apresentação. ${reason ? `Motivo: ${reason}` : ''}`,
          '/app/igreja/solicitacoes',
        );
      }
      addToast({
        title: 'Evento cancelado',
        description: 'A outra parte foi notificada imediatamente.',
        tone: 'info',
      });
    },
    [addToast, church, db.bookings, db.churches, db.musicians, db.availability, musician, notify, user],
  );

  const payBooking = useCallback(
    (bookingId: string) => {
      if (!church || !user) throw new Error('Entre como igreja para concluir o pagamento.');
      const booking = db.bookings.find((item) => item.id === bookingId);
      if (!booking || booking.churchId !== church.id) throw new Error('Evento não encontrado.');
      if (booking.status !== 'approved') throw new Error('O pagamento só é liberado após a confirmação.');
      if (booking.paymentStatus === 'paid') throw new Error('Este cachê já foi pago.');
      setDb((current) => ({
        ...current,
        bookings: current.bookings.map((item) =>
          item.id === bookingId ? { ...item, paymentStatus: 'paid' } : item,
        ),
      }));
      const targetMusician = db.musicians.find((item) => item.id === booking.musicianId);
      if (targetMusician) {
        notify(
          targetMusician.userId,
          'payment',
          'Cachê recebido com segurança',
          `${formatBRL(booking.feeCents - booking.platformFeeCents)} serão repassados após o evento.`,
          '/app/musico/solicitacoes',
        );
      }
      addToast({
        title: 'Pagamento protegido',
        description: 'O valor fica retido até a realização do evento e o repasse é automático.',
        tone: 'success',
      });
    },
    [addToast, church, db.bookings, db.musicians, notify, user],
  );

  const submitReview = useCallback(
    (input: { bookingId: string; targetId: string; rating: number; comment: string }) => {
      if (!user) throw new Error('Entre para avaliar.');
      const booking = db.bookings.find((item) => item.id === input.bookingId);
      if (!booking) throw new Error('Evento não encontrado.');
      const asMusician = musician && booking.musicianId === musician.id;
      const asChurch = church && booking.churchId === church.id;
      if (!asMusician && !asChurch) throw new Error('Você não participa deste evento.');
      if (Date.now() < ratingReleaseAt(booking).getTime()) {
        throw new Error('As avaliações abrem 12 horas após o horário do evento.');
      }
      if (input.comment.length > 200) throw new Error('O comentário deve ter até 200 caracteres.');
      const authorId = asMusician ? musician!.id : church!.id;
      const authorRole = asMusician ? 'musician' : 'church';
      const duplicate = db.reviews.some(
        (review) =>
          review.bookingId === input.bookingId &&
          review.authorId === authorId &&
          review.authorRole === authorRole,
      );
      if (duplicate) throw new Error('Você já avaliou este encontro.');
      const targetRole = asMusician ? 'church' : 'musician';
      const review = {
        id: uid('rev-'),
        bookingId: input.bookingId,
        authorId,
        authorRole,
        targetId: input.targetId,
        targetRole,
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        comment: input.comment.trim().slice(0, 200),
        createdAt: new Date().toISOString(),
        visibleAt: new Date().toISOString(),
      } as const;
      setDb((current) => {
        const updatedMusicians = current.musicians.map((item) => {
          if (targetRole !== 'musician' || item.id !== input.targetId) return item;
          const nextCount = item.reviewCount + 1;
          return {
            ...item,
            reviewCount: nextCount,
            rating: Number(((item.rating * item.reviewCount + review.rating) / nextCount).toFixed(2)),
          };
        });
        const updatedChurches = current.churches.map((item) => {
          if (targetRole !== 'church' || item.id !== input.targetId) return item;
          const nextCount = item.reviewCount + 1;
          return {
            ...item,
            reviewCount: nextCount,
            rating: Number(((item.rating * item.reviewCount + review.rating) / nextCount).toFixed(2)),
          };
        });
        return {
          ...current,
          reviews: [review, ...current.reviews],
          musicians: updatedMusicians,
          churches: updatedChurches,
        };
      });
      const targetUserId =
        targetRole === 'church'
          ? db.churches.find((item) => item.id === input.targetId)?.userId
          : db.musicians.find((item) => item.id === input.targetId)?.userId;
      if (targetUserId) {
        notify(
          targetUserId,
          'review',
          'Você recebeu uma nova avaliação',
          `${input.rating} estrelas · sua reputação foi atualizada.`,
          asMusician ? '/app/igreja/perfil' : '/app/musico/perfil',
        );
      }
      addToast({
        title: 'Avaliação enviada',
        description: 'Obrigado por fortalecer a confiança na comunidade.',
        tone: 'success',
      });
    },
    [addToast, church, db.bookings, db.churches, db.musicians, db.reviews, musician, notify, user],
  );

  const markNotificationRead = useCallback((id: string) => {
    setDb((current) => ({
      ...current,
      notifications: current.notifications.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUserId) return;
    setDb((current) => ({
      ...current,
      notifications: current.notifications.map((item) =>
        item.userId === currentUserId && !item.readAt
          ? { ...item, readAt: new Date().toISOString() }
          : item,
      ),
    }));
  }, [currentUserId]);

  const toggleFavorite = useCallback(
    (musicianId: string) => {
      if (!church) throw new Error('Entre como igreja para salvar favoritos.');
      const existing = db.favorites.find(
        (favorite) => favorite.churchId === church.id && favorite.musicianId === musicianId,
      );
      if (existing) {
        setDb((current) => ({
          ...current,
          favorites: current.favorites.filter(
            (favorite) =>
              !(
                favorite.churchId === church.id && favorite.musicianId === musicianId
              ),
          ),
        }));
        return false;
      }
      const favorite: Favorite = {
        churchId: church.id,
        musicianId,
        createdAt: new Date().toISOString(),
      };
      setDb((current) => ({ ...current, favorites: [...current.favorites, favorite] }));
      return true;
    },
    [church, db.favorites],
  );

  const isFavorite = useCallback(
    (musicianId: string) =>
      Boolean(
        church &&
          db.favorites.some(
            (favorite) =>
              favorite.churchId === church.id && favorite.musicianId === musicianId,
          ),
      ),
    [church, db.favorites],
  );

  const redeemVoucher = useCallback(
    (rawCode: string) => {
      if (!user) throw new Error('Entre para resgatar um voucher.');
      const code = rawCode.trim().toUpperCase();
      const voucher = db.vouchers.find((item) => item.code === code);
      if (!voucher) throw new Error('Voucher não encontrado. Confira o código.');
      if (voucher.status === 'redeemed') throw new Error('Este voucher já foi resgatado.');
      if (voucher.status === 'expired') throw new Error('Este voucher expirou.');
      if (voucher.expiresAt && new Date(voucher.expiresAt).getTime() <= Date.now()) {
        throw new Error('Este voucher expirou.');
      }
      const eligible =
        voucher.audience === 'both' ||
        (voucher.audience === 'musician' && user.roles.includes('musician')) ||
        (voucher.audience === 'church' && user.roles.includes('church'));
      if (!eligible) throw new Error('Este voucher não é válido para o seu tipo de perfil.');
      const base = user.premiumUntil ? max([new Date(user.premiumUntil), new Date()]) : new Date();
      const premiumUntil = addMonths(base, voucher.months).toISOString();
      setDb((current) => ({
        ...current,
        accounts: current.accounts.map((account) =>
          account.user.id === user.id
            ? {
                ...account,
                user: {
                  ...account.user,
                  plan: 'premium',
                  premiumUntil,
                },
              }
            : account,
        ),
        vouchers: current.vouchers.map((item) =>
          item.id === voucher.id
            ? {
                ...item,
                status: 'redeemed' as const,
                redeemedBy: user.id,
                redeemedAt: new Date().toISOString(),
              }
            : item,
        ),
      }));
      notify(
        user.id,
        'system',
        'Seu Premium está ativo',
        `O voucher ${voucher.code} liberou ${voucher.months} meses de acesso Premium.`,
        user.roles.includes('church') ? '/app/igreja/plano' : '/app/musico/plano',
      );
      addToast({
        title: 'Voucher resgatado',
        description: `${voucher.months} meses de Premium foram adicionados à sua conta.`,
        tone: 'success',
      });
      return voucher;
    },
    [addToast, db.vouchers, notify, user],
  );

  const generateVouchers = useCallback(
    (input: VoucherInput) => {
      if (!user?.roles.includes('admin')) throw new Error('Acesso restrito à administração.');
      const quantity = Math.min(25, Math.max(1, Math.round(input.quantity)));
      const existingCodes = new Set(db.vouchers.map((voucher) => voucher.code));
      const created: Voucher[] = [];
      for (let index = 0; index < quantity; index += 1) {
        let code = generateVoucherCode();
        while (existingCodes.has(code)) code = generateVoucherCode();
        existingCodes.add(code);
        created.push({
          id: uid('v-'),
          code,
          audience: input.audience,
          status: 'active',
          months: 3,
          createdAt: new Date().toISOString(),
          createdBy: user.id,
          campaign: input.campaign.trim() || 'Cortesia Harmony',
          notes: input.notes?.trim(),
          expiresAt: new Date(
            Date.now() + Math.max(1, input.expiresInDays) * 24 * 60 * 60 * 1000,
          ).toISOString(),
        });
      }
      setDb((current) => ({ ...current, vouchers: [...created, ...current.vouchers] }));
      addToast({
        title: `${created.length} ${created.length === 1 ? 'voucher gerado' : 'vouchers gerados'}`,
        description: 'Cada código concede 3 meses de acesso Premium.',
        tone: 'success',
      });
      return created;
    },
    [addToast, db.vouchers, user],
  );

  const activatePremium = useCallback(
    (months = 1) => {
      if (!user) throw new Error('Entre para ativar o Premium.');
      const base = user.premiumUntil ? max([new Date(user.premiumUntil), new Date()]) : new Date();
      const premiumUntil = addMonths(base, months).toISOString();
      setDb((current) => ({
        ...current,
        accounts: current.accounts.map((account) =>
          account.user.id === user.id
            ? { ...account, user: { ...account.user, plan: 'premium', premiumUntil } }
            : account,
        ),
      }));
      addToast({
        title: 'Premium ativado',
        description: 'Todos os recursos avançados já estão disponíveis na sua conta.',
        tone: 'success',
      });
    },
    [addToast, user],
  );

  const cancelPremium = useCallback(() => {
    if (!user) return;
    updateUser({ plan: 'free', premiumUntil: undefined });
    addToast({
      title: 'Assinatura alterada',
      description: 'Sua conta voltou ao plano Gratuito. Você mantém todo o seu histórico.',
      tone: 'info',
    });
  }, [addToast, updateUser, user]);

  const exportData = useCallback(() => {
    if (!user) return;
    const account = db.accounts.find((item) => item.user.id === user.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      account: account ? { ...account.user } : user,
      musicianProfile: db.musicians.find((item) => item.userId === user.id) ?? null,
      churchProfile: db.churches.find((item) => item.userId === user.id) ?? null,
      availability: db.availability.filter((slot) => {
        const profile = db.musicians.find((item) => item.userId === user.id);
        return profile && slot.musicianId === profile.id;
      }),
      bookings: db.bookings.filter((booking) => {
        const musicianProfile = db.musicians.find((item) => item.userId === user.id);
        const churchProfile = db.churches.find((item) => item.userId === user.id);
        return (
          booking.musicianId === musicianProfile?.id || booking.churchId === churchProfile?.id
        );
      }),
      reviews: db.reviews.filter((review) => {
        const musicianProfile = db.musicians.find((item) => item.userId === user.id);
        const churchProfile = db.churches.find((item) => item.userId === user.id);
        return (
          review.authorId === musicianProfile?.id ||
          review.authorId === churchProfile?.id ||
          review.targetId === musicianProfile?.id ||
          review.targetId === churchProfile?.id
        );
      }),
      notifications: notifications.filter((notification) => notification.userId === user.id),
      privacyRequests: db.lgpdRequests.filter((request) => request.userId === user.id),
      note: 'Exportação de dados pessoais conforme o art. 18 da LGPD.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `harmony-link-meus-dados-${isoDate(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addToast({
      title: 'Seus dados foram exportados',
      description: 'O arquivo JSON foi baixado neste dispositivo.',
      tone: 'success',
    });
  }, [addToast, db, notifications, user]);

  const requestDeletion = useCallback(() => {
    if (!user) return;
    if (db.lgpdRequests.some((item) => item.userId === user.id && item.type === 'delete')) {
      throw new Error('Você já possui uma solicitação de exclusão em andamento.');
    }
    const request: LgpdRequest = {
      id: uid('lgpd-'),
      userId: user.id,
      type: 'delete',
      status: 'processing',
      createdAt: new Date().toISOString(),
    };
    setDb((current) => ({ ...current, lgpdRequests: [request, ...current.lgpdRequests] }));
    addToast({
      title: 'Solicitação registrada',
      description:
        'Nossa equipe de privacidade confirmará a exclusão em até 15 dias, conforme a LGPD.',
      tone: 'success',
    });
  }, [addToast, db.lgpdRequests, user]);

  const getMusicianById = useCallback(
    (id: string) => db.musicians.find((item) => item.id === id),
    [db.musicians],
  );
  const getChurchById = useCallback(
    (id: string) => db.churches.find((item) => item.id === id),
    [db.churches],
  );
  const getUserForMusician = useCallback(
    (target: Musician) => db.accounts.find((account) => account.user.id === target.userId)?.user,
    [db.accounts],
  );
  const isPremiumUser = useCallback(
    (target: User | undefined | null) => isPremiumActive(target),
    [],
  );

  const searchMusicians = useCallback(
    (filters: SearchFilters, origin?: [number, number]) => {
      return db.musicians
        .filter((item) => item.userId !== user?.id)
        .filter((item) => {
          const matchesQuery =
            !filters.query ||
            `${item.name} ${item.instruments.join(' ')} ${item.styles.join(' ')} ${item.city}`
              .toLowerCase()
              .includes(filters.query.toLowerCase());
          const matchesInstrument =
            !filters.instrument || item.instruments.includes(filters.instrument);
          const matchesStyle = !filters.style || item.styles.includes(filters.style);
          const matchesTag = !filters.tag || item.availabilityTag === filters.tag;
          const matchesRating = !filters.minRating || item.rating >= filters.minRating;
          const matchesDate =
            !filters.date ||
            db.availability.some(
              (slot) =>
                slot.musicianId === item.id &&
                slot.date === filters.date &&
                slot.status === 'open' &&
                (!filters.period ||
                  slot.period === filters.period ||
                  slot.period === 'fullday' ||
                  filters.period === 'fullday'),
            );
          const distance = origin ? haversineKm(origin, [item.lat, item.lng]) : null;
          const matchesDistance =
            !origin || !filters.maxDistance || (distance ?? 0) <= filters.maxDistance;
          return (
            matchesQuery &&
            matchesInstrument &&
            matchesStyle &&
            matchesTag &&
            matchesRating &&
            matchesDate &&
            matchesDistance
          );
        })
        .sort((a, b) => {
          const aUser = db.accounts.find((account) => account.user.id === a.userId)?.user;
          const bUser = db.accounts.find((account) => account.user.id === b.userId)?.user;
          const premiumDelta = Number(isPremiumActive(bUser)) - Number(isPremiumActive(aUser));
          if (premiumDelta !== 0) return premiumDelta;
          return b.rating - a.rating;
        });
    },
    [db.accounts, db.availability, db.musicians, user?.id],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      db,
      user,
      currentRole,
      musician,
      church,
      notifications,
      unreadCount: notifications.filter((notification) => !notification.readAt).length,
      toasts,
      isAuthenticated: Boolean(user),
      login,
      loginAs,
      signup,
      logout,
      selectRole,
      addRoleProfile,
      updateUser,
      updateMusician,
      updateChurch,
      addAvailability,
      removeAvailability,
      createRequest,
      respondRequest,
      cancelBooking,
      payBooking,
      submitReview,
      markNotificationRead,
      markAllNotificationsRead,
      toggleFavorite,
      isFavorite,
      redeemVoucher,
      generateVouchers,
      activatePremium,
      cancelPremium,
      exportData,
      requestDeletion,
      getMusicianById,
      getChurchById,
      getUserForMusician,
      isPremiumUser,
      searchMusicians,
      addToast,
      dismissToast,
    }),
    [
      activatePremium,
      addAvailability,
      addRoleProfile,
      addToast,
      cancelBooking,
      cancelPremium,
      church,
      createRequest,
      currentRole,
      db,
      dismissToast,
      exportData,
      generateVouchers,
      getChurchById,
      getMusicianById,
      getUserForMusician,
      isFavorite,
      isPremiumUser,
      login,
      loginAs,
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      musician,
      notifications,
      payBooking,
      redeemVoucher,
      removeAvailability,
      requestDeletion,
      respondRequest,
      searchMusicians,
      selectRole,
      signup,
      submitReview,
      toasts,
      toggleFavorite,
      updateChurch,
      updateMusician,
      updateUser,
      user,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp precisa estar dentro de AppProvider.');
  return context;
}

export { DEMO_ACCOUNTS, DEMO_PASSWORD };
