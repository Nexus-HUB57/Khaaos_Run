// Khaaos Run — P1.2 terreno sem repetição visível (resíduo pós-gate).
// Gate ao vivo 2026-12-18 (build a351f61): quebra macro do PR #560
// funciona (sem grade de tile no spawn). Resíduo: caminho faixa chapada
// com elipse-carimbo e emenda em cruz (repeat 1.35), poça elipse ~2:1
// azul-cinza sem margem/reflexo, fronteiras macro poligonais, lama fosca,
// tufos como silhueta preta. Estes pinos travam a correção e os tetos:
// Δdraw=0, Δtri=0, Δtextura ≤+0,1 MB (alpha 128² compartilhado).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import {
  groundMaterial, mudMaterial, waterPoolMaterial, patchFeatherTexture,
} from '../src/game3d/textures3d.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  globalCompositeOperation: 'source-over',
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

test('P1.2: quebra macro com matiz dois-tons e fronteira smootherstep', () => {
  const ground = groundMaterial(56, null, 'CIGKV');
  assert.ok(ground.userData.macroBreakup, 'macro ativa');
  assert.ok(ground.userData.macroBreakup.hueAmount > 0, 'matiz quente/frio além do brilho');
  const shader = {
    vertexShader: '#include <common>\n#include <worldpos_vertex>',
    fragmentShader: '#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>',
  };
  ground.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /f \* f \* f/, 'smootherstep (sem faceta triangular)');
  assert.match(shader.fragmentShader, /krWarm/, 'mistura de dois tons no fragmento');
});

test('P1.2: caminho (mudlane) repeat inteiro, borda orgânica, brilho úmido', () => {
  const lane = mudMaterial(1, { feather: true, wet: true });
  assert.equal(lane.map.repeat.x, 1, 'repeat inteiro mata a emenda em cruz');
  assert.ok(Number.isInteger(lane.map.repeat.x));
  assert.ok(lane.alphaMap, 'alphaMap de feather presente');
  assert.equal(lane.alphaMap.image.width, 128, 'alpha 128² (orçamento)');
  assert.ok(lane.alphaTest > 0 && !lane.transparent, 'pipeline opaco preservado');
  // Prova real 2026-12-18: roughness baixa lia verniz/madeira no WebGL.
  assert.ok(lane.roughness >= .88, `lama fosca, sem verniz (rough ${lane.roughness})`);
  assert.ok(lane.envMapIntensity <= .25, `env baixo (env ${lane.envMapIntensity})`);
  assert.ok(lane.roughnessMap, 'roughness derivada do albedo (coerência PBR)');
  assert.equal(lane.userData.patchFeather, true);
  // mudpatch genérico NÃO herda feather (escopo mínimo, outros mundos intactos)
  assert.equal(mudMaterial(2).alphaMap ?? null, null);
});

test('P1.2: poça com margem irregular e reflexo de céu', () => {
  const puddle = waterPoolMaterial('#6d8b8d', { feather: true });
  assert.ok(puddle.alphaMap, 'margem irregular via alpha compartilhado');
  assert.ok(puddle.roughness <= .14, `roughness baixa p/ reflexo (${puddle.roughness})`);
  assert.ok(puddle.envMapIntensity >= .7 && puddle.envMapIntensity <= 1, 'env moderado = céu sem espelho');
  assert.equal(puddle.alphaMap, patchFeatherTexture(), 'alpha compartilhado (1 textura p/ tudo)');
  // água de outros mundos sem feather continua como estava
  assert.equal(waterPoolMaterial('#2e6b63').alphaMap ?? null, null);
});

test('P1.2: alpha de feather é único, determinístico e dentro do teto', () => {
  const a = patchFeatherTexture(), b = patchFeatherTexture();
  assert.equal(a, b, 'mesma instância (zero textura duplicada)');
  const mb = a.image.width * a.image.height * 4 * 4 / 3 / 1048576;
  assert.ok(mb <= .1, `Δtextura ${mb.toFixed(3)} MB ≤ +0,1 MB`);
});

test('P1.2: cena CIGKV low — patches com feather, orçamento intacto', () => {
  const { scene } = buildScene(555, 'CIGKV', null, 'low');
  let lane = null, puddles = null, tris = 0;
  const textures = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (o.name === 'patch-mudlane') lane = o;
    if (o.name === 'patch-mudlane-puddles') puddles = o;
    const base = o.geometry.index
      ? o.geometry.index.count / 3
      : (o.geometry.attributes.position?.count ?? 0) / 3;
    tris += base * (o.isInstancedMesh ? o.count : 1);
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m) continue;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'bumpMap', 'emissiveMap', 'alphaMap']) {
        const t = m[k];
        if (t && !textures.has(t.uuid)) {
          textures.set(t.uuid, (t.image?.width || 0) * (t.image?.height || 0) * 4 * 4 / 3);
        }
      }
    }
  });
  assert.ok(lane, 'patch-mudlane existe na cena');
  assert.equal(lane.material.userData.patchFeather, true, 'caminho com borda orgânica na cena');
  assert.ok(puddles, 'poças do caminho existem');
  assert.equal(puddles.material.userData.patchFeather, true, 'poça com margem irregular na cena');
  const texMB = [...textures.values()].reduce((x, y) => x + y, 0) / 1048576;
  assert.ok(texMB <= 48, `texturas ${texMB.toFixed(2)} MB ≤ 48 MB low`);
  assert.ok(tris <= 182000, `tris ${Math.round(tris)} ≤ 182000 (Δtri=0, teto existente)`);
});
