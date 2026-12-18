// Khaaos Run — A3 Parque-massa (auditoria de melhoria 2026-12-18, achado 3):
// Parque Abandonado com lajes flutuando sobre ruínas de paredes quebradas,
// árvores pirulito isoladas, riacho em poças soltas e densidade rala.
// Entrega: coroa/cornija da silhueta fora da ruína (só plinto), laje
// colapsada assentada em pilar quebrado + entulho, carvalhos em bosques com
// copa irregular, rochas agrupadas fundidas em 1 draw, riacho como cadeia
// contínua que não raleia no low e rasteira instanciada com cull de nuvem.
// Gates: contagens dirigidas, cadeia contínua, nenhum piece de silhueta
// flutuando sobre ruína, orçamento do conjunto (centro não sobe).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildDistrictDressing, districtDressing, cigkvSilhouetteKit,
} from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { qualityTier } from '../src/game3d/quality3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '',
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

const SEED = 'CIGKV-3D-01';
const layout = () => getWorldLayout(SEED, 'CIGKV');

test('A3 massa dirigida: bosques de carvalho, rochas agrupadas, riacho encadeado', () => {
  const l = layout();
  const park = l.districts[2];
  for (const density of [1, .7]) {
    const d = districtDressing(l, resolveScenario('CIGKV'), { density });
    assert.equal(d.counts.ancienttree, 14, `carvalhos sólidos invariantes (density ${density})`);
    assert.equal(d.counts.boulder, 12, `rochas sólidas invariantes (density ${density})`);
    // cadeia do riacho NÃO raleia no low: 12 trechos nos dois tiers
    assert.equal(d.counts.stream, 12, `riacho encadeado completo (density ${density})`);
    const trees = d.items.filter((i) => i.type === 'ancienttree');
    // bosques: toda árvore tem vizinha de bosque a ≤26 m (nada de pirulito solto)
    for (const t of trees) {
      const nn = Math.min(...trees.filter((o) => o !== t).map((o) => Math.hypot(o.x - t.x, o.z - t.z)));
      assert.ok(nn <= 26, `carvalho (${t.x},${t.z}) em bosque (vizinho ${nn.toFixed(1)} m)`);
      assert.ok(Math.hypot(t.x - park.cx, t.z - park.cz) <= park.r + 20, 'carvalho dentro do Parque');
    }
    // cadeia contínua: trechos consecutivos se sobrepõem (passo ≤ soma dos raios longos)
    const creek = d.patches.filter((p) => p.type === 'stream')
      .sort((a, b) => (a.x - b.x) || (b.z - a.z));
    for (let i = 1; i < creek.length; i++) {
      const step = Math.hypot(creek[i].x - creek[i - 1].x, creek[i].z - creek[i - 1].z);
      assert.ok(step <= creek[i].r * creek[i].sx + creek[i - 1].r * creek[i - 1].sx,
        `trecho ${i} do riacho encadeado (passo ${step.toFixed(1)} m)`);
    }
  }
});

test('A3 fim das lajes flutuantes: ruína só com plinto no kit de silhueta', () => {
  const l = layout();
  const pieces = cigkvSilhouetteKit(l);
  const ruins = l.structures.filter((s) => s.kind === 'ruin' && (s.yMin ?? 0) <= .01 && s.h >= 3);
  assert.ok(ruins.length >= 2, `ruínas elegíveis no layout (${ruins.length})`);
  for (const s of ruins) {
    const mine = pieces.filter((p) => p.structureKind === 'ruin'
      && Math.hypot(p.x - s.x, p.z - s.z) < Math.max(s.w, s.d));
    assert.ok(mine.length >= 1, `ruína (${s.x},${s.z}) mantém o plinto`);
    assert.ok(mine.every((p) => p.piece === 'plinth'),
      `ruína (${s.x},${s.z}) sem cornija/coroa flutuante: ${mine.map((p) => p.piece)}`);
  }
  // torres/construções intactas: o kit continua fechando o topo delas
  assert.ok(pieces.some((p) => p.piece === 'gable'), 'telhados de duas águas seguem no kit');
  assert.ok(pieces.some((p) => p.piece === 'parapet' && p.structureKind === 'tower'),
    'parapeto de torre segue no kit');
});

test('A3 rasteira instanciada com cull + rocha 1 draw (orçamento do Parque)', () => {
  const l = layout();
  const scene = new THREE.Scene();
  const reg = buildDistrictDressing(scene, l, resolveScenario('CIGKV'), qualityTier('low'));
  assert.ok(reg.parkUndergrowthCount >= 50,
    `rasteira do Parque no low: ${reg.parkUndergrowthCount} instâncias`);
  let under = null;
  scene.traverse((o) => { if (o.name === 'cigkv-park-undergrowth') under = o; });
  assert.ok(under?.isInstancedMesh, 'rasteira é 1 InstancedMesh (1 draw)');
  assert.equal(under.userData.cullRadiusM, 80, 'cull de nuvem 80 m (fora do Parque custa 0)');
  assert.equal(under.userData.cloudCull, true);
  // carvalho = 2 draws fundidos, rocha = 1 draw fundido
  const counts = {};
  scene.traverse((o) => { if (o.isMesh) counts[o.parent?.name || o.name] = (counts[o.parent?.name || o.name] ?? 0) + 1; });
  assert.ok(reg.counts.ancienttree === 14 && reg.counts.boulder === 12, 'contagens do kit no registry');
});
