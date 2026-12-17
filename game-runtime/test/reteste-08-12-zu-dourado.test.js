// Khaaos Run — Reteste 08-12, achado 3: FIGURA DOURADA NO ZU + ASSASSINO NÃO NOMEADO
// Diagnóstico:
//   • Figura dourada: QUARTO caminho de cabeça que a #460 não cobriu. A #460
//     corrigiu a cabeça canônica (heads3d.js), o proxy LOD (lod3d.js) e o
//     corpo GLB — mas o passageiro SENTADO do Zu (trainRide3d.js) usa uma
//     esfera instanciada (SphereGeometry .15) com o material OPERATIVE
//     (metal .82, rough .34) e instanceColor de pele (tons quentes
//     0xd9a06b/0x8a5a3b/0xe8b98a): pele quente sobre base metálica, sob o sol
//     forte do vagão, lê como ESFERA DOURADA; o torso recebe a cor do colete
//     (verde em alguns operativos → "corpo verde"). Os antebraços/mãos do
//     MESMO passageiro já usavam PEOPLE (metal .02, rough .75) — pele fosca
//     correta. Correção: cabeça passa para PEOPLE + calota de capacete escura
//     (DARK, mesmo elemento de leitura da #460) seguindo a matriz da cabeça.
//     Nota de rebase: a #462 reescreve este mesmo arquivo (bancos corridos,
//     passageiros em todos os vagões) e mantém o material OPERATIVE na cabeça
//     — ao rebasar, aplicar PEOPLE + capacete na linha nova dela.
//   • Assassino não nomeado: NÃO confirmado como bug de código na main atual
//     — o caminho #finalizeDeath → 'eliminated' { by, placement } →
//     enterSpectate → feed está correto. Hipóteses restantes: build defasado
//     servido pelo gcodegames.top (não verificável por código) ou feed
//     oculto/rolado no celular. Correção de robustez: o SEGUNDO emit
//     'eliminated' (fim de partida, sim3d) não carregava `by` nem `placement`
//     — agora carrega (paridade com #finalizeDeath) — e a barra do
//     espectador passa a nomear o assassino (antes só o feed o fazia).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { disembarcarSim } from './helpers/zuProtocolo.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const STEP = 1 / 30;
const idle = (yaw = 0, pitch = 0) => ({ ...DEFAULT_INPUT, yaw, pitch });

function findBucket(ride, radius, thetaLength = null) {
  let found = null;
  ride.group.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const p = o.geometry?.parameters;
    if (p?.radius === radius) {
      if (thetaLength !== null && Math.abs((p.thetaLength ?? 0) - thetaLength) > 1e-6) return;
      // P1.1: o tier herói tem o mesmo raio com 10 instâncias — o coletor
      // do protocolo (100 lugares) é o de maior contagem.
      if (!found || o.count > found.count) found = o;
      return;
    }
    // Reteste 10-12 — capacete fundido com a viseira (mergeGeometries): a
    // geometria não tem mais `parameters` de esfera — casa pela bounding box
    // da calota (x ±.165, topo y ≈ .165×1.18). Só vale p/ busca com
    // thetaLength (capacete); cabeça (r .15) e pelve (r .17, x ±.2125) caem
    // fora pela tolerância de 5 mm.
    if (thetaLength === null) return;
    o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (!bb) return;
    if (Math.abs(bb.max.x - radius) > 0.005) return;
    if (Math.abs(bb.max.y - radius * 1.18) > 0.005) return;
    if (!found || o.count > found.count) found = o; // P1.1: idem capacete herói (10)
  });
  return found;
}

test('reteste-08-12 dourado: a cabeça do passageiro do Zu é pele FOSCA (metal .02), não metal .82', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const head = findBucket(ride, 0.15);
  assert.ok(head, 'coletor instanciado da cabeça (esfera r .15) existe');
  assert.ok(head.material.metalness <= 0.05, `cabeça fosca (metalness ${head.material.metalness}, era .82)`);
  assert.ok(head.material.roughness >= 0.6, `cabeça fosca (roughness ${head.material.roughness})`);
  // Fase 9a — passageiros em TODOS os vagões (10 × 10 = 100 lugares): uma
  // cabeça por lugar do protocolo, não só do vagão da câmera.
  assert.equal(head.count, ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY, 'uma cabeça por lugar do protocolo (100)');
});

test('reteste-08-12 dourado: o passageiro do Zu tem CAPACETE escuro (calota seguindo a cabeça)', () => {
  const scene = new THREE.Scene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const helmet = findBucket(ride, 0.165, Math.PI / 2);
  assert.ok(helmet, 'coletor instanciado do capacete (calota r .165, meia-esfera) existe');
  assert.equal(helmet.count, ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY, 'um capacete por lugar do protocolo (100)');
  assert.ok(helmet.material.color.getHex() <= 0x333333, `capacete escuro (cor #${helmet.material.color.getHexString()})`);
});

test('reteste-08-12 assassino: TODOS os emits eliminated carregam by + placement (não só o de #finalizeDeath)', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 1 });
  sim.start('rush');
  assert.equal(disembarcarSim(sim), true, 'protocolo do trem cumprido');
  sim.world.colliders.length = 0;
  sim.doors.length = 0;
  sim.physicsWorld.colliders = sim.world.colliders;
  const p = sim.player, bot = sim.bots[0];
  p.x = 0; p.z = 100; p.y = 0; p.onGround = true; p.dropPhase = null; p.zuShieldT = 0;
  bot.x = 0; bot.z = 90; bot.y = 0; bot.onGround = true; bot.dropPhase = null;
  bot.trainOnboard = false; bot.zuShieldT = 0;
  bot.weapon = 'm4'; bot.slots[1] = 'm4';
  const events = [];
  for (let i = 0; i < 30 * 150 && !sim.over; i++) {
    sim.step(idle(), STEP);
    events.push(...sim.consumeEvents());
  }
  const eliminated = events.filter((e) => e.type === 'eliminated');
  assert.ok(eliminated.length >= 1, 'ao menos um eliminated emitido');
  for (const e of eliminated) {
    assert.equal(e.by, bot.id, `eliminated.by = assassino (${e.by})`);
    assert.equal(e.placement, 2, `eliminated.placement = #2 (${e.placement})`);
  }
});

test('reteste-08-12 assassino: a barra do espectador nomeia o assassino (não só o feed)', () => {
  const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const start = mainSrc.indexOf('enterSpectate(e)');
  assert.ok(start >= 0, 'enterSpectate existe');
  const block = mainSrc.slice(start, start + 2000);
  assert.ok(block.includes('showSpectator({'), 'enterSpectate chama showSpectator');
  assert.ok(block.includes('killer'), 'enterSpectate passa o assassino para showSpectator');
  const hudSrc = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
  const hstart = hudSrc.indexOf('showSpectator({');
  assert.ok(hstart >= 0, 'showSpectator existe');
  const hblock = hudSrc.slice(hstart, hstart + 800);
  assert.ok(hblock.includes('killer'), 'showSpectator recebe killer');
  assert.ok(hblock.includes('specKiller'), 'showSpectator renderiza o assassino na barra');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="specKiller"'), 'index.html tem o elemento #specKiller na barra do espectador');
});
