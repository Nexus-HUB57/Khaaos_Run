# Priadus G6 — Famílias envelhecidas com escala por tier (plano de frente, padrão CIGKV A1)

**Data:** 2027-01-01
**Base:** main `928ea1fb` (#764 ws 8.23.2; Onda 2 #737 cobertura/silhueta e A1 luz do dossel já mergeadas; A2 chão por setor mergeada — ver `PRIADUS_SOLO_SETOR_A2_2026-12-29.md`)
**Régua de qualidade:** CIGKV A1/B2 (`CIGKV_SECTOR_GROUND` + `applySectorGround` + `weatheredFamily`/`weatheredTint`/tint compensado/roughness derivada — auditoria 2026-12-18)
**Roadmap:** sequência vigente — Priadus 5× é a frente nº 4; regra "escala + identidade na mesma frente"; "um PR por frente". Este doc é a frente nº 1 da fila registrada no doc A2 (G6), preparada para implementação com baterias executadas.

## Status das frentes enfileiradas no doc A2 (verificação de 2027-01-01)

1. **G6 — famílias envelhecidas com escala por tier para Priadus** → ESTE DOC (plano pronto, implementação pendente de sandbox com bateria);
2. **G2 — chunking E1 do Priadus** → débito confirmado no cabeçalho de `cull3d.js` (Barburhen/Priadus mantêm célula 150/sem nuvem: "já estouram o orçamento de draws no spawn low (846/587 medidos) e célula 100+nuvem piora o spawn deles (draws 922/638, tris 76k/101k medidos) — migrar exige re-orçamento próprio"). Atenção: PR #765 (histerese do cull, banda 110–118 m) está aberta — rebasear G2 depois dela para evitar corrida no mesmo módulo;
3. **G4 — skin/inventário do Distrito do Templo Antigo** → pendente (hoje template industrial genérico; `Docs/Priadus_Pantano_5x.md` §"Pendências honestas");
4. **G5 — unificação dos dois templos** → decisão do Lucas (herói Angkor × POI vitrine).

## T5 verificada — manifest de música do Priadus JÁ EXISTE (nada a fazer)

`game-runtime/public/assets/music/priadus-official-single-sequence.json` presente na main
(6,2 KB), aprovado pelo Lucas (2026-12-14), 3 singles na sequência oficial
(priadus-single-01-violet-trace.mp3 → priadus-roots-in-the-dark.mp3 →
priadus-single-03-violet-trace.mp3), sha256 por faixa, ffprobe/ffmpeg passados,
teste de runtime no navegador passou (Chromium 156, 0 media errors), suíte da época
1946 pass. O legado `priadus-the-dragon-sleeps.mp3` permanece no repo fora do slot.
A frente T5 da lista interna do agente está, portanto, CONCLUÍDA por trabalho paralelo.

## Causa-raiz do G6 (medida no doc A2, código conferido na main 928ea1fb)

Priadus tem texturas PLANAS entre tiers (17,75 MB em low/medium/high) contra
CIGKV 36,01/50,49/93,15 MB — as famílias envelhecidas (`weatheredFamily`) são as
que escalam 256²→512² por tier (CIGKV low: 252 texturas 256² → high: 218×512²) e
Priadus está FORA delas. Pontos exatos na main:

1. `game-runtime/src/game3d/districts3d.js` — no registry de materiais por cenário:
   `const aged = ghost || cigkv || ckesalth || arukheea;` (Priadus ausente) e a
   escolha de seedPrefix `cigkv ? 'cigkv' : ckesalth ? 'ckesalth' : arukheea ? 'arukheea' : 'barburhen'`
   (Priadus cai em seed 'barburhen' — sementes compartilhadas entre mundos distintos,
   viola o princípio de bordas nunca coincidirem entre mundos do teste cego Fase 10);
2. `game-runtime/src/game3d/interiors3d.js` — `const aged = ghost || cigkv;` e
   `seedPrefix: cigkv ? 'cigkv' : 'barburhen'` (idem);
3. `game-runtime/src/game3d/quality3d.js` — os tiers já dão a escala (low
   `{ size: 256, variants: 4, featureScale: 1 }`, medium 320²/5v/1.35, high 512²/5v/1.7):
   nenhum ajuste de tier é necessário; o consumidor é que precisa incluir Priadus;
4. `worldmarks3d.js` já usa `weatheredFamily` incondicionalmente (nada a fazer);
5. `world3d.js` tem `cigkvMetalFam` gated por `isCigkv` — fora do escopo desta frente
   (um PR por frente; metal do Terminal ZEX fica para frente própria se o veredito pedir).

## O que a frente entrega (quando implementada, com baterias)

- **districts3d.js**: `const priadus = scenarioId === 'Priadus';` entra em `aged` e no
  ternário de seedPrefix (`'priadus'`). O kit de Priadus (cabanas/palafitas/templo/
  passarelas/braseiros/corais/domos) passa a consumir `pick(priadusFam, ...)` com bases
  da gramática canônica A2 — pedra de templo com limo, madeira podre da selva, madeira
  de palafita encharcada — em vez de cor sólida chapada nos `ST()` do fallback;
- **interiors3d.js**: Priadus entra em `aged` (internamente: rede de mangue, tábuas
  úmidas, pedra musgosa) com seedPrefix 'priadus';
- **Tints dentro do piso de visibilidade da Fase 4a** (albedo final ∈ faixa legível,
  nenhum material escurece para tela preta — regra da A2);
- **Custo esperado**: 0 draw novo (mesma contagem de materiais por família), 0 tri novo;
  orçamento de texturas por tier SOBE no Priadus (é o objetivo — alinhar ao CIGKV) e
  o pin da catraca `perfBudgetViolations` é re-medido com a frente no MESMO main,
  método Δ=0 do doc A2 (pins bit-exatos com e sem a frente no mesmo commit).

## Baterias obrigatórias antes do merge (regra do repo: nunca afirmar sem executar)

- Bateria afetada (mínimo): `padrao-cigkv-solo-mundos`, `cigkv-chao-setor`,
  `priadus` {base, realismo, luz-dossel, pbr-assets, vitrine-templo, onda2-cobertura,
  solo-setor}, `fase12-2-priadus-5x`, `fase11-perf-budgets`, `mundos-draws-static-merge`,
  `district-dressing`, `interiors-terrain`, `interiors-access`, `blind-test-3d`;
- Suíte completa: baseline atual 2.575 testes / 2.561 pass / 0 fail / 14 skips legítimos
  (número do doc A2; re-contar na implementação);
- Gates novos em `priadus-familias-weathered.test.js` (mesma régua do
  `cigkv-materiais-b2.test.js`): (1) SSOT de bases por kind com seed 'priadus';
  (2) escala por tier efetiva — conjunto de texturas low ≠ high (tamanho 256² vs 512²);
  (3) albedo efetivo ≈ cor autorada (tint compensado, nunca dupla-multiplicação);
  (4) CIGKV/Barburhen/Ckesalth/Arukheea bit a bit intactos (sem contaminação);
  (5) catraca da Fase 11 dentro do orçamento nos 4 poses (spawn/pantanosa/templo/perímetro).

## Checklist do cânone (regras do roadmap)

- [x] Causa-raiz medida e localizada (doc A2 + código conferido na main 928ea1fb)
- [x] Escopo fechado em UMA frente (G6), sem tocar em cull (G2 conflita com #765)
- [x] Plano de testes definido (baterias + gates novos)
- [ ] Implementação dos edits em districts3d.js/interiors3d.js (requer sandbox com bateria)
- [ ] Testes executados e pins bit a bit medidos (Δ=0 no mesmo main)
- [ ] PR única ("um PR por frente") com este doc anexado
- [ ] Veredito no moto g(100) do Lucas em gcodegames.top (validação humana)
