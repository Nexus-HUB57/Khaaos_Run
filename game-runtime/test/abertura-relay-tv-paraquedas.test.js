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

test('abertura sem relay/delay: bloqueada segura no início, toque toca com a primeira fala', () => {
  const runtime = read('../src/game3d/platformEntry3d.js');
  const pointer = runtime.match(/openingScreen\?\.addEventListener\('pointerdown'[\s\S]*?\n  \}\);/)?.[0];
  assert.ok(pointer, 'listener do primeiro toque existe');
  // Lucas 2026-12-30: filme mudo correndo comia a primeira fala do
  // Marechal e o som só surgia no alerta. Bloqueado = segurado no
  // quadro inicial; toque toca do início com som.
  assert.match(runtime, /openingFilm\.pause\(\); openingFilm\.currentTime = 0;/, 'bloqueado segura no início');
  assert.doesNotMatch(runtime, /openingFilm\.muted = true;\s*\n\s*syncOpeningBackdrop\('play'\);/, 'nunca roda mudo');
  assert.match(pointer, /openingFilm\.muted = false;/, 'toque libera o som');
  assert.match(pointer, /armOpeningClockOnce/, 'relógio de 15 s arma quando o filme toca');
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

test('sem salto controlado nem paraquedas: desembarque na parada, HUD sem tecla', () => {
  const sim = read('../src/game3d/sim3d.js');
  const room = read('../server/room3d.js');
  const main = read('../src/game3d/main3d.js');
  assert.doesNotMatch(main, /ESPAÇO = SALTO/, 'nenhum texto de tecla no HUD');
  assert.doesNotMatch(main, /SALTO CONTROLADO/, 'salto controlado fora do HUD/feed');
  assert.match(main, /AGUARDE A PARADA/, 'HUD manda aguardar a parada');
  assert.match(sim, /doorJump\(\) \{\s*return false;/, 'sim recusa salto');
  assert.match(room, /#applyDoorJump\(actor, elapsedMs\) \{\s*return false;/, 'autoridade recusa salto');
  assert.doesNotMatch(sim, /botDoorJump/, 'bots não saltam');
  assert.match(sim, /a\.dropPhase = null;/, 'desembarque sem queda/paraquedas');
  assert.match(sim, /a\.zuShieldT = ZU_TRAIN\.GRACE_S;/, 'escudo de 15 s no desembarque');
  assert.match(room, /a\.zuShieldT = ZU_TRAIN\.GRACE_S;/, 'escudo de 15 s online');
  assert.match(main, /pg\.visible = this\.viewMode !== 'fps' && \(!p\.trainOnboard \|\| this\._stationStart\);/, 'a bordo oculto; CIGKV visível na estação desde o primeiro quadro');
  assert.match(main, /g\.visible = !b\.trainOnboard;/, 'bots a bordo não surgem em solo');
});
