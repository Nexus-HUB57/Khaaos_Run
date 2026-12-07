// Khaaos Run — Diagnóstico morte-25s — a morte em ~25 s nos retestes
// automatizados é um ARTEFATO do ambiente de teste, não bug do jogo.
//
// O que estes testes ancoram (sim real, seed CIGKV-3D-01):
// 1. Um bot com linha de visão elimina o jogador PARADO dentro da zona
//    segura em ~15–25 s de jogo, com `eliminated.by` = id do bot e ZERO
//    dano de ring — o mecanismo da "morte em 25 s" é tiro de bot contra
//    jogador parado em campo aberto, não o ring.
// 2. A tela de eliminação nomeia o assassino (instrumentação desta PR):
//    `enterSpectate` lê `e.by` — sem isso nenhum reteste ao vivo consegue
//    dizer quem matou o jogador sem abrir o console.
// 3. Os limites do relógio lento estão pinados: simDt ≤ 0,1 s e no máximo
//    5 passos fixos por frame — a 4 FPS o cronômetro do jogo anda a ~0,4×
//    do tempo real, então "25 s de jogo" são ~60 s reais após o desbloqueio
//    (≈ 2,2 min reais de partida — a mesma ordem dos 2 min do Lucas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { SIM_DT_CAP_S } from '../src/game3d/perf3d.js';
import { disembarcarSim } from './helpers/zuProtocolo.js';

const STEP = 1 / 30;
const idle = (yaw = 0, pitch = 0) => ({ ...DEFAULT_INPUT, yaw, pitch });

test('Morte-25s: bot elimina jogador parado dentro da zona segura — sem dano de ring, eliminated.by = id do bot', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 1 });
  sim.start('rush');
  assert.equal(disembarcarSim(sim), true, 'protocolo do trem cumprido');
  // linha de tiro limpa: remove colisores (mesmo padrão do teste FIRE-1)
  sim.world.colliders.length = 0;
  sim.doors.length = 0;
  sim.physicsWorld.colliders = sim.world.colliders;
  const p = sim.player, bot = sim.bots[0];
  // jogador parado bem dentro do anel (100 m do centro — o anel só encolhe
  // abaixo de 100 m depois de ~240 s de zona) e bot a 10 m, com visão
  p.x = 0; p.z = 100; p.y = 0; p.onGround = true; p.dropPhase = null; p.zuShieldT = 0;
  bot.x = 0; bot.z = 90; bot.y = 0; bot.onGround = true; bot.dropPhase = null;
  bot.trainOnboard = false; bot.zuShieldT = 0;
  bot.weapon = 'm4'; bot.slots[1] = 'm4'; // determinístico (não sorteado)
  const tick0 = sim.tick;
  const events = [];
  let lastDist = 0, lastRadius = 0;
  for (let i = 0; i < 30 * 150 && !sim.over; i++) {
    sim.step(idle(), STEP);
    events.push(...sim.consumeEvents());
    lastDist = Math.hypot(p.x - sim.ring.x, p.z - sim.ring.z);
    lastRadius = sim.ring.radius;
  }
  const eliminated = events.find((e) => e.type === 'eliminated');
  assert.ok(eliminated, 'jogador parado deveria ser eliminado pelo bot');
  assert.equal(eliminated.by, bot.id, `eliminated.by deveria ser o bot (${bot.id}), foi ${eliminated.by}`);
  const deathAt = (sim.tick - tick0) / 30;
  assert.ok(deathAt <= 60, `morte deveria vir em ≤60 s de jogo (veio em ${deathAt.toFixed(1)} s)`);
  assert.equal(events.filter((e) => e.type === 'hurt' && e.kind === 'ring').length, 0, 'nenhum dano de ring no jogador parado');
  assert.equal(events.filter((e) => e.type === 'ringOutside').length, 0, 'nenhum diagnóstico ringOutside — não houve dano de anel');
  assert.ok(lastDist <= lastRadius, `jogador morreu DENTRO do anel (dist ${lastDist.toFixed(1)} m ≤ raio ${lastRadius.toFixed(1)} m)`);
});

test('Morte-25s: tela de eliminação nomeia o assassino (enterSpectate usa e.by)', () => {
  const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const start = mainSrc.indexOf('enterSpectate(e)');
  assert.ok(start >= 0, 'enterSpectate existe');
  const block = mainSrc.slice(start, start + 2000);
  assert.ok(block.includes('e?.by'), 'enterSpectate lê o assassino do evento (e.by)');
  assert.ok(block.includes('por ${killer}'), 'feed de eliminação nomeia o assassino');
  const knocked = mainSrc.indexOf("case 'knocked':");
  assert.ok(knocked >= 0, 'case knocked existe');
  const kblock = mainSrc.slice(knocked, knocked + 900);
  assert.ok(kblock.includes('por ${attacker}'), 'feed de NOCAUTEADO nomeia o atacante');
});

test('Morte-25s: limites do relógio lento pinados (simDt ≤ 0,1 s, máx. 5 passos/frame)', () => {
  assert.equal(SIM_DT_CAP_S, 0.1, 'simDt é clampado em 0,1 s — a 4 FPS o relógio anda a ~0,4× do tempo real');
  const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  assert.ok(mainSrc.includes('guard++ < 5'), 'laço executa no máximo 5 passos fixos por frame');
});
