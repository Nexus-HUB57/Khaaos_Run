// Khaaos Run — Fase 22 — cenários vivos: dressing por distrito DENTRO da arena.
//
// A Fase 16 trouxe a identidade dos mundos nos marcos do horizonte (fora da
// área jogável). A Fase 22 materializa essa identidade nos PRÓPRIOS distritos:
// barracas/raia de treino (CIGKV), bancas com toldo/neve (Barburhen),
// mangues/poças/templo/corais (Priadus), dunas/lava rachada/trilhos/refinaria
// (Ckesalth) e estilhaços/runas/fendas do vazio (Arukheea) — SEMPRE com zero
// impacto em gameplay (nenhum collider novo, placements fora de estradas,
// loot, praça central e colliders) e determinismo por seed.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { districtDressing, buildDistrictDressing } from '../src/game3d/districts3d.js';
import { roadSegments, hasCanonicalRoads } from '../src/game3d/detail3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario, SCENARIOS } from '../src/game3d/scenarios.js';

// stub de canvas p/ texturas procedurais headless (mesmo padrão do worldmarks.test.js)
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

const IDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

// assinaturas mínimas de identidade por cenário (counts do dressing)
// T74/F48 — canon-puro: W4 sem vestuário quantum (readme = ilha pirata);
// CIGKV com patioring/holowall (Pátio de Armamento) e Parque canônico.
const SIGNATURES = {
  CIGKV: ['tent', 'flagmast', 'tirerow', 'bleacher', 'fanunit', 'ancienttree', 'boulder', 'stream', 'holowall', 'patioring'],
  Barburhen: ['stall', 'billboard', 'machinery', 'moss', 'crackasphalt', 'silo', 'container', 'burntcar', 'deadtree'], // identidade 2026-12-13: neve fora do cânone
  Priadus: ['waterpool', 'mudpatch', 'mangrove', 'hut', 'walkway', 'templestep', 'statue', 'brazier', 'labdome', 'snaptrap'], // PRIADUS REALISMO: coral neon fora da selva
  Ckesalth: ['tent', 'campfire', 'dune', 'banner', 'minecart', 'lavapatch', 'refinetower', 'fallenpalm'],
  Arukheea: ['strawhut', 'oilbarrel', 'burnthut', 'prisonkeep', 'heli', 'whalefactory', 'shipwreck', 'container'], // Lucas 2026-12-26: contêineres espalhados pela ilha
};

// tipos EXCLUSIVOS por cenário (leitura de identidade inconfundível)
const EXCLUSIVE = {
  Priadus: ['waterpool', 'mangrove', 'templestep', 'labdome', 'snaptrap'],
  Ckesalth: ['lavapatch', 'dune', 'refinetower', 'minecart', 'fallenpalm'],
  Arukheea: ['strawhut', 'oilbarrel', 'burnthut', 'prisonkeep', 'heli', 'whalefactory'],
  Barburhen: ['stall', 'billboard', 'moss', 'silo', 'crackasphalt'], // container também é de Arukheea (2026-12-26)
  // F48/T74 — riacho/árvore antiga/rocha/holo/pátio são o Cânon do CIGKV
  CIGKV: ['tirerow', 'bleacher', 'ancienttree', 'boulder', 'stream', 'patioring', 'holowall'],
};

test('determinismo: mesma seed+cenário produzem placements idênticos', () => {
  for (const id of IDS) {
    const scenario = resolveScenario(id);
    const layout = getWorldLayout(`DRESS-DET-${id}`, scenario.id);
    const a = districtDressing(layout, scenario, { density: 1 });
    const b = districtDressing(layout, scenario, { density: 1 });
    assert.deepEqual(a, b, `${id}: placements estáveis`);
    assert.equal(a.scenarioId, id);
  }
});

test('identidade por mundo: cada cenário materializa o kit dos seus distritos', () => {
  for (const id of IDS) {
    const scenario = resolveScenario(id);
    const layout = getWorldLayout(`DRESS-ID-${id}`, scenario.id);
    const dressing = districtDressing(layout, scenario, { density: 1 });
    for (const kind of SIGNATURES[id]) {
      assert.ok((dressing.counts[kind] ?? 0) > 0, `${id}: ${kind} presente (${dressing.counts[kind] ?? 0})`);
    }
    assert.ok(dressing.items.length >= 6, `${id}: itens suficientes (${dressing.items.length})`);
  }
});

test('exclusividade cruzada: nenhum tipo assinatura vaza para outro cenário', () => {
  const placements = {};
  for (const id of IDS) {
    const scenario = resolveScenario(id);
    placements[id] = districtDressing(getWorldLayout(`DRESS-EX-${id}`, scenario.id), scenario, { density: 1 });
  }
  for (const [owner, types] of Object.entries(EXCLUSIVE)) {
    for (const type of types) {
      for (const other of IDS) {
        if (other === owner) continue;
        const leaked = placements[other].items.some((p) => p.type === type)
          || placements[other].patches.some((p) => p.type === type);
        assert.ok(!leaked, `${type} não deveria existir em ${other} (exclusivo de ${owner})`);
      }
    }
  }
});

test('zero impacto em gameplay: bounds, praça, colliders, loot e estradas respeitados', () => {
  for (const id of IDS) {
    const scenario = resolveScenario(id);
    const layout = getWorldLayout(`DRESS-GP-${id}`, scenario.id);
    const collidersBefore = layout.colliders.length;
    const structuresBefore = layout.structures.length;
    const { items, patches } = districtDressing(layout, scenario, { density: 1 });

    // dressing NUNCA altera o layout (sim/colisão intocadas)
    assert.equal(layout.colliders.length, collidersBefore, `${id}: colliders intactos`);
    assert.equal(layout.structures.length, structuresBefore, `${id}: estruturas intactas`);

    const all = [...items, ...patches];
    assert.ok(all.length > 0, `${id}: placements existem`);
    for (const p of all) {
      // dentro da área jogável (Fase 12: bound por mundo — 194 na escala 1×; 441 no CIGKV)
      const bound = (layout.size ?? 400) / 2 - 6;
      assert.ok(Math.abs(p.x) <= bound && Math.abs(p.z) <= bound, `${id}: (${p.x},${p.z}) dentro dos bounds (${bound})`);
      // fora da praça central/terminal (monolito + asfalto r=34; folga p/ borda do patch)
      const pr = p.r ?? 0;
      assert.ok(Math.hypot(p.x, p.z) >= 46 - pr - 0.5, `${id}: (${p.x},${p.z}) fora da praça central`);
      // livre de colliders (folga >= 1.2; placements usam >= 1.6)
      for (const c of layout.placementColliders) { // estruturas; o derivado do próprio dressing não conta
        const clear = p.x < c.minX - 1.2 || p.x > c.maxX + 1.2 || p.z < c.minZ - 1.2 || p.z > c.maxZ + 1.2;
        assert.ok(clear, `${id}: (${p.x},${p.z}) sem colisão com collider [${c.kind}]`);
      }
      // longe dos pontos de loot (mesma folga da geração de props)
      for (const l of layout.lootSpots) {
        assert.ok(Math.hypot(p.x - l.x, p.z - l.z) > 3.2, `${id}: (${p.x},${p.z}) não bloqueia loot`);
      }
    }
    // Fase 58 — re-âncora honesta (cânon README "Mundos Oficiais"): nos mundos
    // urbanos (CIGKV/Barburhen) as vias existem e o dressing fica fora do
    // asfalto; nos mundos de natureza (Priadus/Ckesalth/Arukheea) o README não
    // descreve estradas/ruas — a rede urbana NÃO existe e o item garante que o
    // vazamento urbano não regrediu.
    const roads = roadSegments(layout);
    if (hasCanonicalRoads(scenario.id)) {
      assert.ok(roads.length > 0, 'vias existem no layout urbano');
      for (const p of items) {
        for (const seg of roads) {
          const d = distToSeg(p.x, p.z, seg);
          assert.ok(d > seg.width / 2, `${id}: item (${p.x},${p.z}) fora do asfalto da via`);
        }
      }
    } else {
      assert.equal(roads.length, 0, `${id}: mundo de natureza NÃO tem vias asfaltadas (cânon README)`);
    }
  }
});

// distância ponto→segmento (mesma matemática de detail3d)
function distToSeg(px, pz, seg) {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2));
  return Math.hypot(px - (seg.x1 + dx * t), pz - (seg.z1 + dz * t));
}

test('integração buildScene: registro districtDressing completo nos 5 cenários', () => {
  for (const id of IDS) {
    const { scene } = buildScene(4242, id, null, 'high');
    const registry = scene.userData.districtDressing;
    assert.ok(registry, `${id}: registry presente`);
    assert.equal(registry.id, id);
    for (const kind of SIGNATURES[id]) {
      assert.ok((registry.counts[kind] ?? 0) > 0, `${id}: registry conta ${kind}`);
    }
    assert.ok(registry.animators.length >= 1, `${id}: animators registrados`);
    // grupo está na cena
    assert.ok(registry.group.parent === scene, `${id}: grupo do dressing na cena`);
    // animators rodam em t curto e longo sem erro, sem NaN
    for (const t of [1 / 60, 2.5, 130]) {
      for (const fn of registry.animators) fn(1 / 60, t);
    }
    scene.traverse((o) => {
      if (o.isMesh && o.material?.emissiveIntensity !== undefined) {
        assert.ok(Number.isFinite(o.material.emissiveIntensity), `${id}: emissiveIntensity finito`);
      }
      if (o.isMesh) {
        assert.ok(Number.isFinite(o.position.x) && Number.isFinite(o.position.y) && Number.isFinite(o.position.z),
          `${id}: posição finita`);
      }
    });
    // idempotência: rebuild na mesma cena devolve o MESMO registry (padrão worldmarks)
    const again = buildDistrictDressing(scene, scene.userData.layout, resolveScenario(id), { dressingFactor: 1 });
    assert.equal(again, registry, `${id}: buildDistrictDressing é idempotente`);
  }
});

test('densidade responde ao tier: density menor produz kit igual ou menor', () => {
  const scenario = resolveScenario('Priadus');
  const layout = getWorldLayout('DRESS-DENSITY', scenario.id);
  const full = districtDressing(layout, scenario, { density: 1 });
  const low = districtDressing(layout, scenario, { density: 0.5 });
  assert.ok(low.items.length > 0, 'tier baixo ainda veste o cenário');
  assert.ok(low.items.length <= full.items.length, 'menos itens no tier baixo');
  assert.ok(low.patches.length > 0 && low.patches.length <= full.patches.length, 'patches escalam com o tier');
});

test('patches de solo usam materiais do mundo (lava emissiva, água translúcida)', () => {
  const { scene } = buildScene(77, 'Ckesalth', null, 'high');
  const lavaMeshes = [];
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.material?.emissiveMap && o.material.emissive?.getHexString() === 'ff7a1e') {
      lavaMeshes.push(o);
    }
  });
  assert.ok(lavaMeshes.length >= 1, 'crosta de lava com emissiveMap presente no Ckesalth');

  const { scene: priadus } = buildScene(77, 'Priadus', null, 'high');
  const water = [];
  priadus.traverse((o) => {
    if (o.isInstancedMesh && o.material?.transparent && o.material?.normalMap) water.push(o);
  });
  assert.ok(water.length >= 1, 'poças de água translúcidas com relevo no Priadus');

  // Fase 5 — o rasgo de vazio (voidscorch, #120c22) SAIU de Arukheea com o
  // resto da identidade "quantum" (auditoria Fase 2.2, gap 7): a ilha pirata
  // não tem rasgos do vazio. A identidade de distrito é chalés/prisão/fábrica.
  const { scene: arukheea } = buildScene(77, 'Arukheea', null, 'high');
  let voidFound = false;
  arukheea.traverse((o) => {
    if (o.isMesh && o.material?.transparent && o.material?.depthWrite === false
        && o.material.color?.getHexString() === '120c22') {
      voidFound = true;
    }
  });
  assert.ok(!voidFound, 'rasgo de vazio (voidscorch) ausente no Arukheea (Fase 5)');
});

test('cenários preservados: SCENARIOS com o cânon F42 (README 1:1)', () => {
  assert.equal(Object.keys(SCENARIOS).length, 5);
  assert.equal(SCENARIOS.PRIADUS.ringDamageMultiplier, 1.75);
  // Fase 42 — dinâmicas 1:1 com o README (Emboscada Verde / Assassino Silencioso /
  // Tsunami / Pulso Khaaos)
  assert.equal(SCENARIOS.CKESALTH.survival.type, 'TOXIC_SMOKE');
  assert.equal(SCENARIOS.PRIADUS.survival.type, 'SPORE_FOG');
  assert.equal(SCENARIOS.ARUKHEEA.survival.type, 'TSUNAMI_WAVE');
  assert.equal(SCENARIOS.CIGKV.survival.type, 'KHAOS_GRAVITY');
  assert.equal(SCENARIOS.CIGKV.survival.anchors.length, 4);
});

// ══════════════════════════════════════════════════════════════════════════
// Fase 26 — PARTÍCULAS REAIS no miolo da arena (fumaça/fendas):
// fogueiras soltam fumaça + fagulhas, lavapatches cospem brasas + wisp de
// calor, fendas do vazio derivam motos e a torre de destilação emite fagulhas
// — tudo no MESMO pool compartilhado dos marcos (1 draw call, ticker único).
// ══════════════════════════════════════════════════════════════════════════

test('Fase 26: fogueiras do Ckesalth soltam fumaça + fagulhas REAIS', () => {
  const { scene } = buildScene(77, 'Ckesalth', null, 'high');
  const system = scene.userData.particles;
  assert.ok(system, 'pool compartilhado existe (districts cria, marks reutiliza)');
  const dressing = scene.userData.districtDressing;
  assert.ok(dressing.counts.campfire >= 1, `fogueira presente (${dressing.counts.campfire})`);
  const before = system.activeCount;
  for (let i = 0; i < 120; i++) for (const fn of dressing.animators) fn(1 / 60, i / 60);
  assert.ok(system.activeCount > before, `fumaça/fagulhas vivas (${before} → ${system.activeCount})`);
});

test('Fase 26: lavapatches (fendas de lava) cospem brasas — Encosta Média/Pico', () => {
  const { scene } = buildScene(77, 'Ckesalth', null, 'high');
  const dressing = scene.userData.districtDressing;
  assert.ok(dressing.counts.lavapatch >= 2, `lavapatches presentes (${dressing.counts.lavapatch})`);
  const system = scene.userData.particles;
  for (let i = 0; i < 180; i++) for (const fn of dressing.animators) fn(1 / 60, i / 60);
  assert.ok(system.activeCount > 0, `brasas vivas (${system.activeCount})`);
  // partículas nascem DENTRO da arena (brasas em x/z |p| ≤ BOUND)
  const snap = system.snapshot();
  const inside = snap.filter((p) => Math.abs(p.x) <= 447 && Math.abs(p.z) <= 447).length; // Fase 12.3: arena 894 m
  assert.ok(inside >= Math.floor(snap.length * .9), `brasas na arena (${inside}/${snap.length})`);
});

test('Fase 26/T74: Arukheea canon-puro — chalé queimado pulsa e barris queimam (fenda do vazio saiu do distrito)', () => {
  const { scene } = buildScene(33, 'Arukheea', null, 'high');
  const dressing = scene.userData.districtDressing;
  // T74 — README W4: identidade de distrito = chalés/prisão/fábrica (canon-puro);
  // a fenda do vazio NÃO é mais item de distrito (o rasgo segue como patch).
  assert.equal(dressing.counts.rift ?? 0, 0, 'rift saiu dos distritos do W4 (canon-puro)');
  assert.ok(dressing.counts.burnthut >= 1, `chalé queimado presente (${dressing.counts.burnthut})`);
  assert.ok(dressing.counts.oilbarrel >= 1, `barris de óleo da marina presentes (${dressing.counts.oilbarrel})`);
  // brasas do chalé queimado respiram (animator de pulso) — roda headless sem NaN
  for (let i = 0; i < 120; i++) for (const fn of dressing.animators) fn(1 / 60, i / 60);
  scene.traverse((o) => {
    if (o.isMesh && o.material?.emissiveIntensity !== undefined) {
      assert.ok(Number.isFinite(o.material.emissiveIntensity), 'emissiveIntensity finito');
    }
  });
});

test('Fase 26/32: CENÁRIOS SEM fontes de distrito ficam com o pool ocioso e integram', () => {
  // Barburhen saiu da lista na F33: as colunas de fumaça viraram emissor REAL
  for (const id of ['CIGKV', 'Priadus']) {
    const { scene } = buildScene(21, id, null, 'high');
    const system = scene.userData.particles;
    assert.ok(system, `${id}: pool existe (marcos criam/reutilizam)`);
    for (let i = 0; i < 60; i++) {
      for (const fn of scene.userData.districtDressing?.animators ?? []) fn(1 / 60, i / 60);
      for (const fn of scene.userData.worldMarks?.animators ?? []) fn(1 / 60, i / 60);
    }
    // CIGKV/Priadus: sem emissor de distrito — pool ocioso ou só marcos
    assert.ok(Number.isFinite(system.activeCount), `${id}: estado finito`);
  }
});

test('F33: smokecolumn do Barburhen — voluta estática REMOVIDA, fumaça REAL no pool', () => {
  const scenario = resolveScenario('Barburhen');
  const layout = getWorldLayout(`DRESS-F33-SMOKE-Barburhen`, scenario.id);
  const placements = districtDressing(layout, scenario, { density: 1 });
  assert.ok((placements.counts.smokecolumn ?? 0) >= 1, 'Barburhen coloca smokecolumn (Industrial/Extração)');

  const { scene } = buildScene(21, 'Barburhen', null, 'high');
  const dressing = scene.userData.districtDressing;
  assert.ok((dressing.counts.smokecolumn ?? 0) >= 1, 'dressing construído com as colunas');
  // F33 — a voluta ESTÁTICA (cone 'plume' flutuante) saiu do builder
  let plumes = 0;
  dressing.group.traverse((o) => { if (o.name === 'plume') plumes++; });
  assert.equal(plumes, 0, 'cone estático de fumaça não existe mais');
  // F33 — emissor REAL: pool vivo com partículas de fumaça após o tick
  const system = scene.userData.particles;
  assert.ok(system, 'pool compartilhado existe');
  for (let i = 0; i < 120; i++) for (const fn of dressing.animators) fn(1 / 60, i / 60);
  assert.ok(system.activeCount > 0, `fumaça real viva (${system.activeCount} partículas)`);
});

// ================== Fase 40 — sombras do dressing em BANDAS DE DISTÂNCIA ====

test('F40 · dressing: hook de bandas assume as sombras (e o estático fica retrocompatível)', () => {
  const layout = getWorldLayout('f40-band', 'CIGKV');
  const q = { dressingFactor: 1 };
  // COM hook de banda: SÓ ele é chamado (o estático não roda junto — sem sombra duplicada)
  const bandCalls = [], staticCalls = [];
  const s1 = new THREE.Scene();
  buildDistrictDressing(s1, layout, resolveScenario('CIGKV'), q, {
    contactShadows: (e) => staticCalls.push(e),
    bandContactShadows: (e) => bandCalls.push(e),
  });
  assert.ok(bandCalls.length === 1 && bandCalls[0].length > 0,
    `hook de banda chamado 1× com ${bandCalls[0]?.length} entradas`);
  assert.equal(staticCalls.length, 0, 'F7 estático NÃO roda quando a banda existe');
  // entradas carregam x/z/rot/size do contrato F22 (y é acrescentado pelo world3d)
  for (const e of bandCalls[0]) {
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.z) && e.size > 0, `entrada válida (${e.x.toFixed(1)},${e.z.toFixed(1)})`);
  }
  // SEM hook de banda: cai no F7 estático (retrocompatível — contratual)
  const s2 = new THREE.Scene();
  buildDistrictDressing(s2, layout, resolveScenario('CIGKV'), q, {
    contactShadows: (e) => staticCalls.push(e),
  });
  assert.equal(staticCalls.length, 1, 'fallback estático preservado (assinarura F22 intoca)'.replace('assinarura', 'assinatura'));
});
