# Serviço de identidade da plataforma (fase 2)

Serviço Node.js independente do processo de jogo, em `services/platform-auth/`. Implementa cadastro com senha (scrypt), login/logout, sessão opaca por cookie HttpOnly, verificação de e-mail, solicitação/consumo de recuperação, exclusão de conta e Google OpenID Connect Authorization Code com PKCE; solicitação operacional de reenvio de verificação sem enumeração de contas. As rotas de mutação exigem origem permitida, `application/json` e cabeçalho `X-CSRF-Token`; sessão nunca é enviada em JSON. A persistência é PostgreSQL próprio com migração parametrizada e o domínio aceita store injetável (há store em memória para testes).

O serviço não cria ou associa automaticamente conta de guilda. O vínculo de identidade Google usa `(issuer, sub)` estável; e-mail idêntico nunca é usado para auto-link. Cadastro exige nome (1–80 caracteres após trim) e `ageConfirmed: true` (não coleta nem armazena nascimento); o perfil inclui o nome. Evidências `age_confirmed_at`, `terms_accepted_at` e `privacy_accepted_at` guardam o instante da confirmação/aceites, e as versões configuradas de termos e privacidade devem coincidir com as explicitamente aceitas. Nenhum texto legal é fornecido por este serviço.

## Execução e testes

Requer Node.js 20+ e PostgreSQL. No diretório deste serviço:

```sh
npm ci
npm test
```

Para executar, configure `DATABASE_URL`, `TERMS_VERSION`, `PRIVACY_VERSION`, `ALLOWED_ORIGINS`, `MAILER_MODULE` e os parâmetros Google quando necessário; aplique as migrations incrementais com `npm run migrate`, depois `npm start`. O exemplo `.env.example` lista nomes, sem valores de ambiente. `MAILER_MODULE` deve apontar para um módulo confiável cujo `default` exporte `{ send({to,type,token}) }`; tokens são transmitidos somente a essa interface e não são devolvidos pela API ou escritos em logs. Sem mailer, os fluxos que exigem envio ficam indisponíveis. O middleware de e-mail não está incluído.

Rotas: `POST /v1/register`, `POST /v1/login`, `POST /v1/logout`, `GET /v1/session`, `POST /v1/email/verification/request` (resposta uniforme `202 {"accepted":true}`; só envia mensagem se a conta existir e ainda não estiver verificada), `POST /v1/email/verify`, `POST /v1/password/recovery`, `POST /v1/password/reset`, `DELETE /v1/account`, `POST /v1/oidc/google/start` (body exige `ageConfirmed: true` e as versões atuais em `termsVersion` e `privacyVersion`) e `GET /v1/oidc/google/callback`. Toda mutação HTTP precisa dos cabeçalhos `Origin` (em `ALLOWED_ORIGINS`), `Content-Type: application/json` e `X-CSRF-Token: same-origin`. Login e sessão de browser usam cookie; cookies têm Secure configurável via `COOKIE_SECURE`, SameSite via `COOKIE_SAMESITE` e opções de nome/path/domain via `SESSION_COOKIE_NAME`, `COOKIE_PATH`, `COOKIE_DOMAIN`. O padrão é cookie host-only `__Host-khaaos_session` seguro. Em ambiente sem TLS, Secure não deve ser desativado fora de testes locais isolados.

## Limitações e gates para produção

Esta entrega é código-fonte, não prova de instalação ou provisionamento. Antes de produção são necessários: VPS/ambiente de identidade realmente isolado do game-runtime; DNS e TLS; credenciais e URI de callback Google configuradas; SMTP/fornecedor de e-mail e templates operacionais; PostgreSQL provisionado, endurecido e monitorado; política legal revisada e versões publicadas; política de retenção/privacidade e procedimento de suporte; backups e ensaios de restore; gestão/rotação de segredos; limites de taxa, monitoramento, alertas e revisão de segurança; e desenho/consentimento explícitos de integração com o game-service. Não há integração de runtime, interface de usuário, migração de contas de guilda ou material legal nesta fase.

A camada HTTP está intencionalmente enxuta: deployment ainda precisa de rate limiting, controle de abuso, cabeçalhos de proxy cuidadosamente configurados, observabilidade sem dados pessoais e teste de segurança independente. Migração não é aplicada automaticamente. A conta Google existente por e-mail não é vinculada automaticamente; conflito de e-mail falha sem alterar identidades.

### CORS e cookie cross-subdomain

`ALLOWED_ORIGINS` é uma lista separada por vírgulas de origins exatos (scheme/host/porta). Preflight `OPTIONS` aceita somente origins nela presentes; respostas autorizadas incluem `Access-Control-Allow-Origin` explícito, `Access-Control-Allow-Credentials: true`, métodos/headers mínimos e `Vary: Origin`. Requests de origins não autorizadas não recebem cabeçalhos CORS. Para browser `https://gcodegames.top` → `https://auth.gcodegames.top`, use `credentials: 'include'` no cliente e inclua exatamente `https://gcodegames.top` em `ALLOWED_ORIGINS`; cookie de sessão permanece host-only em `auth.gcodegames.top`, `Secure`, `HttpOnly`, `SameSite=Lax`.

OIDC exige `ageConfirmed: true` no início e persiste a confirmação junto ao state; states antigos/sem confirmação são recusados. O schema exige migration atualizada antes de executar a versão nova. Criação OIDC e transições de tokens/email/senha/sessões usam transações PostgreSQL; stores em memória refletem as mesmas operações atômicas no processo.

`COOKIE_SECURE=false` em `NODE_ENV=production` impede inicialização. Cookies são validados para evitar injeção em headers. Erros de JSON retornam `400 invalid_json` sem detalhe interno; logout e exclusão retornam `204` sem body.

Os gates de produção continuam abertos: rate limiting/controle de abuso; integração real de email/SMTP; DNS/TLS; provisionamento e operação do PostgreSQL; backups e ensaios de restore; revisão legal e segurança independente; e integração explícita com runtime. Este trabalho não configura nem comprova deploy/produção.
