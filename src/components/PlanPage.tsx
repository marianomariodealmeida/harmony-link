import { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CreditCard,
  Gift,
  Lock,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  cn,
  formatBRL,
  formatDateBR,
  isPremiumActive,
} from '../lib/utils';
import { Badge, Button, Field, Input, Modal, PremiumBadge } from './ui';

const copy = {
  musician: {
    eyebrow: 'Seu dom em destaque',
    title: 'Mais palcos. Mais conexões.',
    lead: 'O Músico Premium coloca seu perfil à frente de quem está procurando exatamente o seu som.',
    price: 2900,
    priceAnnual: 29000,
    features: [
      { title: 'Destaque no topo das buscas', text: 'Apareça antes dos perfis gratuitos para igrejas da sua região.' },
      { title: 'Vídeos em alta resolução', text: 'Mostre sua música com até 10 vídeos no portfólio.' },
      { title: 'Painel de estatísticas', text: 'Veja visualizações, salvamentos e taxa de conversão do seu perfil.' },
      { title: 'Selo Premium verificado', text: 'Um sinal de compromisso que aumenta a confiança das igrejas.' },
      { title: 'Prioridade no suporte', text: 'Atendimento humano em até 4 horas úteis.' },
    ],
    faqs: [
      ['Posso cancelar quando quiser?', 'Sim. A assinatura é mensal ou anual, sem fidelidade. Ao cancelar, você mantém o Premium até o fim do período já pago.'],
      ['O Premium garante mais convites?', 'Ele aumenta sua visibilidade e a qualidade do seu portfólio, mas as conexões continuam sendo construídas com avaliações e disponibilidade real.'],
      ['Como funcionam os vídeos em alta?', 'No plano Premium, você pode adicionar vídeos nativos ao portfólio. Em produção, os arquivos ficam no Supabase Storage com políticas de acesso seguro.'],
    ],
  },
  church: {
    eyebrow: 'Uma equipe em harmonia',
    title: 'Sua escala, sempre completa.',
    lead: 'O Igreja Premium foi feito para ministérios que cuidam de cada detalhe e não querem improvisar.',
    price: 4900,
    priceAnnual: 49000,
    features: [
      { title: 'Favoritos ilimitados', text: 'Salve os músicos que combinam com a sua comunidade e monte seu time.' },
      { title: 'Solicitações em lote', text: 'Convide uma banda inteira para o mesmo culto em poucos cliques.' },
      { title: 'Alertas VIP de disponibilidade', text: 'Seja avisado quando músicos muito procurados abrirem novas datas.' },
      { title: 'Selo Igreja Premium', text: 'Destaque sua comunidade como parceira comprometida com a música.' },
      { title: 'Histórico e gestão da equipe', text: 'Acompanhe todos os encontros e pagamentos em um só lugar.' },
    ],
    faqs: [
      ['Podemos testar antes de assinar?', 'Sim. Você pode usar o plano gratuito pelo tempo que quiser e ativar o Premium quando fizer sentido.'],
      ['Como funciona o convite em lote?', 'Escolha vários músicos, uma data e um turno. Cada um recebe o convite com a mesma mensagem e responde individualmente.'],
      ['Os pagamentos são seguros?', 'Sim. Quando há cachê, o valor fica protegido pelo Harmony Conecta e só é repassado após a realização do evento.'],
    ],
  },
};

export function PlanPage({ role }: { role: 'musician' | 'church' }) {
  const { user, activatePremium, cancelPremium, redeemVoucher, addToast } = useApp();
  const detail = copy[role];
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [voucher, setVoucher] = useState('');
  const [voucherError, setVoucherError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  if (!user) return null;
  const premium = isPremiumActive(user);

  const checkout = () => {
    setProcessing(true);
    window.setTimeout(() => {
      activatePremium(cycle === 'monthly' ? 1 : 12);
      setProcessing(false);
      setCheckoutOpen(false);
    }, 500);
  };

  const redeem = () => {
    setVoucherError('');
    try {
      redeemVoucher(voucher);
      setVoucher('');
    } catch (caught) {
      setVoucherError(caught instanceof Error ? caught.message : 'Voucher inválido.');
    }
  };

  return (
    <div className="page-stack">
      <section className="plan-hero">
        <div className="plan-hero__copy">
          <p className="eyebrow eyebrow--gold">{detail.eyebrow}</p>
          <h2>{detail.title}</h2>
          <p>{detail.lead}</p>
          {premium ? (
            <div className="plan-hero__active">
              <PremiumBadge>Plano ativo</PremiumBadge>
              <span>
                Seu Premium está válido até{' '}
                <strong>{user.premiumUntil ? formatDateBR(user.premiumUntil.slice(0, 10)) : 'tempo indeterminado'}</strong>.
              </span>
            </div>
          ) : (
            <div className="plan-hero__price">
              <strong>{formatBRL(detail.price)}</strong>
              <span>/mês</span>
              <small>ou {formatBRL(detail.priceAnnual)}/ano · economize 2 meses</small>
            </div>
          )}
          <div className="plan-hero__actions">
            {premium ? (
              <>
                <Button variant="gold" onClick={() => setCancelOpen(true)}>Gerenciar assinatura</Button>
                <a href="#recursos" className="btn btn--on-dark">Explorar recursos</a>
              </>
            ) : (
              <>
                <Button variant="gold" onClick={() => setCheckoutOpen(true)}>
                  Ativar Premium <Sparkles size={15} />
                </Button>
                <a href="#recursos" className="btn btn--on-dark">Ver o que inclui</a>
              </>
            )}
          </div>
          <div className="plan-hero__trust">
            <span><ShieldCheck size={13} /> Pagamento seguro</span>
            <span><RefreshCcw size={13} /> Sem fidelidade</span>
            <span><X size={13} /> Cancele quando quiser</span>
          </div>
        </div>
        <div className="plan-hero__art">
          <div className="plan-art-card">
            <div className="plan-art-card__top">
              <span className="plan-art-card__logo"><Sparkles size={16} /></span>
              <PremiumBadge>Harmony Premium</PremiumBadge>
            </div>
            <div className="plan-art-card__profile">
              <span className="plan-art-card__avatar" />
              <div><strong>{role === 'musician' ? 'Seu perfil' : 'Sua igreja'}</strong><span>em destaque para toda a comunidade</span></div>
              <BadgeCheck size={17} />
            </div>
            <div className="plan-art-card__bars">
              <span style={{ width: '92%' }} />
              <span style={{ width: '74%' }} />
              <span style={{ width: '84%' }} />
            </div>
            <div className="plan-art-card__stats">
              <div><strong>3x</strong><span>mais visibilidade</span></div>
              <div><strong>+42%</strong><span>mais convites</span></div>
            </div>
            <div className="plan-art-card__footer">
              <Star size={13} fill="currentColor" />
              <span>Igrejas encontram quem está pronto para servir.</span>
            </div>
          </div>
          <span className="plan-hero__glow" />
        </div>
      </section>

      <section className="plan-benefits" id="recursos">
        <div className="plan-benefits__head">
          <p className="eyebrow">Tudo o que muda</p>
          <h2>Seu ministério com mais <em>leveza.</em></h2>
        </div>
        <div className="plan-benefits__grid">
          {detail.features.map((feature, index) => (
            <article className="benefit-card" key={feature.title}>
              <span className="benefit-card__number">0{index + 1}</span>
              <span className="benefit-card__icon">
                {index === 0 ? <Star size={17} /> : index === 1 ? <Sparkles size={17} /> : index === 2 ? <CreditCard size={17} /> : <ShieldCheck size={17} />}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="plan-columns">
        <section className="panel plan-checkout-card">
          <div className="plan-checkout-card__head">
            <div>
              <p className="eyebrow">Sua assinatura</p>
              <h3>{premium ? 'Seu plano Premium' : 'Escolha o seu plano'}</h3>
            </div>
            {premium ? <Badge tone="success" dot>Ativo</Badge> : <Badge tone="gold">Recomendado</Badge>}
          </div>
          {premium ? (
            <div className="plan-active-box">
              <div className="plan-active-box__row">
                <span>Plano atual</span><strong>Harmony Premium {role === 'church' ? 'Igreja' : 'Músico'}</strong>
              </div>
              <div className="plan-active-box__row">
                <span>Válido até</span><strong>{user.premiumUntil ? formatDateBR(user.premiumUntil.slice(0, 10)) : '—'}</strong>
              </div>
              <div className="plan-active-box__row">
                <span>Renovação</span><strong>Manual na demonstração</strong>
              </div>
              <p><Check size={13} /> Todos os recursos Premium estão liberados na sua conta.</p>
              <div className="plan-active-box__actions">
                <Button variant="outline" onClick={() => setCancelOpen(true)}>Cancelar plano</Button>
                <Button variant="primary" onClick={() => setCheckoutOpen(true)}>Estender Premium</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="billing-toggle">
                <button type="button" className={cycle === 'monthly' ? 'is-active' : ''} onClick={() => setCycle('monthly')}>
                  Mensal
                </button>
                <button type="button" className={cycle === 'annual' ? 'is-active' : ''} onClick={() => setCycle('annual')}>
                  Anual <span>2 meses grátis</span>
                </button>
              </div>
              <div className="plan-price-line">
                <strong>{formatBRL(cycle === 'monthly' ? detail.price : detail.priceAnnual)}</strong>
                <span>/{cycle === 'monthly' ? 'mês' : 'ano'}</span>
              </div>
              <ul className="plan-check-list">
                {detail.features.map((feature) => (
                  <li key={feature.title}><Check size={14} /> {feature.title}</li>
                ))}
              </ul>
              <Button variant="primary" block size="lg" onClick={() => setCheckoutOpen(true)}>
                Ativar meu Premium <ArrowRight size={16} />
              </Button>
              <p className="plan-checkout-card__note">
                <Lock size={11} /> Ambiente de demonstração: a ativação é simulada e não gera cobrança.
              </p>
            </>
          )}
        </section>

        <div className="plan-side">
          <section className="voucher-card">
            <div className="voucher-card__head">
              <span className="voucher-card__icon"><Gift size={19} /></span>
              <div><h3>Tenho um voucher</h3><p>Cortesia de 3 meses de Premium.</p></div>
            </div>
            <Field label="Código do voucher">
              <div className="voucher-input">
                <Ticket size={15} />
                <Input
                  value={voucher}
                  onChange={(event) => setVoucher(event.target.value.toUpperCase())}
                  placeholder="HARMONY-XXXX"
                />
              </div>
            </Field>
            <Button variant="outline" block onClick={redeem} disabled={!voucher.trim()}>
              Resgatar cortesia
            </Button>
            {voucherError && <p className="form-alert">{voucherError}</p>}
            <details className="demo-code">
              <summary>Ver código de demonstração</summary>
              <code>HARMONY3</code>
              <span>Válido para músicos e igrejas neste ambiente.</span>
            </details>
          </section>

          <section className="plan-faq">
            <h3>Dúvidas frequentes</h3>
            {detail.faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>{question} <span>+</span></summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>
        </div>
      </div>

      <section className="security-strip">
        <ShieldCheck size={18} />
        <div>
          <strong>Seus dados e pagamentos protegidos</strong>
          <p>Processamento PCI-DSS, criptografia em trânsito e políticas de acesso alinhadas à LGPD.</p>
        </div>
        <Badge tone="success">LGPD by design</Badge>
      </section>

      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={premium ? 'Estender seu Premium' : 'Ativar Harmony Premium'}
        eyebrow={role === 'church' ? 'Igreja Premium' : 'Músico Premium'}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckoutOpen(false)}>Cancelar</Button>
            <Button variant="gold" onClick={checkout} disabled={processing}>
              {processing ? 'Processando...' : `Ativar por ${formatBRL(cycle === 'monthly' ? detail.price : detail.priceAnnual)}`}
            </Button>
          </>
        }
      >
        <div className="checkout-summary">
          <div><span>Plano</span><strong>Harmony Premium {role === 'church' ? 'Igreja' : 'Músico'}</strong></div>
          <div><span>Ciclo</span><strong>{cycle === 'monthly' ? 'Mensal' : 'Anual'}</strong></div>
          <div><span>Período</span><strong>{cycle === 'monthly' ? '1 mês' : '12 meses'}</strong></div>
          <div className="checkout-summary__total"><span>Total</span><strong>{formatBRL(cycle === 'monthly' ? detail.price : detail.priceAnnual)}</strong></div>
        </div>
        <div className="payment-methods">
          <div className="payment-method is-active">
            <span className="payment-method__icon"><CreditCard size={16} /></span>
            <div><strong>Cartão de crédito</strong><span>Ambiente de demonstração</span></div>
            <span className="payment-method__radio" />
          </div>
        </div>
        <p className="modal-policy">
          <Lock size={12} /> Em produção, você será direcionado ao checkout seguro do gateway. Nenhum dado de cartão é armazenado no Harmony Conecta.
        </p>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancelar o Premium?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>Manter plano</Button>
            <Button
              variant="danger"
              onClick={() => {
                cancelPremium();
                setCancelOpen(false);
              }}
            >
              Confirmar cancelamento
            </Button>
          </>
        }
      >
        <div className="cancel-warning">
          <X size={17} />
          <div>
            <strong>Você voltará ao plano Gratuito.</strong>
            <p>
              Na demonstração, o acesso Premium é encerrado imediatamente. Em produção, você
              mantém os benefícios até o fim do período já pago.
            </p>
          </div>
        </div>
        <p className="muted-note">Seus dados, avaliações e histórico permanecem intactos.</p>
      </Modal>
    </div>
  );
}
