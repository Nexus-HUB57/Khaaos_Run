// Comandos mobile estilo FreeFire (Lucas, moto g(100), 2026-12-15):
// "os comandos estão difíceis... alguns implicam no teclado?! Como acessar
// o F, O e E?" — recurso preso a tecla é recurso inexistente no celular.
// Trava a gramática: botão único de postura (1 toque agacha, 2 deita,
// toque levanta; deitado + movimento = rastejar), troca de arma por toque,
// botão contextual de coleta, auditoria tecla→toque completa e arrasto de
// câmera que nunca atira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TOUCH_ACTIONS, createPostureButton, postureInput, weaponSlotForTap,
  interactPromptText, POSTURE_DOUBLE_TAP_MS,
} from '../src/game3d/touchControls3d.js';
import { getWorldLayout, stepActorMovement, rayCharacter, PRONE_CRAWL_MULT } from '../src/game3d/sim3d.js';
import { createDragFireGuard } from '../src/game3d/dragFireGuard.js';

const world = getWorldLayout('comandos-mobile');
const actor = () => ({
  x: 0, y: 0, z: 0, vy: 0, yaw: 0, pitch: 0, speed: 5.2, weapon: 'g19',
  stamina: 100, onGround: true, moving: false, sprinting: false, ads: false,
  crouching: false, prone: false, sliding: false, slideT: 0, dropPhase: null,
});
const input = (over = {}) => ({ dx: 0, dy: 0, yaw: 0, pitch: 0, ...over });

test('postura: 1 toque agacha já, 2º rápido deita, toque levanta', () => {
  const b = createPostureButton();
  assert.equal(b.posture, 'stand');
  assert.equal(b.tap(1000), 'crouch');            // responde na hora
  assert.equal(b.tap(1000 + POSTURE_DOUBLE_TAP_MS - 50), 'prone');
  assert.equal(b.tap(5000), 'stand');             // deitado: toque levanta
});

test('postura: agachado há tempo, toque levanta (não deita sem querer)', () => {
  const b = createPostureButton();
  b.tap(0);
  assert.equal(b.tap(POSTURE_DOUBLE_TAP_MS + 400), 'stand');
  // e o ciclo recomeça limpo: toque agacha, duplo deita
  assert.equal(b.tap(2000), 'crouch');
  assert.equal(b.tap(2150), 'prone');
});

test('postura: duplo toque em escala humana (700 ms) deita — janela 900 ms', () => {
  // Veredito Lucas no G100 (2026-12-16): "não consegui abaixar ou
  // rastejar". Com a janela antiga de 380 ms, o 2º toque a 700 ms
  // virava "levantar" (provado vermelho no estado antigo). Decisão
  // dele: janela de 900 ms; toque parado (>900 ms) levanta.
  assert.equal(POSTURE_DOUBLE_TAP_MS, 900);
  const b = createPostureButton();
  assert.equal(b.tap(0), 'crouch');
  assert.equal(b.tap(700), 'prone');   // polegar humano, não automação
  assert.equal(b.tap(5000), 'stand');
  const c = createPostureButton();
  assert.equal(c.tap(0), 'crouch');
  assert.equal(c.tap(901), 'stand');   // parado levanta, não deita
});

test('postura → input da sim: crouch/prone exclusivos', () => {
  assert.deepEqual(postureInput('stand'), { crouch: false, prone: false });
  assert.deepEqual(postureInput('crouch'), { crouch: true, prone: false });
  assert.deepEqual(postureInput('prone'), { crouch: false, prone: true });
});

test('deitado + movimento = rastejar: lento, sem sprint/slide/salto/vault', () => {
  const a = actor(); a.x = 0; a.z = 260; // plano do spawn (vale F1 tem inclinação)
  for (let i = 0; i < 60; i++) stepActorMovement(a, input({ dy: -1, prone: true, sprint: true }), 1 / 60, world);
  assert.equal(a.prone, true);
  assert.equal(a.sprinting, false);
  assert.equal(a.sliding, false);
  assert.ok(Math.abs((260 - a.z) - 5.2 * PRONE_CRAWL_MULT) < 0.2, `rastejo ${260 - a.z} m em 1 s`);
  // salto deitado não sai do chão (primeiro levanta no botão de postura)
  const b = actor();
  stepActorMovement(b, input({ prone: true, jump: true }), 0.2, world);
  assert.equal(b.onGround, true);
  assert.equal(b.y, 0);
  // agachado continua mais rápido que deitado (hierarquia de postura)
  const c = actor(); c.x = 0; c.z = 260;
  for (let i = 0; i < 60; i++) stepActorMovement(c, input({ dy: -1, crouch: true }), 1 / 60, world);
  assert.ok((260 - c.z) > (260 - a.z), `agachado ${260 - c.z} > rastejando ${260 - a.z}`);
});

test('deitado abaixa a cápsula: cobertura baixa protege, cabeça desce', () => {
  const standing = { x: 0, y: 0, z: 0 };
  const prone = { x: 0, y: 0, z: 0, prone: true };
  // tiro a 1,2 m de altura: acerta quem está em pé, passa sobre quem deitou
  assert.ok(rayCharacter(0, 1.2, 10, 0, 0, -1, standing, 20));
  assert.equal(rayCharacter(0, 1.2, 10, 0, 0, -1, prone, 20), null);
  // tiro rasante ainda acerta o deitado (não é invencibilidade)
  assert.ok(rayCharacter(0, 0.3, 10, 0, 0, -1, prone, 20));
});

test('trocar de arma por toque: alterna 1↔2, sem secundária não finge', () => {
  assert.equal(weaponSlotForTap(1, { 1: 'g19', 2: 'ar47' }), 2);
  assert.equal(weaponSlotForTap(2, { 1: 'g19', 2: 'ar47' }), 1);
  assert.equal(weaponSlotForTap(1, { 1: 'g19' }), null);
});

test('botão contextual: no toque é TOQUE/SEGURE, no desktop segue [E]', () => {
  assert.equal(interactPromptText('coletar', 'AR-47', { touch: true }), 'TOQUE · COLETAR AR-47');
  assert.equal(interactPromptText('reviver', 'KHAEL — 40%', { touch: true, hold: true }), 'SEGURE · REVIVER KHAEL — 40%');
  assert.equal(interactPromptText('coletar', 'AR-47'), '[E] Coletar AR-47');
});

test('auditoria: toda tecla de ação tem equivalente de toque nomeado', () => {
  const byAction = Object.fromEntries(TOUCH_ACTIONS.map(a => [a.action, a]));
  for (const action of ['sprint', 'jump', 'posture', 'reload', 'interact', 'ability',
    'medkit', 'eat', 'drink', 'throw', 'gloo', 'weapon', 'map', 'view', 'fire', 'ads']) {
    assert.ok(byAction[action]?.touch, `${action} sem toque`);
    assert.ok(byAction[action]?.label, `${action} sem rótulo`);
  }
  // e cada equivalente existe de fato: anel/chips no index.html;
  // recarregar/comer/beber vivem nas figuras da Packbag (Lucas
  // 2026-12-27: tudo em figuras, sem escrita nem ícones) renderizadas
  // pelo HUD — munições=reload, ração=eat, água=drink.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');
  const packbagTouch = { reload: 'reload', eat: 'racao', drink: 'agua' };
  for (const a of TOUCH_ACTIONS) {
    if (packbagTouch[a.touch]) {
      assert.ok(hud.includes(`data-packbag-use="${packbagTouch[a.touch]}"`)
        || (hud.includes(`id: '${packbagTouch[a.touch]}'`)
          && hud.includes('data-packbag-use="${item.id}"')),
        `figura ${a.touch} ausente na Packbag`);
      continue;
    }
    if (['joystick', 'lookPad', 'weaponPanel', 'mapBtn', 'viewBtn'].includes(a.touch)) {
      assert.ok(html.includes(`id="${a.touch === 'joystick' ? 'joyBase' : a.touch}"`), `${a.touch} ausente no HTML`);
    } else if (a.touch === 'posture') {
      assert.ok(html.includes('id="postureBtn"'), 'postureBtn ausente');
    } else if (a.touch === 'interact') {
      assert.ok(html.includes('id="interactPrompt"'), 'botão contextual ausente');
    } else {
      assert.ok(html.includes(`data-key="${a.touch}"`) || html.includes(`data-tap="${a.touch}"`),
        `botão ${a.touch} ausente no HTML`);
    }
  }
  // nenhum botão touch rotulado com letra de teclado (o veredito do Lucas)
  assert.ok(!/class="tbtn[^"]*"[^>]*>[A-Z]</.test(html), 'botão touch com letra de teclado');
});

test('arrastar a câmera nunca atira (desktop: guarda corta e suprime)', () => {
  const g = createDragFireGuard();
  assert.equal(g.pointerDown(0), true);           // clique p/ atirar: imediato
  assert.equal(g.pointerMove(120, 0, 60), true);  // virou arrasto: corta
  assert.equal(g.suppressed, true);
  assert.equal(g.pointerMove(200, 0, 80), false); // segue suprimido
  assert.equal(g.pointerUp(), false);
});
