# Arquitetura · Harmony Link

## 1. Visão em uma frase

Um frontend estático e premium, hospedável no GitHub Pages, apoiado por um backend Supabase com regras de negócio críticas no banco — não apenas na interface.

```mermaid
flowchart LR
  U[Browser / PWA] -->|HTTPS + anon key| SPA[React + Vite]
  SPA -->|Auth + PostgREST + RLS| SB[(Supabase Postgres)]
  SPA -->|Storage| ST[Supabase Storage]
  SPA -->|Edge Function| PAY[create-payment]
  PAY --> STRIPE[Stripe Pix / Cartão]
  STRIPE -->|webhook assinado| WH[stripe-webhook]
  WH --> SB
  CRON[pg_cron] --> SB
  CRON -->|HTTP x-cron-secret| NOTIFY[dispatch-notifications]
  NOTIFY --> RESEND[Resend e-mail]
  NOTIFY --> PUSH[Web Push VAPID]
  CRON -->|release-payments| STRIPE
  GH[GitHub Actions] -->|build dist| PAGES[GitHub Pages]
```

## 2. Camadas

### Frontend (esta entrega)

- `src/App.tsx` define as rotas com `HashRouter` (compatível com GitHub Pages).
- `src/context/AppContext.tsx` é a camada de estado da demonstração: sessão, perfis, agenda, reservas, avaliações, notificações, vouchers e consentimentos. Persiste em `localStorage` com chave versionada.
- `src/pages/app/AppLayout.tsx` concentra navegação, guardas de papel e a experiência responsiva.
- `src/components/BookingModals.tsx` implementa as transições de convite, pagamento, cancelamento e avaliação.
- `src/components/PlanPage.tsx` concentra o modelo de monetização e o fluxo visual de voucher/assinatura.
- `src/lib/utils.ts` contém regras compartilhadas de tempo: turno, cancelamento de 48h, janela de avaliação de 12h, taxa de 8% e geração de `.ics`.

O **modo demonstração** é intencional: permite avaliar a experiência completa sem provisionar infraestrutura. O botão de login oferece contas prontas e o estado é isolado no navegador.

### Backend de produção

- SQL versionado em `supabase/migrations`.
- RLS habilitada em todas as tabelas.
- Triggers para invariantes: propriedade das linhas, campos imutáveis, transições de reserva, reputação, avaliações, favoritos Premium e notificações.
- RPCs `security definer` para operações atômicas: resgate de voucher, geração de vouchers, segundo perfil, exportação LGPD e solicitação de exclusão.
- Edge Functions para integrações que nunca devem rodar no cliente: pagamento, webhook, notificações e repasses.

### Por que HashRouter?

GitHub Pages não oferece rewrites de servidor. O hash mantém deep links como `/#/app/igreja/buscar` funcionando sem backend. O `base: './'` permite project pages em qualquer subpasta. Um `404.html` recupera caminhos digitados manualmente.

## 3. Modelo de dados

| Entidade | Responsabilidade | Notas de privacidade |
| --- | --- | --- |
| `profiles` | Identidade, papéis, plano, consentimentos | Campos de plano, papéis e consentimento são protegidos por trigger |
| `musicians` | Perfil público profissional | Coordenadas aproximadas; portfólio em bucket privado |
| `churches` | Perfil institucional público | Sem endereço completo |
| `church_locations` | Endereço e coordenadas precisas | Acesso: dono, admin e músico com reserva aprovada |
| `availability_slots` | Agenda do músico | `unique(musician_id, date, period)` |
| `booking_requests` | Convite e seu ciclo de vida | `event_starts_at` calculado no servidor |
| `reviews` | Reputação mútua | Autoria/target derivados no servidor; janela de 12h |
| `payments` | Cobrança e repasse | Escrita apenas por service role |
| `vouchers` | Cortesias de 3 meses | Leitura apenas admin; resgate por RPC |
| `voucher_redemptions` | Trilha de auditoria do resgate | Admin-only |
| `notifications` | Avisos in-app e fila de entrega | Usuário altera apenas `read_at` |
| `push_subscriptions` | Web Push | Cada usuário vê apenas as suas |
| `favorites` | Lista da igreja | Trigger exige Igreja Premium |
| `advertisements` | Inventário B2B | Leitura pública apenas de anúncios ativos |
| `lgpd_requests` | Direitos dos titulares | Usuário cria/lê as suas; admin processa |
| `audit_log` | Auditoria de operações sensíveis | Leitura admin |

## 4. Regras de negócio no banco

### Convites

```mermaid
stateDiagram-v2
  [*] --> pending: igreja envia convite
  pending --> approved: músico aprova
  pending --> declined: músico recusa
  pending --> cancelled: igreja retira
  approved --> cancelled: músico (até 48h antes) ou igreja
  approved --> completed: cron após o evento
  completed --> [*]
  declined --> [*]
  cancelled --> [*]
```

Invariantes destacadas:

1. Só a igreja autenticada dona do perfil pode criar o convite.
2. O valor é sempre derivado de `musicians.fee_min_cents`; o cliente não envia centavos.
3. A taxa da plataforma é 8%, calculada no servidor.
4. O turno precisa estar aberto na agenda do músico.
5. Aprovação e recusa são exclusivas do músico.
6. Cancelamento após aceite pelo músico é permitido apenas até 48h antes de `event_starts_at`.
7. Campos de identidade, valores e estado de pagamento não podem ser alterados pelo navegador.
8. Eventos só viram `completed` pelo processo agendado.

### Avaliações

- Liberadas 12 horas após o **horário de início** do evento.
- Cada lado avalia uma única vez; `unique (booking_id, author_id)`.
- Nota inteira de 1 a 5, comentário opcional de até 200 caracteres.
- A autoria é derivada das reservas do usuário — o cliente não escolhe o autor.
- A média é atualizada por trigger e não pode ser escrita diretamente.
- Avaliações são opcionais e públicas após a janela.

### Vouchers

- Gerados exclusivamente por admin via RPC.
- Sempre concedem **3 meses** de Premium; o prazo de resgate é configurável.
- Público: músico, igreja ou ambos.
- Uso único, validado com bloqueio de linha (`FOR UPDATE`) para evitar corrida.
- O novo `premium_until` estende a partir do maior valor entre agora e o vencimento atual.
- `expire_memberships()` rebaixa para `free` ao final do período; as policies também checam a data em tempo real.

## 5. Pagamentos

Fluxo **separate charges & transfers** (Stripe):

1. A igreja solicita o pagamento de uma reserva aprovada.
2. `create-payment` valida sessão, propriedade da igreja, status da reserva e valor vindo do banco.
3. Cria um `PaymentIntent` em BRL (Pix + cartão), com os fundos retidos na conta da plataforma.
4. Webhook assinado (HMAC-SHA256 + tolerância de 5 minutos) confirma o pagamento e atualiza `payments`/`booking_requests`.
5. `release-payments` roda após a conclusão do evento + 24h e envia o valor líquido via `Transfer` para a conta Connect do músico.
6. A taxa de 8% permanece na plataforma. O app mostra o detalhamento antes de pagar.
7. `process-refunds` devolve integralmente pagamentos de eventos cancelados antes do repasse; o webhook `charge.refunded` mantém o estado consistente.

O frontend de demonstração simula o passo 3–5 no modal de pagamento. Nenhum dado de cartão passa pelo Harmony Link.

## 6. Notificações

- **In-app:** triggers criam linhas em `notifications`.
- **E-mail:** `dispatch-notifications` processa a fila e envia via Resend.
- **Push:** service worker em `public/sw.js`; inscrições em `push_subscriptions`; envio com VAPID.
- **Lembretes:** `process_event_lifecycle()` a cada 15 min envia aviso de 24h e libera a avaliação após 12h.
- **Preferências:** comunicações essenciais não podem ser desativadas; marketing tem opt-in independente.

## 7. Segurança

| Risco | Mitigação |
| --- | --- |
| Escalada de plano pelo cliente | Trigger de campos imutáveis + RLS |
| Autoavaliação / review forjada | Derivada da reserva + janela de tempo + trigger |
| Valor de pagamento manipulado | Valor recalculado no banco e no Edge Function |
| Voucher reutilizado | RPC atômica com lock e constraint única |
| Acesso a endereço | Tabela separada + RLS por reserva confirmada |
| Exposição de chave privilegiada | Somente anon key no frontend; service role apenas em secrets |
| Webhook forjado | Validação de assinatura + timestamp |
| Abuso de role admin | `app_metadata.role` (não editável pelo usuário) |
| Enumeração de dados | RLS por participante, sem grants amplos para anon |
| Upload malicioso | Buckets com MIME types, tamanho e prefixo de usuário |

Observação: o RLS é a última linha de defesa, mas não substitui testes de segurança. Recomenda-se pentest antes de produção.

## 8. Implantação

- **Frontend:** GitHub Pages (workflow pronto).
- **Banco/Auth/Storage:** Supabase.
- **Cron:** pg_cron no Supabase, executando manutenção e chamadas Edge.
- **Edge Functions:** Deno/TypeScript.
- **Pagamentos:** Stripe Connect.
- **E-mail:** Resend.
- **Observabilidade:** logs de Edge Functions + `audit_log`; adicionar Sentry/Logflare em produção.

## 9. Limites conhecidos e próximos passos

- Adaptador remoto do frontend: o estado da demo precisa ser substituído por chamadas tipadas ao Supabase (PostgREST + RPC) quando as credenciais estiverem disponíveis.
- Testes E2E do fluxo real de pagamento exigem uma conta Stripe em modo de teste.
- Notificações push exigem chaves VAPID e VAPID público no frontend.
- Moderação de conteúdo e canal de denúncias precisam de definição operacional.
- Revisão jurídica das políticas e contratos com operadores é recomendada antes do lançamento.
