export type Role = 'musician' | 'church' | 'admin';
export type Plan = 'free' | 'premium';
export type AvailabilityPeriod = 'morning' | 'afternoon' | 'evening' | 'fullday';
export type BookingStatus = 'pending' | 'approved' | 'declined' | 'cancelled' | 'completed';
export type PaymentStatus = 'not_required' | 'pending' | 'paid' | 'refunded';
export type VoucherAudience = 'musician' | 'church' | 'both';
export type VoucherStatus = 'active' | 'redeemed' | 'expired';
export type AvailabilityTag = 'volunteer' | 'fee';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  roles: Role[];
  state: string;
  city: string;
  plan: Plan;
  premiumUntil?: string;
  lgpdConsentAt: string | null;
  marketingOptIn: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface Musician {
  id: string;
  userId: string;
  slug: string;
  name: string;
  photoUrl: string;
  instruments: string[];
  styles: string[];
  bio: string;
  experienceYears: number;
  state: string;
  city: string;
  lat: number;
  lng: number;
  availabilityTag: AvailabilityTag;
  feeMin: number;
  feeMax?: number;
  rating: number;
  reviewCount: number;
  views: number;
  responseRate: number;
  verified: boolean;
  youtubeUrl?: string;
  instagramUrl?: string;
  spotifyUrl?: string;
  videoUrls: string[];
  memberSince: string;
}

export interface Church {
  id: string;
  userId: string;
  name: string;
  denomination: string;
  unit: string;
  address: string;
  neighborhood: string;
  state: string;
  city: string;
  lat: number;
  lng: number;
  photoUrl: string;
  serviceTimes: { day: string; time: string }[];
  description: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  memberSince: string;
}

export interface Availability {
  id: string;
  musicianId: string;
  date: string;
  period: AvailabilityPeriod;
  status: 'open' | 'booked' | 'blocked';
}

export interface Booking {
  id: string;
  batchId?: string;
  churchId: string;
  musicianId: string;
  date: string;
  period: AvailabilityPeriod;
  status: BookingStatus;
  message: string;
  responseMessage?: string;
  feeCents: number;
  platformFeeCents: number;
  paymentStatus: PaymentStatus;
  createdAt: string;
  respondedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  location: string;
}

export interface Review {
  id: string;
  bookingId: string;
  authorId: string;
  authorRole: 'musician' | 'church';
  targetId: string;
  targetRole: 'musician' | 'church';
  rating: number;
  comment: string;
  createdAt: string;
  visibleAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: 'request' | 'approval' | 'reminder' | 'review' | 'payment' | 'system' | 'vip';
  title: string;
  body: string;
  href?: string;
  createdAt: string;
  readAt?: string;
}

export interface Voucher {
  id: string;
  code: string;
  audience: VoucherAudience;
  status: VoucherStatus;
  months: number;
  createdAt: string;
  createdBy: string;
  campaign?: string;
  notes?: string;
  redeemedBy?: string;
  redeemedAt?: string;
  expiresAt?: string;
}

export interface Favorite {
  churchId: string;
  musicianId: string;
  createdAt: string;
}

export interface LgpdRequest {
  id: string;
  userId: string;
  type: 'export' | 'delete' | 'correction';
  status: 'processing' | 'completed';
  createdAt: string;
}

export interface Ad {
  id: string;
  sponsor: string;
  title: string;
  description: string;
  cta: string;
  href: string;
  imageUrl?: string;
  placement: 'landing' | 'dashboard' | 'search';
  tone: 'navy' | 'cream' | 'gold';
}

export interface DemoAccount {
  user: User;
  password: string;
}

export interface DemoDatabase {
  version: number;
  accounts: DemoAccount[];
  musicians: Musician[];
  churches: Church[];
  availability: Availability[];
  bookings: Booking[];
  reviews: Review[];
  notifications: AppNotification[];
  vouchers: Voucher[];
  favorites: Favorite[];
  lgpdRequests: LgpdRequest[];
}

export interface SearchFilters {
  query?: string;
  instrument?: string;
  style?: string;
  date?: string;
  period?: AvailabilityPeriod | '';
  maxDistance?: number;
  minRating?: number;
  tag?: AvailabilityTag | '';
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'success' | 'error' | 'info';
}
