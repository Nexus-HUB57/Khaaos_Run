import test from 'node:test';
import assert from 'node:assert/strict';

const trace = { clips: [], lanes: [], grooves: [], noiseImage: null };
const grad = { kind: 'radial', addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1,
  _path: [], _stack: [], _clipRect: null,
  fillRect() {}, strokeRect() {}, clearRect() {}, arc() {}, ellipse() {}, bezierCurveTo() {},
  beginPath() { this._path = []; },
  moveTo(x, y) { this._path.push({ type: 'M', x, y }); },
  lineTo(x, y) { this._path.push({ type: 'L', x, y }); },
  quadraticCurveTo(cx, cy, x, y) { this._path.push({ type: 'Q', cx, cy, x, y }); },
  closePath() { this._path.push({ type: 'Z' }); },
  fill() {
    if (this.fillStyle?.kind === 'linear') trace.lanes.push(this._path.map((part) => ({ ...part })));
  },
  stroke() {
    if (this.strokeStyle === 'rgba(52,42,29,.16)') {
      trace.grooves.push(this._path.map((part) => ({ ...part })));
    }
  },
  save() {
    this._stack.push({ fillStyle: this.fillStyle, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth });
  },
  restore() {
    const state = this._stack.pop();
    if (state) Object.assign(this, state);
  },
  rect(x, y, width, height) { this._clipRect = [x, y, width, height]; },
  clip() {
    if (this._clipRect) {
      trace.clips.push({ rect: this._clipRect, fillStyle: this.fillStyle, strokeStyle: this.strokeStyle });
    }
    this._clipRect = null;
  },
  translate() {}, rotate() {}, scale() {}, fillText() {}, strokeText() {},
  measureText() { return { width: 10 }; }, createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  createLinearGradient() { return { kind: 'linear', addColorStop() {} }; },
  createRadialGradient() { return grad; },
  getImageData: (x, y, width, height) => ({
    data: new Uint8ClampedArray(width * height * 4).fill(128), width, height,
  }),
  putImageData(image) { trace.noiseImage = image; },
  createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
};

globalThis.document = {
  createElement() {
    return { width: 0, height: 0, style: {}, getContext: () => ctx2d };
  },
};

const { groundTexture } = await import('../src/game3d/textures3d.js');

test('CIGKV: solo, faixas, escoriações e ruído fecham nas bordas do tile', () => {
  const texture = groundTexture(56, 'CIGKV');
  assert.equal(texture.repeat.x, 56);
  assert.equal(trace.lanes.length, 7, 'sete faixas macro geradas');
  assert.equal(trace.grooves.length, 14, 'dois sulcos por faixa');

  for (const path of trace.lanes) {
    const start = path.find((part) => part.type === 'M');
    const curves = path.filter((part) => part.type === 'Q');
    const rightBottom = path.find((part) => part.type === 'L');
    assert.equal(start.x, 0, 'a faixa começa na borda esquerda');
    assert.equal(curves[1].x, 512, 'a borda direita fecha o contorno superior');
    assert.equal(curves[1].y, start.y, 'as posições superior esquerda/direita coincidem');
    assert.equal(rightBottom.x, 512, 'a faixa alcança a borda direita');
    assert.equal(curves[3].x, 0, 'o contorno inferior fecha na borda esquerda');
    assert.equal(curves[3].y, rightBottom.y, 'as posições inferior direita/esquerda coincidem');
  }
  for (const path of trace.grooves) {
    const start = path.find((part) => part.type === 'M');
    const end = path.filter((part) => part.type === 'Q').at(-1);
    assert.equal(start.x, 0);
    assert.equal(end.x, 512);
    assert.equal(start.y, end.y, 'cada sulco retorna à mesma altura ao fechar o tile');
  }

  const scuffWraps = trace.clips.filter(({ strokeStyle }) =>
    typeof strokeStyle === 'string' && strokeStyle.startsWith('rgba(54,43,29,'));
  assert.ok(scuffWraps.length > 0, 'escoriações que cruzam bordas usam wrapDraw');
  const edgeCopies = trace.clips.map(({ rect }) => rect);
  assert.ok(edgeCopies.some(([x, , width]) => x === 0 && width < 512), 'cópias no lado esquerdo');
  assert.ok(edgeCopies.some(([x, , width]) => x + width === 512 && width < 512), 'cópias no lado direito');
  assert.ok(edgeCopies.some(([, y, , height]) => y === 0 && height < 512), 'cópias no topo');
  assert.ok(edgeCopies.some(([, y, , height]) => y + height === 512 && height < 512), 'cópias na base');

  const pixels = trace.noiseImage?.data;
  assert.ok(pixels, 'ruído do tile foi aplicado');
  const size = 512;
  let pairedEdges = true;
  for (let y = 0; y < size; y++) {
    const left = y * size * 4, right = (y * size + size - 1) * 4;
    for (let channel = 0; channel < 3; channel++) pairedEdges &&= pixels[left + channel] === pixels[right + channel];
  }
  for (let x = 0; x < size; x++) {
    const top = x * 4, bottom = ((size - 1) * size + x) * 4;
    for (let channel = 0; channel < 3; channel++) pairedEdges &&= pixels[top + channel] === pixels[bottom + channel];
  }
  assert.ok(pairedEdges, 'ruído pareado nos lados opostos, inclusive nos cantos');
});
