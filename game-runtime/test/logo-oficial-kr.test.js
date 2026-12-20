// Regra fundamental (Lucas 2026-12-19): bandeiras e placas SEMPRE com
// o logo oficial do KR; escrita não aprovada nos mundos substituída
// pelo logo. Inventário nas cenas Low dos 5 mundos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { signTexture, signageAtlasTexture } from '../src/game3d/textures3d.js';
import { krFlagMaterial, krBannerMaterial } from '../src/game3d/krLogoFlag3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
  textAlign: '', textBaseline: '',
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

const hasLogo = (o) => o.material?.userData?.krLogo === true
  || o.material?.map?.userData?.krLogo === true;

test('placa de escrita não aprovada vira placa do logo (textura única)', () => {
  const a = signTexture('SUPRIMENTOS', '#7fd4ff');
  const b = signTexture('CAFÉ ZEX', '#ffd28a');
  assert.equal(a, b, 'uma textura compartilhada, sem escrita inventada');
  assert.equal(a.userData.krLogo, true);
  assert.equal(signageAtlasTexture([{ title: 'KHAAOS VILLE' }], { width: 360, rowH: 64 }).userData.krLogo, true);
  assert.equal(krFlagMaterial().userData.krLogo, true);
  assert.equal(krBannerMaterial().userData.krLogo, true);
});

test('5 mundos Low: toda bandeira/estandarte/placa inventariada tem o logo', () => {
  const worlds = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];
  let totalFlags = 0, totalSigns = 0;
  for (const w of worlds) {
    const { scene } = buildScene('CIGKV-3D-01', w, null, 'low');
    let flags = 0, signs = 0;
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.name || '';
      const isFlag = o.userData?.krLogoFlag || /banner|flag/.test(name) && !/pole|mast/.test(name);
      const isSign = o.userData?.krLogoSign || /-sign|signage|kr-logo-sign/.test(name);
      if (isFlag) { flags++; assert.ok(hasLogo(o), `${w}: bandeira sem logo oficial (${name})`); }
      if (isSign) { signs++; assert.ok(hasLogo(o), `${w}: placa sem logo oficial (${name})`); }
    });
    console.log(w, 'bandeiras', flags, 'placas', signs);
    totalFlags += flags; totalSigns += signs;
    if (w === 'CIGKV') assert.ok(flags >= 15 && signs >= 2, 'CIGKV: mastros + sinalização com logo');
    if (w === 'Ckesalth') assert.ok(flags >= 3, 'Ckesalth: estandartes com logo (antes cor chapada/glifo)');
    if (w === 'Barburhen') assert.ok(signs >= 2, 'Barburhen: placas comerciais viraram placa KR');
  }
  assert.ok(totalFlags >= 20 && totalSigns >= 4, `inventário total ${totalFlags} bandeiras/${totalSigns} placas`);
});
