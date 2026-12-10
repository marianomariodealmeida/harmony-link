import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Heart,
  Layers,
  LocateFixed,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { AvailabilityPeriod, Musician, SearchFilters } from '../../../types';
import { INSTRUMENTS, MUSIC_STYLES, haversineKm } from '../../../data/geo';
import {
  PERIOD_LABELS,
  cn,
  formatBRLShort,
  formatDateBR,
  formatDateShort,
  isPremiumActive,
  todayISO,
} from '../../../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  PremiumBadge,
  Rating,
  Select,
  Textarea,
  asset,
} from '../../../components/ui';
import {
  NewRequestModal,
  UpgradeGateModal,
} from '../../../components/BookingModals';

const MAX_DISTANCE_OPTIONS = [25, 50, 100, 200, 500, 1000];

export default function ChurchSearch() {
  const {
    church,
    user,
    db,
    searchMusicians,
    getMusicianById,
    getUserForMusician,
    isPremiumUser,
    toggleFavorite,
    isFavorite,
    addToast,
    createRequest,
  } = useApp();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [instrument, setInstrument] = useState(searchParams.get('instrumento') ?? '');
  const [style, setStyle] = useState('');
  const [date, setDate] = useState(searchParams.get('data') ?? '');
  const [period, setPeriod] = useState<AvailabilityPeriod | ''>('');
  const [maxDistance, setMaxDistance] = useState(100);
  const [minRating, setMinRating] = useState(0);
  const [tag, setTag] = useState<SearchFilters['tag']>('');
  const [origin, setOrigin] = useState<[number, number] | null>(
    church ? [church.lat, church.lng] : null,
  );
  const [originLabel, setOriginLabel] = useState('Sua igreja');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [invite, setInvite] = useState<Musician | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [batchOpen, setBatchOpen] = useState(false);
  const [upgradeFeature, setUpgradeFeature] = useState('');
  const premium = isPremiumActive(user);
  const favoriteIds = useMemo(
    () =>
      church
        ? db.favorites.filter((favorite) => favorite.churchId === church.id).map((favorite) => favorite.musicianId)
        : [],
    [church, db.favorites],
  );

  useEffect(() => {
    if (church) {
      setOrigin([church.lat, church.lng]);
    }
  }, [church]);

  const filters: SearchFilters = useMemo(
    () => ({
      query,
      instrument: instrument || undefined,
      style: style || undefined,
      date: date || undefined,
      period: period || undefined,
      maxDistance,
      minRating: minRating || undefined,
      tag: tag || undefined,
    }),
    [date, instrument, maxDistance, minRating, period, query, style, tag],
  );

  const results = useMemo(() => {
    const found = searchMusicians(filters, origin ?? undefined);
    return favoritesOnly ? found.filter((musician) => favoriteIds.includes(musician.id)) : found;
  }, [favoriteIds, favoritesOnly, filters, origin, searchMusicians]);

  const activeFilterCount = [
    instrument,
    style,
    date,
    period,
    minRating,
    tag,
    maxDistance !== 100 ? maxDistance : '',
  ].filter(Boolean).length;

  const allDates = useMemo(
    () =>
      db.availability
        .filter((slot) => slot.status === 'open' && slot.date >= todayISO())
        .map((slot) => slot.date)
        .sort(),
    [db.availability],
  );

  function openDatesFor(musicianId: string) {
    return db.availability
      .filter(
        (slot) =>
          slot.musicianId === musicianId && slot.status === 'open' && slot.date >= todayISO(),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
  }

  function clearFilters() {
    setInstrument('');
    setStyle('');
    setDate('');
    setPeriod('');
    setMaxDistance(100);
    setMinRating(0);
    setTag('');
    setQuery('');
    setFavoritesOnly(false);
  }

  async function locate() {
    if (!navigator.geolocation) {
      addToast({ title: 'Geolocalização indisponível', description: 'Seu navegador não oferece suporte a esta função.', tone: 'error' });
      return;
    }
    addToast({ title: 'Localizando você...', description: 'A permissão de localização é opcional e não é armazenada.', tone: 'info' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin([position.coords.latitude, position.coords.longitude]);
        setOriginLabel('Sua localização atual');
        addToast({ title: 'Localização atualizada', description: 'As distâncias foram recalculadas a partir de você.', tone: 'success' });
      },
      () => {
        addToast({
          title: 'Não foi possível acessar sua localização',
          description: 'Continuamos usando a localização da sua igreja.',
          tone: 'info',
        });
      },
      { timeout: 8000 },
    );
  }

  function handleFavorite(musicianId: string) {
    if (!premium) {
      setUpgradeFeature('Favoritos ilimitados');
      return;
    }
    const active = toggleFavorite(musicianId);
    addToast({
      title: active ? 'Músico salvo nos favoritos' : 'Removido dos favoritos',
      tone: 'success',
    });
  }

  function toggleSelected(musicianId: string) {
    if (!premium) {
      setUpgradeFeature('Solicitações em lote');
      return;
    }
    setSelected((current) =>
      current.includes(musicianId)
        ? current.filter((id) => id !== musicianId)
        : [...current, musicianId],
    );
  }

  if (!church || !user) return null;

  return (
    <>
      <div className="page-stack">
        <div className="page-head page-head--compact">
          <div>
            <p className="eyebrow">Busca avançada</p>
            <h2>Encontre a <em>harmonia</em> do seu próximo culto.</h2>
            <p className="page-head__lead">
              {results.length} {results.length === 1 ? 'músico encontrado' : 'músicos encontrados'} para a sua comunidade.
            </p>
          </div>
          <div className="page-head__actions">
            <Badge tone="neutral"><MapPin size={11} /> {originLabel}</Badge>
            <Button variant="outline" size="sm" onClick={locate}>
              <LocateFixed size={14} /> Usar minha localização
            </Button>
          </div>
        </div>

        <div className="search-toolbar">
          <div className="search-toolbar__input">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Busque por nome, instrumento, estilo ou cidade..."
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Limpar busca"><X size={14} /></button>
            )}
          </div>
          <Button
            variant="outline"
            className="search-toolbar__filter-btn"
            onClick={() => setFiltersOpen((current) => !current)}
          >
            <SlidersHorizontal size={15} /> Filtros
            {activeFilterCount > 0 && <span className="filter-count">{activeFilterCount}</span>}
          </Button>
          <button
            type="button"
            className={cn('favorites-toggle', favoritesOnly && 'is-active')}
            onClick={() => setFavoritesOnly((current) => !current)}
          >
            <Heart size={15} fill={favoritesOnly ? 'currentColor' : 'none'} /> Favoritos
          </button>
        </div>

        <div className="search-layout">
          <aside className={cn('search-filters', filtersOpen && 'is-open')}>
            <div className="search-filters__head">
              <div><h3>Filtros</h3><p>Refine a sua busca</p></div>
              <button type="button" className="search-filters__clear" onClick={clearFilters}>Limpar</button>
            </div>

            <Field label="Instrumento ou voz">
              <Select value={instrument} onChange={(event) => setInstrument(event.target.value)}>
                <option value="">Todos</option>
                {INSTRUMENTS.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </Field>

            <Field label="Estilo musical">
              <Select value={style} onChange={(event) => setStyle(event.target.value)}>
                <option value="">Todos os estilos</option>
                {MUSIC_STYLES.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </Field>

            <div className="form-grid form-grid--filters">
              <Field label="Data do culto">
                <Input type="date" value={date} min={todayISO()} onChange={(event) => setDate(event.target.value)} />
              </Field>
              <Field label="Turno">
                <Select value={period} onChange={(event) => setPeriod(event.target.value as AvailabilityPeriod | '')}>
                  <option value="">Todos</option>
                  {Object.entries(PERIOD_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </Select>
              </Field>
            </div>
            {date && !allDates.includes(date) && (
              <p className="search-filters__hint"><CalendarDays size={12} /> Nenhum músico abriu esta data ainda.</p>
            )}

            <Field label={`Distância · até ${maxDistance} km`} hint="Calculada de forma aproximada a partir da sua localização.">
              <input
                type="range"
                min={25}
                max={1000}
                step={25}
                value={maxDistance}
                onChange={(event) => setMaxDistance(Number(event.target.value))}
                className="range"
                aria-label="Distância máxima"
              />
              <div className="range-labels"><span>25 km</span><span>1000 km</span></div>
              <div className="distance-chips">
                {MAX_DISTANCE_OPTIONS.map((distance) => (
                  <button
                    type="button"
                    key={distance}
                    className={cn('mini-chip', maxDistance === distance && 'is-active')}
                    onClick={() => setMaxDistance(distance)}
                  >
                    {distance === 1000 ? 'Brasil' : `${distance} km`}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Avaliação mínima">
              <div className="rating-filter">
                {[0, 3, 4, 4.5].map((rating) => (
                  <button
                    type="button"
                    key={rating}
                    className={cn('mini-chip', minRating === rating && 'is-active')}
                    onClick={() => setMinRating(rating)}
                  >
                    {rating === 0 ? 'Todas' : <>{rating}+ <Star size={10} fill="currentColor" /></>}
                  </button>
                ))}
              </div>
            </Field>

            <Field label="Tipo de atuação">
              <div className="rating-filter">
                {[
                  { value: '', label: 'Todos' },
                  { value: 'volunteer', label: 'Voluntário' },
                  { value: 'fee', label: 'Cachê' },
                ].map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    className={cn('mini-chip', tag === option.value && 'is-active')}
                    onClick={() => setTag(option.value as SearchFilters['tag'])}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Field>

            <Button variant="primary" block onClick={() => setFiltersOpen(false)} className="search-filters__apply">
              Aplicar filtros
            </Button>
          </aside>

          <div className="search-results">
            <div className="search-results__head">
              <div className="search-results__count">
                <strong>{results.length}</strong>
                <span>{results.length === 1 ? 'resultado' : 'resultados'}</span>
              </div>
              <div className="search-results__active">
                {instrument && <button type="button" onClick={() => setInstrument('')}>{instrument} <X size={11} /></button>}
                {style && <button type="button" onClick={() => setStyle('')}>{style} <X size={11} /></button>}
                {date && <button type="button" onClick={() => setDate('')}>{formatDateShort(date)} <X size={11} /></button>}
                {minRating > 0 && <button type="button" onClick={() => setMinRating(0)}>{minRating}+ estrelas <X size={11} /></button>}
              </div>
              <span className="search-results__sort"><Sparkles size={12} /> Destaques primeiro</span>
            </div>

            {results.length === 0 ? (
              <div className="panel panel--flat">
                <EmptyState
                  icon={<Search size={22} />}
                  title="Nenhum músico com esses filtros"
                  description="Tente ampliar a distância, remover a data ou buscar por outro instrumento. Novos talentos entram todos os dias."
                  action={<Button variant="outline" onClick={clearFilters}>Limpar filtros</Button>}
                />
              </div>
            ) : (
              <div className="search-card-list">
                {results.map((musician) => {
                  const distance = origin ? haversineKm(origin, [musician.lat, musician.lng]) : null;
                  const premiumMusician = isPremiumUser(getUserForMusician(musician));
                  const dates = openDatesFor(musician.id);
                  const isSelected = selected.includes(musician.id);
                  return (
                    <article className={cn('search-card', isSelected && 'is-selected')} key={musician.id}>
                      <div className="search-card__media">
                        <img src={asset(musician.photoUrl)} alt={musician.name} loading="lazy" />
                        {premiumMusician && <span className="search-card__premium"><PremiumBadge>Destaque</PremiumBadge></span>}
                        <button
                          type="button"
                          className={cn('favorite-btn favorite-btn--card', isFavorite(musician.id) && 'is-active')}
                          onClick={() => handleFavorite(musician.id)}
                          aria-label="Salvar músico"
                        >
                          <Heart size={15} fill={isFavorite(musician.id) ? 'currentColor' : 'none'} />
                        </button>
                        <label className="select-check" title={premium ? 'Selecionar para convite em lote' : 'Recurso Premium'}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelected(musician.id)}
                          />
                          <span>{isSelected ? <Check size={11} /> : !premium ? <Sparkles size={10} /> : null}</span>
                        </label>
                      </div>
                      <div className="search-card__body">
                        <div className="search-card__top">
                          <div>
                            <h3>{musician.name}</h3>
                            <p>{musician.instruments.join(' · ')}</p>
                          </div>
                          <Rating value={musician.rating} count={musician.reviewCount} />
                        </div>
                        <div className="search-card__meta">
                          <span><MapPin size={12} /> {musician.city}, {musician.state} {distance !== null && <em>· ~{distance} km</em>}</span>
                          <Badge tone={musician.availabilityTag === 'volunteer' ? 'success' : 'gold'}>
                            {musician.availabilityTag === 'volunteer' ? 'Voluntário' : `${formatBRLShort(musician.feeMin)}+`}
                          </Badge>
                        </div>
                        <div className="search-card__styles">
                          {musician.styles.slice(0, 3).map((item) => <span key={item}>{item}</span>)}
                        </div>
                        <div className="search-card__availability">
                          <span className="search-card__availability-label"><CalendarDays size={12} /> Próximas datas</span>
                          <div>
                            {dates.length > 0 ? dates.map((slot) => (
                              <button
                                key={slot.id}
                                type="button"
                                className="date-chip-mini"
                                onClick={() => setInvite(musician)}
                              >
                                {formatDateShort(slot.date)} · {slot.period === 'morning' ? 'manhã' : slot.period === 'afternoon' ? 'tarde' : slot.period === 'evening' ? 'noite' : 'dia'}
                              </button>
                            )) : <span className="no-dates">Sem datas abertas</span>}
                          </div>
                        </div>
                        <div className="search-card__actions">
                          <Button variant="primary" size="sm" onClick={() => setInvite(musician)}>
                            Convidar <ArrowRight size={13} />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setInvite(musician)}>
                            Ver disponibilidade
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {selected.length > 0 && (
          <div className="batch-bar">
            <div className="batch-bar__count"><Users size={16} /> <strong>{selected.length}</strong> selecionado(s)</div>
            <button type="button" className="batch-bar__clear" onClick={() => setSelected([])}>Limpar seleção</button>
            <Button variant="gold" size="sm" onClick={() => setBatchOpen(true)}>
              <Layers size={14} /> Convidar em lote
            </Button>
          </div>
        )}

        <div className="search-footnote">
          <LocateFixed size={13} />
          <p>
            As distâncias são aproximadas e calculadas a partir de {originLabel.toLowerCase()}. A
            localização exata dos perfis nunca é exibida publicamente.
          </p>
        </div>
      </div>

      <NewRequestModal musician={invite} open={Boolean(invite)} onClose={() => setInvite(null)} />
      <UpgradeGateModal
        open={Boolean(upgradeFeature)}
        onClose={() => setUpgradeFeature('')}
        feature={upgradeFeature}
        role="church"
      />
      <BatchRequestModal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        selectedIds={selected}
        churchName={church.name}
        onDone={() => {
          setBatchOpen(false);
          setSelected([]);
        }}
        musicians={selected.map((id) => getMusicianById(id)).filter(Boolean) as Musician[]}
        createRequest={(musicianId, chosenDate, chosenPeriod, message) =>
          createRequest({ musicianId, date: chosenDate, period: chosenPeriod, message })
        }
      />
    </>
  );
}

function BatchRequestModal({
  open,
  onClose,
  selectedIds,
  musicians,
  churchName,
  createRequest,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  selectedIds: string[];
  musicians: Musician[];
  churchName: string;
  createRequest: (
    musicianId: string,
    date: string,
    period: AvailabilityPeriod,
    message: string,
  ) => void;
  onDone: () => void;
}) {
  const { db, addToast } = useApp();
  const [batchDate, setBatchDate] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const dates = useMemo(() => {
    const validIds = new Set(selectedIds);
    return Array.from(
      new Set(
        db.availability
          .filter(
            (slot) =>
              validIds.has(slot.musicianId) &&
              slot.status === 'open' &&
              slot.date >= todayISO(),
          )
          .map((slot) => slot.date),
      ),
    ).sort();
  }, [db.availability, selectedIds]);

  const eligible = useMemo(() => {
    if (!batchDate) return [];
    return musicians.filter((musician) =>
      db.availability.some(
        (slot) =>
          slot.musicianId === musician.id &&
          slot.date === batchDate &&
          slot.status === 'open',
      ),
    );
  }, [batchDate, db.availability, musicians]);

  useEffect(() => {
    if (!open) return;
    setBatchDate(dates[0] ?? '');
    setMessage(
      `Olá! Estamos montando a equipe de louvor da ${churchName} e gostaríamos de contar com você. Podemos conversar sobre o repertório e o horário do ensaio?`,
    );
    setError('');
  }, [open, dates, churchName]);

  function submit() {
    if (!batchDate) {
      setError('Escolha uma data disponível.');
      return;
    }
    if (eligible.length === 0) {
      setError('Nenhum dos músicos selecionados está disponível nesta data.');
      return;
    }
    let sent = 0;
    const failures: string[] = [];
    eligible.forEach((musician) => {
      const slot = db.availability.find(
        (item) =>
          item.musicianId === musician.id &&
          item.date === batchDate &&
          item.status === 'open',
      );
      if (!slot) return;
      try {
        createRequest(musician.id, batchDate, slot.period, message.trim());
        sent += 1;
      } catch {
        failures.push(musician.name);
      }
    });
    addToast({
      title: `${sent} convite(s) enviado(s)`,
      description: failures.length
        ? `Não foi possível enviar para ${failures.join(', ')}.`
        : 'Cada músico responderá individualmente. Acompanhe em Solicitações.',
      tone: sent > 0 ? 'success' : 'error',
    });
    if (sent > 0) onDone();
    else setError('Não foi possível enviar os convites. Verifique a disponibilidade.');
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Convidar uma equipe em lote"
      eyebrow={`${selectedIds.length} músicos selecionados`}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="gold" onClick={submit}>
            Enviar {eligible.length || selectedIds.length} convites
          </Button>
        </>
      }
    >
      <div className="batch-summary">
        <div className="batch-summary__avatars">
          {musicians.slice(0, 5).map((musician) => (
            <Avatar key={musician.id} src={musician.photoUrl} name={musician.name} size="sm" />
          ))}
        </div>
        <p>Monte uma banda completa para o mesmo culto. Cada convite é individual e pode ser aprovado ou recusado separadamente.</p>
      </div>
      <Field label="Data do culto" hint={dates.length ? 'Datas em que pelo menos um dos selecionados está disponível.' : 'Nenhum dos selecionados abriu datas no momento.'}>
        <Select value={batchDate} onChange={(event) => setBatchDate(event.target.value)}>
          <option value="">Selecione uma data</option>
          {dates.map((option) => <option key={option} value={option}>{formatDateBR(option)}</option>)}
        </Select>
      </Field>
      {batchDate && (
        <div className="batch-eligible">
          <span><Check size={12} /> {eligible.length} de {selectedIds.length} disponíveis nesta data</span>
          {eligible.length !== selectedIds.length && (
            <small>Os demais não receberão convite para esta data.</small>
          )}
        </div>
      )}
      <Field label="Mensagem para a equipe" hint={`${message.length}/500 caracteres`}>
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value.slice(0, 500))}
          placeholder="Conte sobre o culto, o tema e o ensaio..."
        />
      </Field>
      {error && <p className="form-alert">{error}</p>}
      <p className="modal-policy">
        <Sparkles size={12} /> Recurso exclusivo do plano Igreja Premium. Cada músico recebe a solicitação e responde individualmente.
      </p>
    </Modal>
  );
}
