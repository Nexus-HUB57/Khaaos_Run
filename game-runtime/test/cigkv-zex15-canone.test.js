// Khaaos Run — F2 cânone CIGKV (2026-12-17): 15 terminais ZEX.
//
// Gap G3 da auditoria do RTF canônico: o cânone trava 15 terminais ZEX
// "espalhados pelo perímetro" e o CIGKV tinha 3. Esta frente eleva p/ 15
// com lógica de setor + perímetro (12 na banda r ≥ 282 m, cardeais
// N/O/L/S inclusos) e instancia o visual em 3 famílias (3 draws p/
// qualquer contagem; antes 3 draws × terminal = 45 nos 15).
// Orçamento low-end (moto g(100)): draws visíveis ≤450 no low, família
// ≤4 draws, zero PointLight novo, tris dentro do envelope (≤182k).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorldLayout } from '../src/game3d/layout3d.js';
import { getWorldLayout, KhaaosSim3D } from '../src/game3d/sim3d.js';
import { buildScene, buildTerminalField } from '../src/game3d/world3d.js';
import { roadSegments } from '../src/game3d/detail3d.js';
import { CULL, cullRadiusFor, cullEffectiveDist, cullDecide } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

const ctx2d = {
  fillStyle: '', fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, closePath() {},
  save() {}, restore() {}, translate() {}, fillText() {},
  measureText() { return { width: 10 }; },
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; },
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128) }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, getContext: () => ctx2d }; } };
}
const SEED = 'CIGKV-3D-01';

test('F2 layout: 15 ZEX canônicos por setor + perímetro, sem cluster', () => {
  const layout = buildWorldLayout(SEED, 'CIGKV');
  assert.equal(layout.terminals.length, 15, '15 terminais ZEX (cânone RTF)');
  const count = (sector) => layout.terminals.filter((t) => t.sector === sector).length;
  assert.deepEqual(
    ['Centro', 'Pátio de Armamento', 'Proving Grounds', 'Parque Abandonado', 'Urbano Denso', 'Perímetro'].map(count),
    [1, 2, 3, 3, 2, 4], 'distribuição Centro/Pátio/Proving/Parque/Urbano/Perímetro');
  // perímetro povoado: 12/15 na banda externa (r ≥ 282 m), todos dentro
  // do anel inicial (380 m) e da arena (447 m)
  const perimeter = layout.terminals.filter((t) => t.ring === 'perimetro');
  assert.equal(perimeter.length, 12, '12 terminais na banda do perímetro');
  for (const t of layout.terminals) {
    const r = Math.hypot(t.x, t.z);
    assert.ok(r < 380, `${t.label} dentro do anel inicial (r=${r.toFixed(0)} < 380)`);
    if (t.ring === 'perimetro') assert.ok(r >= 282, `${t.label} na banda do perímetro (r=${r.toFixed(0)})`);
  }
  // cardeais do perímetro presentes (N/O/L/S)
  for (const label of ['NORTE', 'OESTE', 'LESTE', 'SUL']) {
    assert.ok(layout.terminals.some((t) => t.label.includes(label)), `perímetro ${label} povoado`);
  }
  // sem cluster: distância mínima entre terminais ≥ 60 m
  let min = Infinity;
  for (let i = 0; i < 15; i++) for (let j = i + 1; j < 15; j++) {
    min = Math.min(min, Math.hypot(layout.terminals[i].x - layout.terminals[j].x,
      layout.terminals[i].z - layout.terminals[j].z));
  }
  assert.ok(min >= 60, `menor distância entre terminais ${min.toFixed(0)} m ≥ 60 (sem cluster)`);
  // centro histórico preservado (ao lado do monolito) e labels ZEX-01..15
  assert.deepEqual([layout.terminals[0].x, layout.terminals[0].z], [18, 0]);
  assert.deepEqual(layout.terminals.map((t) => t.label.slice(0, 6)),
    Array.from({ length: 15 }, (_, i) => `ZEX-${String(i + 1).padStart(2, '0')}`));
  // sul fora do corredor/primeiro quadro do desembarque (0,335)
  const sul = layout.terminals[14];
  assert.ok(Math.hypot(sul.x - 0, sul.z - 335) >= 60, 'terminal sul não invade o desembarque');
});

test('F2 layout: terminais fora de colliders em qualquer seed e fora das vias', () => {
  for (let i = 0; i < 60; i++) {
    const layout = buildWorldLayout(`ZEX15-${i}`, 'CIGKV');
    for (const t of layout.terminals) {
      for (const c of layout.colliders) {
        const dx = Math.max(c.minX - t.x, 0, t.x - c.maxX);
        const dz = Math.max(c.minZ - t.z, 0, t.z - c.maxZ);
        assert.ok(Math.hypot(dx, dz) > 1.15,
          `seed ${i} ${t.label} livre de collider ${c.kind} (folga ${Math.hypot(dx, dz).toFixed(1)} m)`);
      }
    }
  }
  const layout = { ...buildWorldLayout(SEED, 'CIGKV'), scenarioId: 'CIGKV' };
  const roads = roadSegments(layout);
  const segDist = (x, z, s) => {
    const vx = s.x2 - s.x1, vz = s.z2 - s.z1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * vx + (z - s.z1) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - (s.x1 + vx * t), z - (s.z1 + vz * t)) - s.width / 2;
  };
  for (const t of layout.terminals) {
    const d = Math.min(...roads.map((s) => segDist(t.x, t.z, s)));
    assert.ok(d >= 10, `${t.label} fora das vias (folga ${d.toFixed(0)} m)`);
  }
});

test('F2 escopo: Barburhen mantém os 15 dele; demais mundos seguem com 3', () => {
  assert.equal(buildWorldLayout(SEED, 'Barburhen').terminals.length, 15);
  assert.equal(buildWorldLayout(SEED, 'Barburhen').terminals[0].label, 'ZEX-01 // INDUSTRIAL');
  for (const w of ['Priadus', 'Ckesalth', 'Arukheea']) {
    assert.equal(buildWorldLayout(SEED, w).terminals.length, 3, `${w} segue com 3`);
  }
});

test('F2 sim: os 15 terminais nascem funcionais (ids zex-0..14, ativos)', () => {
  const sim = new KhaaosSim3D({ seed: SEED, botCount: 0, scenarioId: 'CIGKV' });
  assert.equal(sim.terminals.length, 15);
  assert.deepEqual(sim.terminals.map((t) => t.id),
    Array.from({ length: 15 }, (_, i) => `zex-${i}`));
  assert.ok(sim.terminals.every((t) => t.active), 'todos ativos no nascimento');
});

test('F2 visual: 3 famílias instanciadas, holo ciano no CIGKV, sem luz nova', () => {
  const layout = buildWorldLayout(SEED, 'CIGKV');
  const field = buildTerminalField(layout.terminals, 'CIGKV');
  assert.equal(field.children.length, 3, '3 draws p/ os 15 terminais (família ≤4)');
  assert.deepEqual(field.children.map((c) => c.name),
    ['zex-body', 'zex-screen', 'zex-holoring']);
  let tris = 0;
  for (const mesh of field.children) {
    assert.ok(mesh.isInstancedMesh, `${mesh.name} instanciado`);
    assert.equal(mesh.count, 15, `${mesh.name} com 15 instâncias`);
    tris += ((mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3) * mesh.count;
  }
  assert.equal(tris, 870, 'tris dos terminais = 15 × (24 corpo + 2 tela + 32 anel)');
  const screen = field.children[1];
  assert.equal(screen.material.emissive.getHexString(), '22d3ee', 'tela ciano holográfico (cânone)');
  assert.equal(field.userData.noCull, true, 'marco fora do cull/chunking');
  let lights = 0;
  field.traverse((o) => { if (o.isLight) lights++; });
  assert.equal(lights, 0, 'zero luz nova (emissivo apenas)');
  // demais mundos mantêm o verde histórico
  const other = buildTerminalField(buildWorldLayout(SEED, 'Priadus').terminals, 'Priadus');
  assert.equal(other.children[1].material.emissive.getHexString(), '39ff88');
  assert.equal(other.children[0].count, 3);
});

// Réplica do frame real (main3d cullPass + grassLOD.update), mesmo método
// de cigkv-chunking-e1.test.js: draws/tris visíveis no tier low.
function frameMeasure(scene, cam) {
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.userData;
    if (u.noCull || o.parent?.userData?.noCull) return;
    if (u._v0 === undefined) u._v0 = o.visible;
    if (!u._v0) return;
    if (!o.geometry?.boundingSphere) o.geometry?.computeBoundingSphere?.();
    const bs = (u.cloudCull && o.boundingSphere) ? o.boundingSphere : o.geometry?.boundingSphere;
    if (!bs) return;
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    const e = o.matrixWorld.elements;
    const scale = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    let cullName = o.parent?.name || o.name || '';
    if (u.shellDetail && !String(cullName).startsWith('shell:')) {
      let p = o.parent;
      while (p) { if (String(p.name || '').startsWith('shell:')) { cullName = p.name; break; } p = p.parent; }
    }
    const radius = cullRadiusFor({
      name: cullName, worldY: c.y,
      shellM: Math.round(CULL.shellM * linearScaleFor('CIGKV')),
      shellDetail: !!u.shellDetail, shellDetailM: CULL.shellDetailM,
      overrideM: u.cullRadiusM ?? null,
    });
    if (radius == null) { o.visible = true; return; }
    const dist = cullEffectiveDist({ camX: cam.x, camY: cam.y, camZ: cam.z, cx: c.x, cy: c.y, cz: c.z, r: bs.radius * scale });
    o.visible = cullDecide({ dist, radius, baseVisible: true, hidden: !o.visible });
  });
  scene.userData.grassLOD?.update(cam.x, cam.z);
  let draws = 0, visTris = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.count === 0) return;
    let anc = o, vis = true;
    while (anc) { if (anc.visible === false) { vis = false; break; } anc = anc.parent; }
    if (!vis) return;
    draws++;
    visTris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3)
      * (o.isInstancedMesh ? o.count : 1);
  });
  return { draws, visTris: Math.round(visTris) };
}

test('F2 orçamento low: draws visíveis ≤450 no spawn e no centro (15 ZEX)', () => {
  const { scene } = buildScene(SEED, 'CIGKV', null, 'low');
  // chunking não fatia a família ZEX (noCull): seguem 3 meshes
  assert.equal(scene.userData.terminalField.children.length, 3);
  assert.ok(scene.userData.terminalField.children.every((c) => !c.userData.instancedChunk));
  const spawn = getWorldLayout(SEED, 'CIGKV').playerSpawn;
  const atSpawn = frameMeasure(scene, { x: spawn.x, y: 2, z: spawn.z });
  assert.ok(atSpawn.draws <= 450, `draws visíveis no spawn ${atSpawn.draws} ≤ 450`);
  const atCenter = frameMeasure(scene, { x: 0, y: 2, z: 0 });
  assert.ok(atCenter.draws <= 450, `draws visíveis no centro ${atCenter.draws} ≤ 450`);
  assert.ok(atCenter.visTris <= 70000, `tris visíveis no centro ${atCenter.visTris} ≤ 70k`);
});
