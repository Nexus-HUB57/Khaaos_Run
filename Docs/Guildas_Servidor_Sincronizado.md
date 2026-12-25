# Guildas — Servidor Sincronizado

**Ordem de Lucas (2026-12-24):** ao ver "Aguardando servidor de guildas"
no G100, mandou **corrigir, ativar e sincronizar**. Checkout autorizado
da main `5c7ad2e`. Nível Devs PhD, sem alucinações: nenhum membro, nome,
posto ou XP inventado; economia KRC segue gated até compliance.

## O que existe agora

- **Conta no servidor**: `POST /auth/register` (nome/e-mail/senha com
  scrypt) e login por e-mail no `POST /auth/login` existente, sem
  quebrar usuários estáticos/OIDC. O QG registra/loga no servidor ao
  cadastrar/entrar localmente e guarda o token
  (`KR_SERVER_SESSION_V1`); servidor fora do ar é dito na tela, nunca
  fingido como sincronização. Guilda local legada migra de verdade
  (fundar/entrar) no primeiro sync; conflito é nomeado.
- **Store durável** (`game-runtime/server/guilds.js`): JSON atômico em
  `.data/guilds.json` (preservado no deploy da VPS) ou PostgreSQL com
  `KR_GUILD_STORE=postgres` + migration `004_guild_state.sql`
  (documento versionado, lock otimista por revisão). Mutações
  serializadas com rollback em memória em caso de erro.
- **API autenticada** (ator sempre do token, nunca do corpo):
  `GET /guilds/me`, `GET /guilds` (ranking pela soma do XP do
  servidor), `POST /guilds` (fundar = Alto Líder automático, cânone
  da #661), `POST /guilds/:id/join` e `POST /guilds/join` (por nome),
  `POST /guilds/me/leave` (sucessão pelo Gestor, depois Alto Comando
  na ordem canônica, depois membro mais antigo; guilda vazia dissolve),
  `POST /guilds/me/expel` (só Alto Líder), `POST /guilds/me/appoint`
  (Alto Comando nomeado pelo Alto Líder), `POST /guilds/me/trenches`
  (abertas/fechadas + XP mínimo), `POST /guilds/me/allies` (aliadas
  permitidas no chat), `GET/POST /guilds/me/chat` (exclusivo para
  membros e aliadas permitidas), `GET/POST /guilds/me/mural`
  (Alto Líder/Alto Comando publicam, membros leem).
  Limite oficial de 100 membros, nome único, erros honestos com código.
- **Hierarquia**: Alto Líder → Gestor → Estrategista → Executor →
  Analista → Head Hunter nomeados; Coordenação de Guerra computada
  por XP real (3 Espiões, 3 Armeiros, 4 Especialistas) entre os
  demais; restantes Cabeças de Prego. Sucessão por inatividade maior
  que 3 dias roda antes de registrar atividade do ator.
- **XP sem inventar**: nasce 0 no servidor e só o servidor concede —
  XP real de partida entra no fim da partida (`grantXp` interno,
  idempotente por `matchId+user`). Nenhuma rota aceita XP do cliente.
  Ranking soma XP real; hoje pode ser 0 para todos, e a tela diz isso.
- **Cliente sincronizado**: base configurável por `?api=`; em
  `gcodegames.top` aponta para o runtime da VPS
  (`staging.143-95-213-237.sslip.io`); em dev, same-origin com proxy
  do Vite. CORS restrito às origens da plataforma
  (`KR_CORS_ORIGINS`). Painel renderiza membros, hierarquia com nomes
  reais, ranking, trincheiras, chat e mural vindos do servidor;
  estado local é cache, não fonte da verdade.
- **Economia continua gated**: Loja, baús diários, taxa/Cofre e
  Suborno do Armeiro seguem desenho canônico desabilitado — sem
  cobrança, saldo ou compra. Compliance KRC não foi resolvido.

## Ativação (merge não é ativação)

1. Lucas mergeia a PR.
2. Deploy do client estático sobe sozinho no push da main
   (`game-runtime/**`).
3. **Deploy manual do runtime na VPS** pelo workflow
   `vps-staging-deploy` (serviço `khaaos-staging`), com health gate em
   `/healthz`. Sem esse passo, o backend novo não está no ar.
4. Reteste no G100: sair e entrar de novo (para nascer a sessão do
   servidor), abrir Guilda, fundar/entrar, nomear, chat, mural.

## Fora desta etapa (nomeado, não fingido)

- Sem fogo amigo interno no ring (enforcement em partida).
- Baús diários, taxa/Cofre, loja e Suborno (compliance KRC).
- Morte como gatilho de sucessão (só saída/expulsão/inatividade >3d).
- Recuperação de senha e verificação de e-mail.

## Prova

- `game-runtime/test/guildas-servidor.test.js`: e2e HTTP real com dois
  jogadores — cadastro, login, fundar, entrar, nomear, chat, mural,
  XP idempotente, trincheiras/XP mínimo, saída com sucessão e
  sucessão por inatividade >3 dias.
- `game-runtime/test/qg-guildas.test.js`: contrato da tela
  sincronizada, economia gated preservada.

## Confirmar sem senha (Lucas, 2026-12-25)

Veredito G100 01:48: cartão pedindo senha, botão estático, sem
sincronizar. Correção: botão **Confirmar**, jogador já logado não
digita senha de novo.

- Chave do aparelho: segredo aleatório de 32 bytes gerado no cliente,
  guardado na conta local; servidor guarda só o hash (scrypt).
- `POST /auth/device-confirm`: conta nova nasce vinculada ao aparelho;
  conta vinculada só abre com a mesma chave; conta com senha e sem
  vínculo **não** abre por confirmação (409 `device_not_linked`) —
  vínculo nasce no cadastro/login com senha (sessão autenticada chama
  o mesmo endpoint com token) e daí o Confirmar basta.
- Toque responde na hora: botão trava com "SINCRONIZANDO…", estado
  dentro do cartão; servidor fora é nomeado no cartão, nunca fingido.
- Guilda local legada migra no Confirmar: inexistente no servidor é
  fundada por quem confirma, que ocupa o posto mais alto (Alto Líder)
  e a hierarquia passa a refletir o fundador vindo do servidor.
- Ativação: merge + deploy do client + deploy do runtime na VPS
  (`vps-staging-deploy`); sem o runtime novo, o endpoint não existe
  em produção e a tela diz servidor indisponível.
