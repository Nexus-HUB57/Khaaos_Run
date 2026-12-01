# Fase 68 — Interior por Operativo + Armamentos com Loot Real + Pipeline de IA

**Data:** 2026-12-02 · **Branch:** `feat/f68-zu-interior-assentos-loot-ia` · **Base:** main @ `f5f500e` (F67 #422)

## Objetivo

"Prosseguir desenvolvimento e implementar ferramentas (RAGs e MCPs e LLMs)
para aprimorar e otimizar o desenvolvimento dos gráficos e cenários do jogo"
(VAST-AI-Research × 9 repos) + evoluir o interior (assentos individuais por
operativo) + sincronizar o vagão de armamentos com loot real na chegada —
tudo end to end (código → testes → PR → CI → merge → Pages).

## 1. Interior por operativo (trainRide3d.js)

O salão do vagão da câmera troca os 10 blocos por **poltronas ferroviárias
individuais** — uma por operativo do protocolo 10×10:

| Peça | Bucket instanciado | Contagem |
| --- | --- | --- |
| Pedestal | `seatPed` | 10 |
| Coxim (identidade do operativo) | `seatCush` | 10 |
| Encosto inclinado (identidade) | `seatBack` | 10 |
| Apoio de cabeça | `seatHeadR` | 10 |
| Braços laterais | `seatArm` | 20 |
| Operativo (corpo/cabeça) | `torso`/`head` | 10/10 |

- Fileiras **frente a frente** (5 na −Z + 5 no lado da porta) — gramática de
  salão de passageiros real; encostos com inclinação e apoio de nuca.
- **Identidade por operativo**: coxim/encosto pintados com a MESMA paleta do
  colete do operativo daquele lugar (`instanceColor`); **assento 0 = âmbar**
  (assinatura Khaaos — `wagonSeatOfIndex(0) = 0`, o lugar do jogador).
- Custo: 23 coletores instanciados, malha total ≤ 135 draw calls (teste pinado).

## 2. Vagão de armamentos com LOOT REAL na chegada (SSOT nova: `src/shared/zuArmory.js`)

Documento canônico: "o veículo de suprimentos segue atrás da frota" (F67 deu a
anatomia; F68 dá o CONTEÚDO). Contrato compartilhado sim offline ↔ servidor ↔
cliente:

- **Loot REAL** — `armoryDropPlan(seed)`: 6 caixotes rolados do MESMO pool do
  loot de solo (`LOOT_POOLS.armory`) com anexos por raridade (Fase 30/31);
  função PURA de (seed) — paridade total entre as pontas.
- **RNG DEDICADO** `<seed>:zu-armory` (lição da fauna): os streams `:sim`/
  `:room3d` permanecem bit a bit — determinismo das partidas existentes
  intacto (testado).
- **Dorme até a chegada** — `armoryLootInstances(seed, route)` cria as 6
  instâncias canônicas F33 (`loot-zu-<crate>`, referências em `weaponId/`
  `ammoId`/`resourceId`/`attachmentId`) na **faixa de descarga da plataforma**
  (além da última fileira de desembarque, FORA do corredor do salto controlado
  — distância mínima > 2 m dos slots, testado). Nascem `active:false`:
  `#pickup`/`syncLoot` as ignoram.
- **Desperta NA CHEGADA** — `armoryActivate(items, elapsedMs)` em
  `sim3d.#stepTrainProtocol` e `room3d.#stepTrainProtocol`:
  `ZU_ARMORY.UNLOCK_MS = ZU_TRAIN.ARRIVAL_MS` (16 s), idempotente; evento
  `zuArmoryOpen` alimenta o HUD.
- **Visual em paridade** — `TrainRide({ armoryPlan })` (main3d passa
  `armoryDropPlan(this.seed)`): antes da chegada fechos ciano em pé e glow
  DORMENTE; NA chegada os fechos tombam (−π/2) e o conteúdo sobe em glow com a
  cor REAL da raridade (`RARITIES` — mesma tabela do loot de solo).

## 3. Pipeline de IA (RAG + MCP + LLM-director) — `tools/zu-ai/`

Ferramentas de DEV para gráficos/cenários com anti-invenção canônica:

- **RAG** (`rag.mjs`): índice TF-IDF sem dependências sobre as fontes
  canônicas (README + zuTrain + zuArmory + weapons + trainRide3d + manifest);
  busca com deaccento e top-k com snippets.
- **MCP** (`mcp-server.mjs`): JSON-RPC 2.0 / stdio (protocolo 2024-11-05);
  tools `zu_canon_search`, `zu_protocol_facts`, `zu_armory_preview` (plano
  REAL por seed), `zu_asset_plan` (LLM-director determinístico → cadeia de
  ferramentas + comandos reais), `zu_pipeline_status`.
- **Manifest** (`vast.manifest.json`): os 9 repos VAST-AI-Research com papel,
  estágio e comando REAL verificado nos READMEs upstream:
  TripoSR (imagem→3D rápido) · TripoSG (imagem→mesh alta fidelidade) ·
  TripoSplat (Gaussians p/ cenário) · TripoSF (reconstrução feed-forward) ·
  UniRig (auto-rigging) · HoloPart (decomposição em partes) ·
  SkinTokens (skinning/transferência) · AniGen (animação) ·
  DetailGen3D (refino de detalhe).
- Clones em `../ai-tools` (`ZU_AI_TOOLS_DIR` sobrescreve); inferência pesada
  roda em runner GPU — o pipeline integra e orquestra (status: 9/9 presentes).
- CLI: `npm run zu:ai -- search|plan|armory|facts|status`.

## 4. Testes (node --test)

- `test/zu-armory.test.js` (NOVO, 8): paridade do plano, pool REAL, RNG
  dedicado, contrato F33, faixa sem colisão com os slots de desembarque,
  despertar idempotente, gramática do frame da rota.
- `test/train-ride-vehicles.test.js` (+2 e contagens pinadas): anatomia do
  assento individual (instanceColor, assento 0 âmbar), armamentos sincronizado
  (fecho/glow dormente→aberto, raridade REAL no glow).
- `test/zu-ai-tools.test.js` (NOVO, 10): RAG (fontes/ranking/deaccento),
  manifest (9 tools/comandos), MCP in-process + handshake de PROCESSO REAL.
- **Suíte FULL**: 1311 testes — 1283 pass / 19 fail / 9 skip. As 19 falhas
  são EXATAMENTE o baseline de infra pré-existente (pg/redis/tweetnacl
  ausentes — mesma lista 1:1 registrada no worklog das sessões F53+; nenhum
  teste de gameplay/protocolo afetado).

## 5. E2E visual (vite 5199 + Chrome real, módulos REAIS)

`scripts/f68-showcase.html` — 5 câmeras; capturas em `artifacts/f68/`:
interior com assentos individuais · porta canônica · armamentos FECHADO em
rota (fechos ciano em pé, glow dormente) · armamentos ABERTO na chegada
(fechos tombados, glow pela raridade REAL) · loot na plataforma (pads
hexagonais + feixes de raridade na faixa de descarga).

## 6. Contrato de protocolo — ZERO mudança de regras

SSOT do trem (Task 53/68) intacta: 10×10, chegada a cada 5 s, salto
controlado, escudo de pouso de 15 s, `COMBAT_UNLOCK_MS`. O armory é ADITIVO:
loot dormente não interage com nada até a chegada; ativação idempotente;
nenhum stream RNG existente consumido.
