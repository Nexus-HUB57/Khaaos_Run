// Khaaos Run — SISTEMA DE COMBATE (design aprovado Lucas + Ben57 AI-1).
// Testes determinísticos dos números: tetos 30/40/100 m com zero além,
// falloff, zonas ×2,5/×1/×0,7, colete L1/L2/L3 só no corpo, pellets da
// espingarda offline+online, gear/anexos online, tiro de bot audível e
// audibleRange por arma. Headshot ×1,75 → ×2,5 (pins antigos atualizados).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  KhaaosSim3D, WEAPONS3D, DEFAULT_INPUT, bulletDamage, rayCharacter,
  COMBAT_ENVELOPES, VEST_REDUCTION, HEADSHOT_MULT, BOT_SIGHT_3D,
} from '../src/game3d/sim3d.js';
import { MatchRoom3D, BOT_SIGHT, HEADSHOT_MULT as ROOM_HEADSHOT_MULT } from '../server/room3d.js';
import { attachmentStats } from '../src/game3d/attachments3d.js';
import { GameAudio, SHOT_PROFILES, shotVolumeFor, audibleRangeFor } from '../src/game3d/audio3d.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js';

const STEP = 1 / 30;
const idle = (over = {}) => ({ ...DEFAULT_INPUT, ...over });
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('combate: envelopes do trio aprovado (pistola 30 / espingarda 40 / fuzil 100)', () => {
  assert.equal(WEAPONS3D.g19.range, 30);
  assert.equal(WEAPONS3D.shotgun.range, 40);
  assert.equal(WEAPONS3D.m4.range, 100);
  assert.equal(WEAPONS3D.ar47.range, 100);
  // armas fora do trio mapeadas p/ classe mais próxima (decisão registrada)
  assert.equal(WEAPONS3D.mp5.range, 45);      // SMG entre pistola e fuzil
  assert.equal(WEAPONS3D.pulse.range, 100);   // classe fuzil
  assert.equal(WEAPONS3D.lmg.range, 100);     // classe fuzil
  assert.equal(WEAPONS3D.barrett.range, 160); // precisão acima do fuzil (pendência Lucas)
  for (const [id, w] of Object.entries(WEAPONS3D)) {
    assert.ok(w.audibleRange > w.range, `${id}: audível (${w.audibleRange}) > dano (${w.range})`);
    assert.equal(w.ballistic.falloffEnd, COMBAT_ENVELOPES[id].falloffEnd);
  }
});

test('combate: pistola 9MM cheio até 12 m, ~40% aos 30 m, zero além', () => {
  assert.ok(close(bulletDamage('g19', 0, 'body'), 22));
  assert.ok(close(bulletDamage('g19', 12, 'body'), 22));
  assert.ok(close(bulletDamage('g19', 21, 'body'), 15.4));
  assert.ok(close(bulletDamage('g19', 30, 'body'), 8.8));
  assert.equal(bulletDamage('g19', 30.01, 'body'), 0);
  assert.equal(bulletDamage('g19', 100, 'head'), 0);
});

test('combate: espingarda brutal ≤10 m (um tiro corpo sem colete derruba), supressão aos 40 m', () => {
  const pellets = WEAPONS3D.shotgun.pellets;
  assert.equal(pellets, 7);
  assert.ok(close(bulletDamage('shotgun', 10, 'body') * pellets, 112));
  assert.ok(bulletDamage('shotgun', 10, 'body') * pellets >= 100);
  assert.ok(close(bulletDamage('shotgun', 25, 'body') * pellets, 66.08));
  assert.ok(close(bulletDamage('shotgun', 40, 'body') * pellets, 20.16));
  assert.equal(bulletDamage('shotgun', 40.01, 'body'), 0);
});

test('combate: fuzil cheio até 60 m, queda suave até 100 m, zero além; headshot derruba com L3', () => {
  assert.ok(close(bulletDamage('m4', 60, 'body'), 44));
  assert.ok(close(bulletDamage('m4', 80, 'body'), 35.2));
  assert.ok(close(bulletDamage('m4', 100, 'body'), 26.4));
  assert.equal(bulletDamage('m4', 100.01, 'body'), 0);
  assert.ok(close(bulletDamage('ar47', 60, 'body'), 48));
  assert.equal(bulletDamage('ar47', 101, 'head'), 0);
  // cabeça sem redução: base ×2,5 ≥ 100 mesmo contra colete L3
  assert.ok(bulletDamage('m4', 30, 'head', { vestLevel: 3 }) >= 100);
  assert.ok(bulletDamage('ar47', 30, 'head', { vestLevel: 3 }) >= 100);
});

test('combate: zonas cabeça ×2,5 / corpo ×1 / membros ×0,7 (rayCharacter por altura)', () => {
  assert.equal(HEADSHOT_MULT, 2.5);
  assert.equal(ROOM_HEADSHOT_MULT, 2.5, 'sala usa a mesma SSOT (sem ×1,75 duplicado)');
  assert.ok(close(bulletDamage('m4', 10, 'head'), 110));
  assert.ok(close(bulletDamage('m4', 10, 'body'), 44));
  assert.ok(close(bulletDamage('m4', 10, 'limbs'), 30.8));
  const ch = { x: 0, y: 0, z: -10 };
  assert.equal(rayCharacter(0, 1.65, 0, 0, 0, -1, ch, 20).zone, 'head');
  assert.equal(rayCharacter(0, 1.2, 0, 0, 0, -1, ch, 20).zone, 'body');
  assert.equal(rayCharacter(0, 0.4, 0, 0, 0, -1, ch, 20).zone, 'limbs');
  assert.equal(rayCharacter(0, 1.65, 0, 0, 0, -1, ch, 20).head, true);
});

test('combate: colete L1 −25% / L2 −40% / L3 −55% só no corpo; cabeça e membros sem proteção', () => {
  assert.deepEqual([...VEST_REDUCTION], [0, 0.25, 0.40, 0.55, 0.55]); // Nv4 = teto L3
  assert.ok(close(bulletDamage('m4', 10, 'body', { vestLevel: 0 }), 44));
  assert.ok(close(bulletDamage('m4', 10, 'body', { vestLevel: 1 }), 33));
  assert.ok(close(bulletDamage('m4', 10, 'body', { vestLevel: 2 }), 26.4));
  assert.ok(close(bulletDamage('m4', 10, 'body', { vestLevel: 3 }), 19.8));
  assert.ok(close(bulletDamage('m4', 10, 'body', { vestLevel: 4 }), 19.8));
  assert.ok(close(bulletDamage('m4', 10, 'head', { vestLevel: 3 }), 110));
  assert.ok(close(bulletDamage('m4', 10, 'limbs', { vestLevel: 3 }), 30.8));
  // TTK corpo sem colete: pistola 5, fuzil 3
  assert.equal(Math.ceil(100 / bulletDamage('g19', 5, 'body')), 5);
  assert.equal(Math.ceil(100 / bulletDamage('m4', 5, 'body')), 3);
});

test('combate: mira4x é precisão (ADS zoom) e não fura o teto de alcance', () => {
  const st = attachmentStats(['mira4x'], 'g19');
  assert.equal(st.adsZoom, 0.78);
  assert.equal(st.rangeMul, 1);
});

test('combate: audibleRange por arma > dano, volume zera no teto (sem piso eterno)', () => {
  assert.ok(audibleRangeFor('g19') > 30);
  assert.ok(audibleRangeFor('shotgun') > 40);
  assert.ok(audibleRangeFor('m4') > 100);
  assert.equal(shotVolumeFor('g19', 0), 1);
  assert.ok(shotVolumeFor('g19', 35) > 0 && shotVolumeFor('g19', 35) < 0.5);
  assert.equal(shotVolumeFor('g19', audibleRangeFor('g19')), 0);
  assert.equal(shotVolumeFor('m4', 200), 0);
  assert.ok(shotVolumeFor('m4', 55, true) === 0, 'silenciador encurta o alcance audível');
  assert.ok(SHOT_PROFILES.ar47, 'ar47 tem timbre próprio');
  assert.notDeepEqual(SHOT_PROFILES.ar47, SHOT_PROFILES.m4);
});

function clearSim(seed, botCount = 1) {
  const s = new KhaaosSim3D({ seed, botCount, airdrop: false });
  s.start('belt');
  disembarcarSim(s);
  s.world.colliders.length = 0;
  s.doors.length = 0;
  s.windows.length = 0;
  s.physicsWorld.colliders = s.world.colliders;
  s.consumeEvents();
  return s;
}

test('combate offline: spawn de colete L1 (jogador) e sem colete (bot); kit belt = L2', () => {
  const s = clearSim('COMB-SPAWN');
  assert.equal(s.player.gear.vest, 2, 'start belt equipa colete L2');
  assert.equal(s.bots[0].gear.vest, 0);
  assert.equal(s.bots[0].armor, 0);
});

test('combate offline: espingarda gera 7 pellets e tiro de bot emite shot (não é mudo)', () => {
  const s = clearSim('COMB-PELLETS');
  const p = s.player, bot = s.bots[0];
  p.x = 0; p.z = 0; p.y = 0; p.yaw = 0; p.pitch = 0;
  p.weapon = 'shotgun'; p.slots[1] = 'shotgun'; p.ammoMag = 6; p.cooldown = 0;
  bot.x = 60; bot.z = 60; bot.speed = 0; bot.cooldown = 999;
  s.step(idle({ fire: true, ads: true }), STEP);
  assert.equal(s.bullets.length, 7, 'leque de 7 pellets offline');

  const s2 = clearSim('COMB-BOTSHOT');
  const p2 = s2.player, b2 = s2.bots[0];
  p2.x = 0; p2.z = 0; p2.y = 0;
  b2.x = 0; b2.z = -10; b2.y = 0; b2.weapon = 'm4'; b2.cooldown = 0; b2.reloadT = 0;
  b2.ai = { ...b2.ai, reactT: 0, state: 'patrol' };
  let shot = null;
  for (let i = 0; i < 90 && !shot; i++) {
    s2.step(idle(), STEP);
    shot = s2.consumeEvents().find((e) => e.type === 'shot' && e.owner === b2.id) ?? null;
  }
  assert.ok(shot, 'bot offline emite shot (som + flash no cliente)');
  assert.equal(shot.weapon, 'm4');
});

test('combate offline: colete L3 reduz corpo e não protege a cabeça (tiro real)', () => {
  function shootAt(pitch, vest) {
    const s = clearSim(`COMB-VEST-${pitch}-${vest}`);
    const p = s.player, bot = s.bots[0];
    p.x = 0; p.z = 0; p.y = 0; p.yaw = 0;
    p.weapon = 'm4'; p.slots[1] = 'm4'; p.ammoMag = 30; p.cooldown = 0;
    bot.x = 0; bot.z = -6; bot.y = 0; bot.speed = 0; bot.cooldown = 999;
    bot.gear.vest = vest; bot.armor = 60; bot.life = 100;
    let hit = null;
    for (let i = 0; i < 60 && !hit; i++) {
      s.step(idle({ yaw: 0, pitch, fire: i === 0, ads: true }), STEP);
      hit = s.consumeEvents().find((e) => e.type === 'hit' && e.owner === 'player') ?? null;
    }
    return { hit, bot };
  }
  const body = shootAt(Math.atan2(1.2 - 1.55, 6), 3);
  assert.ok(body.hit, 'acerto no corpo');
  assert.equal(body.hit.zone, 'body');
  // Lucas 2026-12-28: defesa antes da vitalidade — tiro reduzido pelo
  // colete L3 (≈19,8) drena a defesa (60) e a vida fica intacta.
  assert.equal(body.bot.life, 100, `corpo L3: defesa absorve, vida ${body.bot.life}`);
  assert.ok(body.bot.armor > 35 && body.bot.armor < 45, `defesa drenada: ${body.bot.armor} (≈60−19,8)`);
  const head = shootAt(Math.atan2(1.75 - 1.55, 6), 3);
  assert.ok(head.hit, 'acerto na cabeça');
  assert.equal(head.hit.zone, 'head');
  assert.equal(head.bot.alive, false, 'headshot de fuzil derruba mesmo com colete L3');
});

function makeRoom(humans = 2, botFill = 0) {
  const room = new MatchRoom3D({ id: 'combate-test', seed: 'COMB-ROOM', capacity: 16, botFill, airdrop: false });
  for (let i = 0; i < humans; i++) room.addPlayer(`p${i + 1}`, `JOGADOR-${i + 1}`);
  room.start('p1', 'belt');
  disembarcarSala(room, 'p1');
  room.world.colliders.length = 0;
  room.doors.length = 0;
  room.windows.length = 0;
  room.physicsWorld.colliders = room.world.colliders;
  for (let i = 0; i < humans; i++) room.drainEvents(`p${i + 1}`);
  return room;
}
const blank = (over = {}) => ({
  seq: 1, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false,
  sprint: false, jump: false, interact: false, reload: false, medkit: false, slot: 0, ...over,
});

test('combate online: paridade — pellets, gear/anexos no pickup e snapshot, visão 85 m', () => {
  assert.equal(BOT_SIGHT, 85);
  assert.equal(BOT_SIGHT, BOT_SIGHT_3D);
  const room = makeRoom(2, 1);
  const p1 = room.humans.get('p1');
  assert.equal(p1.gear.vest, 2, 'kit belt online = colete L2');
  assert.equal(room.bots[0].gear.vest, 0);
  // espingarda online: 7 pellets
  p1.weapon = 'shotgun'; p1.slots[1] = 'shotgun'; p1.ammoMag = 6; p1.cooldown = 0;
  room.input('p1', blank({ seq: 10, fire: true, ads: true }));
  room.tick(1 / 20);
  assert.equal(room.bullets.length, 7, 'leque de 7 pellets online');
  room.bullets.length = 0;
  // pickup de colete L3 + capacete + mira4x (com fuzil em mão)
  p1.weapon = 'm4'; p1.slots[1] = 'm4'; p1.ammoMag = 30;
  room.loot.length = 0;
  room.loot.push(
    { id: 't-vest', kind: 'vest', level: 3, x: p1.x, z: p1.z, y: 0.55, active: true, name: 'VEST' },
  );
  room.input('p1', blank({ seq: 11, interact: true }));
  room.tick(1 / 20);
  assert.equal(p1.gear.vest, 3, 'pickup de colete online sobe o nível');
  room.loot.push({ id: 't-att', kind: 'attachment', attachmentId: 'mira4x', rarity: 'RARO', x: p1.x, z: p1.z, y: 0.55, active: true, name: 'Mira 4x' });
  room.input('p1', blank({ seq: 12, interact: false }));
  room.tick(1 / 20);
  room.input('p1', blank({ seq: 13, interact: true }));
  room.tick(1 / 20);
  assert.ok(p1.weaponAttachments.includes('mira4x'), 'anexo instala online');
  assert.equal(p1.attachStats.adsZoom, 0.78);
  assert.equal(p1.attachStats.rangeMul, 1);
  const snap = room.snapshot('p1');
  assert.equal(snap.player.gear.vest, 3, 'snapshot carrega gear');
  assert.ok(snap.player.weaponAttachments.includes('mira4x'), 'snapshot carrega anexos');
  assert.equal(snap.player.attachStats.adsZoom, 0.78, 'snapshot carrega attachStats (ADS online)');
});

test('combate online: tiro entregue até o audibleRange (fuzil 160 m), pistola não vaza além de 70 m', () => {
  const room = makeRoom(2, 0);
  const p1 = room.humans.get('p1'), p2 = room.humans.get('p2');
  p1.x = 0; p1.z = 0; p1.y = 0; p1.yaw = 0;
  p2.x = 120; p2.z = 0; p2.y = 0; p2.speed = 0;
  p1.weapon = 'm4'; p1.ammoMag = 30; p1.cooldown = 0;
  room.input('p1', blank({ seq: 20, fire: true }));
  room.tick(1 / 20);
  assert.ok(room.drainEvents('p2').some((e) => e.type === 'shot'), 'fuzil audível a 120 m (> dano 100, < audível 160)');
  room.drainEvents('p1');
  p2.x = 80; // além do audível da pistola (70 m)
  p1.weapon = 'g19'; p1.ammoMag = 15; p1.cooldown = 0;
  room.input('p1', blank({ seq: 21, fire: true }));
  room.tick(1 / 20);
  assert.ok(!room.drainEvents('p2').some((e) => e.type === 'shot'), 'pistola inaudível a 80 m');
  assert.ok(room.drainEvents('p1').some((e) => e.type === 'shot'), 'atirador ouve o próprio tiro');
});

test('combate áudio: shot roteia p/ eco do mundo (sfxWet) com pan e corta fora do alcance', () => {
  const connections = [];
  const node = (kind) => ({
    kind, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
    frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    pan: { value: 0 }, Q: { value: 0 }, type: '', buffer: null, loop: false,
    connect(dest) { connections.push([kind, dest?.kind ?? 'dest']); },
    start() {}, stop() {},
  });
  const audio = new GameAudio();
  audio.ctx = {
    currentTime: 0, sampleRate: 44100, destination: node('destination'),
    createGain: () => node('gain'),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => node('source'),
    createBiquadFilter: () => node('filter'),
    createOscillator: () => node('osc'),
    createStereoPanner: () => node('panner'),
  };
  audio.master = node('master');
  audio.buses = { sfx: node('sfx'), world: node('world'), ui: node('ui') };
  audio.ambience._sfxWet = node('wet');
  assert.equal(audio.shot('ar47', 10, 0.5), true);
  assert.ok(connections.some(([, dest]) => dest === 'wet'), 'tiro entra no eco do mundo');
  assert.ok(connections.some(([kind]) => kind === 'panner'), 'tiro tem direção (pan)');
  connections.length = 0;
  assert.equal(audio.shot('g19', 71), false, 'pistola além de 70 m: silêncio');
  assert.equal(connections.length, 0);
  assert.equal(audio.shotSilenced('m4', 56), false, 'silenciado além de 55 m: silêncio');
  assert.equal(audio.shotSilenced('m4', 20, -0.5), true);
});

test('combate: projétil sintético sem arma do catálogo carrega baseDamage explícito (regressão PR #513 CI)', () => {
  // Fixture de operative-abilities injeta bullet weapon:'test' damage:20 —
  // contrato legado: dano do projétil é a fonte. Sem baseDamage, zero.
  assert.ok(close(bulletDamage('test', 2, 'body', { baseDamage: 20 }), 20));
  assert.ok(close(bulletDamage('test', 2, 'head', { baseDamage: 20 }), 50));
  assert.ok(close(bulletDamage('test', 2, 'body', { baseDamage: 20, vestLevel: 1 }), 15));
  assert.equal(bulletDamage('test', 2, 'body'), 0);
  // arma real segue com teto duro mesmo com baseDamage explícito
  assert.equal(bulletDamage('g19', 31, 'body', { baseDamage: 20 }), 0);
});
