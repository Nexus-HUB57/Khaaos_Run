// Khaaos Run — Testes da MatchRoom3D (sala autoritativa do BR 3D), validateInput3D
// e filtro de modo no matchmaking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MatchRoom3D, KILL_XP, KILL_KRC, EXTRACT_XP } from '../server/room3d.js';
import { validateInput3D } from '../server/antiCheat.js';
import { chooseRoom } from '../server/matchmaking.js';
import { MatchRoom } from '../server/room.js';
import { WEAPONS3D, ZEX_CHANNEL_SECONDS } from '../src/game3d/sim3d.js';
import { scheduleFor, arenaRingStartFor } from '../src/game3d/safeZone.js'; // Task 65 — cânon de zona
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js'; // Task 53 — fixture do protocolo do trem

const DT = 1 / 20;

// Task 65 — helpers de zona no CÂNON (mesmos do squad3d.test.js)
const COLLAPSE_PHASE = (dps = 20) => [{ index: 4, name: 'Colapso (teste)', radius: 0, radiusFrom: 0, dps, startAt: 0, endAt: 1e9 }];
const forceRingKill = (room, dps = 20) => { room.zone = COLLAPSE_PHASE(dps); room.zoneElapsed = 0; };
const restoreZone = (room) => { room.zone = scheduleFor(room.scenario.id); room.zoneElapsed = 0; };

const blankInput = (over = {}) => ({
  seq: 1, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false,
  sprint: false, jump: false, interact: false, reload: false, medkit: false, slot: 0, ...over,
});

test('room3d: capacidade de partida CIGKV é 50; W1–W4 mantêm 100', () => {
  const cigkv = new MatchRoom3D({ id: 'cap-cigkv', seed: 'CAP-CIGKV', capacity: 100, botFill: 0, scenarioId: 'CIGKV' });
  const w4 = new MatchRoom3D({ id: 'cap-w4', seed: 'CAP-W4', capacity: 100, botFill: 0, scenarioId: 'Arukheea' });
  assert.equal(cigkv.capacity, 50);
  assert.equal(cigkv.time, 10_800);
  assert.equal(w4.capacity, 100);
  assert.equal(w4.time, 420);
});

function makeRoom({ humans = 3, botFill = 0, seed = 'TESTE-3D' } = {}) {
  // airdrop desligado: os testes das fases 1-3 validam mecânicas de solo
  const room = new MatchRoom3D({ id: 'ring3d-test', seed, region: 'sa-east', capacity: 16, botFill, airdrop: false });
  for (let i = 0; i < humans; i++) room.addPlayer(`p${i + 1}`, `JOGADOR-${i + 1}`);
  return room;
}

test('room3d loadout: request autoritativo, whitelist, replay idempotente e estado replicado', () => {
  const room = makeRoom({ humans: 1 });
  assert.ok(room.start('p1', 'belt'));
  disembarcarSala(room, 'p1');
  assert.equal(room.snapshot('p1').player.weapon, 'g19');

  room.input('p1', blankInput({ seq: 1, equip: 'm4' }));
  room.tick(DT);
  const accepted = room.snapshot('p1');
  assert.equal(accepted.player.weapon, 'm4');
  assert.ok(accepted.events.some((e) => e.type === 'weaponSwitch' && e.weapon === 'm4'));

  // Reenvio do mesmo seq é descartado; novo seq para arma atual não duplica mutações.
  room.input('p1', blankInput({ seq: 1, equip: 'shotgun' }));
  room.tick(DT);
  assert.equal(room.snapshot('p1').player.weapon, 'm4');
  room.input('p1', blankInput({ seq: 2, equip: 'm4' }));
  room.tick(DT);
  assert.equal(room.snapshot('p1').player.weapon, 'm4');

  room.input('p1', blankInput({ seq: 3, equip: 'ar47' }));
  room.tick(DT);
  const rejected = room.snapshot('p1');
  assert.equal(rejected.player.weapon, 'm4');
  assert.ok(rejected.events.some((e) => e.type === 'equipRejected' && e.weapon === 'ar47' && e.reason === 'not_allowed'));
});

test('room3d: lobby → start preenche bots, aplica entrada e emite matchStart', () => {
  const room = makeRoom({ humans: 2, botFill: 14 });
  const before = room.snapshot('p1');
  assert.equal(before.state, 'LOBBY');
  assert.equal(before.player.name, 'JOGADOR-1');
  assert.ok(room.start('p1', 'belt'));
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const after = room.snapshot('p1');
  assert.equal(after.state, 'IN_PROGRESS');
  assert.equal(after.player.armor, 60);
  // 2 humanos + 14 bots = capacidade
  assert.equal(after.others.length, 15);
  assert.equal(after.others.filter((o) => o.isBot).length, 14);
  assert.equal(after.aliveCount, 16);
  const events = after.events;
  assert.ok(events.some((e) => e.type === 'matchStart'));
  // start repetido é ignorado (sala já iniciada)
  assert.equal(room.start('p2', 'rush'), false);
  disembarcarSala(room, 'p2'); // Task 53 — protocolo do trem cumprido antes do teste
});

test('room3d: start exige entrada válida e sala em lobby', () => {
  const room = makeRoom({ humans: 1 });
  assert.equal(room.start('p1', 'teleport'), false);
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  assert.equal(room.start('ghost', 'belt'), false);
  disembarcarSala(room, 'ghost'); // Task 53 — protocolo do trem cumprido antes do teste
  assert.ok(room.start('p1', 'rush'));
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
});

test('room3d: movimento com input do humano (frente = -Z com yaw 0)', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const z0 = room.humans.get('p1').z;
  for (let i = 0; i < 30; i++) {
    room.input('p1', blankInput({ seq: i + 1, dy: -1 }));
    room.tick(DT);
  }
  const p = room.humans.get('p1');
  assert.ok(p.z < z0 - 3, `z deve diminuir (frente): ${z0} → ${p.z}`);
  assert.ok(p.moving);
});

test('room3d: colisão mantém ator dentro do mundo e fora de colliders', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  const lim = (room.world.size ?? 400) / 2 - 2; // Fase 12 — CIGKV 894 m → 445
  p.x = lim - 1; p.z = lim - 1; // borda
  for (let i = 0; i < 60; i++) {
    room.input('p1', blankInput({ seq: i + 1, dx: 1, dy: 1 }));
    room.tick(DT);
  }
  assert.ok(Math.abs(p.x) <= lim && Math.abs(p.z) <= lim);
});

test('room3d: tiro mata alvo com crédito, xp/krc, killfeed e eventos', () => {
  const room = makeRoom({ humans: 3 }); // p3 observador do killfeed
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1');
  const p2 = room.humans.get('p2');
  const krcBefore = p1.krc;
  // coloca p2 a 4m a leste de p1
  p2.x = p1.x + 4; p2.z = p1.z; p2.armor = 0;
  // yaw que aponta p1 para p2: frente (-sin, -cos) = (1, 0) → yaw = -PI/2
  let seq = 1;
  for (let i = 0; i < 300 && p2.alive; i++) {
    room.input('p1', blankInput({ seq: seq++, yaw: -Math.PI / 2, fire: true }));
    room.input('p2', blankInput({ seq: seq++ }));
    room.input('p3', blankInput({ seq: seq++ }));
    room.tick(DT);
  }
  assert.equal(p2.alive, false, 'p2 deve ser eliminado');
  assert.equal(p1.kills, 1);
  assert.ok(p1.xp >= KILL_XP);
  const expectedKnockKrc = Math.round(5 * room.scenario.krcMultiplier);
  const expectedKillKrc = Math.round(KILL_KRC * room.scenario.krcMultiplier);
  assert.equal(p1.krc, krcBefore + expectedKnockKrc + expectedKillKrc);
  const p1Events = room.drainEvents('p1');
  assert.ok(p1Events.some((e) => e.type === 'knock' && e.target === 'JOGADOR-2' && e.krc === expectedKnockKrc));
  assert.ok(p1Events.some((e) => e.type === 'kill' && e.target === 'JOGADOR-2' && e.krc === expectedKillKrc));
  const p3Events = room.drainEvents('p3');
  assert.ok(p3Events.some((e) => e.type === 'killfeed' && e.victim === 'JOGADOR-2'));
  const p2Events = room.drainEvents('p2');
  assert.ok(p2Events.some((e) => e.type === 'hurt'));
  assert.ok(p2Events.some((e) => e.type === 'eliminated'));
});

test('room3d: headshot multiplicado (×2,5) — abate a queima-roupa mirando alto', () => {
  const room = makeRoom({ humans: 2 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1');
  const p2 = room.humans.get('p2');
  p2.armor = 0;
  p2.x = p1.x; p2.z = p1.z - 2; // 2m à frente (frente -Z, yaw 0)
  let seq = 10;
  for (let i = 0; i < 300 && p2.alive; i++) {
    room.input('p1', blankInput({ seq: seq++, yaw: 0, pitch: 0.1, fire: true })); // linha de tiro na altura da cabeça
    room.tick(DT);
  }
  assert.equal(p2.alive, false, 'p2 deve ser eliminado');
  const kill = room.drainEvents('p1').find((e) => e.type === 'kill');
  assert.ok(kill, 'kill esperado');
  assert.equal(kill.xp, 180, 'headshot paga 180 XP');
});

test('room3d: zona pulsa, encolhe e causa dano fora do anel', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  p.x = arenaRingStartFor(room.scenario.id) + 15; p.z = 0; // fora do anel inicial (Fase 12 — CIGKV 380 m)
  const r0 = room.ring.radius;
  room.zoneElapsed = 2159.999; // CIGKV: cruza a fronteira da fase 1 (2160 s canônicos)
  room.tick(DT);
  assert.equal(room.ring.pulse, 2); // Task 65 — pulso = Nº DA FASE canônica (1-based: fase 1 → pulso 2)
  assert.ok(room.ring.target < r0);
  const life0 = p.life;
  for (let i = 0; i < 40; i++) { room.input('p1', blankInput({ seq: i + 1 })); room.tick(DT); }
  assert.ok(p.life < life0, 'dano de zona aplicado');
  const events = room.drainEvents('p1');
  assert.ok(events.some((e) => e.type === 'pulse'));
  assert.ok(events.some((e) => e.type === 'hurt' && e.kind === 'ring'));
});

test('room3d: coleta de loot e extração em terminal ZEX', () => {
  const room = makeRoom({ humans: 2, botFill: 0 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  const item = room.loot.find((i) => i.active);
  p.x = item.x; p.z = item.z; p.y = 0;
  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.equal(item.active, false);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'loot'));

  // remove loot restante para isolar a extração no terminal (loot tem prioridade)
  for (const i of room.loot) i.active = false;
  const t = room.terminals[0];
  p.x = t.x; p.z = t.z;
  const xp0 = p.xp;
  room.input('p1', blankInput({ seq: 2, interact: true }));
  room.tick(DT);
  assert.equal(t.active, true, 'o terminal permanece ativo durante a canalização');
  assert.ok(p.zexChannel, 'a interação inicia a canalização');
  assert.equal(p.extracted, 0);
  for (let i = 0; i < Math.ceil(ZEX_CHANNEL_SECONDS / DT) + 1 && t.active; i++) room.tick(DT);
  assert.equal(t.active, false, 'o terminal só é consumido ao concluir');
  assert.equal(p.extracted, 1);
  assert.equal(p.xp, xp0 + EXTRACT_XP);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'extract'));
});

test('room3d: MP-ZEX-10 porta vence loot e terminal quando os alcances empatam', () => {
  const room = makeRoom({ humans: 2, botFill: 0 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1'), t = room.terminals[0];
  const item = room.loot.find((i) => i.active), door = room.doors[0];
  assert.ok(item && door, 'fixture precisa de loot e porta');
  for (const i of room.loot) i.active = false;
  for (const d of room.doors) d.destroyed = true;
  item.active = true;
  door.destroyed = false;
  // Sobreposição efêmera em memória para exercitar os empates; layout canônico não é alterado.
  p.x = t.x; p.z = t.z; p.y = t.y ?? 0;
  item.x = door.x = t.x; item.z = door.z = t.z; item.y = p.y; door.yMin = p.y;

  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);

  assert.equal(t.active, true);
  assert.equal(p.zexChannel, null);
  assert.equal(item.active, true, 'a porta tem prioridade sobre o loot');
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'doorToggle'));
});

test('room3d: MP-ZEX-10 loot vence terminal quando os alcances empatam', () => {
  const room = makeRoom({ humans: 2, botFill: 0 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1'), t = room.terminals[0];
  const item = room.loot.find((i) => i.active);
  assert.ok(item, 'fixture precisa de loot');
  for (const i of room.loot) i.active = false;
  for (const d of room.doors) d.destroyed = true;
  item.active = true;
  // Sobreposição efêmera em memória para exercitar os empates; layout canônico não é alterado.
  p.x = t.x; p.z = t.z; p.y = t.y ?? 0;
  item.x = t.x; item.z = t.z; item.y = p.y;

  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);

  assert.equal(item.active, false);
  assert.equal(t.active, true);
  assert.equal(p.zexChannel, null);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'loot'));
});

test('room3d: terminal ZEX fica reservado, cancela por movimento e pode ser retomado', () => {
  const room = makeRoom({ humans: 2, botFill: 0 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const item of room.loot) item.active = false;
  const t = room.terminals[0];
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  p1.x = p2.x = t.x; p1.z = p2.z = t.z;

  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.input('p2', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.equal(t.channelerId, 'p1', 'o primeiro jogador reserva o terminal');
  assert.ok(p1.zexChannel);
  assert.equal(p2.zexChannel, null, 'o segundo jogador não inicia em paralelo');
  const spectatorSnapshot = room.snapshot('p2');
  assert.equal(spectatorSnapshot.terminals.find((item) => item.id === t.id).channeling, true);
  assert.equal(spectatorSnapshot.player.zexChannel, null);
  assert.ok(spectatorSnapshot.events.some((e) => e.type === 'extractUnavailable'));

  p1.x += 3; // além do push-out do terminal sólido
  room.tick(DT);
  assert.equal(p1.zexChannel, null, 'deslocamento acima do limite cancela');
  assert.equal(t.channelerId, null, 'cancelamento libera a reserva');
  room.input('p2', blankInput({ seq: 2, interact: false }));
  room.tick(DT);
  room.input('p2', blankInput({ seq: 3, interact: true }));
  room.tick(DT);
  assert.equal(t.channelerId, 'p2', 'outro jogador consegue iniciar após liberação');
  assert.equal(p2.extracted, 0);
});

test('room3d: dano recebido cancela canal ZEX sem conceder XP', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const item of room.loot) item.active = false;
  const p = room.humans.get('p1'), t = room.terminals[0];
  p.x = t.x; p.z = t.z;
  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.ok(p.zexChannel);
  const xp0 = p.xp;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  room.tick(DT);
  assert.equal(p.zexChannel, null);
  assert.equal(t.active, true);
  assert.equal(p.xp, xp0);
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'extractCancelled' && e.reason === 'damage'));
});

test('room3d: MP-ZEX-07 nocaute cancela o canal, libera o terminal e outro jogador assume', () => {
  // sala SQUAD (privada): DBNO ativo — primeiro dano letal NOCAUTEIA, não mata
  const room = new MatchRoom3D({ id: 'ring3d-knock', seed: 'TESTE-KNOCK', region: 'sa-east', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'CAÇADOR');
  room.addPlayer('p2', 'RETAKE');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const item of room.loot) item.active = false;
  const t = room.terminals[0];
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  assert.ok(p1.squad && p1.squad === p2.squad, 'mesmo esquadrão → DBNO ativo');

  p1.x = t.x; p1.z = t.z;
  const xp0 = p1.xp;
  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.ok(p1.zexChannel);

  // dano letal determinístico: vida fixada em 1 e ring DESLOCADO (raio 0 não
  // fere quem está exatamente no centro — dist > radius), nocauteia em ~5 ticks
  p1.life = 1;
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  for (let i = 0; i < 30 && !p1.knocked; i++) { room.input('p1', blankInput({ seq: i + 2 })); room.tick(DT); }
  assert.ok(p1.knocked, 'nocaute aconteceu (squad, não morte)');
  assert.equal(p1.zexChannel, null, 'nocaute cancela a canalização');
  assert.equal(t.active, true, 'terminal permanece utilizável');
  assert.equal(t.channelerId, null, 'reserva liberada sem deixar órfã');
  assert.equal(p1.extracted, 0);
  assert.equal(p1.xp, xp0, 'nocaute não concede XP de extração');
  // o MESMO tick que nocauteia cancela o canal como 'damage' (a 1ª linha de
  // #damage cancela antes do knock pousar); 'knocked'/'death' no advanceZex
  // são defense-in-depth. UM único cancelamento = zero dupla recompensa.
  const knocks = room.drainEvents('p1').filter((e) => e.type === 'extractCancelled');
  assert.equal(knocks.length, 1, 'exatamente um cancelamento (sem dupla concessão)');
  assert.equal(knocks[0].reason, 'damage');

  // afasta o ring e o retake: outro jogador assume sem reiniciar a sala
  restoreZone(room); // fase 0 — raio 170 protege o retake durante o canal
  p2.x = t.x; p2.z = t.z;
  room.input('p2', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.equal(t.channelerId, 'p2', 'outro jogador assume o terminal após o nocaute');
  assert.ok(p2.zexChannel);
  assert.equal(p2.extracted, 0);
});

test('room3d: MP-ZEX-07 ciclo nocaute→morte: um único cancelamento e terminal utilizável', () => {
  const room = new MatchRoom3D({ id: 'ring3d-death', seed: 'TESTE-DEATH', region: 'sa-east', capacity: 16, botFill: 0, airdrop: false, squad: true });
  room.addPlayer('p1', 'VÍTIMA');
  room.addPlayer('p2', 'TESTEMUNHA');
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const item of room.loot) item.active = false;
  const t = room.terminals[0];
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  p2.x = t.x + 40; p2.z = t.z; // longe do ring

  p1.x = t.x; p1.z = t.z;
  const xp0 = p1.xp;
  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.ok(p1.zexChannel);

  p1.life = 1; // dano letal determinístico (ver teste do nocaute)
  forceRingKill(room); // Task 65 — colapso canônico (raio 0 fere qualquer ator)
  for (let i = 0; i < 30 && !p1.knocked; i++) { room.input('p1', blankInput({ seq: i + 2 })); room.tick(DT); }
  assert.ok(p1.knocked);
  // Dano adicional não antecipa o prazo fixo de recuperação de sete segundos.
  for (let i = 0; i < 50 && p1.alive; i++) { room.input('p1', blankInput({ seq: 500 + i })); room.tick(DT); }
  assert.equal(p1.alive, true, 'vítima permanece viva durante a janela DBNO');
  assert.equal(p1.knocked, true, 'dano repetido não elimina antes do timeout');
  assert.ok(p1.knockT > 0, 'prazo de recuperação ainda está ativo');
  for (let i = 0; i < 300 && p1.alive; i++) { room.input('p1', blankInput({ seq: 600 + i })); room.tick(DT); }
  assert.equal(p1.alive, false, 'morte final ocorre quando o deadline DBNO expira');
  assert.equal(p1.zexChannel, null, 'nenhum canal sobrevive à morte');
  assert.equal(t.active, true, 'terminal segue utilizável para quem chegar');
  assert.equal(p1.extracted, 0);
  assert.equal(p1.xp, xp0, 'morte não concede XP de extração');
  const events = room.drainEvents('p1');
  // UM único cancelamento (no tick do nocaute) — a morte não concede nem cancela de novo
  const cancels = events.filter((e) => e.type === 'extractCancelled');
  assert.equal(cancels.length, 1, 'exatamente um cancelamento em todo o ciclo nocaute→morte');
  assert.equal(cancels[0].reason, 'damage');
  assert.ok(events.some((e) => e.type === 'knocked'), 'vítima recebe evento knocked');
  assert.ok(events.some((e) => e.type === 'eliminated'), 'vítima recebe evento eliminated');
});

test('room3d: MP-ZEX-07 fim de partida cancela todos os canais sem XP nem reserva órfã', () => {
  const room = makeRoom({ humans: 2, botFill: 0 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const item of room.loot) item.active = false;
  const t = room.terminals[0];
  const p1 = room.humans.get('p1');
  p1.x = t.x; p1.z = t.z;
  const xp0 = p1.xp;
  room.input('p1', blankInput({ seq: 1, interact: true }));
  room.tick(DT);
  assert.ok(p1.zexChannel);

  room.zoneElapsed = 10_799.95; room.time = 0.05; // relógio zera → abre a extração
  room.tick(DT);
  assert.equal(room.state, 'IN_PROGRESS', 'extração aberta, sala não encerra no relógio');
  assert.ok(room.extraction?.active);
  assert.equal(p1.zexChannel, null, 'fim de partida cancela o canal');
  assert.equal(t.active, true, 'terminal não é consumido pelo cancelamento');
  assert.equal(t.channelerId, null, 'nenhuma reserva órfã após o match_end');
  assert.equal(p1.extracted, 0);
  assert.equal(p1.xp, xp0, 'cancelamento por fim de partida não concede XP');
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'extractCancelled' && e.reason === 'match_end'));
});

test('room3d: recarga conserva munição de reserva', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  p.ammoMag = 0;
  room.input('p1', blankInput({ seq: 1, reload: true }));
  room.tick(DT);
  assert.ok(p.reloadT > 0);
  // fila processa 1 input/tick com dt=1/30: cada tick avança 1/30s da recarga
  for (let i = 0; i < Math.ceil(WEAPONS3D.g19.reload * 30) + 2; i++) {
    room.input('p1', blankInput({ seq: i + 2 }));
    room.tick(DT);
  }
  assert.equal(p.ammoMag, WEAPONS3D.g19.magazine);
  assert.equal(p.inventory.ammo['9MM'], 100 - WEAPONS3D.g19.magazine); // Lucas: 100 por arma nível 1
});

test('room3d: bots se movem, engajam e atiram em humanos', () => {
  const room = makeRoom({ humans: 1, botFill: 6 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  assert.equal(room.bots.length, 6);
  const p = room.humans.get('p1');
  // coloca bot 1 ao lado do humano para engajamento rápido
  room.bots[0].x = p.x + 10; room.bots[0].z = p.z;
  const bot0 = { x: room.bots[0].x, z: room.bots[0].z };
  let sawBullet = false;
  for (let i = 0; i < 400; i++) {
    room.input('p1', blankInput({ seq: i + 1 }));
    room.tick(DT);
    if (room.bullets.length > 0) sawBullet = true;
  }
  const moved = room.bots.some((b) => Math.hypot(b.x - bot0.x, b.z - bot0.z) > 0.5) || room.bullets.length > 0;
  assert.ok(moved || sawBullet, 'bots devem agir');
  assert.ok(room.ring.radius <= arenaRingStartFor('CIGKV')); // Fase 12 — anel do CIGKV 5× (380 m) não encolheu em 20 s
});

test('room3d: snapshot filtrado — sem inventory/ai de terceiros e eventos drenados uma vez', () => {
  const room = makeRoom({ humans: 3, botFill: 2 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const s1 = room.snapshot('p1');
  assert.equal(s1.mode, '3d');
  assert.equal(s1.roomId, 'ring3d-test');
  assert.ok(s1.player.inventory, 'próprio jogador carrega inventory');
  assert.ok(s1.others.every((o) => !o.inventory && !o.ai && o.id !== 'p1'));
  assert.ok(s1.others.some((o) => o.isBot));
  assert.ok(s1.events.length > 0, 'matchStart/pulse entregues');
  const s2 = room.snapshot('p1');
  assert.equal(s2.events.length, 0, 'eventos drenados no snapshot anterior');
});

test('room3d: remoção de jogador emite killfeed e limpa eventos', () => {
  const room = makeRoom({ humans: 2 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  room.removePlayer('p2');
  assert.equal(room.humans.has('p2'), false);
  const events = room.drainEvents('p1');
  assert.ok(events.some((e) => e.type === 'killfeed' && e.killer === 'CONEXÃO'));
});

test('room3d: relógio zero abre extração; vitória só de quem o drone retira', () => {
  const room = makeRoom({ humans: 2, botFill: 2 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  for (const h of room.humans.values()) { h.x = 0; h.z = 0; } // pátio Nexus
  for (const b of room.bots) b.alive = false;
  room.zoneElapsed = 10_799.98; room.time = 0.02;
  room.tick(DT);
  assert.equal(room.state, 'IN_PROGRESS', 'não encerra no relógio zero');
  for (let i = 0; i < 120 && room.state === 'IN_PROGRESS'; i++) room.tick(DT);
  assert.equal(room.state, 'FINISHED');
  const s = room.snapshot('p1');
  assert.equal(s.over, true);
  assert.ok(s.events.some((e) => e.type === 'victory' && e.extracted === true));
  assert.ok(s.events.some((e) => e.type === 'matchEnd'));
});

test('room3d: último ator vivo abre extração em vez de encerrar', () => {
  const room = makeRoom({ humans: 1, botFill: 3 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  for (const b of room.bots) b.alive = false;
  room.tick(DT);
  assert.equal(room.state, 'IN_PROGRESS', 'último sobrevivente vai para a extração');
  assert.ok(room.extraction?.active && room.extraction.reason === 'last_alive');
  p.x = 0; p.z = 0; // pátio Nexus
  for (let i = 0; i < 120 && room.state === 'IN_PROGRESS'; i++) room.tick(DT);
  assert.equal(room.state, 'FINISHED');
  assert.equal(p.extractedOut, true);
});

// ---------- validateInput3D ----------
test('anticheat 3D: input válido passa', () => {
  const prev = { seq: 0, yaw: 0 };
  const next = blankInput({ seq: 1, dx: 1, dy: 0, yaw: 0.3, pitch: 0.2, fire: true, clientDt: DT });
  const result = validateInput3D(prev, next, DT);
  assert.deepEqual(result, { ok: true, violations: [] });
});

test('anticheat 3D: replay de sequência rejeitado', () => {
  const result = validateInput3D({ seq: 5, yaw: 0 }, blankInput({ seq: 5 }), DT);
  assert.equal(result.ok, false);
  assert.ok(result.violations.includes('sequence_replay'));
});

test('anticheat 3D: vetor de movimento acima de 1.01 rejeitado', () => {
  const result = validateInput3D({ seq: 0, yaw: 0 }, blankInput({ seq: 1, dx: 0.9, dy: 0.9 }), DT);
  assert.equal(result.ok, false);
  assert.ok(result.violations.includes('movement_vector'));
});

test('anticheat 3D: pitch além do limite e yaw com rotação impossível rejeitados', () => {
  const pitchResult = validateInput3D({ seq: 0, yaw: 0 }, blankInput({ seq: 1, pitch: 2.5 }), DT);
  assert.ok(pitchResult.violations.includes('aim_range'));
  // 14 rad/s * 0.05 = 0.7 rad máximo por tick
  const yawResult = validateInput3D({ seq: 0, yaw: 0 }, blankInput({ seq: 1, yaw: 1.5 }), DT);
  assert.ok(yawResult.violations.includes('yaw_rate'));
  // wrap: 0 → 6.2 (~-0.08 rad na forma curta) é permitido
  const wrapResult = validateInput3D({ seq: 0, yaw: 0 }, blankInput({ seq: 1, yaw: 6.2 }), DT);
  assert.equal(wrapResult.ok, true);
});

test('anticheat 3D: campos não-booleanos e slot inválido rejeitados', () => {
  const result = validateInput3D({ seq: 0, yaw: 0 }, blankInput({ seq: 1, fire: 1, slot: 9 }), DT);
  assert.equal(result.ok, false);
  assert.ok(result.violations.includes('field_type'));
});

// ---------- matchmaking por modo ----------
test('matchmaking: chooseRoom só agrupa clientes do mesmo modo', () => {
  const rooms = new Map();
  const room2d = new MatchRoom({ id: 'ring-1', seed: 's1', region: 'sa-east', capacity: 16 });
  const room3d = new MatchRoom3D({ id: 'ring3d-1', seed: 's2', region: 'sa-east', capacity: 16, botFill: 15 });
  rooms.set(room2d.id, room2d);
  rooms.set(room3d.id, room3d);
  assert.equal(chooseRoom(rooms, 'sa-east', 16).id, 'ring-1');           // default 2d
  assert.equal(chooseRoom(rooms, 'sa-east', 16, '2d').id, 'ring-1');
  assert.equal(chooseRoom(rooms, 'sa-east', 16, '3d').id, 'ring3d-1');
  assert.equal(chooseRoom(rooms, 'eu-west', 16, '3d'), null);           // região incompatível
});

// ---------- Fase 3: fila de inputs, ackSeq e lag compensation ----------
test('room3d: fila de inputs processa em ordem e snapshot expõe ackSeq (predição)', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  const z0 = p.z;
  // 5 inputs enfileirados; 1º tick processa até 3
  for (let i = 1; i <= 5; i++) room.input('p1', blankInput({ seq: i, dy: -1 }));
  room.tick(DT);
  assert.equal(p.lastProcessedSeq, 3, 'MAX_INPUTS_PER_TICK=3 por tick');
  room.tick(DT);
  assert.equal(p.lastProcessedSeq, 5, 'fila drenada no 2º tick');
  const snap = room.snapshot('p1');
  assert.equal(snap.player.ackSeq, 5, 'ackSeq no snapshot para reconciliação');
  // movimento idêntico ao previsto pelo cliente (mesma física compartilhada)
  const expected = z0 - 5 * 5.2 * (1 / 30);
  assert.ok(Math.abs(p.z - expected) < 1e-9, `z = ${p.z}, esperado ${expected}`);
});

test('room3d: rajada de inputs é limitada (anti-speedhack) e duplicados ignorados', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p = room.humans.get('p1');
  const z0 = p.z;
  // rajada: 50 inputs de uma vez (spam de rede)
  for (let i = 1; i <= 50; i++) room.input('p1', blankInput({ seq: i, dy: -1 }));
  room.tick(DT);
  assert.equal(p.lastProcessedSeq, 3, 'no máximo 3 inputs processados no tick');
  // deslocamento do tick equivale a no máximo 3 passos de 1/30s
  assert.ok(p.z - z0 >= -(5.2 * 3 * (1 / 30) + 1e-9), 'sem deslocamento além do cap');
  // seq repetida/antiga não re-enfileira
  const q = p.inputQueue.length;
  room.input('p1', blankInput({ seq: 40, dy: -1 }));
  room.input('p1', blankInput({ seq: 10, dy: -1 }));
  assert.equal(p.inputQueue.length, q, 'duplicado/replay fora da fila');
});

test('room3d: rtt reportado no input é armazenado com clamp', () => {
  const room = makeRoom({ humans: 1, botFill: 1 });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  room.input('p1', blankInput({ seq: 1, rtt: 180 }));
  room.tick(DT);
  assert.equal(room.humans.get('p1').rtt, 180);
  room.input('p1', blankInput({ seq: 2, rtt: 99999 }));
  room.tick(DT);
  assert.equal(room.humans.get('p1').rtt, 600, 'clamp em 600ms');
});

test('room3d: lag compensation acerta alvo na posição rebobinada que o atirador via', () => {
  const room = makeRoom({ humans: 2, botFill: 0, seed: 'LAGCOMP-1' });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1'); // atirador (rtt alto)
  const p2 = room.humans.get('p2'); // vítima em movimento
  p1.cooldown = 0; p1.rtt = 400;             // 400ms de RTT → rewind ≈ 11 ticks
  p2.armor = 0;
  // vítima vista 4m a leste do spawn (linha livre, como no teste de kill)
  p1.yaw = -Math.PI / 2; // frente = +X
  p2.x = p1.x + 4; p2.z = p1.z;
  for (let i = 0; i < 6; i++) { room.input('p1', blankInput({ seq: i + 1, rtt: 400 })); room.input('p2', blankInput({ seq: i + 1 })); room.tick(DT); }
  // desloca a vítima: ainda dentro do anel, 40m ao norte da linha de tiro
  p2.x = p1.x + 30; p2.z = p1.z + 40;
  for (let i = 0; i < 8; i++) { room.input('p1', blankInput({ seq: 10 + i, rtt: 400 })); room.input('p2', blankInput({ seq: 10 + i })); room.tick(DT); }
  const life0 = p2.life;
  // fogo no tick 15: rewind 11 ticks → tick 4, quando p2 estava 4m a leste
  room.input('p1', blankInput({ seq: 100, yaw: -Math.PI / 2, fire: true, rtt: 400 }));
  room.input('p2', blankInput({ seq: 100 }));
  room.tick(DT); // processa o input de fogo (bala nasce — e pode acertar — neste tick)
  assert.ok(room.bullets.length > 0 || p2.life < life0, 'disparo processado (bala em voo ou impacto imediato)');
  for (let i = 0; i < 20 && room.bullets.length > 0; i++) {
    room.tick(DT);
    room.input('p1', blankInput({ seq: 101 + i, rtt: 400 }));
    room.input('p2', blankInput({ seq: 101 + i }));
  }
  assert.ok(p2.life < life0, `rewind acerta a posição passada: vida ${life0} → ${p2.life}`);
  const events = room.drainEvents('p1');
  assert.ok(events.some((e) => e.type === 'hit' && e.victim === 'p2'), 'evento hit entregue ao atirador');
});

test('room3d: lag compensation NÃO acerta posição presente quando alvo já saiu do rewind', () => {
  // vítima nunca esteve na linha de tiro: rewind = presente, nenhum hit
  const room = makeRoom({ humans: 2, botFill: 0, seed: 'LAGCOMP-2' });
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1'); // Task 53 — protocolo do trem cumprido antes do teste
  const p1 = room.humans.get('p1');
  const p2 = room.humans.get('p2');
  p1.yaw = -Math.PI / 2; // mira leste
  p2.armor = 0;
  p2.x = p1.x + 4; p2.z = p1.z;
  for (let i = 0; i < 6; i++) { room.input('p1', blankInput({ seq: i + 1 })); room.tick(DT); }
  p2.x = p1.x + 4; p2.z = p1.z + 90; // vítima ao NORTE da linha leste
  // Task 53 — 30 ticks: a linha leste SAI do buffer de rewind (26) — a intenção
  // do teste (alvo fora do rewind) fica incontestável
  for (let i = 0; i < 30; i++) { room.input('p1', blankInput({ seq: 10 + i })); room.tick(DT); }
  const life0 = p2.life;
  room.input('p1', blankInput({ seq: 50, yaw: -Math.PI / 2, fire: true }));
  room.tick(DT);
  for (let i = 0; i < 20 && room.bullets.length > 0; i++) room.tick(DT);
  assert.equal(p2.life, life0, 'tiro para leste não acerta vítima ao norte');
});
