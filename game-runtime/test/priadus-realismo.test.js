// Khaaos Run — PRIADUS REALISMO (veredito Roblox do Lucas, 2026-12-15:
// "Priadus horrível, parecendo Roblox, zero realismo, 100% reprovado.
// Não parece uma floresta, parece um espaço sem nexo").
//
// Diagnóstico demonstrado por sonda (seed CIGKV-3D-01, spawn real):
// o spawn cai DENTRO do distrito Área de Caça e o plano de natureza
// proibia árvores/arbustos dentro de distritos — 0 árvores a <60 m do
// pouso e 0 no cone de 80 m do primeiro quadro; a "floresta" vivia só
// entre distritos, longe do olho. A árvore jungle tinha 5,8 m (jardim),
// o chão tinha tile de 29 m (pintado), o céu era azul-noite e o chão
// pastel — espaço sem nexo, não selva.
//
// Correção na gramática provada em Barburhen (#528): mata densa LOD
// plantada no corredor/distritos, sub-bosque, porte tropical, copa
// suave (flatShading em blob de 20 faces lê quadriculado), paleta de
// dossel fechado e tile de chão próximo. Campo principal em LOD
// financia a mata sem estourar o Low.
import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario, SCENARIOS } from '../src/game3d/scenarios.js';
import { naturePlacements, natureCounts, NATURE_LOW } from '../src/game3d/naturePlan.js';
import { TREE_ARCHETYPES, treeArchetypeFor } from '../src/game3d/vegetation3d.js';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { deriveSolidColliders } from '../src/game3d/colliders3d.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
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

function coneCount(spots, spawn, maxAlong = 80) {
  const len = Math.hypot(spawn.x, spawn.z) || 1;
  const ux = -spawn.x / len, uz = -spawn.z / len;
  return spots.filter((p) => {
    const dx = p.x - spawn.x, dz = p.z - spawn.z;
    const along = dx * ux + dz * uz;
    const lat = Math.abs(dx * -uz + dz * ux);
    return along > 0 && along < maxAlong && lat < along * .55;
  }).length;
}

test('Priadus realismo: floresta no primeiro quadro (mata densa + sub-bosque no cone do pouso)', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const sc = resolveScenario('Priadus');
  const plan = naturePlacements(layout, sc);
  const low = natureCounts(sc, NATURE_LOW);
  const denseLow = plan.denseSpots.slice(0, low.dense);
  const underLow = plan.understorySpots.slice(0, low.understory);
  assert.ok(denseLow.length >= 80, `mata densa Low (${denseLow.length})`);
  assert.ok(coneCount(denseLow, layout.playerSpawn) >= 12,
    `dosséis no cone de 80 m do pouso (${coneCount(denseLow, layout.playerSpawn)}; antes: 0)`);
  assert.ok(coneCount(underLow, layout.playerSpawn) >= 20,
    `sub-bosque no cone de 80 m (${coneCount(underLow, layout.playerSpawn)}; antes: 0)`);
  // determinismo: mesma seed, mesma floresta
  const again = naturePlacements(layout, sc);
  assert.deepEqual(again.denseSpots, plan.denseSpots);
  assert.deepEqual(again.understorySpots, plan.understorySpots);
});

test('Priadus realismo: porte tropical e paleta de dossel fechado (não jardim pastel)', () => {
  assert.equal(treeArchetypeFor('Priadus'), 'jungle');
  const jungle = TREE_ARCHETYPES.jungle;
  assert.ok(jungle.trunkH >= 7, `tronco de selva (${jungle.trunkH} m; antes 4,4)`);
  assert.ok(jungle.spreadY[1] >= 9, `dossel alto (${jungle.spreadY[1]} m; antes 5,6)`);
  assert.equal(SCENARIOS.PRIADUS.groundTint, '#46543e', 'musgo fundo, não pastel');
  assert.equal(SCENARIOS.PRIADUS.sky.top, '#26332c', 'céu de dossel, não azul-noite');
  assert.equal(SCENARIOS.PRIADUS.fogColor, '#525a58', 'névoa cinza canônica intacta');
  const light = lightingProfile('Priadus');
  assert.equal(light.sunColor, '#d9e4c8', 'sol filtrado pelo dossel, não azul-noite');
});

test('Priadus realismo: cena Low com mata/sub-bosque, tris abaixo do teto e colliders da mata', () => {
  const layout = getWorldLayout(SEED, 'Priadus');
  const { scene } = buildScene(SEED, 'Priadus', null, 'low');
  assert.ok(scene.userData.denseTreeCount >= 80, `mata densa na cena (${scene.userData.denseTreeCount})`);
  assert.ok(scene.userData.understoryCount >= 60, `sub-bosque na cena (${scene.userData.understoryCount})`);
  let totalTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    totalTris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Medido 2026-12-15: 324k → ~261k (campo principal LOD financia a mata).
  assert.ok(totalTris <= 300000, `tris Low ${Math.round(totalTris)} ≤ 300.000`);
  assert.ok(totalTris >= 220000, `tris Low ${Math.round(totalTris)}: identidade não apagada`);
  // tronco da mata visível no Low tem sólido derivado (sem fantasma)
  const solids = deriveSolidColliders(layout, resolveScenario('Priadus')).colliders;
  const plan = naturePlacements(layout, resolveScenario('Priadus'));
  const low = natureCounts(resolveScenario('Priadus'), NATURE_LOW);
  const sample = plan.denseSpots.slice(0, low.dense).slice(0, 12);
  for (const p of sample) {
    assert.ok(solids.some((c) => p.x >= c.minX - .6 && p.x <= c.maxX + .6 && p.z >= c.minZ - .6 && p.z <= c.maxZ + .6),
      `collider do tronco denso em (${p.x.toFixed(0)},${p.z.toFixed(0)})`);
  }
});
