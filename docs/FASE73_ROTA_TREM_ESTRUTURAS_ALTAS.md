# Fase 73 — ROTA DO TREM/COMBOIO SEM CRUZAR ESTRUTURAS ALTAS (planejador determinístico)

Data: 2026-12-10 · Base: main `0f96aa47` (pós-#472 comboio + #476) · Suíte: 1.720 testes, 1.707 pass / 0 fail / 13 skip

## Objetivo

Fechar o achado medido da PR #473 ("rota do trem cruza estruturas altas em 2 mundos — a correção vira PR própria"): a rota reta de 150 m (`trainRoute`) atravessava a pegada de estruturas mais altas que o topo do comboio (~8,75 m, F69) em mundos com spawn em distrito denso. O trem é só apresentação (sem colisão), então o cruzamento era um clip visual do corpo/AC do trem DENTRO de armazéns, edifícios e torres.

**#472 (merged) ampliou o alcance do fix**: o COMBOIO de caminhões de guerra do Zu (Ckesalth/Arukheea, decisão do Lucas 09-12) REUSA `trainRoute()` para a rota dos caminhões — o MESMO planejador F73 evita estruturas altas também para o comboio, com paridade nos ramos `train` e `convoy`.

## Sonda de impacto (medido, 512 seeds por mundo, margem 3 m, colisores com yMax > 8,9 m)

| Mundo | Modo hoje (#472) | Rota base cruzando | Depois do planejador |
|---|---|---|---|
| CIGKV (controle, validado ao vivo) | trem | **0** | 0 — rota bit a bit preservada |
| Barburhen | portal (trem pendente, #473) | **243/512 (47%)** | **35/512 (6,8%)** — fallback documentado |
| Priadus | portal (trem pendente, #473) | 50/512 | **0** |
| Ckesalth | **comboio** | 12/512 | **0** |
| Arukheea | **comboio** | 84/512 | **0** |

> **ATUALIZAÇÃO 2026-12-15 (pós-#473/#524):** as linhas "portal (trem pendente,
> #473)" de Barburhen e Priadus descrevem o estado NA DATA DA SONDA. Hoje os
> dois entram de TREM: o fallback `zu_portal_v1` foi removido do runtime
> (limpeza pós-#473, PR #524) e o ingresso dos 5 mundos é pino por
> `test/zu-ingress-contract.test.js`. Tabela preservada como registro histórico.

Fallback residual (Barburhen, ~7%): a densidade urbana do distrito de spawn bloqueia TODOS os 2×25 candidatos (±150°, passo 6°) — o planejador devolve a rota base (comportamento de hoje) de forma determinística. Margem menor (2,2 m) cairia para 25/512 ao custo de ~0,4 m de folga visual do trem (sway/bounce do POV) — rejeitado.

## O que mudou

### SSOT — `src/shared/zuTrain.js` (funções PURAS; `trainRoute` ORIGINAL INTOCADA)

- Constantes pinadas: `TRAIN_TALL_YMAX_M = 8.9` (topo do comboio 8,75 + folga 0,15),
  `TRAIN_ROUTE_MARGIN_M = 3` (meia-largura ~1,7 + guarda), `TRAIN_ROUTE_STEP_DEG = 6`,
  `TRAIN_ROUTE_HALF_TRIES = 25` (±150°).
- `tallFootprints(colliders, yMaxMin)`: pegadas AABB (XZ) das estruturas acima do
  envelope do trem. Fonte canônica: **`layout.baseColliders`** (sólidos originais
  PRÉ-ocamento da Fase 24 — a casca oca não pode esconder a pegada que o trem
  atravessa).
- `segmentHitsFootprint(x0, z0, x1, z1, fp, margin)`: teste EXATO segmento×AABB em
  XZ (slab method) — o mesmo algoritmo da sonda da #473, agora contrato da SSOT.
- `routeHitsTall(route, footprints, margin)`: qualquer cruzamento (com margem).
- `planTrainRoute(spawn, seedHash, footprints, margin)`: devolve a rota base BIT A
  BIT quando ela já é livre (paridade CIGKV); quando cruza, gira o P0 em torno do
  spawn (mesma distância 150 m, P1/estação IMÓVEL) em passos determinísticos ±6° e
  devolve o MENOR desvio livre; se nenhum candidato é livre, devolve a base
  (fallback honesto, documentado — nunca inventa rota).

### Fiação — trem E comboio chamam o MESMO planejador (paridade sim ↔ sala ↔ cliente)

- `sim3d.js` (autoridade offline): os RAMOS `train` e `convoy` usam
  `planTrainRoute(..., tallFootprints(this.world.baseColliders))`.
- `server/room3d.js` (autoridade online): mesmos dois ramos, mesma fórmula/fonte.
- `main3d.js` (fallback do online — o snapshot NÃO transporta a rota; o cliente
  recomputa): em `startTrainRide` e `startConvoyRide`,
  `layout = sim.world ?? buildWorldLayout(seed, scenario)` e
  `tallFootprints(layout.baseColliders ?? layout.colliders)` — o builder cru
  expõe os sólidos em `colliders`, o `getWorldLayout` memoizado em `baseColliders`;
  mesmo conjunto, mesma rota do servidor.

Consumidores que derivam da rota NÃO precisaram mudar e seguem coerentes:
`armoryLootInstances` (faixa de descarga F68, trem), `platformSlotPose`/estação
(F69), `convoySlotPose`/salto do comboio (#472), `safeJumpPose`/
`safeConvoyJumpPose`, viaduto e `trainRide3d`/`convoyRide3d` (F67–F72/#472) —
todos já recebem a rota como argumento.

## O que NÃO mudou

- `trainRoute()` original (pino de todas as rotas livres — CIGKV bit a bit).
- Regras/protocolo Task 53/68 e #472 (comboio): tempos, vagões 10×10, caminhões
  5×20, escudo 15 s, grace, salto controlado — a rota é apresentação.
- Faixa 4,2–8,75 m (carcaça × depósitos/contêineres de 5,2 m) e o limiar próprio
  do COMBOIO (caminhão ~3 m: muros 2,6 m, barricadas 2,4 m): NÃO medidos pela
  sonda (threshold 8,9 m) — chefe futuro com sonda própria e reteste ao vivo;
  o planejador já aceita o limiar como parâmetro.

## Testes — `test/trem-rota-estruturas.test.js` (14 NOVOS)

1. Constantes do envelope pinadas.
2. `tallFootprints` filtra por yMax (9 entra, 7,5 e 8,9-limítrofe ficam fora), puro, tolera null/[].
3. `segmentHitsFootprint` exato: atravessa, raspa na margem (borda inclusiva), para antes, paralelo fora/dentro, ponto.
4. `routeHitsTall` bate com oráculo independente (reimplementação do slab no teste).
5. Paridade: sem obstáculos ou rota base livre → plano ≡ base bit a bit (64 seeds × 5 mundos).
6. CIGKV: 0/64 cruzamentos — plano ≡ base (rota validada ao vivo preservada).
7. Barburhen/Priadus/Ckesalth/Arukheea: rota planejada LIVRE em 512 seeds/mundo; fallback pinado por teto (Barburhen ≤ 45/512, medido 35) e PROIBIDO nos demais.
8. Desvio MÍNIMO: o plano é o candidato de menor |k| livre; P1 imóvel; distância 150 m preservada.
9. Fallback determinístico: anel que bloqueia todos os ângulos → plano = rota base.
10. Paridade sim ↔ sala no MODO TREM: MESMA `trainRoutePts` para a mesma seed (CIGKV).
11. Paridade sim ↔ sala no MODO COMBOIO: MESMA rota planejada em Ckesalth/Arukheea (`zuIngress.mode === 'convoy'` pinado).
12. Fallback do cliente (builder cru) ≡ planejamento do servidor (baseColliders ≡ colliders sólidos).
13. `safeJumpPose` com rota planejada pousa dentro da zona segura do mundo (5 seeds × 4 mundos × vagões 0/9 × 3 instantes).

Suíte completa: **1.720 testes — 1.707 pass / 0 fail / 13 skip** (13 skip = baseline
de infra pré-existente). Pinos reexecutados isolados: **151/151 verdes**
(`zu-train-protocol`, `zu-wagons-safeshield`, `zu-station`, `zu-armory`,
`fase12-escala-5x-cigkv`, `vitrine-marcos-visibilidade`, `fase2-3-cigkv-vitrine`,
`zu-ride-realism`, `zu-entry`, `zu-train-themes`, `zu-convoy-protocol`,
`zu-convoy-themes`, `zu-convoy-geometry`, `zu-convoy-event`).

## Interação com as PRs abertas

- **#472 (comboio — MERGED em `ee9adc1a`)**: absorvida — os ramos `convoy`
  herdaram o planejador; Ckesalth/Arukheea já saem do clip de estruturas altas
  nos caminhões. `zuTrain.js` NÃO foi tocado pela #472 (SSOT intacta).
- **#473 (trem nos 4 mundos, aberta)**: quando mergear, Barburhen/Priadus
  passam ao trem e herdam o planejador de graça (Barburhen é o pior caso
  medido: 47% → 6,8% de seeds com cruzamento residual documentado).
- **#474 (música KTD, aberta)**: sobreposição em `main3d.js` em hunks DISTINTOS
  (hooks de música × fallbacks de rota em `startTrainRide`/`startConvoyRide`).

## Reteste ao vivo pendente (após merge + deploy)

- [ ] CIGKV: trajeto do trem idêntico ao de hoje (nenhuma mudança visível — rota bit a bit).
- [ ] Ckesalth/Arukheea: comboio contorna monolito/silos/torres (≥ 8,9 m) SEM atravessá-los; desembarque na grade do protocolo intacto.
- [ ] Barburhen (após #473): trem contorna o distrito denso SEM entrar em armazém/edifício; estação/P1 imóvel.
- [ ] Confirmar FPS ≥ 30 e nenhum recorte visual novo nos trajetos (viaduto/estrada seguem a rota planejada).
