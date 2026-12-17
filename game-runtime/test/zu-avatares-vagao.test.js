// Khaaos Run — Upgrade visual de avatares e vagão do Zu (2026-12-14).
//
// Veredito do Lucas (print do interior em Barburhen): "o vagão ainda deixa
// a desejar, os avatares estão muito amadores, personagens de início de
// desenvolvimento 3D". Decisão dele: upgrade visual mantendo o Zu jogável
// (sem vídeo de entrada — evento do ring a bordo e salto seguem gameplay).
//
// Causa demonstrada: passageiro = tubo metálico (metal .82) + cápsulas de
// pele/preto; interior = caixas lisas; construção duplicada trem/comboio.
//
// Contratos desta frente:
//   • gramática ÚNICA do passageiro (passenger3d.js) nos dois transportes;
//   • tronco fundido de operativo (colete/ombreiras/cinto/coldre), fosco,
//     girando com a face do lugar (placa do colete nunca nas costas);
//   • uniforme/luva/bota por instância, determinístico por lugar;
//   • interior do vagão 0 com detalhe fundido (piso/teto/anteparas/bancos
//     de ripas) — zero draw call nova (teto de 147 intacto).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import {
  PASSENGER_GLOVE_HEX, PASSENGER_BOOT_HEX, PASSENGER_UNIFORM_COLORS,
  passengerMaterials, passengerGeometries,
} from '../src/game3d/passenger3d.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const makeScene = () => new THREE.Scene();
const colorAt = (im, i) => { const c = new THREE.Color(); im.getColorAt(i, c); return c.getHex(); };
const quatAt = (im, i) => {
  const m = new THREE.Matrix4(); im.getMatrixAt(i, m);
  const q = new THREE.Quaternion();
  m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return q;
};

test('passageiro: materiais foscos de tecido/pele (fim do tubo metálico)', () => {
  const pm = passengerMaterials();
  assert.ok(pm.OPERATIVE.metalness <= 0.1, 'tronco não é metal');
  assert.ok(pm.OPERATIVE.roughness >= 0.8, 'tronco fosco');
  assert.ok(pm.PEOPLE.metalness <= 0.05 && pm.PEOPLE.roughness >= 0.9, 'pele fosca');
  assert.ok(pm.DARK.roughness >= 0.65, 'capacete fosco (não tigela brilhante)');
});

test('passageiro: tronco fundido de operativo (colete, ombros, gola, coldre)', () => {
  const geo = passengerGeometries();
  geo.torso.computeBoundingBox();
  const b = geo.torso.boundingBox;
  assert.ok(b.max.x - b.min.x > 0.7, 'ombros/ombreiras');
  assert.ok(b.max.y > 0.45, 'gola/pescoço acima do peito');
  assert.ok(b.min.z < -0.2, 'placa do colete saliente na frente (−z)');
  assert.ok(b.max.z > 0.22, 'mochila/placa dorsal atrás (+z)');
  const tris = (geo.torso.index ? geo.torso.index.count : geo.torso.attributes.position.count) / 3;
  assert.ok(tris <= 420, `tronco dentro do orçamento (${tris} tris)`);
  geo.foot.computeBoundingBox();
  assert.ok(geo.foot.boundingBox.max.y > 0.1, 'bota com cano (não caixa lisa)');
});

test('trem: tronco gira com a face, uniforme/luva/bota por lugar, teto de 147', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE });
  // lugar 0: fileira −Z, face +1 → tronco girado π (colete p/ o corredor)
  const q0 = quatAt(ride.collectors.heroTorso, 0); // P1.1: lugar 0 é tier herói
  assert.ok(Math.abs(Math.abs(q0.y) - 1) < 1e-6, 'tronco do lugar 0 encara a face (+Z)');
  // lugar 5: lado da porta, face −1 → sem giro (frente −z canônica)
  const q5 = quatAt(ride.collectors.heroTorso, 5);
  assert.ok(Math.abs(q5.y) < 1e-6 && Math.abs(q5.w - 1) < 1e-6, 'tronco do lugar 5 encara −Z');
  // cores determinísticas do lugar 1
  assert.equal(colorAt(ride.collectors.heroHand, 2), PASSENGER_GLOVE_HEX, 'mão = luva, não bola de pele');
  assert.equal(colorAt(ride.collectors.heroFoot, 2), PASSENGER_BOOT_HEX, 'pé = bota');
  assert.equal(colorAt(ride.collectors.heroThigh, 2), PASSENGER_UNIFORM_COLORS[1 % PASSENGER_UNIFORM_COLORS.length], 'calça do uniforme');
  assert.equal(colorAt(ride.collectors.heroUpperArm, 2), PASSENGER_UNIFORM_COLORS[1 % PASSENGER_UNIFORM_COLORS.length], 'manga do uniforme');
  // orçamento: zero draw call nova
  let meshes = 0;
  ride.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 147, `trem ≤ 147 meshes (${meshes})`);
  ride.dispose();
});

test('comboio: mesma gramática do passageiro (tronco fosco, face, luva/bota)', () => {
  const ride = new ConvoyRide({ scene: makeScene(), route: ROUTE, startAt: 0, worldId: 'Ckesalth', operativeCount: 20 });
  assert.ok(ride.collectors.torso.material.metalness <= 0.1, 'tronco fosco no comboio');
  assert.equal(colorAt(ride.collectors.heroHand, 0), PASSENGER_GLOVE_HEX, 'luva no comboio');
  assert.equal(colorAt(ride.collectors.heroFoot, 0), PASSENGER_BOOT_HEX, 'bota no comboio');
  let meshes = 0;
  ride.group.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 147, `comboio ≤ 147 meshes (${meshes})`);
  ride.dispose();
});

test('vagão 0: interior com detalhe fundido (bancos de ripas, luz de cabine viva)', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE });
  const benchTris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  assert.ok(benchTris(ride._geo.benchBase) > 12, 'base do banco é ripas fundidas, não chapa lisa');
  assert.ok(benchTris(ride._geo.benchBack) > 12, 'encosto é ripas fundidas');
  assert.equal(ride._cabLights.length, 2, '2 PointLights da cabine (contrato preservado)');
  assert.ok(ride._cabLights[0].intensity >= 20, 'luz de cabine presente (interior não é caverna)');
  ride.dispose();
});
