// Khaaos Run — ícones dos botões + avisos do Ponto de Resgate
// (Lucas 2026-12-20 noite): "preciso de ícones tipo FreeFire nos botões —
// só o de tiro com fogo que tá legal" + "quando fica só um sobrevivente ou
// acaba o tempo do Rings e começa o cronômetro da retirada, criar dois
// avisos: por cinco segundos em pop-up 'Vá até o Ponto de Resgate' e
// 7 segundos depois 'O Ponto de Resgate está marcado com KR no Mapa'".
// Botões estavam infantilizados (emoji misturado, "meio Roblox demais"):
// família única de ícones SVG originais (silhueta cheia, leitura em 1 s,
// sem copiar asset externo). O 🔥 do tiro, exceção aprovada até
// 2026-12-29, saiu também (Lucas: chamas Roblox fora): fuzil em perfil
// NE com clarão geométrico no tiro, faca diagonal no golpe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RESCUE_ALERT, rescueAlertAt } from '../src/game3d/extraction3d.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');

const EMOJI_BOTOES = ['🎒', '◎', '🧍', '🧎', '🛌', '≫', '✋', '⤒', '↻', '💣', '🧊', '◇', '🔦', '✚', '🍖', '💧', '🔥'];

test('botões touch: família SVG única, sem emoji infantilizado (nem o fogo)', () => {
  const touch = html.slice(html.indexOf('class="touch-actions"'), html.indexOf('</div>\n    </div>', html.indexOf('class="packbag-panel')));
  for (const emoji of EMOJI_BOTOES) {
    assert.ok(!touch.includes(emoji), `emoji ${emoji} ainda nos botões touch/Packbag`);
  }
  // Tiro/golpe: SVG próprio alternado pelo HUD junto do rótulo
  // ATIRAR/GOLPEAR — nenhum emoji no cluster touch.
  assert.match(touch, /data-key="fire"[^>]*>.*data-fire-icon="gun".*<svg class="kr-icon"/s, 'fuzil SVG no tiro');
  assert.match(touch, /data-fire-icon="melee" hidden><svg class="kr-icon"/, 'faca SVG no golpe (oculta no tiro)');
  assert.ok(!touch.includes('🔥'), 'sem 🔥 nos botões touch/Packbag');
  assert.match(hud, /data-fire-icon/, 'HUD alterna o ícone do botão de fogo');
  assert.match(hud, /meleeWeapon \? 'melee' : 'gun'/, 'ícone segue a arma (melee × gun)');
  // Botões do anel carregam ícone SVG próprio. A Packbag saiu do
  // HTML estático: Lucas 2026-12-27 mandou tudo em figuras, sem
  // escrita e sem ícones — figuras renderizadas pelo HUD.
  const botoes = [...touch.matchAll(/<button class="tbtn[^"]*"[^>]*>(.*?)<\/button>/g)];
  assert.ok(botoes.length >= 7, `botões encontrados: ${botoes.length}`); // anel de combate
  for (const [, inner] of botoes) {
    assert.match(inner, /<svg class="kr-icon"/, `botão sem ícone SVG: ${inner.slice(0, 80)}`);
  }
  assert.match(hud, /packbag-qg-img/, 'Packbag em figuras reais');
  assert.doesNotMatch(hud.slice(hud.indexOf('renderPackbagQg')), /kr-icon|🔦/,
    'Packbag sem ícone nem emoji, só figura');
  // Postura: 3 silhuetas próprias (em pé/agachado/deitado), trocadas pelo HUD.
  for (const posture of ['stand', 'crouch', 'prone']) {
    assert.match(html, new RegExp(`data-posture-icon="${posture}"`));
  }
  assert.ok(!hud.includes('🛌') && !hud.includes('🧎') && !hud.includes('🧍'),
    'HUD ainda troca postura por emoji');
  // CSS dimensiona o SVG pelo tamanho do botão (escala nos breakpoints).
  assert.match(css, /\.tbtn \.ticon svg/);
});

test('avisos de resgate: tempos exatos pedidos (5 s, +7 s, segundo aviso)', () => {
  assert.equal(RESCUE_ALERT.firstText, 'Vá até o Ponto de Resgate');
  assert.equal(RESCUE_ALERT.secondText, 'O Ponto de Resgate está marcado com KR no Mapa');
  assert.equal(RESCUE_ALERT.firstSeconds, 5);
  assert.equal(RESCUE_ALERT.gapSeconds, 7);
  // Primeiro pop-up: [0, 5)
  assert.equal(rescueAlertAt(0)?.text, RESCUE_ALERT.firstText);
  assert.equal(rescueAlertAt(4.99)?.text, RESCUE_ALERT.firstText);
  assert.equal(rescueAlertAt(5), null);
  // Silêncio de 7 s depois do primeiro; segundo entra aos 12 s.
  assert.equal(rescueAlertAt(11.99), null);
  assert.equal(rescueAlertAt(12)?.text, RESCUE_ALERT.secondText);
  assert.equal(rescueAlertAt(16.99)?.text, RESCUE_ALERT.secondText);
  assert.equal(rescueAlertAt(17), null);
  assert.equal(rescueAlertAt(-1), null);
  assert.equal(rescueAlertAt(Number.NaN), null);
});

test('pop-up de resgate no HUD: elemento, sem bloquear toque/mira, fonte única', () => {
  assert.match(html, /id="rescueAlert"/);
  assert.match(html, /id="rescueAlertText"/);
  const bloco = css.slice(css.indexOf('.rescue-alert'));
  assert.match(bloco.slice(0, 600), /pointer-events:\s*none/);
  // HUD lê o estado de extração (offline e online, mesma fonte) e a
  // decisão pura de tempo — nenhuma segunda cópia da regra no cliente.
  assert.match(hud, /rescueAlertAt/);
  assert.match(hud, /#rescueAlert/);
});
