# Fase 69 — Estação Canônica do ZU na Chegada + Guarda-Canônico de Assets (IA)

**Data:** 2026-12-02 · **Branch:** `feat/f69-estacao-chegada-ia` · **Base:** main @ `5f2adee` (F68 #423)

## Objetivo

Continuação end to end do pipeline de IA (RAG + MCP + LLM-director) agora
**EM USO**: o director planeja, a geometria nasce do documento canônico e o
novo **GUARDA-CANÔNICO** (`zu_asset_validate`) fecha o laço validando o
resultado contra as ZONAS da SSOT. Alvo concreto: a **ESTAÇÃO DO MUNDO** onde
o comboio chega (o cenário dirigido pelo `zu_asset_plan "estação do mundo na
chegada do trem"`) — até a F69 o desembarque pousava em terreno vazio.

## 1. Estação canônica (`src/game3d/station3d.js` — NOVO)

Visual ESTÁTICO (zero custo por frame — sem `update()`, pinado por teste),
sem colliders, `noCamBlock` em toda a malha. Toda a anatomia é derivada das
MESMAS funções puras da SSOT (zero drift visual ↔ gameplay):

| Peça | Construção | Contrato |
| --- | --- | --- |
| Plataforma | laje 19.0 × 25.2 (topo +0.02) | cobre a grade de desembarque (`platformSlotPose` ±8.1 × ±10.8, pouso y=0) |
| Faixa de borda | 2 × âmbar emissivo | assinatura Khaaos |
| Marquise | cobertura 21 × 26.4 em **y 9.05** | ACIMA do envelope do trem (AC 8.75) — viaduto + comboio passam sob, ZERO interseção (bug pescado pela vitrine e corrigido) |
| Colunas | 6 × piso→teto (8.9 m) em lateral ±11.9 | FORA da grade (±10.8) e FORA do corredor do salto (7.85) |
| Lampes | 4 postes + luminárias emissivas | iluminação de plataforma |
| Doca de resgate | laje topo 0.5 + cobertura própria | faixa da SSOT `armorySlotPose` (lateral +4.9) |
| Pads da doca | 6 pads ciano | nascem de `armorySlotPose(route, c)` REAL — o loot-zu-* da autoridade pousa SOBRE cada pad |

Custo: **12 draw calls** (1 única + 11 instanciadas), orçamento pinado.
`main3d` cria a estação junto com a viagem (`startTrainRide`) e ela PERSISTE
após o handover — é o lugar onde os operativos pousam e lutam no grace.

## 2. Guarda-canônico (`tools/zu-ai/validate.mjs` — NOVO + MCP + CLI)

Fecha o laço do pipeline: `zu_asset_plan` (director) → plano de geometria →
`zu_asset_validate` confere contra as ZONAS da SSOT e devolve violações com
**regra + referência do canônico**:

- `R-ST-01` grade-livre — props FORA da grade de desembarque;
- `R-ST-02` corredor — nada obstrui o SALTO CONTROLADO (anti-acidente);
- `R-ST-03` pé-direito — cobertura acima do envelope do trem (base ≥ 8.9 m);
- `R-ST-04` doca — pads sobre as poses REAIS de `armorySlotPose`;
- `R-ST-05` orçamento — draw calls ≤ 12;
- `R-CT-01/02` contagens e tempos do protocolo (10×10 · 6 caixotes · 16 s ·
  5 s · grace 15 s).

Integração: 6ª tool do MCP (`zu_asset_validate`), CLI
`node tools/zu-ai/zu-ai.mjs validate '<plan.json>'` (argv/`--file`/stdin),
RAG indexa a estação como fonte canônica (`estacao-3d`). Zonas exportadas de
`ZU_STATION` (station3d) — fonte ÚNICA para validador, estação e testes.

## 3. Testes (node --test)

- `test/zu-station.test.js` (NOVO, 11): zonas = fórmulas da SSOT; plataforma
  cobre os extremos canônicos; colunas fora da grade e do corredor; marquise
  acima do envelope do trem; pads = paridade `armorySlotPose` (1e-6); custos
  (12 dc, `update` ausente); `noCamBlock`; dispose; **autovaliação** da
  estação real no guarda-canônico + pesca de 5 violações reais.
- `test/zu-ai-tools.test.js` (10 → 13): fonte da estação no RAG;
  `zu_asset_validate` no MCP (plano ok + drift rejeitado); zonas do validador
  = zonas da estação (fonte única).
- **Suíte FULL**: 1404 testes — 1391 pass / 0 fail / 13 skip (baseline de
  infra inalterado; protocolo/trem/armory/estação/IA 100% verdes).
- Bench (`bench-zu-render.mjs`): 0.0018 ms/frame — O(1) mantido (estação é
  estática, custo por frame ZERO).

## 4. E2E visual (vite 5199 + Chrome real, módulos REAIS)

`scripts/f69-showcase.html` — 4 câmeras; capturas em `artifacts/f69/`:
porta na aproximação (estação à frente pela porta canônica) · estação 3/4
(marquise acima do comboio parado) · doca de resgate (pads ciano + loot-zu-*
com glow por raridade REAL sobre eles) · aérea (grade 100 lugares + doca +
comboio). A vitrine PESCOU o bug de interseção trem×marquise antes do commit.

## 5. Contrato de protocolo — ZERO mudança de regras

SSOT intacta (Task 53/68: 10×10, chegada a cada 5 s, salto controlado, escudo
de 15 s, `COMBAT_UNLOCK_MS`). A estação é APRESENTAÇÃO: sem collider, sem
update, sem RNG, sem evento — as zonas que ela respeita são as MESMAS que o
guarda-canônico impõe a qualquer cenário novo.
