// Khaaos Run — Task 65: PARIDADE DA ZONA CANÔNICA NO SERVIDOR (room3d).
//
// Gap fechado nesta task: o servidor online (?online=1) usava o schedule
// LEGADO (pulsos de 45 s, raio 168−30×pulso, dano (4+1.4×pulso)) enquanto a
// sim offline já usava o cânon F61 (5 fases na duração de cada cenário, safeZone.js). Este teste
// trava a paridade servidor↔sim↔SSOT:
//   • room.zone === scheduleFor(scenario.id) (5 fases, nomes e dps oficiais);
//   • raio interpolado contínuo (smoothstep) dentro da fase;
//   • DPS OFICIAL por fase na danação de ring (sem multiplicador legado);
//   • deriva do centro por fase ao setor canônico (ringFinal);
//   • todas as salas usam tempo real do contrato, sem escala implícita por capacidade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchRoom3D } from '../server/room3d.js';
import { scheduleFor, phaseStateAt, arenaRadiusFor } from '../src/game3d/safeZone.js';
import { disembarcarSala } from './helpers/zuProtocolo.js';

const DT = 1 / 20;

const makeRoom = ({ scenarioId = 'CIGKV', capacity = 16, botFill = 2, squad = false } = {}) => {
  // botFill ≥ 2: com 1 humano e 0 bots a sala encerra no 1º tick (último vivo)
  const room = new MatchRoom3D({
    id: `zone-${scenarioId}-${Math.random().toString(36).slice(2, 7)}`,
    seed: 'ZONE-CANON', region: 'sa-east', capacity, botFill, airdrop: false, squad, scenarioId,
  });
  room.addPlayer('p1', 'PILOTO');
  return room;
};

test('zone canon: sala nasce no schedule OFICIAL do cenário', () => {
  for (const scenarioId of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) {
    const room = makeRoom({ scenarioId });
    const expected = scheduleFor(scenarioId);
    assert.equal(room.zone.length, 5, `${scenarioId}: 5 fases canônicas`);
    assert.deepEqual(room.zone, expected, `${scenarioId}: schedule 1:1 com safeZone.js`);
    assert.equal(room.ring.dps, expected[0].dps, 'dps inicial = oficial');
    assert.equal(room.ring.phaseName, expected[0].name, 'nome da fase inicial = canônico');
  }
});

test('zone canon: ring encolhe CONTINUAMENTE e cruza a fase 1 em 2160 s no CIGKV', () => {
  const room = makeRoom({ scenarioId: 'CIGKV' });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1');
  room.zoneElapsed = 2159.999; // cruza a fronteira da fase 1 (2160 s canônicos)
  room.tick(DT);
  assert.equal(room.ring.pulse, 2, 'fase 1 canônica = pulso 2');
  assert.equal(room.ring.phaseName, 'Compressão Alfa', 'nome canônico da fase 1 do CIGKV');
  assert.ok(room.ring.target < 380 && room.ring.target > 280, `alvo da fase 1 projetado da fração oficial (294.2) — achado ${room.ring.target.toFixed(1)}`);
  assert.ok(Math.abs(room.ring.target - arenaRadiusFor('CIGKV', 1)) < .01, 'raio-alvo = projeção da fração canônica');
  // encolhimento contínuo: amostra 30 s dentro da fase 1 — nenhum salto > 0.5 m/tick
  const radii = [];
  for (let i = 0; i < 600; i++) { room.tick(DT); radii.push(room.ring.radius); }
  let maxStep = 0;
  for (let i = 1; i < radii.length; i++) maxStep = Math.max(maxStep, radii[i - 1] - radii[i]);
  assert.ok(maxStep < 0.5, `sem saltos de raio (maior passo ${maxStep.toFixed(3)} m/tick)`);
  assert.ok(room.ring.radius < 380 && room.ring.radius > room.ring.target - 1e-6, 'raio entre a abertura e o alvo da fase');
});

test('zone canon: DPS OFICIAL por fase fere fora do anel (sem multiplicador legado)', () => {
  const room = makeRoom({ scenarioId: 'Ckesalth' }); // dps oficiais 2/4/8/15/30
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1');
  const p = room.humans.get('p1');
  p.x = 430; p.z = 0; // fora do anel inicial 5× (380) — Fase 12.3
  room.zoneElapsed = 0;
  const life0 = p.life;
  room.tick(DT); // fase 0 dps 2.0
  const dmg0 = life0 - p.life;
  assert.ok(Math.abs(dmg0 - 2 * DT) < 1e-9, `dps 2 oficial da fase 0 (achado ${dmg0.toFixed(4)}, esperado ${(2 * DT).toFixed(4)})`);
  assert.notEqual(dmg0, (4 + room.ring.pulse * 1.4) * DT, 'NÃO usa a fórmula legada (4+1.4×pulso)');
});

test('zone canon: centro do anel deriva em passos de fase ao setor canônico (ringFinal)', () => {
  const room = makeRoom({ scenarioId: 'Barburhen' }); // Fase 12.1: ringFinal = Parque Abandonado (-224, 212)
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1');
  room.zoneElapsed = 0.001;
  room.tick(DT);
  assert.equal(room.ring.pulse, 1, 'fase 0 = pulso 1');
  assert.ok(room.ring.x === 0, `fase 0: centro no início (achado ${room.ring.x})`);
  room.zoneElapsed = 106; // cruza para fase 1 (¼ do caminho)
  room.tick(DT);
  assert.equal(room.ring.pulse, 2);
  assert.ok(Math.abs(room.ring.x - (-224 * .25)) < 1e-9 && Math.abs(room.ring.z - 212 * .25) < 1e-9,
    'deriva ¼ para o Parque Abandonado no passo de fase');
});

test('zone canon: capacidade reduzida não altera as fases canônicas do CIGKV', () => {
  const room = new MatchRoom3D({ id: 'zone-optb', seed: 'ZONE-OPB', region: 'sa-east', capacity: 2, botFill: 0, airdrop: false, scenarioId: 'CIGKV' });
  room.addPlayer('p1', 'A'); room.addPlayer('p2', 'B');
  room.start('p1', 'belt');
  // Mesmo com dois jogadores e sem bots, a fase 0 termina apenas aos 2160 s.
  room.zoneElapsed = 2159;
  room.tick(DT);
  assert.equal(room.ring.pulse, 1, 'fase 0 permanece ativa antes de 2160 s');
  assert.equal(room.ring.phaseName, room.zone[0].name);
  room.zoneElapsed = 2160;
  room.tick(DT);
  assert.equal(room.ring.pulse, 2, 'fase 1 inicia aos 2160 s em qualquer capacidade');
});

test('zone canon: snapshot expõe phaseName/dps e o ringState do espectador traz nextPhaseIn canônico', () => {
  const room = makeRoom({ scenarioId: 'Arukheea' });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1');
  room.zoneElapsed = 0.001;
  room.tick(DT);
  const snap = room.snapshot('p1');
  assert.equal(snap.ring.phaseName, 'Maré Baixa 1', 'fase 0 canônica de Arukheea');
  assert.equal(snap.ring.dps, 2.5, 'dps oficial da fase 0');
  const spec = room.spectatorSnapshot?.() ?? {};
  if (spec.ringState) {
    assert.ok(spec.ringState.nextPhaseIn > 0 && spec.ringState.nextPhaseIn <= 105, 'nextPhaseIn dentro da fase inicial W4 de 105 s (ritmo aplicado)');
    assert.equal(spec.ringState.phaseName, 'Maré Baixa 1');
  }
});

test('zone canon: paridade contínua com phaseStateAt (raio do servidor = matemática do safeZone)', () => {
  const room = makeRoom({ scenarioId: 'Priadus' });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // protocolo do trem cumprido — combate liberado
  const schedule = scheduleFor('Priadus');
  // Decisão 09-12 — Priadus embarca no trem: SEM desembarcar, o combate fica
  // TRAVADO no grace do trem e o tick NÃO avança zoneElapsed — a amostra
  // caía em e − DT e, na borda da fase 1 (t=120.1), o raio errava 6e-5.
  // Desembarcado, o tick soma dt (combate liberado) e a compensação e − DT
  // amostra exatamente e (o estado da zona é aplicado 1:1 com phaseStateAt).
  for (const e of [0, 30, 104.9, 105.1, 200, 285.5, 360.9, 419, 500]) {
    // 3 vivos em Priadus = ritmo 1.85; compensa o avanço do tick.
    room.zoneElapsed = Math.max(0, e - DT * 1.85);
    room.tick(DT);
    const expected = phaseStateAt(schedule, e);
    assert.ok(Math.abs(room.ring.radius - expected.radius) < 1e-6, `t=${e}: raio servidor = safeZone (${room.ring.radius.toFixed(6)} vs ${expected.radius.toFixed(6)})`);
    assert.equal(room.ring.phaseName, expected.name);
    assert.equal(room.ring.dps, expected.dps);
  }
});
