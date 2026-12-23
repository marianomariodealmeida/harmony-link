import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Gift,
  Music2,
  Plus,
  Ticket,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { formatBRL, formatDateBR, isPremiumActive, timeAgo } from '../../../lib/utils';
import { Avatar, Badge, Button, PremiumBadge, Stat } from '../../../components/ui';

export default function AdminDashboard() {
  const { db } = useApp();
  const paidBookings = db.bookings.filter((booking) => booking.paymentStatus === 'paid');
  const gmv = paidBookings.reduce((sum, booking) => sum + booking.feeCents, 0);
  const revenue = paidBookings.reduce((sum, booking) => sum + booking.platformFeeCents, 0);
  const premiumUsers = db.accounts.filter((account) => isPremiumActive(account.user));
  const activeVouchers = db.vouchers.filter((voucher) => voucher.status === 'active');
  const redeemedVouchers = db.vouchers.filter((voucher) => voucher.status === 'redeemed');
  const recentVouchers = [...db.vouchers].slice(0, 4);
  const recentBookings = [...db.bookings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const monthBars = [34, 48, 42, 61, 70, 58, 82, 76, 92, 88, 100, 96];
  const monthLabels = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  return (
    <div className="page-stack admin-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Backoffice Harmony Conecta</p>
          <h2>Visão geral da <em>comunidade.</em></h2>
          <p className="page-head__lead">
            Acompanhe o crescimento, as cortesias e a saúde financeira da plataforma.
          </p>
        </div>
        <div className="page-head__actions">
          <Badge tone="success" dot>Operação saudável</Badge>
          <Link to="/app/admin/vouchers" className="btn btn--primary">
            <Plus size={15} /> Gerar vouchers
          </Link>
        </div>
      </div>

      <div className="stats-grid stats-grid--four">
        <Stat label="GMV protegido" value={formatBRL(gmv)} icon={<Wallet size={16} />} trend="Volume transacionado na demonstração" />
        <Stat label="Receita de intermediação" value={formatBRL(revenue)} icon={<TrendingUp size={16} />} trend="Taxa de 8% por evento" />
        <Stat label="Pessoas na comunidade" value={db.accounts.length + db.musicians.length - 2} icon={<Users size={16} />} trend={`${db.musicians.length} músicos · ${db.churches.length} igrejas`} />
        <Stat label="Vouchers ativos" value={activeVouchers.length} icon={<Ticket size={16} />} trend={`${redeemedVouchers.length} resgatados em cortesia`} />
      </div>

      <div className="admin-grid">
        <section className="panel admin-chart-card">
          <div className="panel__head">
            <div><h3>Crescimento da comunidade</h3><p>Novos encontros nos últimos 12 meses.</p></div>
            <Badge tone="success"><TrendingUp size={11} /> +18,4%</Badge>
          </div>
          <div className="chart">
            <div className="chart__grid">
              {[100, 75, 50, 25].map((line) => <span key={line} style={{ bottom: `${line}%` }} />)}
            </div>
            <div className="chart__bars">
              {monthBars.map((height, index) => (
                <div className="chart__bar-wrap" key={monthLabels[index]}>
                  <div className="chart__bar" style={{ height: `${height}%` }}>
                    <span />
                  </div>
                  <small>{monthLabels[index]}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="chart__legend">
            <span><i className="dot dot--open" /> Encontros realizados</span>
            <span className="chart__legend-value">{db.bookings.filter((booking) => booking.status === 'completed').length} concluídos</span>
          </div>
        </section>

        <section className="panel admin-vouchers-card">
          <div className="panel__head">
            <div><h3>Vouchers recentes</h3><p>Cortesias de 3 meses Premium.</p></div>
            <Link to="/app/admin/vouchers" className="text-link">Ver todos</Link>
          </div>
          <div className="admin-voucher-list">
            {recentVouchers.map((voucher) => {
              const redeemedBy = db.accounts.find((account) => account.user.id === voucher.redeemedBy)?.user;
              return (
                <div className="admin-voucher-row" key={voucher.id}>
                  <span className={`admin-voucher-row__icon ${voucher.status === 'redeemed' ? 'is-redeemed' : ''}`}>
                    <Gift size={14} />
                  </span>
                  <div>
                    <code>{voucher.code}</code>
                    <span>
                      {voucher.status === 'redeemed'
                        ? `Resgatado por ${redeemedBy?.name ?? 'usuário'}`
                        : voucher.audience === 'both' ? 'Músico ou igreja' : voucher.audience === 'musician' ? 'Músico' : 'Igreja'}
                    </span>
                  </div>
                  <Badge tone={voucher.status === 'active' ? 'success' : voucher.status === 'redeemed' ? 'neutral' : 'danger'}>
                    {voucher.status === 'active' ? 'Ativo' : voucher.status === 'redeemed' ? 'Resgatado' : 'Expirado'}
                  </Badge>
                </div>
              );
            })}
          </div>
          <Link to="/app/admin/vouchers" className="btn btn--outline btn--sm btn--block">
            <Ticket size={14} /> Gerenciar cortesias
          </Link>
        </section>
      </div>

      <div className="admin-grid admin-grid--equal">
        <section className="panel">
          <div className="panel__head">
            <div><h3>Movimentações recentes</h3><p>Últimos encontros da plataforma.</p></div>
            <Link to="/app/admin/financeiro" className="text-link">Financeiro</Link>
          </div>
          <div className="admin-activity">
            {recentBookings.map((booking) => {
              const musician = db.musicians.find((item) => item.id === booking.musicianId);
              const church = db.churches.find((item) => item.id === booking.churchId);
              return (
                <div className="admin-activity__row" key={booking.id}>
                  <Avatar src={musician?.photoUrl} name={musician?.name ?? 'Músico'} size="sm" />
                  <div>
                    <strong>{musician?.name} <span>·</span> {church?.name}</strong>
                    <span>{formatDateBR(booking.date)} · {timeAgo(booking.createdAt)}</span>
                  </div>
                  <div className="admin-activity__value">
                    <strong>{formatBRL(booking.feeCents)}</strong>
                    <Badge tone={booking.paymentStatus === 'paid' ? 'success' : booking.status === 'pending' ? 'warning' : 'neutral'}>
                      {booking.paymentStatus === 'paid' ? 'Pago' : booking.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <div><h3>Saúde do ecossistema</h3><p>Indicadores do produto.</p></div>
            <Badge tone="gold">Ao vivo</Badge>
          </div>
          <div className="health-list">
            <div className="health-item">
              <div><span><Music2 size={14} /> Perfis de músicos</span><strong>{db.musicians.length}</strong></div>
              <div className="health-bar"><span style={{ width: '82%' }} /></div>
            </div>
            <div className="health-item">
              <div><span><Building2 size={14} /> Igrejas ativas</span><strong>{db.churches.length}</strong></div>
              <div className="health-bar"><span style={{ width: '58%' }} /></div>
            </div>
            <div className="health-item">
              <div><span><CalendarDays size={14} /> Convites respondidos</span><strong>89%</strong></div>
              <div className="health-bar"><span style={{ width: '89%' }} /></div>
            </div>
            <div className="health-item">
              <div><span><PremiumBadge>Premium</PremiumBadge> Assinantes ativos</span><strong>{premiumUsers.length}</strong></div>
              <div className="health-bar"><span style={{ width: '44%' }} /></div>
            </div>
          </div>
          <div className="admin-note">
            <CheckCircle2 size={14} />
            <span>Nenhuma ocorrência crítica de segurança ou privacidade nas últimas 24h.</span>
          </div>
        </section>
      </div>

      <section className="admin-quick">
        <div>
          <span className="admin-quick__icon"><Gift size={18} /></span>
          <div><strong>Campanha de cortesia</strong><p>Gere vouchers de 3 meses para parceiros e embaixadores.</p></div>
        </div>
        <Link to="/app/admin/vouchers" className="btn btn--gold btn--sm">
          Criar vouchers <ArrowRight size={14} />
        </Link>
        <div className="admin-quick__divider" />
        <div>
          <span className="admin-quick__icon"><Users size={18} /></span>
          <div><strong>Base de usuários</strong><p>Consulte perfis, planos e status das contas.</p></div>
        </div>
        <Link to="/app/admin/pessoas" className="btn btn--outline btn--sm">
          Ver pessoas <ArrowUpRight size={14} />
        </Link>
      </section>
    </div>
  );
}
