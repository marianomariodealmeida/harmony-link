import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  Clipboard,
  Download,
  Gift,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import type { Voucher, VoucherAudience } from '../../../types';
import { cn, formatDateBR, timeAgo } from '../../../lib/utils';
import { Badge, Button, EmptyState, Field, Input, Select, Textarea, Tabs } from '../../../components/ui';

const audienceLabel: Record<VoucherAudience, string> = {
  both: 'Músico ou igreja',
  musician: 'Músico',
  church: 'Igreja',
};

type StatusTab = 'all' | 'active' | 'redeemed' | 'expired';

export default function AdminVouchers() {
  const { db, generateVouchers, addToast } = useApp();
  const [quantity, setQuantity] = useState(5);
  const [audience, setAudience] = useState<VoucherAudience>('both');
  const [campaign, setCampaign] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(60);
  const [notes, setNotes] = useState('');
  const [created, setCreated] = useState<Voucher[]>([]);
  const [tab, setTab] = useState<StatusTab>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const vouchers = useMemo(
    () =>
      [...db.vouchers]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .filter((voucher) => (tab === 'all' ? true : voucher.status === tab))
        .filter((voucher) => {
          const user = db.accounts.find((account) => account.user.id === voucher.redeemedBy)?.user;
          return `${voucher.code} ${voucher.campaign ?? ''} ${user?.name ?? ''} ${user?.email ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase());
        }),
    [db.accounts, db.vouchers, query, tab],
  );

  const stats = {
    total: db.vouchers.length,
    active: db.vouchers.filter((voucher) => voucher.status === 'active').length,
    redeemed: db.vouchers.filter((voucher) => voucher.status === 'redeemed').length,
    expired: db.vouchers.filter((voucher) => voucher.status === 'expired').length,
  };
  const conversion = stats.redeemed + stats.active > 0 ? Math.round((stats.redeemed / (stats.redeemed + stats.active)) * 100) : 0;

  function copy(code: string) {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopied(code);
    window.setTimeout(() => setCopied(null), 1800);
    addToast({ title: 'Código copiado', description: code, tone: 'success' });
  }

  async function handleGenerate(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    if (!campaign.trim()) {
      setFormError('Dê um nome à campanha para facilitar o rastreio.');
      return;
    }
    try {
      const result = await generateVouchers({
        quantity,
        audience,
        campaign,
        expiresInDays,
        notes,
      });
      setCreated(result);
      setCampaign('');
      setNotes('');
      addToast({ title: 'Cortesias geradas', description: 'Cada código concede 3 meses de Premium.', tone: 'success' });
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Não foi possível gerar os vouchers.');
    }
  }

  function exportCsv() {
    const header = 'codigo,publico,campanha,status,criado_em,expira_em,resgatado_por,resgatado_em';
    const rows = vouchers.map((voucher) => {
      const user = db.accounts.find((account) => account.user.id === voucher.redeemedBy)?.user;
      return [
        voucher.code,
        audienceLabel[voucher.audience],
        voucher.campaign ?? '',
        voucher.status,
        voucher.createdAt,
        voucher.expiresAt ?? '',
        user?.email ?? '',
        voucher.redeemedAt ?? '',
      ].map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'harmony-link-vouchers.csv';
    link.click();
    URL.revokeObjectURL(url);
    addToast({ title: 'Relatório exportado', description: 'O CSV está pronto para a sua planilha.', tone: 'success' });
  }

  return (
    <div className="page-stack admin-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Backoffice · Cortesias</p>
          <h2>Vouchers que abrem <em>portas.</em></h2>
          <p className="page-head__lead">
            Gere códigos de cortesia com 3 meses de Premium e acompanhe cada resgate em tempo real.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download size={15} /> Exportar CSV
        </Button>
      </div>

      <div className="admin-voucher-stats">
        <div><span className="voucher-stat__icon"><Ticket size={16} /></span><div><strong>{stats.total}</strong><span>códigos criados</span></div></div>
        <div><span className="voucher-stat__icon is-green"><Check size={16} /></span><div><strong>{stats.active}</strong><span>prontos para uso</span></div></div>
        <div><span className="voucher-stat__icon is-gold"><Gift size={16} /></span><div><strong>{stats.redeemed}</strong><span>já resgatados</span></div></div>
        <div><span className="voucher-stat__icon is-muted"><Users size={16} /></span><div><strong>{conversion}%</strong><span>taxa de resgate</span></div></div>
      </div>

      <div className="voucher-workspace">
        <section className="generator-card">
          <div className="generator-card__head">
            <span className="generator-card__icon"><Sparkles size={20} /></span>
            <div>
              <h3>Gerador de vouchers</h3>
              <p>Cortesia exclusiva de 3 meses de acesso Premium.</p>
            </div>
            <Badge tone="gold">Admin</Badge>
          </div>

          <form onSubmit={handleGenerate} className="generator-form">
            <div className="form-grid">
              <Field label="Quantidade" hint="De 1 a 25 códigos por lote.">
                <Input
                  type="number"
                  min={1}
                  max={25}
                  value={quantity}
                  onChange={(event) => setQuantity(Math.min(25, Math.max(1, Number(event.target.value) || 1)))}
                />
              </Field>
              <Field label="Válido para">
                <Select value={audience} onChange={(event) => setAudience(event.target.value as VoucherAudience)}>
                  <option value="both">Músico ou igreja</option>
                  <option value="musician">Somente músico</option>
                  <option value="church">Somente igreja</option>
                </Select>
              </Field>
            </div>
            <Field label="Nome da campanha">
              <Input
                value={campaign}
                onChange={(event) => setCampaign(event.target.value)}
                placeholder="Ex.: Embaixadores Harmony 2026"
              />
            </Field>
            <div className="form-grid">
              <Field label="Validade do código">
                <Select value={expiresInDays} onChange={(event) => setExpiresInDays(Number(event.target.value))}>
                  <option value={30}>30 dias para resgatar</option>
                  <option value={60}>60 dias para resgatar</option>
                  <option value={90}>90 dias para resgatar</option>
                  <option value={180}>180 dias para resgatar</option>
                </Select>
              </Field>
              <Field label="Benefício">
                <div className="fixed-benefit"><Gift size={14} /> 3 meses de Premium</div>
              </Field>
            </div>
            <Field label="Observações internas" optional>
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Ex.: entregar aos líderes presentes na conferência..."
                maxLength={300}
              />
            </Field>
            {formError && <p className="form-alert">{formError}</p>}
            <Button type="submit" variant="gold" block>
              <Gift size={16} /> Gerar {quantity} {quantity === 1 ? 'voucher' : 'vouchers'}
            </Button>
            <p className="generator-note">
              Cada código é único e só pode ser resgatado uma vez. O rastreio mostra quem utilizou e quando.
            </p>
          </form>

          {created.length > 0 && (
            <div className="generated-box">
              <div className="generated-box__head">
                <strong>Últimos códigos gerados</strong>
                <button type="button" onClick={() => copy(created.map((voucher) => voucher.code).join('\n'))}>
                  <Clipboard size={13} /> Copiar todos
                </button>
              </div>
              <div className="generated-codes">
                {created.map((voucher) => (
                  <button type="button" key={voucher.id} onClick={() => copy(voucher.code)}>
                    <code>{voucher.code}</code>
                    {copied === voucher.code ? <Check size={12} /> : <Clipboard size={12} />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="vouchers-table-card">
          <div className="vouchers-table-card__head">
            <div><h3>Histórico de vouchers</h3><p>Rastreie status, campanha e quem resgatou.</p></div>
            <div className="table-search">
              <Search size={14} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar código ou pessoa..." />
            </div>
          </div>

          <div className="voucher-tabs">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: 'all', label: 'Todos', count: stats.total },
                { value: 'active', label: 'Ativos', count: stats.active },
                { value: 'redeemed', label: 'Resgatados', count: stats.redeemed },
                { value: 'expired', label: 'Expirados', count: stats.expired },
              ]}
            />
          </div>

          {vouchers.length === 0 ? (
            <EmptyState
              compact
              icon={<Ticket size={20} />}
              title="Nenhum voucher encontrado"
              description="Ajuste a busca ou gere uma nova campanha de cortesia."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table voucher-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Público</th>
                    <th>Status</th>
                    <th>Resgatado por</th>
                    <th>Criado</th>
                    <th>Expira</th>
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {vouchers.map((voucher) => {
                    const redeemedBy = db.accounts.find((account) => account.user.id === voucher.redeemedBy)?.user;
                    return (
                      <tr key={voucher.id}>
                        <td>
                          <code className="table-code">{voucher.code}</code>
                          <small>{voucher.campaign}</small>
                        </td>
                        <td><Badge tone="soft">{audienceLabel[voucher.audience]}</Badge></td>
                        <td>
                          <Badge tone={voucher.status === 'active' ? 'success' : voucher.status === 'redeemed' ? 'neutral' : 'danger'} dot>
                            {voucher.status === 'active' ? 'Ativo' : voucher.status === 'redeemed' ? 'Resgatado' : 'Expirado'}
                          </Badge>
                        </td>
                        <td>
                          {redeemedBy ? (
                            <div className="table-user">
                              <strong>{redeemedBy.name}</strong>
                              <span>{redeemedBy.email}</span>
                              {voucher.redeemedAt && <small>{timeAgo(voucher.redeemedAt)}</small>}
                            </div>
                          ) : (
                            <span className="table-muted">—</span>
                          )}
                        </td>
                        <td><span className="table-date">{formatDateBR(voucher.createdAt.slice(0, 10))}</span></td>
                        <td>
                          <span className="table-date">
                            {voucher.expiresAt ? formatDateBR(voucher.expiresAt.slice(0, 10)) : 'Sem prazo'}
                          </span>
                        </td>
                        <td>
                          <button type="button" className="copy-code" onClick={() => copy(voucher.code)} aria-label="Copiar código">
                            {copied === voucher.code ? <Check size={13} /> : <Clipboard size={13} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="vouchers-table-card__foot">
            <ChevronDown size={13} />
            <span>{vouchers.length} de {db.vouchers.length} vouchers exibidos</span>
          </div>
        </section>
      </div>
    </div>
  );
}
