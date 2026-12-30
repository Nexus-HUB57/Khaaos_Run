# Cadastro, QG e Alistamento EP555 — atualização 2026-12-28

**Decisão de Lucas (2026-12-19):** criar o sistema de cadastro e alistamento
naquele fluxo — abertura → congela neon → cadastro → QG → Alistamento EP555 +
juramento → ponte ao CIGKV — **sem entrada live action nesta execução** (a
decisão live action segue registrada para frente própria) e **sem pagamento
gated**.

## O que nasceu

- **Abertura pulável de 12 s** com pôster KR/neon no primeiro quadro e sem som automático.
  A prova visual segue o storyboard aprovado como direção, não como arte final; o G100 não espera asset remoto.
- **Congela neon sempre** (correção de Lucas, 2026-12-19 22:35 BRT):
  tela preta, marca d'água KR e "FAÇA SEU CADASTRO — OU GAME OVER" em
  todo carregamento. Sessão salva não pula o ritual: o freeze oferece
  "CONTINUAR COMO [nome]" ou "TROCAR DE CONTA" (encerra a sessão e
  pede login). A retomada também exige confirmação de 18+. A marca de passagem do QG é de uso único e curta — vale
  só no retorno imediato da troca de mundo, nunca num reload qualquer.
- **Cadastro e login:** modo local-first continua disponível; a integração de cliente remoto usa e-mail/senha e Google OIDC quando configurada. Cadastro remoto exige 18+, versões legais atuais e senha de pelo menos 12 caracteres. O login local/remoto também exige confirmação 18+. A UI oferece pedidos de verificação e recuperação, mas ainda não consome tokens de verificação/reset nem completa callback/retomada OIDC.
- **QG em camadas:** resumo (avatar, nome, posto, XP, guilda) e cartões
  WarBag, Forja do Armeiro, War'I, Bankhaaos (só vitrine "em breve", sem
  saldo), especialização e configurações. Sair e apagar a conta do aparelho.
- **Alistamento EP555:** resumo do regramento, juramento Zheers e confirmação
  explícita; a conta vira **ZHEERS**. O texto do juramento é proposta do
  orquestrador aguardando aprovação de Lucas.
- **Ponte ao CIGKV:** primeira incursão revela o modal de inserção já vivo do
  boot (boot vivo preservado), no cenário CIGKV.

## Honestidade de fase

A interface agora tem um cliente opcional para o serviço remoto; sem `VITE_AUTH_BASE_URL`, continua em modo local-first. O serviço foi mergeado na PR #712 (commit `1692b3ea42f581c6c1dbae4c2b2182606985cad8`), mas não está provisionado nem implantado. A PR #711 (commit `2da615941ba9bbe8376627d75b1e55d60892895a`) também foi mergeada. A integração de UI está em `feat/team-builder-phase2-ui-20261228`, validada em testes/build locais e preparada para revisão nesta branch; merge e deploy permanecem pendentes.

A sessão remota identifica o usuário, mas não cria nem vincula perfil local, QG ou Guildas; a separação é intencional até integração explícita. Contas locais existentes continuam acessíveis por escolha explícita, sem fallback automático após falha remota. Não houve teste de callback/cookie em browser real.
A senha local nunca é gravada em texto puro — só sal aleatório + PBKDF2-SHA256
(100 mil iterações, WebCrypto). Pagamento, taxa, KRC e saldo Bankhaaos seguem
**[GATED]** até compliance: zero código de cobrança e zero promessa.

## Arquitetura

`game-runtime/src/game3d/platformEntry3d.js`, sem imports, no chunk leve
`game-bootstrap`, ligado pelo `bootstrap.js` **antes** de baixar o runtime
pesado — mesma régua do boot vivo. `?platform=off` desliga a entrada para
diagnóstico. Guarda: `game-runtime/test/cadastro-alistamento-plataforma.test.js`.

## Gate de aceite

Reteste de Lucas no G100 com BUILD confirmado no F3: abertura pulável →
cadastro → QG → juramento → CIGKV, em retrato e paisagem, sem botão morto.
Testes locais da revisão: `npm test` com 2.513 aprovados, 13 ignorados e zero falhas; teste focal 11/11; `npm run build` passou (523 módulos; chunks acima de 500 kB geram aviso). Permanecem pendentes: reteste de Lucas no G100; consumo de tokens de verificação/reset e callback/retomada OIDC na UI; provisionamento Google/SMTP/PostgreSQL, DNS/TLS, backups/restore, rate limiting/controles de abuso, revisão legal e de segurança independente e integração explícita com game-service. O texto final do Juramento aguarda aprovação. Nenhum deploy ou gate operacional foi concluído.
