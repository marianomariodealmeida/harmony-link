import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Church as ChurchIcon,
  Clock,
  Lock,
  MapPin,
  Music2,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Church } from '../../../types';
import { BRAZIL_STATES, DENOMINATIONS } from '../../../data/geo';
import { useCities } from '../../../lib/useCities';
import {
  cn,
  formatDateBR,
  isPremiumActive,
  readImageFile,
} from '../../../lib/utils';
import {
  Avatar,
  Badge,
  Button,
  Field,
  Input,
  Modal,
  PremiumBadge,
  Progress,
  Rating,
  Select,
  Textarea,
  asset,
} from '../../../components/ui';
import { uploadPublicImage } from '../../../lib/supabase';

const DAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function ChurchProfileEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { church, user, updateChurch, updateUser, addToast } = useApp();
  const [form, setForm] = useState<Partial<Church>>({});
  const [error, setError] = useState('');
  const { cities, loading } = useCities(form.state ?? '');

  useEffect(() => {
    if (open && church) {
      setForm({ ...church, serviceTimes: church.serviceTimes.map((item) => ({ ...item })) });
      setError('');
    }
  }, [open, church]);

  if (!church || !user) return null;

  function patch(next: Partial<Church>) {
    setForm((current) => ({ ...current, ...next }));
  }

  async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      patch({ photoUrl: await uploadPublicImage('church-photos', await readImageFile(file, 1200)) });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível carregar a imagem.');
    }
  }

  function updateServiceTime(index: number, key: 'day' | 'time', value: string) {
    const times = [...(form.serviceTimes ?? [])];
    times[index] = { ...times[index], [key]: value };
    patch({ serviceTimes: times });
  }

  function save() {
    if (!form.name?.trim()) return setError('Informe o nome da igreja.');
    if (!form.denomination) return setError('Escolha a denominação.');
    if (!form.address?.trim()) return setError('Informe o endereço completo.');
    if (!form.city) return setError('Informe a cidade.');
    const next: Partial<Church> = {
      ...form,
      name: form.name.trim(),
      address: form.address.trim(),
      unit: (form.unit ?? '').trim(),
      neighborhood: (form.neighborhood ?? '').trim(),
      description: (form.description ?? '').slice(0, 600),
      serviceTimes: (form.serviceTimes ?? []).filter((item) => item.day && item.time),
    };
    updateChurch(next);
    updateUser({ name: next.name, avatarUrl: next.photoUrl });
    addToast({ title: 'Perfil da igreja atualizado', description: 'As alterações já estão visíveis para a comunidade.', tone: 'success' });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Editar perfil da igreja"
      eyebrow="Sua casa, sua história"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>Salvar alterações</Button>
        </>
      }
    >
      <div className="profile-edit-head">
        <div className="profile-edit-photo">
          <Avatar src={form.photoUrl} name={form.name ?? 'Igreja'} size="2xl" />
          <label className="profile-edit-photo__upload">
            <Pencil size={13} /> Trocar foto
            <input type="file" accept="image/*" onChange={handlePhoto} hidden />
          </label>
        </div>
        <div className="profile-edit-head__hint">
          <strong>Mostre a sua casa.</strong>
          <p>Use a fachada, o logo ou uma foto acolhedora do espaço. Isso gera confiança nos músicos.</p>
        </div>
      </div>

      <div className="form-grid">
        <Field label="Nome da igreja">
          <Input value={form.name ?? ''} onChange={(event) => patch({ name: event.target.value })} />
        </Field>
        <Field label="Denominação">
          <Select value={form.denomination ?? ''} onChange={(event) => patch({ denomination: event.target.value })}>
            <option value="">Selecione</option>
            {DENOMINATIONS.map((denomination) => (
              <option key={denomination} value={denomination}>{denomination}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="form-grid">
        <Field label="Unidade / Bairro" hint="Ex.: Unidade Vila Mariana">
          <Input value={form.unit ?? ''} onChange={(event) => patch({ unit: event.target.value })} placeholder="Unidade..." />
        </Field>
        <Field label="Bairro">
          <Input value={form.neighborhood ?? ''} onChange={(event) => patch({ neighborhood: event.target.value })} placeholder="Bairro" />
        </Field>
      </div>

      <Field label="Endereço completo">
        <Input value={form.address ?? ''} onChange={(event) => patch({ address: event.target.value })} placeholder="Rua, número e complemento" />
      </Field>

      <div className="form-grid">
        <Field label="Estado">
          <Select value={form.state ?? ''} onChange={(event) => patch({ state: event.target.value, city: '' })}>
            <option value="">Selecione</option>
            {BRAZIL_STATES.map((state) => <option key={state.uf} value={state.uf}>{state.name}</option>)}
          </Select>
        </Field>
        <Field label="Cidade" hint={loading ? 'Carregando cidades...' : undefined}>
          <Select value={form.city ?? ''} onChange={(event) => patch({ city: event.target.value })} disabled={!form.state}>
            <option value="">Selecione</option>
            {form.city && !cities.includes(form.city) && <option value={form.city}>{form.city}</option>}
            {cities.map((city) => <option key={city} value={city}>{city}</option>)}
          </Select>
        </Field>
      </div>

      <Field label="Sobre a igreja" hint={`${(form.description ?? '').length}/600 caracteres`}>
        <Textarea
          value={form.description ?? ''}
          onChange={(event) => patch({ description: event.target.value.slice(0, 600) })}
          placeholder="Conte um pouco sobre a sua comunidade, valores e ministério de louvor..."
        />
      </Field>

      <div className="editor-section">
        <div className="editor-section__head">
          <div><h4>Horários padrão dos cultos</h4><p>Ajude os músicos a se planejarem.</p></div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => patch({ serviceTimes: [...(form.serviceTimes ?? []), { day: 'Domingo', time: '19:00' }] })}
          >
            <Plus size={13} /> Adicionar horário
          </Button>
        </div>
        <div className="service-times-editor">
          {(form.serviceTimes ?? []).map((service, index) => (
            <div className="service-time-row" key={`${index}-${service.day}`}>
              <Select value={service.day} onChange={(event) => updateServiceTime(index, 'day', event.target.value)}>
                {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
              </Select>
              <Input type="time" value={service.time.replace('h', ':')} onChange={(event) => updateServiceTime(index, 'time', event.target.value)} />
              <button
                type="button"
                className="icon-btn"
                onClick={() => patch({ serviceTimes: (form.serviceTimes ?? []).filter((_, itemIndex) => itemIndex !== index) })}
                aria-label="Remover horário"
              >
                <X size={14} />
              </button>
            </div>
          ))}
          {(form.serviceTimes ?? []).length === 0 && <p className="muted-note">Nenhum horário cadastrado ainda.</p>}
        </div>
      </div>

      {error && <p className="form-alert" style={{ marginTop: 14 }}>{error}</p>}
    </Modal>
  );
}

export default function ChurchProfile() {
  const { church, user, db, getMusicianById } = useApp();
  const [editing, setEditing] = useState(false);

  if (!church || !user) return null;
  const premium = isPremiumActive(user);
  const reviews = db.reviews
    .filter((review) => review.targetId === church.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const completed = db.bookings.filter(
    (booking) => booking.churchId === church.id && booking.status === 'completed',
  );
  const checks = [
    Boolean(church.photoUrl),
    Boolean(church.description),
    Boolean(church.address),
    church.serviceTimes.length > 0,
    Boolean(church.denomination),
    reviews.length > 0,
  ];
  const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">Perfil da igreja</p>
          <h2>Sua casa, apresentada com <em>cuidado.</em></h2>
          <p className="page-head__lead">
            Um perfil completo transmite confiança e ajuda os músicos a entenderem a sua comunidade.
          </p>
        </div>
        <div className="page-head__actions">
          <Badge tone={premium ? 'gold' : 'neutral'}>{premium ? 'Igreja Premium' : 'Plano Gratuito'}</Badge>
          <Button variant="primary" onClick={() => setEditing(true)}>
            <Pencil size={15} /> Editar perfil
          </Button>
        </div>
      </div>

      <section className="church-profile-hero">
        <div className="church-profile-hero__cover">
          <img src={asset(church.photoUrl || 'images/church-interior.jpg')} alt="" />
          <div className="church-profile-hero__shade" />
          {premium && <span className="church-profile-hero__premium"><PremiumBadge>Igreja Premium</PremiumBadge></span>}
        </div>
        <div className="church-profile-hero__body">
          <div className="church-profile-hero__avatar">
            <Avatar src={church.photoUrl} name={church.name} size="2xl" verified />
            <span className="church-profile-hero__rating"><Star size={12} fill="currentColor" /> {church.rating.toFixed(1)}</span>
          </div>
          <div className="church-profile-hero__identity">
            <h2>{church.name}</h2>
            <p>{church.denomination} · {church.unit || church.neighborhood}</p>
            <span><MapPin size={13} /> {church.address} · {church.city}, {church.state}</span>
            <div className="profile-hero__tags">
              <Badge tone="neutral">Desde {new Date(church.memberSince).getFullYear()}</Badge>
              <Badge tone="success">Perfil verificado</Badge>
            </div>
          </div>
          <div className="church-profile-hero__rating-box">
            <Rating value={church.rating} count={church.reviewCount} size="md" />
            <span>{completed.length} encontros realizados</span>
          </div>
        </div>
        <div className="profile-hero__stats">
          <div><strong>{church.serviceTimes.length}</strong><span>cultos por semana</span></div>
          <div><strong>{completed.length}</strong><span>músicos recebidos</span></div>
          <div><strong>{reviews.length}</strong><span>avaliações</span></div>
          <div><strong>{completion}%</strong><span>perfil completo</span></div>
        </div>
      </section>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Sobre a nossa casa</h3><p>A história e o coração da comunidade.</p></div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil size={13} /> Editar</Button>
            </div>
            <p className="profile-bio">
              {church.description || 'Conte aos músicos sobre a sua comunidade, o seu ministério de louvor e o que vocês valorizam em uma parceria.'}
            </p>
            <div className="church-info-grid">
              <div className="church-info">
                <span className="church-info__icon"><MapPin size={16} /></span>
                <div><strong>Endereço</strong><span>{church.address || 'Não informado'}</span><span>{church.neighborhood} · {church.city}, {church.state}</span></div>
              </div>
              <div className="church-info">
                <span className="church-info__icon"><ChurchIcon size={16} /></span>
                <div><strong>Denominação</strong><span>{church.denomination}</span><span>{church.unit || 'Unidade principal'}</span></div>
              </div>
            </div>
          </section>

          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Horários dos cultos</h3><p>Quando a sua comunidade se encontra.</p></div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil size={13} /> Editar</Button>
            </div>
            <div className="service-list">
              {church.serviceTimes.length === 0 ? (
                <p className="muted-note">Cadastre os horários para ajudar os músicos.</p>
              ) : (
                church.serviceTimes.map((service) => (
                  <div className="service-item" key={`${service.day}-${service.time}`}>
                    <span className="service-item__icon"><CalendarDays size={14} /></span>
                    <strong>{service.day}</strong>
                    <span>{service.time}</span>
                    <Badge tone="neutral">Culto</Badge>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="panel panel--flat" id="avaliacoes">
            <div className="panel__head">
              <div><h3>Histórico de avaliações</h3><p>O que os músicos dizem sobre servir aqui.</p></div>
              <Badge tone="gold">{church.reviewCount} avaliações</Badge>
            </div>
            <div className="reviews-summary">
              <div className="reviews-summary__score">
                <strong>{church.rating.toFixed(1)}</strong>
                <Rating value={church.rating} size="md" />
                <span>de 5 estrelas</span>
              </div>
              <div className="reviews-summary__bars">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews.filter((review) => Math.round(review.rating) === star).length;
                  return (
                    <div className="rating-bar" key={star}>
                      <span>{star}</span><Star size={10} fill="currentColor" />
                      <div><i style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} /></div>
                      <small>{count}</small>
                    </div>
                  );
                })}
              </div>
            </div>
            {reviews.length === 0 ? (
              <p className="muted-note">Sua primeira avaliação chegará após o próximo encontro.</p>
            ) : (
              <div className="review-list review-list--profile">
                {reviews.map((review) => {
                  const author = getMusicianById(review.authorId);
                  return (
                    <article className="review-row" key={review.id}>
                      <Avatar src={author?.photoUrl} name={author?.name ?? 'Músico'} size="md" verified />
                      <div>
                        <div className="review-row__top">
                          <div>
                            <strong>{author?.name ?? 'Músico'}</strong>
                            <span>{author?.instruments.join(' · ')} · {formatDateBR(review.createdAt.slice(0, 10))}</span>
                          </div>
                          <Rating value={review.rating} />
                        </div>
                        <p>“{review.comment}”</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="profile-side">
          <section className="panel panel--flat">
            <div className="panel__head panel__head--tight">
              <h3>Completude do perfil</h3>
              <strong className="profile-completion-value">{completion}%</strong>
            </div>
            <Progress value={completion} />
            <ul className="check-list">
              <li className={checks[0] ? 'is-done' : ''}><span>{checks[0] && <Check size={10} />}</span> Foto da fachada</li>
              <li className={checks[1] ? 'is-done' : ''}><span>{checks[1] && <Check size={10} />}</span> Descrição da igreja</li>
              <li className={checks[2] ? 'is-done' : ''}><span>{checks[2] && <Check size={10} />}</span> Endereço completo</li>
              <li className={checks[3] ? 'is-done' : ''}><span>{checks[3] && <Check size={10} />}</span> Horários dos cultos</li>
              <li className={checks[4] ? 'is-done' : ''}><span>{checks[4] && <Check size={10} />}</span> Denominação</li>
              <li className={checks[5] ? 'is-done' : ''}><span>{checks[5] && <Check size={10} />}</span> Primeira avaliação</li>
            </ul>
          </section>

          <section className="panel panel--flat">
            <div className="panel__head panel__head--tight">
              <h3>Privacidade do endereço</h3>
              <ShieldCheck size={16} className="text-green" />
            </div>
            <p className="muted-note">
              O endereço completo aparece apenas para músicos com convites confirmados. Na busca pública,
              mostramos somente bairro e cidade.
            </p>
            <div className="privacy-mini">
              <Lock size={13} /> Dados mínimos por padrão
            </div>
          </section>

          <section className="contact-invite-card">
            <span className="contact-invite-card__icon"><Users size={17} /></span>
            <h3>Chame a sua equipe.</h3>
            <p>Encontre músicos disponíveis para o próximo culto.</p>
            <a href="#/app/igreja/buscar" className="btn btn--primary btn--sm btn--block">
              Buscar músicos <ArrowUpRight size={13} />
            </a>
          </section>

          <section className="ad-slot ad-slot--cream">
            <span className="ad-slot__label">Patrocinado · Casa da Música</span>
            <div className="ad-slot__art"><Music2 size={24} /></div>
            <h4>Equipamentos para o seu ministério.</h4>
            <p>Condições especiais para igrejas parceiras.</p>
            <a href="https://example.com" target="_blank" rel="noreferrer">Conhecer <ArrowUpRight size={12} /></a>
          </section>
        </aside>
      </div>

      <ChurchProfileEditor open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}
