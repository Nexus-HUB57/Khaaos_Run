// Muro de Proteção = pilha de sacos de areia IGUAL à imagem da Packbag
// (item-muro.webp). Veredito Lucas 2026-12-29: "se o muro de areia puder
// ser igual o da imagem da Packbag... melhor rs... esse murinho Roblox
// não dá" — a 1ª versão (65 tijolinhos em 10 fiadas) foi reprovada.
// Cânone novo: 24 sacos GRANDES e gordos esculpidos (barriga, topo
// afundado, pontas pinçadas, costura, rugas, vertexColor) em 6 fiadas
// de 4, pana oliva escura, envelope x[-2,2] y[0,3] e barriga z±0.38.
// updateHp escurece, setDeploy revela de baixo p/ cima, loot = a imagem
// em miniatura (3 fiadas).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillText() {}, drawImage() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(Math.max(4, w * h * 4)).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const { createGlooMesh, createLootMesh } = await import('../src/game3d/entities3d.js');

function bagsOf(mesh) {
  const im = mesh.userData.sandbags;
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), scl = new THREE.Vector3();
  const out = [];
  for (let i = 0; i < im.count; i++) {
    im.getMatrixAt(i, m);
    m.decompose(pos, q, scl);
    out.push({ pos: pos.clone(), scl: scl.clone(), matrix: m.clone() });
  }
  return out;
}
function envelope(mesh) {
  const im = mesh.userData.sandbags;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const pos = im.geometry.attributes.position;
  // vértices reais (canto do bbox não existe no saco pinçado/esculpido)
  for (const bag of bagsOf(mesh)) {
    for (let i = 0; i < pos.count; i++) {
      box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(bag.matrix));
    }
  }
  return box;
}

test('muro: 1 InstancedMesh de 24 sacos gordos esculpidos, sem tijolinho', () => {
  const mesh = createGlooMesh();
  const meshes = [];
  mesh.traverse((o) => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 1, 'um único draw (sem casca/costura/borda neon)');
  const im = meshes[0];
  assert.ok(im.isInstancedMesh);
  assert.equal(im, mesh.userData.sandbags);
  assert.equal(im.count, 24);
  assert.equal(mesh.userData.bagCount, 24);
  assert.equal(mesh.userData.rows, 6);
  im.geometry.computeBoundingBox();
  const size = new THREE.Vector3();
  im.geometry.boundingBox.getSize(size);
  assert.ok(size.x > 1.1 && size.x < 1.32 && size.y > .52 && size.y < .7 && size.z > .53,
    `saco grande e gordo ~1.23×0.59×0.59 c/ barriga (veio ${size.x.toFixed(3)}×${size.y.toFixed(3)}×${size.z.toFixed(3)})`);
  // esculpido, não caixa: vertexColor de sombreado + barriga além do nominal
  const color = im.geometry.attributes.color;
  assert.ok(color && color.count === im.geometry.attributes.position.count, 'vertexColor do sombreado');
  let cMin = 9, cMax = -9;
  for (let i = 0; i < color.count; i++) { cMin = Math.min(cMin, color.getX(i)); cMax = Math.max(cMax, color.getX(i)); }
  assert.ok(cMax - cMin > .35, `sombreado topo claro × embaixo/costura escuros (${cMin.toFixed(2)}..${cMax.toFixed(2)})`);
  assert.equal(im.material.vertexColors, true);
  assert.equal(im.castShadow, true);
  assert.equal(im.receiveShadow, true);
  assert.equal(im.frustumCulled, false);
  // material da pana (mapa do sandbagMaterial), zero emissive
  assert.ok(im.material.map, 'clone do sandbagMaterial mantém o mapa da pana');
  assert.equal(im.material.emissive.getHex(), 0x000000, 'sem emissive');
  assert.equal(im.material.emissiveIntensity, 0);
});

test('muro: 6 fiadas de 4 sacos gordos, desencontro sutil (imagem Packbag)', () => {
  const mesh = createGlooMesh();
  const rows = new Map();
  for (const bag of bagsOf(mesh)) {
    const row = Math.round((bag.pos.y - .32) / .5);
    if (!rows.has(row)) rows.set(row, []);
    rows.get(row).push(bag);
  }
  assert.equal(rows.size, 6, '6 fiadas sobrepostas de passo 0.50');
  for (let r = 0; r < 6; r++) {
    const bags = rows.get(r);
    assert.ok(bags, `fiada ${r} existe`);
    assert.equal(bags.length, 4, `fiada ${r}: 4 sacos gordos como na imagem`);
    assert.ok(bags.every((b) => b.scl.x > .8), 'nenhum meio-saco/tijolinho');
  }
  // desencontro: centros da fiada ímpar deslocados vs par (pilha assentada)
  const centers = (r) => rows.get(r).map((b) => b.pos.x).sort((a, b) => a - b);
  const even = centers(0), odd = centers(1);
  assert.ok(Math.abs(odd[1] - even[1]) > .04, 'fiada ímpar desencontrada da par');
});

test('muro: bbox dentro do envelope do colisor e ocupando o vão inteiro', () => {
  const box = envelope(createGlooMesh());
  const eps = 1e-6;
  assert.ok(box.min.x >= -2 - eps && box.max.x <= 2 + eps, `x [${box.min.x.toFixed(3)}, ${box.max.x.toFixed(3)}] ⊆ [-2,2]`);
  assert.ok(box.min.y >= -eps && box.max.y <= 3 + eps, `y [${box.min.y.toFixed(3)}, ${box.max.y.toFixed(3)}] ⊆ [0,3]`);
  assert.ok(box.min.z >= -.39 && box.max.z <= .39, `barriga z [${box.min.z.toFixed(3)}, ${box.max.z.toFixed(3)}] ⊆ [-0.39,0.39]`);
  assert.ok(box.min.x < -1.93 && box.max.x > 1.93 && box.max.y > 2.84 && box.min.y < .08,
    'pilha preenche o vão (não é maquete encolhida)');
});

test('muro: instanceColor oliva/khaki variado e determinístico', () => {
  const a = createGlooMesh(), b = createGlooMesh();
  const im = a.userData.sandbags;
  assert.ok(im.instanceColor, 'instanceColor presente');
  const c = new THREE.Color();
  let olive = 0, khaki = 0;
  const seen = new Set();
  for (let i = 0; i < im.count; i++) {
    im.getColorAt(i, c);
    assert.ok(c.b < c.g && c.b < c.r, `saco ${i} oliva/khaki (azul é o menor canal)`);
    if (c.g >= c.r) olive++; else khaki++;
    seen.add(`${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)}`);
  }
  assert.ok(olive > 0 && khaki > 0, `mistura oliva (${olive}) + khaki (${khaki})`);
  assert.ok(seen.size > 10, 'variação de tom entre sacos');
  assert.deepEqual([...im.instanceMatrix.array], [...b.userData.sandbags.instanceMatrix.array],
    'mesma pilha em todo cliente (jitter determinístico)');
});

test('muro: updateHp escurece a pana sem acender emissive', () => {
  const mesh = createGlooMesh();
  const mat = mesh.userData.sandbags.material;
  const lum = () => mat.color.r + mat.color.g + mat.color.b;
  mesh.userData.updateHp(1);
  const full = lum();
  mesh.userData.updateHp(.5);
  const half = lum();
  mesh.userData.updateHp(0);
  const dead = lum();
  assert.ok(full > half && half > dead, `escurece com o dano (${full.toFixed(2)} > ${half.toFixed(2)} > ${dead.toFixed(2)})`);
  assert.equal(mat.emissive.getHex(), 0x000000);
  assert.equal(mat.emissiveIntensity, 0);
  mesh.userData.updateHp(1);
  assert.ok(Math.abs(lum() - full) < 1e-9, 'hp cheio restaura o tint claro');
});

test('muro: setDeploy revela fiadas de baixo p/ cima e fecha exato em k=1', () => {
  const mesh = createGlooMesh();
  const im = mesh.userData.sandbags;
  mesh.userData.setDeploy(0);
  assert.equal(im.count, 0, 'k=0 nada assentado');
  mesh.userData.setDeploy(.5);
  const mid = im.count;
  assert.ok(mid > 0 && mid < 24, `k=0.5 pilha parcial (${mid}/24)`);
  const topVisible = Math.max(...bagsOf(mesh).map((b) => b.pos.y));
  assert.ok(topVisible < 2.2, `só fiadas de baixo visíveis (topo y=${topVisible.toFixed(2)})`);
  mesh.userData.setDeploy(.85);
  assert.ok(im.count > mid, 'count monotônico com k');
  mesh.userData.setDeploy(1);
  assert.equal(im.count, 24);
  const box = envelope(mesh);
  assert.ok(box.max.y <= 3 + 1e-6 && box.min.y >= -1e-6, 'k=1 volta ao envelope exato');
});

test('loot do muro: mini pilha de sacos (sem placa de gelo ciano)', () => {
  const loot = createLootMesh({ kind: 'gloo', rarity: 'COMUM' });
  let pile = null;
  loot.traverse((o) => { if (o.name === 'lootSandbags') pile = o; });
  assert.ok(pile?.isInstancedMesh, 'mini pilha instanciada');
  assert.equal(pile.count, 9, 'imagem em miniatura: 4+3+2');
  assert.equal(loot.userData.sandbagCount, 9);
  assert.ok(pile.material.map, 'mesma pana do muro');
  assert.equal(pile.material.emissiveIntensity, 0);
  loot.traverse((o) => {
    if (o.isMesh && o.material?.emissive) {
      assert.notEqual(o.material.emissive.getHex(), 0x42d9de, 'nada do ciano de gelo no loot do muro');
    }
  });
});

test('main3d: deploy usa setDeploy e feed diz Muro de Proteção', () => {
  const src = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.match(src, /mesh\.userData\.setDeploy\(eased\)/, 'syncThrowables assenta fiadas via setDeploy');
  assert.match(src, /Muro de Proteção destruído\./);
  assert.doesNotMatch(src, /Gloo Wall destruída/, 'feed sem o nome de gelo');
});
