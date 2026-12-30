// Comboio de caminhões de guerra — evento aleatório por ring (spec §7).
// O evento é o MESMO do trem (mesmo sorteio, mesmo stream, mesmos números:
// 1 de 4, janela 9,5–13,5 s, aviso 1,2 s antes, dano total ≤ 10 VL). Só a
// ENCENAÇÃO muda ("vagão"→"caminhão", "porta"→"lateral"). Paridade
// sim↔sala: mesma seed → mesmo evento, mesmo dano exato (sem soak de
// blindagem), e quem saltou antes escapa.
import test from 'node:test';
import assert from 'node:assert/strict';

import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { convoyEventOf, CONVOY_EVENT_TEXTS, truckStopMs } from '../src/shared/zuConvoy.js';
import { drawZuEvent } from '../src/shared/zuInterior.js';

const DT = 1 / 30;
const step = (sim, seconds, input = {}) => {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) sim.step(input, DT);
};

// procura uma seed cujo evento do ring 0 seja do tipo pedido (determinístico:
// o sorteio é função pura da seed — o laço sempre termina no mesmo ponto)
const seedForKind = (kind) => {
  for (let i = 0; i < 200; i += 1) {
    const seed = `ZU-CONVOY-EV-${kind}-${i}`;
    if (convoyEventOf(seed, 0).kind === kind) return seed;
  }
  throw new Error(`nenhuma seed para ${kind} em 200 tentativas`);
};

// ---------- 1. sorteio (paridade com o trem) ----------

test('evento: convoyEventOf = drawZuEvent em números — mesmo kind, instante e dano', () => {
  for (let i = 0; i < 12; i += 1) {
    const seed = `ZU-CONVOY-EV-PARITY-${i}`;
    for (const ring of [0, 1, 2]) {
      const convoy = convoyEventOf(seed, ring);
      const train = drawZuEvent(seed, ring);
      assert.equal(convoy.kind, train.kind, `${seed} ring ${ring}: mesmo tipo`);
      assert.equal(convoy.atMs, train.atMs, `${seed} ring ${ring}: mesmo instante`);
      assert.equal(convoy.warnAtMs, train.warnAtMs, `${seed} ring ${ring}: mesmo aviso`);
      assert.equal(convoy.totalDamageVL, train.totalDamageVL, `${seed} ring ${ring}: mesmo dano`);
      assert.equal(convoy.damageVL, train.damageVL);
      assert.equal(convoy.dotS, train.dotS);
      assert.equal(convoy.dotDps, train.dotDps);
    }
  }
});

test('evento: determinístico por seed+ring, sempre 1 de 4, dano ≤ 10 VL, janela 9,5–13,5 s', () => {
  const kinds = new Set();
  for (let i = 0; i < 24; i += 1) {
    const ev = convoyEventOf(`ZU-CONVOY-EV-DET-${i}`, 0);
    kinds.add(ev.kind);
    assert.ok(['acidente', 'incendio', 'bomba', 'gas'].includes(ev.kind), `tipo válido (${ev.kind})`);
    assert.ok(ev.atMs >= 9500 && ev.atMs <= 13500, `instante na janela (${ev.atMs} ms)`);
    assert.equal(ev.warnAtMs, ev.atMs - 1200, 'aviso 1,2 s antes do disparo');
    assert.ok(ev.totalDamageVL > 0 && ev.totalDamageVL <= 10, `dano total ≤ 10 VL (${ev.totalDamageVL})`);
    assert.deepEqual(convoyEventOf(`ZU-CONVOY-EV-DET-${i}`, 0), ev, 'mesma seed+ring → mesmo evento');
  }
  assert.equal(kinds.size, 4, 'os 4 tipos aparecem (sorteio varia por seed)');
  // ring diferente, seed igual → evento pode mudar (o stream inclui o ring)
  const a = convoyEventOf('ZU-CONVOY-EV-RING', 0);
  const b = convoyEventOf('ZU-CONVOY-EV-RING', 1);
  assert.ok(a.atMs !== b.atMs || a.kind !== b.kind || a.totalDamageVL !== b.totalDamageVL, 'o ring entra no sorteio');
});

test('evento: textos do comboio — "caminhão" e "lateral", sem "vagão" nem "porta"', () => {
  for (const kind of ['acidente', 'incendio', 'bomba', 'gas']) {
    const t = CONVOY_EVENT_TEXTS[kind];
    assert.ok(t.warnText.length > 0 && t.text.length > 0, `${kind}: aviso e texto existem`);
    assert.ok(!t.warnText.includes('vagão') && !t.text.includes('vagão'), `${kind}: sem "vagão"`);
    assert.ok(!t.warnText.includes('porta') && !t.text.includes('porta'), `${kind}: sem "porta"`);
    const ev = convoyEventOf(seedForKind(kind), 0);
    assert.equal(ev.warnText, CONVOY_EVENT_TEXTS[kind].warnText, `${kind}: aviso do comboio`);
    assert.equal(ev.text, CONVOY_EVENT_TEXTS[kind].text, `${kind}: texto do comboio`);
    // o rótulo curto é genérico (sem vocabulário de veículo) — herdado do trem
    assert.ok(!ev.label.includes('VAGÃO') && !ev.label.includes('TREM'), `${kind}: rótulo sem vocabulário do trem`);
  }
  const inc = convoyEventOf(seedForKind('incendio'), 0);
  assert.ok(inc.text.includes('cinto'), 'incêndio: counterplay é cinto, sem salto');
  assert.ok(!/salte|salto/.test(inc.text), 'incêndio: texto não manda saltar');
  assert.ok(inc.text.includes('traseiro'), 'incêndio: o fogo é no caminhão traseiro');
});

// ---------- 2. autoridade offline (sim3d) ----------

test('sim: evento dispara a bordo — aviso 1,2 s antes, dano exato ≤ 10 VL, só em quem está a bordo', () => {
  const seed = seedForKind('bomba'); // dano instantâneo, sem DoT
  const sim = new KhaaosSim3D({ seed, botCount: 2, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const ev = sim.zuEvent;
  assert.equal(ev.kind, 'bomba');
  const life0 = sim.player.life;
  const armor0 = sim.player.armor; // a blindagem NÃO absorve o evento (dano ambiental)
  step(sim, ev.warnAtMs / 1000 - 0.5);
  assert.equal(sim.zuEventWarned, false, 'antes do aviso: sem warn');
  step(sim, 0.6); // cruza o aviso
  assert.equal(sim.zuEventWarned, true, 'aviso emitido 1,2 s antes');
  assert.ok(sim.events.some((e) => e.type === 'zuEventWarn'), 'evento zuEventWarn no feed');
  assert.equal(sim.player.life, life0, 'o aviso não machuca');
  step(sim, (ev.atMs - ev.warnAtMs) / 1000 + 0.5); // cruza o disparo
  assert.equal(sim.zuEventFired, true, 'evento disparado');
  assert.ok(sim.events.some((e) => e.type === 'zuEvent'), 'evento zuEvent no feed');
  assert.equal(life0 - sim.player.life, ev.totalDamageVL, `dano exato do evento (${ev.totalDamageVL} VL, sem soak de blindagem)`);
  assert.equal(sim.player.armor, armor0, 'a blindagem NÃO absorve o evento (dano ambiental — valor intacto)');
});

test('sim: sem salto controlado — cinto no aviso zera o dano do incidente', () => {
  const seed = seedForKind('bomba');
  const sim = new KhaaosSim3D({ seed, botCount: 0, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const ev = sim.zuEvent;
  step(sim, ev.warnAtMs / 1000 + 0.1);
  assert.equal(sim.doorJump(), false, 'salto controlado abolido (Lucas, 2026-12-29)');
  assert.equal(sim.zuCounterplay('belt'), true, 'cinto travado no aviso');
  const life0 = sim.player.life;
  step(sim, (ev.atMs + 1000) / 1000 - sim.trainT + 1);
  assert.equal(sim.zuEventFired, true, 'o evento disparou');
  assert.equal(sim.player.life, life0, 'cinto zera o dano do evento');
  assert.equal(sim.player.trainOnboard, true, 'segue a bordo até a parada');
});

test('sim: incêndio é DoT a bordo; sem salto, desembarque só na parada', () => {
  const seed = seedForKind('incendio');
  const sim = new KhaaosSim3D({ seed, botCount: 0, scenarioId: 'Ckesalth' });
  sim.start('belt');
  const ev = sim.zuEvent;
  assert.equal(ev.kind, 'incendio');
  assert.equal(ev.dotS, 5);
  assert.equal(ev.dotDps, 2);
  step(sim, ev.atMs / 1000 + 0.5); // disparo + 0,5 s de DoT
  assert.equal(sim.zuEventFired, true);
  const partial = 100 - sim.player.life;
  assert.ok(partial > 0 && partial < ev.totalDamageVL, `DoT parcial após 0,5 s (${partial} VL de 10)`);
  assert.equal(sim.doorJump(), false, 'salto abolido mesmo no incêndio');
  step(sim, 6); // cruza a parada do caminhão 0 (16 s): DoT trunca no desembarque
  assert.equal(sim.player.trainOnboard, false, 'desembarcou na parada');
  const esperado = 100 - ev.dotDps * Math.min(ev.dotS, (truckStopMs(0) - ev.atMs) / 1000);
  assert.ok(Math.abs(sim.player.life - esperado) <= 2 * ev.dotDps * DT,
    `exposição só a bordo (vida ${sim.player.life}, esperado ~${esperado.toFixed(2)}, não 90)`);
  const lifePos = sim.player.life;
  step(sim, 2);
  assert.equal(sim.player.life, lifePos, 'DoT para no desembarque');
});

// ---------- 3. autoridade online (room3d) — paridade ----------

test('room: evento do comboio — mesmo dano exato da sim, só a bordo', () => {
  const seed = seedForKind('bomba');
  const room = new MatchRoom3D({ id: 'zu-convoy-ev-room', seed, capacity: 4, botFill: 2, scenarioId: 'Ckesalth' });
  room.addPlayer('human');
  room.start('human', 'belt');
  const ev = room.zuEvent;
  assert.equal(ev.kind, 'bomba');
  const realNow = Date.now;
  try {
    const FROZEN = realNow();
    Date.now = () => FROZEN;
    const human = room.humans.get('human');
    const life0 = human.life;
    room.trainStartedAtEpoch = FROZEN - (ev.warnAtMs - 500);
    room.tick(1 / 20);
    assert.equal(room.zuEventWarned, false, 'antes do aviso: sem warn');
    assert.equal(human.life, life0, 'antes do aviso: sem dano');
    room.trainStartedAtEpoch = FROZEN - (ev.warnAtMs + 100);
    room.tick(1 / 20);
    assert.equal(room.zuEventWarned, true, 'aviso emitido na sala');
    assert.equal(human.life, life0, 'o aviso não machuca');
    room.trainStartedAtEpoch = FROZEN - (ev.atMs + 100);
    room.tick(1 / 20);
    assert.equal(room.zuEventFired, true, 'evento disparado na sala');
    assert.equal(life0 - human.life, ev.totalDamageVL, `dano exato na sala (${ev.totalDamageVL} VL — paridade com a sim)`);
    assert.ok(room.drainEvents('human').some((e) => e.type === 'zuEvent'), 'evento zuEvent chega ao cliente');
  } finally {
    Date.now = realNow;
  }
});

test('room: quem saltou antes do evento escapa (paridade com a sim)', () => {
  const seed = seedForKind('bomba');
  const room = new MatchRoom3D({ id: 'zu-convoy-ev-room2', seed, capacity: 4, botFill: 2, scenarioId: 'Ckesalth' });
  room.addPlayer('human');
  room.start('human', 'belt');
  const ev = room.zuEvent;
  const realNow = Date.now;
  try {
    const FROZEN = realNow();
    Date.now = () => FROZEN;
    room.trainStartedAtEpoch = FROZEN - 9000;
    assert.equal(room.doorJump('human'), false, 'salto controlado abolido na autoridade');
    const human = room.humans.get('human');
    human.zuBelt = true; // cinto travado no aviso
    const life0 = human.life;
    room.trainStartedAtEpoch = FROZEN - (ev.atMs + 100);
    room.tick(1 / 20);
    assert.equal(room.zuEventFired, true, 'o evento disparou');
    assert.equal(human.life, life0, 'cinto zera o dano do evento');
  } finally {
    Date.now = realNow;
  }
});
