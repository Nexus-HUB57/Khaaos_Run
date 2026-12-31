// Flora 12 h, ciclo 2 — textura/material por mundo.
// Pina: identidade folha/casca distinta nos cinco mundos, bump linear
// próprio (nunca o objeto sRGB do map), preset sem custar o Low (conjunto
// Low ≤ par genérico antigo, copa 128²/aniso 2 intactos), tile sem costura
// (salto de borda da ordem do gradiente interno) e wiring de produção
// (árvore/arbusto/dressing consomem a identidade do mundo).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  FLORA_WORLD_IDS, FLORA_TEXTURE_TIERS, floraTexture, floraBumpTexture,
  floraMaterialSpec, floraTextureBytes, floraWorldFor, setFloraTextureTier,
} from '../src/game3d/floraTextures3d.js';
import { buildTreeField, buildBushField, buildNaturalDressingField } from '../src/game3d/vegetation3d.js';
import { QUALITY_TIERS } from '../src/game3d/quality3d.js';

// shim de canvas (padrão da suíte): vegetation3d importa textures3d
if (typeof globalThis.document === 'undefined') {
  const ctx2d = {
    fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1,
    fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, fill() {}, stroke() {}, save() {}, restore() {},
    translate() {}, rotate() {}, scale() {}, drawImage() {}, setTransform() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, rect() {}, clip() {},
    fillText() {}, strokeText() {}, arcTo() {}, roundRect() {},
    measureText() { return { width: 10 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    getImageData() { return { data: new Uint8ClampedArray(4).fill(128) }; },
    putImageData() {}, createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  };
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

function stats(tex) {
  const d = tex.image.data, s = tex.image.width;
  const mean = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { mean[0] += d[i]; mean[1] += d[i + 1]; mean[2] += d[i + 2]; }
  for (let c = 0; c < 3; c++) mean[c] /= d.length / 4;
  let sd = 0;
  for (let i = 0; i < d.length; i += 4) sd += (d[i + 1] - mean[1]) ** 2;
  sd = Math.sqrt(sd / (d.length / 4));
  let seam = 0, grad = 0;
  for (let y = 0; y < s; y++) {
    seam += Math.abs(d[(y * s) * 4 + 1] - d[(y * s + s - 1) * 4 + 1]);
    seam += Math.abs(d[y * 4 + 1] - d[((s - 1) * s + y) * 4 + 1]);
    for (let x = 1; x < s; x++) grad += Math.abs(d[(y * s + x) * 4 + 1] - d[(y * s + x - 1) * 4 + 1]);
  }
  return { mean, sd, seamRatio: (seam / (2 * s)) / (grad / (s * (s - 1))) };
}
const hash = (tex) => {
  let h = 0x811c9dc5;
  for (const b of tex.image.data) { h ^= b; h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
};

test('ciclo2 · identidade folha/casca distinta nos cinco mundos (hash + viés medido)', () => {
  const hashes = new Set();
  const means = {};
  for (const world of FLORA_WORLD_IDS) {
    for (const kind of ['foliage', 'bark']) {
      const tex = floraTexture(kind, world, 'low');
      hashes.add(`${kind}:${hash(tex)}`);
      const st = stats(tex);
      assert.ok(st.sd > 18, `${world}/${kind}: textura mensurável (SD ${st.sd.toFixed(1)})`);
      assert.ok(st.seamRatio <= 1.15,
        `${world}/${kind}: tile sem costura (salto/gradiente ${st.seamRatio.toFixed(2)} ≤ 1,15; casca antiga 1,34)`);
      if (kind === 'foliage') means[world] = st.mean;
    }
  }
  assert.equal(hashes.size, 10, '5 mundos × folha/casca = 10 texturas distintas (antes: 2 genéricas)');
  // viés de identidade legível na média: seco quente × musgo/úmido verde
  assert.ok(means.Ckesalth[0] > means.Ckesalth[1], 'Ckesalth folha seca: R>G');
  assert.ok(means.Barburhen[1] > means.Barburhen[0], 'Barburhen musgo: G>R');
  assert.ok(means.Priadus[1] > means.Priadus[0] && means.Priadus[1] < means.CIGKV[1],
    'Priadus folha larga úmida: verde e mais escura que a temperada');
  assert.equal(floraWorldFor('palm'), 'Arukheea');
  assert.equal(floraWorldFor('jungle'), 'Priadus');
  assert.equal(floraWorldFor('desconhecido'), 'CIGKV', 'fallback seguro');
});

test('ciclo2 · bump linear próprio R8, nunca o map sRGB; tronco ganha bump', () => {
  for (const world of FLORA_WORLD_IDS) {
    for (const kind of ['foliage', 'bark']) {
      const map = floraTexture(kind, world, 'low');
      const bump = floraBumpTexture(kind, world, 'low');
      assert.notEqual(bump, map, `${world}/${kind}: bump é textura própria`);
      assert.equal(map.colorSpace, THREE.SRGBColorSpace);
      assert.equal(bump.colorSpace, THREE.NoColorSpace, 'altura é dado linear');
      assert.equal(bump.format, THREE.RedFormat, 'R8: 1 byte/texel');
      assert.equal(bump.image.width, FLORA_TEXTURE_TIERS.low.bump);
    }
  }
  const field = buildTreeField({ archetype: 'palm', spots: [{ x: 0, z: 0, s: 1 }] });
  assert.ok(field.trunks.material.bumpMap, 'tronco (palmeira anelada) com bump');
  assert.notEqual(field.canopies.material.bumpMap, field.canopies.material.map);
  assert.equal(field.canopies.material.map.name, 'flora-Arukheea-foliage-low',
    'arquétipo palm consome identidade Arukheea sem o chamador repetir o mundo');
});

test('ciclo2 · preset sem custar o Low: conjunto Low ≤ antigo, copa/aniso intactos', () => {
  // antigo: 2× 128² RGBA com mips = 174.760 B (bump compartilhava o map)
  assert.ok(floraTextureBytes('low') <= 174760,
    `Low ${floraTextureBytes('low')} B ≤ 174760 B do par genérico`);
  assert.equal(FLORA_TEXTURE_TIERS.low.foliage, 128, 'copa Low no teto histórico');
  assert.equal(floraTexture('foliage', 'CIGKV', 'low').anisotropy, 2);
  for (const tier of ['low', 'medium', 'high']) {
    assert.equal(FLORA_TEXTURE_TIERS[tier].anisotropy, QUALITY_TIERS[tier].anisotropy,
      `anisotropia ${tier} espelha quality3d`);
  }
  assert.ok(FLORA_TEXTURE_TIERS.medium.foliage > FLORA_TEXTURE_TIERS.low.foliage);
  assert.ok(FLORA_TEXTURE_TIERS.high.foliage > FLORA_TEXTURE_TIERS.medium.foliage);
  assert.equal(floraTexture('foliage', 'Priadus', 'high').image.width, 256);
  assert.equal(floraTexture('foliage', 'Priadus', 'high').anisotropy, 8);
  setFloraTextureTier('medium');
  assert.equal(floraTexture('bark', 'Ckesalth').image.width, FLORA_TEXTURE_TIERS.medium.bark,
    'preset corrente vale p/ chamador sem tier explícito');
  setFloraTextureTier('low');
  setFloraTextureTier('inexistente');
  assert.equal(floraTexture('foliage', 'CIGKV').image.width, 128, 'tier inválido não quebra o Low');
});

test('ciclo2 · cache de um conjunto: mesmo mundo compartilha, outro mundo despeja', () => {
  const a = floraTexture('foliage', 'Barburhen', 'low');
  assert.equal(floraTexture('foliage', 'Barburhen', 'low'), a, 'mesmo conjunto = mesmo objeto');
  let disposed = false;
  a.addEventListener('dispose', () => { disposed = true; });
  floraTexture('foliage', 'Priadus', 'low');
  assert.ok(disposed, 'trocar de mundo descarta o conjunto anterior (memória retida = 1 conjunto)');
});

test('ciclo2 · wiring: arbusto/dressing do mundo + material por identidade', () => {
  const bush = buildBushField({ seed: 3, spots: [{ x: 0, z: 0, s: 1 }], world: 'Ckesalth' });
  assert.equal(bush.material.map.name, 'flora-Ckesalth-foliage-low');
  assert.equal(bush.material.roughness, floraMaterialSpec('Ckesalth').foliageRoughness);
  assert.ok(floraMaterialSpec('Priadus').foliageRoughness < floraMaterialSpec('Ckesalth').foliageRoughness,
    'folha úmida Priadus mais lisa que folíolo seco Ckesalth');
  const dressing = buildNaturalDressingField({
    placements: [{ type: 'fern', x: 0, z: 0, scale: 1 }, { type: 'stump', x: 2, z: 0, scale: 1 }],
    seed: 5, world: 'Barburhen',
  });
  for (const mesh of dressing.meshes) {
    assert.ok(mesh.material.map.name.startsWith('flora-Barburhen-'), `${mesh.name} consome Barburhen`);
    assert.ok(mesh.material.bumpMap && mesh.material.bumpMap !== mesh.material.map);
  }
});
