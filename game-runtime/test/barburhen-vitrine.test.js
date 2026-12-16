// Khaaos Run — Fase B (gráficos dos mundos, 2026-12-13) — VITRINE + POI
// VISITÁVEL DE BARBURHEN (W1, Mundo da Destruição).
//
// Os heróis da Fase 3 existem dentro da arena, mas longe do olhar inicial:
// do spawn (80,125) olhando p/ o centro, coreto a 180 m fora do eixo, lago
// a 148 m de perfil, estação a 330 m — a assinatura DOCX ("a floresta
// tomando a cidade, musgo e gramas por todos os lados"; Parque com coreto,
// lago seco e bancos quebrados; corpos que não despawnam) não aparecia no
// primeiro quadro. A Fase B soma a segunda instância das
// estruturas-assinatura no corredor spawn→centro (padrão vitrine CIGKV,
// Fase 2.3): parque em primeiro plano, ESTAÇÃO FERROVIÁRIA visitável (POI
// canônico) no meio, construção inacabada/carro queimado nas margens e
// tanque+bunker ao fundo — tudo ≤100 m do spawn, no frustum inicial, sem
// colliders novos, igual em low/high. Só a camada de detalhe posicionado
// (musgo/grama/asfalto rachado/entulho) escala pelo dressingFactor.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { faceCenterYaw } from '../src/shared/zuTrain.js';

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

const SEED = 555;
const SPAWN = SCENARIOS.BARBURHEN.playerSpawn; // (80,125)
const VITRINE = [
  'barburhen-vitrine-station', 'barburhen-vitrine-bandstand', 'barburhen-vitrine-dry-lake',
  'barburhen-vitrine-tank', 'barburhen-vitrine-bunker', 'barburhen-vitrine-skeleton',
  'barburhen-vitrine-burnt-car', 'barburhen-vitrine-corpses',
];
const sceneAt = (tier, seed = SEED) => buildScene(seed, 'Barburhen', null, tier).scene;
const worldPos = (scene, o) => {
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};
const distSpawn = (p) => Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z);
// distância do spawn ao objeto; InstancedMesh mede pelas instâncias
// (a origem do lote é 0,0,0 — os corpos vivem nas matrizes)
const objectDistSpawn = (scene, o) => {
  scene.updateMatrixWorld(true);
  if (o.isInstancedMesh) {
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    let best = Infinity;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
      best = Math.min(best, distSpawn(v));
    }
    return best;
  }
  return distSpawn(worldPos(scene, o));
};
// câmera do olhar inicial: olho no spawn, yaw p/ o centro (faceCenterYaw)
function initialFrustum(aspect = 16 / 9) {
  const yaw = faceCenterYaw(SPAWN.x, SPAWN.z);
  const cam = new THREE.PerspectiveCamera(62, aspect, 0.1, 1200);
  cam.position.set(SPAWN.x, 1.62, SPAWN.z);
  cam.lookAt(SPAWN.x - Math.sin(yaw) * 40, 1.62, SPAWN.z - Math.cos(yaw) * 40);
  cam.updateMatrixWorld(true);
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}
const inFrustum = (frustum, obj) => {
  let hit = false;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    if (frustum.intersectsObject(o)) hit = true;
  });
  return hit;
};

test('Fase B · vitrine/POI presentes, ≤100 m do spawn, em low e high', () => {
  for (const tier of ['low', 'high']) {
    const scene = sceneAt(tier);
    assert.ok(scene.getObjectByName('barburhen-vitrine'), `${tier}: grupo da vitrine presente`);
    for (const name of VITRINE) {
      const o = scene.getObjectByName(name);
      assert.ok(o, `${tier}: ${name} presente`);
      const d = objectDistSpawn(scene, o);
      assert.ok(d <= 100, `${tier}: ${name} a ${d.toFixed(1)} m do spawn (≤100 m)`);
    }
    // estação visitável em escala de lugar: plataforma+cobertura+torre+trilhos
    const station = scene.getObjectByName('barburhen-vitrine-station');
    const beacon = scene.getObjectByName('barburhen-vitrine-station-beacon');
    assert.ok(beacon, `${tier}: farol da estação da vitrine presente`);
    assert.equal(beacon.material.emissive?.getHexString?.(), 'b8d94a', `${tier}: farol VERDE-ÁCIDO #B8D94A (P1.2)`);
    assert.ok(worldPos(scene, beacon).y > 15, `${tier}: torre de controle legível (farol >15 m)`);
    assert.ok(scene.getObjectByName('barburhen-vitrine-station-canopy'), `${tier}: cobertura da plataforma presente`);
    assert.ok(scene.getObjectByName('barburhen-vitrine-station-zex'), `${tier}: ZEX na plataforma presente`);
    const ties = scene.getObjectByName('barburhen-vitrine-station-ties');
    assert.ok(ties?.isInstancedMesh && ties.count === 22, `${tier}: 22 dormentes instanciados (2 linhas)`);
    let rails = 0;
    station.traverse((o) => {
      if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 32 && o.geometry.parameters.depth === 0.14) rails++;
    });
    assert.equal(rails, 4, `${tier}: 4 trilhos (2 linhas paralelas)`);
    // parque em primeiro plano: coreto com coluna tombada + lago + bancos
    assert.ok(scene.getObjectByName('barburhen-vitrine-bandstand-fallen-column'), `${tier}: coluna tombada do coreto da vitrine`);
    assert.equal(scene.getObjectByName('barburhen-vitrine-bandstand-roof').material.color.getHexString(), '8c4a26', `${tier}: cúpula de ferrugem`);
    assert.equal(scene.getObjectByName('barburhen-vitrine-dry-lake-disc').material.color.getHexString(), '6e5138', `${tier}: lago de barro rachado`);
  }
});

test('Fase B · vitrine/POI no frustum do olhar inicial (spawn → centro), low e high', () => {
  for (const tier of ['low', 'high']) {
    const scene = sceneAt(tier);
    scene.updateMatrixWorld(true);
    for (const aspect of [16 / 9, 4 / 3]) {
      const frustum = initialFrustum(aspect);
      for (const name of VITRINE) {
        const o = scene.getObjectByName(name);
        assert.ok(inFrustum(frustum, o), `${tier} aspect ${aspect.toFixed(2)}: ${name} no frustum inicial`);
      }
    }
  }
});

test('Fase B · contagens por preset: vitrine fixa, detalhe escala pelo dressingFactor', () => {
  const counts = (tier) => sceneAt(tier).userData.worldMarks.counts;
  const low = counts('low'), med = counts('medium'), high = counts('high');
  // POI/vitrine iguais em todo tier (regra dura de marco)
  for (const k of ['vitrineStation', 'vitrineBandstand', 'vitrineDryLake', 'vitrineBenches',
    'vitrineTank', 'vitrineBunker', 'vitrineSkeleton', 'vitrineBurntCar', 'vitrineCorpses', 'vitrineDeadTrees']) {
    assert.equal(low[k], high[k], `${k} igual em low/high (${low[k]})`);
    assert.equal(med[k], high[k], `${k} igual em medium/high (${med[k]})`);
  }
  assert.deepEqual(
    [high.vitrineStation, high.vitrineBandstand, high.vitrineDryLake, high.vitrineBenches,
     high.vitrineTank, high.vitrineBunker, high.vitrineSkeleton, high.vitrineBurntCar,
     high.vitrineCorpses, high.vitrineDeadTrees],
    [1, 1, 1, 3, 1, 1, 1, 1, 3, 2], 'vitrine: estação/coreto/lago/3 bancos/tanque/bunker/esqueleto/carro/3 corpos/2 árvores mortas');
  // detalhe posicionado: round(n × dressingFactor) — low 0,7 / medium 0,9 / high 1
  assert.deepEqual([low.vitrineMoss, med.vitrineMoss, high.vitrineMoss], [10, 13, 14], 'musgo escala por preset');
  assert.deepEqual([low.vitrineGrass, med.vitrineGrass, high.vitrineGrass], [25, 32, 36], 'grama escala por preset');
  assert.deepEqual([low.vitrineCracks, med.vitrineCracks, high.vitrineCracks], [4, 5, 6], 'asfalto rachado escala por preset');
  assert.deepEqual([low.vitrineRubble, med.vitrineRubble, high.vitrineRubble], [11, 14, 15], 'entulho escala por preset');
  // instâncias construídas = contagens registradas (sem detalhe fantasma)
  const lowScene = sceneAt('low');
  assert.equal(lowScene.getObjectByName('barburhen-vitrine-moss-patches').count, 10, 'instâncias de musgo no low');
  assert.equal(lowScene.getObjectByName('barburhen-vitrine-grass-tufts').count, 25, 'instâncias de grama no low');
});

test('Fase B · posições canônicas (iguais em toda seed) e heróis originais intactos', () => {
  const pos = (seed) => {
    const scene = sceneAt('high', seed);
    return VITRINE.map((name) => {
      const o = scene.getObjectByName(name);
      if (o.isInstancedMesh) { // corpos: posições das instâncias
        scene.updateMatrixWorld(true);
        const m = new THREE.Matrix4();
        const v = new THREE.Vector3();
        const pts = [];
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
          pts.push(`${v.x.toFixed(2)},${v.z.toFixed(2)}`);
        }
        return `${name}:${pts.sort().join(';')}`;
      }
      const p = worldPos(scene, o);
      return `${name}:${p.x.toFixed(2)},${p.z.toFixed(2)}`;
    }).join('|');
  };
  assert.equal(pos(555), pos(4242), 'vitrine no mesmo lugar em qualquer seed (canônica, não procedural)');
  const scene = sceneAt('high');
  // a vitrine SOMA: heróis da Fase 3 seguem nos lugares pinados
  const bandstand = worldPos(scene, scene.getObjectByName('barburhen-bandstand'));
  assert.ok(Math.hypot(bandstand.x + 98 * Math.sqrt(5), bandstand.z - 97 * Math.sqrt(5)) < 1, 'Fase 12.1: coreto original no Parque ampliado (-219,217)');
  const station = worldPos(scene, scene.getObjectByName('barburhen-railway-station'));
  assert.ok(station.z < -400, 'Fase 12.1: estação original na borda norte ampliada (z=-436)');
  assert.equal(scene.userData.worldMarks.counts.tanks, 5, '5 tanques originais');
  assert.equal(scene.userData.worldMarks.counts.bunkers, 2, '2 bunkers originais');
});

test('Fase B · vitrine nunca é cullada e o farol estroboscopia com a chuva ácida', () => {
  const scene = sceneAt('low');
  const vitrine = scene.getObjectByName('barburhen-vitrine');
  let checked = 0;
  vitrine.traverse((o) => {
    assert.equal(o.userData.noCull, true, `${o.name || o.type}: isento de culling`);
    checked++;
  });
  assert.ok(checked > 40, `${checked} nós da vitrine marcados noCull`);
  const marks = scene.userData.worldMarks;
  marks.applyHazard('acid', 1, 0);
  for (const fn of marks.animators) fn(1 / 60, 2.5);
  const beacon = scene.getObjectByName('barburhen-vitrine-station-beacon');
  const heroBeacon = scene.getObjectByName('barburhen-station-beacon');
  assert.ok(Number.isFinite(beacon.material.emissiveIntensity), 'farol da vitrine com estado finito');
  assert.equal(beacon.material.emissiveIntensity, heroBeacon.material.emissiveIntensity,
    'farol da vitrine pulsa junto com o farol do herói (mesmo sinal)');
});
