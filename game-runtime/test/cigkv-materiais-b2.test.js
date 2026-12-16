// Khaaos Run — ONDA 2/B2 Materiais & Paleta (Missão CIGKV Realismo PhD).
// Culpado 5 da auditoria: material de um canal só — roughness constante,
// envMapIntensity 1,0 nas construções contra 0,42 no chão/vias, paleta
// escurecida por multiplicação dupla (concreto virava #635d53), meterUV
// parcial (warehouse/container/interior esticavam UV 0..1) e tile de chão
// repetido 56× sem quebra macro. Estes pinos travam a correção e o
// orçamento low (texturas ≤48 MB, zero draw/tri novo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import {
  weatheredFamily, weatheredTint, roofFamily, groundMaterial,
  roadMaterial, sidewalkMaterial, wornPlazaMaterial, biomeSurfaceProfile,
} from '../src/game3d/textures3d.js';
import {
  SURFACE_ENV_INTENSITY, derivedRoughness, compensatedTint,
} from '../src/game3d/materials3d.js';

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

test('B2: roughness derivada varia com o albedo (seco fosco, úmido liso, ferrugem fosca)', () => {
  const dry = derivedRoughness(200, 195, 185);
  const wet = derivedRoughness(40, 38, 34);
  const rust = derivedRoughness(150, 70, 30);
  assert.ok(dry > wet + .15, `seco ${dry} > úmido ${wet}`);
  assert.ok(rust > wet + .1, `ferrugem ${rust} > úmido ${wet}`);
  assert.ok(dry <= 1 && wet >= .05, 'multiplicador em faixa sã');
});

test('B2: tint compensado devolve a cor autorada (fim da multiplicação dupla)', () => {
  // caso auditado: base concreto #8d8a84 × tint #b3aca0 virava #635d53
  const [r, g, b] = compensatedTint([0xb3, 0xac, 0xa0], [0x8d, 0x8a, 0x84]);
  assert.ok(Math.abs(r * 0x8d - 0xb3) < 1, 'canal R recompõe o alvo');
  assert.ok(Math.abs(g * 0x8a - 0xac) < 1, 'canal G recompõe o alvo');
  assert.ok(Math.abs(b * 0x84 - 0xa0) < 1, 'canal B recompõe o alvo');
  const fam = weatheredFamily({ kind: 'concrete', base: '#8d8a84', seedPrefix: 'b2test' });
  const tinted = weatheredTint(fam[0], '#b3aca0');
  // albedo efetivo (base × color) ≈ #b3aca0, nunca o #635d53 auditado
  const eff = [tinted.color.r * 0x8d, tinted.color.g * 0x8a, tinted.color.b * 0x84];
  assert.ok(Math.abs(eff[0] - 0xb3) < 2 && Math.abs(eff[2] - 0xa0) < 2,
    `albedo efetivo ${eff.map(Math.round)} ≈ alvo`);
});

test('B2: toda família weathered nasce meterUV + roughnessMap + env unificado', () => {
  for (const kind of ['concrete', 'painted', 'metal', 'canvas', 'wood', 'roof']) {
    const fam = weatheredFamily({ kind, base: '#8d8a84', repeatX: kind === 'metal' ? 1.8 : 1, seedPrefix: 'b2test' });
    for (const m of fam) {
      assert.equal(m.userData.meterUV, true, `${kind}: meterUV total`);
      assert.ok(m.roughnessMap, `${kind}: roughnessMap derivada`);
      assert.equal(m.roughnessMap.image.width, 64, `${kind}: roughness 64² (orçamento)`);
      assert.equal(m.envMapIntensity, SURFACE_ENV_INTENSITY, `${kind}: env unificado`);
      // texel/m do tile métrico: nunca esticado (<25) — 256px / (6/repeatX m)
      const texelM = 256 / m.userData.tileM;
      assert.ok(texelM >= 25, `${kind}: texel/m ${texelM.toFixed(1)} ≥ 25`);
    }
  }
  const roof = roofFamily({ seedPrefix: 'b2test' });
  assert.ok(roof.length >= 4 && roof[0].userData.weatheredKind === 'roof', 'telhado próprio existe');
});

test('B2: chão/vias/praça com roughness derivada, env unificado e quebra macro', () => {
  const ground = groundMaterial(56, null, 'CIGKV');
  assert.ok(ground.roughnessMap, 'chão com roughnessMap');
  assert.equal(ground.roughnessMap.image.width, 128, 'roughness do chão 128² (não 512²)');
  assert.equal(ground.envMapIntensity, SURFACE_ENV_INTENSITY, 'chão no env unificado');
  assert.ok(ground.userData.macroBreakup, 'quebra macro anti-repetição ativa');
  assert.equal(typeof ground.onBeforeCompile, 'function');
  for (const [name, m] of [['via', roadMaterial({ worn: true })],
    ['calçada', sidewalkMaterial({ worn: true })], ['praça', wornPlazaMaterial(7)]]) {
    assert.ok(m.roughnessMap, `${name}: roughnessMap derivada`);
    assert.equal(m.envMapIntensity, SURFACE_ENV_INTENSITY, `${name}: env unificado`);
  }
  assert.equal(biomeSurfaceProfile('CIGKV').env, SURFACE_ENV_INTENSITY,
    'perfil CIGKV alinhado (world3d sobrescreve vias/concreto p/ o mesmo valor)');
});

test('B2: cena CIGKV low — orçamento intacto, canais novos presentes', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  const materials = new Set(), textures = new Map();
  let tris = 0, roughMapMats = 0, meterUV = 0, envUnified = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const base = o.geometry.index
      ? o.geometry.index.count / 3
      : (o.geometry.attributes.position?.count ?? 0) / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || materials.has(m.uuid)) continue;
      materials.add(m.uuid);
      if (m.roughnessMap) roughMapMats++;
      if (m.userData?.meterUV) meterUV++;
      if (m.envMapIntensity === SURFACE_ENV_INTENSITY) envUnified++;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'emissiveMap']) {
        const t = m[k];
        if (t && !textures.has(t.uuid)) {
          textures.set(t.uuid, (t.image?.width || 0) * (t.image?.height || 0) * 4 * 4 / 3);
        }
      }
    }
  });
  const texMB = [...textures.values()].reduce((a, b) => a + b, 0) / 1048576;
  assert.ok(texMB <= 48, `texturas ${texMB.toFixed(2)} MB ≤ 48 MB low`);
  assert.ok(tris <= 182000, `tris ${Math.round(tris)} ≤ 182000 (teto existente, sem afrouxar)`);
  assert.ok(roughMapMats >= 80, `materiais com roughnessMap ${roughMapMats} ≥ 80 (antes: 1)`);
  assert.ok(meterUV >= 80, `materiais meterUV ${meterUV} ≥ 80 (antes: 21)`);
  assert.ok(envUnified >= 100, `materiais no env unificado ${envUnified} ≥ 100`);
});
