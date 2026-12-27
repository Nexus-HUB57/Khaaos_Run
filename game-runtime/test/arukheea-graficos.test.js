// Khaaos Run — Gráficos W4 (2026-12-13) — ARUKHEEA, Ilha dos Gritos Calados.
//
// Missão do Noah: gráficos nível Devs PhD — características e
// especificidades explícitas, posicionadas e ricas em detalhes. Este pin
// trava a entrega de Arukheea:
//   1. DENSIDADE do dressing 30 → 92 colocados (paridade com Barburhen),
//      só tipos que já estavam no kit de Arukheea, escalados por preset
//      via dressingFactor (low 64 / medium 85 / high 92 — nunca flat);
//   2. POI CANÔNICO VISITÁVEL: a Prisão do Sol da Noite como COMPLEXO no
//      corredor spawn→centro (alas de celas gradeadas, portão de grades
//      com folha escancarada, escadaria, espirais de arame, holofotes de
//      busca sempre acesos = a "luz perpétua" do nome, LOCAL — o perfil
//      global "porto cinza" da Fase 5 NÃO muda);
//   3. VITRINE rica: fábrica com tubulação/pórtico/arco de costela,
//      cemitério com segunda carcaça/vértebras/crânio e PRIMEIRO PLANO
//      no spawn (carcaça de baleia + cerca em curto com faíscas);
//   4. Legibilidade low = high (vitrine idêntica nos tiers) e orçamento
//      de cena medido (seed 555) contra o teto embarcado de Barburhen
//      low (2.217 meshes / ~147k tris).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene, lightingProfile } from '../src/game3d/world3d.js';
import { districtDressing } from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario, SCENARIOS } from '../src/game3d/scenarios.js';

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

// Fase 12.4: spawn 5× (-224,-134), mesma fração do anel; eixo spawn→centro.
const SPAWN = { x: -224, z: -134 };
const AXIS = { x: 224 / Math.hypot(224, 134), z: 134 / Math.hypot(224, 134) };
const byName = (scene, name) => {
  const found = [];
  scene.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};
const worldPos = (scene, name) => {
  const o = scene.getObjectByName(name);
  assert.ok(o, `objeto ${name} presente`);
  scene.updateMatrixWorld(true);
  return o.getWorldPosition(new THREE.Vector3());
};
const distSpawn = (p) => Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z);
const angleAxis = (p) => {
  const d = distSpawn(p);
  const dot = ((p.x - SPAWN.x) / d) * AXIS.x + ((p.z - SPAWN.z) / d) * AXIS.z;
  return Math.acos(Math.min(1, dot)) * 180 / Math.PI;
};

// ---------- 1. densidade 30 → 92, escalada por preset ----------

test('Gráficos W4 · dressing 147 colocados (low 140 / medium 145 / high 147; sólido invariante p/ colisão), só tipos do kit de Arukheea', () => {
  const KIT_TYPES = new Set(['palmtree', 'burnthut', 'strawhut', 'prisonwall', 'prisonkeep',
    'heli', 'lighthouse', 'barbwire', 'whaleribs', 'bones', 'whalefactory', 'shipwreck', 'oilbarrel', 'container']);
  for (const seed of [555, 1234, 77, 4242]) {
    const layout = getWorldLayout(seed, 'Arukheea');
    const totals = {};
    for (const [tier, density] of [['low', .7], ['medium', .9], ['high', 1]]) {
      const d = districtDressing(layout, resolveScenario('Arukheea'), { density });
      totals[tier] = d.items.length + d.patches.length;
      for (const item of d.items) {
        assert.ok(KIT_TYPES.has(item.type), `seed ${seed}: tipo ${item.type} já era do kit de Arukheea`);
      }
    }
    assert.deepEqual(totals, { low: 140, medium: 145, high: 147 }, // +12 contêineres sólidos (Lucas 2026-12-26); sólido existe em todo tier; só não-sólido escala
      `seed ${seed}: densidade escalada por preset (nunca flat)`);
  }
  // identidade canônica explícita em high (seed 555): perímetro da prisão,
  // cemitério denso, fábrica duplicada, marina de naufrágios
  const d = districtDressing(getWorldLayout(555, 'Arukheea'), resolveScenario('Arukheea'), { density: 1 });
  assert.deepEqual(d.counts, {
    palmtree: 40, burnthut: 9, strawhut: 8, prisonwall: 12, prisonkeep: 2,
    heli: 1, lighthouse: 1, barbwire: 6, whaleribs: 10, bones: 22,
    whalefactory: 2, oilbarrel: 9, shipwreck: 13, container: 12,
  });
  // teto de emissores do dressing (12): toda cerca em curto e toda
  // chaminé da fábrica mantém o emitter real mesmo em high
  assert.ok(d.counts.barbwire + d.counts.whalefactory <= 12,
    `emissores ${d.counts.barbwire}+${d.counts.whalefactory} ≤ 12`);
});

// ---------- 2. POI: complexo da Prisão do Sol da Noite ----------

test('Gráficos W4 · prisão como lugar: alas de celas, portão, escadaria, espirais, holofotes', () => {
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  assert.deepEqual(scene.userData.worldMarks.counts, {
    sea: 1, sharks: 3, vitrinePrison: 1, vitrineHeli: 1, vitrineFactory: 1,
    vitrineBarrels: 3, vitrineHuts: 2, vitrineCemetery: 1, vitrineBarbwire: 2,
    vitrineCellWings: 2, vitrineGate: 1, vitrineSearchlights: 2, vitrineForegroundRibs: 1,
  });
  assert.equal(byName(scene, 'arukheea-vitrine-prison-cellwing').length, 2, '2 alas de celas');
  for (const win of byName(scene, 'arukheea-vitrine-prison-cellwing-windows')) {
    assert.equal(win.count, 9, '9 celas por ala (2 fileiras, porta no lugar da central)');
  }
  for (const bars of byName(scene, 'arukheea-vitrine-prison-cellwing-bars')) {
    assert.equal(bars.count, 18, 'grades enferrujadas em todas as celas');
  }
  assert.equal(byName(scene, 'arukheea-vitrine-prison-gate-pillar').length, 2, 'pilares do portão');
  assert.equal(scene.getObjectByName('arukheea-vitrine-prison-gate-bars').count, 10,
    'grade do portão: folha fechada + folha escancarada');
  assert.equal(scene.getObjectByName('arukheea-vitrine-prison-steps').count, 9, 'escadaria do morro');
  assert.equal(scene.getObjectByName('arukheea-vitrine-prison-barbcoil').count, 6,
    'espirais de arame sobre os muros do portão');
  // Sol da Noite: holofotes sempre acesos (lente emissiva forte + feixe)
  assert.equal(byName(scene, 'arukheea-vitrine-prison-searchlight').length, 2, '2 holofotes de busca');
  for (const lens of byName(scene, 'arukheea-vitrine-prison-searchlight-lens')) {
    assert.ok(lens.material.emissiveIntensity >= 2, 'lente do holofote acesa (luz perpétua local)');
  }
  assert.equal(byName(scene, 'arukheea-vitrine-prison-searchlight-beam').length, 2, 'feixes dos holofotes');
  assert.equal(byName(scene, 'arukheea-vitrine-prison-floodlamp').length, 2, 'refletores do keep');
  // decisão de luz: perfil GLOBAL intacto (porto cinza da Fase 5)
  assert.equal(lightingProfile('Arukheea').sunColor, '#fff3e0', 'sol global de praia (Lucas 2026-12-24)');
  assert.equal(SCENARIOS.ARUKHEEA.fogColor, '#bcd9e8', 'névoa marinha clara');
});

test('Gráficos W4 · fábrica e cemitério como lugares + primeiro plano do spawn', () => {
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  assert.equal(scene.getObjectByName('arukheea-vitrine-factory-roof-ridges').count, 7, 'telhado corrugado');
  assert.equal(scene.getObjectByName('arukheea-vitrine-factory-windows').count, 4, 'janelas quebradas');
  for (const n of ['arukheea-vitrine-factory-pipe', 'arukheea-vitrine-factory-gantry-beam',
    'arukheea-vitrine-factory-gantry-hook', 'arukheea-vitrine-factory-ribarch',
    'arukheea-vitrine-factory-oilpuddle', 'arukheea-vitrine-cemetery-skull',
    'arukheea-vitrine-cemetery-mast', 'arukheea-vitrine-cemetery-foreground',
    'arukheea-vitrine-barbwire-foreground', 'arukheea-vitrine-barbwire-foreground-tip']) {
    assert.ok(scene.getObjectByName(n), `${n} presente`);
  }
  assert.equal(byName(scene, 'arukheea-vitrine-cemetery-rib2').length, 3, 'segunda carcaça no cemitério');
  assert.equal(scene.getObjectByName('arukheea-vitrine-cemetery-vertebrae').count, 6, 'fileira de vértebras');
  assert.equal(byName(scene, 'arukheea-vitrine-cemetery-foreground-rib').length, 4,
    'carcaça de baleia no primeiro plano');
  assert.equal(byName(scene, 'arukheea-vitrine-barbwire-foreground-post').length, 4, 'cerca de primeiro plano');
  assert.equal(scene.getObjectByName('arukheea-vitrine-barbwire-foreground-barbs').count, 14, 'farpas da cerca');
  assert.equal(scene.getObjectByName('arukheea-vitrine-barbwire-plate').count, 6, 'placas de aviso na cerca da prisão');
});

// ---------- 3. posicionamento: ≤100 m, cone do olhar, frustum real ----------

test('Gráficos W4 · tudo ≤100 m do spawn e no frustum inicial (low e high)', () => {
  for (const tier of ['low', 'high']) {
    const { scene } = buildScene(555, 'Arukheea', null, tier);
    scene.updateMatrixWorld(true);
    const checks = [
      'arukheea-vitrine-prison', 'arukheea-vitrine-factory', 'arukheea-vitrine-cemetery',
      'arukheea-vitrine-cemetery-foreground', 'arukheea-vitrine-barbwire-foreground',
    ];
    for (const name of checks) {
      const p = worldPos(scene, name);
      assert.ok(distSpawn(p) <= 100, `${tier}: ${name} a ${distSpawn(p).toFixed(1)} m do spawn (≤100)`);
      assert.ok(angleAxis(p) <= 25, `${tier}: ${name} a ${angleAxis(p).toFixed(1)}° do eixo spawn→centro (≤25°)`);
    }
    // primeiro plano de verdade: carcaça e cerca a menos de 30 m
    assert.ok(distSpawn(worldPos(scene, 'arukheea-vitrine-cemetery-foreground')) < 30, `${tier}: carcaça no primeiro plano`);
    assert.ok(distSpawn(worldPos(scene, 'arukheea-vitrine-barbwire-foreground')) < 30, `${tier}: cerca no primeiro plano`);
    // frustum geométrico da câmera do jogo (FOV 62°, 16:9) no spawn,
    // olhando para o centro — prova geométrica, não captura
    const cam = new THREE.PerspectiveCamera(62, 16 / 9, .1, 1200);
    cam.position.set(SPAWN.x, 1.7, SPAWN.z);
    cam.lookAt(SPAWN.x + AXIS.x * 50, 2, SPAWN.z + AXIS.z * 50);
    cam.updateMatrixWorld(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const name of [...checks,
      'arukheea-vitrine-prison-cellwing', 'arukheea-vitrine-prison-gate-lintel',
      'arukheea-vitrine-prison-searchlight-lens', 'arukheea-vitrine-factory-chimney']) {
      const o = scene.getObjectByName(name);
      const box = new THREE.Box3().setFromObject(o);
      assert.ok(frustum.intersectsBox(box), `${tier}: ${name} dentro do frustum inicial`);
    }
  }
});

// ---------- 4. legibilidade low = high + orçamento de cena ----------

test('Gráficos W4 · vitrine idêntica low/high e cena Low dentro do teto de Barburhen', () => {
  const vitrineMeshes = (scene) => {
    let n = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let p = o;
      while (p) { if (p.name?.includes('-vitrine-')) { n++; break; } p = p.parent; }
    });
    return n;
  };
  const sceneCost = (scene) => {
    let meshes = 0, tris = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
      tris += Math.floor(n / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    return { meshes, tris };
  };
  const low = buildScene(555, 'Arukheea', null, 'low').scene;
  const high = buildScene(555, 'Arukheea', null, 'high').scene;
  assert.equal(vitrineMeshes(low), 137, 'vitrine low com 137 meshes');
  assert.equal(vitrineMeshes(high), 137, 'vitrine high idêntica (marco nunca encolhe no Low)');
  assert.deepEqual(low.userData.worldMarks.counts, high.userData.worldMarks.counts,
    'contagens da vitrine iguais nos tiers');
  // teto embarcado: Barburhen low = 2.217 meshes / 147.228 tris (seed 555).
  // Veredito G100 2026-12-26 (+12 contêineres, navio em escala):
  // Arukheea low medido 1.320 meshes / 146.105 tris — dentro do teto
  // +3% porque o fallback ossada lean em low/medium financia os
  // contêineres (GLB forjado com preload é o visual final). Pin 3%.
  const cost = sceneCost(low);
  assert.ok(cost.meshes <= 2217, `low meshes ${cost.meshes} ≤ 2217 (teto Barburhen low)`);
  assert.ok(cost.tris <= 147228 * 1.03, `low tris ${cost.tris} ≤ teto +3% (${Math.round(147228 * 1.03)})`);
  // dressing escala: low coloca menos que high, vitrine não
  const dLow = Object.values(low.userData.districtDressing.counts).reduce((a, b) => a + b, 0);
  const dHigh = Object.values(high.userData.districtDressing.counts).reduce((a, b) => a + b, 0);
  assert.equal(dLow, 140, 'dressing low 140 (sólidos invariantes p/ colisão)');
  assert.equal(dHigh, 147, 'dressing high 147');
});

test('Gráficos W4 · animadores: holofotes varrem, faíscas do primeiro plano vivem, estado finito', () => {
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  const marks = scene.userData.worldMarks;
  const heads = byName(scene, 'arukheea-vitrine-prison-searchlight');
  assert.equal(heads.length, 2);
  for (const fn of marks.animators) fn(1 / 60, 1);
  const r1 = heads.map((h) => h.rotation.y);
  for (const fn of marks.animators) fn(1 / 60, 3);
  const r2 = heads.map((h) => h.rotation.y);
  assert.ok(r1.some((r, i) => Math.abs(r - r2[i]) > .05), 'holofotes varrem o pátio');
  for (const h of heads) assert.ok(Number.isFinite(h.rotation.y), 'varredura finita');
  const system = scene.userData.particles;
  assert.ok(system, 'pool compartilhado presente');
  const before = system.activeCount;
  for (let i = 0; i < 120; i++) for (const fn of marks.animators) fn(1 / 60, 4 + i / 60);
  assert.ok(system.activeCount > before, `fumaça/faíscas vivas (${before} → ${system.activeCount})`);
  // vitrine nunca é cullada (Fase 2.1)
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o;
    while (p) {
      if (p.name?.includes('-vitrine-')) {
        assert.equal(o.userData.noCull, true, `${o.name}: isento de culling`);
        break;
      }
      p = p.parent;
    }
  });
});

test('Arukheea praia + tsunami (Lucas 2026-12-24): céu azul, areia clara, onda cresce ao fechar, cemitério sem torus', async () => {
  const { tsunamiSurge } = await import('../src/game3d/world3d.js');
  const start = tsunamiSurge('Arukheea', 380);
  const mid = tsunamiSurge('Arukheea', 200);
  const floor = tsunamiSurge('Arukheea', 94);
  assert.equal(start.heightScale, 1, 'onda inicial na altura base');
  assert.ok(mid.heightScale > start.heightScale && floor.heightScale > mid.heightScale,
    `onda cada vez maior (${start.heightScale} → ${mid.heightScale.toFixed(2)} → ${floor.heightScale.toFixed(2)})`);
  assert.ok(floor.foamScale > mid.foamScale && floor.densityScale > 1, 'espuma e densidade sobem ao fechar');
  assert.equal(tsunamiSurge('CIGKV', 94).heightScale, 1, 'outros mundos sem surge');
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  let torusRibs = 0;
  scene.traverse((o) => {
    if (/cemetery-(rib|foreground-rib)/.test(o.name || '') && o.geometry?.type === 'TorusGeometry') torusRibs++;
  });
  assert.equal(torusRibs, 0, 'nenhuma costela é torus perfeito');
  const rib = scene.getObjectByName('arukheea-vitrine-cemetery-rib');
  assert.ok(rib && rib.geometry.attributes.position.count > 100, 'costela em trechos cônicos fundidos');
});
