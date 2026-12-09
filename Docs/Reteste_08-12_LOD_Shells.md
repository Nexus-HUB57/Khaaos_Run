# Reteste 08-12 — Achado 2: FPS 12–25 (meta ≥30 não sustentada)

Diagnóstico do reteste ao vivo de 2026-12-08 (20:18–20:36, 10 partidas):
FPS típico 12–25 em CIGKV e Barburhen (RES 55%, LOW), com picos
breves a 30/32/38 — antes da escala, 37–57 em CIGKV. A meta ≥30 não
foi sustentada após a #461 (escala 5×).

## Causa confirmada (com evidência de código e sonda)

A cena é **draw-call bound** (`src/game3d/cull3d.js`, comentário do
próprio módulo: 3759 meshes, ~1100 draw calls na escala 1×, 89% dos
meshes além de 80 m; "98k tris é irrelevante; o custo é o submit por
mesh"). Sondas (`/tmp/probe-scene.mjs`, `/tmp/probe-scene2.mjs`,
CIGKV seed `CIGKV-3D-01`, qualidade alta):

- Cena real: **1861 meshes**; shells **1089 meshes em 14 grupos
  (58% de todos os meshes, média 77,8/shell)**; grama 191; dressing 6;
  terreno 1.
- Visíveis do spawn (0, 335): **828 meshes com shellM 716** (pós-#461)
  vs **544 com shellM 320** (pré-escala) — **+284 meshes (+52%)**. A
  escala 5× empurrou o raio de culling das shells de 320 m para 716 m
  (`main3d.js` `#cullPass` escala `CULL.shellM` por `linearScaleFor`).
- O detalhe fino das shells (vidros, caixilhos, batentes, folhas de
  porta) soma **~407 dos 693 meshes diretos** das shells — é ele que
  incha o submit. O casco (paredes/piso) soma ~286.
- O dressing (76→380 itens) é **instanciado (1 draw call por pool)** e
  NÃO é o driver; o terreno não mudou de vértices.

## Correção — LOD de detalhe de shell (Fase 11, sem remover nenhum marco)

- `CULL.shellDetailM = 150` (escala 1× → **335 m no CIGKV 5×**).
- `cullRadiusFor` aceita `shellDetail`: meshes marcados com
  `userData.shellDetail` usam `shellDetailM`; o casco continua com
  `shellM` (716 m no CIGKV).
- `buildShellHost` (`interiors3d.js`) marca o detalhe fino no build:
  as 5 peças de cada janela (peitoril, verga, 2 montantes, vidro), os
  2 batentes da porta e as 5 peças da folha (painel, 2 travessas,
  diagonal, maçaneta) — **419 meshes marcados** na cena real do CIGKV
  (359 diretos + 60 da folha de porta, aninhados).
- `#cullPass` (`main3d.js`) passa a flag e o raio escalado; para a
  folha de porta (aninhada em pivot → leaf → mesh, sem `parent.name`
  `shell:`) o passe sobe a árvore até o host `shell:` — sem isso a
  folha cairia no raio de prop (110 m) e sumiria antes do batente.
- Nenhum marco foi removido: o casco (skyline) e os marcos continuam
  visíveis até 716 m; só o detalhe fino (legível só de perto) some
  além de ~335 m.

## Medido (sonda, visíveis do spawn)

| raio do detalhe | meshes visíveis |
|---|---|
| 716 m (sem LOD — pós-#461) | 828 |
| 559 m | 643 |
| **335 m (esta PR)** | **641 (−22,6%)** |
| 250 m | 532 (−36%, de volta ao nível pré-escala de 544) |

## Testes

- Novo: `test/reteste-08-12-lod.test.js` (3 testes: raios de detalhe
  vs casco, isenção por altura, props/grama inalterados).
- Suíte completa: **1605 testes, 1592 aprovados, 0 falhas, 13 pulados**
  (`node --test test/*.test.js`, local).

## Pendente (não é desta PR)

- Reteste ao vivo no celular do Lucas após o merge: FPS ≥30 sustentado
  no mapa maior (a redução de draw calls é necessária, mas o FPS real
  no moto g(100) só se prova ao vivo). Se ficar <30, a Fase 11 prevê
  LOD de casco/grama e orçamentos por mundo — sem remover marcos.
