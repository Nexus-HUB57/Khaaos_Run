// Khaaos Run — Fase 9a — O ZU POR DENTRO: bancos corridos militares,
// revestimento do interior e EVENTO ALEATÓRIO do Zu por ring.
//
// Fonte única: src/shared/zuInterior.js (FUNÇÃO PURA — determinístico por
// seed, MESMA gramática da SSOT zuTrain). A apresentação (trainRide3d.js)
// CONSUME; a autoridade (sim3d.js) sorteia e aplica o dano.
//
// Contratos pinados:
//   • SORTEIO: um evento por ring (acidente/incêndio/bomba), determinístico
//     por (seed, ringIndex), instante em [9500, 13500] ms (fase 'portas',
//     antes da chegada) — cliente e autoridade chegam ao MESMO evento;
//   • SOBREVIVÊNCIA: dano total ≤ 10 VL (de 100), só a bordo, DoT do
//     incêndio para ao sair do trem — nunca mata sozinho, nunca trava
//     portas/salto/desembarque/combate;
//   • BANCOS: 2 bancos corridos por vagão × 10 vagões = 100 lugares (zero
//     poltronas); passageiros só nos lugares ocupados do protocolo;
//   • REVESTIMENTO: lambril, faixas, nervuras, bagageiro e luz de emergência
//     no vagão da câmera, nas cores do tema do mundo (default CIGKV exato);
//   • EVENTO VISÍVEL: aviso (alarme + luz âmbar) 1,2 s antes, disparo com
//     luz do evento + fumaça/fogo + tremor + som por kind, HUD rotulado ZU.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ZU_INTERIOR, ZU_RING_EVENTS, ZU_RING_EVENT_KINDS,
  drawZuEvent, zuEventStateAt, zuEventTotalDamage,
  occupiedBenchSeats, benchAnchorOf, zuInteriorDressing, shade,
} from '../src/shared/zuInterior.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const W = ZU_TRAIN.WAGONS;
const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...DEFAULT_INPUT, ...input }, DT);
};
function makeScene() { return new THREE.Scene(); }
function collect(ride) {
  const meshes = [], instanced = [];
  ride.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}
// Lê a matriz de uma instância (posição/escala) de um InstancedMesh.
const _m4 = new THREE.Matrix4();
function instanceOf(im, i) {
  im.getMatrixAt(i, _m4);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  _m4.decompose(p, q, s);
  return { pos: p, scale: s };
}
function instanceColorHex(im, i) {
  const c = new THREE.Color();
  im.getColorAt(i, c);
  return c.getHex();
}
// Varredura determinística de seeds até achar uma que sorteie `kind`
// (opcionalmente com atMs ≤ maxAtMs — p/ o DoT terminar antes da parada do
// vagão 0 aos 16 s). O sorteio é uniforme: cada kind aparece em ~1/3 das seeds.
function seedForKind(kind, maxAtMs = Infinity) {
  for (let i = 0; i < 2000; i++) {
    const seed = `F9A-${i}`;
    const ev = drawZuEvent(seed);
    if (ev.kind === kind && ev.atMs <= maxAtMs) return seed;
  }
  throw new Error(`nenhuma seed sorteou ${kind} (atMs ≤ ${maxAtMs}) em 2000 tentativas`);
}
function makeAudio(calls) {
  return {
    trainRumble: (on, i) => calls.push(['rumble', on, i]),
    railClack: (i) => calls.push(['clack', i]),
    trainWhistle: () => calls.push(['whistle']),
    door: (...a) => calls.push(['door', ...a]),
    brakeHiss: () => calls.push(['brake']),
    alarmSiren: (on) => calls.push(['alarm', on]),
    metalCrash: (d) => calls.push(['crash', d]),
    explosion: (d) => calls.push(['explosion', d]),
    tinnitus: (d) => calls.push(['tinnitus', d]),
    survival: (kind, on, o) => calls.push(['survival', kind, on]),
  };
}

// ---------- 1. SSOT: sorteio do evento ----------

test('F9a — sorteio: determinístico por (seed, ring), um evento por ring, instante na janela das portas', () => {
  const a = drawZuEvent('CIGKV-3D-01');
  const b = drawZuEvent('CIGKV-3D-01');
  assert.deepEqual(a, b, 'mesma seed + ring → mesmo evento (cliente = autoridade)');
  assert.ok(Object.isFrozen(a), 'evento congelado (contrato serializável)');
  assert.ok(ZU_RING_EVENT_KINDS.includes(a.kind), `kind ∈ {acidente, incêndio, bomba} (${a.kind})`);
  assert.ok(a.atMs >= 9500 && a.atMs <= 13500, `disparo na fase 'portas' (${a.atMs} ms)`);
  assert.equal(a.warnAtMs, a.atMs - ZU_INTERIOR.EVENT_WARN_LEAD_MS, 'aviso 1,2 s antes');
  assert.equal(a.warnAtMs >= 8000, true, 'aviso SÓ depois das portas abrirem (8000 ms)');
  assert.equal(a.ringIndex, 0, 'ring 0 = o ring da partida atual');
  // rings diferentes sorteiam de streams diferentes (o draw é por ring)
  const kinds = new Set();
  for (let r = 0; r < 12; r++) kinds.add(drawZuEvent('CIGKV-3D-01', r).kind);
  assert.ok(kinds.size >= 2, `rings variam o evento (${[...kinds]})`);
  // os 3 kinds são alcançáveis (varredura de seeds — o sorteio não é fixo)
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(drawZuEvent(`F9A-scan-${i}`).kind);
  assert.deepEqual([...seen].sort(), ['acidente', 'bomba', 'incendio'], 'os 3 eventos ocorrem');
});

test('F9a — sobrevivência: dano total ≤ 10 VL em TODOS os kinds (o evento nunca mata sozinho)', () => {
  for (const kind of ZU_RING_EVENT_KINDS) {
    const def = ZU_RING_EVENTS[kind];
    const total = zuEventTotalDamage(def);
    assert.ok(total > 0 && total <= ZU_INTERIOR.EVENT_MAX_DAMAGE_VL, `${kind}: ${total} VL no total`);
  }
  assert.equal(zuEventTotalDamage(ZU_RING_EVENTS.acidente), 5, 'acidente: 5 VL instantâneos');
  assert.equal(zuEventTotalDamage(ZU_RING_EVENTS.incendio), 10, 'incêndio: 2 VL/s × 5 s');
  assert.equal(zuEventTotalDamage(ZU_RING_EVENTS.bomba), 8, 'bomba: 8 VL instantâneos');
  assert.equal(zuEventTotalDamage(null), 0, 'sem evento → zero dano');
});

test('F9a — máquina de estados do evento: idle → warn (1,2 s) → active → done', () => {
  const ev = drawZuEvent('F9A-state');
  assert.equal(zuEventStateAt(ev, 0), 'idle');
  assert.equal(zuEventStateAt(ev, ev.warnAtMs - 1), 'idle');
  assert.equal(zuEventStateAt(ev, ev.warnAtMs), 'warn');
  assert.equal(zuEventStateAt(ev, ev.atMs - 1), 'warn');
  assert.equal(zuEventStateAt(ev, ev.atMs), 'active');
  assert.equal(zuEventStateAt(ev, ev.atMs + ev.visualMs - 1), 'active');
  assert.equal(zuEventStateAt(ev, ev.atMs + ev.visualMs), 'done');
  assert.equal(zuEventStateAt(ev, 999999), 'done');
  assert.equal(zuEventStateAt(null, 12000), 'idle', 'sem evento → idle sempre');
  assert.equal(zuEventStateAt({ kind: 'invalido' }, 12000), 'idle', 'kind inválido → idle');
  assert.equal(zuEventStateAt(ev, NaN), 'idle', 'elapsed inválido → idle (sem NaN)');
});

// ---------- 2. SSOT: bancos e revestimento ----------

test('F9a — lugares ocupados: alocação do protocolo (jogador + bots), teto de 100', () => {
  assert.deepEqual(occupiedBenchSeats(0), [], 'zero operativos → zero lugares');
  assert.deepEqual(occupiedBenchSeats(1), [{ index: 0, wagon: 0, seat: 0, sx: -6.2, sz: -1.05, face: 1 }], 'só o jogador (vagão 0, lugar 0)');
  // partida default (jogador + 12 bots): vagão 0 cheio + 3 no vagão 1
  const seats13 = occupiedBenchSeats(13);
  assert.equal(seats13.length, 13, '13 operativos → 13 lugares');
  assert.ok(seats13.slice(0, 10).every((s) => s.wagon === 0), 'vagão 0 com os 10 primeiros');
  assert.deepEqual(seats13.slice(10).map((s) => [s.wagon, s.seat]), [[1, 0], [1, 1], [1, 2]], 'bots 10–12 no vagão 1, lugares 0–2');
  // protocolo cheio: 100 lugares, 10 por vagão, sem repetição
  const seats100 = occupiedBenchSeats(100);
  assert.equal(seats100.length, 100, '100 operativos → 100 lugares');
  for (let w = 0; w < W; w++) assert.equal(seats100.filter((s) => s.wagon === w).length, 10, `vagão ${w} com 10 lugares`);
  assert.equal(new Set(seats100.map((s) => `${s.wagon}:${s.seat}`)).size, 100, 'lugares únicos (sem sobreposição)');
  assert.equal(occupiedBenchSeats(150).length, 100, 'acima de 100, o teto é o protocolo (não há 101º lugar)');
  // âncoras dentro do envelope do vagão (não atravessam paredes)
  for (const s of seats100) {
    const a = benchAnchorOf(s.seat);
    assert.ok(Math.abs(a.sx) <= 8 && Math.abs(a.sz) <= 1.6, `lugar ${s.seat} dentro do vagão`);
  }
});

test('F9a — revestimento: default CIGKV exato + tema injetado (#454) sem duplicar a SSOT de temas', () => {
  const d = zuInteriorDressing(null);
  assert.equal(d.worldId, 'CIGKV');
  assert.equal(d.light, 0xffd9a0, 'luz de cabine CIGKV (valor exato pré-Fase 9a)');
  assert.equal(d.playerMarker, 0xd99a2b, 'marcador do jogador = âmbar');
  assert.equal(d.accent, 0xd99a2b, 'acento = lituraria âmbar');
  assert.equal(d.benchMetal, 0x4a4f57, 'banco de aço militar (fixo ZU, não identidade de mundo)');
  assert.equal(d.panel, shade(0x8f97a3, 0.42), 'painel = carcaça escurecida (tinta descascada)');
  // tema no formato da #454 (valores arbitrários — o teste não importa o arquivo dela)
  const theme = {
    worldId: 'Barburhen', trainName: 'Vagão industrial',
    body: 0x111111, livery: 0x222222, stripe: 0x333333, seatPlayer: 0x444444,
    interiorLight: 0x555555, windowGlow: 0x666666,
    wear: 'ferrugem e musgo', windowView: 'cidade tomada por vegetação',
  };
  const t = zuInteriorDressing(theme);
  assert.equal(t.worldId, 'Barburhen');
  assert.equal(t.panel, shade(0x111111, 0.42), 'painel deriva do body do tema');
  assert.equal(t.accent, 0x222222, 'acento = livery do tema');
  assert.equal(t.stripe, 0x333333, 'stripe = stripe do tema');
  assert.equal(t.playerMarker, 0x444444, 'marcador = seatPlayer do tema');
  assert.equal(t.light, 0x555555, 'luz = interiorLight do tema');
  assert.equal(t.wear, 'ferrugem e musgo', 'desgaste do tema (errata por mundo)');
  assert.equal(t.windowView, 'cidade tomada por vegetação');
  // shade: puro, com clamp
  assert.equal(shade(0xffffff, 0.5), 0x808080, 'branco × 0,5 = cinza médio');
  assert.equal(shade(0x010203, 0), 0, 'fator 0 = preto');
  assert.equal(shade(0x808080, 2), 0xffffff, 'clamp no branco');
});

// ---------- 3. TrainRide: bancos em todos os vagões ----------

test('F9a — TrainRide: bancos corridos em TODOS os vagões (100 lugares) e passageiros por operativeCount', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.equal(ride._occupiedSeats.length, 10, 'default = 10 ocupados (vagão da câmera, como antes)');
  assert.ok(ride._occupiedSeats.every((s) => s.wagon === 0), 'default ocupa só o vagão 0');
  assert.equal(ride._seats.length, 100, '100 registros de lugar (protocolo 10×10)');
  // banco do ÚLTIMO vagão existe (não só o da câmera): base do vagão 9
  const m = new THREE.Matrix4();
  ride.group.traverse((o) => { if (o.isInstancedMesh && o.count === W * 2 && o.geometry?.parameters?.width === 10.6 && o.geometry?.parameters?.height === .12) ride._benchBaseIM = o; });
  assert.ok(ride._benchBaseIM, 'coletor de bases dos bancos');
  const pos = new THREE.Vector3();
  ride._benchBaseIM.getMatrixAt(18, m);
  m.decompose(pos, new THREE.Quaternion(), new THREE.Vector3());
  // tolerância 1e-4: a matriz da instância é Float32 (o valor puro é −160,6)
  assert.ok(Math.abs(pos.x - (-17.6 * 9 - 2.2)) < 1e-4, `base do vagão 9 em x=${pos.x.toFixed(1)} (último vagão tem banco)`);
  ride.dispose();

  // partida default (jogador + 12 bots): 13 passageiros, 3 no vagão 1
  const ride13 = new TrainRide({ scene: makeScene(), route: ROUTE, operativeCount: 13 });
  assert.equal(ride13._occupiedSeats.length, 13, '13 operativos → 13 passageiros');
  assert.deepEqual(ride13._occupiedSeats.slice(10).map((s) => [s.wagon, s.seat]), [[1, 0], [1, 1], [1, 2]], 'vagão 1 com 3 passageiros');
  // torso do lugar global 10 (vagão 1, lugar 0): no vagão 1, visível (escala 1)
  const m10 = new THREE.Matrix4();
  ride13._torsoIM.getMatrixAt(10, m10);
  const p10 = new THREE.Vector3(), sc10 = new THREE.Vector3();
  m10.decompose(p10, new THREE.Quaternion(), sc10);
  // tolerância 1e-4: a matriz da instância é Float32
  assert.ok(Math.abs(p10.x - (-17.6 + -6.2)) < 1e-4, `passageiro do vagão 1 no lugar certo (x=${p10.x.toFixed(1)})`);
  assert.ok(Math.abs(sc10.x - 1) < 1e-6, 'passageiro ocupado com escala 1 (visível)');
  // lugar vazio (global 13): escala 0 — invisível, sem custo por frame
  const m13 = new THREE.Matrix4();
  ride13._torsoIM.getMatrixAt(13, m13);
  const sc13 = new THREE.Vector3();
  m13.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc13);
  assert.ok(Math.abs(sc13.x) < 1e-9, 'lugar vazio com escala 0 (invisível)');
  ride13.dispose();

  // protocolo cheio: 100 passageiros
  const ride100 = new TrainRide({ scene: makeScene(), route: ROUTE, operativeCount: 100 });
  assert.equal(ride100._occupiedSeats.length, 100, '100 operativos → 100 passageiros');
  ride100.dispose();
});

test('F9a — TrainRide: revestimento no vagão da câmera nas cores do tema (default CIGKV)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  // revestimento = 1 InstancedMesh (caixa unitária, 9 instâncias — 1 draw
  // call, não 10 meshes): lambril (2) + faixas (3) + nervuras (3) + bagageiro
  const dressIM = ride._dressIM;
  assert.ok(dressIM.isInstancedMesh, 'revestimento é InstancedMesh (1 draw call)');
  assert.equal(dressIM.count, 9, '9 painéis de revestimento');
  const lam0 = instanceOf(dressIM, 0);
  assert.ok(Math.abs(lam0.pos.x - (-0.2)) < 1e-4 && Math.abs(lam0.pos.z - (-1.56)) < 1e-4, 'lambril na lateral −Z');
  assert.ok(Math.abs(lam0.scale.x - 15.6) < 1e-4 && Math.abs(lam0.scale.y - .5) < 1e-4, 'lambril 15,6×0,5 m');
  assert.equal(instanceColorHex(dressIM, 0), ride.dressing.panel, 'lambril = panel do tema (shade da carcaça)');
  const rack = instanceOf(dressIM, 8);
  assert.ok(Math.abs(rack.pos.x - (-2.2)) < 1e-4 && Math.abs(rack.scale.x - 12) < 1e-4, 'bagageiro 12 m sobre a fileira −Z');
  // luz de emergência do evento = barras de luz do teto (material próprio,
  // zero draw call nova — o LITWIN da locomotiva não é tocado)
  assert.equal(ride._cabLightBars.length, 2, '2 barras de luz no teto');
  assert.equal(ride._cabBarMat.emissive.getHex(), 0xffcf7a, 'barra de luz = windowGlow CIGKV');
  assert.equal(ride._cabLights.length, 2, '2 PointLights da cabine');
  assert.equal(ride._cabLights[0].color.getHex(), 0xffd9a0, 'luz da cabine = interiorLight CIGKV');
  // FX do evento = 2 InstancedMeshes (1 draw call cada), ocultos sem evento
  assert.ok(ride._smokeIM.isInstancedMesh && ride._smokeIM.count === 6, '6 bolsões de fumaça instanciados');
  assert.ok(ride._fireIM.isInstancedMesh && ride._fireIM.count === 3, '3 chamas instanciadas');
  for (let i = 0; i < 6; i++) assert.ok(instanceOf(ride._smokeIM, i).scale.x < .01, 'fumaça oculta sem evento');
  for (let i = 0; i < 3; i++) assert.ok(instanceOf(ride._fireIM, i).scale.x < .01, 'fogo oculto sem evento');
  ride.dispose();

  // tema injetado veste o interior (sem importar a #454)
  const theme = { worldId: 'Barburhen', body: 0x5c6b66, livery: 0x8c4a26, stripe: 0xb8d94a, seatPlayer: 0x8c4a26, interiorLight: 0xb8c4bd, windowGlow: 0xb8d94a, wear: 'ferrugem', windowView: 'x' };
  const rideT = new TrainRide({ scene: makeScene(), route: ROUTE, worldId: 'Barburhen', theme });
  assert.equal(rideT._cabLights[0].color.getHex(), 0xb8c4bd, 'luz da cabine = interiorLight do tema');
  assert.equal(rideT.dressing.accent, 0x8c4a26, 'acento = livery do tema');
  rideT.dispose();
});

// ---------- 4. TrainRide: evento visível e sonoro por kind ----------

for (const kind of ZU_RING_EVENT_KINDS) {
  test(`F9a — TrainRide: evento ${kind} — aviso, luz, fumaça/fogo, som e salto preservado`, () => {
    const seed = seedForKind(kind);
    const ev = drawZuEvent(seed);
    const calls = [];
    const audio = makeAudio(calls);
    const done = [];
    const ride = new TrainRide({ scene: makeScene(), route: ROUTE, audio, zuEvent: ev, onDone: (r) => done.push(r) });
    assert.equal(ride.eventState(), 'idle', 'sem viagem → idle');
    // antes do aviso: nada dispara
    ride.update((ev.warnAtMs - 100) / 1000);
    assert.equal(ride.eventState(), 'idle', 'antes do aviso → idle');
    assert.ok(!calls.some((c) => c[0] === 'alarm'), 'sem alarme antes do aviso');
    // aviso: alarme + luz âmbar piscando
    ride.update(200 / 1000);
    assert.equal(ride.eventState(), 'warn', 'aviso 1,2 s antes do disparo');
    assert.ok(calls.some((c) => c[0] === 'alarm' && c[1] === true), 'sirene de alarme LIGADA no aviso');
    assert.equal(ride._cabLights[0].color.getHex(), 0xffb020, 'luz da cabine pisca âmbar no aviso');
    assert.ok(ride.eventShake > 0, 'tremor leve no aviso');
    // disparo: som por kind + luz do evento + fumaça (+ fogo só com fogo)
    const before = calls.length;
    ride.update((ev.atMs + 500 - ride.elapsedMs) / 1000);
    assert.equal(ride.eventState(), 'active', 'disparo → active');
    assert.equal(ride._cabLights[0].color.getHex(), ev.light, 'luz da cabine = cor do evento');
    assert.ok(instanceOf(ride._smokeIM, 0).scale.x > 0.1, 'fumaça visível no disparo');
    if (ev.fire) assert.ok(instanceOf(ride._fireIM, 0).scale.x > 0.1, 'fogo visível (incêndio/bomba)');
    else for (let i = 0; i < 3; i++) assert.ok(instanceOf(ride._fireIM, i).scale.x < 0.01, 'acidente NÃO tem fogo');
    assert.ok(ride.eventShake >= ev.shake - 1e-9, 'tremor do evento na câmera');
    const fresh = calls.slice(before);
    if (kind === 'acidente') assert.ok(fresh.some((c) => c[0] === 'crash'), 'acidente: impacto metálico');
    if (kind === 'bomba') {
      assert.ok(fresh.some((c) => c[0] === 'explosion'), 'bomba: explosão');
      assert.ok(fresh.some((c) => c[0] === 'tinnitus'), 'bomba: tinnitus pós-explosão');
    }
    if (kind === 'incendio') assert.ok(fresh.some((c) => c[0] === 'survival' && c[1] === 'smoke' && c[2] === true), 'incêndio: camada de fumaça');
    // o salto segue liberado DURANTE o evento (o jogador pode escapar)
    const pose = ride.tryJump();
    assert.ok(pose, 'salto de porta liberado durante o evento');
    assert.equal(pose.y, ZU_TRAIN.JUMP_HEIGHT, 'pose do salto intacta no evento');
    // viagem completa: chegada encerra UMA vez e o alarme desliga
    for (let i = 0; i < 60 * 30 && !ride.done; i++) ride.update(1 / 60);
    assert.equal(ride.done, true, 'viagem encerra após o evento (sem softlock)');
    assert.deepEqual(done, ['arrived'], 'handover da chegada');
    assert.ok(calls.some((c) => c[0] === 'alarm' && c[1] === false), 'sirene DESLIGADA no fim');
    if (kind === 'incendio') assert.ok(calls.some((c) => c[0] === 'survival' && c[1] === 'smoke' && c[2] === false), 'fumaça desligada no fim');
    // pós-handover o trem segue (departStep) e o evento chega a 'done'
    for (let i = 0; i < 60 * 20 && ride.eventState() !== 'done'; i++) ride.departStep(1 / 60);
    assert.equal(ride.eventState(), 'done', 'evento termina (done) após a partida');
    ride.dispose();
  });
}

test('F9a — TrainRide: sem zuEvent (online sem autoridade do evento) — viagem limpa, zero alarme', () => {
  const calls = [];
  const audio = makeAudio(calls);
  const ride = new TrainRide({ scene: makeScene(), route: ROUTE, audio });
  for (let i = 0; i < 62 * 60; i++) ride.update(1 / 60);
  assert.equal(ride.eventState(), 'idle', 'sem evento → idle a viagem toda');
  // o teardown (end/dispose) desliga a sirene por best-effort mesmo sem evento
  // (alarmSiren(false) é no-op no GameAudio) — o que não pode haver é alarme
  // LIGADO, explosão ou impacto durante a viagem.
  assert.ok(!calls.some((c) => (c[0] === 'alarm' && c[1] === true) || c[0] === 'explosion' || c[0] === 'crash'), 'zero som de evento sem sorteio');
  for (let i = 0; i < 6; i++) assert.ok(instanceOf(ride._smokeIM, i).scale.x < .01, 'fumaça oculta a viagem toda');
  ride.dispose();
});

// ---------- 5. Sim: sorteio, disparo e dano leve ----------

test('F9a — sim: evento sorteado no start (zuIngress + snapshot) e determinístico por seed', () => {
  const sim = new KhaaosSim3D({ seed: 'F9A-sim-a', botCount: 12 });
  sim.start('belt');
  assert.ok(sim.zuEvent, 'evento sorteado no start');
  assert.ok(ZU_RING_EVENT_KINDS.includes(sim.zuEvent.kind), 'kind válido');
  const ingress = sim.events.find((e) => e.type === 'zuIngress');
  assert.ok(ingress.zuEvent, 'zuIngress anuncia o evento (a apresentação lê daqui)');
  assert.equal(ingress.zuEvent.kind, sim.zuEvent.kind, 'anúncio = sorteio');
  assert.equal(ingress.zuEvent.atMs, sim.zuEvent.atMs, 'instante anunciado = sorteado');
  assert.deepEqual(sim.snapshot().train.zuEvent, sim.zuEvent, 'snapshot expõe o evento (autoridade online)');
  // determinismo: mesma seed → mesmo evento; seed diferente varia
  const sim2 = new KhaaosSim3D({ seed: 'F9A-sim-a', botCount: 12 });
  sim2.start('belt');
  assert.deepEqual(sim2.zuEvent, sim.zuEvent, 'mesma seed → mesmo evento');
  const kinds = new Set();
  for (let i = 0; i < 30; i++) {
    const s = new KhaaosSim3D({ seed: `F9A-sim-${i}`, botCount: 2 });
    s.start('belt');
    kinds.add(s.zuEvent.kind);
  }
  assert.ok(kinds.size >= 2, 'seeds diferentes variam o evento');
});

for (const kind of ['acidente', 'bomba']) {
  test(`F9a — sim: evento ${kind} dispara com dano instantâneo EXATO (≤10 VL) e o jogo continua`, () => {
    const seed = seedForKind(kind);
    const ev = drawZuEvent(seed);
    const sim = new KhaaosSim3D({ seed, botCount: 12 });
    sim.start('belt');
    assert.equal(sim.player.life, 100, 'vida cheia no embarque');
    step(sim, (ev.atMs + 500) / 1000);
    const warn = sim.events.find((e) => e.type === 'zuEventWarn');
    const fired = sim.events.find((e) => e.type === 'zuEvent');
    assert.ok(warn, 'aviso emitido 1,2 s antes');
    assert.equal(warn.kind, kind, 'aviso com o kind sorteado');
    assert.ok(fired, 'disparo emitido no atMs');
    assert.equal(fired.kind, kind, 'disparo com o kind sorteado');
    assert.equal(fired.text, ev.text, 'texto do HUD = texto da SSOT');
    assert.ok(Math.abs(sim.player.life - (100 - ev.damageVL)) < 1e-9, `vida exata após o evento (${sim.player.life} = 100 − ${ev.damageVL})`);
    assert.ok(sim.player.alive, 'jogador VIVO após o evento (nunca mata sozinho)');
    assert.ok(sim.player.trainOnboard, 'jogador segue a bordo (sem softlock)');
    assert.equal(sim.combatLockedUntil, 31, 'desbloqueio de combate intacto (31 s)');
    assert.equal(sim.ring.pulse, 0, 'pulso do Ring não consumido pelo evento');
    // o jogador joga depois do evento: salto de porta funciona
    assert.equal(sim.doorJump(), true, 'salto liberado após o evento');
    assert.ok(sim.player.zuShieldT > 0, 'escudo de pouso concedido no salto');
  });
}

test('F9a — sim: incêndio é DoT (2 VL/s × 5 s), para ao sair do trem; saltar antes = zero dano', () => {
  const seed = seedForKind('incendio', 10500); // DoT termina antes da parada do vagão 0 (16 s)
  const ev = drawZuEvent(seed);
  const sim = new KhaaosSim3D({ seed, botCount: 12 });
  sim.start('belt');
  // antes do disparo (500 ms de folga — o passo de 1/30 s não cruza o atMs):
  // vida cheia
  step(sim, (ev.atMs - 500) / 1000);
  assert.ok(Math.abs(sim.player.life - 100) < 1e-9, 'zero dano antes do disparo');
  // +2 s de DoT: ~4 VL (o passo que cruza o atMs já aplica 1/30 s de DoT)
  step(sim, 2.5);
  assert.ok(sim.player.life < 97 && sim.player.life > 93, `DoT gradual (+2 s ≈ 96 VL, real ${sim.player.life.toFixed(2)})`);
  // DoT esgotado (atMs + 5 s, ainda antes da parada do vagão 0 aos 16 s):
  // exatamente 10 VL no total
  step(sim, 3);
  assert.ok(Math.abs(sim.player.life - 90) < 1e-6, `total do incêndio = 10 VL (vida ${sim.player.life})`);
  assert.ok(sim.player.alive && sim.player.trainOnboard, 'vivo e a bordo após o incêndio');
  assert.equal(sim.doorJump(), true, 'salto liberado após o incêndio');

  // counterplay: quem salta ANTES do disparo escapa ileso
  const sim2 = new KhaaosSim3D({ seed, botCount: 12 });
  sim2.start('belt');
  step(sim2, 9); // janela das portas, antes do disparo (atMs ≥ 9500)
  assert.equal(sim2.doorJump(), true, 'salto antes do evento');
  step(sim2, (ev.atMs + 8000) / 1000 - 9);
  assert.ok(Math.abs(sim2.player.life - 100) < 1e-9, 'fora do trem = zero dano do evento');
  assert.ok(sim2.player.alive, 'vivo após escapar do incêndio');
});
