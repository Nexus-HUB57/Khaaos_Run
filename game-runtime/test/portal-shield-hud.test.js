// Khaaos Run — Reteste 09-12, achado 3: ESCUDO DO PORTAL NÃO OBSERVADO
//
// Reteste ao vivo 2026-12-09 08:50–09:02 (build 857630a): em Barburhen
// (modo portal, na época), nenhum texto "ESCUDO" apareceu no HUD no spawn
// nem durante a partida — ao contrário do CIGKV ("ESCUDO ZU 15s").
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
//
// Decisão do Lucas (2026-12-09): trem nos 4 mundos — o modo portal sai.
// Os testes de sim/sala abaixo viraram equivalentes de TREM (o escudo
// nasce zerado no embarque e entra em vigor no pouso; o snapshot traz
// phase 'embarque' e trava de combate). Os testes da função pura
// `shieldStatusText` e da ordem-fonte em `updateTrainHud` não mudam: a
// função não conhece modos, e o gate continua existindo no código.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KhaaosSim3D } from '../src/game3d/sim3d.js';
import { shieldStatusText } from '../src/game3d/hud3d.js';
import { MatchRoom3D } from '../server/room3d.js';
import { ZU_TRAIN } from '../src/shared/zuTrain.js';

// No trem o escudo nasce ZERADO no embarque (só entra em vigor no pouso
// — salto/desembarque) e o snapshot TEM trem desde o start. É o
// equivalente de trem do antigo teste do portal (o escudo de 15 s no
// portal não existe mais: Barburhen embarca no Zu desde a decisão 09-12).
test('portal-shield-hud: no trem o escudo nasce zerado no embarque (pouso dá 15 s)', () => {
  const sim = new KhaaosSim3D({ seed: 'BARBURHEN-3D-01', scenarioId: 'Barburhen', botCount: 1 });
  sim.start('belt');
  assert.equal(sim.player.zuShieldT, 0, 'escudo zerado no embarque (só entra em vigor no pouso)');
  assert.equal(sim.player.trainOnboard, true, 'jogador a bordo no embarque');
  const snap = sim.snapshot();
  assert.ok(snap.train !== null, 'há trem desde o start — a condição que matava o HUD não existe no trem');
  assert.equal(snap.train.phase, 'embarque', 'fase embarque no start');
  assert.equal(snap.train.shieldS, 0, 'escudo zerado no snapshot do embarque');
  // Desembarque do vagão 0 (chegada aos 16 s): o jogador pousa com o
  // escudo de pouso de 15 s — a mesma mecânica que o portal tinha no start.
  const DT = 1 / 30;
  for (let i = 0; i < 30 * 70 && sim.player.trainOnboard; i++) sim.step({ dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false, sprint: false, jump: false, interact: false, reload: false, medkit: false, slot: 0, ability: false }, DT);
  assert.equal(sim.player.trainOnboard, false, 'jogador desembarcou do vagão 0');
  assert.ok(sim.player.zuShieldT > 14, `escudo de pouso de 15 s no desembarque (medido: ${sim.player.zuShieldT})`);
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
    'ESCUDO ZU 15s // ADENTRE A ZONA SEGURA',
    'trem + escudo fracionário (ceil) + fora do anel — sem vagão em solo (veredito 2026-12-14)',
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
// shieldStatusText) vem ANTES do gate `if (!info) {`.
test('portal-shield-hud: updateTrainHud calcula o escudo ANTES do gate do trem', () => {
  const mainSrc = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');
  const start = mainSrc.indexOf('updateTrainHud() {');
  assert.ok(start >= 0, 'updateTrainHud existe');
  const fn = mainSrc.slice(start, start + 6000);
  const shieldAt = fn.indexOf('shieldStatusText(');
  const gateAt = fn.indexOf('if (!info) {');
  assert.ok(shieldAt >= 0, 'updateTrainHud usa shieldStatusText');
  assert.ok(gateAt >= 0, 'o gate do trem existe');
  assert.ok(shieldAt < gateAt, `escudo (${shieldAt}) calculado ANTES do gate (${gateAt}) — no portal o gate retorna sem exibir nada`);
});

// Online: no trem o snapshot traz zuTrain (phase 'embarque') com o escudo
// do jogador zerado no embarque e a trava de combate ligada. É o
// equivalente de trem do antigo teste do portal (phase 'portal', shieldS
// 15, sem trava) — Barburhen embarca no Zu desde a decisão 09-12.
test('portal-shield-hud: no trem o snapshot da sala traz zuTrain com phase embarque e trava de combate', () => {
  const room = new MatchRoom3D({ id: 'portal-hud-test', seed: 'TESTE-3D', region: 'sa-east', capacity: 16, botFill: 1, airdrop: false, scenarioId: 'Barburhen' });
  room.addPlayer('p1', 'JOGADOR-1');
  assert.ok(room.start('p1', 'belt'));
  const snap0 = room.snapshot('p1');
  assert.ok(snap0.zuTrain !== null, 'zuTrain existe no trem desde o start');
  assert.equal(snap0.zuTrain.phase, 'embarque', 'phase embarque no start');
  assert.equal(snap0.zuTrain.shieldS, 0, 'shieldS 0 no embarque (escudo só no pouso)');
  assert.equal(snap0.zuTrain.wagon, 0, 'jogador no vagão 0');
  assert.equal(snap0.zuTrain.combatLocked, true, 'combate travado até a chegada + 15 s');
  assert.ok(snap0.zuTrain.combatLockedUntil > Date.now(), 'desbloqueio de combate no futuro');
  for (let i = 0; i < 100; i++) room.tick(1 / 20); // 5 s de jogo
  const snap5 = room.snapshot('p1');
  assert.equal(snap5.zuTrain.shieldS, 0, 'escudo segue zerado a bordo (sem pouso, sem escudo)');
  assert.equal(snap5.zuTrain.combatLocked, true, 'combate segue travado a bordo');
});
