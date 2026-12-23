import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Database,
  Download,
  FileText,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDateBR, isPremiumActive } from '../../lib/utils';
import { Badge, Button, Field, Modal } from '../../components/ui';

export default function PrivacyPage() {
  const {
    user,
    db,
    updateUser,
    exportData,
    requestDeletion,
    addToast,
  } = useApp();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [error, setError] = useState('');

  if (!user) return null;

  const requests = db.lgpdRequests.filter((request) => request.userId === user.id);
  const hasDeleteRequest = requests.some(
    (request) => request.type === 'delete' && request.status === 'processing',
  );
  const bookings = db.bookings.filter((booking) => {
    const musician = db.musicians.find((item) => item.userId === user.id);
    const church = db.churches.find((item) => item.userId === user.id);
    return booking.musicianId === musician?.id || booking.churchId === church?.id;
  });

  function handleDelete() {
    if (deleteConfirm !== 'EXCLUIR') {
      setError('Digite EXCLUIR para confirmar.');
      return;
    }
    try {
      requestDeletion();
      setDeleteOpen(false);
      setDeleteConfirm('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível registrar a solicitação.');
    }
  }

  return (
    <div className="page-stack privacy-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Privacidade e seus direitos</p>
          <h2>Seus dados, sob o seu <em>cuidado.</em></h2>
          <p className="page-head__lead">
            O Harmony Conecta nasceu com privacidade desde a concepção. Aqui você entende o que
            guardamos, por quê e como exercer os seus direitos previstos na LGPD.
          </p>
        </div>
        <Badge tone="success"><ShieldCheck size={12} /> LGPD by design</Badge>
      </div>

      <section className="privacy-hero">
        <div className="privacy-hero__icon"><Lock size={24} /></div>
        <div>
          <h3>Transparência é parte da nossa harmonia.</h3>
          <p>
            Coletamos apenas os dados necessários para conectar músicos e igrejas com segurança.
            Nunca vendemos seus dados e você pode exportar ou solicitar a exclusão quando quiser.
          </p>
        </div>
        <div className="privacy-hero__stamp">
          <strong>LGPD</strong>
          <span>Lei 13.709/2018</span>
        </div>
      </section>

      <div className="privacy-layout">
        <div className="privacy-main">
          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Meus dados</h3><p>Um resumo do que está guardado na sua conta.</p></div>
              <Database size={17} />
            </div>
            <div className="data-summary">
              <div><span>Conta criada em</span><strong>{formatDateBR(user.createdAt.slice(0, 10))}</strong></div>
              <div><span>Consentimento LGPD</span><strong>{user.lgpdConsentAt ? formatDateBR(user.lgpdConsentAt.slice(0, 10)) : 'Pendente'}</strong></div>
              <div><span>Plano atual</span><strong>{isPremiumActive(user) ? 'Premium' : 'Gratuito'}</strong></div>
              <div><span>Encontros vinculados</span><strong>{bookings.length}</strong></div>
              <div><span>Comunicações de marketing</span><strong>{user.marketingOptIn ? 'Ativas' : 'Desativadas'}</strong></div>
            </div>
            <div className="privacy-actions">
              <button type="button" className="privacy-action" onClick={exportData}>
                <span><Download size={16} /></span>
                <div><strong>Exportar meus dados</strong><p>Baixe uma cópia em JSON de tudo o que está vinculado à sua conta.</p></div>
                <ChevronRight size={16} />
              </button>
              <a href="mailto:privacidade@harmonylink.app" className="privacy-action">
                <span><Mail size={16} /></span>
                <div><strong>Falar com o encarregado de dados</strong><p>Nosso DPO responde em até 15 dias corridos.</p></div>
                <ChevronRight size={16} />
              </a>
              <button
                type="button"
                className="privacy-action privacy-action--danger"
                onClick={() => setDeleteOpen(true)}
                disabled={hasDeleteRequest}
              >
                <span><Trash2 size={16} /></span>
                <div>
                  <strong>{hasDeleteRequest ? 'Exclusão já solicitada' : 'Solicitar exclusão da conta'}</strong>
                  <p>{hasDeleteRequest ? 'Nossa equipe está analisando sua solicitação.' : 'Removeremos seus dados pessoais, preservando apenas obrigações legais.'}</p>
                </div>
                <ChevronRight size={16} />
              </button>
            </div>
          </section>

          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Preferências de consentimento</h3><p>Você está no controle.</p></div>
            </div>
            <div className="preference-row">
              <span className="preference-row__icon"><UserCheck size={15} /></span>
              <div><strong>Comunicações de marketing</strong><span>Novidades, dicas e convites especiais por e-mail.</span></div>
              <button
                type="button"
                className={`switch ${user.marketingOptIn ? 'is-on' : ''}`}
                onClick={() => {
                  updateUser({ marketingOptIn: !user.marketingOptIn });
                  addToast({ title: 'Preferência atualizada', description: user.marketingOptIn ? 'Você não receberá mais comunicações de marketing.' : 'Você voltará a receber novidades.', tone: 'success' });
                }}
                aria-label="Alternar comunicações de marketing"
              >
                <span />
              </button>
            </div>
            <div className="preference-row">
              <span className="preference-row__icon"><ShieldCheck size={15} /></span>
              <div><strong>Comunicações essenciais</strong><span>Segurança, pagamentos e avisos da conta. Não podem ser desativadas.</span></div>
              <Badge tone="success">Sempre ativas</Badge>
            </div>
          </section>

          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Seus direitos garantidos</h3><p>O que a LGPD assegura a você.</p></div>
              <FileText size={17} />
            </div>
            <div className="rights-grid">
              {[
                ['Confirmação e acesso', 'Saber quais dados tratamos e acessá-los.'],
                ['Correção', 'Atualizar dados incompletos ou desatualizados.'],
                ['Anonimização e eliminação', 'Solicitar a remoção de dados desnecessários.'],
                ['Portabilidade', 'Exportar seus dados em formato estruturado.'],
                ['Revogação do consentimento', 'Mudar de ideia a qualquer momento.'],
                ['Informação sobre compartilhamento', 'Saber com quem tratamos dados.'],
              ].map(([title, description]) => (
                <div className="right-card" key={title}>
                  <Check size={14} />
                  <div><strong>{title}</strong><p>{description}</p></div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel panel--flat">
            <div className="panel__head">
              <div><h3>Como protegemos seus dados</h3><p>Segurança em cada camada.</p></div>
              <Lock size={17} />
            </div>
            <div className="security-grid">
              <div><strong>Criptografia em trânsito</strong><p>Todas as comunicações usam HTTPS/TLS.</p></div>
              <div><strong>Controle de acesso</strong><p>Políticas de linha a linha (RLS) no Supabase.</p></div>
              <div><strong>Minimização</strong><p>Coletamos apenas o necessário para o serviço.</p></div>
              <div><strong>Retenção responsável</strong><p>Dados excluídos em até 30 dias após solicitação.</p></div>
            </div>
          </section>

          {requests.length > 0 && (
            <section className="panel panel--flat">
              <div className="panel__head">
                <div><h3>Minhas solicitações</h3><p>Acompanhe seus pedidos de privacidade.</p></div>
              </div>
              <div className="lgpd-requests">
                {requests.map((request) => (
                  <div className="lgpd-request" key={request.id}>
                    <span className="lgpd-request__icon"><Trash2 size={15} /></span>
                    <div><strong>Exclusão de conta</strong><span>Solicitado em {formatDateBR(request.createdAt.slice(0, 10))}</span></div>
                    <Badge tone="warning">Em análise</Badge>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="privacy-side">
          <section className="dpo-card">
            <span className="dpo-card__icon"><Mail size={18} /></span>
            <h3>Fale com nosso DPO</h3>
            <p>Encarregado pelo Tratamento de Dados Pessoais. Para dúvidas, solicitações ou denúncias.</p>
            <a href="mailto:privacidade@harmonylink.app" className="btn btn--primary btn--sm btn--block">
              privacidade@harmonylink.app
            </a>
          </section>
          <section className="privacy-note">
            <AlertTriangle size={15} />
            <p>
              O Harmony Conecta não solicita senhas, códigos ou dados de cartão por e-mail ou
              mensagem. Em caso de dúvida, fale conosco pelos canais oficiais.
            </p>
          </section>
          <section className="privacy-links">
            <a href="#/privacidade">Política de Privacidade <ChevronRight size={13} /></a>
            <a href="#/termos">Termos de Uso <ChevronRight size={13} /></a>
            <a href="#/seguranca">Central de Segurança <ChevronRight size={13} /></a>
          </section>
          <div className="privacy-badge">
            <ShieldCheck size={16} />
            <div><strong>Privacidade por padrão</strong><span>Criptografia e controle de acesso</span></div>
          </div>
        </aside>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Solicitar exclusão da conta"
        eyebrow="Direito ao esquecimento"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancelar</Button>
            <Button variant="danger" onClick={handleDelete}>Registrar solicitação</Button>
          </>
        }
      >
        <div className="cancel-warning">
          <AlertTriangle size={17} />
          <div>
            <strong>Esta ação é irreversível.</strong>
            <p>
              Seus dados pessoais serão excluídos em até 15 dias, preservando informações exigidas
              por lei (como registros fiscais). Seus encontros concluídos serão anonimizados.
            </p>
          </div>
        </div>
        <Field label="Digite EXCLUIR para confirmar">
          <input
            className="input"
            value={deleteConfirm}
            onChange={(event) => setDeleteConfirm(event.target.value)}
            placeholder="EXCLUIR"
          />
        </Field>
        {error && <p className="form-alert" style={{ marginTop: 12 }}>{error}</p>}
      </Modal>
    </div>
  );
}
