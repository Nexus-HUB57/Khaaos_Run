// Khaaos Run — Fase B (gráficos dos mundos, 2026-12-13) — PRIADUS (W2):
// vitrine + POI visitável do Templo Antigo + densidade de dressing.
//
// A auditoria de características dos mundos provou que a identidade de
// Priadus não chegava aos olhos do jogador no pouso: templo Angkor a
// ~181 m do spawn, lago herói a ~254 m, dressing de 57 colocados no kit
// (Barburhen/CIGKV: 92) e o Templo Antigo como templestep:1/statue:2/
// brazier:2. Esta fase (padrão vitrine Fase 2.3/5): segunda instância das
// estruturas-assinatura no corredor spawn→centro (≤100 m, frustum inicial,
// sem colliders novos, igual em low/high), Templo Antigo como lugar
// visitável e kit 57 → 92 escalado por preset (dressingFactor).
// A neblina de esporos visível (hazard) é da frente Fase A — não duplicada.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario, SCENARIOS } from '../src/game3d/scenarios.js';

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

const SEED = 555;
const SPAWN = SCENARIOS.PRIADUS.playerSpawn; // (-80, 125)
const byName = (scene, name) => {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const worldPos = (scene, o) => {
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};
const distSpawn = (p) => Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z);

// cenas low/high construídas 1× e reutilizadas (buildScene é caro)
let scenes = null;
const priadusScenes = () => {
  if (!scenes) {
    scenes = {
      low: buildScene(SEED, 'Priadus', null, 'low').scene,
      high: buildScene(SEED, 'Priadus', null, 'high').scene,
    };
  }
  return scenes;
};

test('Fase B Priadus · vitrine presente: templo POI, lago, coral, mangue e flora no corredor do spawn', () => {
  const { high } = priadusScenes();
  const counts = high.userData.worldMarks.counts;
  assert.equal(counts.vitrineTemple, 1, 'POI do Templo Antigo presente');
  assert.equal(counts.vitrineStatues, 2, '2 estátuas guardiãs no POI');
  assert.equal(counts.vitrineBraziers, 2, '2 braseiros acesos no POI');
  assert.equal(counts.vitrineLake, 1, 'lago da vitrine presente');
  assert.equal(counts.vitrineIsles, 3, '3 ilhotas (DOCX)');
  assert.equal(counts.vitrineBridges, 2, '2 pontes em deterioração (DOCX)');
  assert.equal(counts.vitrineCoralDomes, 5, '5 domos de coral (cardinalidade DOCX)');
  assert.equal(counts.vitrineMangroves, 6, '6 mangues na margem do lago da vitrine');
  assert.equal(counts.vitrineFlora, 5, '5 exemplares de flora carnívora no corredor');
  // heróis e anel preservados — a vitrine soma, não substitui
  assert.equal(counts.angkorTemple, 1, 'templo Angkor herói preservado');
  assert.equal(counts.heroLake, 1, 'lago herói preservado');
  assert.equal(counts.coralDomes, 5, 'domos do anel preservados');
  assert.equal(counts.mangroves, 26, 'mangues do anel preservados (26 troncos + 26 copas)');
  // nós nomeados existem de verdade na cena
  for (const name of [
    'priadus-vitrine-templo-antigo', 'priadus-vitrine-templo-escadaria',
    'priadus-vitrine-templo-portao', 'priadus-vitrine-templo-prasat-central',
    'priadus-vitrine-lago', 'priadus-vitrine-lago-espelho',
    'priadus-vitrine-coral-domes', 'priadus-vitrine-mangrove-trunks',
    'priadus-vitrine-mangrove-canopies',
  ]) {
    assert.ok(high.getObjectByName(name), `${name} presente`);
  }
  assert.equal(byName(high, 'priadus-vitrine-lago-ilhota').length, 3, '3 ilhotas nomeadas');
  assert.equal(byName(high, 'priadus-vitrine-lago-ponte').length, 2, '2 pontes nomeadas');
  assert.equal(byName(high, 'priadus-vitrine-flora-carnivora').length, 3, '3 plantas-bulbo');
  assert.equal(byName(high, 'priadus-vitrine-flora-armadilha').length, 2, '2 armadilhas de mandíbula');
  // lotes instanciados da vitrine com a cardinalidade pinada
  assert.equal(high.getObjectByName('priadus-vitrine-coral-domes').count, 5, 'domos instanciados ×5');
  assert.equal(high.getObjectByName('priadus-vitrine-mangrove-trunks').count, 6, 'troncos ×6');
  assert.equal(high.getObjectByName('priadus-vitrine-mangrove-canopies').count, 6, 'copas ×6');
});

test('Fase B Priadus · POI e vitrine ≤100 m do spawn e no frustum inicial (low e high)', () => {
  const { low, high } = priadusScenes();
  for (const [tier, scene] of [['low', low], ['high', high]]) {
    scene.updateMatrixWorld(true);
    // câmera do olhar inicial: FOV 62 (main3d), 16:9, no spawn olhando
    // para o centro (faceCenterYaw), altura de olho 2 m
    const cam = new THREE.PerspectiveCamera(62, 16 / 9, .1, 1200);
    cam.position.set(SPAWN.x, 2, SPAWN.z);
    cam.lookAt(0, 2, 0);
    cam.updateMatrixWorld(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    );
    for (const name of [
      'priadus-vitrine-templo-antigo', 'priadus-vitrine-lago',
      'priadus-vitrine-flora-carnivora', 'priadus-vitrine-flora-armadilha',
      'priadus-vitrine-coral-domes', 'priadus-vitrine-mangrove-canopies',
    ]) {
      for (const o of byName(scene, name)) {
        const box = new THREE.Box3().setFromObject(o);
        const center = box.getCenter(new THREE.Vector3());
        assert.ok(distSpawn(center) <= 100, `${tier} ${name}: ${distSpawn(center).toFixed(1)} m do spawn (≤100)`);
        assert.ok(frustum.intersectsBox(box), `${tier} ${name}: caixa no frustum inicial`);
        assert.ok(frustum.containsPoint(center), `${tier} ${name}: centro no frustum inicial`);
      }
    }
    // POI em escala de lugar: altura de marco, não enfeite de distrito
    const poi = scene.getObjectByName('priadus-vitrine-templo-antigo');
    const size = new THREE.Box3().setFromObject(poi).getSize(new THREE.Vector3());
    assert.ok(size.y >= 12, `${tier} POI com altura de lugar (${size.y.toFixed(1)} m)`);
    // vitrine nunca é cullada (Fase 2.1)
    let checked = 0;
    scene.traverse((o) => {
      if (o.name?.includes('-vitrine-')) {
        assert.equal(o.userData.noCull, true, `${tier} ${o.name}: isento de culling`);
        checked++;
      }
    });
    assert.ok(checked >= 50, `${tier}: ${checked} nós de vitrine marcados noCull`);
  }
});

test('Fase B Priadus · vitrine igual em low e high (marco não sai nem encolhe por preset)', () => {
  const { low, high } = priadusScenes();
  const pick = (counts) => Object.fromEntries(
    Object.entries(counts).filter(([k]) => k.startsWith('vitrine')),
  );
  assert.deepEqual(pick(low.userData.worldMarks.counts), pick(high.userData.worldMarks.counts),
    'contagens da vitrine idênticas low/high');
  const poiLow = worldPos(low, low.getObjectByName('priadus-vitrine-templo-antigo'));
  const poiHigh = worldPos(high, high.getObjectByName('priadus-vitrine-templo-antigo'));
  assert.ok(Math.hypot(poiLow.x - poiHigh.x, poiLow.z - poiHigh.z) < .01, 'POI no mesmo lugar low/high');
  assert.ok(distSpawn(poiLow) <= 100, `POI a ${distSpawn(poiLow).toFixed(1)} m do spawn`);
});

test('Fase B Priadus · densidade do kit 57 → 92, escalada por preset (nada flat)', () => {
  const scenario = resolveScenario('Priadus');
  const layout = getWorldLayout(SEED, 'Priadus');
  const kitTotal = (density) => {
    const d = districtDressing(layout, scenario, { density });
    const anchored = (d.counts.isle ?? 0) + (d.counts.brokenbridge ?? 0);
    return { kit: d.items.length + d.patches.length - anchored, total: d.items.length + d.patches.length, counts: d.counts };
  };
  const low = kitTotal(.7);    // dressingFactor low
  const medium = kitTotal(.9); // dressingFactor medium
  const high = kitTotal(1);    // dressingFactor high
  assert.equal(high.kit, 92, `kit high = 92 colocados (paridade Barburhen/CIGKV), não ${high.kit}`);
  assert.equal(medium.kit, 88, `kit medium = 88 (PRIADUS REALISMO: spawn livre, -1), não ${medium.kit}`);
  assert.equal(low.kit, 78, `kit low = 78 (sólidos invariantes p/ colisão), não ${low.kit}`);
  assert.ok(low.kit < medium.kit && medium.kit < high.kit, 'densidade escala por preset');
  assert.equal(high.total, 97, 'total high com ilhotas/pontes ancoradas = 97');
  // identidade explícita em contagem (high): coral, mangue, flora, templo
  assert.ok(high.counts.mangrove >= 9, `mangue no dressing (${high.counts.mangrove})`);
  assert.ok(!high.counts.coral, 'PRIADUS REALISMO: coral neon fora do dressing da selva');
  assert.ok(high.counts.carnplant >= 8, `flora carnívora (${high.counts.carnplant})`);
  assert.ok(high.counts.snaptrap >= 3, `armadilhas (${high.counts.snaptrap})`);
  assert.ok(high.counts.templestep >= 3, `degraus do templo (${high.counts.templestep})`);
  assert.ok(high.counts.statue >= 6, `estátuas (${high.counts.statue})`);
  assert.ok(high.counts.brazier >= 4, `braseiros (${high.counts.brazier})`);
  // só tipos que já estavam no kit de Priadus (nenhum builder novo)
  const allowed = new Set([
    'waterpool', 'mudpatch', 'mangrove', 'hut', 'walkway', 'roots', 'coral',
    'carnplant', 'snaptrap', 'mist', 'lake', 'skeleton', 'rotcorpse',
    'labdome', 'fallenlog', 'sporesac', 'statue', 'totem', 'templestep',
    'brazier', 'isle', 'brokenbridge',
  ]);
  for (const type of Object.keys(high.counts)) {
    assert.ok(allowed.has(type), `tipo ${type} já existia no kit de Priadus`);
  }
});

test('Fase B Priadus · posições canônicas (iguais em toda seed) e animadores finitos', () => {
  const { high } = priadusScenes();
  const poi = worldPos(high, high.getObjectByName('priadus-vitrine-templo-antigo'));
  const lake = worldPos(high, high.getObjectByName('priadus-vitrine-lago'));
  // corredor spawn→centro: templo along 62/lateral +2, lago along 38/lateral -24
  // Fase 12.2: spawn 5× (-179, 280). Fase 10: templo saiu de along 60/+15
  // (17,0° fora do eixo do slot real, score 60) p/ o eixo do desembarque;
  // invariante do pin é o mesmo: posição canônica fixa, não por rng.
  assert.ok(Math.abs(poi.x - -143.9) < 1.5 && Math.abs(poi.z - 228.8) < 1.5,
    `POI em (-143.9, 228.8) ±1.5, não por rng (${poi.x.toFixed(1)}, ${poi.z.toFixed(1)})`);
  assert.ok(Math.abs(lake.x - -178.7) < 1.5 && Math.abs(lake.z - 235.1) < 1.5,
    `lago da vitrine em (-178.7, 235.1) ±1.5 (${lake.x.toFixed(1)}, ${lake.z.toFixed(1)})`);
  // animadores (água, pulso de esporos, chamas dos braseiros) sem NaN
  const marks = high.userData.worldMarks;
  assert.ok(marks.animators.length >= 3, `animadores registrados (${marks.animators.length})`);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  for (const fn of marks.animators) fn(1 / 60, 130);
  for (const flame of byName(high, 'priadus-vitrine-templo-braseiro-chama')) {
    assert.ok(Number.isFinite(flame.scale.y) && flame.scale.y > 0, 'chama com escala finita');
    assert.ok(Number.isFinite(flame.material.emissiveIntensity), 'chama com emissiva finita');
  }
});
