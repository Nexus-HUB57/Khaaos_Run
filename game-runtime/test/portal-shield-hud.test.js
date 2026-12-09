// Khaaos Run — Reteste 09-12, achado 3: ESCUDO DO PORTAL NÃO OBSERVADO
//
// Reteste ao vivo 2026-12-09 08:50–09:02 (build 857630a): em Barburhen
// (modo portal), nenhum texto "ESCUDO" apareceu no HUD no spawn nem
// durante a partida — ao contrário do CIGKV ("ESCUDO ZU 15s").
//
// Causa (só exibição — a mecânica existia): o texto do escudo vivia
// dentro de `updateTrainHud()`, abaixo do gate `if (!info) return;` — e
// `info` só existe quando há trem (`trainT` não-nulo). No portal o
// escudo mecânico existe (15 s desde o `start()`), mas a função retornava
// antes de exibi-lo. O mesmo vale para o servidor: `snapshot().zuTrain`
// era null no portal. O fix: o texto do escudo é calculado pela função
// pura `shieldStatusText` (hud3d.js) e exibido ANTES do gate; o servidor
// passa a enviar `zuTrain` no portal (phase 'portal', shieldS do
// jogador). Nada na mecânica mudou: 15 s de escudo + 30 s de proteção,
// sem renovação no portal (não há desbloqueio de trem).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { shieldStatusText } from '../src/game3d/hud3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';

// A condição que matava o HUD: no portal o escudo existe (15 s) mas
// `snapshot().train` é null — é exatamente por isso que o ramo do escudo
// nunca era alcançado.
test('portal-shield-hud: no portal o escudo mecânico existe (15 s) mesmo sem trem', () => {
  const sim = new KhaaosSim3D({ seed: 'BARBURHEN-3D-01', scenarioId: 'Barburhen', botCount: 1 });
  sim.start('belt');
  assert.equal(sim.player.zuShieldT, ZU_TRAIN.GRACE_S, 'escudo de pouso de 15 s no portal');
  assert.equal(sim.snapshot().train, null, 'não há trem no portal — a condição que matava o HUD');
});

// shieldStatusText — os 3 casos: portal com escudo, portal sem escudo,
// trem com escudo.
test('portal-shield-hud: shieldStatusText — portal exibe o escudo sem vagão', () => {
  assert.equal(
    shieldStatusText({ shieldS: 15, wagonOf: null, outside: false, wagons: ZU_TRAIN.WAGONS }),
    'ESCUDO ZU 15s // DENTRO DA ZONA SEGURA',
    'portal + escudo cheio, dentro do anel',
  );
  assert.equal(
    shieldStatusText({ shieldS: 14.2, wagonOf: 0, outside: true, wagons: ZU_TRAIN.WAGONS }),
    'ESCUDO ZU 15s // VAGÃO 1/10 // ADENTRE A ZONA SEGURA',
    'trem + escudo fracionário (ceil) + vagão + fora do anel',
  );
  assert.equal(
    shieldStatusText({ shieldS: 0.4, wagonOf: null, outside: null, wagons: ZU_TRAIN.WAGONS }),
    'ESCUDO ZU 1s // ADENTRE A ZONA SEGURA',
    'último segundo do escudo (ceil 0.4 → 1)',
  );
  assert.equal(
    shieldStatusText({ shieldS: 0, wagonOf: null, outside: false, wagons: ZU_TRAIN.WAGONS }),
    null,
    'sem escudo não há texto (o fluxo do trem segue abaixo)',
  );
  assert.equal(
    shieldStatusText({ shieldS: null, wagonOf: null, outside: false, wagons: ZU_TRAIN.WAGONS }),
    null,
    'escudo desconhecido (null) não exibe nada',
  );
});

// O fix estrutural: dentro de updateTrainHud, o ramo do escudo (via
// shieldStatusText) vem ANTES do gate `if (!info) return;`.
test('portal-shield-hud: updateTrainHud calcula o escudo ANTES do gate do trem', () => {
  const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const start = mainSrc.indexOf('updateTrainHud() {');
  assert.ok(start >= 0, 'updateTrainHud existe');
  const fn = mainSrc.slice(start, start + 6000);
  const shieldAt = fn.indexOf('shieldStatusText(');
  const gateAt = fn.indexOf('if (!info) return;');
  assert.ok(shieldAt >= 0, 'updateTrainHud usa shieldStatusText');
  assert.ok(gateAt >= 0, 'o gate do trem existe');
  assert.ok(shieldAt < gateAt, `escudo (${shieldAt}) calculado ANTES do gate (${gateAt}) — no portal o gate retorna sem exibir nada`);
});

// Online: no portal o snapshot passa a trazer zuTrain (phase 'portal')
// com o escudo do jogador, decaindo com o tempo.
test('portal-shield-hud: no portal o snapshot da sala traz zuTrain com shieldS 15', () => {
  const room = new MatchRoom3D({ id: 'portal-hud-test', seed: 'TESTE-3D', region: 'sa-east', capacity: 16, botFill: 1, airdrop: false, scenarioId: 'Barburhen' });
  room.addPlayer('p1', 'JOGADOR-1');
  assert.ok(room.start('p1', 'belt'));
  const snap0 = room.snapshot('p1');
  assert.ok(snap0.zuTrain !== null, 'zuTrain existe no portal (antes era null)');
  assert.equal(snap0.zuTrain.phase, 'portal', 'phase portal');
  assert.equal(snap0.zuTrain.shieldS, 15, 'shieldS 15 no start');
  assert.equal(snap0.zuTrain.wagon, null, 'sem vagão no portal');
  assert.equal(snap0.zuTrain.combatLocked, false, 'sem trava de combate no portal');
  for (let i = 0; i < 100; i++) room.tick(1 / 20); // 5 s de jogo
  const snap5 = room.snapshot('p1');
  assert.ok(snap5.zuTrain.shieldS < 12, `shieldS decai com o tempo (medido: ${snap5.zuTrain.shieldS})`);
  assert.ok(snap5.zuTrain.shieldS > 8, `shieldS não zerou em 5 s (medido: ${snap5.zuTrain.shieldS})`);
});
