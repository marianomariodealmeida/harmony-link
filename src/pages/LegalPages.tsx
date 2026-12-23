import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Logo, Badge } from '../components/ui';

function StaticHeader() {
  return (
    <header className="legal-nav">
      <div className="container legal-nav__inner">
        <Link to="/"><Logo /></Link>
        <div>
          <Link to="/">Início</Link>
          <Link to="/entrar">Entrar</Link>
          <Link to="/criar-conta" className="btn btn--primary btn--sm">Criar conta</Link>
        </div>
      </div>
    </header>
  );
}

function LegalShell({
  eyebrow,
  title,
  description,
  updated,
  sections,
  intro,
  aside,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: string;
  updated: string;
  sections: Array<{ id: string; title: string; content: React.ReactNode }>;
  intro?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="legal-page">
      <StaticHeader />
      <main>
        <section className="legal-hero">
          <div className="container">
            <Link to="/" className="legal-back"><ArrowLeft size={14} /> Voltar ao início</Link>
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p className="legal-hero__description">{description}</p>
            <div className="legal-hero__meta">
              <span>Atualizado em {updated}</span>
              <span><ShieldCheck size={13} /> Em conformidade com a LGPD</span>
            </div>
          </div>
        </section>
        <div className="container legal-layout">
          <aside className="legal-toc">
            <span>Nesta página</span>
            {sections.map((section, index) => (
              <a key={section.id} href={`#${section.id}`}>
                <small>{String(index + 1).padStart(2, '0')}</small>
                {section.title}
              </a>
            ))}
            {aside}
          </aside>
          <article className="legal-content">
            {intro}
            {sections.map((section, index) => (
              <section key={section.id} id={section.id}>
                <span className="legal-section-number">{String(index + 1).padStart(2, '0')}</span>
                <h2>{section.title}</h2>
                {section.content}
              </section>
            ))}
            <div className="legal-contact">
              <Mail size={18} />
              <div>
                <strong>Ficou com alguma dúvida?</strong>
                <p>Fale com a nossa equipe de privacidade. Respondemos em até 15 dias corridos.</p>
              </div>
              <a href="mailto:privacidade@harmonylink.app" className="btn btn--primary btn--sm">Falar com o DPO</a>
            </div>
          </article>
        </div>
      </main>
      <footer className="legal-footer">
        <div className="container">
          <Logo />
          <span>© 2026 Harmony Conecta feito por MZN Sistems. Todos os direitos reservados.</span>
          <div><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link><Link to="/seguranca">Segurança</Link></div>
        </div>
      </footer>
    </div>
  );
}

export function PrivacyPolicy() {
  return (
    <LegalShell
      eyebrow="Política de Privacidade"
      title={<>Seus dados, tratados com <em>respeito.</em></>}
      description="Esta política explica, de forma clara, quais dados o Harmony Conecta coleta, por que precisa deles, como os protege e quais são os seus direitos."
      updated="10 de dezembro de 2026"
      intro={
        <div className="legal-highlight">
          <ShieldCheck size={20} />
          <p>
            <strong>Em uma frase:</strong> usamos apenas os dados necessários para conectar músicos
            e igrejas com segurança, nunca vendemos informações pessoais e você pode exportar ou
            excluir seus dados a qualquer momento.
          </p>
        </div>
      }
      sections={[
        {
          id: 'controlador',
          title: 'Quem trata os seus dados',
          content: (
            <>
              <p>
                O Harmony Conecta é o controlador dos dados pessoais tratados na plataforma, nos termos
                da Lei Geral de Proteção de Dados (Lei nº 13.709/2018). Nosso Encarregado pelo
                Tratamento de Dados Pessoais (DPO) pode ser contatado pelo e-mail{' '}
                <a href="mailto:privacidade@harmonylink.app">privacidade@harmonylink.app</a>.
              </p>
              <p>
                A plataforma é destinada a maiores de 18 anos. Não coletamos intencionalmente dados
                de crianças e adolescentes.
              </p>
            </>
          ),
        },
        {
          id: 'dados',
          title: 'Quais dados coletamos',
          content: (
            <>
              <p>Coletamos somente o necessário para a prestação do serviço:</p>
              <div className="legal-table">
                <div className="legal-table__row legal-table__head"><span>Categoria</span><span>Exemplos</span></div>
                <div className="legal-table__row"><span>Cadastro</span><span>Nome, e-mail, senha (criptografada), cidade e estado.</span></div>
                <div className="legal-table__row"><span>Perfil de músico</span><span>Instrumentos, estilos, biografia, portfólio, disponibilidade, faixa de cachê e foto.</span></div>
                <div className="legal-table__row"><span>Perfil de igreja</span><span>Denominação, endereço, horários de culto, foto e descrição.</span></div>
                <div className="legal-table__row"><span>Uso e transações</span><span>Convites, aprovações, avaliações, pagamentos e histórico de eventos.</span></div>
                <div className="legal-table__row"><span>Localização</span><span>Cidade e coordenadas aproximadas para calcular distância. A localização exata nunca é exibida publicamente.</span></div>
                <div className="legal-table__row"><span>Comunicações</span><span>Preferências de notificações e consentimento de marketing.</span></div>
              </div>
              <p>
                <strong>Contexto religioso e dados sensíveis.</strong> O Harmony Conecta existe para
                conectar pessoas a comunidades de fé. Por isso, a associação a uma igreja, a
                participação em um evento ou a própria denominação podem revelar convicção
                religiosa, tratada pela LGPD como dado pessoal sensível. Esses dados são exibidos
                apenas quando você escolhe torná-los públicos, recebem proteção reforçada e não são
                usados para publicidade comportamental. Seu consentimento específico é solicitado
                no cadastro. Não coletamos outros dados sensíveis, como origem racial, dados de
                saúde ou biometria.
              </p>
            </>
          ),
        },
        {
          id: 'bases-legais',
          title: 'Por que tratamos seus dados',
          content: (
            <>
              <p>Utilizamos as seguintes bases legais previstas na LGPD:</p>
              <ul className="legal-list">
                <li><Check size={14} /><span><strong>Execução de contrato:</strong> para criar sua conta, viabilizar buscas, convites, pagamentos e avaliações.</span></li>
                <li><Check size={14} /><span><strong>Consentimento específico:</strong> para o tratamento de dados que revelem convicção religiosa, comunicações de marketing e localização precisa opcional. Pode ser revogado a qualquer momento.</span></li>
                <li><Check size={14} /><span><strong>Cumprimento de obrigação legal:</strong> para registros fiscais, contábeis e de prevenção a fraudes.</span></li>
                <li><Check size={14} /><span><strong>Legítimo interesse:</strong> para segurança da plataforma, prevenção a abusos e melhoria de experiência.</span></li>
              </ul>
            </>
          ),
        },
        {
          id: 'compartilhamento',
          title: 'Com quem compartilhamos',
          content: (
            <>
              <p>
                Não vendemos dados pessoais. Compartilhamos apenas o necessário com operadores que
                nos ajudam a operar a plataforma, sempre sob contratos e medidas de segurança:
              </p>
              <ul className="legal-list">
                <li><Check size={14} /><span><strong>Supabase:</strong> banco de dados, autenticação e armazenamento de arquivos.</span></li>
                <li><Check size={14} /><span><strong>Gateway de pagamento:</strong> processamento de cobranças e repasses, com certificação PCI-DSS.</span></li>
                <li><Check size={14} /><span><strong>Provedor de e-mail e push:</strong> envio de notificações transacionais.</span></li>
                <li><Check size={14} /><span><strong>Autoridades:</strong> quando houver obrigação legal ou ordem judicial.</span></li>
              </ul>
              <p>
                Perfis públicos de músicos exibem nome, foto, instrumentos, estilos, cidade e
                avaliações. O endereço completo de eventos é compartilhado apenas entre as partes de
                um convite confirmado.
              </p>
            </>
          ),
        },
        {
          id: 'retencao',
          title: 'Por quanto tempo guardamos',
          content: (
            <>
              <p>
                Mantemos seus dados enquanto a sua conta estiver ativa. Após uma solicitação de
                exclusão, os dados pessoais são eliminados em até 30 dias, ressalvadas obrigações
                legais de retenção (por exemplo, registros fiscais por até 5 anos).
              </p>
              <p>
                Registros de acesso à aplicação podem ser mantidos pelo prazo mínimo de 6 meses, nos
                termos do Marco Civil da Internet.
              </p>
            </>
          ),
        },
        {
          id: 'direitos',
          title: 'Seus direitos',
          content: (
            <>
              <p>Você pode exercer gratuitamente, a qualquer momento:</p>
              <div className="legal-rights">
                {[
                  'Confirmação da existência de tratamento e acesso aos dados',
                  'Correção de dados incompletos ou desatualizados',
                  'Anonimização, bloqueio ou eliminação de dados desnecessários',
                  'Portabilidade dos dados em formato estruturado',
                  'Eliminação dos dados tratados com consentimento',
                  'Informação sobre compartilhamentos e sobre a possibilidade de não consentir',
                  'Revogação do consentimento',
                ].map((right) => (
                  <div key={right}><Check size={13} /> {right}</div>
                ))}
              </div>
              <p>
                Na área <strong>Privacidade e dados</strong> do seu painel, você pode exportar uma
                cópia em JSON e registrar uma solicitação de exclusão. Também pode escrever ao DPO.
                Responderemos em até 15 dias corridos.
              </p>
            </>
          ),
        },
        {
          id: 'seguranca',
          title: 'Como protegemos seus dados',
          content: (
            <>
              <p>
                Adotamos medidas técnicas e organizacionais compatíveis com o risco: criptografia
                em trânsito via HTTPS/TLS, senhas com hash seguro, autenticação gerenciada,
                políticas de acesso por linha (RLS) no banco, princípio do menor privilégio e
                registros de auditoria para operações administrativas.
              </p>
              <p>
                Em caso de incidente de segurança relevante, notificaremos os titulares afetados e a
                Autoridade Nacional de Proteção de Dados (ANPD) nos prazos legais.
              </p>
            </>
          ),
        },
        {
          id: 'cookies',
          title: 'Cookies e tecnologias similares',
          content: (
            <>
              <p>
                O Harmony Conecta utiliza apenas armazenamento local estritamente necessário para
                manter sua sessão, preferências e segurança. Não utilizamos cookies de publicidade
                comportamental nem rastreadores de terceiros para perfilamento.
              </p>
              <p>
                A publicidade exibida na plataforma é nativa, identificada como patrocinada e não
                depende de rastreamento individual.
              </p>
            </>
          ),
        },
        {
          id: 'alteracoes',
          title: 'Alterações desta política',
          content: (
            <>
              <p>
                Podemos atualizar esta política para refletir melhorias no produto ou mudanças na
                legislação. Alterações relevantes serão comunicadas por e-mail e no painel com
                antecedência razoável. A data de atualização estará sempre visível no topo.
              </p>
              <p>
                Esta política é regida pelas leis brasileiras. Eventuais controvérsias serão
                submetidas ao foro do domicílio do titular, quando aplicável o Código de Defesa do
                Consumidor.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}

export function TermsPage() {
  return (
    <LegalShell
      eyebrow="Termos de Uso"
      title={<>Um acordo para fazer a <em>música acontecer.</em></>}
      description="Estes termos estabelecem as regras de uso do Harmony Conecta por músicos e igrejas. Leia com atenção antes de criar sua conta."
      updated="10 de dezembro de 2026"
      sections={[
        {
          id: 'servico',
          title: 'O que é o Harmony Conecta',
          content: (
            <>
              <p>
                O Harmony Conecta é uma plataforma digital que aproxima músicos e igrejas para
                apresentações em cultos e eventos. Atuamos como intermediadores de conexão e, quando
                há cachê, como facilitadores de pagamento protegido. Não somos empregadores,
                representantes artísticos ou organizadores dos eventos.
              </p>
              <p>
                A plataforma não garante contratação, comparecimento ou resultado artístico. A
                decisão de aceitar um convite é sempre do músico, e a decisão de convidar é sempre da
                igreja.
              </p>
            </>
          ),
        },
        {
          id: 'cadastro',
          title: 'Cadastro e conta',
          content: (
            <ul className="legal-list">
              <li><Check size={14} /><span>É necessário ter 18 anos ou mais e fornecer informações verdadeiras, completas e atualizadas.</span></li>
              <li><Check size={14} /><span>Você é responsável pela confidencialidade da sua senha e por todas as atividades na sua conta.</span></li>
              <li><Check size={14} /><span>Uma mesma conta pode ter perfis de músico e de igreja, com identidades e históricos próprios.</span></li>
              <li><Check size={14} /><span>Perfis falsos, duplicados ou com informações enganosas podem ser suspensos.</span></li>
            </ul>
          ),
        },
        {
          id: 'conduta',
          title: 'Conduta na comunidade',
          content: (
            <>
              <p>Esperamos respeito em cada interação. É proibido:</p>
              <ul className="legal-list">
                <li><Check size={14} /><span>Assediar, discriminar ou constranger outras pessoas.</span></li>
                <li><Check size={14} /><span>Publicar conteúdo ilegal, ofensivo, violento ou que viole direitos autorais.</span></li>
                <li><Check size={14} /><span>Usar a plataforma para spam, fraudes ou cobranças por fora para burlar a taxa de intermediação.</span></li>
                <li><Check size={14} /><span>Compartilhar dados pessoais de terceiros sem autorização.</span></li>
                <li><Check size={14} /><span>Manipular avaliações ou criar contas para inflar reputação.</span></li>
              </ul>
            </>
          ),
        },
        {
          id: 'agendamentos',
          title: 'Convites, confirmações e cancelamentos',
          content: (
            <>
              <p>
                A igreja envia o convite com data, turno, mensagem e, quando aplicável, o valor do
                cachê. O músico responde aprovando ou recusando. A aprovação cria um compromisso
                entre as partes.
              </p>
              <p>
                <strong>Política de cancelamento:</strong> após aceitar, o músico pode cancelar pelo
                aplicativo até 48 horas antes do início do evento, notificando a igreja
                imediatamente. Cancelamentos fora desse prazo devem ser tratados diretamente entre as
                partes, com comunicação pelo app. Cancelamentos recorrentes podem levar à suspensão do
                perfil.
              </p>
              <p>
                A igreja pode cancelar uma solicitação pendente a qualquer momento e um evento
                confirmado com a devida comunicação. Havendo pagamento protegido, a devolução segue a
                política do gateway e o disposto na legislação consumerista.
              </p>
            </>
          ),
        },
        {
          id: 'pagamentos',
          title: 'Pagamentos e taxa de intermediação',
          content: (
            <>
              <p>
                Quando o músico cobra cachê, o valor é processado por gateway de pagamento parceiro.
                O Harmony Conecta retém uma taxa de intermediação de 8% para custos operacionais,
                segurança e suporte, exibida de forma transparente antes da confirmação. O repasse ao
                músico ocorre após a realização do evento, em até 2 dias úteis.
              </p>
              <p>
                Em casos de cancelamento elegível, o valor protegido é devolvido à igreja, observados
                os prazos do meio de pagamento. Não armazenamos números completos de cartão.
              </p>
            </>
          ),
        },
        {
          id: 'avaliacoes',
          title: 'Avaliações',
          content: (
            <p>
              As avaliações são mútuas, opcionais e liberadas 12 horas após o horário do evento.
              Cada participante pode avaliar de 1 a 5 estrelas e deixar um comentário de até 200
              caracteres. As avaliações devem ser honestas e respeitosas. Conteúdo difamatório,
              discriminatório ou com dados pessoais pode ser moderado e removido.
            </p>
          ),
        },
        {
          id: 'premium',
          title: 'Planos Premium e vouchers',
          content: (
            <>
              <p>
                Os planos Premium são cobrados de forma recorrente, mensal ou anual, conforme a
                contratação, e podem ser cancelados a qualquer momento. O cancelamento interrompe a
                renovação; os benefícios permanecem até o fim do período pago.
              </p>
              <p>
                Vouchers de cortesia concedem 3 meses de acesso Premium, são pessoais, intransferíveis
                e válidos apenas dentro do prazo e do público definidos. Não possuem valor em dinheiro.
                Após o período de cortesia, o perfil retorna automaticamente ao plano Gratuito, salvo
                se houver assinatura ativa.
              </p>
            </>
          ),
        },
        {
          id: 'propriedade',
          title: 'Propriedade intelectual',
          content: (
            <p>
              A marca, o design, o código e os conteúdos do Harmony Conecta pertencem aos seus
              responsáveis. Ao publicar fotos, vídeos e textos, você declara possuir os direitos
              necessários e concede à plataforma uma licença limitada, não exclusiva e gratuita para
              exibi-los exclusivamente no contexto do serviço. Você pode remover esse conteúdo a
              qualquer momento.
            </p>
          ),
        },
        {
          id: 'responsabilidade',
          title: 'Limites de responsabilidade',
          content: (
            <p>
              O Harmony Conecta envida esforços para manter a plataforma disponível, segura e livre de
              erros, mas não garante operação ininterrupta. Não somos responsáveis por acordos
              firmados diretamente entre músicos e igrejas fora do ambiente da plataforma, por
              equipamentos pessoais ou por condutas de terceiros. Nada nestes termos limita direitos
              irrenunciáveis do consumidor.
            </p>
          ),
        },
        {
          id: 'encerramento',
          title: 'Suspensão e encerramento',
          content: (
            <p>
              Podemos suspender ou encerrar contas que violem estes termos, mediante comunicação e
              direito de manifestação, salvo em casos de fraude ou risco grave. Você pode encerrar
              sua conta a qualquer momento na área de privacidade. Obrigações financeiras e legais
              pendentes permanecem válidas após o encerramento.
            </p>
          ),
        },
        {
          id: 'foro',
          title: 'Legislação e foro',
          content: (
            <p>
              Estes termos são regidos pelas leis brasileiras. Fica eleito o foro do domicílio do
              usuário consumidor para dirimir eventuais controvérsias, quando aplicável. Antes de
              qualquer medida judicial, incentivamos a busca de solução amigável pelo e-mail{' '}
              <a href="mailto:oi@harmonylink.app">oi@harmonylink.app</a>.
            </p>
          ),
        },
      ]}
    />
  );
}

export function SecurityPage() {
  return (
    <LegalShell
      eyebrow="Central de Segurança"
      title={<>Confiança em cada <em>nota.</em></>}
      description="Segurança e privacidade não são recursos adicionais: são a base do Harmony Conecta. Conheça as práticas que protegem a sua conta e a comunidade."
      updated="10 de dezembro de 2026"
      sections={[
        {
          id: 'arquitetura',
          title: 'Arquitetura segura',
          content: (
            <>
              <p>
                A plataforma utiliza o Supabase como backend, com autenticação gerenciada,
                criptografia em trânsito e políticas de segurança no nível da linha (RLS). Cada
                tabela possui regras que limitam o acesso aos próprios dados ou aos dados públicos
                previstos no produto.
              </p>
              <p>
                Funções sensíveis — como resgate de vouchers, liberação de avaliações e pagamentos —
                são executadas por funções protegidas no servidor, nunca apenas pelo navegador.
              </p>
            </>
          ),
        },
        {
          id: 'dados',
          title: 'Proteção de dados',
          content: (
            <ul className="legal-list">
              <li><Check size={14} /><span>Senhas são armazenadas com hash e nunca são visíveis para a equipe.</span></li>
              <li><Check size={14} /><span>Arquivos de portfólio ficam em buckets com políticas de acesso por proprietário.</span></li>
              <li><Check size={14} /><span>Dados de pagamento são processados por gateway PCI-DSS e não passam pelos nossos servidores.</span></li>
              <li><Check size={14} /><span>Acesso administrativo é restrito, registrado e revisado periodicamente.</span></li>
              <li><Check size={14} /><span>Backups são protegidos e testados para restauração.</span></li>
            </ul>
          ),
        },
        {
          id: 'responsabilidade',
          title: 'Sua parte na segurança',
          content: (
            <>
              <p>
                Use uma senha única e forte, ative a autenticação em dois fatores quando disponível
                e nunca compartilhe códigos de acesso. O Harmony Conecta não solicita sua senha por
                e-mail, telefone ou redes sociais.
              </p>
              <p>
                Desconfie de links suspeitos e confirme pagamentos apenas dentro da plataforma.
                Comunique qualquer atividade estranha imediatamente pelo e-mail{' '}
                <a href="mailto:seguranca@harmonylink.app">seguranca@harmonylink.app</a>.
              </p>
            </>
          ),
        },
        {
          id: 'incidentes',
          title: 'Resposta a incidentes',
          content: (
            <p>
              Mantemos um plano de resposta a incidentes que inclui contenção, investigação,
              comunicação aos titulares afetados e notificação à ANPD nos prazos legais. Incidentes
              relevantes também são documentados e revisados para evitar recorrência.
            </p>
          ),
        },
        {
          id: 'vulnerabilidades',
          title: 'Divulgação responsável',
          content: (
            <p>
              Pesquisadores de segurança são bem-vindos. Se você identificar uma vulnerabilidade,
              envie os detalhes para <a href="mailto:seguranca@harmonylink.app">seguranca@harmonylink.app</a>{' '}
              com passos para reprodução. Pedimos que não explore dados de terceiros nem torne a
              falha pública antes da correção. Comprometemo-nos a responder em até 72 horas úteis.
            </p>
          ),
        },
      ]}
      aside={
        <div className="legal-aside-card">
          <ShieldCheck size={17} />
          <strong>Contato de segurança</strong>
          <a href="mailto:seguranca@harmonylink.app">seguranca@harmonylink.app</a>
        </div>
      }
    />
  );
}

export function AboutPage() {
  return (
    <div className="about-page">
      <StaticHeader />
      <main>
        <section className="about-hero">
          <div className="container">
            <p className="eyebrow">Nossa história</p>
            <h1>Nascemos de uma pergunta simples: <em>por que é tão difícil encontrar música?</em></h1>
            <p>
              O Harmony Conecta é a ponte entre quem tem um dom e quem precisa dele. Acreditamos que a
              tecnologia pode criar encontros mais humanos, cuidando dos detalhes para que a única
              preocupação de quem serve seja a música.
            </p>
          </div>
        </section>
        <section className="container about-story">
          <div className="about-story__aside">
            <span>“</span>
            <p>Uma igreja procurando um violonista. Um músico querendo servir. Entre os dois, uma conversa que nunca acontece.</p>
          </div>
          <div className="about-story__text">
            <p>
              Tudo começou em uma sala de ensaio, quando uma líder de louvor passou a semana
              ligando para músicos que já estavam comprometidos. Do outro lado, um instrumentista
              talentoso não sabia onde encontrar comunidades que precisassem do seu som.
            </p>
            <p>
              Percebemos que o problema não era falta de gente disposta — era falta de um lugar
              onde disponibilidade, reputação e propósito se encontrassem. Foi assim que o Harmony
              Link nasceu: uma plataforma feita com cuidado, para que o encontro certo aconteça no
              tempo certo.
            </p>
            <p>
              Hoje, nossa comunidade reúne músicos e igrejas de todo o Brasil. Cada avaliação, cada
              convite e cada culto confirmado é uma pequena prova de que a tecnologia pode servir —
              literalmente — ao que importa.
            </p>
          </div>
        </section>
        <section className="container about-values">
          {[
            { icon: <Heart size={19} />, title: 'Pessoas antes de algoritmos', text: 'Cada perfil é uma história. A experiência é desenhada para gerar confiança, não apenas cliques.' },
            { icon: <ShieldCheck size={19} />, title: 'Cuidado com dados', text: 'Privacidade desde a concepção, LGPD em cada decisão e transparência sobre o que fazemos.' },
            { icon: <Sparkles size={19} />, title: 'Excelência com simplicidade', text: 'A melhor tecnologia é aquela que desaparece. Queremos que o encontro seja o protagonista.' },
            { icon: <Users size={19} />, title: 'Comunidade que serve', text: 'Valorizamos o trabalho dos músicos, o esforço das igrejas e a generosidade de servir.' },
          ].map((value) => (
            <article key={value.title}>
              <span>{value.icon}</span>
              <h3>{value.title}</h3>
              <p>{value.text}</p>
            </article>
          ))}
        </section>
        <section className="about-cta">
          <div className="container">
            <Badge tone="gold">Faça parte</Badge>
            <h2>A próxima harmonia pode começar com você.</h2>
            <p>Junte-se a músicos e igrejas que escolheram fazer arte com propósito.</p>
            <div>
              <Link to="/criar-conta" className="btn btn--gold btn--lg">Criar minha conta <ArrowRight size={16} /></Link>
              <Link to="/entrar" className="btn btn--outline-light btn--lg">Já tenho conta</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="legal-footer">
        <div className="container">
          <Logo />
          <span>© 2026 Harmony Conecta feito por MZN Sistems. Todos os direitos reservados.</span>
          <div><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link></div>
        </div>
      </footer>
    </div>
  );
}
