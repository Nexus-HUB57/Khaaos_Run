// Khaaos Run — P0.2 item 2: variação instanciada anti-cópia.
//
// Auditoria (P0/P1/Fase 2.2): lotes InstancedMesh sem regra de variação
// provada — o olho detecta a cópia em segundos. Árvores já recebiam
// escala/rotação dos spots, mas arbustos e dressing natural saíam com
// escala uniforme e tint de paleta curta, e os patches de solo dos
// distritos (lama/névoa de Priadus, óleo/areia movediça de Ckesalth)
// nem instanceColor tinham: mesmo tint e mesmo segundo eixo em toda
// instância do tipo. Este contrato trava: vizinhos nunca idênticos,
// variedade mínima mensurável, determinismo por seed e contagem de
// instâncias/draw calls inalterada (orçamento low-end).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  instanceVariation, buildTreeField, buildBushField, buildNaturalDressingField,
} from '../src/game3d/vegetation3d.js';
import { patchInstanceVariation, buildDistrictDressing, districtDressing } from '../src/game3d/districts3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { resolveScenario } from '../src/game3d/scenarios.js';

// stub de canvas p/ texturas procedurais headless (padrão district-dressing)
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

const scalesOf = (mesh) => Array.from({ length: mesh.count }, (_, i) => {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  mesh.getMatrixAt(i, m); m.decompose(p, q, s);
  return [s.x, s.y, s.z];
});
const colorsOf = (mesh) => Array.from({ length: mesh.count }, (_, i) => {
  const a = mesh.instanceColor.array;
  return [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
});
const neighborGap = (rows) => Math.min(...rows.slice(1).map((r, i) =>
  Math.max(...r.map((v, k) => Math.abs(v - rows[i][k])))));

test('P0.2 · instanceVariation: vizinhos sempre diferentes, determinístico por seed', () => {
  for (const seed of [1, 7, 42, 1234]) {
    const rows = Array.from({ length: 40 }, (_, i) => instanceVariation(seed, i));
    for (let i = 1; i < rows.length; i++) {
      assert.ok(Math.abs(rows[i].sx - rows[i - 1].sx) >= .10, `seed ${seed} i${i}: sx vizinho`);
      assert.ok(Math.abs(rows[i].sy - rows[i - 1].sy) >= .07, `seed ${seed} i${i}: sy vizinho`);
      assert.ok(Math.abs(rows[i].tintScale - rows[i - 1].tintScale) >= .09, `seed ${seed} i${i}: tint vizinho`);
    }
    for (const v of rows) {
      assert.ok(v.sx >= .86 && v.sx <= 1.14 && v.sy >= .90 && v.sy <= 1.10, 'escala dentro do orçamento');
    }
    assert.deepEqual(instanceVariation(seed, 5), instanceVariation(seed, 5), 'determinístico');
  }
  assert.notDeepEqual(instanceVariation(1, 5), instanceVariation(2, 5), 'seed muda a variação');
});

test('P0.2 · arbustos idênticos na entrada saem todos diferentes (Priadus/Ckesalth)', () => {
  // pior caso do cânone: mesmo s/rot/tint em sequência, só a posição muda
  const spots = Array.from({ length: 24 }, (_, i) => ({
    x: (i % 6) * 4, z: Math.floor(i / 6) * 4, s: 1, rot: 0, tint: '#2f5d43',
  }));
  const bushes = buildBushField({ seed: 9, spots });
  assert.equal(bushes.count, 24, 'contagem de instâncias inalterada');
  const scales = scalesOf(bushes), colors = colorsOf(bushes);
  assert.ok(neighborGap(scales) >= .07, `escala vizinha difere (${neighborGap(scales)})`);
  assert.ok(neighborGap(colors) >= .005, `tint vizinho difere (${neighborGap(colors)})`);
  assert.equal(new Set(scales.map((s) => s.map((v) => v.toFixed(3)).join(','))).size, 24, 'nenhuma escala repetida');
  // determinismo: mesma seed+spots => matrizes e cores idênticas
  const again = buildBushField({ seed: 9, spots });
  assert.deepEqual([...again.instanceMatrix.array], [...bushes.instanceMatrix.array]);
  assert.deepEqual([...again.instanceColor.array], [...bushes.instanceColor.array]);
});

test('P0.2 · dressing natural: família única sem cópia, draw calls inalterados', () => {
  const placements = [
    ...Array.from({ length: 10 }, (_, i) => ({ type: 'stone', x: i * 3, z: 0, scale: 1, tint: '#786f64' })),
    ...Array.from({ length: 10 }, (_, i) => ({ type: 'fern', x: i * 3, z: 6, scale: 1, tint: '#416347' })),
  ];
  const field = buildNaturalDressingField({ placements, seed: 45 });
  assert.equal(field.meshes.length, 2, 'um draw call instanciado por família (sem novos)');
  assert.deepEqual(field.counts, { stone: 10, fern: 10 }, 'contagens inalteradas');
  for (const mesh of field.meshes) {
    assert.ok(neighborGap(scalesOf(mesh)) >= .07, `${mesh.name}: proporção vizinha difere`);
    assert.ok(neighborGap(colorsOf(mesh)) >= .005, `${mesh.name}: tint vizinho difere`);
  }
});

test('P0.2 · árvores: tint de paleta repetido nunca renderiza igual; eixo explícito respeitado', () => {
  const spots = Array.from({ length: 16 }, (_, i) => ({
    x: i * 5, z: 0, s: 1, rot: 0, tint: '#2f5d43', trunkTint: '#6b5433',
  }));
  const { trunks, canopies } = buildTreeField({ archetype: 'jungle', seed: 4, spots });
  assert.equal(canopies.count, 16);
  assert.ok(neighborGap(colorsOf(canopies)) >= .005, 'copa: tint vizinho difere');
  assert.ok(neighborGap(colorsOf(trunks)) >= .005, 'tronco: tint vizinho difere');
  assert.ok(neighborGap(scalesOf(canopies)) >= .07, 'copa: proporção vizinha difere sem eixos explícitos');
  // contrato F45 preservado: sx/sy/sz explícitos mandam na forma
  const one = buildTreeField({ spots: [{ x: 0, y: 0, z: 0, s: 2, sx: .8, sy: 1.1, sz: .9 }] });
  const [sx, sy, sz] = scalesOf(one.trunks)[0];
  assert.ok(Math.abs(sx - 1.6) < 1e-6 && Math.abs(sy - 2.2) < 1e-6 && Math.abs(sz - 1.8) < 1e-6);
});

test('P0.2 · patchInstanceVariation: elipse e tint vizinhos sempre diferentes', () => {
  for (const key of ['seed:Priadus:mudpatch', 'seed:Ckesalth:oilpool', 'seed:Ckesalth:quicksand']) {
    const rows = Array.from({ length: 30 }, (_, i) => patchInstanceVariation(key, i));
    for (let i = 1; i < rows.length; i++) {
      assert.ok(Math.abs(rows[i].sy - rows[i - 1].sy) >= .15, `${key} i${i}: segundo eixo`);
      assert.ok(Math.abs(rows[i].tintScale - rows[i - 1].tintScale) >= .05, `${key} i${i}: tint`);
    }
    assert.deepEqual(patchInstanceVariation(key, 3), patchInstanceVariation(key, 3), 'determinístico');
  }
});

test('P0.2 · patches de Priadus/Ckesalth: instanceColor e elipse variam, contagem intacta', () => {
  for (const id of ['Priadus', 'Ckesalth']) {
    const scenario = resolveScenario(id);
    const layout = getWorldLayout(`P02-${id}`, scenario.id);
    const build = () => {
      const scene = new THREE.Scene();
      buildDistrictDressing(scene, layout, scenario, { dressingFactor: 1 });
      const patches = [];
      scene.traverse((o) => { if (o.isInstancedMesh && o.name.startsWith('patch-')) patches.push(o); });
      return patches;
    };
    const patches = build();
    assert.ok(patches.length >= 2, `${id}: patches instanciados presentes (${patches.length})`);
    const expected = {};
    for (const p of districtDressing(layout, scenario, { density: 1 }).patches) {
      expected[p.type] = (expected[p.type] ?? 0) + 1;
    }
    let multi = 0;
    for (const mesh of patches) {
      const type = mesh.name.slice('patch-'.length);
      assert.equal(mesh.count, expected[type], `${id}/${type}: contagem inalterada`);
      assert.ok(mesh.instanceColor, `${id}/${type}: tint por instância`);
      if (mesh.count >= 2) {
        multi++;
        assert.ok(neighborGap(colorsOf(mesh)) >= .005, `${id}/${type}: tint vizinho difere`);
        const ratios = scalesOf(mesh).map(([x, y]) => y / x);
        const gaps = ratios.slice(1).map((r, i) => Math.abs(r - ratios[i]));
        assert.ok(Math.min(...gaps) >= .01, `${id}/${type}: elipse vizinha difere (${Math.min(...gaps)})`);
      }
    }
    assert.ok(multi >= 1, `${id}: ao menos um tipo com vizinhos para comparar`);
    // determinismo por seed: reconstruir produz as mesmas cores
    const again = build();
    assert.deepEqual(
      again.map((m) => [...m.instanceColor.array]),
      patches.map((m) => [...m.instanceColor.array]),
      `${id}: cores determinísticas`,
    );
  }
});
