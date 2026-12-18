# Benchmark 3D / Fase 11 — 18/12/2026

Medição engine-less na main `9f92d66b`, seed **555** (a mesma dos testes de
realismo), via `game-runtime/scripts/performance/measure_3d_budgets.mjs` +
`collect3dMetrics(buildScene(555, mundo, null, tier))`. Não mede FPS de GPU:
isso exige `renderer.info` no aparelho ou runner UE5.8. Dados completos:
[`3d-budget-benchmark-2026-12-18.json`](./3d-budget-benchmark-2026-12-18.json).

## Mundos (cena montada inteira, sem frustum da câmera)

| Mundo | Tier | Draws | Triângulos | Instâncias | Texturas MB | Geometria MB |
|---|---|---:|---:|---:|---:|---:|
| CIGKV | low | 1820 | 170737 | 4631 | 35.34 | 4.94 |
| CIGKV | medium | 1895 | 202785 | 5044 | 49.82 | 5.42 |
| CIGKV | high | 1929 | 219169 | 5316 | 92.48 | 5.46 |
| Barburhen | low | 2933 | 230581 | 7155 | 28.08 | 6.51 |
| Barburhen | medium | 3060 | 269276 | 8407 | 34.97 | 7.05 |
| Barburhen | high | 3123 | 302984 | 9283 | 58.13 | 7.45 |
| Priadus | low | 1619 | 244509 | 3438 | 16.89 | 3.59 |
| Priadus | medium | 1765 | 329438 | 4628 | 16.89 | 4.07 |
| Priadus | high | 1841 | 393327 | 5587 | 16.89 | 4.11 |
| Ckesalth | low | 1628 | 115577 | 1165 | 22.54 | 3.85 |
| Ckesalth | medium | 1715 | 142971 | 1300 | 29.47 | 4.37 |
| Ckesalth | high | 1757 | 155963 | 1411 | 55.07 | 4.45 |
| Arukheea | low | 1671 | 127577 | 1293 | 23.79 | 3.08 |
| Arukheea | medium | 1818 | 170689 | 1502 | 32.64 | 3.57 |
| Arukheea | high | 1876 | 196027 | 1687 | 64.33 | 3.60 |

Draws aqui são da cena inteira montada (células de instancing contam uma a
uma); o quadro real submete só o que passa frustum/cull por distância, bem
menos. O número serve como teto de regressão estrutural, não como draw calls
por frame no celular.

## Gate

`game-runtime/src/game3d/perfBudget3d.js` fixa o orçamento por mundo/preset
(draws, triângulos, bytes de textura) e o teto de colisores do mundo físico;
`game-runtime/test/fase11-perf-budgets.test.js` reprova no CI se estourar.
Margens sobre o medido: draws ~+5%, texturas ~+10%, triângulos até o teto Low
já embarcado (CIGKV 182k, Barburhen 258k, Ckesalth 135k, Arukheea 145k);
Priadus Low fecha em 260k, mais apertado que os tetos antigos divergentes
(300k/340k). Estouro se corrige na causa (instancing/LOD/cull) — nunca
removendo marco, colisor ou fauna para caber no número.

## Pendências do #537 verificadas

1. **Poda cosmética por tier anulada — CONFIRMADO e corrigido.** No fluxo
   real (`dressHumanoid(tier)` → `syncHumanoidGear` logo depois em
   `main3d.js`), a reconciliação de gear religava `faction_trim`,
   `pack_front_pouch` e `pack_webbing_*` sem conhecer o tier. A SSOT da poda
   (`HUMANOID_COSMETIC_TIER_HIDDEN`) agora é respeitada na reconciliação, e a
   troca adaptativa de tier reaplica a poda nos corpos já vestidos.
   Regressão coberta em `test/metrics3d.test.js`.
2. **Benchmark de Priadus desatualizado — CONFIRMADO.** O relatório de
   15/12 registrava Priadus Low com 1.124 draws / 265.983 tris (seed
   própria); na main atual, mesma régua, são 1.627 draws / 243.835 tris —
   draws subiram com fauna/flora/identidade, tris caíram. Este relatório
   substitui o baseline e o script passa a usar a seed canônica 555.

## CPU da simulação (medição local, fora do gate)

`KhaaosSim3D` seed 555, 19 bots, tick de 1/30 s após o desbloqueio de
combate, média de 600 ticks headless: CIGKV ~1.46 ms/tick, Barburhen
~1.42, Priadus ~1.38, Ckesalth ~0.93, Arukheea ~0.79 (≈2,4–4,4% de um
núcleo a 30 Hz). Tempo de parede não entra no gate (ruído de CI); o gate de
CPU é estrutural: teto de colisores por mundo (o que movimento/balas/LOS e
cérebros varrem por tick).
