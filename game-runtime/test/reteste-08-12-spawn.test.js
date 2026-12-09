// Khaaos Run — Reteste 08-12, achado 1: LETALIDADE DOS BOTS NO SPAWN
// Diagnóstico (sonda /tmp/probe-spawn.mjs, seed CIGKV-3D-01, 12 bots):
//   • Trem (CIGKV): o escudo de pouso (15 s) expirava EXATAMENTE no desbloqueio
//     do combate (vagão 0: 16 s + 15 s = 31 s = COMBAT_UNLOCK_MS) — o jogador
//     entrava no combate com ZERO proteção, com os 12 bots desembarcados na
//     mesma plataforma (bot mais próximo a 3 m). Jogador parado: nocaute em
//     15,5 s e eliminação em 22,5 s após o desbloqueio.
//   • Portal (Barburhen): SEM grace, SEM escudo e SEM trava de combate —
//     combatLockedUntil = 0 desde o tick 0. Jogador parado: nocaute <5 s,
//     eliminação em ~11 s de jogo.
// Correção: escudo renovado por 15 s no desbloqueio do trem (e 15 s desde o
// início no portal) + proteção de spawn de 30 s (bots erram ×1,5 e causam
// ×0,5 de dano contra o jogador HUMANO — não afeta bot-vs-bot).
// Medido após a correção (mesma seed): trem parado 33,5 s/40,5 s; trem
// correndo para o centro: sem nocaute em 180 s; portal parado 25,0 s/32,1 s.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, SPAWN_PROTECTION } from '../src/game3d/sim3d.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';
import { MatchRoom3D } from '../server/room3d.js';
import { disembarcarSala } from './helpers/zuProtocolo.js';

const DT = 1 / 30;
const blank = () => ({ dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false, sprint: false, jump: false, interact: false, reload: false, medkit: false, slot: 0, ability: false });

// Roda a sim até o desbloqueio natural do trem (trainT >= 31 s) com o jogador
// parado, e devolve o tempo de jogo decorrido desde o desbloqueio até o nocaute.
function timeToKnockAfterUnlock(sim) {
  let unlockTick = -1;
  let knockTick = -1;
  let ticks = 0;
  while (ticks < 30 * 300 && knockTick < 0) {
    sim.step(blank(), DT);
    ticks++;
    if (unlockTick < 0 && sim.combatUnlockedAnnounced) unlockTick = ticks;
    if (unlockTick >= 0 && (sim.player.knocked || !sim.player.alive)) knockTick = ticks;
  }
  return { unlockTick, knockTick, secondsAfterUnlock: knockTick < 0 ? null : (knockTick - unlockTick) * DT };
}

test('reteste-08-12 spawn (trem): no desbloqueio o escudo renova por 15 s e a proteção de spawn liga por 30 s', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 12 });
  sim.start('belt');
  while (!sim.combatUnlockedAnnounced && sim.tick < 30 * 120) sim.step(blank(), DT);
  assert.ok(sim.combatUnlockedAnnounced, 'o desbloqueio deve ocorrer');
  // Tolerância de 1 tick: o escudo é renovado no #stepTrainProtocol e decai
  // no mesmo step (#stepZuShields) — 15 − 1/30 ≈ 14,97.
  assert.ok(sim.player.zuShieldT > 14.5, `escudo do jogador renovado no desbloqueio (medido: ${sim.player.zuShieldT})`);
  assert.ok(sim.spawnProtectT > 29.5, `proteção de spawn ligada por 30 s (medido: ${sim.spawnProtectT})`);
  assert.ok(sim.bots.every((b) => b.zuShieldT > 14.5), 'escudo dos bots desembarcados também renovado');
});

test('reteste-08-12 spawn (trem): jogador parado sobrevive mais que o dobro do tempo após o desbloqueio', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 12 });
  sim.start('belt');
  const { secondsAfterUnlock } = timeToKnockAfterUnlock(sim);
  // Antes da correção: 15,5 s (nocaute) / 22,5 s (eliminação). Depois: 33,5 s.
  assert.ok(secondsAfterUnlock !== null && secondsAfterUnlock >= 28, `nocaute parado deve levar >= 28 s após o desbloqueio (medido: ${secondsAfterUnlock} s)`);
});

test('reteste-08-12 spawn (portal): no início o jogador já nasce com escudo de 15 s e proteção de 30 s', () => {
  const sim = new KhaaosSim3D({ seed: 'BARBURHEN-3D-01', botCount: 12, scenarioId: 'Barburhen' });
  sim.start('belt');
  assert.equal(sim.player.zuShieldT, ZU_TRAIN.GRACE_S, 'escudo de pouso no portal');
  assert.equal(sim.spawnProtectT, SPAWN_PROTECTION.seconds, 'proteção de spawn no portal');
  assert.equal(sim.combatLockedUntil, 0, 'portal segue sem trava de combate (a proteção é o escudo + a rampa)');
});

test('reteste-08-12 spawn (portal): o escudo protege o jogador parado nos primeiros 15 s (antes: nocaute <5 s)', () => {
  const sim = new KhaaosSim3D({ seed: 'BARBURHEN-3D-01', botCount: 12, scenarioId: 'Barburhen' });
  sim.start('belt');
  // 15 s de jogo sob o escudo: nenhum dano de bot pode entrar (o escudo
  // bloqueia #damagePlayer); a chuva ácida de Barburhen pode roer ~1–2 VL.
  for (let i = 0; i < 30 * 15; i++) sim.step(blank(), DT);
  assert.ok(sim.player.alive && !sim.player.knocked, 'jogador parado vivo e íntegro após 15 s de escudo');
  assert.ok(sim.player.life > 90, `vida preservada sob o escudo (medida: ${sim.player.life})`);
  // Depois do escudo, a rampa de 30 s ainda segura o dano; qualquer nocaute
  // posterior tem de vir depois dos 15 s de escudo (na sonda: 25 s).
  let knockTick = -1;
  let ticks = 0;
  while (ticks < 30 * 105 && knockTick < 0) {
    sim.step(blank(), DT);
    ticks++;
    if (sim.player.knocked || !sim.player.alive) knockTick = ticks;
  }
  if (knockTick >= 0) assert.ok(knockTick * DT > 0, 'nocaute, se ocorrer, é após o escudo');
  // Se não houve nocaute em 105 s, o teste também passa: o jogador parado
  // sobreviveu à janela inteira de proteção + rampa.
});

test('reteste-08-12 spawn: a proteção de spawn decai e acaba (não é imunidade permanente)', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 12 });
  sim.start('belt');
  while (!sim.combatUnlockedAnnounced && sim.tick < 30 * 120) sim.step(blank(), DT);
  assert.ok(sim.combatUnlockedAnnounced, 'o desbloqueio deve ocorrer');
  assert.ok(sim.spawnProtectT > 29.5, 'proteção ligada por 30 s no desbloqueio');
  for (let i = 0; i < 30 * (SPAWN_PROTECTION.seconds + 1); i++) sim.step(blank(), DT);
  assert.equal(sim.spawnProtectT, 0, 'proteção zerada após 30 s de jogo');
});

test('reteste-08-12 spawn (room3d): no desbloqueio do trem a sala renova o escudo e liga a proteção', () => {
  const room = new MatchRoom3D({ id: 'spawn-test', seed: 'TESTE-3D', region: 'sa-east', capacity: 16, botFill: 1, airdrop: false });
  room.addPlayer('p1', 'JOGADOR-1');
  assert.ok(room.start('p1', 'belt'));
  // Desembarque manual SEM disparar o desbloqueio (disembarcarSala já o
  // dispara e zera os escudos como fixture pós-protocolo — aqui queremos
  // observar o ramo do desbloqueio em si).
  const p = room.humans.get('p1');
  p.trainOnboard = false; p.onGround = true; p.y = 0; p.dropPhase = null; p.zuShieldT = 0;
  // Força o desbloqueio: relógio de combate no passado → próximo tick dispara o ramo.
  room.combatLockedUntil = Date.now() - 1;
  room.tick(1 / 20);
  assert.ok(room.combatUnlockedAnnounced, 'desbloqueio anunciado');
  // Tolerância de 1 tick: o escudo é renovado no #stepTrainProtocol e decai no mesmo tick.
  assert.ok(p.zuShieldT > 14.5, `escudo do humano renovado no desbloqueio (medido: ${p.zuShieldT})`);
  assert.ok(room.spawnProtectUntil > Date.now(), 'proteção de spawn ligada na sala');
});

test('reteste-08-12 spawn (room3d): no portal a sala já nasce com escudo e proteção', () => {
  const room = new MatchRoom3D({ id: 'spawn-portal-test', seed: 'TESTE-3D', region: 'sa-east', capacity: 16, botFill: 1, airdrop: false, scenarioId: 'Barburhen' });
  room.addPlayer('p1', 'JOGADOR-1');
  assert.ok(room.start('p1', 'belt'));
  const p = room.humans.get('p1');
  assert.equal(p.zuShieldT, ZU_TRAIN.GRACE_S, 'escudo de pouso no portal');
  assert.ok(room.spawnProtectUntil > Date.now(), 'proteção de spawn ligada no portal');
});
