// Regra fundamental (Lucas 2026-12-19) + correção de veredito
// (2026-12-20): bandeiras e placas SEMPRE com o EMBLEMA OFICIAL do KR
// (círculo de fogo); texto "KR/KHAAOS RUN" em fonte NÃO é o logo.
// Inventário nas cenas Low dos 5 mundos + trava do asset e do código.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { signTexture, signageAtlasTexture } from '../src/game3d/textures3d.js';
import { krFlagMaterial, krBannerMaterial } from '../src/game3d/krLogoFlag3d.js';
import { KR_OFFICIAL_EMBLEM } from '../src/game3d/krEmblemOfficial.js';
import { readFileSync, statSync } from 'node:fs';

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

const hasEmblem = (o) => o.material?.userData?.krOfficialEmblem === true
  || o.material?.map?.userData?.krOfficialEmblem === true;
const emblemSrc = (o) => o.material?.userData?.krEmblemSrc
  ?? o.material?.map?.userData?.krEmblemSrc;

test('placa de escrita não aprovada vira placa do emblema oficial (textura única)', () => {
  const a = signTexture('SUPRIMENTOS', '#7fd4ff');
  const b = signTexture('CAFÉ ZEX', '#ffd28a');
  assert.equal(a, b, 'uma textura compartilhada, sem escrita inventada');
  assert.equal(a.userData.krOfficialEmblem, true);
  assert.equal(a.userData.krEmblemSrc, KR_OFFICIAL_EMBLEM.src);
  assert.equal(signageAtlasTexture([{ title: 'KHAAOS VILLE' }], { width: 360, rowH: 64 }).userData.krOfficialEmblem, true);
  assert.equal(krFlagMaterial().userData.krOfficialEmblem, true);
  assert.equal(krBannerMaterial().userData.krOfficialEmblem, true);
  assert.equal(KR_OFFICIAL_EMBLEM.kind, 'official-emblem');
});

test('asset do emblema oficial existe, é leve e código não desenha texto KR como logo', () => {
  const asset = new URL('../public/assets/brand/kr-emblem-official.jpg', import.meta.url);
  const bytes = statSync(asset).size;
  assert.ok(bytes > 20000 && bytes < 120000, `emblema 512² leve p/ celular fraco (${bytes} B)`);
  const head = readFileSync(asset).subarray(0, 3);
  assert.deepEqual([...head], [0xff, 0xd8, 0xff], 'JPEG do emblema oficial');
  for (const file of ['krLogoFlag3d.js', 'textures3d.js', 'hud3d.js']) {
    const src = readFileSync(new URL(`../src/game3d/${file}`, import.meta.url), 'utf8');
    assert.ok(!/fillText\(\s*['"]KR['"]/.test(src), `${file}: texto KR não é o logo`);
    assert.ok(!src.includes('K H A A O S'), `${file}: nome espaçado não é o logo`);
  }
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(index.includes('assets/brand/kr-emblem-official.jpg'), 'QG/HUD com emblema oficial');
  assert.ok(!index.includes('brand-mark">KR<'), 'brand-mark de texto fora');
});

test('5 mundos Low: toda bandeira/estandarte/placa inventariada tem o emblema oficial', () => {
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
      if (isFlag) { flags++; assert.ok(hasEmblem(o) && emblemSrc(o) === KR_OFFICIAL_EMBLEM.src, `${w}: bandeira sem emblema oficial (${name})`); }
      if (isSign) { signs++; assert.ok(hasEmblem(o) && emblemSrc(o) === KR_OFFICIAL_EMBLEM.src, `${w}: placa sem emblema oficial (${name})`); }
    });
    console.log(w, 'bandeiras', flags, 'placas', signs);
    totalFlags += flags; totalSigns += signs;
    if (w === 'CIGKV') assert.ok(flags >= 15 && signs >= 2, 'CIGKV: mastros + sinalização com emblema');
    if (w === 'Ckesalth') assert.ok(flags >= 3, 'Ckesalth: estandartes com emblema (antes cor chapada/glifo)');
    if (w === 'Barburhen') assert.ok(signs >= 2, 'Barburhen: placas comerciais viraram placa do emblema');
    if (w === 'Priadus' || w === 'Ckesalth' || w === 'Arukheea') assert.ok(signs >= 5, `${w}: placas de setor com emblema`);
    if (w === 'Arukheea') assert.ok(flags >= 3, 'Arukheea: prisão + torre + vitrine com emblema');
  }
  assert.ok(totalFlags >= 28 && totalSigns >= 50, `inventário total ${totalFlags} bandeiras/${totalSigns} placas`);
});
