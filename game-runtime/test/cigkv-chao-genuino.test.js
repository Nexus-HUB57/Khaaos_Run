import test from 'node:test';
import assert from 'node:assert/strict';

// CIGKV CHÃO GENUÍNO — veredito Lucas 2026-12-30 18:35 BRT:
// "pedras realistas, mas em alguns pontos chão Roblox ainda".
// Trava a gramática nova sem enfraquecer identidade/orçamento:
// canvas 512², wrap do tile, shader com micro/meso + lama, zero draw novo.

const trace = { lanes: [], grooves: [], ellipses: 0, clips: 0 };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, _path: [], _stack: [],
  fillRect() {}, strokeRect() {}, clearRect() {}, arc() {}, bezierCurveTo() {},
  ellipse() { trace.ellipses++; },
  beginPath() { this._path = []; },
  moveTo(x, y) { this._path.push({ type: 'M', x, y }); },
  lineTo(x, y) { this._path.push({ type: 'L', x, y }); },
  quadraticCurveTo(cx, cy, x, y) { this._path.push({ type: 'Q', cx, cy, x, y }); },
  closePath() { this._path.push({ type: 'Z' }); },
  fill() { if (this.fillStyle?.kind === 'linear') trace.lanes.push(1); },
  stroke() { if (this.strokeStyle === 'rgba(52,42,29,.16)') trace.grooves.push(1); },
  save() { this._stack.push({}); }, restore() { this._stack.pop(); },
  rect() {}, clip() { trace.clips++; },
  translate() {}, rotate() {}, scale() {}, fillText() {}, strokeText() {},
  measureText: () => ({ width: 10 }), createPattern: () => ({}), drawImage() {}, setLineDash() {},
  createLinearGradient: () => ({ kind: 'linear', addColorStop() {} }),
  createRadialGradient: () => ({ kind: 'radial', addColorStop() {} }),
  getImageData: (x, y, width, height) => ({
    data: new Uint8ClampedArray(width * height * 4).fill(128), width, height,
  }),
  putImageData() {},
  createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
};
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }),
};

const { groundMaterial, groundTexture } = await import('../src/game3d/textures3d.js');

test('CIGKV chão genuíno: lama/poça no canvas, tile fecha, orçamento intacto', () => {
  const texture = groundTexture(56, 'CIGKV');
  assert.equal(texture.repeat.x, 56, 'tile ~17,6 m pinado');
  assert.equal(trace.lanes.length, 0, 'sem faixa periódica contínua (faixa verde/quadriculado)');
  assert.equal(trace.grooves.length, 0, 'sem sulco contínuo de borda a borda');
  assert.ok(trace.ellipses >= 68, `reflexo de céu nas poças (${trace.ellipses} elipses)`);
  assert.ok(trace.clips > 0, 'primitivas novas usam wrapDraw nas bordas');

  const ground = groundMaterial(56, null, 'CIGKV');
  assert.equal(ground.map.image.width, 512, 'mesmo canvas 512² — 0 MB novo');
  assert.equal(ground.userData.groundProfile, 'training-field-compacted-lanes');
  assert.ok(ground.userData.sectorGround, 'chão por setor preservado');

  const shader = {
    vertexShader: '#include <common>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>',
  };
  ground.onBeforeCompile(shader);
  for (const token of ['krMicro', 'krMud', 'krRotXZ / 1.7', 'krXZ / 17.0']) {
    assert.match(shader.fragmentShader, new RegExp(token.replace('/', '\\/')),
      `GLSL contém ${token} (quebra fina + lama, sem grade)`);
  }
  assert.doesNotMatch(shader.fragmentShader, /fract\(krXZ/,
    'nenhuma grade reta nova no solo');
});
