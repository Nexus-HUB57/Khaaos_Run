# Cadastro, QG e Alistamento EP555 — entrega 2026-12-19

**Decisão de Lucas (2026-12-19):** criar o sistema de cadastro e alistamento
naquele fluxo — abertura → congela neon → cadastro → QG → Alistamento EP555 +
juramento → ponte ao CIGKV — **sem entrada live action nesta execução** (a
decisão live action segue registrada para frente própria) e **sem pagamento
gated**.

## O que nasceu

- **Abertura pulável de 7 s** com pôster KR/neon, sem som automático e sem
  vídeo: o G100 nunca espera a abertura para jogar.
- **Congela neon sempre** (correção de Lucas, 2026-12-19 22:35 BRT):
  tela preta, marca d'água KR e "FAÇA SEU CADASTRO — OU GAME OVER" em
  todo carregamento. Sessão salva não pula o ritual: o freeze oferece
  "CONTINUAR COMO [nome]" ou "TROCAR DE CONTA" (encerra a sessão e
  pede login). A marca de passagem do QG é de uso único e curta — vale
  só no retorno imediato da troca de mundo, nunca num reload qualquer.
- **Cadastro simples:** nome de guerra, e-mail, senha e consentimento.
  Login com a mesma conta. Google aparece como "em breve" — provedor de
  identidade é decisão da Fase 0, não se finge integração.
- **QG em camadas:** resumo (avatar, nome, posto, XP, guilda) e cartões
  WarBag, Forja do Armeiro, War'I, Bankhaaos (só vitrine "em breve", sem
  saldo), especialização e configurações. Sair e apagar a conta do aparelho.
- **Alistamento EP555:** resumo do regramento, juramento Zheers e confirmação
  explícita; a conta vira **ZHEERS**. O texto do juramento é proposta do
  orquestrador aguardando aprovação de Lucas.
- **Ponte ao CIGKV:** primeira incursão revela o modal de inserção já vivo do
  boot (boot vivo preservado), no cenário CIGKV.

## Honestidade de fase

A conta é **local-first neste aparelho** enquanto o backend de identidade no
VPS (Fase 2 de `Docs/Diretrizes_Cadastro_Acesso_Plataforma.md`) não existe:
sem sincronização entre aparelhos, sem verificação de e-mail e sem recuperação
remota de senha. A senha nunca é gravada em texto puro — só sal aleatório +
PBKDF2-SHA256 (100 mil iterações, WebCrypto). Pagamento, taxa, KRC e saldo
Bankhaaos seguem **[GATED]** até compliance: zero código de cobrança e zero
promessa.

## Arquitetura

`game-runtime/src/game3d/platformEntry3d.js`, sem imports, no chunk leve
`game-bootstrap`, ligado pelo `bootstrap.js` **antes** de baixar o runtime
pesado — mesma régua do boot vivo. `?platform=off` desliga a entrada para
diagnóstico. Guarda: `game-runtime/test/cadastro-alistamento-plataforma.test.js`.

## Gate de aceite

Reteste de Lucas no G100 com BUILD confirmado no F3: abertura pulável →
cadastro → QG → juramento → CIGKV, em retrato e paisagem, sem botão morto.
Decisões que seguem de Lucas: texto final do juramento, provedor Google,
backend de identidade no VPS e a entrada live action em frente própria.
