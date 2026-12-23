import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CreditCard,
  Inbox,
  Mail,
  MessageSquare,
  Sparkles,
  Star,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { cn, timeAgo } from '../../lib/utils';
import { Badge, Button, EmptyState, Tabs } from '../../components/ui';

const iconFor = {
  request: MessageSquare,
  approval: Check,
  reminder: CalendarClock,
  review: Star,
  payment: CreditCard,
  system: Sparkles,
  vip: BellRing,
} as const;

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, addToast, user } = useApp();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const navigate = useNavigate();

  const filtered = useMemo(
    () => (tab === 'all' ? notifications : notifications.filter((notification) => !notification.readAt)),
    [notifications, tab],
  );

  const groups = useMemo(() => {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    return {
      today: filtered.filter((item) => new Date(item.createdAt).toDateString() === today),
      yesterday: filtered.filter((item) => new Date(item.createdAt).toDateString() === yesterday),
      earlier: filtered.filter((item) => {
        const date = new Date(item.createdAt).toDateString();
        return date !== today && date !== yesterday;
      }),
    };
  }, [filtered]);

  function open(href?: string, id?: string) {
    if (id) markNotificationRead(id);
    if (href) navigate(href);
  }

  async function enablePush() {
    if (!('Notification' in window)) {
      addToast({ title: 'Notificações push indisponíveis', description: 'Este navegador não oferece suporte.', tone: 'error' });
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setPushEnabled(true);
      const payload = {
        body: 'Notificações ativadas. Você saberá quando um convite chegar.',
      };
      if ('serviceWorker' in navigator) {
        const registration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
        ]);
        if (registration) {
          await registration.showNotification('Harmony Conecta', {
            ...payload,
            icon: `${import.meta.env.BASE_URL}icon-192.png`,
            badge: `${import.meta.env.BASE_URL}icon-192.png`,
          });
        } else {
          new Notification('Harmony Conecta', payload);
        }
      } else {
        new Notification('Harmony Conecta', payload);
      }
      addToast({ title: 'Notificações ativadas', description: 'Você receberá avisos neste navegador.', tone: 'success' });
    } else {
      addToast({ title: 'Permissão não concedida', description: 'Você pode ativar depois nas configurações do navegador.', tone: 'info' });
    }
  }

  if (!user) return null;

  function renderGroup(label: string, items: typeof notifications) {
    if (!items.length) return null;
    return (
      <section className="notifications-group">
        <h2>{label}</h2>
        <div className="notifications-list">
          {items.map((notification) => {
            const Icon = iconFor[notification.type] ?? Bell;
            return (
              <button
                key={notification.id}
                type="button"
                className={cn('notification-card', !notification.readAt && 'is-unread')}
                onClick={() => open(notification.href, notification.id)}
              >
                <span className={cn('notification-card__icon', `notification-card__icon--${notification.type}`)}>
                  <Icon size={16} />
                </span>
                <div className="notification-card__content">
                  <div>
                    <strong>{notification.title}</strong>
                    <span>{timeAgo(notification.createdAt)}</span>
                  </div>
                  <p>{notification.body}</p>
                </div>
                {!notification.readAt && <span className="notification-card__dot" />}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="page-stack notifications-page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Central de avisos</p>
          <h2>Tudo o que merece a sua <em>atenção.</em></h2>
          <p className="page-head__lead">
            Convites, lembretes e avaliações em um só lugar. Você escolhe como quer ser avisado.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            markAllNotificationsRead();
            addToast({ title: 'Tudo lido', description: 'Seus avisos foram marcados como lidos.', tone: 'success' });
          }}
          disabled={!notifications.some((notification) => !notification.readAt)}
        >
          <Check size={14} /> Marcar tudo como lido
        </Button>
      </div>

      <div className="notifications-layout">
        <div className="notifications-main">
          <div className="filter-bar">
            <Tabs
              value={tab}
              onChange={setTab}
              items={[
                { value: 'all', label: 'Todos', count: notifications.length },
                { value: 'unread', label: 'Não lidos', count: notifications.filter((notification) => !notification.readAt).length },
              ]}
            />
          </div>
          {filtered.length === 0 ? (
            <div className="panel panel--flat">
              <EmptyState
                icon={<Inbox size={22} />}
                title="Tudo em dia por aqui"
                description="Novos convites, lembretes e avaliações aparecerão nesta central."
              />
            </div>
          ) : (
            <>
              {renderGroup('Hoje', groups.today)}
              {renderGroup('Ontem', groups.yesterday)}
              {renderGroup('Anteriores', groups.earlier)}
            </>
          )}
        </div>

        <aside className="notifications-side">
          <section className="panel panel--flat">
            <div className="panel__head panel__head--tight">
              <h3>Como você quer ser avisado</h3>
              <Bell size={16} />
            </div>
            <div className="preference-row">
              <span className="preference-row__icon"><BellRing size={15} /></span>
              <div><strong>Notificações push</strong><span>Convites e lembretes no navegador</span></div>
              <button
                type="button"
                className={cn('switch', pushEnabled && 'is-on')}
                onClick={pushEnabled ? () => setPushEnabled(false) : enablePush}
                aria-label="Alternar notificações push"
              >
                <span />
              </button>
            </div>
            <div className="preference-row">
              <span className="preference-row__icon"><Mail size={15} /></span>
              <div><strong>Resumo por e-mail</strong><span>Solicitações e novidades da semana</span></div>
              <button
                type="button"
                className={cn('switch', emailEnabled && 'is-on')}
                onClick={() => setEmailEnabled((current) => !current)}
                aria-label="Alternar resumo por e-mail"
              >
                <span />
              </button>
            </div>
            <p className="muted-note">Você pode alterar essas preferências a qualquer momento. Comunicações essenciais sobre segurança e conta continuam sendo enviadas.</p>
          </section>

          <section className="notification-tip">
            <BellRing size={17} />
            <div>
              <strong>Você toca amanhã?</strong>
              <p>Quando um evento se aproxima, enviamos um lembrete com endereço e horário do ensaio.</p>
            </div>
          </section>
          <Badge tone="success" dot>Lembretes em dia</Badge>
        </aside>
      </div>
    </div>
  );
}
