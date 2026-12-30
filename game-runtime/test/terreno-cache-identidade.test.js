// Khaaos Run — otimização de terrenos (ecossistema Forge3D) + identidade.
//
// Frente 2026-12-30 (Lucas: otimização de terrenos/gráficos fulltime,
// identidade única por mundo/terreno na experiência da Guerra):
// a grade do terreno era desenhada em ordem de linhas — ACMR ~1,01 no
// simulador FIFO-32 da Forge3D (simulateACMR), ou seja, quase toda
// referência de vértice era cache miss. Reordenar os quads em blocos
// 12×12 derruba para ~0,59 sem tocar em vértice/altura/tinta/UV/winding.
//
// Este teste pina as DUAS metades do contrato:
//  1. GANHO: ACMR medido (mesmo modelo da Forge) abaixo do teto em
//     todos os tiers de segmentos usados em produção;
//  2. IDENTIDADE: conjunto de triângulos idêntico ao da grade original
//     e assinatura de relevo/tinta/bioma distinta por mundo — otimizar
//     nunca pode homogeneizar os cinco terrenos.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildTerrain, buildValeTerrainPatch, terrainHeightAt, flatFor,
  reorderGridTrianglesForCache, TERRAIN_CACHE_BLOCK,
} from '../src/game3d/terrain3d.js';
import { GROUND_BIOMES } from '../src/game3d/textures3d.js';

// stub de canvas p/ texturas procedurais headless (padrão da casa)
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '',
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

const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

// Mesmo modelo do simulateACMR da Forge3D: cache FIFO de 32 entradas,
// ACMR = misses/triângulos (menor = melhor; 3.0 = pior caso).
function simulateACMR(indices, cacheSize = 32) {
  const nTris = (indices.length / 3) | 0;
  if (!nTris) return 0;
  const cache = [];
  const inCache = new Set();
  let misses = 0;
  for (let t = 0; t < nTris; t++) {
    for (let k = 0; k < 3; k++) {
      const v = indices[t * 3 + k];
      if (!inCache.has(v)) {
        misses++;
        if (inCache.size >= cacheSize) inCache.delete(cache.shift());
        inCache.add(v);
        cache.push(v);
      }
    }
  }
  return misses / nTris;
}

const triSet = (idx) => {
  const s = new Set();
  for (let f = 0; f < idx.length; f += 3) s.add(`${idx[f]},${idx[f + 1]},${idx[f + 2]}`);
  return s;
};

test('cache: ACMR do terreno cai ≥30% em todos os tiers de produção', () => {
  // tiers reais de world3d: 22/44 (Low), 64 (Medium), 84/96 (High)
  for (const segments of [22, 44, 64, 84, 96]) {
    const ref = new THREE.PlaneGeometry(440, 440, segments, segments);
    const before = simulateACMR(ref.index.array);
    const t = buildTerrain({ id: 'Priadus' }, { segments });
    const after = simulateACMR(t.geometry.index.array);
    assert.ok(after < 0.7, `seg ${segments}: ACMR ${after.toFixed(3)} acima do teto 0.70`);
    assert.ok(after <= before * 0.7,
      `seg ${segments}: ACMR ${before.toFixed(3)} → ${after.toFixed(3)} sem ganho ≥30%`);
    assert.equal(t.userData.vertexCacheBlock, TERRAIN_CACHE_BLOCK);
  }
  // patch do vale (48×52 em todos os tiers) ganha o mesmo tratamento
  const patch = buildValeTerrainPatch({ id: 'CIGKV' }, 'low');
  assert.ok(simulateACMR(patch.geometry.index.array) < 0.7,
    `patch vale: ACMR ${simulateACMR(patch.geometry.index.array).toFixed(3)} acima do teto`);
});

test('cache: conjunto de triângulos idêntico — só a ordem muda', () => {
  for (const id of WORLDS) {
    const segments = 64;
    const ref = new THREE.PlaneGeometry(440, 440, segments, segments);
    const refSet = triSet(ref.index.array);
    const t = buildTerrain({ id }, { segments });
    const got = triSet(t.geometry.index.array);
    if (id === 'CIGKV') {
      // remoção areia-movediça: subconjunto estrito, nenhum tri inventado
      assert.ok(got.size < refSet.size, 'CIGKV: faces sob o patch removidas');
      for (const tri of got) assert.ok(refSet.has(tri), `CIGKV: tri fora da grade ${tri}`);
    } else {
      assert.deepEqual([...got].sort(), [...refSet].sort(), `${id}: triângulos alterados`);
    }
    // vértices intocados: mesma contagem, plano jogável exato fora do vale
    assert.equal(t.geometry.attributes.position.count, (segments + 1) ** 2, `${id}: vértices`);
  }
  // helper é identidade fora do contrato (índice que não é grade de quads)
  const odd = new Uint32Array([0, 1, 2]);
  assert.equal(reorderGridTrianglesForCache(odd, 64, 64), odd);
});

test('identidade: relevo, tinta e bioma distintos nos cinco mundos', () => {
  const signatures = new Map();
  for (const id of WORLDS) {
    const flat = flatFor(id);
    // assinatura de relevo fora da área jogável (anel/cantos, onde mora
    // a identidade de horizonte de cada mundo)
    const heights = [];
    for (const [fx, fz] of [[1.15, 0], [1.3, 1.3], [-1.45, 0.6], [0.4, -1.5], [-1.2, -1.2]]) {
      heights.push(terrainHeightAt(flat * fx, flat * fz, id).toFixed(3));
    }
    const t = buildTerrain({ id }, { segments: 64 });
    assert.equal(t.userData.biome, id, `${id}: bioma exposta`);
    assert.equal(t.material.roughness, GROUND_BIOMES[id].rough, `${id}: roughness da bioma`);
    assert.equal(t.material.userData.groundDetail, `${id.toLowerCase()}-micro`, `${id}: micro-relevo próprio`);
    // tinta média da malha (modulador de altitude por mundo)
    const col = t.geometry.attributes.color;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < col.count; i++) { r += col.getX(i); g += col.getY(i); b += col.getZ(i); }
    const tint = [r / col.count, g / col.count, b / col.count].map((v) => v.toFixed(4)).join('/');
    signatures.set(id, `${heights.join('/')} | ${tint} | ${GROUND_BIOMES[id].label}`);
  }
  // nenhuma assinatura repetida: otimizar não homogeneizou os terrenos
  assert.equal(new Set(signatures.values()).size, WORLDS.length,
    `assinaturas duplicadas: ${[...signatures.entries()].map(([k, v]) => `${k}=${v}`).join(' ; ')}`);
});
