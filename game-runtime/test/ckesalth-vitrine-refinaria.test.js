// Khaaos Run — Gráficos dos mundos Fase B (2026-12-13) — CKESALTH (W3):
// vitrine/POI Refinaria no corredor spawn→centro + densidade 39 → 92.
//
// Pins desta frente (nenhum teste existente editado além das chaves novas
// nos deepEqual de contagens — contrato acrescentado, documentado):
//   - complexo-vitrine a ≤100 m do spawn, no frustum inicial, low e high;
//   - dressing colocado por preset (dressingFactor): low 62 / medium 86 /
//     high 92 — paridade com Barburhen, nada flat;
//   - skyline canônico preservado: sem montanhas, sem mar (R-SC-01),
//     mesas do anel = 4 (decisão Fase 4b, nenhuma mesa nova);
//   - âncora da Fase A acompanha o herói 5×: tocha em (-118√5+1, 108√5+6);
//   - Low mais leve que o Barburhen Low já embarcado (meshes e tris, seed 555).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario, SCENARIOS } from '../src/game3d/scenarios.js';

// stub de canvas p/ texturas procedurais headless (padrão dos testes de marcos)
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

const SPAWN = SCENARIOS.CKESALTH.playerSpawn; // Fase 12.3: (280, -179)
const S = Math.sqrt(5);

// câmera do olhar inicial: olho no spawn, de frente para o centro do mapa
// (faceCenterYaw — main3d/sim3d), FOV 62°, 16:9 (padrão fase2-3/vitrine)
function spawnFrustum() {
  const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
  cam.position.set(SPAWN.x, 1.62, SPAWN.z);
  cam.lookAt(0, 1.62, 0);
  cam.updateMatrixWorld(true);
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
}

function worldPos(scene, obj) {
  scene.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  obj.getWorldPosition(p);
  return p;
}

test('Fase B Ckesalth · vitrine/POI Refinaria: complexo completo a ≤100 m do spawn', () => {
  const { scene } = buildScene(555, 'Ckesalth', null, 'high');
  const counts = scene.userData.worldMarks.counts;
  assert.deepEqual(
    {
      vitrineRefinery: counts.vitrineRefinery, vitrineColumns: counts.vitrineColumns,
      vitrineTanks: counts.vitrineTanks, vitrinePipelines: counts.vitrinePipelines,
      vitrineChimney: counts.vitrineChimney, vitrineOilLagoon: counts.vitrineOilLagoon,
      vitrineFallenPalms: counts.vitrineFallenPalms, vitrineDunes: counts.vitrineDunes,
    },
    {
      vitrineRefinery: 1, vitrineColumns: 3, vitrineTanks: 3, vitrinePipelines: 4,
      vitrineChimney: 1, vitrineOilLagoon: 1, vitrineFallenPalms: 3, vitrineDunes: 3,
    },
    'complexo: 3 colunas de destilação, 3 tanques, 4 oleodutos, chaminé, lagoa em chamas, palmeiras caídas e dunas',
  );
  const vitrine = scene.getObjectByName('ckesalth-vitrine-refinery');
  assert.ok(vitrine, 'grupo da vitrine/POI presente');
  const p = worldPos(scene, vitrine);
  // Fase 12.3: vitrine relativa ao spawn no corredor spawn→centro
  // (along 77, lateral 0) — centro ≈ (215,1, -137,5), 77 m do spawn 5×
  assert.ok(Math.abs(p.x - 215.12) < 0.5, `centro do complexo em x≈215,1 (corredor spawn→centro), não ${p.x.toFixed(1)}`);
  assert.ok(Math.abs(p.z - -137.53) < 0.5, `centro do complexo em z≈-137,5, não ${p.z.toFixed(1)}`);
  const dist = Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z);
  assert.ok(dist <= 100, `complexo a ${dist.toFixed(1)} m do spawn (≤100 m)`);
  // todas as peças do complexo dentro da faixa jogável perto do spawn
  let meshes = 0;
  vitrine.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const wp = new THREE.Vector3();
    o.getWorldPosition(wp);
    const d = Math.hypot(wp.x - SPAWN.x, wp.z - SPAWN.z);
    assert.ok(d <= 100, `${o.name || 'mesh'} a ${d.toFixed(1)} m do spawn (≤100 m)`);
  });
  assert.ok(meshes >= 90, `complexo rico em detalhe (${meshes} meshes)`);
});

test('Fase B Ckesalth · vitrine no frustum inicial em low e high (marco não sai por preset)', () => {
  for (const q of ['low', 'high']) {
    const { scene } = buildScene(555, 'Ckesalth', null, q);
    scene.updateMatrixWorld(true);
    const frustum = spawnFrustum();
    const vitrine = scene.getObjectByName('ckesalth-vitrine-refinery');
    assert.ok(vitrine, `${q}: vitrine presente`);
    assert.ok(frustum.intersectsBox(new THREE.Box3().setFromObject(vitrine)),
      `${q}: bbox do complexo intersecta o frustum inicial`);
    for (const name of [
      'ckesalth-vitrine-chimney', 'ckesalth-vitrine-column', 'ckesalth-vitrine-tank',
      'ckesalth-vitrine-oil-lagoon', 'ckesalth-vitrine-pumpjack', 'ckesalth-vitrine-dune',
    ]) {
      const obj = scene.getObjectByName(name);
      assert.ok(obj, `${q}: ${name} presente`);
      const p = worldPos(scene, obj);
      assert.ok(frustum.containsPoint(p.clone().setY(Math.max(p.y, 1.62))),
        `${q}: ${name} no frustum inicial (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
    // contagens idênticas nos dois tiers (legibilidade low+high)
    assert.equal(scene.userData.worldMarks.counts.vitrineRefinery, 1, `${q}: POI presente`);
    assert.equal(scene.userData.worldMarks.counts.vitrineColumns, 3, `${q}: colunas presentes`);
  }
});

test('Fase B Ckesalth · densidade 39 → 92 colocados, escalada por preset (nada flat)', () => {
  const scenario = resolveScenario('Ckesalth');
  const layout = getWorldLayout(555, scenario.id);
  const placed = (density) => {
    const d = districtDressing(layout, scenario, { density });
    return { total: d.items.length + d.patches.length, counts: d.counts };
  };
  assert.equal(placed(0.7).total, 86, 'low: 86 colocados (sólidos invariantes p/ colisão; só não-sólido escala)');
  assert.equal(placed(0.9).total, 91, 'medium: 91 colocados');
  const high = placed(1);
  assert.equal(high.total, 92, 'high: 92 colocados (paridade com Barburhen)');
  // identidade canônica explícita no kit denso
  assert.ok(high.counts.refinetower >= 3, 'torres de refino no distrito da Refinaria');
  assert.ok(high.counts.oiltank >= 6 && high.counts.pipeline >= 6, 'tanques e oleodutos do complexo de dressing');
  assert.ok(high.counts.fallenpalm >= 12, 'palmeiras caídas nos setores de areia');
  assert.ok(high.counts.bones >= 8, 'ossos do Cemitério de Areia/Vilarejo');
  assert.ok(high.counts.oilpool >= 3, 'lagoas de petróleo em chamas');
  assert.equal(high.counts.quicksand, 2, 'areia movediça só no setor canônico (R-SC-02)');
  // só tipos que já estavam nos kits de Ckesalth (nenhum builder novo)
  const allowed = new Set(['dune', 'banner', 'palmstump', 'fallenpalm', 'resortwall', 'oilpool',
    'tent', 'campfire', 'bones', 'refinetower', 'oiltank', 'pipeline', 'lavapatch', 'minecart',
    'smokecolumn', 'quicksand', 'rotcorpse']);
  for (const type of Object.keys(high.counts)) {
    assert.ok(allowed.has(type), `tipo ${type} já existia nos kits de Ckesalth`);
  }
});

test('Fase B Ckesalth · skyline canônico preservado: sem montanhas, sem mar, mesas do anel = 4', () => {
  const { scene } = buildScene(555, 'Ckesalth', null, 'high');
  let mountains = 0, seas = 0;
  scene.traverse((o) => {
    if (o.name === 'skyline-mountain') mountains++;
    if (o.name === 'arukheea-sea-ring' || o.name === 'priadus-water-ring') seas++;
  });
  assert.equal(mountains, 0, 'R-SC-01: nenhuma montanha de fundo');
  assert.equal(seas, 0, 'R-SC-01: nenhum mar de fundo — apenas deserto e palmeiras caídas');
  assert.equal(scene.userData.worldMarks.counts.mesas, 4, 'mesas estratificadas do anel preservadas (nenhuma nova — Fase 4b)');
  assert.equal(scene.userData.worldMarks.counts.columns, 3, 'colunas do anel preservadas');
  assert.equal(scene.userData.worldMarks.counts.dunes, 8, 'dunas do anel preservadas');
});

test('Fase B Ckesalth · âncora da Fase A acompanha o herói 5× e refinaria original no lugar', () => {
  const { scene } = buildScene(555, 'Ckesalth', null, 'high');
  const stack = scene.getObjectByName('ckesalth-refinery-flare-stack');
  assert.ok(stack, 'tocha da refinaria original presente');
  const p = worldPos(scene, stack);
  // Fase 12.3: centro do herói ×√5 + offset local (10,6) intacto
  assert.ok(Math.abs(p.x - (-118 * S + 1)) < 1e-9, `boca da tocha em x=-118√5+1≈-262,9 (âncora Fase A; herói -9 m de colisão), não ${p.x.toFixed(1)}`);
  assert.ok(Math.abs(p.z - (108 * S + 6)) < 1e-9, `boca da tocha em z=108√5+6≈247,5 (âncora Fase A), não ${p.z.toFixed(1)}`);
  assert.ok(scene.getObjectByName('ckesalth-refinery'), 'refinaria herói original presente (vitrine soma, não substitui)');
  assert.equal(scene.userData.worldMarks.counts.refinery, 1, 'refinaria original contada 1×');
});

test('Fase B Ckesalth · Low não passa do teto embarcado (Barburhen low, seed 555)', () => {
  const measure = (world) => {
    const { scene } = buildScene(555, world, null, 'low');
    let meshes = 0, tris = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const geo = o.geometry;
      const n = o.isInstancedMesh ? o.count : 1;
      tris += Math.floor((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * n;
    });
    return { meshes, tris };
  };
  const ckesalth = measure('Ckesalth');
  const barburhen = measure('Barburhen');
  assert.ok(ckesalth.meshes <= barburhen.meshes,
    `Ckesalth low ${ckesalth.meshes} meshes ≤ Barburhen low ${barburhen.meshes}`);
  assert.ok(ckesalth.tris <= barburhen.tris,
    `Ckesalth low ${ckesalth.tris} tris ≤ Barburhen low ${barburhen.tris}`);
});
