import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Heart,
  Instagram,
  Linkedin,
  LockKeyhole,
  Mail,
  MapPin,
  Menu,
  Music2,
  Quote,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ADS } from '../data/seed';
import { formatBRLShort } from '../lib/utils';
import { MusicianCard } from '../components/MusicianCard';
import {
  Avatar,
  Badge,
  Button,
  Logo,
  PremiumBadge,
  Rating,
  ScrollReveal,
  SectionHeading,
  asset,
} from '../components/ui';

const navItems = [
  { label: 'Como funciona', href: '#como-funciona' },
  { label: 'Para músicos', href: '#musicos' },
  { label: 'Para igrejas', href: '#igrejas' },
  { label: 'Planos', href: '#planos' },
];

function LandingNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  return (
    <header className={`landing-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container landing-nav__inner">
        <Link to="/" className="landing-nav__brand" aria-label="Harmony Conecta — início">
          <Logo />
        </Link>
        <nav className="landing-nav__links" aria-label="Navegação principal">
          {navItems.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="landing-nav__actions">
          <Link to="/entrar" className="landing-nav__login">
            Entrar
          </Link>
          <Link to="/criar-conta" className="btn btn--primary btn--sm landing-nav__cta">
            Criar conta <ArrowUpRight size={15} />
          </Link>
          <button
            type="button"
            className="landing-nav__menu"
            aria-label="Abrir menu"
            onClick={onOpenMenu}
          >
            <Menu size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="mobile-menu">
      <div className="mobile-menu__top">
        <Logo />
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar menu">
          <X size={20} />
        </button>
      </div>
      <nav>
        {navItems.map((item, index) => (
          <a key={item.href} href={item.href} onClick={onClose} style={{ animationDelay: `${index * 60}ms` }}>
            {item.label} <ChevronRight size={17} />
          </a>
        ))}
      </nav>
      <div className="mobile-menu__actions">
        <Link to="/entrar" className="btn btn--outline btn--block" onClick={onClose}>
          Entrar
        </Link>
        <Link to="/criar-conta" className="btn btn--primary btn--block" onClick={onClose}>
          Criar minha conta
        </Link>
      </div>
      <p className="mobile-menu__note">Música que conecta propósito.</p>
    </div>
  );
}

function Hero() {
  const { db } = useApp();
  const featured = db.musicians[0];
  return (
    <section className="hero">
      <div className="hero__lines" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="container hero__inner">
        <div className="hero__copy">
          <div className="hero__eyebrow">
            <span className="hero__eyebrow-icon"><Sparkles size={13} /></span>
            A ponte entre música e propósito
          </div>
          <h1>
            Cada culto merece a <em>harmonia</em> certa.
          </h1>
          <p className="hero__lead">
            O Harmony Conecta aproxima músicos disponíveis de igrejas que precisam de arte para
            servir. Encontre, combine e celebre encontros que ficam na memória.
          </p>
          <div className="hero__actions">
            <Link to="/criar-conta" className="btn btn--gold btn--lg">
              Encontrar músicos <ArrowRight size={17} />
            </Link>
            <Link to="/criar-conta?perfil=musico" className="btn btn--outline btn--lg">
              Sou músico <Music2 size={17} />
            </Link>
          </div>
          <div className="hero__trust">
            <div className="avatar-stack">
              {db.musicians.slice(0, 4).map((musician) => (
                <Avatar
                  key={musician.id}
                  src={musician.photoUrl}
                  name={musician.name}
                  size="sm"
                />
              ))}
              <span className="avatar avatar--sm avatar--more">+2k</span>
            </div>
            <div>
              <div className="hero__stars">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star key={index} size={13} fill="currentColor" />
                ))}
                <strong>4,9</strong>
              </div>
              <span>Mais de 2.400 encontros com propósito</span>
            </div>
          </div>
        </div>

        <div className="hero__visual">
          <div className="hero__halo" aria-hidden="true" />
          <div className="hero__photo-wrap">
            <img
              src={asset('images/hero-worship.jpg')}
              alt="Músicos reunidos em um momento de adoração"
              className="hero__photo"
            />
            <div className="hero__photo-shade" />
            <div className="hero__now">
              <span className="live-dot" />
              <span>Domingo, 19h</span>
              <strong>Comunidade da Graça</strong>
            </div>
          </div>

          <div className="floating-card floating-card--profile">
            <div className="floating-card__top">
              <Avatar src={featured.photoUrl} name={featured.name} size="md" verified />
              <div>
                <strong>{featured.name}</strong>
                <span>Vocal · Violão</span>
              </div>
              <PremiumBadge>Top</PremiumBadge>
            </div>
            <div className="floating-card__rating">
              <Rating value={featured.rating} count={featured.reviewCount} />
              <span>Disponível sábado</span>
            </div>
          </div>

          <div className="floating-card floating-card--schedule">
            <div className="schedule-icon">
              <CalendarDays size={20} />
            </div>
            <div>
              <span>Próximo encontro</span>
              <strong>Culto de domingo · 19h</strong>
            </div>
            <span className="schedule-check"><Check size={13} strokeWidth={3} /></span>
          </div>

          <div className="floating-pill">
            <ShieldCheck size={15} />
            Pagamento protegido
          </div>
        </div>
      </div>

      <div className="container hero__proof">
        <span className="hero__proof-label">Comunidades que já fazem parte</span>
        <div className="hero__proof-logos">
          <span>Comunidade da Graça</span>
          <i />
          <span>Batista Central</span>
          <i />
          <span>Nova Vida</span>
          <i />
          <span>Luz do Mundo</span>
          <i />
          <span>Vila Nova</span>
        </div>
      </div>
    </section>
  );
}

const steps = [
  {
    number: '01',
    icon: Search,
    title: 'Encontre a pessoa certa',
    text: 'Filtre por instrumento, estilo, data, avaliação e distância. Veja disponibilidade real antes de convidar.',
  },
  {
    number: '02',
    icon: CalendarDays,
    title: 'Combine sem atrito',
    text: 'Envie o convite com os detalhes do culto. O músico aprova, recusa ou conversa com você pelo app.',
  },
  {
    number: '03',
    icon: CheckCircle2,
    title: 'Viva o encontro',
    text: 'Combinado confirmado, agenda sincronizada e pagamento protegido. Depois, os dois se avaliam.',
  },
];

function HowItWorks() {
  return (
    <section className="section section--cream" id="como-funciona">
      <div className="container">
        <SectionHeading
          eyebrow="Simples por dentro, especial por fora"
          title={
            <>
              Da busca ao <em>amém</em>, sem ruído.
            </>
          }
          description="Cuidamos de cada detalhe para que a única preocupação de quem serve seja a música."
          align="center"
        />
        <div className="steps-grid">
          {steps.map((step, index) => (
            <ScrollReveal key={step.number} className="step-card-wrap">
              <article className="step-card" style={{ transitionDelay: `${index * 70}ms` }}>
                <div className="step-card__top">
                  <span className="step-card__number">{step.number}</span>
                  <span className="step-card__icon"><step.icon size={21} /></span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <span className="step-card__line" />
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductShowcase() {
  const { db } = useApp();
  const [tab, setTab] = useState<'church' | 'musician'>('church');
  return (
    <section className="section showcase" id="igrejas">
      <div className="container">
        <div className="showcase__head">
          <div>
            <p className="eyebrow">Feito para os dois lados do palco</p>
            <h2>
              Um lugar onde a <em>confiança</em> também canta.
            </h2>
          </div>
          <div className="showcase__switch">
            <button
              className={tab === 'church' ? 'is-active' : ''}
              onClick={() => setTab('church')}
              type="button"
            >
              Sou igreja
            </button>
            <button
              className={tab === 'musician' ? 'is-active' : ''}
              onClick={() => setTab('musician')}
              type="button"
            >
              Sou músico
            </button>
          </div>
        </div>

        <div className="showcase__panel">
          {tab === 'church' ? (
            <>
              <div className="showcase__copy">
                <Badge tone="gold">Para igrejas</Badge>
                <h3>Monte a equipe certa, com a segurança que o seu culto pede.</h3>
                <p>
                  Busque por disponibilidade real, salve favoritos e envie convites para uma banda
                  inteira em poucos cliques. Nunca mais uma escala improvisada de última hora.
                </p>
                <ul className="feature-list">
                  <li><CheckCircle2 size={17} /> Filtros por instrumento, data e distância</li>
                  <li><CheckCircle2 size={17} /> Solicitações em lote para montar a banda</li>
                  <li><CheckCircle2 size={17} /> Alertas quando um músico disputado abrir agenda</li>
                  <li><CheckCircle2 size={17} /> Pagamento retido até a realização do evento</li>
                </ul>
                <Link to="/criar-conta" className="btn btn--primary">
                  Encontrar minha equipe <ArrowRight size={16} />
                </Link>
              </div>
              <div className="showcase__mock">
                <div className="mock-window">
                  <div className="mock-window__bar">
                    <span /><span /><span />
                    <div className="mock-window__search"><Search size={12} /> Buscar por instrumento</div>
                  </div>
                  <div className="mock-search-head">
                    <div>
                      <span className="kicker">Boa noite, Comunidade</span>
                      <h4>Encontre o som do seu próximo culto.</h4>
                    </div>
                    <Badge tone="success" dot>6 disponíveis</Badge>
                  </div>
                  <div className="mock-filters">
                    <span>Adoração <ChevronRight size={11} /></span>
                    <span>Domingo, 19h</span>
                    <span>Até 30 km</span>
                    <span>4+ estrelas</span>
                  </div>
                  <div className="mock-cards">
                    {db.musicians.slice(0, 2).map((musician) => (
                      <div className="mock-musician" key={musician.id}>
                        <Avatar src={musician.photoUrl} name={musician.name} size="md" verified />
                        <div>
                          <strong>{musician.name}</strong>
                          <span>{musician.instruments[0]}</span>
                          <Rating value={musician.rating} count={musician.reviewCount} />
                        </div>
                        <span className="mock-musician__match">98%</span>
                      </div>
                    ))}
                  </div>
                  <div className="mock-schedule">
                    <CalendarDays size={16} />
                    <div>
                      <strong>Domingo · 19h</strong>
                      <span>Vila Mariana, São Paulo</span>
                    </div>
                    <span className="mock-schedule__cta">Convidar</span>
                  </div>
                </div>
                <div className="mock-float">
                  <span className="mock-float__icon"><Users size={15} /></span>
                  <div><strong>Banda completa</strong><span>3 convites em 1 clique</span></div>
                  <CheckCircle2 size={16} className="text-green" />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="showcase__copy">
                <Badge tone="navy">Para músicos</Badge>
                <h3>Sua música encontra espaço. Sua agenda, em harmonia.</h3>
                <p>
                  Abra os dias e turnos em que você pode servir, receba convites com contexto e
                  construa uma reputação que fala por você.
                </p>
                <ul className="feature-list">
                  <li><CheckCircle2 size={17} /> Agenda de disponibilidade simples e visual</li>
                  <li><CheckCircle2 size={17} /> Convites com detalhes do culto e cachê</li>
                  <li><CheckCircle2 size={17} /> Portfólio com vídeos, YouTube, Spotify e Instagram</li>
                  <li><CheckCircle2 size={17} /> Avaliações mútuas que geram confiança</li>
                </ul>
                <Link to="/criar-conta?perfil=musico" className="btn btn--primary">
                  Quero fazer parte <ArrowRight size={16} />
                </Link>
              </div>
              <div className="showcase__mock showcase__mock--musician">
                <div className="mock-window">
                  <div className="mock-window__bar">
                    <span /><span /><span />
                    <div className="mock-window__search">Minha agenda</div>
                  </div>
                  <div className="mock-search-head">
                    <div>
                      <span className="kicker">Dezembro de 2026</span>
                      <h4>Olá, Ana. Sua agenda está aberta.</h4>
                    </div>
                    <Badge tone="success" dot>4 datas</Badge>
                  </div>
                  <div className="mini-calendar">
                    {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, index) => (
                      <span key={`${day}-${index}`} className="mini-calendar__day">{day}</span>
                    ))}
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((day) => (
                      <span
                        key={day}
                        className={`mini-calendar__date ${[4, 6, 10, 13].includes(day) ? 'is-open' : ''} ${day === 10 ? 'is-today' : ''}`}
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                  <div className="mock-request">
                    <div className="mock-request__head">
                      <span className="mock-request__icon"><Mail size={14} /></span>
                      <div><strong>Novo convite de agenda</strong><span>há 2 horas</span></div>
                      <Badge tone="warning">Novo</Badge>
                    </div>
                    <p>“Ana, seria uma alegria ter você no nosso culto de domingo...”</p>
                    <div className="mock-request__buttons">
                      <span className="is-primary">Aprovar</span>
                      <span>Conversar</span>
                    </div>
                  </div>
                </div>
                <div className="mock-float mock-float--rating">
                  <div className="mock-float__star"><Star size={15} fill="currentColor" /></div>
                  <div><strong>4,9 de 5</strong><span>32 avaliações</span></div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function FeaturedMusicians() {
  const { db } = useApp();
  return (
    <section className="section section--sand" id="musicos">
      <div className="container">
        <SectionHeading
          eyebrow="Gente que faz acontecer"
          title={
            <>
              Talentos que já estão <em>prontos</em> para servir.
            </>
          }
          description="Perfis reais, históricos verificados e uma comunidade que valoriza o encontro."
          action={
            <Link to="/criar-conta" className="btn btn--outline">
              Explorar todos <ArrowRight size={16} />
            </Link>
          }
        />
        <div className="musicians-grid">
          {db.musicians.slice(0, 3).map((musician, index) => (
            <ScrollReveal key={musician.id} className={`delay-${index}`}>
              <MusicianCard musician={musician} />
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const testimonials = [
  {
    quote:
      'Antes eu mandava mensagem para cinco pessoas e rezava. Hoje abro o Harmony, vejo quem está disponível e fecho a escala no mesmo dia. A paz que isso trouxe para o nosso ministério não tem preço.',
    name: 'Rebeca Nogueira',
    role: 'Líder de louvor · Comunidade da Graça',
    photo: 'images/avatar-ana.jpg',
  },
  {
    quote:
      'Moro em Campinas e toco em igrejas de toda a região. A agenda organizada e o pagamento protegido me deram segurança para viver da música com propósito.',
    name: 'Marcos Vinícius',
    role: 'Baterista · Campinas',
    photo: 'images/avatar-marcos.jpg',
  },
  {
    quote:
      'O que mais me marcou foi a avaliação mútua. A gente constrói reputação com cuidado, e isso muda a forma como as igrejas nos enxergam.',
    name: 'Júlia Ferraz',
    role: 'Pianista · São Paulo',
    photo: 'images/avatar-julia.jpg',
  },
];

function Testimonials() {
  return (
    <section className="section testimonials">
      <div className="container">
        <SectionHeading
          eyebrow="Histórias que soam bem"
          title={
            <>
              A confiança é o nosso <em>tom</em>.
            </>
          }
          align="center"
        />
        <div className="testimonial-grid">
          {testimonials.map((testimonial, index) => (
            <ScrollReveal key={testimonial.name}>
              <figure className={`testimonial ${index === 1 ? 'testimonial--navy' : ''}`}>
                <Quote size={28} className="testimonial__quote" />
                <blockquote>{testimonial.quote}</blockquote>
                <figcaption>
                  <Avatar src={testimonial.photo} name={testimonial.name} size="md" />
                  <div>
                    <strong>{testimonial.name}</strong>
                    <span>{testimonial.role}</span>
                  </div>
                  <div className="testimonial__stars">
                    {Array.from({ length: 5 }).map((_, star) => (
                      <Star key={star} size={11} fill="currentColor" />
                    ))}
                  </div>
                </figcaption>
              </figure>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: 'Gratuito',
    price: 'R$ 0',
    period: 'para sempre',
    description: 'Para começar a fazer parte da comunidade.',
    features: [
      'Busca básica de músicos e igrejas',
      'Agendamentos e calendário',
      'Avaliações mútuas',
      'Portfólio com links e fotos',
    ],
    cta: 'Começar agora',
    highlight: false,
  },
  {
    name: 'Músico Premium',
    price: 'R$ 29',
    period: 'por mês',
    description: 'Para quem quer ser encontrado primeiro.',
    features: [
      'Destaque no topo dos resultados',
      'Vídeos em alta resolução no portfólio',
      'Painel de visualizações e alcance',
      'Selo Premium no perfil',
      'Prioridade no suporte',
    ],
    cta: 'Quero destaque',
    highlight: true,
  },
  {
    name: 'Igreja Premium',
    price: 'R$ 49',
    period: 'por mês',
    description: 'Para uma escala sempre em harmonia.',
    features: [
      'Favoritos ilimitados',
      'Solicitações em lote para bandas',
      'Alertas VIP de disponibilidade',
      'Selo Igreja Premium no perfil',
      'Gestão de equipe e histórico',
    ],
    cta: 'Equipar minha igreja',
    highlight: false,
  },
];

function Pricing() {
  return (
    <section className="section section--cream pricing" id="planos">
      <div className="container">
        <SectionHeading
          eyebrow="Um convite, não uma barreira"
          title={
            <>
              Comece grátis. Cresça no seu <em>tempo</em>.
            </>
          }
          description="Planos pensados com carinho para músicos e igrejas. Sem letras miúdas, sem contratos longos."
          align="center"
        />
        <div className="pricing-grid">
          {plans.map((plan) => (
            <article className={`plan-card ${plan.highlight ? 'plan-card--highlight' : ''}`} key={plan.name}>
              {plan.highlight && <span className="plan-card__flag">Mais escolhido</span>}
              <div className="plan-card__head">
                <span>{plan.name}</span>
                <div>
                  <strong>{plan.price}</strong>
                  <small>{plan.period}</small>
                </div>
                <p>{plan.description}</p>
              </div>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}><Check size={15} /> {feature}</li>
                ))}
              </ul>
              <Link
                to="/criar-conta"
                className={`btn ${plan.highlight ? 'btn--gold' : 'btn--outline'} btn--block`}
              >
                {plan.cta}
              </Link>
            </article>
          ))}
        </div>
        <p className="pricing__note">
          <CircleDollarSign size={15} />
          Quando há cachê, o Harmony Conecta protege o pagamento e retém uma taxa transparente de 8%.
          Você só paga quando o encontro acontece.
        </p>
      </div>
    </section>
  );
}

function AdsSection() {
  return (
    <section className="section ads-section">
      <div className="container">
        <div className="ads-banner">
          <div className="ads-banner__copy">
            <p className="eyebrow eyebrow--gold">Espaços que ecoam</p>
            <h2>Coloque sua marca na <em>trilha</em> de quem faz música.</h2>
            <p>
              Lojas de instrumentos, escolas de música e marcas que acreditam no servir podem
              dialogar com uma comunidade engajada, de forma nativa e respeitosa.
            </p>
            <a href="mailto:parcerias@harmonylink.app" className="btn btn--outline-light">
              Quero ser parceiro <ArrowUpRight size={16} />
            </a>
          </div>
          <div className="ad-cards">
            {ADS.slice(0, 2).map((ad) => (
              <a href={ad.href} className="ad-preview" key={ad.id} target="_blank" rel="noreferrer">
                <span className="ad-preview__tag">Patrocinado</span>
                <div className={`ad-preview__art ad-preview__art--${ad.tone}`}>
                  {ad.tone === 'navy' ? <Music2 size={34} /> : <Sparkles size={34} />}
                </div>
                <div>
                  <small>{ad.sponsor}</small>
                  <strong>{ad.title}</strong>
                  <span>{ad.cta} <ArrowUpRight size={12} /></span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function TrustBand() {
  return (
    <section className="trust-band">
      <div className="container trust-band__inner">
        <div className="trust-band__item">
          <ShieldCheck size={19} />
          <div><strong>Dados protegidos</strong><span>Privacidade desde a concepção</span></div>
        </div>
        <div className="trust-band__item">
          <LockKeyhole size={19} />
          <div><strong>Conformidade LGPD</strong><span>Controle e transparência</span></div>
        </div>
        <div className="trust-band__item">
          <Heart size={19} />
          <div><strong>Feito com propósito</strong><span>Comunidade antes de algoritmo</span></div>
        </div>
        <div className="trust-band__item">
          <Star size={19} />
          <div><strong>Reputação real</strong><span>Avaliações só após o encontro</span></div>
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="final-cta">
      <div className="container">
        <div className="final-cta__inner">
          <div className="final-cta__ornament" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="eyebrow eyebrow--gold">Sua próxima nota começa aqui</p>
          <h2>
            Quando a música encontra propósito,<br /> algo <em>eterno</em> acontece.
          </h2>
          <p>
            Junte-se a músicos e igrejas que escolheram fazer arte com cuidado, confiança e
            generosidade.
          </p>
          <div className="final-cta__actions">
            <Link to="/criar-conta" className="btn btn--gold btn--lg">
              Criar minha conta <ArrowRight size={17} />
            </Link>
            <Link to="/entrar" className="btn btn--outline-light btn--lg">
              Já tenho conta
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo light />
            <p>
              Música que conecta propósito. A ponte entre quem serve com arte e quem precisa de
              arte para servir.
            </p>
            <div className="footer__social">
              <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer"><Instagram size={17} /></a>
              <a href="https://youtube.com" aria-label="YouTube" target="_blank" rel="noreferrer"><Youtube size={17} /></a>
              <a href="https://linkedin.com" aria-label="LinkedIn" target="_blank" rel="noreferrer"><Linkedin size={17} /></a>
            </div>
          </div>
          <div className="footer__column">
            <strong>Produto</strong>
            <a href="#como-funciona">Como funciona</a>
            <a href="#musicos">Para músicos</a>
            <a href="#igrejas">Para igrejas</a>
            <a href="#planos">Planos</a>
          </div>
          <div className="footer__column">
            <strong>Harmony Conecta</strong>
            <Link to="/sobre">Sobre nós</Link>
            <Link to="/seguranca">Segurança</Link>
            <a href="mailto:parcerias@harmonylink.app">Parcerias</a>
            <a href="mailto:oi@harmonylink.app">Contato</a>
          </div>
          <div className="footer__column">
            <strong>Privacidade</strong>
            <Link to="/privacidade">Política de Privacidade</Link>
            <Link to="/termos">Termos de Uso</Link>
            <Link to="/seguranca">LGPD e seus direitos</Link>
            <a href="mailto:privacidade@harmonylink.app">DPO</a>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} Harmony Conecta. Feito com fé e boa música.</span>
          <span>Brasil · Português (BR)</span>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="landing">
      <LandingNav onOpenMenu={() => setMenuOpen(true)} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main>
        <Hero />
        <HowItWorks />
        <ProductShowcase />
        <FeaturedMusicians />
        <Testimonials />
        <Pricing />
        <AdsSection />
        <TrustBand />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
