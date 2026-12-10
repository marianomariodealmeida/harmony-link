import { useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  Mail,
  MapPin,
  Search,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { User } from '../../../types';
import { cn, formatDateBR, isPremiumActive } from '../../../lib/utils';
import { Avatar, Badge, EmptyState, Modal, PremiumBadge, Stat } from '../../../components/ui';

export default function AdminPeople() {
  const { db } = useApp();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'all' | 'musician' | 'church' | 'premium'>('all');
  const [selected, setSelected] = useState<User | null>(null);

  const people = useMemo(
    () =>
      db.accounts.map((account) => {
        const musician = db.musicians.find((item) => item.userId === account.user.id);
        const church = db.churches.find((item) => item.userId === account.user.id);
        const bookings = db.bookings.filter(
          (booking) => booking.musicianId === musician?.id || booking.churchId === church?.id,
        );
        return { user: account.user, musician, church, bookings };
      }),
    [db.accounts, db.bookings, db.churches, db.musicians],
  );

  const filtered = people
    .filter((person) => {
      const matchesQuery = `${person.user.name} ${person.user.email} ${person.user.city}`
        .toLowerCase()
        .includes(query.toLowerCase());
      if (!matchesQuery) return false;
      if (role === 'premium') return isPremiumActive(person.user);
      if (role === 'musician') return person.user.roles.includes('musician');
      if (role === 'church') return person.user.roles.includes('church');
      return true;
    })
    .sort((a, b) => new Date(b.user.createdAt).getTime() - new Date(a.user.createdAt).getTime());

  const premiumCount = people.filter((person) => isPremiumActive(person.user)).length;
  const musicianCount = people.filter((person) => person.user.roles.includes('musician')).length;
  const churchCount = people.filter((person) => person.user.roles.includes('church')).length;

  return (
    <div className="page-stack admin-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Backoffice · Pessoas</p>
          <h2>Quem faz a <em>comunidade.</em></h2>
          <p className="page-head__lead">
            Consulte perfis, planos e vínculos. Dados sensíveis são minimizados e o acesso é
            restrito à equipe autorizada.
          </p>
        </div>
        <Badge tone="neutral"><Shield size={12} /> Acesso administrativo</Badge>
      </div>

      <div className="stats-grid stats-grid--four">
        <Stat label="Pessoas cadastradas" value={db.accounts.length} icon={<Users size={16} />} />
        <Stat label="Músicos" value={musicianCount} icon={<Sparkles size={16} />} />
        <Stat label="Igrejas" value={churchCount} icon={<Building2 size={16} />} />
        <Stat label="Assinantes Premium" value={premiumCount} icon={<PremiumBadge>P</PremiumBadge>} />
      </div>

      <section className="panel people-panel">
        <div className="people-toolbar">
          <div className="table-search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome, e-mail ou cidade..." />
          </div>
          <div className="role-filter">
            {[
              { value: 'all', label: 'Todos' },
              { value: 'musician', label: 'Músicos' },
              { value: 'church', label: 'Igrejas' },
              { value: 'premium', label: 'Premium' },
            ].map((item) => (
              <button
                type="button"
                key={item.value}
                className={cn(role === item.value && 'is-active')}
                onClick={() => setRole(item.value as typeof role)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<Users size={21} />} title="Nenhuma pessoa encontrada" description="Tente outra busca ou remova os filtros." />
        ) : (
          <div className="table-wrap">
            <table className="data-table people-table">
              <thead>
                <tr>
                  <th>Pessoa</th>
                  <th>Perfil</th>
                  <th>Localização</th>
                  <th>Plano</th>
                  <th>Encontros</th>
                  <th>Desde</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((person) => (
                  <tr key={person.user.id}>
                    <td>
                      <div className="table-person">
                        <Avatar src={person.user.avatarUrl} name={person.user.name} size="sm" />
                        <div><strong>{person.user.name}</strong><span>{person.user.email}</span></div>
                      </div>
                    </td>
                    <td>
                      <div className="role-badges">
                        {person.user.roles.includes('admin') && <Badge tone="navy">Admin</Badge>}
                        {person.user.roles.includes('musician') && <Badge tone="soft">Músico</Badge>}
                        {person.user.roles.includes('church') && <Badge tone="soft">Igreja</Badge>}
                      </div>
                    </td>
                    <td><span className="table-date">{person.user.city}, {person.user.state}</span></td>
                    <td>
                      {isPremiumActive(person.user) ? (
                        <PremiumBadge>Premium</PremiumBadge>
                      ) : (
                        <Badge tone="neutral">Gratuito</Badge>
                      )}
                    </td>
                    <td><span className="table-date">{person.bookings.length}</span></td>
                    <td><span className="table-date">{formatDateBR(person.user.createdAt.slice(0, 10))}</span></td>
                    <td>
                      <button type="button" className="copy-code" onClick={() => setSelected(person.user)} aria-label="Ver detalhes">
                        <Search size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name ?? 'Pessoa'} eyebrow="Detalhes da conta" size="sm">
        {selected && (
          <div className="person-detail">
            <div className="person-detail__head">
              <Avatar src={selected.avatarUrl} name={selected.name} size="lg" />
              <div>
                <strong>{selected.name}</strong>
                <span>{selected.email}</span>
                <div className="role-badges">
                  {selected.roles.map((item) => <Badge key={item} tone="soft">{item}</Badge>)}
                  {isPremiumActive(selected) && <PremiumBadge>Premium</PremiumBadge>}
                </div>
              </div>
            </div>
            <div className="person-detail__rows">
              <div><span><Mail size={13} /> E-mail</span><strong>{selected.email}</strong></div>
              <div><span><MapPin size={13} /> Localização</span><strong>{selected.city || 'Não informada'}, {selected.state || '—'}</strong></div>
              <div><span><CalendarDays size={13} /> Conta criada</span><strong>{formatDateBR(selected.createdAt.slice(0, 10))}</strong></div>
              <div><span><Shield size={13} /> Consentimento LGPD</span><strong>{selected.lgpdConsentAt ? 'Registrado' : 'Pendente'}</strong></div>
              <div><span><Sparkles size={13} /> Marketing</span><strong>{selected.marketingOptIn ? 'Opt-in' : 'Opt-out'}</strong></div>
            </div>
            <p className="modal-policy">Dados pessoais exibidos apenas para fins operacionais. Toda consulta administrativa deve seguir a política interna de acesso.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
