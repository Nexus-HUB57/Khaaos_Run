// Khaaos Run — Fase 10: gate automatizado do TESTE CEGO (instrumento).
//
// Mede o primeiro quadro REAL de cada mundo: slot de desembarque
// (vagão/caminhão 0, lugar 0), câmera TPS exata do main3d (ombro 0,75 m,
// recuo 4,4 m, pitch 0, yaw p/ o centro), retrato 9:16 e paisagem 16:9,
// preset Low, transporte em dwell na cena. Régua em blindTest3d.js:
// 5 critérios × 20, PASS ≥80 — condição necessária, não substituto do
// reconhecimento humano (docs/FASE10_TESTE_CEGO.md; veredito do Lucas).
//
// Antes desta frente (medido 2026-12-18 na main 23545969): Barburhen 60
// (centro da estação fora do retrato, 27,0° fora do eixo TPS) e Priadus
// 60 (templo a 17,0° do eixo + oclusão) reprovavam; as vitrines eram
// desenhadas a partir do spawn canônico, mas o slot real fica deslocado
// lateralmente dele. Correção: estação at(54,-14)→at(62,-4) e templo
// at(60,15)→at(62,2), builders + colisores juntos, mesma geometria,
// nenhum marco removido.
//
// Resíduos fechados depois (main f825ff6b, mesma seed/instrumento):
// Priadus ficou 80 — os 4 raios centro/topo cruzavam troncos/dosséis da
// mata densa a 5,5–35 m do slot. Correção: clareira de leitura em
// naturePlan.js (corredor de visada desembarque→templo; amostragem
// replanta nos flancos, mesma contagem de mata/sub-bosque, colliders do
// mesmo plano) → Priadus estrutural 100, zero bloqueadores. Arukheea:
// a fábrica secundária lia a 17,5° do eixo do slot (olho) / 16,2° (TPS),
// acima da marca de 15°; at(70,18)→at(74,13) builder+colisor →
// 13,6°/12,5°, separação da prisão preservada. As travas abaixo prendem
// os dois resíduos; reconhecimento humano ≥80% segue veredito do Lucas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildScene } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';
import { ZuStation } from '../src/game3d/station3d.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { LandingRide } from '../src/game3d/landingRide3d.js';
import {
  faceCenterYaw, planTrainRoute, platformSlotPose, seedHashOf, tallFootprints,
} from '../src/shared/zuTrain.js';
import { convoySlotPose } from '../src/shared/zuConvoy.js';
import { landingSlotPose } from '../src/shared/zuLanding.js';
import {
  BLIND_TEST_WORLDS, BLIND_TEST_PASS_SCORE, minPaletteDistance, scoreBlindFrame,
} from '../src/game3d/blindTest3d.js';

const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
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

const SEED = 'CIGKV-3D-01'; // seed padrão do cliente

function measureWorld(id) {
  const cfg = BLIND_TEST_WORLDS[id];
  const scenario = Object.values(SCENARIOS).find((s) => s.id === id);
  const layout = getWorldLayout(SEED, id);
  const route = planTrainRoute(
    scenario.playerSpawn, seedHashOf(SEED), tallFootprints(layout.baseColliders),
  );
  const convoy = scenario.zuIngress.mode === 'convoy';
  const landing = scenario.zuIngress.mode === 'landing';
  const slot = landing ? landingSlotPose(route, 0, 0, 0)
    : convoy ? convoySlotPose(route, 0, 0, 0) : platformSlotPose(route, 0, 0, 0);
  const yaw = faceCenterYaw(slot.x, slot.z);
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const eye = new THREE.Vector3(slot.x, 1.62, slot.z);
  const shoulder = eye.clone().addScaledVector(right, .75);
  const tps = shoulder.clone().addScaledVector(forward, -4.4);
  const lookTarget = shoulder.clone().addScaledVector(forward, 30);

  const { scene } = buildScene(SEED, id, null, 'low');
  // Transporte em dwell + estação: primeiro plano real do desembarque.
  // São excluídos da oclusão (o jogador acabou de sair deles; a câmera
  // tem noCamBlock p/ eles) — cenário que bloqueia conta.
  const dwellMeshes = new Set();
  const collect = (group) => group?.traverse((o) => { if (o.isMesh) dwellMeshes.add(o); });
  if (landing) {
    const ride = new LandingRide({
      scene, route, startAt: 16.9, worldId: id, operativeCount: 100, jumpSafeRadius: 365,
    });
    ride.departStep(0);
    collect(ride.group);
  } else if (convoy) {
    const ride = new ConvoyRide({
      scene, route, startAt: 16.9, worldId: id, operativeCount: 100, jumpSafeRadius: 365,
    });
    ride.departStep(0);
    collect(ride.group);
  } else {
    collect(new ZuStation({ scene, route, scenarioId: id }).group);
    const train = new TrainRide({ scene, route, startAt: 16.9, worldId: id });
    train.departStep(0);
    collect(train.group);
  }
  scene.updateMatrixWorld(true);

  const signature = scene.getObjectByName(cfg.signature);
  assert.ok(signature, `${id}: assinatura ${cfg.signature} presente no Low`);
  const bbox = new THREE.Box3().setFromObject(signature);
  const center = bbox.getCenter(new THREE.Vector3());
  const size = bbox.getSize(new THREE.Vector3());

  const cams = {};
  for (const [label, aspect] of [['portrait', 9 / 16], ['landscape', 16 / 9]]) {
    const cam = new THREE.PerspectiveCamera(62, aspect, .1, 1200);
    cam.position.copy(tps);
    cam.lookAt(lookTarget);
    cam.updateMatrixWorld(true);
    cams[label] = cam;
  }
  const inFrame = (point, cam) => {
    const ndc = point.clone().project(cam);
    return Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
  };
  const bboxIntersectsPortrait = (object) => {
    const b = new THREE.Box3().setFromObject(object);
    const corners = [];
    for (const x of [b.min.x, b.max.x]) {
      for (const y of [b.min.y, b.max.y]) {
        for (const z of [b.min.z, b.max.z]) {
          corners.push(new THREE.Vector3(x, y, z).project(cams.portrait));
        }
      }
    }
    return corners.some((c) => c.z < 1)
      && Math.min(...corners.map((c) => c.x)) <= 1
      && Math.max(...corners.map((c) => c.x)) >= -1
      && Math.min(...corners.map((c) => c.y)) <= 1
      && Math.max(...corners.map((c) => c.y)) >= -1;
  };

  const isBlocker = (object) => {
    if (!object.isMesh || !object.visible || dwellMeshes.has(object)) return false;
    let node = object;
    while (node) { if (node === signature) return false; node = node.parent; }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    return materials.some((m) => m && (!m.transparent || (m.opacity ?? 1) >= .85));
  };
  const blockerNames = [];
  for (const from of [eye, tps]) {
    for (const target of [center, new THREE.Vector3(center.x, bbox.max.y - .2, center.z)]) {
      const dir = target.clone().sub(from);
      const dist = dir.length();
      dir.normalize();
      const hits = new THREE.Raycaster(from, dir, .1, dist - .05)
        .intersectObjects(scene.children, true)
        .filter((hit) => isBlocker(hit.object));
      if (hits.length) blockerNames.push(hits[0].object.name || 'sem-nome');
    }
  }

  const offAxisTo = (from, target) => {
    const dir = target.clone().sub(from);
    dir.y = 0;
    dir.normalize();
    return Math.acos(Math.max(-1, Math.min(1, dir.dot(forward)))) * 180 / Math.PI;
  };
  const offAxis = (from) => offAxisTo(from, center);
  // Identidade secundária de Arukheea: fábrica de óleo de baleia (grupo da
  // vitrine) também dentro da marca de 15° do eixo do slot — resíduo
  // medido a 17,5° (olho) antes da correção at(70,18)→at(74,13).
  let factory = null;
  if (id === 'Arukheea') {
    const object = scene.getObjectByName('arukheea-vitrine-factory');
    assert.ok(object, 'Arukheea: fábrica da vitrine presente no Low');
    const fbox = new THREE.Box3().setFromObject(object);
    const fcenter = fbox.getCenter(new THREE.Vector3());
    factory = {
      offAxisEyeDeg: offAxisTo(eye, fcenter),
      offAxisTpsDeg: offAxisTo(tps, fcenter),
      slotDistanceM: Math.hypot(fcenter.x - slot.x, fcenter.z - slot.z),
      portraitCenterInFrame: inFrame(fcenter, cams.portrait),
    };
  }
  const top = new THREE.Vector3(center.x, bbox.max.y, center.z);
  const bottom = new THREE.Vector3(center.x, bbox.min.y, center.z);
  const palette = minPaletteDistance(scenario, SCENARIOS);
  const cuesInPortrait = cfg.cues
    .filter((name) => {
      const object = scene.getObjectByName(name);
      return object && bboxIntersectsPortrait(object);
    }).length;

  const metrics = {
    portraitCenterInFrame: inFrame(center, cams.portrait),
    landscapeCenterInFrame: inFrame(center, cams.landscape),
    offAxisTpsDeg: offAxis(tps),
    occlusionBlockers: blockerNames.length,
    angularHeightDeg: top.clone().sub(tps).angleTo(bottom.clone().sub(tps)) * 180 / Math.PI,
    slotDistanceM: Math.hypot(center.x - slot.x, center.z - slot.z),
    cuesInPortrait,
    paletteMinDistance: palette.distance,
  };
  return {
    metrics, blockerNames, size, palette, factory,
    ...scoreBlindFrame(metrics),
  };
}

for (const id of Object.keys(BLIND_TEST_WORLDS)) {
  test(`Fase 10 teste cego (instrumento): ${id} ≥${BLIND_TEST_PASS_SCORE} no primeiro quadro Low`, () => {
    const r = measureWorld(id);
    assert.ok(
      r.pass,
      `${id}: score ${r.score} (critérios ${JSON.stringify(r.criteria)}; `
      + `offAxisTPS ${r.metrics.offAxisTpsDeg.toFixed(1)}°, dist ${r.metrics.slotDistanceM.toFixed(1)} m, `
      + `altura angular ${r.metrics.angularHeightDeg.toFixed(1)}°, pistas ${r.metrics.cuesInPortrait}, `
      + `paleta mín ${r.metrics.paletteMinDistance.toFixed(0)} vs ${r.palette.nearest}, `
      + `bloqueadores ${r.blockerNames.join(', ') || 'nenhum'})`,
    );
  });
}

test('Fase 10 resíduos: Priadus estrutural 100 (zero oclusão) e fábrica de Arukheea ≤15° do eixo do slot', () => {
  const priadus = measureWorld('Priadus');
  assert.equal(priadus.metrics.occlusionBlockers, 0,
    `Priadus: bloqueadores ${priadus.blockerNames.join(', ') || 'nenhum'} (era 4 raios em troncos/dosséis)`);
  assert.equal(priadus.score, 100, `Priadus: score estrutural ${priadus.score} (era 80)`);
  const arukheea = measureWorld('Arukheea');
  assert.equal(arukheea.score, 100, `Arukheea: score estrutural ${arukheea.score}`);
  assert.ok(arukheea.factory.offAxisEyeDeg <= 15,
    `fábrica a ${arukheea.factory.offAxisEyeDeg.toFixed(1)}° do eixo (olho; era 17,5°)`);
  assert.ok(arukheea.factory.offAxisTpsDeg <= 15,
    `fábrica a ${arukheea.factory.offAxisTpsDeg.toFixed(1)}° do eixo (TPS; era 16,2°)`);
  assert.ok(arukheea.factory.portraitCenterInFrame,
    'fábrica: centro dentro do retrato 9:16');
});

test('Fase 10: régua é honesta — quadro vazio reprova, quadro perfeito fecha 100', () => {
  const empty = scoreBlindFrame({
    portraitCenterInFrame: false, landscapeCenterInFrame: false, offAxisTpsDeg: 40,
    occlusionBlockers: 2, angularHeightDeg: 2, slotDistanceM: 200,
    cuesInPortrait: 0, paletteMinDistance: 10,
  });
  assert.equal(empty.score, 0);
  assert.equal(empty.pass, false);
  const perfect = scoreBlindFrame({
    portraitCenterInFrame: true, landscapeCenterInFrame: true, offAxisTpsDeg: 5,
    occlusionBlockers: 0, angularHeightDeg: 15, slotDistanceM: 50,
    cuesInPortrait: 3, paletteMinDistance: 100,
  });
  assert.equal(perfect.score, 100);
  assert.equal(perfect.pass, true);
});
