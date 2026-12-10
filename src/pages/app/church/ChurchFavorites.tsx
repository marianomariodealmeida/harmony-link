import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  Lock,
  Search,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Musician } from '../../../types';
import { isPremiumActive } from '../../../lib/utils';
import { Badge, Button, EmptyState, PremiumBadge } from '../../../components/ui';
import { MusicianCard } from '../../../components/MusicianCard';
import { NewRequestModal, UpgradeGateModal } from '../../../components/BookingModals';

export default function ChurchFavorites() {
  const { church, user, db, getMusicianById, toggleFavorite, addToast } = useApp();
  const [invite, setInvite] = useState<Musician | null>(null);
  const [upgrade, setUpgrade] = useState(false);
  const premium = isPremiumActive(user);

  if (!church || !user) return null;

  const favorites = db.favorites
    .filter((favorite) => favorite.churchId === church.id)
    .map((favorite) => getMusicianById(favorite.musicianId))
    .filter(Boolean) as Musician[];

  function remove(musician: Musician) {
    toggleFavorite(musician.id);
    addToast({ title: 'Removido dos favoritos', description: `${musician.name} não está mais na sua lista.`, tone: 'info' });
  }

  return (
    <>
      <div className="page-stack">
        <div className="page-head">
          <div>
            <p className="eyebrow">Sua lista de confiança</p>
            <h2>Músicos que já têm um <em>lugar</em> na sua equipe.</h2>
            <p className="page-head__lead">
              Salve talentos para encontrar rapidamente quando o próximo culto precisar de música.
            </p>
          </div>
          <div className="page-head__actions">
            <Badge tone="gold">{favorites.length} favoritos</Badge>
            <Link to="/app/igreja/buscar" className="btn btn--outline">
              <Search size={15} /> Buscar mais músicos
            </Link>
          </div>
        </div>

        {!premium ? (
          <section className="favorites-locked">
            <div className="favorites-locked__copy">
              <span className="favorites-locked__icon"><Lock size={20} /></span>
              <PremiumBadge>Igreja Premium</PremiumBadge>
              <h3>Seus músicos favoritos, sempre à mão.</h3>
              <p>
                Salve quantos músicos quiser, organize sua equipe e receba alertas quando eles
                abrirem novas datas. Faça parte do Igreja Premium.
              </p>
              <ul>
                <li><Star size={14} /> Favoritos ilimitados</li>
                <li><Users size={14} /> Convites em lote para bandas completas</li>
                <li><Sparkles size={14} /> Alertas VIP de disponibilidade</li>
              </ul>
              <Button variant="gold" onClick={() => setUpgrade(true)}>
                Conhecer o Igreja Premium <ArrowRight size={15} />
              </Button>
            </div>
            <div className="favorites-locked__preview">
              {db.musicians.slice(0, 3).map((musician) => (
                <div className="locked-musician" key={musician.id}>
                  <img src={`${import.meta.env.BASE_URL}${musician.photoUrl}`} alt="" />
                  <div>
                    <strong>{musician.name}</strong>
                    <span>{musician.instruments[0]}</span>
                    <span className="locked-musician__rating">★ {musician.rating.toFixed(1)}</span>
                  </div>
                  <Lock size={12} />
                </div>
              ))}
            </div>
          </section>
        ) : favorites.length === 0 ? (
          <div className="panel panel--flat">
            <EmptyState
              icon={<Heart size={23} />}
              title="Sua lista de favoritos está vazia"
              description="Toque no coração de um perfil para salvá-lo aqui e montar a sua equipe dos sonhos."
              action={<Link to="/app/igreja/buscar" className="btn btn--primary"><Search size={14} /> Explorar músicos</Link>}
            />
          </div>
        ) : (
          <>
            <div className="favorites-summary">
              <div>
                <Heart size={16} />
                <span><strong>{favorites.length}</strong> músicos salvos</span>
              </div>
              <p>Você recebe um aviso quando um favorito abre novas datas.</p>
            </div>
            <div className="favorites-grid">
              {favorites.map((musician) => (
                <MusicianCard
                  key={musician.id}
                  musician={musician}
                  isFavorite
                  onFavorite={() => remove(musician)}
                  footer={
                    <Button
                      variant="primary"
                      size="sm"
                      block
                      onClick={() => setInvite(musician)}
                      style={{ marginTop: 12 }}
                    >
                      Convidar para um culto <ArrowRight size={13} />
                    </Button>
                  }
                />
              ))}
            </div>
            <div className="favorites-tip">
              <Sparkles size={15} />
              <p>
                <strong>Dica:</strong> use a busca avançada para encontrar músicos com o mesmo
                estilo e montar uma banda completa para o próximo culto.
              </p>
              <Link to="/app/igreja/buscar" className="text-link">Buscar músicos <ArrowRight size={12} /></Link>
            </div>
          </>
        )}
      </div>

      <NewRequestModal musician={invite} open={Boolean(invite)} onClose={() => setInvite(null)} />
      <UpgradeGateModal
        open={upgrade}
        onClose={() => setUpgrade(false)}
        feature="Favoritos ilimitados"
        role="church"
      />
    </>
  );
}
