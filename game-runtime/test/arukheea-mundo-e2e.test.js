// Khaaos Run — ARUKHEEA E2E (Lucas 2026-12-25, reprovado no G100):
// "ossadas reais, muitas, vários tamanhos", palmeiras "mais e realistas"
// (nunca cones quadrados/Roblox), "navios naufragados na areia perto da
// fábrica" e tsunami VISÍVEL fechando a Safe Zone. Este guarda trava:
//   1. os 5 GLB forjados (Forge #69) pousados em public/assets/models
//      com nome curto ossada-* e registrados no loader (GLB_MODELS);
//   2. travessia: slots whaleribs/bones aguardam o GLB com o procedural
//      visível como fallback (noMerge — fusão estática não absorve);
//   3. densidade/tamanhos do cemitério, palmeiras de folíolos, navios
//      encalhados com berma de areia também no distrito da fábrica;
//   4. tsunami inegável: tema denso, casca quase opaca, surge alto e
//      shader com coluna sólida + crista deslocada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { buildScene, createRingWall, ringWallTheme, ringWallStyle, tsunamiSurge } from '../src/game3d/world3d.js';
import { districtDressing, ossadaModelFor, ossadaTargetLength, applyOssadaGlbs } from '../src/game3d/districts3d.js';
import { OSSADA_MODELS } from '../src/game3d/assets3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';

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

test('E2E · 5 GLB ossada-* pousados no jogo (binário glTF real, nome curto)', () => {
  assert.deepEqual([...OSSADA_MODELS], [
    'ossada-toracica', 'ossada-cranio', 'ossada-coluna', 'ossada-escapula', 'ossada-soltos',
  ]);
  for (const name of OSSADA_MODELS) {
    const path = new URL(`../public/assets/models/${name}.glb`, import.meta.url);
    const buf = readFileSync(path);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `${name}.glb é GLB binário`);
    assert.ok(statSync(path).size > 100_000, `${name}.glb tem corpo forjado (${statSync(path).size} B)`);
  }
});

test('E2E · ciclo de variantes usa as 5 ossadas; tamanhos variam de verdade', () => {
  const used = new Set();
  for (let i = 0; i < 12; i++) used.add(ossadaModelFor('whaleribs', i));
  for (let i = 0; i < 22; i++) used.add(ossadaModelFor('bones', i));
  assert.deepEqual([...used].sort(), [...OSSADA_MODELS].sort(), 'todas as 5 variantes entram no cemitério');
  assert.equal(ossadaModelFor('palmtree', 0), null, 'tipo fora do cemitério não ganha ossada');
  const lens = new Set(Array.from({ length: 22 }, (_, i) => ossadaTargetLength('bones', i)));
  assert.ok(lens.size >= 8, `ossos soltos em ${lens.size} comprimentos-alvo`);
  // whaleribs: escala do placement .65–1,85 sobre 6,8 m = filhote→adulto
  const d = districtDressing(getWorldLayout(555, 'Arukheea'), resolveScenario('Arukheea'), { density: 1 });
  const scales = d.items.filter((i) => i.type === 'whaleribs').map((i) => i.s);
  assert.equal(scales.length, 10, '10 carcaças no cemitério');
  assert.ok(Math.max(...scales) / Math.min(...scales) > 2, `tamanhos ${Math.min(...scales)}–${Math.max(...scales)} (razão >2×)`);
  assert.equal(d.counts.bones, 22, '22 ossadas soltas');
  assert.equal(d.counts.palmtree, 40, '40 palmeiras');
  assert.equal(d.counts.shipwreck, 13, '13 naufrágios');
});

test('E2E · travessia: slots com fallback visível e noMerge; sem GLB nada some', async () => {
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  const slots = scene.userData.ossadaSlots;
  assert.equal(slots.length, 32, '32 slots (10 whaleribs + 22 bones)');
  for (const slot of slots) {
    assert.equal(slot.name, 'arukheea-ossada-slot');
    assert.equal(slot.userData.noMerge, true, 'fallback fora da fusão estática até o GLB pousar');
    assert.ok(slot.children.length >= 1, 'procedural presente como fallback');
    assert.ok(slot.children.every((c) => c.visible), 'fallback visível antes do GLB');
    assert.ok(OSSADA_MODELS.includes(ossadaModelFor(slot.userData.ossada.type, slot.userData.ossada.index)));
  }
  // em node o fetch do GLB falha: applyOssadaGlbs resolve 0 e o fallback fica
  const applied = await applyOssadaGlbs(slots.slice(0, 3));
  assert.equal(applied, 0, 'sem rede/asset, nenhum slot é apagado');
  assert.ok(slots.slice(0, 3).every((s) => s.children.every((c) => c.visible)), 'fallback permanece');
  // outros mundos não ganham slot de ossada
  const other = buildScene(555, 'Ckesalth', null, 'low').scene;
  assert.equal((other.userData.ossadaSlots ?? []).length, 0, 'Ckesalth sem ossada de Arukheea');
});

test('E2E · palmeira de folíolos (zero cone) e navio encalhado com berma na fábrica', () => {
  const layout = getWorldLayout(555, 'Arukheea');
  const { scene } = buildScene(555, 'Arukheea', null, 'high');
  let crowns = 0, conesInPalm = 0, berms = 0;
  scene.traverse((o) => {
    if (o.name === 'palmtree-frond-leaflets') {
      crowns++;
      assert.ok(o.geometry.attributes.position.count > 750, `coroa densa de verdade (${o.geometry.attributes.position.count} vértices; Lucas 2026-12-26: coroa rala)`);
    }
    if (o.name === 'shipwreck-sand-berm') berms++;
    let p = o;
    while (p) {
      if (p.name === 'palmtree' && o.isMesh && o.geometry?.type === 'ConeGeometry') conesInPalm++;
      p = p.parent;
    }
  });
  assert.equal(crowns, 40, '40 coroas de folíolos');
  assert.equal(conesInPalm, 0, 'nenhum cone quadrado na palmeira');
  assert.equal(berms, 13, '13 bermas de areia (navio encalhado, não flutuando)');
  // navios também no distrito 2 (fábrica/cemitério), não só na marina
  const d = districtDressing(layout, resolveScenario('Arukheea'), { density: 1 });
  const factory = layout.districts[2];
  const nearFactory = d.items.filter((i) => i.type === 'shipwreck'
    && Math.hypot(i.x - factory.cx, i.z - factory.cz) <= factory.r + 6);
  assert.ok(nearFactory.length >= 4, `${nearFactory.length} navios na areia perto da fábrica`);
});

test('E2E · veredito Lucas 2026-12-26: navio e contêiner na vitrine, ossada sem leitura Roblox', () => {
  const layout = getWorldLayout(555, 'Arukheea');
  const spawn = layout.playerSpawn;
  const d = districtDressing(layout, resolveScenario('Arukheea'), { density: 1 });
  const near = (type) => d.items.filter((i) => i.type === type
    && Math.hypot(i.x - spawn.x, i.z - spawn.z) <= 110);
  assert.ok(near('shipwreck').length >= 1, 'navio encalhado dentro do cull de 110 m do spawn');
  assert.ok(near('container').length >= 1, 'contêiner dentro do cull de 110 m do spawn');
  assert.equal(d.counts.container, 12, '12 contêineres espalhados pelos 4 distritos');
  assert.ok(d.items.filter((i) => i.type === 'shipwreck').every((i) => i.s >= 1.9),
    'todo navio em escala de navio (≥1,9×), não barquinho');
  assert.ok(d.items.filter((i) => i.type === 'container').every((i) => i.a >= 0 && i.a <= 5),
    'variante do contêiner pinada no placement (collider do empilhado)');
  assert.equal(d.items.filter((i) => i.type === 'container' && i.a % 2 === 1).length, 7,
    '7 contêineres empilhados (fábrica 3 + marina 4), cores RAL variadas');
  const { scene } = buildScene(555, 'Arukheea', null, 'low');
  for (const slot of scene.userData.ossadaSlots) {
    const fallback = slot.children[0];
    assert.ok(fallback.scale.x >= 1.7, 'fallback procedural na escala-alvo do GLB, não miniatura');
  }
});

test('E2E · tsunami inegável: tema denso, casca opaca, surge alto, shader de parede', () => {
  assert.ok(ringWallTheme('Arukheea').density >= .9, 'densidade da onda ≥ .9');
  assert.ok(ringWallStyle('Arukheea').opacity >= .9, 'opacidade do estilo ≥ .9');
  const floor = tsunamiSurge('Arukheea', 94);
  assert.ok(floor.heightScale >= 2.7, `onda final ${floor.heightScale.toFixed(2)}× a inicial`);
  assert.ok(floor.foamScale >= 3, 'espuma final ≥3×');
  const wall = createRingWall('Arukheea');
  const [inner] = wall.children;
  assert.ok(inner.material.uniforms.opacity.value >= .9, 'casca interna quase opaca');
  assert.match(inner.material.fragmentShader, /column/, 'coluna sólida de água no shader');
  assert.match(inner.material.fragmentShader, /crestY/, 'crista de espuma no shader');
  assert.match(inner.material.vertexShader, /mode == 4/, 'crista desloca a silhueta (onda quebrando)');
  // outros mundos intactos
  const cigkv = createRingWall('CIGKV');
  assert.equal(cigkv.children[0].material.uniforms.opacity.value, .97, 'CIGKV concertina de aço quase opaca no fio (Lucas 2026-12-30)');
  assert.equal(cigkv.children.length, 1, 'CIGKV cerca única, sem halo');
  assert.equal(cigkv.userData.groundFence, true, 'CIGKV cerca pousada no chão');
  assert.equal(tsunamiSurge('CIGKV', 94).heightScale, 1);
});

test('E2E · shader da parede/tsunami compila (sem modelMatrix no fragment)', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/game3d/world3d.js', import.meta.url), 'utf8');
  const frag = src.slice(src.indexOf('fragmentShader'));
  assert.ok(!frag.includes('modelMatrix['), 'modelMatrix no fragment quebrava o shader = tsunami invisível');
});
