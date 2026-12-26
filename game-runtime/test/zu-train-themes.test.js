// Fase 6 — TREM DO ZU POR MUNDO (identidade visual por mundo).
//
// Cobre: SSOT de temas (src/shared/zuTrainTheme.js — paleta P1 por mundo),
// TrainRide com worldId (só cor/luz — geometria, protocolo e orçamento
// intactos), ZuStation com scenarioId (antes aceito e ignorado) e a
// coerência do transporte por mundo. Decisão do Lucas (2026-12-09): trem
// nos 4 mundos — o modo portal sai; os temas da #454 passam a aparecer
// ao vivo fora do CIGKV (antes o portal carregava só a cor/rótulo).
//
// Contratos pinados:
//   • CIGKV default = aparência EXATA pré-Fase 6 (aço 0x8f97a3, âmbar
//     0xd99a2b, stripe ácido 0xffd75e, lugar 0 âmbar) — os testes F67/F68/F72
//     que pinavam a aparência única continuam verdes sem tocar neles.
//   • Zero mesh nova / zero draw call nova: contagens instanciadas e total
//     ≤ 147 idênticos ao ride default, em TODOS os mundos.
//   • Protocolo intacto: portas, salto, fases e chegada com tema ≠ CIGKV
//     comportam-se bit a bit como o default (zuTrain.js NÃO foi tocado).
//   • Cânone ZU preservado: fecho ciano 0x42d9de dos caixotes e pads ciano da
//     doca NÃO variam por mundo; ciano holowall 0x00e5ff é portal SÓ do CIGKV.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { ZuStation, ZU_STATION } from '../src/game3d/station3d.js';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { ZU_TRAIN, trainDoorJumpPose } from '../src/shared/zuTrain.js';
import { ZU_TRAIN_THEMES, ZU_TRAIN_THEME_IDS, resolveTrainTheme, themeHex } from '../src/shared/zuTrainTheme.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const W = ZU_TRAIN.WAGONS;
const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

function makeScene() { return new THREE.Scene(); }

function collect(ride) {
  const meshes = [], instanced = [];
  ride.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}

// ---------- 1. SSOT de temas ----------

test('F6 — temas: 5 mundos congelados, com estação/janela/portal por mundo', () => {
  assert.deepEqual(ZU_TRAIN_THEME_IDS.map((key) => ZU_TRAIN_THEMES[key].worldId).sort(), [...WORLDS].sort(), 'um tema por mundo');
  assert.ok(Object.isFrozen(ZU_TRAIN_THEMES), 'mapa congelado');
  for (const id of WORLDS) {
    const t = resolveTrainTheme(id);
    assert.ok(Object.isFrozen(t), `${id}: tema congelado`);
    assert.ok(Object.isFrozen(t.portal), `${id}: portal congelado`);
    assert.equal(t.worldId, id);
    for (const k of ['body', 'livery', 'stripe', 'seatPlayer', 'interiorLight', 'windowGlow', 'glass']) {
      assert.ok(Number.isInteger(t[k]) && t[k] >= 0 && t[k] <= 0xffffff, `${id}.${k} é hex válido`);
    }
    assert.ok(t.station && t.windowView && t.wear, `${id}: estação/janela/desgaste descritos`);
    assert.ok(t.portal.accentName && t.portal.label, `${id}: portal com nome e rótulo`);
    assert.ok(t.trainName, `${id}: nome do trem`);
  }
});

test('F6 — resolveTrainTheme: aliases como resolveScenario; desconhecido → CIGKV', () => {
  assert.equal(resolveTrainTheme('CIGKV').worldId, 'CIGKV');
  assert.equal(resolveTrainTheme('barburhen').worldId, 'Barburhen');
  assert.equal(resolveTrainTheme('w1').worldId, 'Barburhen');
  assert.equal(resolveTrainTheme('W2/C2').worldId, 'Priadus');
  assert.equal(resolveTrainTheme('ckesalth').worldId, 'Ckesalth');
  assert.equal(resolveTrainTheme('w4').worldId, 'Arukheea');
  assert.equal(resolveTrainTheme('w4/c4').worldId, 'Arukheea');
  assert.equal(resolveTrainTheme({ id: 'Priadus' }).worldId, 'Priadus');
  assert.equal(resolveTrainTheme('mundo-que-nao-existe').worldId, 'CIGKV', 'desconhecido → trem canônico');
  assert.equal(resolveTrainTheme(null).worldId, 'CIGKV');
  assert.equal(resolveTrainTheme(undefined).worldId, 'CIGKV');
  assert.equal(resolveTrainTheme('').worldId, 'CIGKV');
  assert.equal(themeHex(0x00e5ff), '#00e5ff');
  assert.equal(themeHex(0xb8d94a), '#b8d94a');
});

test('F6 — paleta P1: stripe/livery de cada mundo são as cores dominantes da P1', () => {
  // P1.1–P1.5, "5 cores dominantes (a aplicar)" — o stripe é o acento do
  // mundo e a lituraria é o material dominante de construção do trem.
  const p1 = {
    CIGKV: { livery: 0xd99a2b, stripe: 0xffd75e }, // âmbar do lugar + ácido Khaaos (pré-Fase 6)
    Barburhen: { livery: 0x8c4a26, stripe: 0xb8d94a }, // ferrugem + verde-ácido
    Priadus: { livery: 0x4a3220, stripe: 0x7a4a8c }, // mangue + violeta de esporo
    Ckesalth: { livery: 0x9a4a1a, stripe: 0xff6a00 }, // ferrugem de refinaria + laranja-chama
    Arukheea: { livery: 0x8a6a3a, stripe: 0xc22e12 }, // palha queimada + vermelho de óleo
  };
  for (const id of WORLDS) {
    const t = resolveTrainTheme(id);
    assert.equal(t.livery, p1[id].livery, `${id}: lituraria = cor P1`);
    assert.equal(t.stripe, p1[id].stripe, `${id}: stripe = acento P1`);
    assert.equal(t.seatPlayer, p1[id].livery, `${id}: lugar 0 = lituraria (regra do CIGKV)`);
  }
  // carcaça: cor dominante de fundo da P1 (Priadus clareado p/ legibilidade —
  // o #1E3A24 original é quase-preto; ver cabeçalho de zuTrainTheme.js).
  assert.equal(ZU_TRAIN_THEMES.CIGKV.body, 0x8f97a3, 'CIGKV: aço inox pré-Fase 6');
  assert.equal(ZU_TRAIN_THEMES.BARBURHEN.body, 0x5c6b66, 'Barburhen: cinza-verde de chuva');
  assert.equal(ZU_TRAIN_THEMES.PRIADUS.body, 0x2e4a33, 'Priadus: verde-pântano clareado p/ legibilidade');
  assert.ok(ZU_TRAIN_THEMES.PRIADUS.body > 0x1e3a24, 'Priadus: carcaça MAIS CLARA que o #1E3A24 da P1 (nunca quase-preto)');
  assert.equal(ZU_TRAIN_THEMES.CKESALTH.body, 0xe8d9a8, 'Ckesalth: areia pálida');
  assert.equal(ZU_TRAIN_THEMES.ARUKHEEA.body, 0x0e2a3a, 'Arukheea: azul-marinho');
});

test('F6 — distância mínima: nenhum mundo reutiliza a identidade de outro', () => {
  const bodies = WORLDS.map((id) => resolveTrainTheme(id).body);
  const stripes = WORLDS.map((id) => resolveTrainTheme(id).stripe);
  const portals = WORLDS.map((id) => resolveTrainTheme(id).portal.accent);
  assert.equal(new Set(bodies).size, 5, '5 carcaças distintas');
  assert.equal(new Set(stripes).size, 5, '5 stripes distintos');
  assert.equal(new Set(portals).size, 5, '5 acentos de portal distintos');
  assert.equal(new Set([...bodies, ...stripes]).size, 10, 'stripe de um mundo nunca é carcaça de outro');
  // portal = acento do mundo — exceto o CIGKV, onde o portal é o ciano
  // holowall (P1.1: o ciano é primária SÓ do CIGKV, nunca de outro mundo).
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const t = resolveTrainTheme(id);
    assert.equal(t.portal.accent, t.stripe, `${id}: portal = stripe do mundo`);
  }
  assert.equal(ZU_TRAIN_THEMES.CIGKV.portal.accent, 0x00e5ff, 'CIGKV: portal ciano holowall');
  assert.ok(!stripes.includes(0x00e5ff) && !bodies.includes(0x00e5ff), 'ciano NÃO aparece em nenhum outro mundo');
});

// ---------- 2. TrainRide por mundo ----------

test('F6 — default sem worldId é o CIGKV exato pré-Fase 6 (pins F67/F68 intactos)', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE });
  assert.equal(ride.worldId, 'CIGKV');
  assert.equal(ride.theme, ZU_TRAIN_THEMES.CIGKV, 'tema default = CIGKV');
  assert.equal(ride._mats.STEEL.color.getHex(), 0x8f97a3, 'carcaça inox');
  assert.equal(ride._mats.AMBER.color.getHex(), 0xd99a2b, 'lituraria âmbar');
  assert.equal(ride._mats.GLOW.emissive.getHex(), 0xffd75e, 'stripe ácido emissivo');
  assert.equal(ride._mats.LITWIN.emissive.getHex(), 0xffcf7a, 'luz de teto quente');
  assert.equal(ride._mats.GLASS.color.getHex(), 0x39606f, 'vidro');
  ride.dispose();
});

test('F6 — TrainRide veste o tema do mundo: carcaça, lituraria, stripe, vidro, luz e lugar 0', () => {
  for (const id of WORLDS) {
    const t = resolveTrainTheme(id);
    const ride = new TrainRide({ scene: makeScene(), route: ROUTE, worldId: id });
    assert.equal(ride.worldId, id, `${id}: worldId normalizado`);
    assert.equal(ride._mats.STEEL.color.getHex(), t.body, `${id}: carcaça`);
    assert.equal(ride._mats.AMBER.color.getHex(), t.livery, `${id}: lituraria/portas`);
    assert.equal(ride._mats.AMBER.emissive.getHex(), t.liveryEmissive, `${id}: lituraria emissiva`);
    assert.equal(ride._mats.GLOW.color.getHex(), t.stripe, `${id}: stripe`);
    assert.equal(ride._mats.GLOW.emissive.getHex(), t.stripe, `${id}: stripe emissivo`);
    assert.equal(ride._mats.GLASS.color.getHex(), t.glass, `${id}: vidro`);
    assert.equal(ride._mats.WINGLASS.emissive.getHex(), t.windowGlow, `${id}: janelas acesas`);
    assert.equal(ride._mats.LITWIN.emissive.getHex(), t.windowGlow, `${id}: luz de teto`);
    // luz REAL da cabine na cor do mundo
    const lights = [];
    ride.wagons[0].traverse((o) => { if (o.isPointLight) lights.push(o); });
    assert.equal(lights.length, 2, `${id}: 2 PointLights de cabine`);
    assert.ok(lights.every((l) => l.color.getHex() === t.interiorLight), `${id}: cabine na luz do mundo`);
    // lugar 0 (jogador) na lituraria do mundo — via buffer de instanceColor (F68)
    // Fase 9a: poltronas → bancos corridos; o coxim individual não existe
    // mais — a identidade do lugar vive no MARCADOR da borda do banco
    // (0.5 × 0.03 × 0.12), instância 0 = cor do jogador (seatPlayer).
    const { instanced } = collect(ride);
    const marker = instanced.find((im) =>
      im.geometry?.parameters?.width === 0.5 && im.geometry?.parameters?.height === 0.03 && im.geometry?.parameters?.depth === 0.12);
    assert.ok(marker?.instanceColor, `${id}: marcador do banco com instanceColor`);
    const arr = marker.instanceColor.array;
    const seat = new THREE.Color(t.seatPlayer);
    assert.ok(Math.abs(arr[0] - seat.r) < 1e-4 && Math.abs(arr[1] - seat.g) < 1e-4 && Math.abs(arr[2] - seat.b) < 1e-4,
      `${id}: lugar 0 na cor do mundo (0x${t.seatPlayer.toString(16)})`);
    // passageiros NÃO são tingidos pela carcaça: base neutra sempre.
    // Upgrade avatares (2026-12-14): tronco fundido de operativo, base
    // neutra clara fosca 0xa7aeb8 (não o aço metálico da carcaça).
    // Fase 9a: 1 torso por lugar do protocolo (100), não 1 por vagão (10).
    const torso = ride.collectors.torso;
    assert.equal(torso.count, W * ZU_TRAIN.WAGON_CAPACITY, `${id}: 100 torsos do protocolo`);
    assert.equal(torso.material.color.getHex(), 0xa7aeb8, `${id}: base neutra clara`);
    assert.ok(torso.material.metalness <= .1, `${id}: tronco fosco`);
    assert.ok(torso, `${id}: torso dos operativos com base neutra (colete por instanceColor)`);
    ride.dispose();
  }
});

test('F6 — variação é SÓ cor/luz: contagens e orçamento idênticos ao default em todo mundo', () => {
  const base = new TrainRide({ scene: makeScene(), route: ROUTE });
  const baseCounts = collect(base).instanced.map((im) => im.count).sort((a, b) => a - b);
  const baseTotal = collect(base).meshes.length + collect(base).instanced.length;
  assert.ok(baseTotal <= 147, `default ≤ 147 draw calls (${baseTotal})`);
  base.dispose();
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const ride = new TrainRide({ scene: makeScene(), route: ROUTE, worldId: id });
    const { meshes, instanced } = collect(ride);
    assert.deepEqual(instanced.map((im) => im.count).sort((a, b) => a - b), baseCounts, `${id}: contagens instanciadas idênticas ao CIGKV`);
    assert.equal(meshes.length + instanced.length, baseTotal, `${id}: total de draw calls idêntico ao CIGKV (${baseTotal})`);
    ride.dispose();
  }
});

test('F6 — protocolo intacto com tema: portas, salto e chegada em Priadus = SSOT', () => {
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE, worldId: 'Priadus' });
  const closedL = 1.2 + 3.0 / 4;
  ride.update((5000 - ride.elapsedMs) / 1000);
  assert.equal(ride.phase, 'em_rota', 'tema não muda a fase');
  assert.ok(Math.abs(ride.doorL.position.x - closedL) < 1e-9, 'fechada em em_rota');
  assert.equal(ride.tryJump(), null, 'sem salto antes da janela');
  ride.elapsedMs = 10_000;
  const pose = ride.tryJump();
  assert.ok(pose, 'salto liberado na janela');
  const ssot = trainDoorJumpPose(10_000, ROUTE);
  assert.ok(Math.abs(pose.x - ssot.x) < 1e-9 && Math.abs(pose.z - ssot.z) < 1e-9, 'pose = SSOT (paridade)');
  assert.equal(pose.y, ZU_TRAIN.JUMP_HEIGHT);
  // viagem completa: chegada encerra uma vez
  let done = [];
  const ride2 = new TrainRide({ scene: makeScene(), route: ROUTE, worldId: 'Arukheea', onDone: (r) => done.push(r) });
  ride2.update((ZU_TRAIN.ARRIVAL_MS + 900) / 1000);
  assert.equal(ride2.done, true, 'chegada encerra');
  assert.deepEqual(done, ['arrived']);
  ride.dispose(); ride2.dispose();
});

// ---------- 3. Estação por mundo ----------

test('F6 — ZuStation veste o tema do mundo; doca ciano NÃO varia (resgate ZU)', () => {
  for (const id of WORLDS) {
    const t = resolveTrainTheme(id);
    const station = new ZuStation({ scene: makeScene(), route: ROUTE, scenarioId: id });
    assert.equal(station.scenarioId, id, `${id}: scenarioId normalizado e USADO`);
    assert.equal(station.theme, t, `${id}: tema da estação`);
    assert.equal(station._bucket.edgeBand.material.color.getHex(), t.livery, `${id}: faixa de borda`);
    assert.equal(station._bucket.fasciaBand.material.color.getHex(), t.livery, `${id}: lituraria da marquise`);
    assert.equal(station._bucket.fasciaStripe.material.emissive.getHex(), t.stripe, `${id}: stripe da marquise`);
    assert.equal(station._bucket.col.material.color.getHex(), t.body, `${id}: colunas`);
    assert.equal(station._bucket.lampHead.material.emissive.getHex(), t.windowGlow, `${id}: luminárias`);
    assert.equal(station._bucket.dockPad.material.color.getHex(), 0x42d9de, `${id}: pads da doca SEGUEM ciano (resgate ZU)`);
    station.dispose();
  }
  // default sem scenarioId continua CIGKV exato
  const station = new ZuStation({ scene: makeScene(), route: ROUTE });
  assert.equal(station.scenarioId, 'CIGKV');
  assert.equal(station._bucket.fasciaStripe.material.emissive.getHex(), 0xffd75e, 'default: stripe ácido');
  station.dispose();
});

test('F6 — estação: geometria/zonas canônicas idênticas em todo mundo (só a cor muda)', () => {
  const ref = new ZuStation({ scene: makeScene(), route: ROUTE, scenarioId: 'CIGKV' });
  const refFacts = ref.facts();
  assert.equal(refFacts.drawCalls, ZU_STATION.DRAW_CALLS, '12 draw calls');
  for (const id of ['Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const station = new ZuStation({ scene: makeScene(), route: ROUTE, scenarioId: id });
    assert.deepEqual(station.facts(), refFacts, `${id}: facts() idênticos ao CIGKV (grade, corredor, doca)`);
    station.dispose();
  }
  ref.dispose();
});

// ---------- 4. Trem em Barburhen e Priadus (decisão 09-12): modo trem, tema próprio ----------

test('F6 — Barburhen e Priadus entram de trem (decisão 09-12) E o tema existe', () => {
  for (const id of ['Barburhen', 'Priadus']) {
    const sim = new KhaaosSim3D({ seed: 'ZU-F6-TRAIN', botCount: 0, scenarioId: id });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${id}: modo trem (portal aposentado)`);
    assert.equal(ingress.mode, 'train', `${id}: evento trem`);
    assert.equal(sim.trainT, 0, `${id}: viagem a bordo desde o start`);
    // a identidade do transporte agora aparece ao vivo no trem (antes só
    // a cor/rótulo do portal, que nunca tinha trem): portal tem cor/rótulo
    // próprios por mundo, e o trem veste livery/stripe do mundo.
    const t = resolveTrainTheme(id);
    assert.ok(t.portal.accent !== ZU_TRAIN_THEMES.CIGKV.portal.accent, `${id}: portal com acento próprio`);
    assert.ok(t.portal.label.length > 0, `${id}: portal com rótulo p/ o rádio`);
    assert.ok(t.livery !== ZU_TRAIN_THEMES.CIGKV.livery, `${id}: lituraria própria do trem`);
  }
  const cigkv = new KhaaosSim3D({ seed: 'ZU-F6-TRAIN', botCount: 0, scenarioId: 'CIGKV' });
  cigkv.start('belt');
  assert.equal(cigkv.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', 'CIGKV: modo trem intacto');
});

// Comboio — Ckesalth e Arukheea entram de caminhão (zu_convoy_v1), não de
// portal e não de trem: o tema do transporte existe (o comboio deriva dele).
test('F6 — Ckesalth entra de comboio, Arukheea de desembarque naval, E o tema existe', () => {
  for (const id of ['Ckesalth', 'Arukheea']) {
    const sim = new KhaaosSim3D({ seed: 'ZU-F6-CONVOY', botCount: 0, scenarioId: id });
    sim.start('belt');
    const ingress = sim.events.find((event) => event.type === 'zuIngress');
    assert.equal(sim.entryProtocol, 'ZU_VEHICLE_ENTRY_V1', `${id}: modo comboio`);
    assert.equal(ingress.mode, id === 'Arukheea' ? 'landing' : 'convoy', `${id}: evento do transporte`);
    assert.notEqual(sim.trainT, null, `${id}: relógio do transporte ativo`);
    // a identidade do transporte existe: o comboio veste o tema do mundo
    const t = resolveTrainTheme(id);
    assert.ok(t.portal.accent !== ZU_TRAIN_THEMES.CIGKV.portal.accent, `${id}: tema com acento próprio`);
    assert.ok(t.trainName.length > 0, `${id}: tema com nome p/ o rádio`);
  }
});
