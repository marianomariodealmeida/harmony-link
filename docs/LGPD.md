# Privacidade e LGPD · Harmony Link

> Este documento é a referência de engenharia e operação. Não substitui parecer jurídico. Antes do lançamento, revise com o encarregado de dados e o jurídico da empresa.

## 1. Papéis e governança

- **Controlador:** Harmony Link (definir razão social, CNPJ e endereço no lançamento).
- **Encarregado (DPO):** `privacidade@harmonylink.app` (substituir por pessoa/empresa nomeada e publicar no site).
- **Operadores:** Supabase, Stripe, Resend, provedor de push e hospedagem. Formalizar contratos com cláusulas de proteção de dados.
- **Comitê:** produto, engenharia, suporte e jurídico. Reunião trimestral de revisão de incidentes, pedidos e métricas de privacidade.

## 2. Inventário de dados

| Dado | Finalidade | Base legal | Retenção | Compartilhamento |
| --- | --- | --- | --- | --- |
| Nome, e-mail, cidade/UF | Identidade, busca local, acesso | Execução de contrato (art. 7, V) | Enquanto ativo + 30 dias após exclusão | Supabase, provedor de e-mail |
| Senha | Autenticação | Execução de contrato | Hash no Auth; enquanto ativo | Supabase Auth |
| Foto, biografia, instrumentos, estilos, portfólio | Perfil público e conexão | Consentimento + execução de contrato | Enquanto ativo | Supabase Storage; exibição pública conforme preferência |
| Denominação, vínculo com igreja e histórico de eventos | Natureza do serviço de conexão | **Consentimento explícito para dado sensível (art. 11, I)**, quando aplicável | Enquanto ativo; anonimização no encerramento | Igrejas/músicos participantes |
| Endereço e coordenadas da igreja | Logística do evento | Execução de contrato + legítimo interesse de segurança | Enquanto ativo | Apenas participantes confirmados e admin |
| Disponibilidade e agenda | Viabilizar convites | Execução de contrato | Até 90 dias após a data | Músicos, igrejas e admin |
| Convites, mensagens, aprovações | Prestação do serviço e histórico | Execução de contrato | 5 anos para defesa de direitos | Participantes |
| Avaliações e nota média | Confiança e reputação | Consentimento + legítimo interesse | Enquanto ativo; histórico pode ser anonimizado | Público autenticado |
| Pagamentos e notas fiscais | Cobrança, repasse, obrigação legal | Execução de contrato + obrigação legal | 5 anos (fiscal) | Stripe, contabilidade |
| Consentimentos e preferências | Prova de conformidade | Obrigação legal / legítimo interesse | 5 anos após revogação | Admin restrito |
| Logs de acesso e auditoria | Segurança e prevenção a fraude | Legítimo interesse / obrigação legal (Marco Civil) | 6 meses mínimos | Admin restrito |
| Localização aproximada | Cálculo de distância | Consentimento para geolocalização precisa; cidade é contratual | Sessão ou cache local | Não é exibida com precisão ao público |
| Currículo/portfólio com vídeo | Divulgação profissional | Consentimento | Até remoção pelo titular | Igrejas autenticadas |

### Dado sensível e contexto religioso

O Harmony Link opera em contexto de comunidades religiosas. A associação de uma pessoa a uma igreja ou a um evento pode revelar **convicção religiosa**, enquadrada como dado pessoal sensível pela LGPD. Por isso:

- O cadastro exige consentimento específico e destacado para o tratamento desses dados.
- O titular escolhe o que aparece publicamente; o perfil pode ser pausado.
- O acesso ao endereço de cultos e à agenda é limitado a participantes.
- Não usamos esse dado para publicidade comportamental.
- A base de consentimento deve ser registrada com data, versão do termo e origem.

## 3. Princípios aplicados

1. **Finalidade:** cada campo tem uma finalidade documentada.
2. **Minimização:** endereço em tabela privada; localização precisa não é exibida; não coletamos telefone, documento ou dados de cartão no app.
3. **Transparência:** Política de Privacidade e centro de privacidade no produto.
4. **Segurança:** RLS, criptografia em trânsito, segregação de chaves, auditoria.
5. **Prevenção:** validações no banco, limites de upload e moderação.
6. **Não discriminação:** reputação não pode ser usada para práticas ilícitas; revisar algoritmo e possibilidade de contestação.
7. **Prestação de contas:** auditoria e documentação de decisões.

## 4. Direitos dos titulares — operação

| Direito | Canal | Prazo | Evidência |
| --- | --- | --- | --- |
| Confirmação e acesso | App → Privacidade → Exportar meus dados; RPC `export_my_data()` | Imediato (automático) | Log `lgpd.exported` |
| Correção | Edição de perfil no app | Imediato | Histórico de alteração/auditoria |
| Portabilidade | Export JSON | Imediato | Arquivo entregue |
| Eliminação | App → Solicitar exclusão; RPC `request_account_deletion()` | 15 dias corridos | Ticket + `lgpd_requests` |
| Revogação de consentimento | Preferências de marketing; exclusão para dados sensíveis | Imediato para marketing; fluxo de exclusão para o restante | Registro de opt-out |
| Oposição a tratamento | E-mail ao DPO | 15 dias | Análise jurídica registrada |
| Informação sobre compartilhamento | Política + resposta do DPO | 15 dias | Documento |

Fluxo de exclusão:

1. Pedido entra em `lgpd_requests` com status `processing`.
2. Suporte valida identidade e conflitos (pagamentos, disputas, obrigação fiscal).
3. Conta é desativada; dados pessoais são eliminados ou anonimizados em até 15 dias.
4. Registros fiscais e de segurança são mantidos apenas pelo prazo legal.
5. O titular é informado e o admin marca `completed`.

## 5. Retenção e descarte

- **Conta ativa:** dados necessários ao serviço.
- **Exclusão:** remoção/anonimização em até 30 dias (meta operacional de 15).
- **Backups:** ciclo de 30 dias; o descarte lógico propaga no próximo ciclo.
- **Financeiro:** 5 anos por obrigação fiscal.
- **Logs:** mínimo de 6 meses.
- **Mensagens e avaliações:** histórico pode ser anonimizado preservando a integridade das médias.
- Revisão trimestral de tabelas e buckets sem uso.

## 6. Segurança

### Controles técnicos

- HTTPS/TLS em todas as comunicações.
- Supabase Auth com senhas protegidas por hash, tokens de curta duração e PKCE.
- RLS em todas as tabelas e políticas deny-by-default.
- `security definer` com `search_path = ''` nas funções privilegiadas.
- Validação de assinatura de webhook.
- Campos sensíveis imutáveis por trigger.
- Buckets com limite de tamanho e MIME type.
- Chaves de serviço apenas em secrets dos Edge Functions; nunca no bundle.
- Exportação automática e auditável.

### Controles organizacionais

- Acesso administrativo nominal, com MFA no GitHub/Supabase/Stripe.
- Revisão trimestral de admins.
- Rotação de secrets e remoção imediata em desligamentos.
- Treinamento de suporte sobre sigilo e direitos dos titulares.
- Canal `seguranca@harmonylink.app` para vulnerabilidades.

## 7. Subprocessadores

| Fornecedor | Serviço | Região preferencial | Salvaguardas |
| --- | --- | --- | --- |
| Supabase | Banco, Auth, Storage, Functions | São Paulo (`sa-east-1`) quando disponível/contratado | DPA e cláusulas contratuais |
| Stripe | Pagamentos e repasses | EUA/global | PCI-DSS, SCCs |
| Resend | E-mail transacional | EUA | DPA, minimização do conteúdo |
| Provedor de push | Web Push | Global | Apenas endpoint e chaves públicas |
| GitHub | Hospedagem estática | Global | Nenhum dado pessoal no build |

Confirmar região e contrato de cada fornecedor antes do go-live. Se houver transferência internacional, documentar base legal e cláusulas-padrão.

## 8. Incidentes

1. **Detecção e contenção** em até 1 hora útil.
2. **Triagem:** quais dados, quantos titulares, risco/dano relevante.
3. **Notificação:** ANPD e titulares em prazo razoável quando houver risco relevante (art. 48).
4. **Comunicação:** linguagem clara, medidas recomendadas, canal de dúvidas.
5. **Pós-incidente:** causa raiz, ações corretivas, teste de regressão e atualização da política.
6. **Registro:** timeline, decisões, evidências e lições aprendidas por 5 anos.

## 9. Cookies e rastreamento

O app não usa cookies de publicidade comportamental. A sessão da demo fica em `localStorage`; em produção, o Supabase Auth usa armazenamento seguro no navegador. Anúncios B2B são nativos e claramente identificados, sem perfilamento individual. Caso analytics seja adicionado, será necessário banner de consentimento e atualização desta política.

## 10. Checklist de lançamento

- [ ] Razão social, CNPJ e DPO publicados.
- [ ] Revisão jurídica dos Termos e da Política.
- [ ] DPA assinado com cada operador.
- [ ] Região dos dados definida e comunicada.
- [ ] Teste de restauração de backup.
- [ ] Revisão de RLS com tentativa de acesso indevido (matriz de papéis).
- [ ] Processo de atendimento e SLA de 15 dias.
- [ ] Registro de consentimento versionado.
- [ ] Política de retenção e rotina de descarte.
- [ ] Plano de resposta a incidentes testado.
- [ ] Acessibilidade e canais de acessibilidade comunicados.
- [ ] Medidas de segurança de contas administrativas (MFA, least privilege).
