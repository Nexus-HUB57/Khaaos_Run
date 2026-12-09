// Khaaos Run — Reteste 08-12, achado 2: FPS 12–25 (meta ≥30 não sustentada)
// Diagnóstico (sondas /tmp/probe-scene.mjs e /tmp/probe-scene2.mjs, CIGKV
// seed CIGKV-3D-01, qualidade alta):
//   • Cena real: 1861 meshes; shells 1089 meshes em 14 grupos (58% de todos
//     os meshes, média 77,8/shell) — a cena é draw-call bound (cull3d.js).
//   • Visíveis do spawn (0, 335): 828 meshes com shellM 716 (pós-#461) vs
//     544 com shellM 320 (pré-escala) — +284 meshes (+52%). A escala 5×
//     empurrou o raio de culling das shells de 320 m para 716 m e trouxe
//     284 meshes a mais para dentro do frustum.
//   • O detalhe fino das shells (vidros, caixilhos, batentes, folhas de
//     porta) soma ~407 dos 693 meshes diretos: é ele que incha o submit.
// Mitigação (Fase 11 — LOD de shells, SEM remover nenhum marco): o detalhe
// fino ganha raio próprio (shellDetailM 150 → 335 m no CIGKV 5×) e some
// antes do casco; o casco (skyline/marcos) continua visível até 716 m.
// Medido na sonda: visíveis do spawn 828 → 641 (−22,6%) com detalhe a 335 m
// (250 m → 532, −36%). O dressing (76→380 itens) é instanciado (1 draw call
// por pool) e NÃO é o driver; o terreno não mudou de vértices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CULL, cullRadiusFor } from '../src/game3d/cull3d.js';

test('reteste-08-12 LOD: detalhe de shell usa shellDetailM (150) e o casco usa shellM (320)', () => {
  assert.equal(CULL.shellDetailM, 150, 'raio de detalhe em escala 1×');
  assert.equal(cullRadiusFor({ name: 'shell:house:1:2', worldY: 1, shellDetail: false }), CULL.shellM);
  assert.equal(cullRadiusFor({ name: 'shell:house:1:2', worldY: 1, shellDetail: true }), CULL.shellDetailM);
  // Raio customizado (Fase 12 — escala do mundo): detalhe e casco escalam juntos.
  assert.equal(cullRadiusFor({ name: 'shell:house:1:2', worldY: 1, shellDetail: true, shellDetailM: 335, shellM: 716 }), 335);
  assert.equal(cullRadiusFor({ name: 'shell:house:1:2', worldY: 1, shellDetail: false, shellDetailM: 335, shellM: 716 }), 716);
});

test('reteste-08-12 LOD: detalhe de shell NUNCA some por altura de landmark (céu/montanhas isentos)', () => {
  assert.equal(cullRadiusFor({ name: 'shell:hangar:3:1', worldY: 20, shellDetail: true }), null);
});

test('reteste-08-12 LOD: props e grama não mudam (só shells têm detalhe)', () => {
  assert.equal(cullRadiusFor({ name: 'crate', worldY: 1, shellDetail: true }), CULL.propM);
  assert.equal(cullRadiusFor({ name: 'grassLOD', worldY: 0, shellDetail: true }), CULL.grassM);
});
