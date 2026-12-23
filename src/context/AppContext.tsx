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
import type { User as AuthUser } from '@supabase/supabase-js';
import type {
  Ad,
  AppDatabase,
  AppNotification,
  Availability,
  AvailabilityPeriod,
  Booking,
  Church,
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
import { CITY_COORDS, haversineKm } from '../data/geo';
import { supabase, authRedirectUrl } from '../lib/supabase';
import {
  canCancel,
  getStored,
  isPremiumActive,
  ratingReleaseAt,
  removeStored,
  setStored,
  uid,
} from '../lib/utils';

/**
 * Harmony Conecta store, backed by Supabase (Postgres + RLS + RPCs).
 * There is no local/demo dataset: an empty database renders honest empty
 * states. Mutations update the UI optimistically and write through to
 * Supabase; on failure the data is reloaded and the user is told.
 */
const ROLE_KEY = 'harmony-conecta:role:v1';
// Keys from the removed local demo dataset; cleared on boot.
const LEGACY_KEYS = [
  'harmony-link:db:v4',
  'harmony-link:session:v4',
  'harmony-link:role:v4',
];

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
  db: AppDatabase;
  user: User | null;
  currentRole: Role | null;
  musician: Musician | null;
  church: Church | null;
  notifications: AppNotification[];
  unreadCount: number;
  toasts: ToastMessage[];
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (input: SignupInput) => Promise<User>;
  requestPasswordReset: (email: string) => Promise<void>;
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
  redeemVoucher: (code: string) => Promise<Voucher>;
  generateVouchers: (input: VoucherInput) => Promise<Voucher[]>;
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

const EMPTY_DB: AppDatabase = {
  accounts: [],
  musicians: [],
  churches: [],
  availability: [],
  bookings: [],
  reviews: [],
  notifications: [],
  vouchers: [],
  favorites: [],
  lgpdRequests: [],
  ads: [],
};

type Row = Record<string, any>;

function coordsFor(city?: string | null, lat?: number | null, lng?: number | null): [number, number] {
  if (typeof lat === 'number' && typeof lng === 'number') return [lat, lng];
  return (city && CITY_COORDS[city]) || [0, 0];
}

function mapProfile(row: Row, isAdmin: boolean): User {
  const roles: Role[] = [
    ...(isAdmin ? (['admin'] as Role[]) : []),
    ...((row.roles ?? []) as Array<'musician' | 'church'>),
  ];
  return {
    id: row.id,
    email: row.email ?? '',
    name: row.full_name ?? '',
    avatarUrl: row.avatar_url ?? undefined,
    roles,
    state: row.state ?? '',
    city: row.city ?? '',
    plan: row.plan ?? 'free',
    premiumUntil: row.premium_until ?? undefined,
    lgpdConsentAt: row.lgpd_consent_at ?? null,
    marketingOptIn: Boolean(row.marketing_opt_in),
    createdAt: row.created_at,
  };
}

function mapMusician(row: Row): Musician {
  const [lat, lng] = coordsFor(row.city, row.lat, row.lng);
  return {
    id: row.id,
    userId: row.user_id,
    slug: row.slug,
    name: row.display_name,
    photoUrl: row.photo_url ?? '',
    instruments: row.instruments ?? [],
    styles: row.styles ?? [],
    bio: row.bio ?? '',
    experienceYears: row.experience_years ?? 0,
    state: row.state ?? '',
    city: row.city ?? '',
    lat,
    lng,
    availabilityTag: row.availability_tag ?? 'volunteer',
    feeMin: Math.round((row.fee_min_cents ?? 0) / 100),
    feeMax: row.fee_max_cents != null ? Math.round(row.fee_max_cents / 100) : undefined,
    rating: Number(row.rating ?? 0),
    reviewCount: row.review_count ?? 0,
    views: row.views ?? 0,
    responseRate: row.response_rate ?? 100,
    verified: Boolean(row.verified),
    youtubeUrl: row.youtube_url ?? undefined,
    instagramUrl: row.instagram_url ?? undefined,
    spotifyUrl: row.spotify_url ?? undefined,
    videoUrls: row.video_urls ?? [],
    memberSince: String(row.created_at ?? '').slice(0, 10),
  };
}

function mapChurch(row: Row, address: string): Church {
  const [lat, lng] = coordsFor(row.city, row.lat, row.lng);
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    denomination: row.denomination ?? '',
    unit: row.unit ?? '',
    address,
    neighborhood: row.neighborhood ?? '',
    state: row.state ?? '',
    city: row.city ?? '',
    lat,
    lng,
    photoUrl: row.photo_url ?? '',
    serviceTimes: Array.isArray(row.service_times) ? row.service_times : [],
    description: row.description ?? '',
    rating: Number(row.rating ?? 0),
    reviewCount: row.review_count ?? 0,
    verified: Boolean(row.verified),
    memberSince: String(row.created_at ?? '').slice(0, 10),
  };
}

function mapBooking(row: Row): Booking {
  return {
    id: row.id,
    batchId: row.batch_id ?? undefined,
    churchId: row.church_id,
    musicianId: row.musician_id,
    date: row.date,
    period: row.period,
    status: row.status,
    message: row.message,
    responseMessage: row.response_message ?? undefined,
    feeCents: row.fee_cents ?? 0,
    platformFeeCents: row.platform_fee_cents ?? 0,
    paymentStatus: row.payment_status ?? 'not_required',
    createdAt: row.created_at,
    respondedAt: row.responded_at ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
    cancelReason: row.cancel_reason ?? undefined,
    location: row.location_label ?? '',
  };
}

function mapVoucher(row: Row): Voucher {
  return {
    id: row.id,
    code: row.code,
    audience: row.audience,
    status: row.status,
    months: row.months,
    createdAt: row.created_at,
    createdBy: row.created_by ?? '',
    campaign: row.campaign || undefined,
    notes: row.notes ?? undefined,
    redeemedBy: row.redeemed_by ?? undefined,
    redeemedAt: row.redeemed_at ?? undefined,
    expiresAt: row.expires_at ?? undefined,
  };
}

function mapAd(row: Row): Ad {
  return {
    id: row.id,
    sponsor: row.sponsor,
    title: row.title,
    description: row.description,
    cta: row.cta,
    href: row.href,
    imageUrl: row.image_url ?? undefined,
    placement: row.placement,
    tone: ['navy', 'cream', 'gold'].includes(row.tone) ? row.tone : 'cream',
  };
}

function postLoginPath(user: User): string {
  if (user.roles.includes('admin')) return '/app/admin';
  if (user.roles.length !== 1) return '/escolher-perfil';
  return user.roles[0] === 'musician' ? '/app/musico' : '/app/igreja';
}

export { postLoginPath };

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(EMPTY_DB);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<Role | null>(() =>
    getStored<Role | null>(ROLE_KEY, null),
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef<Record<string, number>>({});
  const authUserRef = useRef<AuthUser | null>(null);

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

  useEffect(() => {
    if (currentRole) setStored(ROLE_KEY, currentRole);
    else removeStored(ROLE_KEY);
  }, [currentRole]);

  const loadAll = useCallback(async (authUser: AuthUser | null): Promise<User | null> => {
    if (!supabase) return null;
    const isAdmin = authUser?.app_metadata?.role === 'admin';
    const queries: Array<PromiseLike<{ data: any; error: any }>> = [
      supabase.from('advertisements').select('*').eq('active', true),
    ];
    if (authUser) {
      queries.push(
        supabase.from('profiles').select('*'),
        supabase.from('musicians').select('*').eq('is_active', true),
        supabase.from('churches').select('*').eq('is_active', true),
        supabase.from('church_locations').select('*'),
        supabase.from('availability_slots').select('*'),
        supabase.from('booking_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('favorites').select('*'),
        supabase.from('lgpd_requests').select('*').order('requested_at', { ascending: false }),
      );
      if (isAdmin) queries.push(supabase.from('vouchers').select('*').order('created_at', { ascending: false }));
    }
    const results = await Promise.all(queries);
    const rows = (index: number): Row[] =>
      Array.isArray(results[index]?.data) ? results[index].data : [];
    const ads = rows(0).map(mapAd);
    if (!authUser) {
      setDb({ ...EMPTY_DB, ads });
      setCurrentUserId(null);
      return null;
    }
    const profiles = rows(1);
    const locations = new Map(rows(4).map((row) => [row.church_id, row.address ?? '']));
    const accounts = profiles.map((row) => ({
      user: mapProfile(row, isAdmin && row.id === authUser.id),
    }));
    const next: AppDatabase = {
      accounts,
      musicians: rows(2).map(mapMusician),
      churches: rows(3).map((row) => mapChurch(row, locations.get(row.id) ?? '')),
      availability: rows(5).map((row) => ({
        id: row.id,
        musicianId: row.musician_id,
        date: row.date,
        period: row.period,
        status: row.status,
      })),
      bookings: rows(6).map(mapBooking),
      reviews: rows(7).map((row) => ({
        id: row.id,
        bookingId: row.booking_id,
        authorId: row.author_id,
        authorRole: row.author_role,
        targetId: row.target_id,
        targetRole: row.target_role,
        rating: row.rating,
        comment: row.comment ?? '',
        createdAt: row.created_at,
        visibleAt: row.visible_at,
      })),
      notifications: rows(8).map((row) => ({
        id: row.id,
        userId: row.user_id,
        type: row.type,
        title: row.title,
        body: row.body,
        href: row.href ?? undefined,
        createdAt: row.created_at,
        readAt: row.read_at ?? undefined,
      })),
      favorites: rows(9).map((row) => ({
        churchId: row.church_id,
        musicianId: row.musician_id,
        createdAt: row.created_at,
      })),
      lgpdRequests: rows(10).map((row) => ({
        id: row.id,
        userId: row.user_id,
        type: row.type,
        status: row.status === 'rejected' ? 'completed' : row.status,
        createdAt: row.requested_at,
      })),
      vouchers: isAdmin ? rows(11).map(mapVoucher) : [],
      ads,
    };
    setDb(next);
    setCurrentUserId(authUser.id);
    const me = accounts.find((account) => account.user.id === authUser.id)?.user ?? null;
    if (me) {
      setCurrentRole((current) =>
        current && me.roles.includes(current)
          ? current
          : me.roles.length === 1
            ? me.roles[0]
            : null,
      );
    }
    return me;
  }, []);

  // Session restore + auth changes. Also wipes the removed demo dataset.
  useEffect(() => {
    LEGACY_KEYS.forEach(removeStored);
    if (!supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return;
      authUserRef.current = data.session?.user ?? null;
      await loadAll(authUserRef.current);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      authUserRef.current = session?.user ?? null;
      void loadAll(authUserRef.current);
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [loadAll]);

  /** Fire-and-forget write; on failure reload truth from the database. */
  const write = useCallback(
    (operation: PromiseLike<{ error: any }>, failureMessage: string) => {
      void Promise.resolve(operation).then(async ({ error }) => {
        if (error) {
          addToast({ title: failureMessage, description: error.message, tone: 'error' });
          await loadAll(authUserRef.current);
        }
      });
    },
    [addToast, loadAll],
  );

  const requireSupabase = () => {
    if (!supabase) throw new Error('Serviço indisponível no momento. Tente novamente em instantes.');
    return supabase;
  };

  const login = useCallback(
    async (email: string, password: string) => {
      const client = requireSupabase();
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error || !data.user) {
        if (error && /email not confirmed/i.test(error.message)) {
          throw new Error('Confirme seu e-mail pelo link que enviamos e tente entrar de novo.');
        }
        throw new Error('E-mail ou senha incorretos. Confira os dados e tente novamente.');
      }
      authUserRef.current = data.user;
      const me = await loadAll(data.user);
      if (!me) throw new Error('Não foi possível carregar seu perfil. Tente novamente.');
      return me;
    },
    [loadAll],
  );

  const signup = useCallback(async (input: SignupInput) => {
    const client = requireSupabase();
    if (!input.lgpdConsent) {
      throw new Error('É necessário aceitar a Política de Privacidade para criar a conta.');
    }
    const normalizedEmail = input.email.trim().toLowerCase();
    const { data, error } = await client.auth.signUp({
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
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('Já existe uma conta com este e-mail. Tente entrar.');
    }
    const created: User = {
      id: data.user?.id ?? '',
      email: normalizedEmail,
      name: input.name.trim(),
      roles: input.roles,
      state: input.state,
      city: input.city,
      plan: 'free',
      lgpdConsentAt: new Date().toISOString(),
      marketingOptIn: input.marketingOptIn,
      createdAt: new Date().toISOString(),
      emailConfirmationPending: !data.session,
    };
    if (data.session && data.user) {
      authUserRef.current = data.user;
      const me = await loadAll(data.user);
      return me ?? created;
    }
    return created;
  }, [loadAll]);

  const requestPasswordReset = useCallback(async (email: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: authRedirectUrl(),
    });
    if (error) throw new Error('Não foi possível enviar o e-mail de recuperação. Tente novamente.');
  }, []);

  const logout = useCallback(() => {
    void supabase?.auth.signOut();
    authUserRef.current = null;
    setCurrentUserId(null);
    setCurrentRole(null);
    setDb((current) => ({ ...EMPTY_DB, ads: current.ads }));
  }, []);

  const selectRole = useCallback((role: Role) => setCurrentRole(role), []);

  const addRoleProfile = useCallback(
    (role: 'musician' | 'church') => {
      if (!user || !supabase) return;
      setCurrentRole(role);
      void supabase.rpc('add_role_profile', { p_role: role }).then(async ({ error }) => {
        if (error) {
          addToast({ title: 'Não foi possível criar o perfil', description: error.message, tone: 'error' });
        }
        await loadAll(authUserRef.current);
        setCurrentRole(role);
      });
    },
    [addToast, loadAll, user],
  );

  const updateUser = useCallback(
    (patch: Partial<User>) => {
      if (!currentUserId || !supabase) return;
      setDb((current) => ({
        ...current,
        accounts: current.accounts.map((account) =>
          account.user.id === currentUserId
            ? { ...account, user: { ...account.user, ...patch } }
            : account,
        ),
      }));
      const row: Row = {};
      if (patch.name !== undefined) row.full_name = patch.name;
      if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl || null;
      if (patch.state !== undefined) row.state = patch.state || null;
      if (patch.city !== undefined) row.city = patch.city || null;
      if (patch.marketingOptIn !== undefined) row.marketing_opt_in = patch.marketingOptIn;
      if (Object.keys(row).length) {
        write(supabase.from('profiles').update(row).eq('id', currentUserId), 'Não foi possível salvar seu perfil');
      }
    },
    [currentUserId, write],
  );

  const updateMusician = useCallback(
    (patch: Partial<Musician>) => {
      if (!musician || !supabase) return;
      setDb((current) => ({
        ...current,
        musicians: current.musicians.map((item) =>
          item.id === musician.id ? { ...item, ...patch } : item,
        ),
      }));
      const row: Row = {};
      if (patch.name !== undefined) row.display_name = patch.name;
      if (patch.photoUrl !== undefined) row.photo_url = patch.photoUrl || null;
      if (patch.instruments !== undefined) row.instruments = patch.instruments;
      if (patch.styles !== undefined) row.styles = patch.styles;
      if (patch.bio !== undefined) row.bio = patch.bio;
      if (patch.experienceYears !== undefined) row.experience_years = patch.experienceYears;
      if (patch.state !== undefined) row.state = patch.state || null;
      if (patch.city !== undefined) row.city = patch.city || null;
      if (patch.availabilityTag !== undefined) row.availability_tag = patch.availabilityTag;
      if (patch.feeMin !== undefined) row.fee_min_cents = Math.round(patch.feeMin * 100);
      if (patch.feeMax !== undefined) row.fee_max_cents = patch.feeMax ? Math.round(patch.feeMax * 100) : null;
      if (patch.youtubeUrl !== undefined) row.youtube_url = patch.youtubeUrl || null;
      if (patch.instagramUrl !== undefined) row.instagram_url = patch.instagramUrl || null;
      if (patch.spotifyUrl !== undefined) row.spotify_url = patch.spotifyUrl || null;
      if (patch.videoUrls !== undefined) row.video_urls = patch.videoUrls;
      if (Object.keys(row).length) {
        write(supabase.from('musicians').update(row).eq('id', musician.id), 'Não foi possível salvar o perfil de músico');
      }
    },
    [musician, write],
  );

  const updateChurch = useCallback(
    (patch: Partial<Church>) => {
      if (!church || !supabase) return;
      setDb((current) => ({
        ...current,
        churches: current.churches.map((item) =>
          item.id === church.id ? { ...item, ...patch } : item,
        ),
      }));
      const row: Row = {};
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.denomination !== undefined) row.denomination = patch.denomination;
      if (patch.unit !== undefined) row.unit = patch.unit;
      if (patch.neighborhood !== undefined) row.neighborhood = patch.neighborhood;
      if (patch.state !== undefined) row.state = patch.state || null;
      if (patch.city !== undefined) row.city = patch.city || null;
      if (patch.photoUrl !== undefined) row.photo_url = patch.photoUrl || null;
      if (patch.serviceTimes !== undefined) row.service_times = patch.serviceTimes;
      if (patch.description !== undefined) row.description = patch.description;
      if (Object.keys(row).length) {
        write(supabase.from('churches').update(row).eq('id', church.id), 'Não foi possível salvar o perfil da igreja');
      }
      if (patch.address !== undefined) {
        write(
          supabase.from('church_locations').upsert({ church_id: church.id, address: patch.address }),
          'Não foi possível salvar o endereço',
        );
      }
    },
    [church, write],
  );

  const addAvailability = useCallback(
    (dates: string[], periods: AvailabilityPeriod[]) => {
      if (!musician || !supabase) throw new Error('Apenas músicos podem abrir a agenda.');
      const existing = new Set(
        db.availability
          .filter((slot) => slot.musicianId === musician.id)
          .map((slot) => `${slot.date}:${slot.period}`),
      );
      const slots: Availability[] = [];
      dates.forEach((date) => {
        periods.forEach((period) => {
          if (!existing.has(`${date}:${period}`)) {
            existing.add(`${date}:${period}`);
            slots.push({ id: uid('av-'), musicianId: musician.id, date, period, status: 'open' });
          }
        });
      });
      if (slots.length) {
        setDb((current) => ({ ...current, availability: [...current.availability, ...slots] }));
        write(
          supabase
            .from('availability_slots')
            .upsert(
              slots.map((slot) => ({ musician_id: slot.musicianId, date: slot.date, period: slot.period })),
              { onConflict: 'musician_id,date,period', ignoreDuplicates: true },
            )
            .then(async (result) => {
              if (!result.error) await loadAll(authUserRef.current);
              return result;
            }),
          'Não foi possível salvar a disponibilidade',
        );
      }
      return slots.length;
    },
    [db.availability, loadAll, musician, write],
  );

  const removeAvailability = useCallback(
    (id: string) => {
      if (!musician || !supabase) return;
      const slot = db.availability.find((item) => item.id === id);
      if (slot?.status === 'booked') throw new Error('Esta data já faz parte de um evento confirmado.');
      setDb((current) => ({
        ...current,
        availability: current.availability.filter((item) => item.id !== id),
      }));
      write(supabase.from('availability_slots').delete().eq('id', id), 'Não foi possível remover a disponibilidade');
    },
    [db.availability, musician, write],
  );

  const createRequest = useCallback(
    (input: RequestInput) => {
      if (!church || !user || !supabase) throw new Error('Entre como igreja para enviar uma solicitação.');
      const targetMusician = db.musicians.find((item) => item.id === input.musicianId);
      if (!targetMusician) throw new Error('Músico não encontrado.');
      const duplicate = db.bookings.some(
        (booking) =>
          booking.churchId === church.id &&
          booking.musicianId === targetMusician.id &&
          booking.date === input.date &&
          ['pending', 'approved'].includes(booking.status),
      );
      if (duplicate) throw new Error('Já existe uma solicitação ativa para este músico nesta data.');
      const feeCents = targetMusician.availabilityTag === 'fee' ? targetMusician.feeMin * 100 : 0;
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
      write(
        supabase
          .from('booking_requests')
          .insert({
            batch_id: input.batchId ?? null,
            church_id: church.id,
            musician_id: targetMusician.id,
            date: input.date,
            period: input.period,
            event_starts_at: new Date(`${input.date}T12:00:00-03:00`).toISOString(),
            message: input.message,
          })
          .then(async (result) => {
            if (!result.error) await loadAll(authUserRef.current);
            return result;
          }),
        'Não foi possível enviar a solicitação',
      );
      addToast({
        title: 'Solicitação enviada',
        description: `${targetMusician.name} receberá seu convite.`,
        tone: 'success',
      });
      return request;
    },
    [addToast, church, db.bookings, db.musicians, loadAll, user, write],
  );

  const respondRequest = useCallback(
    (bookingId: string, decision: 'approved' | 'declined', message?: string) => {
      if (!musician || !user || !supabase) throw new Error('Apenas o músico convidado pode responder.');
      const booking = db.bookings.find((item) => item.id === bookingId);
      if (!booking || booking.musicianId !== musician.id) throw new Error('Solicitação não encontrada.');
      if (booking.status !== 'pending') throw new Error('Esta solicitação já foi respondida.');
      setDb((current) => ({
        ...current,
        bookings: current.bookings.map((item) =>
          item.id === bookingId
            ? { ...item, status: decision, responseMessage: message, respondedAt: new Date().toISOString() }
            : item,
        ),
      }));
      write(
        supabase
          .from('booking_requests')
          .update({ status: decision, response_message: message ?? null })
          .eq('id', bookingId)
          .then(async (result) => {
            if (!result.error) await loadAll(authUserRef.current);
            return result;
          }),
        'Não foi possível responder à solicitação',
      );
      addToast({
        title: decision === 'approved' ? 'Presença confirmada' : 'Solicitação recusada',
        description:
          decision === 'approved'
            ? 'A igreja foi notificada e o evento entrou na sua agenda.'
            : 'A igreja foi notificada com a sua mensagem.',
        tone: decision === 'approved' ? 'success' : 'info',
      });
    },
    [addToast, db.bookings, loadAll, musician, user, write],
  );

  const cancelBooking = useCallback(
    (bookingId: string, reason?: string) => {
      if (!user || !supabase) return;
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
            ? { ...item, status: 'cancelled', cancelledAt: new Date().toISOString(), cancelReason: reason }
            : item,
        ),
      }));
      write(
        supabase
          .from('booking_requests')
          .update({ status: 'cancelled', cancel_reason: reason ?? null })
          .eq('id', bookingId)
          .then(async (result) => {
            if (!result.error) await loadAll(authUserRef.current);
            return result;
          }),
        'Não foi possível cancelar o evento',
      );
      addToast({ title: 'Evento cancelado', description: 'A outra parte foi notificada.', tone: 'info' });
    },
    [addToast, church, db.bookings, loadAll, musician, user, write],
  );

  const payBooking = useCallback((_bookingId: string) => {
    throw new Error(
      'O pagamento online ainda não está disponível. Combine o cachê diretamente com o músico por enquanto.',
    );
  }, []);

  const submitReview = useCallback(
    (input: { bookingId: string; targetId: string; rating: number; comment: string }) => {
      if (!user || !supabase) throw new Error('Entre para avaliar.');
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
      if (
        db.reviews.some(
          (review) => review.bookingId === input.bookingId && review.authorId === authorId,
        )
      ) {
        throw new Error('Você já avaliou este encontro.');
      }
      const targetRole = asMusician ? 'church' : 'musician';
      write(
        supabase
          .from('reviews')
          .insert({
            booking_id: input.bookingId,
            author_id: authorId,
            author_role: authorRole,
            target_id: input.targetId,
            target_role: targetRole,
            rating: Math.min(5, Math.max(1, Math.round(input.rating))),
            comment: input.comment.trim().slice(0, 200),
          })
          .then(async (result) => {
            if (!result.error) await loadAll(authUserRef.current);
            return result;
          }),
        'Não foi possível enviar a avaliação',
      );
      addToast({
        title: 'Avaliação enviada',
        description: 'Obrigado por fortalecer a confiança na comunidade.',
        tone: 'success',
      });
    },
    [addToast, church, db.bookings, db.reviews, loadAll, musician, user, write],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setDb((current) => ({
        ...current,
        notifications: current.notifications.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      }));
      if (supabase) {
        write(
          supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id),
          'Não foi possível marcar a notificação como lida',
        );
      }
    },
    [write],
  );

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
    if (supabase) {
      write(
        supabase
          .from('notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('user_id', currentUserId)
          .is('read_at', null),
        'Não foi possível marcar as notificações como lidas',
      );
    }
  }, [currentUserId, write]);

  const toggleFavorite = useCallback(
    (musicianId: string) => {
      if (!church || !supabase) throw new Error('Entre como igreja para salvar favoritos.');
      const existing = db.favorites.find(
        (favorite) => favorite.churchId === church.id && favorite.musicianId === musicianId,
      );
      if (existing) {
        setDb((current) => ({
          ...current,
          favorites: current.favorites.filter(
            (favorite) => !(favorite.churchId === church.id && favorite.musicianId === musicianId),
          ),
        }));
        write(
          supabase.from('favorites').delete().eq('church_id', church.id).eq('musician_id', musicianId),
          'Não foi possível remover o favorito',
        );
        return false;
      }
      const favorite: Favorite = { churchId: church.id, musicianId, createdAt: new Date().toISOString() };
      setDb((current) => ({ ...current, favorites: [...current.favorites, favorite] }));
      write(
        supabase.from('favorites').insert({ church_id: church.id, musician_id: musicianId }),
        'Não foi possível salvar o favorito',
      );
      return true;
    },
    [church, db.favorites, write],
  );

  const isFavorite = useCallback(
    (musicianId: string) =>
      Boolean(
        church &&
          db.favorites.some(
            (favorite) => favorite.churchId === church.id && favorite.musicianId === musicianId,
          ),
      ),
    [church, db.favorites],
  );

  const redeemVoucher = useCallback(
    async (rawCode: string) => {
      if (!user || !supabase) throw new Error('Entre para resgatar um voucher.');
      const { data, error } = await supabase.rpc('redeem_voucher', {
        p_code: rawCode.trim().toUpperCase(),
      });
      if (error) throw new Error(error.message);
      await loadAll(authUserRef.current);
      const voucherRow = (data as Row)?.voucher as Row | undefined;
      addToast({
        title: 'Voucher resgatado',
        description: 'Os meses de Premium foram adicionados à sua conta.',
        tone: 'success',
      });
      return voucherRow
        ? mapVoucher(voucherRow)
        : {
            id: '',
            code: rawCode.trim().toUpperCase(),
            audience: 'both' as const,
            status: 'redeemed' as const,
            months: 3,
            createdAt: new Date().toISOString(),
            createdBy: '',
          };
    },
    [addToast, loadAll, user],
  );

  const generateVouchers = useCallback(
    async (input: VoucherInput) => {
      if (!user?.roles.includes('admin') || !supabase) {
        throw new Error('Acesso restrito à administração.');
      }
      const { data, error } = await supabase.rpc('admin_generate_vouchers', {
        p_quantity: Math.min(25, Math.max(1, Math.round(input.quantity))),
        p_audience: input.audience,
        p_campaign: input.campaign.trim(),
        p_notes: input.notes?.trim() || null,
        p_expires_in_days: Math.max(1, input.expiresInDays),
      });
      if (error) throw new Error(error.message);
      const created = (Array.isArray(data) ? data : []).map(mapVoucher);
      await loadAll(authUserRef.current);
      addToast({
        title: `${created.length} ${created.length === 1 ? 'voucher gerado' : 'vouchers gerados'}`,
        description: 'Cada código concede 3 meses de acesso Premium.',
        tone: 'success',
      });
      return created;
    },
    [addToast, loadAll, user],
  );

  const activatePremium = useCallback((_months = 1) => {
    throw new Error(
      'A assinatura paga ainda não está disponível. Se você tem um voucher, resgate o código nesta página.',
    );
  }, []);

  const cancelPremium = useCallback(() => {
    addToast({
      title: 'Premium por voucher',
      description: 'O acesso concedido por voucher vale até a data de validade e não renova automaticamente.',
      tone: 'info',
    });
  }, [addToast]);

  const exportData = useCallback(() => {
    if (!user || !supabase) return;
    void supabase.rpc('export_my_data').then(({ data, error }) => {
      if (error) {
        addToast({ title: 'Não foi possível exportar', description: error.message, tone: 'error' });
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `harmony-conecta-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      addToast({
        title: 'Seus dados foram exportados',
        description: 'O arquivo JSON foi baixado neste dispositivo.',
        tone: 'success',
      });
    });
  }, [addToast, user]);

  const requestDeletion = useCallback(() => {
    if (!user || !supabase) return;
    if (db.lgpdRequests.some((item) => item.userId === user.id && item.type === 'delete' && item.status === 'processing')) {
      throw new Error('Você já possui uma solicitação de exclusão em andamento.');
    }
    void supabase.rpc('request_account_deletion').then(async ({ error }) => {
      if (error) {
        addToast({ title: 'Não foi possível registrar', description: error.message, tone: 'error' });
        return;
      }
      await loadAll(authUserRef.current);
      addToast({
        title: 'Solicitação registrada',
        description: 'Nossa equipe de privacidade confirmará a exclusão em até 15 dias, conforme a LGPD.',
        tone: 'success',
      });
    });
  }, [addToast, db.lgpdRequests, loadAll, user]);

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
    (filters: SearchFilters, origin?: [number, number]) =>
      db.musicians
        .filter((item) => item.userId !== user?.id)
        .filter((item) => {
          const matchesQuery =
            !filters.query ||
            `${item.name} ${item.instruments.join(' ')} ${item.styles.join(' ')} ${item.city}`
              .toLowerCase()
              .includes(filters.query.toLowerCase());
          const matchesInstrument = !filters.instrument || item.instruments.includes(filters.instrument);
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
        .sort((a, b) => b.rating - a.rating),
    [db.availability, db.musicians, user?.id],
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
      signup,
      requestPasswordReset,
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
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      musician,
      notifications,
      payBooking,
      redeemVoucher,
      removeAvailability,
      requestDeletion,
      requestPasswordReset,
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
  if (!context) throw new Error('useApp deve ser usado dentro de AppProvider.');
  return context;
}
