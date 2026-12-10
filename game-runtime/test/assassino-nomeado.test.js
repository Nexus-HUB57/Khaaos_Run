// Khaaos Run — Reteste 09-12, achado 1: ASSASSINO NUNCA NOMEADO
//
// Reteste ao vivo 2026-12-09 08:50–09:02 (build 857630a): a tela
// "VOCÊ FOI ELIMINADO" nunca mostrou "Você foi eliminado por ZHEERS-XX"
// em 5/5 partidas — só o vencedor do ring. A investigação achou 3 causas
// independentes (duas explicam 5/5 sozinhas):
//
// Causa 1 (CSS): a regra `body.spectating { display: none !important; }`
// (Fase 13, espectador remoto) escondia a barra do espectador e o feed
// exatamente quando o jogador local morria e entrava em espectador —
// `showSpectator` escrevia o assassino num elemento invisível. A regra
// agora só esconde esses dois elementos em `body.spectating-remote`.
// Causa 2 (tela final): `showEnd` não tinha campo `killer` e nenhum
// chamador o passava — o nome morria como variável local em
// `enterSpectate`. Agora `this.killer` persiste e `showEnd` o renderiza.
// Causa 3 (ancoragem): `lastHitBy` só era registrado no golpe do
// nocaute; dano de bot que feria sem nocautear não ancorava — se o ring
// (ou outro dano ambiental) desse o golpe final, `eliminated.by` era
// null. Agora `#hurtPlayer` ancora em qualquer dano de bot, como
// `#damageBot` e o servidor já faziam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D, DEFAULT_INPUT } from '../src/game3d/sim3d.js';
import { disembarcarSim } from './helpers/zuProtocolo.js';

const STEP = 1 / 30;
const idle = () => ({ ...DEFAULT_INPUT });

// Causa 3 — o assassino é ancorado no primeiro dano de bot, não só no
// golpe do nocaute: bot fere (sem nocautear) → ring dá o golpe final →
// 7 s de sangramento → `eliminated.by` é o bot.
test('assassino-nomeado: bot fere sem nocautear e o ring finaliza — eliminated.by é o bot', () => {
  const sim = new KhaaosSim3D({ seed: 'CIGKV-3D-01', botCount: 1 });
  sim.start('rush');
  assert.equal(disembarcarSim(sim), true, 'protocolo do trem cumprido');
  sim.world.colliders.length = 0;
  sim.doors.length = 0;
  sim.physicsWorld.colliders = sim.world.colliders;
  const p = sim.player, bot = sim.bots[0];
  p.x = 0; p.z = 100; p.y = 0; p.onGround = true; p.dropPhase = null; p.zuShieldT = 0;
  bot.x = 0; bot.z = 90; bot.y = 0; bot.onGround = true; bot.dropPhase = null;
  bot.trainOnboard = false; bot.zuShieldT = 0;
  bot.weapon = 'm4'; bot.slots[1] = 'm4';
  // 1) o bot fere o jogador (sem nocautear) — o primeiro dano já ancora.
  let wounded = false;
  for (let i = 0; i < 30 * 150 && !sim.over && !wounded; i++) {
    sim.step(idle(), STEP);
    sim.consumeEvents();
    if (p.life < 100) wounded = true;
  }
  assert.ok(wounded, 'o bot feriu o jogador antes do limite de 150 s');
  assert.equal(p.lastHitBy, bot.id, `primeiro dano de bot ancora lastHitBy (${p.lastHitBy})`);
  // 2) o jogador foge para FORA do anel (430 m > raio 380 m, dentro do
  // mundo) com vida 5 — o ring dá o golpe final, longe de qualquer bot.
  p.x = 430; p.z = 0; p.y = 0; p.onGround = true; p.dropPhase = null;
  p.life = 5; p.armor = 0; p.knocked = false;
  const events = [];
  for (let i = 0; i < 30 * 60 && !sim.over; i++) {
    sim.step(idle(), STEP);
    events.push(...sim.consumeEvents());
  }
  const eliminated = events.filter((e) => e.type === 'eliminated');
  assert.ok(eliminated.length >= 1, 'ao menos um eliminated emitido após o ring finalizar');
  for (const e of eliminated) {
    assert.equal(e.by, bot.id, `eliminated.by = o bot que feriu (${e.by})`);
    assert.equal(e.placement, 2, `eliminated.placement = #2 (${e.placement})`);
  }
});

// Causa 1 — a regra `body.spectating { display: none !important; }` NÃO
// pode listar a barra do espectador nem o feed: os dois são o único
// lugar onde o assassino aparece durante o espectador pós-morte. O modo
// remoto usa `body.spectating-remote` (que continua escondendo o feed).
test('assassino-nomeado: CSS não esconde a barra do espectador nem o feed em body.spectating', () => {
  const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
  // (^ âncora o início da REGRA — o comentário acima dela menciona
  // #spectatorBar e não pode entrar no match.)
  const m = css.match(/^body\.spectating[^{]*\{ display: none !important; \}/m);
  assert.ok(m, 'a regra body.spectating { display: none !important; } existe');
  assert.ok(!m[0].includes('#spectatorBar'), 'a barra do espectador NÃO está na lista body.spectating (ela nomeia o assassino)');
  assert.ok(!/body\.spectating\s+\.feed-panel/.test(m[0]), 'o feed NÃO está na lista body.spectating (ele registra "Você foi eliminado por…")');
  assert.ok(/body\.spectating-remote\s+\.feed-panel/.test(m[0]), 'o feed continua escondido no modo remoto (spectating-remote)');
});
