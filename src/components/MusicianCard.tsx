import { Link } from 'react-router-dom';
import { Heart, MapPin, Play, Sparkles } from 'lucide-react';
import type { Musician } from '../types';
import { Avatar, Badge, PremiumBadge, Rating, asset } from './ui';
import { cn, formatBRLShort } from '../lib/utils';

export function MusicianCard({
  musician,
  variant = 'default',
  isFavorite,
  onFavorite,
  footer,
  className,
}: {
  musician: Musician;
  variant?: 'default' | 'compact' | 'horizontal';
  isFavorite?: boolean;
  onFavorite?: () => void;
  footer?: React.ReactNode;
  className?: string;
}) {
  const price =
    musician.availabilityTag === 'volunteer'
      ? 'Voluntário'
      : `a partir de ${formatBRLShort(musician.feeMin)}`;
  const premium = musician.rating >= 4.85 && musician.reviewCount >= 12;

  return (
    <article className={cn('musician-card', `musician-card--${variant}`, className)}>
      <div className="musician-card__media">
        <Link to={`/musicos/${musician.slug}`} aria-label={`Ver perfil de ${musician.name}`}>
          {musician.photoUrl ? (
            <img src={asset(musician.photoUrl)} alt={musician.name} loading="lazy" />
          ) : (
            <span className="musician-card__placeholder">
              <Avatar name={musician.name} size="xl" />
            </span>
          )}
        </Link>
        <div className="musician-card__badges">
          {premium && <PremiumBadge>Destaque</PremiumBadge>}
          {musician.videoUrls.length > 0 && (
            <span className="musician-card__video">
              <Play size={10} fill="currentColor" /> Portfólio
            </span>
          )}
        </div>
        {onFavorite && (
          <button
            type="button"
            className={cn('favorite-btn', isFavorite && 'is-active')}
            onClick={onFavorite}
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
          >
            <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
        <div className="musician-card__tag">
          <span className={cn('status-dot', musician.availabilityTag === 'volunteer' ? 'is-green' : 'is-gold')} />
          {price}
        </div>
      </div>
      <div className="musician-card__body">
        <div className="musician-card__heading">
          <div>
            <h3>
              <Link to={`/musicos/${musician.slug}`}>{musician.name}</Link>
            </h3>
            <p>{musician.instruments.slice(0, 2).join(' · ')}</p>
          </div>
          <Rating value={musician.rating} count={musician.reviewCount} />
        </div>
        <div className="musician-card__meta">
          <span>
            <MapPin size={13} /> {musician.city}, {musician.state}
          </span>
          <span className="musician-card__styles">{musician.styles.slice(0, 2).join(' · ')}</span>
        </div>
        {variant !== 'compact' && (
          <div className="musician-card__footer">
            <span className="musician-card__availability">
              <Sparkles size={13} /> {musician.responseRate}% responde em 24h
            </span>
            <Link to={`/musicos/${musician.slug}`} className="text-link">
              Ver perfil
            </Link>
          </div>
        )}
        {footer}
      </div>
    </article>
  );
}
