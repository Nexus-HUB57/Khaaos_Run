import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { ConvoyRide } = await import('../src/game3d/convoyRide3d.js');
test('Zu Arukheea: ponte assentada sob a rota, Ckesalth sem ponte', () => {
  const route = { x0: -150, z0: 0, x1: 0, z1: 0 };
  const scene = new THREE.Scene();
  const ride = new ConvoyRide({ scene, route, worldId: 'Arukheea' });
  const bridge = scene.children.find((o) => o.name === 'zu-arukheea-bridge');
  assert.ok(bridge, 'ponte existe');
  // Cota (Lucas 2026-12-26, foto G100): o mar de Arukheea vive em y=0,30
  // (worldmarks sea ring) — deck em y≈0 nascia SUBMERSO onde a ponte cruza
  // o mar. Deck tem que ficar acima da lâmina e as rodas sobre ele.
  assert.ok(bridge.userData.deckTopY > 0.35, `deck acima do mar (topo y=${bridge.userData.deckTopY} > 0,35)`);
  assert.ok(Math.abs(ride.group.position.y - bridge.userData.deckTopY) < 0.05,
    `rodas sobre o deck (grupo y=${ride.group.position.y} ≈ topo ${bridge.userData.deckTopY})`);
  assert.ok(bridge.userData.routeLen >= 150, 'ponte cobre a rota');
  assert.ok(bridge.children.length > 40, 'deck/pilares/grades/torres/cabos');
  ride.dispose();
  const scene2 = new THREE.Scene();
  const ride2 = new ConvoyRide({ scene: scene2, route, worldId: 'Ckesalth' });
  assert.equal(scene2.children.find((o) => o.name === 'zu-arukheea-bridge'), undefined);
  ride2.dispose();
});
