// Barburhen cidade fantasma (2026-12-13) — veredito do Lucas sobre a #515:
// "melhorou bastante, mas ainda faltam muitos detalhes como as referências,
// e a fauna e a flora — não vi nada. O chão não tem vida, é como um pedaço
// de chão pintado, sem textura, sem modelagem" + "preciso de todos os
// animais e aves perfeitos".
//
// Esta suíte prova LEGIBILIDADE, não só contagem (a lição da frente):
//   1. chão modelado + flora + madeira podre no corredor do primeiro quadro;
//   2. envelhecimento preso às estruturas, sem cobrir porta/placa/telhado SN;
//   3. marcos do cânone (shopping/farmácia, guindaste, cruz do Parque);
//   4. todas as espécies canônicas presentes, com vitrine a distância de
//      reconhecimento a partir do spawn real e movimento animado;
//   5. chuva ácida em gotas locais com respingo (shape 1/2);
//   6. orçamento Low/Medium/High medido (tris + meshes).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { ghostTownPlacements, GHOST_TOWN_COUNTS } from '../src/game3d/barburhenGhostTown3d.js';
import { faunaPlacements } from '../src/game3d/fauna3d.js';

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
const layout = getWorldLayout(SEED, 'Barburhen');
const spawn = layout.playerSpawn;
const corridorDist = (p) => {
  const len = Math.hypot(spawn.x, spawn.z);
  const ux = -spawn.x / len, uz = -spawn.z / len;
  return {
    along: (p.x - spawn.x) * ux + (p.z - spawn.z) * uz,
    lateral: Math.abs((p.x - spawn.x) * -uz + (p.z - spawn.z) * ux),
    dist: Math.hypot(p.x - spawn.x, p.z - spawn.z),
  };
};
const sceneStats = (scene) => {
  let tris = 0, meshes = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    meshes++;
    tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  return { tris: Math.round(tris), meshes };
};

test('cidade fantasma: placements determinísticos e famílias completas', () => {
  const a = ghostTownPlacements(layout, { density: .7 });
  const b = ghostTownPlacements(layout, { density: .7 });
  assert.deepEqual(a, b, 'mesma seed → mesmas âncoras');
  for (const kind of Object.keys(GHOST_TOWN_COUNTS)) {
    assert.ok((a.counts[kind] ?? 0) > 0, `${kind} presente no Low`);
  }
  assert.ok(a.items.length >= 380, `camada densa no Low (${a.items.length})`);
});

test('primeiro quadro: chão modelado, flora e madeira podre no corredor', () => {
  const { items } = ghostTownPlacements(layout, { density: .7 });
  const near = items.filter((p) => {
    const c = corridorDist(p);
    return c.along >= 0 && c.along <= 70 && c.lateral <= 34;
  });
  assert.ok(near.length >= 55, `modelagem no corredor ≤70 m (${near.length})`);
  const kindsNear = new Set(near.map((p) => p.kind));
  for (const kind of ['mossCushion', 'mudMound', 'crackLip', 'acidPuddle', 'fernTuft', 'rottenFence', 'plankPile']) {
    assert.ok(kindsNear.has(kind), `${kind} legível no primeiro quadro`);
  }
  const showcase = items.filter((p) => p.showcase && p.corridor != null && p.corridor <= 60);
  assert.ok(showcase.length >= 16, `vitrine determinística do pouso (${showcase.length})`);
});

test('envelhecimento nas estruturas sem cobrir porta/placa/telhado de sniper', () => {
  const { items } = ghostTownPlacements(layout, { density: 1 });
  const overlays = items.filter((p) => p.structureIndex != null);
  assert.ok(overlays.length >= 120, `overlays de envelhecimento (${overlays.length})`);
  for (const p of overlays) {
    if (p.face === 'front') assert.ok(Math.abs(p.u) >= 2.3, 'frontal só deslocado da porta/placa');
    const s = layout.structures[p.structureIndex];
    if (p.kind === 'roofDamage') {
      assert.notEqual(s.canonicalType, 'sniper', 'telhado pisável SN livre');
      assert.notEqual(s.kind, 'tower', 'torre livre de dano visual no topo');
    }
  }
});

test('marcos do cânone: shopping/farmácia, guindaste, cruz do Parque, monolito tomado', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const names = [];
  scene.traverse((o) => { if (o.name) names.push(o.name); });
  for (const name of [
    'barburhen-sign-SHOPPING SAQUEADO', 'barburhen-sign-FARMÁCIA',
    'barburhen-industrial-crane', 'barburhen-park-cross-paths',
    'barburhen-monolith-takeover', 'barburhen-fallen-awnings',
  ]) assert.ok(names.includes(name), `${name} na cena`);
  assert.ok(scene.userData.ghostTown, 'registro ghostTown');
  assert.equal(scene.userData.ghostTown.meshes.mossCushion.isInstancedMesh, true, 'famílias instanciadas');
});

test('fauna perfeita: todas as espécies canônicas com vitrine reconhecível', () => {
  const plan = faunaPlacements(layout, 'Barburhen', { density: .7 });
  for (const kind of ['rat', 'seagull', 'mosquito', 'locust', 'fly', 'vulture', 'jackal', 'dog']) {
    assert.ok(plan.species.includes(kind), `${kind} no plano de Barburhen`);
    const showcase = plan.items.find((p) => p.kind === kind && p.showcase);
    assert.ok(showcase, `${kind} com âncora de vitrine`);
    const c = corridorDist(showcase);
    assert.ok(c.along > 0 && c.along <= 100, `${kind} à frente do spawn (${c.along.toFixed(0)} m)`);
    assert.ok(c.lateral <= 36, `${kind} dentro do campo do primeiro quadro (${c.lateral.toFixed(0)} m lateral)`);
  }
  const rat = plan.items.find((p) => p.kind === 'rat' && p.showcase);
  assert.ok(corridorDist(rat).dist <= 22, 'rato a distância de reconhecimento');
  const vulture = plan.items.find((p) => p.kind === 'vulture' && p.showcase);
  // Realismo 3D (2026-12-14): termal mais baixo e perto (19 m) — abutre
  // em tamanho natural se reconhece por proximidade, não por escala.
  assert.ok(vulture.height >= 17 && vulture.height <= 26 && vulture.orbit >= 12,
    'termal de abutres visível sobre o corredor');
});

test('fauna animada: meshes fundidas/instanciadas e movimento por espécie', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const fauna = scene.userData.fauna;
  assert.ok(fauna, 'fauna registrada');
  let meshes = 0, tris = 0;
  fauna.group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  // Pin 2026-12-19: piso de densidade .75 + escultura por espécie
  // (veredito qualidade/presença); invariante é o orçamento Fase 11.
  assert.ok(meshes <= 195, `fauna fundida/instanciada (${meshes} meshes; antes 335)`);
  assert.ok(tris <= 30000, `fauna dentro do orçamento (${Math.round(tris)} tris)`); // pin 2026-12-19 qualidade/presença; teto do mundo abaixo é o invariante
  const before = fauna.group.children.map((c) => [c.position.x, c.position.y, c.position.z]);
  for (let i = 0; i < 90; i++) for (const fn of fauna.animators) fn(1 / 60, i / 60);
  const moved = fauna.group.children.some((c, i) =>
    Math.abs(c.position.x - before[i][0]) + Math.abs(c.position.z - before[i][2]) > .05
    || c.children.some((bird) => Math.abs(bird.position.y) > .01));
  assert.ok(moved, 'animadores movem a fauna (marcha/voo/enxame)');
  for (const child of fauna.group.children) {
    if (child.userData.species && ['mosquito', 'fly', 'locust'].includes(child.userData.species)) {
      assert.ok(child.userData.swarmMesh?.isInstancedMesh, `${child.userData.species} instanciado`);
    }
  }
});

test('chuva ácida: gotas locais com respingo ao redor do spawn', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  const hz = scene.userData.ambientHazards;
  assert.deepEqual(hz.plan.emitters.map((e) => e.kind), ['rain', 'rainSplash', 'acidMist']); // nevoa corrosiva 2026-12-21
  // chuva só na área de risco: jogador fora da Safe Zone p/ este teste
  scene.userData.ringState = { x: 0, z: 0, radius: 380 };
  scene.userData.playerFocus = { x: spawn.x * 1.35, z: spawn.z * 1.35 };
  for (let i = 0; i < 180; i++) for (const fn of hz.animators) fn(1 / 60, i / 60);
  const snap = scene.userData.particles.snapshot();
  const drops = snap.filter((p) => p.shape === 1);
  const splashes = snap.filter((p) => p.shape === 2);
  assert.ok(drops.length > 25, `gotas no Low (${drops.length})`);
  assert.ok(splashes.length > 4, `respingos no Low (${splashes.length})`);
  const focus = scene.userData.playerFocus;
  assert.ok(drops.every((p) => Math.hypot(p.x - focus.x, p.z - focus.z) <= 75),
    'chuva no volume do jogador, não no centro da arena');
  assert.ok(drops.every((p) => Math.hypot(p.x, p.z) > 380),
    'nenhuma gota dentro da Safe Zone');
});

test('cull por célula: identidade instanciada visível no spawn, longe escondida', () => {
  const { scene } = buildScene(SEED, 'Barburhen', null, 'low');
  assert.ok(scene.userData.instancedChunks > 100, `campos em células (${scene.userData.instancedChunks})`);
  const chunks = [];
  scene.traverse((o) => { if (o.userData?.instancedChunk) chunks.push(o); });
  const near = chunks.filter((c) => Math.hypot(c.position.x - spawn.x, c.position.z - spawn.z) < 110);
  assert.ok(near.length >= 25, `células visíveis no spawn (${near.length})`);
  assert.ok(near.some((c) => c.name.startsWith('barburhen-ghost-')), 'cidade fantasma visível no pouso');
  assert.ok(near.some((c) => c.name === 'barburhen-sector-cover'), 'cobertura de setor visível no pouso');
  const far = chunks.filter((c) => Math.hypot(c.position.x - spawn.x, c.position.z - spawn.z) > 320);
  assert.ok(far.length > 50, 'células distantes existem p/ o cull esconder');
});

test('orçamento por preset: Low abaixo do teto, sem apagar identidade', () => {
  const low = sceneStats(buildScene(SEED, 'Barburhen', null, 'low').scene);
  const medium = sceneStats(buildScene(SEED, 'Barburhen', null, 'medium').scene);
  const high = sceneStats(buildScene(SEED, 'Barburhen', null, 'high').scene);
  assert.ok(low.tris <= 258000, `Low ${low.tris} tris ≤ 258.000 pós-colisão (sólido invariante; baseline #515: 206.016)`);
  assert.ok(low.meshes <= 5900, `Low ${low.meshes} meshes de inventário (células de cull; visível é o que importa)`);
  assert.ok(medium.tris > low.tris && high.tris > medium.tris, 'presets escalam');
  assert.ok(high.tris <= 360000, `High ${high.tris} tris controlado`);
});
