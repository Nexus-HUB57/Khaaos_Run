// Khaaos Run — PRIADUS G6 · FAMÍLIAS ENVELHECIDAS COM ESCALA POR TIER.
// Frente 1 da fila do doc A2 (Docs/PRIADUS_G6_FAMILIAS_ENVELHECIDAS_2027-01-01.md):
// o pântano entra na gramática de envelhecimento provada em
// Barburhen/CIGKV/Ckesalth/Arukheea com IDENTIDADE PRÓPRIA — pedra de templo
// com limo (#6e6455, canon do kit Onda 2), madeira podre da selva (#5c4a33),
// madeira de palafita encharcada (#4e3a22), pedra musgosa de interior
// (#5e6552) e rede de mangue (#3f6b52 ACCENT). Antes o W2 inteiro era cor
// sólida chapada (17,78 MB de textura IDÊNTICOS nos 3 tiers, zero família
// weathered) e caía na seed 'barburhen' — sementes compartilhadas entre
// mundos distintos violam o princípio do teste cego Fase 10.
//
// Régua = cigkv-materiais-b2.test.js: SSOT de bases, escala por tier,
// tint compensado (fim da dupla-multiplicação), mundos intocados bit a bit
// e catraca da Fase 11 dentro do orçamento.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import {
  weatheredFamily, weatheredTint,
} from '../src/game3d/textures3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { perfBudgetViolations, PERF_BUDGETS } from '../src/game3d/perfBudget3d.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
  bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

// bases autoradas do G6 (SSOT do plano; hex canônicos do kit Onda 2 + ACCENT)
const PRIADUS_BASES = [
  { kind: 'ruin', base: '#6e6455' },   // pedra de templo com limo
  { kind: 'wood', base: '#5c4a33' },   // madeira podre da selva
  { kind: 'metal', base: '#b0aca6' },  // metal de domos/laboratório
  { kind: 'canvas', base: '#8a8a72' }, // rede de mangue (interiores)
];

function sceneStats(scene) {
  let weathered = 0, maxMapW = 0;
  const seen = new Set(), tintTargets = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || seen.has(m.uuid)) continue;
      seen.add(m.uuid);
      if (m.userData?.baseColor) {
        weathered++;
        const w = m.map?.image?.width ?? 0;
        if (w > maxMapW) maxMapW = w;
      }
      if (m.userData?.tintTarget) tintTargets.add(m.userData.tintTarget);
    }
  });
  return { weathered, maxMapW, tintTargets: [...tintTargets] };
}

test('G6 gate 1 · SSOT: famílias priadus com bases autoradas e seed própria (nunca a de outro mundo)', () => {
  for (const { kind, base } of PRIADUS_BASES) {
    const fam = weatheredFamily({ kind, base, seedPrefix: 'priadus' });
    assert.equal(fam.length, 4, `${kind}: 4 variantes (tier low)`);
    for (const m of fam) {
      assert.equal(m.userData.baseColor, base, `${kind}: base autorada registrada`);
      assert.equal(m.userData.meterUV, true, `${kind}: meterUV (contrato #521/B2)`);
      assert.ok(m.roughnessMap, `${kind}: roughnessMap derivada (padrão B2)`);
    }
    // dedup do memo: a MESMA chamada devolve os MESMOS objetos (textura
    // compartilhada entre districts/interiors — zero canvas duplo)
    const again = weatheredFamily({ kind, base, seedPrefix: 'priadus' });
    assert.equal(again[0].uuid, fam[0].uuid, `${kind}: memo devolve os mesmos materiais`);
    // semente NUNCA coincide com outro mundo: mesmo kind/base com seedPrefix
    // 'barburhen' tem que ser OUTRO material (borde nunca coincidem — Fase 10)
    const ghost = weatheredFamily({ kind, base, seedPrefix: 'barburhen' });
    assert.notEqual(ghost[0].uuid, fam[0].uuid, `${kind}: seed 'priadus' ≠ seed 'barburhen'`);
  }
});

test('G6 gate 2 · escala por tier efetiva: low 256² ≠ high 512² (medium 320²)', () => {
  const low = sceneStats(buildScene('CIGKV-3D-01', 'Priadus', null, 'low').scene);
  const medium = sceneStats(buildScene('CIGKV-3D-01', 'Priadus', null, 'medium').scene);
  const high = sceneStats(buildScene('CIGKV-3D-01', 'Priadus', null, 'high').scene);
  // medido na cena consumida (2027-01-02, main atual): 15/18/18 — o plano
  // contava 22/26/26 criados; pin exato do consumido, escala é o invariante.
  assert.equal(low.weathered, 15, `low com ${low.weathered} materiais weathered consumidos (antes: 0)`);
  assert.equal(low.maxMapW, 256, 'low: canvas 256²');
  assert.equal(medium.maxMapW, 320, 'medium: canvas 320² (tier escala)');
  assert.equal(high.maxMapW, 512, 'high: canvas 512² (tier escala)');
  assert.notEqual(low.maxMapW, high.maxMapW, 'conjunto de texturas low ≠ high');
  // mesmo número de famílias consumidas nos tiers (só o canvas escala)
  assert.equal(medium.weathered, 18, 'medium consome 18 materiais weathered');
  assert.equal(medium.weathered, high.weathered, 'medium/high consomem a mesma família');
});

test('G6 gate 3 · albedo efetivo ≈ cor autorada (tint compensado, nunca dupla-multiplicação)', () => {
  // caso canônico: base pedra com limo × tint da própria base = identidade
  const fam = weatheredFamily({ kind: 'ruin', base: '#6e6455', seedPrefix: 'priadus' });
  const [r, g, b] = [fam[0].color.r * 0x6e, fam[0].color.g * 0x64, fam[0].color.b * 0x55];
  assert.ok(Math.abs(r - 0x6e) < 2 && Math.abs(g - 0x64) < 2 && Math.abs(b - 0x55) < 2,
    `albedo efetivo da base ${[r, g, b].map(Math.round)} ≈ #6e6455`);
  // tints autorados do dressing: albedo final é a cor do call-site
  const woodFam = weatheredFamily({ kind: 'wood', base: '#5c4a33', seedPrefix: 'priadus' });
  const podre = weatheredTint(woodFam[0], '#5c4a33');
  const encharcada = weatheredTint(woodFam[1], '#4e3a22');
  // albedo efetivo = material.color × base do canvas (compensatedTint faz
  // color = alvo/base, então color × base ≈ alvo — mesma régua do B2)
  const BASE = { r: 0x5c, g: 0x4a, b: 0x33 };
  for (const [m, hex, nome] of [[podre, '#5c4a33', 'madeira podre'],
    [encharcada, '#4e3a22', 'palafita encharcada']]) {
    const [er, eg, eb] = [m.color.r * BASE.r, m.color.g * BASE.g, m.color.b * BASE.b];
    const [tr, tg, tb] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    assert.ok(Math.abs(er - tr) < 2 && Math.abs(eg - tg) < 2 && Math.abs(eb - tb) < 2,
      `${nome}: albedo efetivo ≈ ${hex} (fim da multiplicação dupla B2)`);
  }
  // nenhum material da cena escurece para tela preta (regra de visibilidade A2)
  const { tintTargets } = sceneStats(buildScene('CIGKV-3D-01', 'Priadus', null, 'low').scene);
  const autoradas = new Set(['#9a948a', '#6f6a62', '#a8a091', '#8f8a80', '#5c574f',
    '#5c4a33', '#4e3a22', '#62666c', '#a06844', '#a85a38',
    '#5e6552', '#57534c', '#3f6b52', '#655f58']);
  for (const t of tintTargets) {
    assert.ok(autoradas.has(t), `tint alvo ${t} é cor autorada do plano (sem dupla-multiplicação)`);
    const lum = parseInt(t.slice(1, 3), 16) * .299 + parseInt(t.slice(3, 5), 16) * .587
      + parseInt(t.slice(5, 7), 16) * .114;
    assert.ok(lum >= 40, `tint ${t} legível (luminância ${Math.round(lum)} ≥ 40 — nada de tela preta)`);
  }
});

test('G6 gate 4 · CIGKV/Barburhen/Ckesalth/Arukheea bit a bit intactos (sem contaminação de seed)', () => {
  // pins medidos no main limpo 36eb340b ANTES do G6 (método Δ=0): contagem
  // de materiais weathered e maior canvas são determinísticos — se a seed
  // 'priadus' vazasse nas famílias dos outros mundos, estes números mudariam.
  const PINS = {
    Barburhen: { weathered: 32, maxMapW: 256 },
    CIGKV: { weathered: 105, maxMapW: 256 },
    Ckesalth: { weathered: 50, maxMapW: 256 },
    Arukheea: { weathered: 61, maxMapW: 256 },
  };
  for (const [world, pin] of Object.entries(PINS)) {
    const s = sceneStats(buildScene(555, world, null, 'low').scene);
    assert.equal(s.weathered, pin.weathered, `${world}: ${s.weathered} weathered = pin (${pin.weathered})`);
    assert.equal(s.maxMapW, pin.maxMapW, `${world}: canvas máximo ${s.maxMapW} = pin`);
    // catraca dos 4 mundos segue fechando na régua da Fase 11
    const { scene } = buildScene(555, world, null, 'low');
    scene.updateMatrixWorld(true);
    assert.deepEqual(perfBudgetViolations(world, 'low', collect3dMetrics(scene)), [],
      `${world}: orçamento low intacto`);
  }
});

test('G6 gate 5 · catraca da Fase 11: Priadus dentro do orçamento nos 3 tiers (0 draw/tri novo)', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const { scene } = buildScene('PRIADUS-3D-01', 'Priadus', null, tier);
    scene.updateMatrixWorld(true);
    const metrics = collect3dMetrics(scene);
    assert.deepEqual(perfBudgetViolations('Priadus', tier, metrics), [],
      `Priadus/${tier}: draws ${metrics.drawCalls}, tris ${metrics.triangles}, `
      + `tex ${(metrics.estimatedTextureBytes / 1048576).toFixed(2)} MB`);
  }
  // tris bit-exato da régua do solo-setor (seed PRIADUS-3D-01, low) — a
  // frente é SÓ material: zero tri novo, 258708 medido com e sem o G6.
  const { scene } = buildScene('PRIADUS-3D-01', 'Priadus', null, 'low');
  scene.updateMatrixWorld(true);
  assert.equal(collect3dMetrics(scene).triangles, 258708, 'tris = baseline (0 tri novo)');
});
