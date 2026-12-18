// Khaaos Run — CIGKV cânone RTF, frente F1 (2026-12-17): Armory Hub
// circular + holowalls de estatísticas + letreiros nomeados (gap G2).
// Contrato: Hub como lugar sinalizado DENTRO do layout atual (sem
// re-layout macro), família ≤4 draws, zero PointLight novo, identidade
// também nos acessos do perímetro, presente igual no Low (moto g(100)).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { CIGKV_ARMORY_HUB_PLAN } from '../src/game3d/layout3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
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

const FAMILY = [
  'cigkv-armory-hub-vitrine-solid', 'cigkv-armory-hub-vitrine-signage',
  'cigkv-armory-hub-vitrine-cyan-ring', 'cigkv-armory-hub-vitrine-holo-panels',
];

test('F1 plano puro: Hub circular, arco no corredor, setores e perímetro nomeados', () => {
  const p = CIGKV_ARMORY_HUB_PLAN;
  assert.equal(p.hub.sign, 'THE ARMORY HUB');
  assert.ok(p.hub.platformR >= 24 && p.hub.panelCount === 8, 'plataforma circular + 8 holowalls');
  assert.equal(p.arch.sign, 'KHAAOS VILLE');
  assert.equal(p.arch.x, 0, 'arco no eixo estação→centro');
  assert.ok(p.arch.z > 89 && p.arch.z < 335, 'arco entre a praça central e o spawn');
  assert.deepEqual(p.sectorSigns.map((s) => s.sign),
    ['PÁTIO DE ARMAMENTO', 'PROVING GROUNDS', 'PARQUE ABANDONADO', 'URBANO DENSO']);
  assert.equal(p.perimeterSigns.length, 8, '8 acessos do perímetro');
  for (const s of p.perimeterSigns) {
    const r = Math.hypot(s.x, s.z);
    assert.ok(r > 400 && r <= 441, `perímetro r=${r.toFixed(0)} dentro do bound jogável`);
    assert.equal(s.sign, 'CIGKV · KHAAOS VILLE');
  }
});

test('F1 cena Low: família de 4 draws, tris no orçamento, sem luz nova', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'CIGKV', null, 'low');
  const counts = scene.userData.worldMarks.counts;
  assert.equal(counts.armoryHub, 1);
  assert.equal(counts.hubHoloPanels, 8);
  assert.equal(counts.hubSign, 1);
  assert.equal(counts.khaaosVilleArch, 1);
  assert.equal(counts.sectorSigns, 4);
  assert.equal(counts.perimeterSigns, 8);

  let draws = 0, tris = 0, pointLights = 0;
  scene.traverse((o) => {
    if (o.isPointLight) pointLights++;
    if (!o.isMesh || !FAMILY.includes(o.name)) return;
    draws++;
    const g = o.geometry;
    tris += (g.index ? g.index.count / 3 : g.attributes.position.count / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  assert.equal(draws, 4, `família F1 = ${draws} draws (teto 4)`);
  assert.ok(tris <= 4000, `família F1 = ${Math.round(tris)} tris (estimativa da auditoria 2–4k)`);
  assert.equal(pointLights, 0, 'zero PointLight estático novo');

  const panels = scene.getObjectByName('cigkv-armory-hub-vitrine-holo-panels');
  assert.ok(panels?.isInstancedMesh && panels.count === 16, '8 painéis × frente/verso instanciados');
  assert.ok(panels.material.map && panels.material.emissiveMap, 'holo-stats com textura de estatísticas');
  const signage = scene.getObjectByName('cigkv-armory-hub-vitrine-signage');
  assert.ok(signage?.material.map, 'letreiros com atlas de sinalização nomeada');
});

test('F1 identidade não some no Low: counts iguais low/high', () => {
  const low = buildScene('CIGKV-3D-01', 'CIGKV', null, 'low').scene.userData.worldMarks.counts;
  const high = buildScene('CIGKV-3D-01', 'CIGKV', null, 'high').scene.userData.worldMarks.counts;
  for (const k of ['armoryHub', 'hubHoloPanels', 'hubSign', 'khaaosVilleArch', 'sectorSigns', 'perimeterSigns']) {
    assert.equal(low[k], high[k], `${k} low=${low[k]} high=${high[k]}`);
  }
});

test('Arco redesenhado (2026-12-18): estrutura fundida, meterUV, tint por peça, zero draw/textura nova', () => {
  const { scene } = buildScene('CIGKV-3D-01', 'CIGKV', null, 'low');
  const solid = scene.getObjectByName('cigkv-armory-hub-vitrine-solid');
  assert.ok(solid, 'sólido da família presente');
  // tint por vértice: aço/faixa/grime sobre o mesmo mapa weathered
  assert.equal(solid.material.vertexColors, true, 'vertexColors no sólido fundido');
  const colors = solid.geometry.attributes.color;
  assert.ok(colors, 'atributo color fundido');
  const tints = new Set();
  for (let i = 0; i < colors.count; i += 7) {
    tints.add([colors.getX(i), colors.getY(i), colors.getZ(i)].map((v) => v.toFixed(2)).join(','));
  }
  assert.ok(tints.size >= 6, `tints distintos por peça: ${tints.size} (aço, âmbar, grime, concreto...)`);
  // meterUV: UV em metros repete além de 0–1 (fim do esticamento por face)
  const uv = solid.geometry.attributes.uv;
  let maxU = 0;
  for (let i = 0; i < uv.count; i++) maxU = Math.max(maxU, uv.getX(i));
  assert.ok(maxU > 2, `UV máximo ${maxU.toFixed(1)} > 2 (detalhe em metros, não borrão)`);
  // estrutura de verdade custa tris, mas dentro do envelope da família
  const tris = (solid.geometry.index ? solid.geometry.index.count : solid.geometry.attributes.position.count) / 3;
  assert.ok(tris > 1200 && tris <= 3200, `sólido ${Math.round(tris)} tris (arco estruturado, família financiada)`);
  // letreiro legível em contraluz dourada
  const signage = scene.getObjectByName('cigkv-armory-hub-vitrine-signage');
  assert.ok(signage.material.emissiveIntensity >= .6,
    `emissivo do letreiro ${signage.material.emissiveIntensity} ≥ .6 (contraluz do spawn)`);
});
