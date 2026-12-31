// Khaaos Run — auditoria flora 2026-12-31 (prioridade 12 h, ciclo 1).
//
// Causa provada do aspecto faceta/Roblox de copa e arbusto:
//  1. mergeGeoms devolve geometria NON-INDEXED e o código chamava
//     computeVertexNormals() para "alisar" — sem índice, isso devolve
//     normal de FACE: o contrário da intenção;
//  2. deformOrganic deslocava cada vértice ao longo da normal da face,
//     rachando cópias coincidentes (detail 0: ZERO vértices coincidentes
//     restavam — todas as cópias separadas);
//  3. o grão de cor era por ÍNDICE e o volume por luz usava normal de
//     face: cada cópia coincidente ganhava um tom (retalho).
//
// Correção: deformação radial (cópias soldadas), normal média por
// posição coincidente, grão espacial e cor depois da solda. Tris,
// draws e contagens NÃO mudam — qualidade sem custo por frame e sem
// remover marco nem homogeneizar os cinco mundos.
import test from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import {
  buildTreeGeometries, buildBushGeometry, buildTreeField, buildBushField,
  buildNaturalDressingField, coincidentVertexDivergence,
} from '../src/game3d/vegetation3d.js';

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

const ARCHETYPES = ['temperate', 'ghostwood', 'jungle', 'dry', 'palm'];
// tris medidos na main 3430c482 (antes) — a correção não pode mudar nenhum
const TRIS_ANTES = {
  temperate: [268, 656], ghostwood: [300, 576], jungle: [360, 816],
  dry: [284, 616], palm: [212, 424],
};
const tris = (g) => g.attributes.position.count / 3;

test('flora soldada · cinco arquétipos × detail: normal/cor divergência zero, tris intactos', () => {
  for (const archetype of ARCHETYPES) {
    for (const detail of [0, 1]) {
      const { trunk, canopy } = buildTreeGeometries({ archetype, seed: 7, detail });
      assert.equal(tris(trunk) + tris(canopy), TRIS_ANTES[archetype][detail],
        `${archetype} detail ${detail}: tris mudaram`);
      for (const [nome, geo] of [['tronco', trunk], ['copa', canopy]]) {
        const d = coincidentVertexDivergence(geo);
        assert.ok(d.coincident > 0,
          `${archetype}/${nome} detail ${detail}: deformação rachou as cópias (0 coincidentes)`);
        assert.equal(d.maxNormal, 0,
          `${archetype}/${nome} detail ${detail}: normal diverge entre cópias (${d.maxNormal})`);
        assert.equal(d.maxColor, 0,
          `${archetype}/${nome} detail ${detail}: cor diverge entre cópias (${d.maxColor})`);
      }
    }
  }
});

test('flora soldada · arbusto e dressing do chão (pedra/tronco/toco/samambaia)', () => {
  for (const detail of [0, 1]) {
    const bush = buildBushGeometry({ seed: 7, detail });
    assert.equal(tris(bush), detail === 0 ? 120 : 180);
    const d = coincidentVertexDivergence(bush);
    assert.ok(d.coincident > 0 && d.maxNormal === 0 && d.maxColor === 0,
      `arbusto detail ${detail}: ${JSON.stringify(d)}`);
  }
  const { meshes } = buildNaturalDressingField({
    seed: 7,
    placements: [
      { type: 'stone', x: 0, z: 0 }, { type: 'fern', x: 1, z: 0 },
      { type: 'stump', x: 2, z: 0 }, { type: 'fallenLog', x: 3, z: 0 },
    ],
  });
  assert.equal(meshes.length, 4);
  for (const mesh of meshes) {
    const d = coincidentVertexDivergence(mesh.geometry);
    assert.equal(d.maxNormal, 0, `${mesh.name}: normal diverge (${d.maxNormal})`);
    assert.equal(d.maxColor, 0, `${mesh.name}: cor diverge (${d.maxColor})`);
  }
});

test('flora soldada · wiring real dos campos instanciados + determinismo + identidade', () => {
  const spots = [{ x: 0, z: 0, tint: '#3a6b2a', trunkTint: '#5a4632' }, { x: 9, z: 4, tint: '#3a6b2a', trunkTint: '#5a4632' }];
  const field = buildTreeField({ archetype: 'jungle', seed: 7, detail: 1, spots });
  assert.equal(field.canopies.count, 2);
  const d = coincidentVertexDivergence(field.canopies.geometry);
  assert.ok(d.coincident > 0 && d.maxNormal === 0 && d.maxColor === 0,
    `campo de árvores: ${JSON.stringify(d)}`);
  const bushes = buildBushField({ seed: 7, detail: 1, spots });
  const db = coincidentVertexDivergence(bushes.geometry);
  assert.ok(db.coincident > 0 && db.maxNormal === 0 && db.maxColor === 0,
    `campo de arbustos: ${JSON.stringify(db)}`);

  // determinismo byte a byte da geometria corrigida
  const a = buildTreeGeometries({ archetype: 'jungle', seed: 7, detail: 1 });
  const b = buildTreeGeometries({ archetype: 'jungle', seed: 7, detail: 1 });
  assert.deepEqual([...a.canopy.attributes.position.array], [...b.canopy.attributes.position.array]);
  assert.deepEqual([...a.canopy.attributes.normal.array], [...b.canopy.attributes.normal.array]);

  // identidade: assinatura de porte da copa distinta nos cinco mundos
  const assinaturas = new Set(ARCHETYPES.map((archetype) => {
    const { canopy, height } = buildTreeGeometries({ archetype, seed: 7, detail: 1 });
    canopy.computeBoundingBox();
    const s = canopy.boundingBox.getSize(new THREE.Vector3());
    return [s.x, s.y, s.z, height].map((v) => v.toFixed(2)).join('x');
  }));
  assert.equal(assinaturas.size, 5, 'otimizar nunca homogeneíza os mundos');
});
