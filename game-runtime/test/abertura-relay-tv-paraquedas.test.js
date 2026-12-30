// Vereditos G100 de Lucas em 2026-12-29 23:16/23:19:
// 1) Abertura com relay proibida: primeira cena sem som e a mesma cena
//    retornando com som. Primeiro toque desmuta no ponto atual.
// 2) Após "Chamada Encerrada": TV desligando (colapso CRT) e logo KR.
// 3) Soldados NÃO pulam do trem de paraquedas (protocolo universal
//    2026-12-27): salto de porta/rampa é queda curta 'door', sem
//    dossel, offline e online, mantendo o escudo de 15 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DROP_DOOR_GRAVITY, DROP_DOOR_MAX_FALL } from '../src/game3d/sim3d.js';
import { OPENING_TV_OFF_MS, OPENING_LOGO_SRC } from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path) => readFileSync(resolve(here, path), 'utf8');

test('abertura sem relay: toque libera som sem reiniciar cena nem relógio', () => {
  const runtime = read('../src/game3d/platformEntry3d.js');
  const pointer = runtime.match(/openingScreen\?\.addEventListener\('pointerdown'[\s\S]*?\n  \}\);/)?.[0];
  assert.ok(pointer, 'listener do primeiro toque existe');
  assert.doesNotMatch(pointer, /currentTime\s*=\s*0/, 'toque não volta o filme ao zero');
  assert.doesNotMatch(pointer, /restart/, 'toque não reinicia backdrop');
  assert.doesNotMatch(pointer, /armOpeningTimer/, 'toque não rearma o relógio de 15 s');
  assert.match(pointer, /openingFilm\.muted = false;/, 'toque desmuta no ponto atual');
  assert.doesNotMatch(runtime, /ATIVAR SOM/, 'sem mensagem de ligar som');
});

test('fim da abertura: TV desligando e logo oficial do KR, PULAR direto', () => {
  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.equal(OPENING_TV_OFF_MS, 1600);
  assert.equal(OPENING_LOGO_SRC, 'assets/brand/kr-emblem-official.jpg');
  assert.match(runtime, /className = 'opening-tv-off'/);
  assert.match(runtime, /className = 'opening-tv-line'/);
  assert.match(runtime, /className = 'opening-kr-logo'/);
  assert.match(runtime, /logo\.src = OPENING_LOGO_SRC;/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', skipOpening\)/, 'PULAR continua funcionando, direto');
  assert.match(runtime, /openingMotion === 'static'/, 'movimento reduzido sem efeito de TV');
});

test('salto de porta sem paraquedas: fase door offline e online, escudo 15 s', () => {
  const sim = read('../src/game3d/sim3d.js');
  const room = read('../server/room3d.js');
  assert.equal(DROP_DOOR_GRAVITY, -22);
  assert.equal(DROP_DOOR_MAX_FALL, -16);
  assert.doesNotMatch(sim, /dropPhase = 'chute'; \/\/ pouso canônico/, 'jogador não sai de paraquedas do trem');
  assert.match(sim, /p\.dropPhase = 'door';/, 'jogador: queda de porta');
  assert.match(sim, /b\.dropPhase = 'door';/, 'bots: queda de porta');
  assert.match(room, /actor\.dropPhase = 'door';/, 'online autoritativo: queda de porta');
  assert.doesNotMatch(room, /actor\.dropPhase = 'chute'/, 'online nunca marca paraquedas no salto');
  assert.match(sim, /phase === 'door' \? DROP_DOOR_GRAVITY/, 'física da queda curta de porta');
  assert.match(sim, /p\.zuShieldT = ZU_TRAIN\.GRACE_S;/, 'escudo de 15 s mantido no salto');
  assert.match(room, /actor\.zuShieldT = ZU_TRAIN\.GRACE_S;/, 'escudo de 15 s mantido online');
  // Render só desenha dossel na fase 'chute' (legado aéreo): 'door'
  // nunca mostra paraquedas em trem/comboio/lancha.
  const main = read('../src/game3d/main3d.js');
  assert.match(main, /actor\.dropPhase === 'chute'/, 'dossel só na fase chute legada');
  // Spawn em solo ao lado do trem proibido (evidência 2026-12-29):
  // corpos a bordo ocultos, surgem no salto/desembarque pela porta.
  assert.match(main, /pg\.visible = this\.viewMode !== 'fps' && !p\.trainOnboard;/, 'jogador a bordo não surge em solo');
  assert.match(main, /g\.visible = !b\.trainOnboard;/, 'bots a bordo não surgem em solo');
});
