# Khaaos Run — Fase 9a — O Zu por dentro (bancos, revestimento, evento do ring)

> Base: `main` = `f883a8d6` (merge da PR #459, 2026-12-07 22:56 UTC — diagnóstico
> da morte em 25 s + assassino nomeado na eliminação).
> Branch: `feat/fase9a-zu-interior` — **não mergear sem `npm test` verde (ver § Testes).**
> Escopo: SÓ o interior do Zu — bancos para todos os jogadores, revestimento
> menos artificial e o evento aleatório do Zu por ring (regra de design do
> Lucas). Não toca Barburhen (PR #450), Ckesalth (PR #452), temas externos do
> trem (PR #454), morte em 25 s (PR #459, já mergeada), economia/dinheiro
> real, EOS/EAC, protocolo `zuTrain.js`, modo de entrada, tela preta, HUD de
> FPS, painel GFX, NOCAUTEADO, SEM MUNIÇÃO ou altímetro. Não reverte o dia
> claro do CIGKV. Nenhum marco sai do cenário para ganhar FPS.

## 1. Diagnóstico (evidência de código)

| Fato | Evidência |
|---|---|
| Os bancos eram POLTRONAS | `trainRide3d.js` (F68): anatomia de poltrona ferroviária — pedestal (`.55×.14×.55`), coxim (`.95×.16×.78`), encosto inclinado, apoio de cabeça e 2 braços por lugar. |
| Só o vagão da câmera tinha assento | Os 10 lugares viviam só no vagão 0 (`#build`, seção VAGÃO 0); os vagões 1–9 recebiam só carcaça/janelas/portas (`dressWagonTrailing`) — cascas vazias. |
| 90 dos 100 operativos não tinham lugar | Protocolo 10×10 (`zuTrain.js`: `WAGONS: 10`, `WAGON_CAPACITY: 10`); na partida default (jogador + 12 bots) os bots 10–12 caem no vagão 1 (`wagonOfIndex`), que não tinha nenhum assento nem passageiro. |
| O interior era artificial | Piso/teto/anteparas em caixas lisas `DARK` uniformes, 2 PointLights quentes idênticas, zero revestimento, zero desgaste, zero identidade de mundo por dentro (a identidade da P1 parava na porta). |
| A identidade por mundo parava do lado de fora | `trainRide3d.js` pré-Fase 9a: carcaça inox `0x8f97a3`, âmbar `0xd99a2b`, stripe ácido `0xffd75e`, luz `0xffd9a0` — iguais em qualquer mundo (a variação por mundo é a #454, fora desta PR). |
| Não havia nenhum evento no trem | Grep `evento/incidente/acidente/incendio/bomba` em `trainRide3d.js`/`sim3d.js`: zero ocorrências. O único "acidente" no código era o recibo de PREVENÇÃO da Task 68 (`ZU_ACCIDENTS`, `safeJumpPose` — batida, descarrilamento, incêndio, colisão prevenidos no salto). |

## 2. O que mudou

- **`game-runtime/src/shared/zuInterior.js` (novo, SSOT pura):** bancos
  corridos (2 por vagão, 5 lugares — 100 lugares do protocolo, mesma grade
  `CAMERA_WAGON_SEATS` da SSOT `zuRideFx`, então a anatomia sentada e o POV
  interior não mudam), `occupiedBenchSeats(operativeCount)` (alocação
  `wagonOfIndex`/`wagonSeatOfIndex`), `zuInteriorDressing(theme)` (deriva o
  interior de um tema no formato da #454; sem tema, o default CIGKV bit a
  bit), `drawZuEvent(seed, ringIndex)` + `zuEventStateAt()` + tabela
  `ZU_RING_EVENTS` (acidente 5 VL, incêndio 2 VL/s × 5 s, bomba 8 VL).
- **`game-runtime/src/game3d/trainRide3d.js`:** poltronas → bancos corridos
  militares em TODOS os 10 vagões (base de chapa, encosto reto, 3 pés de aço,
  barra de apoio; marcador colorido por lugar preserva a identidade —
  lugar 0 = âmbar); passageiros em todos os vagões (só os lugares ocupados
  respiram por frame; vazios nascem com escala 0); revestimento no vagão da
  câmera (lambril rebitado, faixas antiderrapantes, nervuras no teto,
  bagageiro, luz de emergência) nas cores do tema; FX do evento (fumaça,
  fogo, luz pulsante, tremor de câmera, som por kind — tudo com os métodos
  já existentes do `audio3d`: `metalCrash`, `explosion`, `tinnitus`,
  `alarmSiren`, `survival('smoke')`); construtor aceita `worldId`, `theme`,
  `operativeCount`, `zuEvent`.
- **`game-runtime/src/game3d/sim3d.js`:** sorteia o evento no `start()`
  (modo trem), anuncia no `zuIngress` e no `snapshot().train.zuEvent`,
  emite `zuEventWarn` (1,2 s antes) e `zuEvent` (no disparo), aplica dano
  leve só a bordo (instantâneo + DoT do incêndio, que para ao sair do trem);
  kind `'zu-event'` fura blindagem como dano ambiental (listas de bypass).
- **`game-runtime/src/game3d/main3d.js`:** `startTrainRide()` passa
  `worldId`, `operativeCount` (jogador + bots; online 10) e `zuEvent` da sim
  ao `TrainRide`; HUD: casos `zuEventWarn`/`zuEvent` (feed + status,
  rotulados ZU — nunca RING) e prioridade do evento no `updateTrainHud`.
  Inclui o conteúdo da PR #459 (rebase: `#killerName`, assassino nomeado na
  eliminação e no NOCAUTEADO) — sem conflito (ver § Rebase).
- **`game-runtime/test/fase9a-zu-interior.test.js` (novo, 15 testes):**
  sorteio, sobrevivência, máquina de estados, lugares, revestimento,
  bancos/passageiros, evento por kind no `TrainRide`, viagem sem evento,
  sorteio/disparo/dano na sim, DoT do incêndio + counterplay do salto.
- **Testes atualizados ao novo contrato:** `train-ride-vehicles.test.js`
  (contagens de instâncias + teste F68 de poltronas → F9a de bancos) e
  `zu-ride-anatomy.test.js` (coletores de anatomia 10/20 → 100/200).

## 3. O evento do ring (regra de design do Lucas)

Cada ring tem um Zu ALEATÓRIO — acidente, incêndio ou bomba — sorteado pela
seed da partida (`<seed>:zu-event:ring-<n>`, stream próprio; o stream `:sim`
permanece bit a bit). Um evento por ring, sempre um dos 3. Instante em
[9500, 13500] ms — fase `portas` do protocolo, antes da chegada (16000 ms):
o jogador está a bordo, vê o evento e ainda pode saltar.

| Evento | Aviso (1,2 s antes) | Disparo | Dano total |
|---|---|---|---|
| Acidente | alarme + luz âmbar | impacto metálico, faíscas, tremor 0,6 | 5 VL instantâneos |
| Incêndio | alarme + luz âmbar | fumaça + fogo, luz vermelha, camada de fumaça | 2 VL/s × 5 s (DoT) |
| Bomba | alarme + luz âmbar | explosão, clarão, tremor 1,0, tinnitus | 8 VL instantâneos |

Contrato duro (pinado em teste): dano total ≤ 10 VL (de 100 de partida) —
o evento NUNCA mata sozinho; só atinge quem está A BORDO (quem saltou antes
escapa — o salto é o counterplay); o DoT para ao sair do trem; portas,
salto, desembarque, escudo de pouso e desbloqueio de combate NÃO mudam.

Tensão resolvida com o cânon Task 68: o recibo de prevenção (`ZU_ACCIDENTS`)
continua valendo para o SALTO (o salto controlado nunca causa acidente); o
evento é um incidente SOBREVIVÍVEL do trem em si, não um acidente do salto.
O dano é ambiental (kind `'zu-event'`, sem autor): nunca entra no feed como
"RING" nem como abate — e nunca se confunde com o dano de anel investigado
na #459 (o evento é rotulado ZU e só existe a bordo, onde o ring não bate).

## 4. Performance

- InstancedMesh: 38 (eram 35 — +3: revestimento, fumaça, fogo). Draw calls:
  **146** (eram 143; teto 147 do teste — folga de 1). O orçamento NÃO aceita
  meshes avulsos: o revestimento (9 painéis) e o FX do evento (6 fumaças +
  3 chamas) são InstancedMesh (1 draw call cada — caixa unitária escalada
  por instância + cor por instância, como os piers F71); a luz de
  emergência do evento é a BARRA DE LUZ do teto (material próprio animado
  — zero draw call nova). A primeira versão desta PR usava 19 meshes e
  estourava o teto (162); a correção está nesta versão.
- Custo por frame: o update de passageiros itera só os lugares OCUPADOS
  (13 na partida default); os 87 vazios nascem com escala 0 e não são
  reescritos por frame. Fumaça/fogo são 2 InstancedMesh com matrizes
  animadas (9 escritas/frame durante o evento).

## 5. Testes

> `npm test` RODADO LOCALMENTE nesta sessão (diretório de teste montado via
> API Contents a partir da main `f883a8d6` + arquivos desta PR; `three`
> reutilizado de instalação existente — sem `git clone`).

- **Novos (15/15 verdes):** `test/fase9a-zu-interior.test.js`.
- **Suíte completa (local, `node --test test/*.test.js`, 150 arquivos, main
  `f883a8d6` + esta PR): 1555 testes — 1535 pass, 7 fail, 13 skipped.**
  Os 7 fails são TODOS pré-existentes/ambientais, nenhum toca os arquivos
  desta PR: 5× `ue58-preflight`/`ue58-worlds-eac` (validam a árvore `Unreal/`
  no disco — o harness local, montado via API Contents, não tem o checkout
  Unreal) e 2× `avatars-glb` (GLBs de ~5 MB via Git LFS — a API Contents não
  devolve o binário). O harness foi completado durante a sessão (`server/`,
  `src/network/`, `tools/zu-ai/`, `scripts/`, `Docs/`, catálogo de avatares):
  na primeira rodada houve 23 fails, todos rastreados a arquivos ausentes no
  harness; após completá-lo, restam só os 7 acima.

## 6. Rebase na main pós-#459

A PR #459 foi mergeada durante esta fase (merge `f883a8d6`). A branch foi
rebasada para `f883a8d6` ANTES da abertura desta PR. Verificação de conflito
(diff base `1e361381` → `f883a8d6`): a #459 tocou SÓ `main3d.js`
(`#killerName` + assassino nomeado na eliminação e no NOCAUTEADO),
`Docs/Diagnostico_Morte_25s.md` (novo) e
`test/morte-25s-diagnostico.test.js` (novo); `sim3d.js`, `trainRide3d.js` e
os testes editados por esta PR são IDÊNTICOS entre as duas mains. O merge
3-way do `main3d.js` aplicou limpo (3 hunks, sem sobreposição com os 3 hunks
Fase 9a); `work/main3d.js` vs nova main mostra SÓ as mudanças desta PR.

Convivência com PRs abertas (verificado antes da abertura): #460 (Fase 9b,
rostos dos operativos) e #461 (Fase 12, escala 5× no CIGKV) surgiram durante
esta fase, ambas sobre a mesma main `f883a8d6`, sem duplicar este trabalho.
Atenção no merge: a #460 toca `main3d.js` (+6/−6) e a #461 toca `main3d.js`
(+3/−1) e `sim3d.js` (+11/−7) — os mesmos dois arquivos que esta PR edita
(hunks de regiões diferentes; o GitHub arbitra a mergeabilidade).

## 7. O que fica sem confirmação / pendências

- **Reteste ao vivo (obrigatório após o merge, no celular do Lucas):**
  embarcar no CIGKV e observar os bancos corridos no POV interior (tecla
  X); contar os passageiros no vagão 1 pela janela; provocar cada evento
  (3 partidas com seeds diferentes — o evento varia por seed) e confirmar
  aviso → luz/fumaça/fogo → dano leve no HUD (rotulado ZU, não RING) e o
  jogo normal depois; saltar durante o evento e confirmar zero dano.
- **Online (room3d.js):** a autoridade online ainda não sorteia o evento —
  o cliente online recebe `zuEvent: null` (viagem sem evento, sem quebra).
  Follow-up: importar `drawZuEvent` em `room3d.js`, sortear no `start()` da
  sala, emitir `zuEventWarn`/`zuEvent` via `#emitAll` e aplicar o mesmo
  dano leve — o HUD (`main3d.js`) já trata os dois eventos vindos do
  servidor. Não incluído aqui para não tocar a autoridade online sem teste.
- **Convergência com a #454:** quando a #454 mergear, passar
  `theme: resolveTrainTheme(worldId)` no `startTrainRide()` (1 linha,
  comentário no código) — o interior passa a vestir as cores do mundo
  (o default CIGKV já é idêntico à linha CIGKV da #454). Até lá, fora do
  CIGKV o trem segue com o interior default (o trem só roda no CIGKV hoje).
- **Evento por ring além do ring 0:** `drawZuEvent(seed, ringIndex)` aceita
  o índice — hoje a partida tem um ring (`ringIndex: 0`); se um dia houver
  vários rings por partida, sortear um por índice.
- **Sem captura ao vivo nesta sessão:** o interior e o evento não foram
  vistos rodando no celular — a prova é o reteste do item 1.

## 8. Roteiro de prova ao vivo (pós-merge, teste cego)

1. CIGKV, partida normal: tecla X (POV interior) — bancos corridos de aço
   nas 2 laterais, lambril, bagageiro, luz de emergência; lugar 0 com
   marcador âmbar.
2. Olhar pela janela para o vagão 1: bancos + 3 passageiros (partida
   default, 13 operativos).
3. Aguardar o evento (entre 9,5 s e 13,5 s de viagem): alarme + luz âmbar,
   depois luz/fumaça/fogo do evento + aviso no HUD rotulado ZU; vida cai
   no máximo 10 VL.
4. Repetir com 2 seeds diferentes para ver os outros 2 eventos.
5. Numa 4ª partida, saltar (ESPAÇO) assim que o alarme tocar: zero dano
   do evento; partida segue normal (salto, escudo de 15 s, combate aos 31 s).
