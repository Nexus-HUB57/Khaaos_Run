// Desembarque naval de Arukheea (Lucas 2026-12-26): frota 10×10, rampa
// de proa, evento do Zu no mar, salto pra água rasa, elenco 9+10,
// kamikaze/terror/ondas/rasante na spec live action (spec_only) e
// aposentadoria de caminhões/ponte SÓ em Arukheea (Ckesalth intacto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ZU_LANDING, LAST_CRAFT_STOP_MS, craftOfIndex, craftSeatOfIndex,
  craftStopMs, craftJumpWindowOpen, landingDoorWindowOpen, craftPoseAt,
  craftBeachPoint, rampAngleAt, rampDown, safeLandingJumpPose,
  landingSlotPose, occupiedCraftSeats, landingEventOf, landingEyeLocal,
  PLAYER_CRAFT_CAST, RIVAL_CRAFT_CAST, LANDING_CATALOG,
  LANDING_CAST_REMAINING, LANDING_LIVE_ACTION_SPEC, APACHE_FLYBY,
  apacheFlybyPoseAt, zuLandingAnnouncement, ringCountdownSAt,
} from '../src/shared/zuLanding.js';
import { drawZuEvent } from '../src/shared/zuInterior.js';
import { resolveScenario } from '../src/game3d/scenarios.js';
import { LandingRide } from '../src/game3d/landingRide3d.js';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';

const ROUTE = { x0: -374, z0: -134, x1: -224, z1: -134 }; // spawn Arukheea, rota 150 m

test('landing: Arukheea é landing-craft/landing, Ckesalth segue convoy/truck', () => {
  const ar = resolveScenario('Arukheea').zuIngress;
  assert.equal(ar.mode, 'landing');
  assert.equal(ar.vehicle, 'landing-craft');
  const ck = resolveScenario('Ckesalth').zuIngress;
  assert.equal(ck.mode, 'convoy');
  assert.equal(ck.vehicle, 'truck');
});

test('landing: alocação 10×10 determinística, jogador na lancha 0', () => {
  assert.equal(ZU_LANDING.CRAFT * ZU_LANDING.CRAFT_CAPACITY, 100);
  assert.equal(craftOfIndex(0), 0);
  assert.equal(craftSeatOfIndex(0), 0);
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    const key = `${craftOfIndex(i)}:${craftSeatOfIndex(i)}`;
    assert.ok(!seen.has(key), `lugar repetido ${key}`);
    seen.add(key);
  }
  assert.equal(occupiedCraftSeats(100).length, 100);
  assert.equal(occupiedCraftSeats(10).filter((s) => s.craft === 0).length, 10);
});

test('landing: duas ondas — primeira encalha 16 s, última 35,8 s, relógio intacto', () => {
  assert.equal(craftStopMs(0), 16000);
  assert.equal(LAST_CRAFT_STOP_MS, 35800);
  assert.ok(craftStopMs(4) < craftStopMs(5), 'onda 2 depois da onda 1');
  for (let c = 1; c < 10; c++) assert.ok(craftStopMs(c) > craftStopMs(c - 1));
  assert.equal(ZU_LANDING.DOOR_OPEN_MS, 8000);
  assert.equal(ZU_LANDING.COMBAT_UNLOCK_MS, 31000);
  assert.equal(ZU_LANDING.GRACE_S, 15);
  assert.equal(landingDoorWindowOpen(7999), false);
  assert.equal(landingDoorWindowOpen(8000), true);
  assert.equal(craftJumpWindowOpen(15999, 0), true);
  assert.equal(craftJumpWindowOpen(16000, 0), false, 'encalhou → rampa');
  // Lucas: proa abre → 15 s pro Ring; protocolo sem ataque em todos os mundos
  assert.equal(ZU_LANDING.RING_COUNTDOWN_S, 15);
  assert.equal(ringCountdownSAt(15999), null);
  assert.equal(ringCountdownSAt(16000), 15);
  assert.equal(ringCountdownSAt(31000), 0);
});

test('landing: pose pura encalha no leque, lancha 0 no setor de spawn', () => {
  const beach0 = craftBeachPoint(ROUTE, 0);
  assert.ok(Math.hypot(beach0.x - ROUTE.x1, beach0.z - ROUTE.z1) <= 7,
    'encalhe da lancha 0 no setor de spawn');
  const laterals = new Set();
  for (let c = 0; c < 10; c++) {
    const start = craftPoseAt(0, ROUTE, c);
    const end = craftPoseAt(craftStopMs(c), ROUTE, c);
    const beach = craftBeachPoint(ROUTE, c);
    assert.ok(Math.hypot(end.x - beach.x, end.z - beach.z) < 1e-6, `lancha ${c} encalha no leque`);
    assert.equal(end.beached, true);
    assert.equal(end.speedNorm, 0);
    assert.ok(Math.hypot(start.x - end.x, start.z - end.z) > 100, 'aproximação real');
    laterals.add(beach.lateralM);
  }
  assert.equal(laterals.size, 10, '10 setores de praia distintos');
});

test('landing: rampa só baixa depois do encalhe', () => {
  assert.equal(rampAngleAt(craftStopMs(0) - 1, 0), 0);
  assert.equal(rampAngleAt(craftStopMs(0), 0), 0);
  assert.ok(rampAngleAt(craftStopMs(0) + 600, 0) > 0);
  assert.equal(rampDown(craftStopMs(0) + ZU_LANDING.RAMP_LOWER_MS, 0), true);
  assert.equal(rampAngleAt(craftStopMs(9), 9), 0, 'última lancha ainda fechada no seu encalhe');
});

test('landing: grade de desembarque 100 slots sem sobreposição', () => {
  const pts = [];
  for (let c = 0; c < 10; c++) for (let s = 0; s < 10; s++) pts.push(landingSlotPose(ROUTE, c, s));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) >= 1.7,
      `slots ${i}/${j} sobrepostos`);
  }
});

test('landing: salto pra água rasa com vadeio, sem dano, dentro do anel', () => {
  for (const t of [8000, 11000, 15000]) {
    const jump = safeLandingJumpPose(t, ROUTE, 0, 365);
    assert.equal(jump.shallowWater, true);
    assert.ok(jump.wadeDepthM <= 0.5);
    assert.ok(jump.y <= 1.2, 'salto baixo da borda, não viaduto');
    assert.ok(jump.wadeTarget, 'vadeio até a areia definido');
    assert.ok(Math.hypot(jump.x, jump.z) <= 365, 'dentro da zona segura');
    assert.deepEqual([...jump.prevented], ['afogamento', 'colisao', 'atropelamento', 'queda']);
  }
});

test('landing: evento do ring = mesmo sorteio/números, encenação naval', () => {
  for (const seed of ['555', 'arukheea-1', 'x']) {
    for (let ring = 0; ring < 4; ring++) {
      const ev = landingEventOf(seed, ring);
      const base = drawZuEvent(seed, ring);
      assert.equal(ev.kind, base.kind);
      assert.equal(ev.atMs, base.atMs);
      assert.equal(ev.totalDamageVL, base.totalDamageVL);
      assert.ok(ev.totalDamageVL <= 10);
      assert.equal(ev.counterplay, base.counterplay);
      assert.ok(!/caminhão|carroceria|vagão/i.test(ev.text), `texto naval: ${ev.text}`);
    }
  }
});

test('landing: elenco 9+10 sem repetir, catálogo 33 fecha a conta', () => {
  assert.equal(PLAYER_CRAFT_CAST.length, 9);
  assert.equal(RIVAL_CRAFT_CAST.length, 10);
  const names = [...PLAYER_CRAFT_CAST, ...RIVAL_CRAFT_CAST].map((o) => o.name);
  assert.equal(new Set(names).size, 19, 'nenhum nome se repete entre barcos');
  const count = (cast, f) => cast.filter((o) => o.faction === f).length;
  assert.equal(count(PLAYER_CRAFT_CAST, 'military'), 4);
  assert.equal(count(RIVAL_CRAFT_CAST, 'military'), 4);
  assert.equal(8 + LANDING_CAST_REMAINING.military, LANDING_CATALOG.military);
  assert.equal(6 + LANDING_CAST_REMAINING.militia, LANDING_CATALOG.militia);
  assert.equal(5 + LANDING_CAST_REMAINING.gang, LANDING_CATALOG.gang);
  assert.equal(19 + LANDING_CAST_REMAINING.count, LANDING_CATALOG.total);
});

test('landing: spec live action spec_only com beats de Lucas na ordem', () => {
  const spec = LANDING_LIVE_ACTION_SPEC;
  assert.equal(spec.status, 'spec_only');
  assert.equal(spec.enabled, false);
  assert.equal(spec.videoApproved, false);
  assert.equal(spec.audioApproved, false);
  assert.equal(spec.durationMs, 15000, 'live action de 15 s (Lucas 2026-12-26)');
  assert.deepEqual(spec.beats.map((b) => b.id), [
    'alto-mar-ondas', 'provocacao', 'terror', 'kamikaze-recife',
    'encalhe-zu', 'rampa-comando', 'rasante-apache', 'algo-errado',
  ]);
  assert.match(spec.beats.at(-1).text, /algo errado/i);
  assert.match(spec.beats.at(-1).text, /câmera treme/);
  assert.match(spec.cutMatch, /persistentes/);
  assert.match(spec.cutMatch, /15 s/);
  const all = spec.beats.map((b) => b.text).join(' ');
  assert.match(all, /ondas gigantes/);
  assert.match(all, /terror/);
  assert.match(all, /recife/);
  assert.match(all, /explode/);
  assert.match(all, /sem gore/i);
  assert.match(all, /Go Go Go\.\.\. Run/);
  assert.match(all, /Apache/);
  assert.match(spec.pointOfView, /primeira pessoa/);
  assert.match(spec.pointOfView, /gotas de água salgada/);
});

test('landing: rasante do Apache determinístico e não interativo', () => {
  assert.equal(APACHE_FLYBY.interactive, false);
  assert.equal(APACHE_FLYBY.damage, 0);
  assert.equal(APACHE_FLYBY.collider, false);
  assert.equal(APACHE_FLYBY.revealsEnemies, false);
  assert.equal(APACHE_FLYBY.triggersExtraction, false);
  assert.equal(apacheFlybyPoseAt(0, ROUTE), null);
  const mid = apacheFlybyPoseAt(craftStopMs(0) + 4500, ROUTE, { x: 212, z: -212 });
  assert.ok(mid && mid.y > 20 && mid.interactive === false);
  assert.equal(apacheFlybyPoseAt(craftStopMs(0) + 60000, ROUTE), null);
});

test('landing: anúncio zu_landing_v1 e olho de primeira pessoa com ondas', () => {
  const ann = zuLandingAnnouncement(1000);
  assert.equal(ann.mode, 'landing');
  assert.equal(ann.protocol, 'zu_landing_v1');
  assert.equal(ann.craft, 10);
  assert.equal(ann.lastCraftStopMs, 35800);
  const eye = landingEyeLocal(5000, 0);
  assert.ok(eye.eye.y > 2 && eye.look.x > eye.eye.x, 'olho em pé olhando pra rampa');
});

function countTris(root) {
  let tris = 0, draws = 0;
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints) return;
    draws++;
    const geo = o.geometry;
    const idx = geo.index ? geo.index.count : geo.attributes.position.count;
    tris += (idx / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  return { tris: Math.round(tris), draws };
}

test('landing: frota sem caminhão/ponte e tris financiados pela aposentadoria', () => {
  const scene = new THREE.Scene();
  const ride = new LandingRide({ scene, route: ROUTE, operativeCount: 100 });
  const names = [];
  scene.traverse((o) => names.push(o.name));
  assert.ok(names.includes('landing-hull'));
  assert.ok(names.includes('landing-ramp'));
  assert.ok(!names.some((n) => /truck|bridge|ponte|caminh/i.test(n)), 'sem caminhão/ponte');
  const fleet = countTris(ride.group);
  ride.dispose();
  // Financiamento: o que sai (5 caminhões do comboio; a ponte já foi
  // removida do código) paga a frota — teto Low não afrouxa.
  const scene2 = new THREE.Scene();
  const convoy = new ConvoyRide({ scene: scene2, route: ROUTE, worldId: 'Ckesalth', operativeCount: 100 });
  const retired = countTris(scene2);
  convoy.dispose();
  assert.ok(fleet.tris <= retired.tris,
    `frota ${fleet.tris} tris ≤ aposentado ${retired.tris} tris`);
  assert.ok(fleet.draws <= 30, `draws da frota ${fleet.draws}`);
});

test('landing: ride avança, rampa baixa no encalhe e handover acontece', () => {
  const scene = new THREE.Scene();
  let done = null;
  const ride = new LandingRide({
    scene, route: ROUTE, operativeCount: 100, onDone: (r) => { done = r; },
  });
  assert.equal(ride.cameraMode, 'interior', 'primeira pessoa por padrão');
  for (let i = 0; i < 60 * 20 && !ride.done; i++) ride.update(1 / 60);
  assert.equal(done, 'arrived');
  assert.ok(ride.elapsedMs >= craftStopMs(0));
  const cam = new THREE.PerspectiveCamera(70, 0.5, 0.1, 900);
  ride.cameraPose(cam, 'interior');
  assert.ok(Number.isFinite(cam.position.x + cam.position.y + cam.position.z));
  ride.cameraPose(cam, 'cinema');
  assert.ok(Number.isFinite(cam.position.x));
  ride.dispose();
});
