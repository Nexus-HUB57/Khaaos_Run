// Ponte do Zu aposentada (Lucas 2026-12-26): Arukheea chega de
// desembarque naval — nenhuma ponte/caminhão é instanciado; Ckesalth
// segue com comboio em estrada de terra, sem ponte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { ConvoyRide } = await import('../src/game3d/convoyRide3d.js');
const { LandingRide } = await import('../src/game3d/landingRide3d.js');
const { resolveScenario } = await import('../src/game3d/scenarios.js');

test('Zu Arukheea: sem ponte nem caminhão — frota de desembarque', () => {
  assert.equal(resolveScenario('Arukheea').zuIngress.mode, 'landing');
  const route = { x0: -374, z0: -134, x1: -224, z1: -134 };
  const scene = new THREE.Scene();
  const ride = new LandingRide({ scene, route, operativeCount: 100 });
  const names = [];
  scene.traverse((o) => names.push(o.name));
  assert.ok(!names.some((n) => /bridge|ponte|truck|caminh/i.test(n)),
    `sem ponte/caminhão: ${names.filter(Boolean).join(',')}`);
  assert.ok(names.includes('landing-hull') && names.includes('landing-ramp'));
  ride.dispose();

  const scene2 = new THREE.Scene();
  const convoy = new ConvoyRide({ scene: scene2, route, worldId: 'Ckesalth' });
  const names2 = [];
  scene2.traverse((o) => names2.push(o.name));
  assert.ok(!names2.some((n) => /bridge|ponte/i.test(n)), 'Ckesalth sem ponte');
  convoy.dispose();
});
