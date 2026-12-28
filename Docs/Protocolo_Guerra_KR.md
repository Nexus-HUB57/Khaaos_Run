# Protocolo de Guerra KR — Regras da Guerra do Khaaos

- **Versão:** 1.2.0 · **Data:** 2026-12-27 · **Autoridade do cânone:** Lucas Thomaz
- **Estado:** gated/test-only. Nenhuma cobrança real está ativa, nenhum
  prêmio está prometido e nenhum vídeo/áudio está pronto por este documento.
- **Código:** `server/game/warProtocol.ts` (módulo puro servidor) ·
  **Testes:** `tests/official/war-protocol.test.ts` ·
  **Conteúdo versionado:** `Docs/guerra/` (Manual, manuscrito, manifesto com
  hash SHA-256).

## 1. Reconciliação de cânone (supersessão sem apagar histórico)

Para a **Guerra oficial**, a regra nova de Lucas (2026-12-26) **supersede**:

| Regra antiga | Onde vive (histórico preservado) | Regra vigente |
|---|---|---|
| POJ: CIGKV abre aos 500.000 inscritos | `game-runtime/src/game3d/poj.js` (`CIGKV_TRIGGER: 500_000`) | CIGKV libera por Zheers após a Taxa de Alistamento confirmada |
| POJ: Guerra 24 h após 1.000.000 | `poj.js` (`CLOSURE_COUNTDOWN_SECONDS: 24h`) | Cronograma publicado no marco; Rings oficiais **72 horas** depois |
| Campanha protótipo: 1 tentativa ranqueada por dia, avanço top 10 | `server/game/campaignProgression.ts` (`rankedAttemptsPerDay: 1`) | Lista de Espera das primeiras 7 h (1 incursão/jogador), depois MIO até 100/Ring com excedente ao Ring seguinte; mínimos 1/2/3/5 por mundo |

POJ e campanha **não foram apagados nem reescritos**: seguem como histórico
e protótipo. Eles só não governam mais a Guerra oficial. Reescrever os
motores antigos é frente separada; esta fatia fixa a verdade única nova em
módulo puro testado, sem tocar os arquivos centrais das frentes em fila
(rings, desembarque, avatares, CIE, WebSocket).

## 2. Alistamento e CIGKV

1. Cadastro na plataforma → alistamento **voluntário** → perfil, avatar e
   posto de **Zheers**.
2. Taxa de Alistamento paga; **somente a confirmação do provedor**
   (webhook/servidor) libera o **CIGKV** — Base Militar de reconhecimento,
   teste, aprendizado e experiência de combate. Redirect, clique ou
   confirmação do cliente não liberam nada.
3. Nesta fatia, pagamento confirmado **test-only** libera entitlement de
   teste e **não conta** para o marco. Pagamento `live` é recusado por
   inteiro enquanto o compliance estiver desligado
   (`LIVE_COMPLIANCE_DISABLED`): sem acesso, sem contagem, sem cobrança.

## 3. Marco de 1.000.000 e cronograma de 72 horas

- **Inscrito ativo elegível** = conta única por temporada com Taxa de
  Alistamento live confirmada e não revertida/reembolsada. Duplicado,
  replay de webhook, sandbox/teste, outra temporada e outra finalidade não
  contam (`countEligibleEnlistments`).
- Ao atingir **1.000.000**, publica-se o cronograma uma única vez:
  Rings oficiais em **marco + 72 horas**. Retry/reinício não desloca o
  cronograma publicado (`createWarSchedule` idempotente).
- Marcos derivados, disparados por chave de idempotência no outbox:
  - **−48 h:** Manual do Zheers (versionado, hash no manifesto);
  - **−24 h:** manuscrito de Barburhen + Forja do Armeiro liberada, faca no
    coldre, Warbag com 2 kits médicos, ração e água para 7 dias;
  - **−60 min:** Lista de Espera das primeiras incursões;
  - **0:** Rings oficiais de Barburhen.
- Relógio oficial é o do servidor (UTC); exibição local é derivada.

## 4. Barburhen, Lista de Espera e MIO (cânone; implementação em fatias)

- Barburhen: zona perdida, **sem armas de fogo utilizáveis** — corpo a
  corpo, facas, granadas, minas e armadilhas. Arma coletada fica selada
  para mundos seguintes; a Forja liberada não fura o gate.
- Primeiras **7 horas**: uma incursão por jogador; janela dos maiores
  arsenais para uso futuro.
- Depois: **MIO — Modelo de Inscrição Oficial**, calendário publicado, até
  **100 inscritos por Ring**, excedente automaticamente ao Ring seguinte,
  até o último Ring dos 7 dias de Barburhen.
- Priadus começa 30 min após o último Ring de Barburhen; lista dos
  primeiros 100 faltando 7 min; tour tecnológico do King sem batalha e Baú
  Especial nível 3 — **spec**, sem vídeo/áudio pronto.

Lista de Espera/MIO, gate de armas de Barburhen, loot selado e tour de
Priadus são fatias seguintes com prova própria; esta PR não os declara
implementados.

### Ckesalth (fluxo de Lucas, 2026-12-27 — inteiro teor em `Docs/guerra/Fluxo_Ckesalth_v1.md`)

- Começa **30 minutos após o último Ring de Priadus**; tela do cronograma
  pisca em tons avermelhados a cada **2 segundos**, com mensagem em live
  action do King a cada **3 minutos** (roteiro no documento do fluxo;
  **vídeo/áudio não prontos**).
- Faltando **4 minutos**, o King declara aberta a Lista de Espera das
  **3 primeiras incursões**; as **300 primeiras inscrições** fecham a lista
  e a mensagem inicial volta em loop até o cronômetro zerar.
- Demais inscrições por ordem de chegada, **100 por Ring** (MIO).
- **4º Ring**: sem batalha, jogadores poupados pelo Marechal, tour
  tecnológico conduzido pela Embaixadora, **Baú Exclusivo de Ckesalth
  Nível 5**, qualificação automática ao Nível 5 já utilizável na próxima
  incursão e **Card A**, passaporte para Arukheea — qualificado
  automaticamente mesmo com apenas 1 Ring em Ckesalth (exceção expressa
  à regra do mínimo de 3; sem Card A, valem os 3 Rings reais). Card A é
  opcional: recusar o passaporte e insistir nas incursões é escolha
  registrada do jogador, e o Card A não concede XP, glória nem benefício
  de guilda.
- Spec pura gated (`CKESALTH_FLOW`, `createCkesalthSchedule`,
  `assignCkesalthRings`, `evaluateCkesalthAdvancement`): nenhum cronograma
  ao vivo, lista em produção, baú ou Card A emitido por este registro.

### Arukheea (fluxo de Lucas, 2026-12-27 — inteiro teor em `Docs/guerra/Fluxo_Arukheea_v1.md`)

- Começa **30 minutos após o último Ring de Ckesalth**; tela do cronograma
  pisca em tons avermelhados a cada **2 segundos**, com mensagem em live
  action do Marechal a cada **3 minutos** (roteiro no documento do fluxo;
  **vídeo/áudio não prontos**).
- Na fala, o Marechal declara as **Guildas desfeitas**: cada um por si,
  sem aliados e sem proteção de fogo amigo — **VOCÊ ESTÁ SOZINHO** — e
  haverá apenas um sobrevivente. **Decisão de Lucas (2026-12-27):
  "Marechal dissolve na abertura governa"** — o marco que governa a
  produção é a abertura de Arukheea, acima do marco anterior do DDT de
  encerrar a proteção de fogo amigo no dia 5/7. Este registro gated não
  altera sozinho o DDT em produção; o ajuste de implementação é fatia
  seguinte, com prova própria.
- Faltando **3 minutos**, o Marechal declara aberta a Lista de Espera das
  **7 primeiras incursões**; as **700 primeiras inscrições** fecham a
  lista e a mensagem inicial volta em loop até o cronômetro zerar.
- Demais inscrições por ordem de chegada, **100 por Ring** (MIO).
- **7ª Incursão**: sem batalha, os 100 jogadores poupados pelo Marechal,
  tour tecnológico conduzido pelo próprio Marechal, **Baú Exclusivo de
  Arukheea Nível 7**, qualificação automática ao Nível 7 já utilizável na
  próxima incursão e **Card do Marechal** — qualifica para apenas outros
  **2 Rings de Arukheea** e, sobrevivendo aos dois, classificação
  automática ao **último Ring**. O Card do Marechal é a **única exceção
  à regra oficial de Arukheea** (Lucas, 2026-12-27). Sem Card do
  Marechal, vale o mínimo
  geral de 5 Rings; a qualificação normal ao último Ring além do mínimo
  segue decisão de Lucas.
- Spec pura gated (`ARUKHEEA_FLOW`, `createArukheeaSchedule`,
  `assignArukheeaRings`, `evaluateArukheeaFinalQualification`): nenhum
  cronograma ao vivo, lista em produção, guildas desfeitas em produção,
  baú ou Card do Marechal emitido por este registro.
- Com isso, os quatro fluxos de mundo — Barburhen, Priadus, Ckesalth e
  Arukheea — estão registrados em inteiro teor, todos gated/spec-only.
- **Referência visual oficial dos Cards de exceção** (Card A e Card do
  Marechal, aprovada por Lucas em 2026-12-27):
  `Docs/guerra/Cards_Excecao_Referencia_Oficial_v1.md` — gated/spec-only,
  nenhum Card emitido ou no jogo por este registro.

## 5. Participação mínima, deserção e retorno

| Mundo | Rings mínimos (entrada real) |
|---|---:|
| Barburhen | 1 |
| Priadus | 2 |
| Ckesalth | 3 |
| Arukheea | 5 |

- Participação conta com **entrada real** no Ring registrada pelo servidor;
  inscrição sem presença não cumpre.
- Estados puros (`evaluateWorldObligation`): `PENDING`, `FULFILLED`,
  `DESERTER`, `EXCUSED` (falha da plataforma nunca vira deserção) e
  `ELIMINATED` (morte é Game Over, não deserção).
- Desertor: desclassificado, prisão narrativa, fora da disputa, retorno só
  na **próxima Guerra**, no mínimo **4 semanas** depois, com US$1 de
  inscrição + US$5 de Taxa de Misericórdia de Deserção
  (`evaluateDeserterReturn`) — cotação como regra pura, **cobrança gated**.

## 6. Compliance — o que este documento não faz

- **Nenhuma cobrança real**: taxa, retorno e misericórdia só com entidade
  vendedora, preço/moeda/tributos exibidos, reembolso, termos/LGPD, idade,
  países, provedor contratado, webhook assinado, ledger e parecer
  jurídico/fiscal — flags em `WarCompliance`, todas desligadas.
- **Não é promessa de prêmio**: recompensa de até US$1M só pode ser
  anunciada com regulamento publicado antes da cobrança, lastro segregado,
  critérios objetivos, KYC/AML, tributação e auditoria. Com qualquer flag
  desligada, `evaluateLiveMonetization` recusa cobrança e promessa.
- KRC segue moeda interna sem saque/conversão prometida, separada da taxa.
- **Vídeo/áudio não estão prontos**: falas da Embaixadora/King/Marechal da
  Guerra são roteiro/spec; nenhum asset é declarado aprovado aqui.

## 7. Decisões pendentes de Lucas (não travam esta fatia gated)

Guildas abrem no marco ou ao fim das 72 h; prazo/reembolso se 1.000.000
nunca chegar; no-show conta ou pune; tour de Priadus conta para o mínimo
de 2; baú nível 3 integral ou selado; prisão como estado/tela/espaço;
desertor perde itens/XP/guilda ou só a disputa; idade/países/idiomas da
primeira Guerra; qualificação normal ao último Ring além do mínimo de 5; capacidade real de Rings paralelos para 1.000.000 de
jogadores (10.000 Rings de 100 por rodada completa) antes de prometer data.
