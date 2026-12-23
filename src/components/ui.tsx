import {
  Children,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Star, X } from 'lucide-react';
import { cn, initials } from '../lib/utils';
import { useApp } from '../context/AppContext';

export function asset(path: string) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

export function Logo({
  compact = false,
  light = false,
  className,
}: {
  compact?: boolean;
  light?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('logo', light && 'logo--light', compact && 'logo--compact', className)}>
      <svg className="logo__mark" viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="currentColor" className="logo__bg" />
        <path
          d="M14 34V16.5c0-2.5 1.6-4.5 4.2-4.5h11.6c2.6 0 4.2 2 4.2 4.5V34"
          fill="none"
          stroke="#d4a574"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M19.5 33V24c0-1.6 1.2-2.8 2.8-2.8s2.9 1.2 2.9 2.8v9M25.2 33V21.5"
          fill="none"
          stroke="#f8f5ed"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="14.5" cy="35.5" r="3.4" fill="#d4a574" />
        <circle cx="33.5" cy="35.5" r="3.4" fill="#d4a574" />
      </svg>
      {!compact && (
        <span className="logo__type">
          <span className="logo__name">Harmony Conecta</span>
          <span className="logo__tag">música que conecta</span>
        </span>
      )}
    </span>
  );
}

export function Avatar({
  src,
  name,
  size = 'md',
  verified,
  className,
}: {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  verified?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('avatar', `avatar--${size}`, className)} title={name}>
      {src ? <img src={asset(src)} alt={name} loading="lazy" /> : <span>{initials(name)}</span>}
      {verified && (
        <span className="avatar__verified" aria-label="Perfil verificado">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </span>
  );
}

export function Rating({
  value,
  count,
  size = 'sm',
  showEmpty = false,
  className,
}: {
  value: number;
  count?: number;
  size?: 'sm' | 'md';
  showEmpty?: boolean;
  className?: string;
}) {
  if (!value && !showEmpty) {
    return <span className={cn('rating rating--empty', className)}>Novo por aqui</span>;
  }
  return (
    <span className={cn('rating', `rating--${size}`, className)} aria-label={`${value} de 5 estrelas`}>
      <span className="rating__stars" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <Star
            key={index}
            size={size === 'md' ? 15 : 13}
            className={index < Math.round(value) ? 'is-filled' : ''}
            strokeWidth={1.8}
          />
        ))}
      </span>
      <strong>{value ? value.toFixed(1) : '—'}</strong>
      {typeof count === 'number' && <span className="rating__count">({count})</span>}
    </span>
  );
}

type ButtonVariant = 'primary' | 'gold' | 'outline' | 'ghost' | 'soft' | 'danger' | 'white';

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
}) {
  return (
    <button
      className={cn(
        'btn',
        `btn--${variant}`,
        `btn--${size}`,
        block && 'btn--block',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  tone = 'neutral',
  children,
  className,
  dot,
}: {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'gold' | 'navy' | 'soft';
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span className={cn('badge', `badge--${tone}`, className)}>
      {dot && <span className="badge__dot" />}
      {children}
    </span>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  optional,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
  optional?: boolean;
}) {
  return (
    <div className={cn('field', error && 'field--error', className)}>
      <label className="field__label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="field__optional">opcional</span>}
      </label>
      {children}
      {error ? <p className="field__error">{error}</p> : hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('input', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('textarea', className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select-wrap">
      <select className={cn('select', className)} {...props}>
        {children}
      </select>
      <ChevronDown className="select-wrap__icon" size={16} aria-hidden="true" />
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  size = 'md',
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal" role="presentation">
      <button className="modal__backdrop" aria-label="Fechar" onClick={onClose} type="button" />
      <div
        className={cn('modal__panel', `modal__panel--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal__head">
          <div>
            {eyebrow && <p className="eyebrow eyebrow--small">{eyebrow}</p>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} type="button" aria-label="Fechar modal">
            <X size={18} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return createPortal(
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={cn('toast', `toast--${toast.tone ?? 'info'}`)}>
          <span className="toast__mark" />
          <div className="toast__content">
            <strong>{toast.title}</strong>
            {toast.description && <p>{toast.description}</p>}
          </div>
          <button
            className="toast__close"
            onClick={() => dismissToast(toast.id)}
            aria-label="Fechar aviso"
            type="button"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('tabs', className)} role="tablist">
      {items.map((item) => (
        <button
          key={item.value}
          className={cn('tabs__tab', item.value === value && 'is-active')}
          onClick={() => onChange(item.value)}
          role="tab"
          aria-selected={item.value === value}
          type="button"
        >
          {item.label}
          {typeof item.count === 'number' && <span>{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('empty', compact && 'empty--compact')}>
      <div className="empty__icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress">
      {label && (
        <div className="progress__label">
          <span>{label}</span>
          <strong>{Math.round(value)}%</strong>
        </div>
      )}
      <div className="progress__track">
        <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

export function PremiumBadge({ children = 'Premium' }: { children?: ReactNode }) {
  return (
    <span className="premium-badge">
      <Star size={11} fill="currentColor" />
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <div className={cn('section-heading', `section-heading--${align}`)}>
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p className="section-heading__description">{description}</p>}
      </div>
      {action && <div className="section-heading__action">{action}</div>}
    </div>
  );
}

export function ScrollReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn('reveal', className)}>
      {children}
    </div>
  );
}

export function Stat({
  label,
  value,
  trend,
  icon,
}: {
  label: string;
  value: ReactNode;
  trend?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="stat">
      <div className="stat__top">
        <span>{label}</span>
        {icon && <span className="stat__icon">{icon}</span>}
      </div>
      <strong className="stat__value">{value}</strong>
      {trend && <span className="stat__trend">{trend}</span>}
    </div>
  );
}

export function Stack({ children, gap }: { children: ReactNode; gap?: number }) {
  return <div style={{ display: 'grid', gap }}>{Children.count(children) ? children : null}</div>;
}
