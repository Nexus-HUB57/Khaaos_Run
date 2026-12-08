// Khaaos Run — Fase 7: squad com revive (DBNO), salas privadas com código de
// convite, balanceamento da letalidade dos bots e LOD de qualidade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KhaaosSim3D, DBNO, BOT_COMBAT, DEFAULT_INPUT, DROP_ENGAGEMENT,
  assignSquads, knockActor, reviveTargetFor, stepRevive, botAimError, botDamageScale, botTargetModifiers,
} from '../src/game3d/sim3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { makeInviteCode, normalizeInviteCode, findRoomByCode, chooseRoom } from '../server/matchmaking.js';
import { QUALITY_TIERS, resolveQuality, qualityTier } from '../src/game3d/quality3d.js';
import { scheduleFor } from '../src/game3d/safeZone.js'; // Task 65 — cânon de zona
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js'; // Task 53 — fixture do protocolo do trem

const STEP = 1 / 30;
const idle = (over = {}) => ({ ...DEFAULT_INPUT, ...over });

// Task 65 — helpers de zona no CÂNON (mesmo espírito do knockPlayer da sim):
// colapso determinístico = FASE DE TESTE com raio 0 (fere qualquer ator —
// radius/raio passam a ser comandados pelo schedule safeZone.js);
// restauração = schedule REAL do mundo (fase 0, raio 170, dps 1).
const COLLAPSE_PHASE = (dps = 20) => [{ index: 4, name: 'Colapso (teste)', radius: 0, radiusFrom: 0, dps, startAt: 0, endAt: 1e9 }];
const forceRingKill = (room, dps = 20) => { room.zone = COLLAPSE_PHASE(dps); room.zoneElapsed = 0; };
const restoreZone = (room) => { room.zone = scheduleFor(room.scenario.id); room.zoneElapsed = 0; };

// força um nocaute determinístico: anel pequeno + vida mínima
function knockPlayer(sim, { x = 100, z = 0 } = {}) {
  const p = sim.player;
  p.armor = 0;
  p.life = 0.001;
  // Fase 61 — o raio do anel é comandado pelo schedule canônico (safeZone.js).
  // Para forçar dano de zona legítimo: salta para a fase de COLAPSO (fase 4)
  // e posiciona o ator fora do raio; depois volta à fase 0 para o resto do
  // teste ficar DENTRO do anel (sem dano residual). Fase 12 — na escala 5× o
  // raio da fase 4 no CIGKV é 156,9 m (era 70,2 m), então (100, 0) ficou
  // DENTRO do anel e o nocaute não acontecia: o golpe usa (400, 0) e o ator
  // volta para (x, z) depois.
  sim.zoneElapsed = 480;
  p.x = 400;
  p.z = 0;
  sim.step(idle(), STEP);
  sim.zoneElapsed = 0;
  p.x = x;
  p.z = z;
  sim.consumeEvents();
  return p;
}

// ---------- helpers de DBNO ----------
test('fase7 dbno: assignSquads agrupa por ordem em grupos de 4', () => {
  const squads = assignSquads(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], 4);
  assert.equal(squads.a, 'sq-1');
  assert.equal(squads.d, 'sq-1');
  assert.equal(squads.e, 'sq-2');
  assert.equal(squads.h, 'sq-2');
  assert.equal(squads.i, 'sq-3');
});

test('fase7 dbno: knockActor aplica janela máxima de sete segundos em cada nocaute', () => {
  const a = { alive: true, life: -5, downedCount: 0, x: 0, z: 0 };
  knockActor(a, 'killer-1', 'body');
  assert.equal(a.knocked, true);
  assert.equal(a.alive, true);
  assert.equal(a.life, 0);
  assert.equal(a.downedCount, 1);
  assert.ok(Math.abs(a.knockT - DBNO.bleedOutSeconds) < 0.01, 'primeiro nocaute usa o tempo cheio');
  assert.equal(a.lastHitBy, 'killer-1');
  knockActor(a, 'killer-2', 'body'); // segundo nocaute (após revive hipotético)
  assert.ok(Math.abs(a.knockT - DBNO.bleedOutSeconds) < 0.01, 'cada janela preserva o prazo de sete segundos');
});

test('fase7 dbno: reviveTargetFor exige mesmo squad, caído e no alcance', () => {
  const reviver = { id: 'r', squad: 'sq-1', x: 0, z: 0 };
  const mate = { id: 'm', squad: 'sq-1', x: 1, z: 0, alive: true, knocked: true };
  const enemy = { id: 'e', squad: 'sq-2', x: 1, z: 0, alive: true, knocked: true };
  const far = { id: 'f', squad: 'sq-1', x: 30, z: 0, alive: true, knocked: true };
  const standing = { id: 's', squad: 'sq-1', x: 1, z: 0, alive: true, knocked: false };
  assert.equal(reviveTargetFor(reviver, [mate, enemy, far, standing])?.id, 'm');
  assert.equal(reviveTargetFor(reviver, [enemy]), null, 'inimigo não é revivido');
  assert.equal(reviveTargetFor(reviver, [far]), null, 'fora do alcance');
  assert.equal(reviveTargetFor(reviver, [standing]), null, 'de pé não precisa de revive');
});

test('fase7 dbno: stepRevive conclui com vida parcial e limpa o estado', () => {
  const t = { knocked: true, reviveProgress: 0, life: 0 };
  assert.equal(stepRevive(t, DBNO.reviveSeconds / 2), false);
  assert.equal(t.knocked, true);
  assert.equal(stepRevive(t, DBNO.reviveSeconds / 2 + 0.01), true);
  assert.equal(t.knocked, false);
  assert.equal(t.life, Math.round(100 * DBNO.reviveLifeFraction));
});

// ---------- balanceamento dos bots ----------
test('fase7 bots: erro de mira cresce com a distância e tem teto', () => {
  const close = botAimError(2);
  const mid = botAimError(30);
  const far = botAimError(200);
  assert.ok(close < mid && mid < far, 'monótono crescente');
  assert.ok(Math.abs(far - BOT_COMBAT.aimErrMax) < 1e-9, 'teto em aimErrMax');
  assert.ok(close >= BOT_COMBAT.aimErrBase - 1e-9);
});

test('fase7 bots: dano por distância decai de 0.55 até 0.34', () => {
  assert.ok(Math.abs(botDamageScale(2) - BOT_COMBAT.dmgScaleClose) < 1e-9);
  assert.ok(Math.abs(botDamageScale(100) - BOT_COMBAT.dmgScaleFar) < 1e-9);
  const mid = botDamageScale(40);
  assert.ok(mid > BOT_COMBAT.dmgScaleFar && mid < BOT_COMBAT.dmgScaleClose);
});

test('fase7 bots: tempo de reação impede tiro no tick de aquisição do alvo', () => {
  const s = new KhaaosSim3D({ seed: 'F7-REACT', botCount: 1, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const b = s.bots[0];
  b.x = s.player.x + 8; b.z = s.player.z; b.cooldown = 0;
  s.step(idle(), STEP);
  const fired = s.consumeEvents().some((e) => e.type === 'shot' && e.owner === b.id);
  assert.equal(fired, false, '1º tick de visão não dispara (reação 0.38-0.8s)');
});

// ---------- sim offline com squad ----------
test('fase7 sim: squads determinísticos com jogador liderando o sq-1', () => {
  const s = new KhaaosSim3D({ seed: 'F7-SQ', botCount: 12, squad: true, airdrop: false });
  assert.equal(s.player.squad, 'sq-1');
  const allies = s.bots.filter((b) => b.squad === 'sq-1');
  assert.equal(allies.length, 3, 'jogador + 3 aliados bots no sq-1');
  assert.ok(s.bots.every((b) => b.squad?.startsWith('sq-')));
});

test('fase7 sim: dano letal nocauteia em vez de eliminar (squad ativo)', () => {
  const s = new KhaaosSim3D({ seed: 'F7-KNOCK', botCount: 4, squad: true, spectate: true, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  assert.equal(p.knocked, true, 'caiu nocauteado');
  assert.equal(p.alive, true, 'ainda vivo (DBNO)');
  assert.ok(p.knockT > 0 && p.knockT <= DBNO.bleedOutSeconds);
});

test('fase7 sim: sem squad o dano letal inicia a janela de recuperação de sete segundos', () => {
  const s = new KhaaosSim3D({ seed: 'F7-LEGACY', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = s.player;
  p.armor = 0; p.life = 0.001;
  s.zoneElapsed = 480; // fase 4 (colapso): anel legítimo fora do ator (Fase 12 — raio 156,9 m no CIGKV; 100 m ficou dentro)
  p.x = 400; p.z = 0;
  s.step(idle(), STEP);
  s.zoneElapsed = 0;
  assert.equal(p.knocked, true, 'modo solo também entra em DBNO');
  assert.equal(p.alive, true, 'a run não termina antes do prazo');
  assert.ok(p.knockT > 0 && p.knockT <= 7);
  assert.equal(s.over, false);
});

test('fase7 sim: jogador caído pode se recuperar consumindo o próprio medkit', () => {
  const s = new KhaaosSim3D({ seed: 'F7-SELF-MEDKIT', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  p.inventory.medkit = 1;
  s.ring.radius = 170; s.ring.target = 170; s.ring.pulse = 0;
  s.step(idle({ medkit: true }), STEP);
  const events = s.consumeEvents();
  assert.equal(p.knocked, false);
  assert.equal(p.life, 30);
  assert.equal(p.inventory.medkit, 0);
  assert.ok(events.some((e) => e.type === 'revived' && e.isSelf && e.item === 'medkit'));
  assert.equal(s.over, false);
  // Fase 3 — janela de recuperação: o revivido não é derrubado de novo no
  // mesmo instante pelo mesmo bot (erro ×1.6, dano ×0.55 por 1,5 s).
  assert.ok(p.landGraceT > 0, 'janela de recuperação aberta');
  assert.equal(botTargetModifiers(p).dmgMult, DROP_ENGAGEMENT.graceDmgScale);
});

test('fase7 sim: aliado pode usar medkit no jogador caído sem squad', () => {
  const s = new KhaaosSim3D({ seed: 'F7-ALLY-SOLO-MED', botCount: 1, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const medic = s.player, downed = s.bots[0];
  medic.x = 60; medic.z = 60; medic.inventory.medkit = 1;
  downed.x = 61; downed.z = 60;
  knockActor(downed, null, 'body');
  s.ring.radius = 170; s.ring.target = 170; s.ring.pulse = 0;
  s.step(idle({ medkit: true }), STEP);
  const events = s.consumeEvents();
  assert.equal(downed.knocked, false);
  assert.equal(downed.life, 30);
  assert.equal(medic.inventory.medkit, 0);
  assert.ok(events.some((e) => e.type === 'revived' && e.target === downed.id && !e.isSelf));
});

test('fase7 sim: vencimento dos sete segundos confirma Game Over local', () => {
  const s = new KhaaosSim3D({ seed: 'F7-TIMEOUT', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  s.ring.radius = 170; s.ring.target = 170; s.ring.pulse = 0;
  assert.equal(s.over, false);
  for (let i = 0; i < Math.ceil(DBNO.bleedOutSeconds / STEP) + 2 && p.alive; i++) s.step(idle(), STEP);
  assert.equal(p.alive, false);
  assert.equal(s.over, true, 'Game Over só ocorre após a confirmação de eliminação');
  assert.ok(s.consumeEvents().some((e) => e.type === 'eliminated'));
});

test('fase7 sim: sangramento até o fim elimina com placement', () => {
  const s = new KhaaosSim3D({ seed: 'F7-BLEED', botCount: 4, squad: true, spectate: true, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  assert.equal(p.knocked, true);
  const frames = Math.ceil((DBNO.bleedOutSeconds + 2) / STEP);
  let eliminated = null;
  for (let i = 0; i < frames; i++) {
    s.step(idle(), STEP);
    const evs = s.consumeEvents();
    eliminated = evs.find((e) => e.type === 'eliminated');
    if (eliminated) break;
  }
  assert.ok(eliminated, 'bleed-out emite eliminated');
  assert.equal(p.alive, false);
  assert.ok(eliminated.placement >= 2, 'placement conta vivos restantes');
});

test('fase7 sim: aliado bot resgata e revive o jogador caído', () => {
  const s = new KhaaosSim3D({ seed: 'F7-RESCUE', botCount: 4, squad: true, spectate: true, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  assert.equal(p.knocked, true);
  // cenário controlado: jogador dentro do anel, aliado colado, inimigos longe
  s.ring.radius = 170; s.ring.target = 170; s.ring.pulse = 0;
  p.x = 60; p.z = 60;
  const ally = s.bots[0];
  ally.x = 61.5; ally.z = 60;
  ally.ai.state = 'patrol';
  ally.ai.waypoint = null;
  for (const b of s.bots) if (b !== ally) { b.x = -150; b.z = -150; }
  let revived = false;
  const frames = Math.ceil((DBNO.reviveSeconds + 2) / STEP);
  for (let i = 0; i < frames && p.knocked; i++) {
    s.step(idle(), STEP);
    if (s.consumeEvents().some((e) => e.type === 'revived')) revived = true;
  }
  assert.equal(revived, true, 'evento revived emitido');
  assert.equal(p.knocked, false);
  assert.equal(p.life, Math.round(100 * DBNO.reviveLifeFraction));
});

test('fase7 sim: caído rasteja devagar e não atira/coleta', () => {
  const s = new KhaaosSim3D({ seed: 'F7-CRAWL', botCount: 4, squad: true, spectate: true, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  assert.equal(p.knocked, true);
  s.ring.radius = 170; s.ring.pulse = 0;
  p.x = 60; p.z = 60;
  p.speed = 5.2;
  const x0 = p.x;
  for (let i = 0; i < 30; i++) s.step({ ...idle({ dy: -1 }), seq: i + 1 }, STEP); // tenta correr para frente
  const moved = Math.abs(p.x - x0);
  const maxCrawl = p.speed * DBNO.crawlSpeedMult * (30 * STEP) * 1.05;
  assert.ok(moved <= maxCrawl, `rastejo lento (${moved.toFixed(2)}m <= ${maxCrawl.toFixed(2)}m)`);
  // sem eventos de tiro mesmo segurando fire
  for (let i = 0; i < 10; i++) s.step({ ...idle({ fire: true }), seq: 100 + i }, STEP);
  assert.equal(s.consumeEvents().some((e) => e.type === 'shot'), false, 'caído não atira');
});

test('fase7 sim: dano adicional em caído não antecipa o prazo de sete segundos', () => {
  const s = new KhaaosSim3D({ seed: 'F7-FINISH', botCount: 4, squad: true, spectate: true, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = knockPlayer(s);
  assert.equal(p.knocked, true);
  const remainingBefore = p.knockT;
  // Dano letal repetido não confirma a eliminação nem reinicia o timer.
  // Fase 61 — dano de zona legítimo via colapso (fase 4), depois fase 0 de novo.
  s.zoneElapsed = 480;
  p.x = 100; p.z = 0;
  s.step(idle(), STEP);
  s.zoneElapsed = 0;
  assert.equal(p.alive, true, 'o jogador segue recuperável dentro da janela');
  assert.equal(p.knocked, true);
  assert.ok(p.knockT < remainingBefore, 'o deadline continua decrescendo');
  for (let i = 0; i < Math.ceil(DBNO.bleedOutSeconds / STEP) + 2 && p.alive; i++) s.step(idle(), STEP);
  assert.equal(p.alive, false, 'a eliminação só ocorre quando o prazo expira');
  assert.equal(p.knocked, false);
});

// ---------- room online: squads/DBNO ----------
test('fase7 room: sala squad agrupa humanos por ordem e bots em sqE', () => {
  const room = new MatchRoom3D({ id: 'r-sq', seed: 'F7R1', capacity: 16, botFill: 8, airdrop: false, squad: true });
  room.addPlayer('p1', 'A');
  room.addPlayer('p2', 'B');
  room.addPlayer('p3', 'C');
  room.addPlayer('p4', 'D');
  room.addPlayer('p5', 'E');
  assert.equal(room.humans.get('p1').squad, 'sq-1');
  assert.equal(room.humans.get('p4').squad, 'sq-1');
  assert.equal(room.humans.get('p5').squad, 'sq-2');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  assert.ok(room.bots.every((b) => b.squad?.startsWith('sqE-')), 'bots em esquadrões inimigos próprios');
  assert.ok(room.bots.every((b) => b.squad !== room.humans.get('p1').squad));
});

test('fase7 room: humano nocauteado recebe knocked e killfeed com marcador', () => {
  const room = new MatchRoom3D({ id: 'r-kn', seed: 'F7R2', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'VITIMA');
  room.addPlayer('p2', 'CAÇADOR');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const v = room.humans.get('p1');
  v.armor = 0; v.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  v.x = 20; v.z = 0;
  room.tick(1 / 20);
  assert.equal(v.knocked, true);
  assert.equal(v.alive, true);
  const evs2 = room.drainEvents('p2');
  assert.ok(evs2.some((e) => e.type === 'killfeed' && e.knock === true), 'killfeed marca nocaute');
  const evs1 = room.drainEvents('p1');
  assert.ok(evs1.some((e) => e.type === 'knocked'), 'vítima recebe knocked');
});

test('fase7 room: no modo solo, medkit próprio recupera o jogador caído antes do prazo', () => {
  const room = new MatchRoom3D({ id: 'r-self-medkit', seed: 'F7R-SELF-MED', capacity: 16, botFill: 0, airdrop: false, squad: false });
  room.addPlayer('p1', 'VITIMA'); room.addPlayer('p2', 'SOBREVIVENTE'); room.addPlayer('p3', 'SOBREVIVENTE-2');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1');
  p1.armor = 0; p1.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  p1.x = 20; p1.z = 0;
  room.tick(1 / 20);
  assert.equal(p1.knocked, true);
  assert.ok(p1.knockT > 0 && p1.knockT <= 7);
  restoreZone(room);
  p1.inventory.medkit = 1;
  room.input('p1', { seq: 101, medkit: true, fire: false, interact: false, dx: 0, dy: 0, yaw: 0, pitch: 0 });
  room.tick(1 / 20);
  assert.equal(p1.knocked, false);
  assert.equal(p1.life, 30);
  assert.equal(p1.inventory.medkit, 0);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'revived' && e.isSelf && e.item === 'medkit'));
  // Fase 3 — janela de recuperação aberta também no servidor.
  assert.ok(p1.landGraceT > 0, 'janela de recuperação aberta (servidor)');
});

test('fase7 room: aliado do squad usa medkit no companheiro caído', () => {
  const room = new MatchRoom3D({ id: 'r-ally-medkit', seed: 'F7R-ALLY-MED', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'CAIDO'); room.addPlayer('p2', 'SOCORRISTA');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const downed = room.humans.get('p1'), medic = room.humans.get('p2');
  downed.armor = 0; downed.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  downed.x = 20; downed.z = 0;
  room.tick(1 / 20);
  assert.equal(downed.knocked, true);
  restoreZone(room);
  downed.x = 60; downed.z = 60; medic.x = 61; medic.z = 60;
  medic.inventory.medkit = 1;
  room.input('p2', { seq: 102, medkit: true, fire: false, interact: false, dx: 0, dy: 0, yaw: 0, pitch: 0 });
  room.tick(1 / 20);
  assert.equal(downed.knocked, false);
  assert.equal(downed.life, 30);
  assert.equal(medic.inventory.medkit, 0);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'revived' && e.by === 'SOCORRISTA' && e.target === 'p1'));
});

test('fase7 room: aliado pode usar medkit no caído sem squad em modo solo', () => {
  const room = new MatchRoom3D({ id: 'r-solo-ally-med', seed: 'F7R-SOLO-ALLY-MED', capacity: 16, botFill: 0, airdrop: false, squad: false });
  room.addPlayer('p1', 'CAIDO'); room.addPlayer('p2', 'SOCORRISTA');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const downed = room.humans.get('p1'), medic = room.humans.get('p2');
  downed.armor = 0; downed.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  downed.x = 20; downed.z = 0;
  room.tick(1 / 20);
  assert.equal(downed.knocked, true);
  restoreZone(room);
  downed.x = 60; downed.z = 60; medic.x = 61; medic.z = 60;
  medic.inventory.medkit = 1;
  room.input('p2', { seq: 103, medkit: true, fire: false, interact: false, dx: 0, dy: 0, yaw: 0, pitch: 0 });
  room.tick(1 / 20);
  assert.equal(downed.knocked, false);
  assert.equal(downed.life, 30);
  assert.equal(medic.inventory.medkit, 0);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'revived' && e.by === 'SOCORRISTA' && e.target === 'p1'));
});

test('fase7 room: timeout confirma Game Over só da vítima e mantém a partida ativa', () => {
  const room = new MatchRoom3D({ id: 'r-timeout', seed: 'F7R-TIMEOUT', capacity: 16, botFill: 0, airdrop: false, squad: false });
  room.addPlayer('p1', 'VITIMA'); room.addPlayer('p2', 'SOBREVIVENTE'); room.addPlayer('p3', 'SOBREVIVENTE-2');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const victim = room.humans.get('p1');
  victim.armor = 0; victim.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  victim.x = 20; victim.z = 0;
  room.tick(1 / 20);
  assert.equal(victim.knocked, true);
  assert.ok(room.snapshot('p1').player.knockT > 0 && room.snapshot('p1').player.knockT <= 7);
  room.drainEvents('p1');
  restoreZone(room);
  const matchState = room.state;
  for (let i = 0; i < Math.ceil(DBNO.bleedOutSeconds / (1 / 20)) + 2 && victim.alive; i++) room.tick(1 / 20);
  assert.equal(victim.alive, false);
  assert.equal(victim.knocked, false);
  assert.equal(room.state, matchState, 'a eliminação individual não fecha a sala com outros jogadores vivos');
  assert.equal(room.humans.get('p2').alive, true);
  assert.equal(room.humans.get('p3').alive, true);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'eliminated'));
});

test('fase7 room: revive por input interagir canaliza e restaura vida', () => {
  const room = new MatchRoom3D({ id: 'r-rev', seed: 'F7R3', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'CAIDO');
  room.addPlayer('p2', 'SOCORRISTA');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const v1 = room.humans.get('p1'), v2 = room.humans.get('p2');
  v1.armor = 0; v1.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  v1.x = 20; v1.z = 0;
  room.tick(1 / 20);
  assert.equal(v1.knocked, true);
  restoreZone(room);
  v1.x = 60; v1.z = 60; v2.x = 61.5; v2.z = 60;
  let seq = 1000;
  let done = false;
  const frames = Math.ceil((DBNO.reviveSeconds + 1) * 30);
  for (let i = 0; i < frames && v1.knocked; i++) {
    room.input('p2', { seq: seq++, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, interact: true });
    room.tick(1 / 20);
    if (!v1.knocked) done = true;
  }
  assert.equal(done, true, 'revive concluído');
  assert.equal(v1.life, Math.round(100 * DBNO.reviveLifeFraction));
  const evs1 = room.drainEvents('p1');
  assert.ok(evs1.some((e) => e.type === 'revived'), 'vítima recebe revived');
});

test('fase7 room: aliado pode canalizar revive em sala solo sem squad', () => {
  const room = new MatchRoom3D({ id: 'r-solo-rev', seed: 'F7R-SOLO-REV', capacity: 16, botFill: 0, airdrop: false, squad: false });
  room.addPlayer('p1', 'CAIDO'); room.addPlayer('p2', 'SOCORRISTA');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const downed = room.humans.get('p1'), medic = room.humans.get('p2');
  downed.armor = 0; downed.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  downed.x = 20; downed.z = 0;
  room.tick(1 / 20);
  assert.equal(downed.knocked, true);
  restoreZone(room);
  downed.x = 60; downed.z = 60; medic.x = 61.5; medic.z = 60;
  let seq = 2000;
  const frames = Math.ceil((DBNO.reviveSeconds + 1) * 30);
  for (let i = 0; i < frames && downed.knocked; i++) {
    room.input('p2', { seq: seq++, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, interact: true });
    room.tick(1 / 20);
  }
  assert.equal(downed.knocked, false);
  assert.equal(downed.life, Math.round(100 * DBNO.reviveLifeFraction));
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'revived'));
});

test('fase7 room: snapshot carrega knocked/squad/weaponSkin e skin é aplicada no loot', () => {
  const room = new MatchRoom3D({ id: 'r-snap', seed: 'F7R4', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'A');
  room.addPlayer('p2', 'B');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  // pega um weapon loot perto (teleporta no loot)
  const weapon = room.loot.find((i) => i.active && i.kind === 'weapon');
  assert.ok(weapon, 'cenario tem arma no chao');
  const p1 = room.humans.get('p1');
  p1.x = weapon.x; p1.z = weapon.z;
  let seq = 2000;
  room.input('p1', { seq: seq++, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, interact: true });
  room.tick(1 / 20);
  assert.equal(p1.weapon, weapon.weaponId, 'arma coletada');
  assert.equal(p1.weaponSkin, weapon.rarity, 'skin registrada pela raridade do loot');
  const snap = room.snapshot('p1');
  assert.ok('weaponSkin' in snap.player, 'selfView expõe weaponSkin');
  assert.ok('knocked' in snap.player && 'squad' in snap.player, 'selfView expõe DBNO/squad');
  assert.ok(snap.others.every((o) => 'knocked' in o && 'squad' in o && 'weaponSkin' in o), 'otherView expõe DBNO/squad/skin');
});

test('fase7 room: caído não atira mesmo com input fire', () => {
  const room = new MatchRoom3D({ id: 'r-nofire', seed: 'F7R5', capacity: 16, botFill: 1, airdrop: false, squad: true }) // Task 53 — 1 ator encerra a sala no 1º tick;
  room.addPlayer('p1', 'A');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1');
  p1.armor = 0; p1.life = 0.001;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  p1.x = 20; p1.z = 0;
  room.tick(1 / 20);
  assert.equal(p1.knocked, true);
  restoreZone(room);
  let seq = 3000;
  let shots = 0;
  for (let i = 0; i < 40; i++) {
    room.input('p1', { seq: seq++, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: true, interact: false });
    room.tick(1 / 20);
    shots += room.drainEvents('p1').filter((e) => e.type === 'shot' && e.owner === 'p1').length;
  }
  assert.equal(shots, 0, 'caído não dispara');
});

// ---------- salas privadas (matchmaking) ----------
test('fase7 privadas: makeInviteCode gera 6 caracteres sem ambíguos', () => {
  for (let i = 0; i < 50; i++) {
    const code = makeInviteCode();
    assert.match(code, /^[23456789ACDEFGHJKLMNPQRTUVWXYZ]{6}$/);
  }
  const len7 = makeInviteCode(Math.random, 7);
  assert.equal(len7.length, 7);
});

test('fase7 privadas: normalizeInviteCode limpa e uppercases', () => {
  assert.equal(normalizeInviteCode(' abc-def '), 'ABCDEF');
  assert.equal(normalizeInviteCode(null), '');
});

test('fase7 privadas: findRoomByCode só aceita privada 3D aberta com vaga', () => {
  const rooms = new Map();
  const mk = (id, over = {}) => ({
    is3d: true, isPrivate: true, inviteCode: 'KX7T2Q', started: false,
    players: { size: 2 }, capacity: 16, id, ...over,
  });
  rooms.set('ok', mk('ok'));
  assert.equal(findRoomByCode(rooms, 'kx7t2q')?.id, 'ok', 'case-insensitive');
  assert.equal(findRoomByCode(rooms, 'ZZZZZZ'), null, 'código inexistente');
  rooms.set('started', mk('started', { started: true }));
  rooms.set('full', mk('full', { players: { size: 16 } }));
  rooms.set('public', mk('public', { isPrivate: false }));
  rooms.set('d2', mk('d2', { is3d: false }));
  assert.equal(findRoomByCode(rooms, 'KX7T2Q')?.id, 'ok', 'só a sala elegível');
});

test('fase7 privadas: matchmaking público nunca seleciona sala que exige convite', () => {
  const privateRoom = {
    mode: '3d', region: 'sa-east', isPrivate: true, started: false,
    players: new Map(), capacity: 16, id: 'private-room',
  };
  const rooms = new Map([['private-room', privateRoom]]);
  assert.equal(chooseRoom(rooms, 'sa-east', 16, '3d'), null);

  const publicRoom = { ...privateRoom, isPrivate: false, id: 'public-room' };
  rooms.set('public-room', publicRoom);
  assert.equal(chooseRoom(rooms, 'sa-east', 16, '3d')?.id, 'public-room');
});

test('fase7 room: sala privada guarda código e metadados', () => {
  const room = new MatchRoom3D({ id: 'r-priv', seed: 'F7R6', capacity: 16, botFill: 15, airdrop: false, squad: true, isPrivate: true, inviteCode: 'kx7t2q' });
  assert.equal(room.inviteCode, 'KX7T2Q');
  assert.equal(room.isPrivate, true);
  assert.equal(room.squad, true);
  const m = room.metrics();
  assert.equal(m.private, true);
  assert.equal(m.squad, true);
});

// ---------- quality (LOD mobile) ----------
test('fase7 quality: query tem precedência; touch/RAM baixa caem para low', () => {
  assert.equal(resolveQuality({ query: 'medium' }), 'medium');
  assert.equal(resolveQuality({ query: 'LOW' }), 'low');
  assert.equal(resolveQuality({ query: 'inexistente', isTouch: true }), 'low');
  assert.equal(resolveQuality({ query: '', isTouch: true }), 'low', 'touch → low');
  assert.equal(resolveQuality({ query: '', isTouch: false, deviceMemory: 2 }), 'low', 'RAM baixa → low');
  assert.equal(resolveQuality({ query: '', isTouch: false, deviceMemory: 8 }), 'high');
  assert.equal(resolveQuality({}), 'high', 'desktop padrão');
});

test('fase7 quality: tiers consistentes (low mais leve que high)', () => {
  const low = qualityTier('low'), high = qualityTier('high');
  assert.ok(low.pixelRatio < high.pixelRatio);
  assert.ok(low.shadowMapSize < high.shadowMapSize);
  assert.ok(low.grassFactor < high.grassFactor);
  assert.ok(low.treeFactor < high.treeFactor);
  assert.ok(low.cloudCount < high.cloudCount);
  assert.equal(low.bloom, false, 'low sem bloom');
  assert.ok(low.contactShadows, 'sombras de contato mantidas (custo baixo)');
  for (const name of Object.keys(QUALITY_TIERS)) {
    const t = qualityTier(name);
    assert.ok(t.pixelRatio > 0 && t.shadowMapSize >= 1024 && t.grassFactor > 0);
  }
  assert.deepEqual(qualityTier('desconhecido'), QUALITY_TIERS.high, 'fallback high');
});
