# Harmony Link

**Música que conecta propósito.** Uma plataforma premium que aproxima músicos disponíveis de igrejas que precisam de instrumentistas e vozes para seus cultos.

![Landing page do Harmony Link](docs/screenshots/landing.png)

## Visão geral

O Harmony Link foi desenhado como um produto completo — não apenas uma landing page. A entrega inclui:

- **Experiência pública:** landing premium, perfis públicos de músicos, páginas legais (Privacidade, Termos, Segurança) e uma história de marca.
- **Autenticação e roteamento inteligente:** login/cadastro, consentimento LGPD, seleção de perfil para contas híbridas e direcionamento por papel.
- **Dashboard do músico:** agenda visual, abertura de turnos, convites com aprovação/recusa, portfólio, histórico de avaliações, estatísticas e plano Premium.
- **Dashboard da igreja:** busca avançada com filtros por instrumento, estilo, data, turno, distância e avaliação; favoritos; convites em lote; acompanhamento de pagamentos protegidos e perfil institucional.
- **Fluxo de agendamento:** solicitação → aprovação/recusa com mensagem → confirmação → exportação para Google Agenda e Apple Calendar → avaliação mútua 12h depois.
- **Cancelamento com regra de 48h:** validada na interface e documentada para o backend.
- **Monetização:** planos gratuitos e Premium para músicos e igrejas, taxa de intermediação de 8%, vouchers de 3 meses e espaços publicitários B2B nativos.
- **Backoffice administrativo:** métricas, gestão de pessoas, financeiro e gerador de vouchers com rastreio de resgate.
- **Privacidade e LGPD:** centro de privacidade, exportação de dados, solicitação de exclusão, consentimentos e documentação de segurança.

## Capturas

| Dashboard do músico | Busca da igreja |
| --- | --- |
| ![Dashboard do músico](docs/screenshots/musician-dashboard.png) | ![Busca avançada](docs/screenshots/church-search.png) |

| Backoffice de vouchers | Experiência mobile |
| --- | --- |
| ![Vouchers](docs/screenshots/admin-vouchers.png) | ![Mobile](docs/screenshots/mobile.png) |

## Stack

- **Frontend:** React 19, TypeScript, Vite, React Router (HashRouter), Lucide e CSS autoral.
- **Tipografia:** Manrope (texto) e Fraunces (display), auto-hospedadas via Fontsource.
- **Backend de produção:** Supabase (PostgreSQL, Auth, Storage, Edge Functions), SQL em [`supabase/migrations`](supabase/migrations).
- **Pagamentos:** Stripe (Pix e cartão), com retenção na plataforma e repasse após o evento via Edge Functions.
- **Hospedagem:** GitHub Pages pelo workflow em [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

## Rodando localmente

Pré-requisitos: Node.js 22+ e pnpm 10+.

```bash
pnpm install
pnpm dev
```

Abra `http://127.0.0.1:5173`.

Para gerar a versão de produção:

```bash
pnpm build
pnpm preview
```

### Contas de demonstração

No modo demonstração, abra **Entrar → Explorar com uma conta de demonstração**. A senha padrão é `harmony123`.

| Perfil | E-mail | O que explorar |
| --- | --- | --- |
| Músico | `ana@harmonylink.app` | Agenda, convites, perfil, avaliações, upgrade e vouchers |
| Igreja | `igreja@harmonylink.app` | Busca, favoritos, convites, pagamento protegido e plano Igreja Premium |
| Híbrido | `isabela@harmonylink.app` | Tela de seleção de perfil e alternância entre contextos |
| Admin | `admin@harmonylink.app` | Backoffice, voucher generator, pessoas e financeiro |

Código de cortesia demonstrativo: **HARMONY3** (3 meses de Premium, disponível para músico ou igreja).

### Testes de fumaça

Com `pnpm preview` rodando em `http://127.0.0.1:4173` e o Google Chrome instalado:

```bash
pnpm test:e2e
```

Os testes cobrem rotas públicas, login, agenda, aprovação de convite, voucher, exportação LGPD, busca, favoritos, convites em lote, backoffice, roteamento híbrido e layout mobile. Para usar outro navegador, defina `CHROME_PATH`.

## Estrutura do projeto

```text
src/
  components/      # UI, cards, modais de agendamento e página de planos
  context/         # AppContext: sessão, dados, reputação, agenda, vouchers
  data/            # seed demonstrativo, estados, cidades/IBGE e anúncios
  lib/             # utilitários, calendário .ics, geolocalização e Supabase
  pages/           # landing, autenticação, perfis públicos, app e admin
supabase/
  migrations/      # schema, RLS, regras de negócio, storage e anúncios
  functions/       # notificações, pagamento e repasses
  optional-cron.sql
docs/
  ARCHITECTURE.md  # decisões, fluxos e modelo de dados
  LGPD.md          # inventário de dados, bases legais e operação
  ASSETS.md        # créditos das fotografias de demonstração
```

## GitHub Pages

O workflow já está configurado para publicar a branch `main` no GitHub Pages usando o artefato `dist`.

1. Crie um repositório e envie o projeto:

   ```bash
   git init
   git add .
   git commit -m "feat: Harmony Link"
   git branch -M main
   git remote add origin https://github.com/<seu-usuario>/harmony-link.git
   git push -u origin main
   ```

2. No repositório, abra **Settings → Pages** e selecione **GitHub Actions** como source.
3. Opcionalmente, configure **Variables** e **Secrets** para o Supabase:
   - `VITE_SUPABASE_URL` em *Variables*
   - `VITE_SUPABASE_ANON_KEY` em *Secrets* (a chave anon é pública por natureza, mas mantê-la em secret evita exposição acidental em logs).
4. O endereço final será semelhante a `https://<seu-usuario>.github.io/harmony-link/`.

O `HashRouter` e o `base: './'` fazem a aplicação funcionar em project pages sem configuração adicional. O `404.html` redireciona caminhos desconhecidos de volta ao app.

## Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. Instale a CLI e vincule o projeto:

   ```bash
   supabase login
   supabase link --project-ref <project-ref>
   supabase db push
   ```

3. Ative **pg_cron** no painel (Database → Extensions) e execute [`supabase/optional-cron.sql`](supabase/optional-cron.sql) para expiração de Premium, lembretes, avaliações e conclusão de eventos.
4. Para transformar um usuário em administrador, edite o usuário em **Authentication → Users** e adicione em **App Metadata**:

   ```json
   { "role": "admin" }
   ```

   O papel de admin **nunca** é armazenado em `profiles.roles` nem aceito de `user_metadata`.
5. Configure **Authentication → URL Configuration** com a URL do GitHub Pages e `http://127.0.0.1:5173/*`.
6. Faça deploy das Edge Functions:

   ```bash
   supabase functions deploy create-payment
   supabase functions deploy stripe-webhook --no-verify-jwt
   supabase functions deploy dispatch-notifications --no-verify-jwt
   supabase functions deploy release-payments --no-verify-jwt
   supabase functions deploy process-refunds --no-verify-jwt
   ```

7. Configure os secrets das funções:

   ```text
   SUPABASE_SERVICE_ROLE_KEY
   RESEND_API_KEY, RESEND_FROM
   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
   CRON_SECRET
   APP_PUBLIC_URL (ex.: https://seu-usuario.github.io/harmony-link)
   ```

8. No Stripe, habilite **Connect** para os músicos, configure o webhook para `/functions/v1/stripe-webhook` e crie os eventos:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `charge.refunded`

9. Copie `.env.example` para `.env.local` e preencha as variáveis do frontend.

> [!IMPORTANT]
> **Estado desta entrega.** O frontend incluído é um protótipo funcional em modo demonstração, com persistência local para permitir avaliar todos os fluxos sem credenciais. O schema Supabase, as políticas RLS, as RPCs, o storage e as Edge Functions estão prontos em `supabase/`; a ativação do adaptador remoto no frontend e a publicação real dependem de um projeto Supabase e de um repositório GitHub com as credenciais do titular. Nenhuma credencial foi fornecida neste ambiente.

## Segurança e LGPD

- **RLS em todas as tabelas**, com helpers `security definer` de escopo mínimo.
- **Campos privilegiados protegidos por trigger:** plano, validade do Premium, reputação, selo verificado e papéis não podem ser alterados pelo cliente.
- **Vouchers** só são emitidos/resgatados por RPCs auditadas; o resgate é atômico e de uso único.
- **Pagamentos** são calculados no servidor; o navegador nunca informa o valor.
- **Endereço da igreja** fica em tabela separada (`church_locations`) e só é acessível à própria igreja, admins e músicos com convite confirmado.
- **Avaliações** são liberadas exatamente 12h após o evento, com autoria derivada no servidor.
- **Exportação e exclusão de dados** possuem RPCs dedicadas e registro de auditoria.
- **Consentimento** de cadastro, consentimento específico para contexto religioso e opt-in de marketing são registrados separadamente com versão do termo.
- **Estornos** de eventos cancelados são processados antes de qualquer repasse.

Leia [docs/LGPD.md](docs/LGPD.md) para o inventário de dados e o playbook de direitos dos titulares.

## Roteiro pós-MVP

- Ativar o adaptador Supabase no frontend e testes de integração ponta a ponta.
- Integrar o checkout Stripe ao modal de pagamento (o fluxo visual já existe).
- Implementar chat interno entre músicos e igrejas.
- Push real com VAPID + inscrição persistida.
- Painel de moderação de avaliações e denúncias.
- Aplicativo nativo/PWA com notificações em segundo plano.
- Testes de acessibilidade WCAG 2.2 AA com auditoria externa.

## Licença e assets

Código e identidade visual: projeto Harmony Link. As fotografias usadas na demonstração são provenientes do Unsplash e estão creditadas em [docs/ASSETS.md](docs/ASSETS.md). Substitua-as por conteúdo licenciado da marca antes de uma publicação comercial.
