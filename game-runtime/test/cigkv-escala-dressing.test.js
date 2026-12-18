// Khaaos Run — Missão CIGKV Onda 1, frente C1 (2026-12-16): REESCALA DO
// DRESSING identitário para escala humana coerente.
// Diagnóstico medido: casa dos oficiais 3,2×1,9×2,4 m com porta de 1,45 m,
// tenda de 1,7 m (abaixo do avatar de 1,8 m), arquibancada de 0,94 m —
// enquanto a vitrine do spawn já usava 5×3×4 m com porta de 2,06 m.
// Gates pinados aqui: porta ≥2,0 m mesmo no s mínimo do placement,
// alturas mínimas por tipo no visual construído, paridade collider↔visual
// (mesma SSOT DRESSING_SCALE) e orçamento (zero draws/tris novos: só
// dimensões mudaram — medido 453 draws / 19.174 tris antes e depois).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDistrictDressing, DRESSING_SCALE } from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { qualityTier } from '../src/game3d/quality3d.js';

// stub de canvas p/ texturas procedurais headless (padrão do repo)
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  bezierCurveTo() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, setTransform() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const SEED = 'escala-cigkv';
const build = (seed = SEED) => {
  const layout = getWorldLayout(seed, 'CIGKV');
  const scene = new THREE.Scene();
  const reg = buildDistrictDressing(scene, layout, resolveScenario('CIGKV'), qualityTier('low'));
  const groups = [];
  reg.group.traverse((o) => { if (o.parent === reg.group && o.isGroup) groups.push(o); });
  const groupOf = (it) => groups.find((g) =>
    Math.abs(g.position.x - it.x) < .01 && Math.abs(g.position.z - it.z) < .01);
  return { layout, reg, groupOf };
};

test('C1 SSOT: dimensões-base em escala humana (porta ≥2,0 m no s mínimo)', () => {
  const o = DRESSING_SCALE.officerhouse;
  assert.deepEqual([o.w, o.h, o.d], [5, 3.1, 4], 'casa = vitrine do spawn (5×3,1×4)');
  // sMin do placement da casa é 0,95 (districtsPlan): porta nunca abaixo de 2 m
  assert.ok(o.doorH * .95 >= 2.0, `porta no sMin: ${(o.doorH * .95).toFixed(2)} m ≥ 2,0`);
  assert.ok(o.doorW >= .9, 'largura de porta real');
  assert.ok(DRESSING_SCALE.tent.h * .9 > 1.8, 'cumeeira da tenda acima do avatar (1,8) mesmo no sMin 0,9');
  const b = DRESSING_SCALE.bleacher;
  assert.equal(b.rise * b.rows, 1.35, 'arquibancada: 3 fileiras × 0,45 = 1,35 m (era 0,94)');
  const hw = DRESSING_SCALE.holowall;
  assert.ok((hw.centerY + hw.panelH / 2) * .95 >= 2.2, 'topo do holowall acima da cabeça no sMin');
});

test('C1 visual construído: alturas mínimas por tipo (tier low)', () => {
  const { reg, groupOf } = build();
  const minH = { officerhouse: 4.0, tent: 2.1, bleacher: 1.25, holowall: 2.25, fanunit: 1.4 };
  for (const [type, floor] of Object.entries(minH)) {
    const items = reg.placements.items.filter((i) => i.type === type);
    assert.ok(items.length > 0, `${type} presente no CIGKV`);
    for (const it of items) {
      const box = new THREE.Box3().setFromObject(groupOf(it));
      assert.ok(box.max.y >= floor, `${type} s=${it.s}: altura ${box.max.y.toFixed(2)} ≥ ${floor}`);
    }
  }
  // kit completo continua cabendo após a reescala (contagens do kit CIGKV)
  assert.equal(reg.counts.officerhouse, 10, '10 casas dos oficiais');
  assert.equal(reg.counts.tent, 12, '12 tendas');
  assert.equal(reg.counts.bleacher, 7, '7 arquibancadas');
  assert.equal(reg.counts.holowall, 8, '8 holowalls');
  assert.equal(reg.counts.fanunit, 6, '6 fanunits');
});

test('C1 paridade collider↔visual: mesma SSOT, sem exclusões', () => {
  const { layout, reg } = build();
  const covering = (list, kind, it) => list.filter((c) => c.kind === kind &&
    it.x >= c.minX - .01 && it.x <= c.maxX + .01 && it.z >= c.minZ - .01 && it.z <= c.maxZ + .01);
  for (const it of reg.placements.items) {
    if (it.type === 'officerhouse' || it.type === 'tent') {
      const boxes = covering(layout.solidColliders, `dressing:${it.type}`, it);
      assert.ok(boxes.length > 0, `${it.type} em (${it.x},${it.z}) tem collider no centro`);
      const expected = DRESSING_SCALE[it.type].h * it.s;
      assert.ok(boxes.some((c) => Math.abs(c.yMax - expected) < .02),
        `${it.type}: yMax do collider = altura da parede/cumeeira (${expected.toFixed(2)})`);
    }
    if (it.type === 'bleacher') {
      const b = DRESSING_SCALE.bleacher;
      const floors = layout.floors.filter((f) => f.kind === 'dressing:bleacher' &&
        Math.hypot((f.minX + f.maxX) / 2 - it.x, (f.minZ + f.maxZ) / 2 - it.z) < 2.2 * it.s);
      for (let row = 1; row <= b.rows; row++) {
        const expected = b.rise * row * it.s;
        assert.ok(floors.some((f) => Math.abs(f.yMax - expected) < .02),
          `bleacher fileira ${row}: floor pisável a ${expected.toFixed(2)} m`);
      }
    }
    if (it.type === 'holowall') {
      const boxes = covering(layout.solidColliders, 'dressing:holowall', it);
      assert.ok(boxes.length > 0 && boxes.every((c) => c.yMax <= .2),
        'holowall: só a base colide, painel holográfico atravessa');
    }
  }
  const excluded = layout.collisionExcluded.filter((e) =>
    ['officerhouse', 'tent', 'bleacher', 'holowall', 'fanunit'].includes(e.kind));
  assert.deepEqual(excluded, [], 'nenhum collider reescalado excluído por proteção de spawn/porta');
});

test('C1 orçamento: reescala sem draws/tris novos no dressing (low)', () => {
  const { reg } = build();
  let tris = 0, draws = 0;
  reg.group.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1);
  });
  // medido antes/depois da frente: 453 draws / 19.174 tris (idênticos);
  // teto com folga pequena só p/ ruído de contagem, não p/ peça nova
  assert.ok(draws <= 455, `draws do dressing low: ${draws} ≤ 455`);
  assert.ok(tris <= 21500, `tris do dressing low: ${Math.round(tris)} ≤ 21.500 (A3 Parque-massa medido ~21,1k; teto global 182k intacto)`);
});
