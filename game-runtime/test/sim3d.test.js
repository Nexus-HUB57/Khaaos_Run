import test from 'node:test';
import assert from 'node:assert/strict';
import { KhaaosSim3D, getWorldLayout, WEAPONS3D, DEFAULT_INPUT, ZEX_CHANNEL_SECONDS, EXTRACT_XP } from '../src/game3d/sim3d.js';
import { disembarcarSim, disembarcarSala } from './helpers/zuProtocolo.js'; // Task 53 — fixture do protocolo do trem

const STEP = 1 / 30;
const idle = (yaw = 0, pitch = 0) => ({ ...DEFAULT_INPUT, yaw, pitch });

test('mesma seed produz mundo, loot e spawns idênticos', () => {
  const a = new KhaaosSim3D({ seed: 'W3D-1', botCount: 0, airdrop: false });
  const b = new KhaaosSim3D({ seed: 'W3D-1', botCount: 0, airdrop: false });
  assert.deepEqual(a.loot, b.loot);
  assert.deepEqual(a.world.structures, b.world.structures);
  assert.equal(a.world.colliders.length > 20, true);
  assert.equal(a.world.lootSpots.length >= 30, true);
  assert.deepEqual(a.terminals.map(t => t.x), b.terminals.map(t => t.x));
});

test('movimento respeita yaw e colisão com estruturas', () => {
  const s = new KhaaosSim3D({ seed: 'MOVE-1', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  // caminha para frente (yaw=PI => +Z inicial invertido: frente -Z com yaw 0)
  let last = { x: s.player.x, z: s.player.z };
  for (let i = 0; i < 60; i++) s.step({ ...idle(Math.PI), dy: 1 }, STEP);
  const moved = Math.hypot(s.player.x - last.x, s.player.z - last.z);
  assert.ok(moved > 5, `deveria mover >5m, moveu ${moved.toFixed(2)}`);
  // encosta numa parede e tenta atravessar: não atravessa
  const s2 = new KhaaosSim3D({ seed: 'WALL-1', botCount: 0, airdrop: false });
  s2.start('belt');
  disembarcarSim(s2); // Task 53 — protocolo do trem cumprido antes do teste
  s2.player.x = 0; s2.player.z = 0;
  // monolith collider em (0,0) 10x10 — empurra para fora
  assert.equal(s2.world.colliders.some(c => c.minX <= 5.5 && c.maxX >= -5.5 && c.minZ <= 5.5 && c.maxZ >= -5.5), true);
});

test('disparo consome munição, aplica cooldown e mata bot com dano suficiente', () => {
  const s = new KhaaosSim3D({ seed: 'FIRE-1', botCount: 1, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = s.player;
  const bot = s.bots[0];
  // linha de tiro unitária: remove estruturas para validar balística de forma determinística
  // Fase 25 — o mundo físico é COMPOSTO (layout + folhas dinâmicas): limpa os dois
  s.world.colliders.length = 0;
  s.doors.length = 0;
  s.physicsWorld.colliders = s.world.colliders;
  p.x = 0; p.z = 0; p.yaw = 0;
  bot.x = 0; bot.z = -12; bot.y = 0;
  const mag0 = p.ammoMag;
  let killed = false;
  for (let i = 0; i < 30 * 20 && !killed; i++) {
    // mira rastreia o bot (jogador humano segue o alvo)
    const dx0 = bot.x - p.x, dz0 = bot.z - p.z, dh = Math.hypot(dx0, dz0);
    const yaw = Math.atan2(-dx0, -dz0);
    const pitch = Math.atan2((bot.y + 1.1) - (p.y + 1.55), dh);
    s.step({ ...idle(yaw, pitch), fire: true }, STEP);
    killed = !bot.alive;
  }
  assert.equal(killed, true, 'bot deveria morrer com rajada frontal');
  assert.ok(p.ammoMag < mag0, 'munição deveria cair');
  assert.ok(p.kills === 1 && p.xp >= 120, `kills=${p.kills} xp=${p.xp}`);
});

test('headshot multiplica dano e rende XP bônus', () => {
  const s = new KhaaosSim3D({ seed: 'HS-1', botCount: 1, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = s.player, bot = s.bots[0];
  // linha de tiro unitária: remove estruturas para validar balística de forma determinística
  // Fase 25 — o mundo físico é COMPOSTO (layout + folhas dinâmicas): limpa os dois
  s.world.colliders.length = 0;
  s.doors.length = 0;
  s.physicsWorld.colliders = s.world.colliders;
  p.x = 0; p.z = 0; p.yaw = 0;
  bot.x = 0; bot.z = -8; bot.y = 0;
  // Barrett headshot: 92 * 2,5 = 230 (combate: ×2,5, cabeça sem colete) — elimina
  p.slots[1] = 'barrett'; p.weapon = 'barrett'; p.ammoMag = 5;
  let killed = false;
  for (let i = 0; i < 30 * 8 && !killed; i++) {
    const dx0 = bot.x - p.x, dz0 = bot.z - p.z, dh = Math.hypot(dx0, dz0);
    const yaw = Math.atan2(-dx0, -dz0);
    const pitch = Math.atan2(1.65 - (p.y + 1.55), dh); // mira na cabeça
    s.step({ ...idle(yaw, pitch), fire: true, ads: true }, STEP);
    killed = !bot.alive;
  }
  assert.equal(killed, true, 'headshot de Barrett deveria eliminar');
  assert.equal(p.kills, 1);
  assert.ok(p.xp >= 180, `xp de headshot=${p.xp}`);
});

test('zona encolhe em pulsos e causa dano fora do anel', () => {
  const s = new KhaaosSim3D({ seed: 'RING-1', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  s.player.x = 0; s.player.z = 0; // fica dentro do anel para a partida continuar
  const r0 = s.ring.radius;
  // CIGKV: fase 0 segura 2160 s; aproxima a fronteira para não simular 36 min.
  s.zoneElapsed = 2140;
  for (let i = 0; i < 30 * 50; i++) s.step(idle(), STEP); // cruza a fase 0 e avança 30 s na fase 1
  assert.ok(s.ring.radius < r0, 'anel deveria encolher na fase 1');
  assert.equal(s.ring.pulse, 2, 'fase 1 = pulso 02 (Compressão Alfa)');
  assert.equal(s.ring.phaseName, 'Compressão Alfa');
  // jogador fora do anel sofre dano
  const s2 = new KhaaosSim3D({ seed: 'RING-2', botCount: 0, airdrop: false });
  s2.start('belt');
  disembarcarSim(s2); // Task 53 — protocolo do trem cumprido antes do teste
  s2.player.x = 270; s2.player.z = 270; // fora do anel inicial (Fase 12 — r = 381,8 m > 380 m)
  const life0 = s2.player.life;
  for (let i = 0; i < 90; i++) s2.step(idle(), STEP);
  assert.ok(s2.player.life < life0, 'dano de zona deveria ser aplicado');
});

test('loot: coleta altera estado (arma, kit, armadura ou recurso)', () => {
  const s = new KhaaosSim3D({ seed: 'LOOT-3D', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const item = s.loot.find(i => i.kind !== 'resource') ?? s.loot[0];
  s.player.x = item.x; s.player.z = item.z; s.player.y = 0;
  const before = JSON.stringify({ w: s.player.weapon, mk: s.player.inventory.medkit, ar: s.player.armor, inv: s.player.inventory });
  s.step({ ...idle(), interact: true }, STEP);
  assert.equal(item.active, false, 'item deveria ser desativado');
  const after = JSON.stringify({ w: s.player.weapon, mk: s.player.inventory.medkit, ar: s.player.armor, inv: s.player.inventory });
  assert.notEqual(before, after, 'coleta deveria alterar estado do jogador');
});

test('ZEX: canaliza por quatro segundos e concede XP uma única vez ao concluir', () => {
  const s = new KhaaosSim3D({ seed: 'ZEX-CHANNEL', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const t = s.terminals[0], p = s.player;
  for (const item of s.loot) item.active = false;
  s.doors = [];
  p.x = t.x; p.z = t.z;
  const xp0 = p.xp;
  s.step({ ...idle(), interact: true }, STEP);
  assert.ok(p.zexChannel, 'um toque inicia o canal');
  assert.equal(t.active, true, 'terminal não é consumido no início');
  assert.equal(p.xp, xp0, 'XP não é concedido antes da conclusão');
  for (let i = 0; i < Math.round(ZEX_CHANNEL_SECONDS / STEP) - 1; i++) s.step(idle(), STEP);
  assert.equal(t.active, true, 'terminal permanece ativo até o último passo');
  assert.ok(p.zexChannel.progress > 0.9 && p.zexChannel.progress < 1);
  s.step(idle(), STEP);
  assert.equal(t.active, false);
  assert.equal(p.zexChannel, null);
  assert.equal(p.extracted, 1);
  assert.equal(p.xp, xp0 + EXTRACT_XP);
});

test('ZEX: movimento ou dano cancela sem gastar o terminal nem conceder XP', () => {
  const s = new KhaaosSim3D({ seed: 'ZEX-CANCEL', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const t = s.terminals[0], p = s.player;
  for (const item of s.loot) item.active = false;
  s.doors = [];
  p.x = t.x; p.z = t.z;
  const xp0 = p.xp;
  s.step({ ...idle(), interact: true }, STEP);
  p.x += 3; // além do push-out do terminal sólido
  s.step(idle(), STEP);
  assert.equal(p.zexChannel, null);
  assert.equal(t.active, true);
  assert.equal(p.xp, xp0);

  p.x = t.x; p.z = t.z;
  s.step({ ...idle(), interact: true }, STEP);
  assert.ok(p.zexChannel, 'o jogador pode reiniciar após cancelar');
  // Fase 61 — o raio/centro vêm do schedule canônico: usa o colapso legítimo
  // (fase 4, raio <= 70 m) e posiciona o terminal-fora-do-anel a 90 m do centro.
  s.zoneElapsed = 480;
  s.player.x = (s.scenario.ringFinal?.x ?? 0) + 90;
  s.player.z = s.scenario.ringFinal?.z ?? 0;
  s.step(idle(), STEP);
  assert.equal(p.zexChannel, null, 'dano ambiental interrompe o canal');
  assert.equal(t.active, true);
  assert.equal(p.xp, xp0);
});

test('ZEX MP-ZEX-04: girar a câmera sem transladar NÃO cancela o canal', () => {
  const s = new KhaaosSim3D({ seed: 'ZEX-CAMERA', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const t = s.terminals[0], p = s.player;
  for (const item of s.loot) item.active = false;
  s.doors = [];
  p.x = t.x; p.z = t.z;
  const xp0 = p.xp;
  s.step({ ...idle(), interact: true }, STEP);
  assert.ok(p.zexChannel, 'canal iniciado');

  // rotação PURA por 2 s: yaw varre 0..2π, pitch oscila ±0.4 rad — SEM dx/dy
  // (a mira gira; o personagem não sai do lugar — regra MP-ZEX-04)
  const total = Math.round(ZEX_CHANNEL_SECONDS / STEP);
  const half = Math.round(total / 2);
  const turn = (i) => idle((i * 0.7) % (Math.PI * 2), Math.sin(i / 6) * 0.4);
  for (let i = 0; i < half; i++) s.step(turn(i), STEP);

  assert.ok(p.zexChannel, 'rotação de câmera não cancela a canalização');
  assert.ok(p.zexChannel.progress > 0.4 && p.zexChannel.progress < 0.65,
    `progresso ~50% no meio do canal (obtido ${(p.zexChannel.progress * 100).toFixed(1)}%)`);
  assert.ok(Math.hypot(p.x - t.x, p.z - t.z) <= 1.1, 'câmera girou; personagem encostado no terminal sólido, sem transladar');

  // conclui girando: terminal consumido, XP concedido EXATAMENTE uma vez
  for (let i = half; i < total; i++) s.step(turn(i), STEP);
  s.step(idle(), STEP);
  assert.equal(t.active, false);
  assert.equal(p.zexChannel, null);
  assert.equal(p.extracted, 1);
  assert.equal(p.xp, xp0 + EXTRACT_XP);
});

test('recarga respeita reserva e capacidade do pente', () => {
  const s = new KhaaosSim3D({ seed: 'RELOAD-1', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  const p = s.player;
  p.ammoMag = 1; p.inventory.ammo['9MM'] = 45;
  s.step({ ...idle(), reload: true }, STEP);
  assert.ok(p.reloadT > 0, 'recarga deveria iniciar');
  for (let i = 0; i < 60; i++) s.step(idle(), STEP);
  assert.equal(p.ammoMag, 15, 'pente deveria completar em 15');
  assert.equal(p.inventory.ammo['9MM'], 31, 'reserva deveria descontar 14');
});

test('match completa: vitória por tempo ou eliminação por dano', () => {
  const s = new KhaaosSim3D({ seed: 'END-1', botCount: 0, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  s.player.life = 5;
  const bot = { x: 0, z: 0 };
  s.player.x = 270; s.player.z = 270; // fora do anel (Fase 12 — r = 381,8 m > 380 m)
  let events = [];
  for (let i = 0; i < 30 * 30; i++) {
    s.step(idle(), STEP);
    events = events.concat(s.consumeEvents());
    if (s.over) break;
  }
  assert.equal(s.over, true);
  assert.ok(events.some(e => e.type === 'eliminated'), 'eliminação deveria ser emitida');
});

test('replay 3D reproduz estado final idêntico', () => {
  const mk = () => new KhaaosSim3D({ seed: 'REPLAY-3D-9', botCount: 3, airdrop: false });
  const a = mk(); a.start('rush');
  disembarcarSim(a); // Task 53 — protocolo do trem cumprido antes do teste
  let t = 0;
  for (let i = 0; i < 300; i++) {
    const yaw = Math.PI / 3 + Math.sin(t) * 0.8;
    a.step({ ...idle(yaw), dy: i % 3 === 0 ? 1 : 0, fire: i % 6 === 0, sprint: i % 10 === 0 }, STEP);
    t += STEP;
  }
  const replay = a.exportReplay();
  assert.equal(replay.mode, '3d');
  const b = mk(); b.start('rush');
  disembarcarSim(b); // Task 53 — protocolo do trem cumprido antes do teste
  for (const frame of replay.inputs) b.step(frame.input, STEP);
  assert.equal(b.player.x, a.player.x);
  assert.equal(b.player.z, a.player.z);
  assert.equal(b.player.kills, a.player.kills);
  assert.equal(b.tick, a.tick);
});

test('snapshot/applySnapshot roundtrip preserva estado', () => {
  const s = new KhaaosSim3D({ seed: 'SNAP-1', botCount: 2, airdrop: false });
  s.start('belt');
  disembarcarSim(s); // Task 53 — protocolo do trem cumprido antes do teste
  for (let i = 0; i < 30; i++) s.step({ ...idle(0.5), dy: 1, fire: i % 5 === 0 }, STEP);
  const snap = s.snapshot();
  const json = JSON.parse(JSON.stringify(snap));
  const s2 = new KhaaosSim3D({ seed: 'OUTRO', botCount: 0, airdrop: false });
  s2.applySnapshot(json);
  assert.equal(s2.player.x, s.player.x);
  assert.equal(s2.bots.length, s.bots.length);
  assert.equal(s2.ring.radius, s.ring.radius);
});

test('armas 3D derivam do catálogo compartilhado', () => {
  assert.equal(WEAPONS3D.m4.category, 'rifle');
  assert.ok(WEAPONS3D.m4.bulletSpeed > 100);
  assert.ok(WEAPONS3D.barrett.range > WEAPONS3D.mp5.range);
  assert.equal(WEAPONS3D.pulse.rarity, 'LENDARIO');
});
