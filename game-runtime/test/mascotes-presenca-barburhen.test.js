// Mascotes de Guilda Fatia 1 — presença N1 em Barburhen atrás de flag.
// Critério: 1º quadro TPS a partir do slot real, retrato E paisagem,
// dentro do cone retrato mas fora do eixo da mira (centro livre),
// escala real, flag desligada = cena intacta, outro mundo = nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorldLayout } from '../src/game3d/layout3d.js';
import {
  guildMascotPlacements, buildGuildMascotPresence, MASCOT_PRESENCE_SPECS,
} from '../src/game3d/guildMascotPresence3d.js';

const SEEDS = ['CIGKV-3D-01', 'seed-1', 'seed-2', 'BARB-7', 'lucas-2026'];
const HALF_H = Math.atan(Math.tan(62 * Math.PI / 360) * 0.462) * 180 / Math.PI;
const HALF_LAND = Math.atan(Math.tan(62 * Math.PI / 360) * 2.167) * 180 / Math.PI;

test('mascotes Fatia 1: 3 placements no cone retrato, fora da mira, determinísticos', () => {
  for (const seed of SEEDS) {
    const layout = buildWorldLayout(seed, 'Barburhen');
    const a = guildMascotPlacements(layout, 'Barburhen');
    const b = guildMascotPlacements(layout, 'Barburhen');
    assert.deepEqual(a, b, `${seed}: determinístico`);
    assert.equal(a.length, 3);
    assert.deepEqual(a.map((p) => p.id),
      ['pastor_alemao', 'gorila_costas_brancas', 'aguia_cabeca_branca']);
    for (const p of a) {
      const ang = Math.abs(p.angleDeg);
      assert.ok(ang >= 6 && ang <= 12.5, `${seed} ${p.id}: ${ang}° no quadro e fora da mira`);
      assert.ok(ang <= HALF_H && ang <= HALF_LAND, `${seed} ${p.id}: retrato+paisagem`);
      assert.ok(Math.hypot(p.x, p.z) <= 380, `${seed} ${p.id}: dentro do anel inicial`);
    }
    const aguia = a.find((p) => p.id === 'aguia_cabeca_branca');
    const elev = Math.atan2(aguia.height - 1.62, aguia.along) * 180 / Math.PI;
    assert.ok(elev <= 26, `${seed}: águia elevação ${elev.toFixed(0)}° dentro do quadro`);
  }
});

test('mascotes Fatia 1: flag desligada ou outro mundo = nada na cena', () => {
  const layout = buildWorldLayout('seed-1', 'Barburhen');
  const scene = new THREE.Scene();
  assert.equal(buildGuildMascotPresence(scene, layout, { id: 'Barburhen' }, {}), null);
  assert.equal(scene.userData.guildMascots, undefined);
  assert.equal(scene.children.length, 0);
  assert.equal(buildGuildMascotPresence(scene, layout, { id: 'Priadus' },
    { mascotsPreview: true }), null);
  assert.deepEqual(guildMascotPlacements(layout, 'Priadus'), []);
});

test('mascotes Fatia 1: flag ligada monta 3 modelos N1 em escala real, idle ticka', () => {
  const layout = buildWorldLayout('seed-1', 'Barburhen');
  const scene = new THREE.Scene();
  const rec = buildGuildMascotPresence(scene, layout, { id: 'Barburhen' },
    { mascotsPreview: true });
  assert.ok(rec);
  assert.equal(rec.level, 1);
  assert.equal(rec.officialRealism, false, 'presença de julgamento, não realismo oficial');
  assert.deepEqual(rec.applied, MASCOT_PRESENCE_SPECS.map((s) => s.id));
  for (const spec of MASCOT_PRESENCE_SPECS) {
    const model = rec.group.getObjectByName(`mascot-${spec.id}-n1`);
    assert.ok(model, `${spec.id} na cena`);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const longest = Math.max(size.x, size.z);
    assert.ok(longest >= spec.targetLength * .75 && longest <= spec.targetLength * 1.45,
      `${spec.id}: escala real ${longest.toFixed(2)} m ~ alvo ${spec.targetLength} m`);
    if (spec.height === 0) {
      assert.ok(Math.abs(box.min.y) <= .12, `${spec.id}: patas/punhos no chão (min.y=${box.min.y.toFixed(2)})`);
    } else {
      assert.ok(box.min.y > 8, `${spec.id}: em voo (min.y=${box.min.y.toFixed(1)})`);
    }
    let tris = 0, draws = 0;
    model.traverse((o) => {
      if (o.isMesh) { draws++; tris += o.geometry.attributes.position.count / 3; }
    });
    assert.ok(draws <= 8, `${spec.id}: ${draws} draws (orçamento G100)`);
    assert.ok(tris >= 3000, `${spec.id}: ${tris} tris acima do placeholder Forge ~2k`);
  }
  for (const fn of rec.animators) fn(1 / 60, 1.25); // idle não explode
  // idempotente
  assert.equal(buildGuildMascotPresence(scene, layout, { id: 'Barburhen' },
    { mascotsPreview: true }), rec);
});
