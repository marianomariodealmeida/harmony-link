import { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  CreditCard,
  DollarSign,
  Landmark,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { formatBRL, formatDateBR, isPremiumActive } from '../../../lib/utils';
import { Badge, Button, EmptyState, Stat } from '../../../components/ui';

export default function AdminFinance() {
  const { db, addToast } = useApp();
  const [range, setRange] = useState<'30' | '90' | '365'>('30');
  const paid = db.bookings.filter((booking) => booking.paymentStatus === 'paid');
  const gmv = paid.reduce((sum, booking) => sum + booking.feeCents, 0);
  const fees = paid.reduce((sum, booking) => sum + booking.platformFeeCents, 0);
  const premiumAccounts = db.accounts.filter((account) => isPremiumActive(account.user));
  const mrr = premiumAccounts.reduce((sum, account) => {
    const isChurch = account.user.roles.includes('church') && !account.user.roles.includes('musician');
    return sum + (isChurch ? 4900 : 2900);
  }, 0);
  const sponsorRevenue = 124000;
  const chart = [42, 54, 48, 66, 72, 64, 81, 78, 90, 86, 94, 100];

  const rows = useMemo(
    () =>
      [...db.bookings]
        .filter((booking) => booking.feeCents > 0)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.bookings],
  );

  function exportCsv() {
    const header = 'evento,musico,igreja,data,cache,taxa,status_pagamento';
    const lines = rows.map((booking) => {
      const musician = db.musicians.find((item) => item.id === booking.musicianId)?.name ?? '';
      const church = db.churches.find((item) => item.id === booking.churchId)?.name ?? '';
      return [
        booking.id,
        musician,
        church,
        booking.date,
        (booking.feeCents / 100).toFixed(2),
        (booking.platformFeeCents / 100).toFixed(2),
        booking.paymentStatus,
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'harmony-link-financeiro.csv';
    link.click();
    URL.revokeObjectURL(url);
    addToast({ title: 'Relatório financeiro exportado', tone: 'success' });
  }

  return (
    <div className="page-stack admin-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Backoffice · Financeiro</p>
          <h2>Receita com <em>transparência.</em></h2>
          <p className="page-head__lead">
            Acompanhe o volume protegido, a taxa de intermediação e as assinaturas ativas.
          </p>
        </div>
        <div className="page-head__actions">
          <div className="role-filter">
            {[{ value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }, { value: '365', label: '12 meses' }].map((item) => (
              <button
                key={item.value}
                type="button"
                className={range === item.value ? 'is-active' : ''}
                onClick={() => setRange(item.value as typeof range)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <ArrowDownToLine size={14} /> Exportar
          </Button>
        </div>
      </div>

      <div className="stats-grid stats-grid--four">
        <Stat label="GMV protegido" value={formatBRL(gmv)} icon={<Wallet size={16} />} trend="Cachês processados com segurança" />
        <Stat label="Receita de intermediação" value={formatBRL(fees)} icon={<TrendingUp size={16} />} trend="Taxa de 8% por evento" />
        <Stat label="MRR estimado" value={formatBRL(mrr)} icon={<CreditCard size={16} />} trend={`${premiumAccounts.length} assinantes Premium`} />
        <Stat label="Patrocínios B2B" value={formatBRL(sponsorRevenue)} icon={<Megaphone size={16} />} trend="Receita de mídia nativa" />
      </div>

      <div className="admin-grid admin-grid--finance">
        <section className="panel admin-chart-card">
          <div className="panel__head">
            <div><h3>Receita de intermediação</h3><p>Evolução mensal da taxa de 8%.</p></div>
            <Badge tone="success"><TrendingUp size={11} /> +22,6% no período</Badge>
          </div>
          <div className="finance-total">
            <strong>{formatBRL(fees)}</strong>
            <span>receita acumulada na demonstração</span>
          </div>
          <div className="chart chart--finance">
            <div className="chart__grid">
              {[100, 75, 50, 25].map((line) => <span key={line} style={{ bottom: `${line}%` }} />)}
            </div>
            <div className="chart__bars">
              {chart.map((height, index) => (
                <div className="chart__bar-wrap" key={index}>
                  <div className="chart__bar chart__bar--gold" style={{ height: `${height}%` }}><span /></div>
                  <small>{['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][index]}</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel revenue-sources">
          <div className="panel__head">
            <div><h3>Fontes de receita</h3><p>Modelo sustentável e diversificado.</p></div>
            <Landmark size={17} />
          </div>
          <div className="revenue-source">
            <span className="revenue-source__icon"><Wallet size={16} /></span>
            <div><strong>Intermediação de cachês</strong><span>8% sobre pagamentos protegidos</span></div>
            <strong>{formatBRL(fees)}</strong>
          </div>
          <div className="revenue-source">
            <span className="revenue-source__icon is-gold"><CreditCard size={16} /></span>
            <div><strong>Assinaturas Premium</strong><span>Músicos e igrejas</span></div>
            <strong>{formatBRL(mrr)}</strong>
          </div>
          <div className="revenue-source">
            <span className="revenue-source__icon is-green"><Megaphone size={16} /></span>
            <div><strong>Publicidade B2B</strong><span>Espaços nativos para marcas</span></div>
            <strong>{formatBRL(sponsorRevenue)}</strong>
          </div>
          <div className="revenue-note">
            <ShieldCheck size={14} />
            <span>Receitas de demonstração. Em produção, os valores refletem os webhooks do gateway de pagamento.</span>
          </div>
        </section>
      </div>

      <section className="panel finance-table-panel">
        <div className="panel__head">
          <div><h3>Pagamentos por evento</h3><p>Cachês e taxas retidas pela plataforma.</p></div>
          <Badge tone="soft">{rows.length} eventos com cachê</Badge>
        </div>
        {rows.length === 0 ? (
          <EmptyState compact icon={<DollarSign size={21} />} title="Sem pagamentos ainda" description="Os eventos com cachê aparecerão aqui após o pagamento." />
        ) : (
          <div className="table-wrap">
            <table className="data-table finance-table">
              <thead>
                <tr>
                  <th>Evento</th>
                  <th>Músico</th>
                  <th>Igreja</th>
                  <th>Data</th>
                  <th>Cachê</th>
                  <th>Taxa</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((booking) => {
                  const musician = db.musicians.find((item) => item.id === booking.musicianId);
                  const church = db.churches.find((item) => item.id === booking.churchId);
                  return (
                    <tr key={booking.id}>
                      <td><code className="table-code">#{booking.id.replace(/^b-/, '').slice(0, 8).toUpperCase()}</code></td>
                      <td>{musician?.name}</td>
                      <td>{church?.name}</td>
                      <td><span className="table-date">{formatDateBR(booking.date)}</span></td>
                      <td><strong>{formatBRL(booking.feeCents)}</strong></td>
                      <td><span className="text-green">{formatBRL(booking.platformFeeCents)}</span></td>
                      <td>
                        <Badge tone={booking.paymentStatus === 'paid' ? 'success' : booking.paymentStatus === 'refunded' ? 'danger' : 'warning'}>
                          {booking.paymentStatus === 'paid' ? 'Pago' : booking.paymentStatus === 'refunded' ? 'Devolvido' : 'Pendente'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="finance-foot">
          <ShieldCheck size={13} /> Valores protegidos e conciliados pelo gateway. Repasse ao músico em até 2 dias úteis após o evento.
          <a href="https://stripe.com" target="_blank" rel="noreferrer">Arquitetura de pagamentos <ArrowUpRight size={12} /></a>
        </div>
      </section>
    </div>
  );
}
