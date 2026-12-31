// Khaaos Run — ARAME FARPADO CIGKV (veredito Lucas 2026-12-30, foto G100):
// "muito Roblox... risquinhos azuis dançando no ar". A parede do anel do
// CIGKV deixa de ser campo de energia ciano e vira cerco de concertina
// metálica no chão: postes, espirais com farpas, sombra de contato,
// vazado (mira/vista atravessam), estático (nada dança), 1 draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1, font: '', textAlign: '', textBaseline: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(w * h * 4).fill(128) }; },
  putImageData() {},
  createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}

const { createRingWall, ringWallTheme, ringWallStyle } = await import('../src/game3d/world3d.js');
const worldSrc = readFileSync(new URL('../src/game3d/world3d.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');

test('CIGKV: tema é concertina de aço, sem ciano de energia', () => {
  const theme = ringWallTheme('CIGKV');
  assert.equal(theme.mode, 'barbed');
  assert.equal(theme.fall, 0, 'estático: nada dança');
  for (const hex of [theme.a, theme.b, theme.glow]) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 24, `aço neutro, não azul: ${hex}`);
  }
  assert.equal(ringWallStyle('CIGKV').grid, 0, 'sem grade');
  assert.equal(ringWallStyle('CIGKV').flow, 0, 'sem fluxo animado');
});

test('cerca no chão: 2,6 m, um draw só, groundFence p/ o main pousar', () => {
  const wall = createRingWall('CIGKV');
  assert.equal(wall.children.length, 1, 'sem halo duplicando o fio');
  assert.equal(wall.userData.groundFence, true);
  assert.equal(wall.userData.fenceHeight, 2.6);
  const geo = wall.children[0].geometry;
  assert.equal(geo.parameters.height, 2.6, 'cerca de 2,6 m, não cortina de 34 m no céu');
  assert.ok(geo.parameters.radialSegments <= 192, 'orçamento G100');
  const u = wall.userData.uniforms[0];
  assert.equal(u.mode.value, 5);
  assert.ok(u.ringRadius && u.wallHeight, 'uniforms em metros reais');
  assert.match(mainSrc, /groundFence \? this\.ringWall\.userData\.fenceHeight \/ 2/,
    'main pousa a cerca no chão');
  assert.match(mainSrc, /u\.ringRadius\.value = r\.radius/, 'arco em metros acompanha o anel');
});

test('shader: postes, espirais, farpas, sombra e vazado com discard', () => {
  const frag = createRingWall('CIGKV').children[0].material.fragmentShader;
  for (const pin of ['mode == 5', 'arc / 3.0', 'coil', 'barb', 'shadowM', 'discard', 'ringRadius']) {
    assert.ok(frag.includes(pin), `pin do shader: ${pin}`);
  }
  const barbedBranch = frag.slice(frag.indexOf('mode == 5) {'), frag.indexOf('PULSO KHAAOS'));
  assert.ok(!barbedBranch.includes('time'), 'concertina não usa tempo: parada');
});

test('outros mundos intactos: hazards canônicos seguem', () => {
  assert.equal(ringWallTheme('Barburhen').mode, 'rain');
  assert.equal(ringWallTheme('Priadus').mode, 'fog');
  assert.equal(ringWallTheme('Ckesalth').mode, 'smoke');
  assert.equal(ringWallTheme('Arukheea').mode, 'wave');
  assert.equal(createRingWall('Arukheea').children.length, 2, 'tsunami segue com halo');
  assert.ok(!worldSrc.includes("mode: 'energy', a: '#7fd8e8'"), 'ciano de energia fora do CIGKV');
});
