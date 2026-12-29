import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPENING_MS, openingPrefersPoster, openingFilmSrcForOrientation } from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path) => readFileSync(resolve(here, path), 'utf8');

test('Fase 1: movimento reduzido e economia de dados mantêm o quadro estático', () => {
  assert.equal(openingPrefersPoster({ matchMedia: () => ({ matches: true }) }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { saveData: true } } }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { effectiveType: '2g' } } }), true);
  assert.equal(openingPrefersPoster({ navigator: { connection: { effectiveType: 'slow-2g' } } }), true);
  assert.equal(openingPrefersPoster({ matchMedia: () => ({ matches: false }), navigator: { connection: { effectiveType: '4g' } } }), false);
});

test('Abertura da plataforma: Marechal/Embaixadora/King, U$1M pisca três vezes e Chamada Encerrada', () => {
  const html = read('../index.html');
  const opening = html.match(/<section data-step="opening"[\s\S]*?<\/section>/)?.[0];
  const freeze = html.match(/<section data-step="freeze"[\s\S]*?<\/section>/)?.[0];
  assert.ok(opening, 'seção de abertura existe');
  assert.ok(freeze, 'seção freeze existe');
  assert.equal(OPENING_MS, 15000);
  assert.match(opening, /<video id="openingFilm" class="opening-film" playsinline preload="auto" poster="assets\/video\/abertura-plataforma-marechal\.webp"/, 'filme live action contínuo com som, não imagem estática muda (Lucas 2026-12-29)');
  assert.doesNotMatch(opening, /<video id="openingFilm"[^>]*\bmuted\b/, 'filme não nasce mudo: trilha em inglês toca (Lucas 2026-12-29)');
  assert.doesNotMatch(opening, /ATIVAR SOM|openingSound/, 'sem mensagem/botão de som na abertura (Lucas, 2026-12-29)');
  assert.match(opening, /abertura-plataforma-filme-retrato\.mp4" type="video\/mp4" media="\(orientation: portrait\)"/);
  assert.match(opening, /abertura-plataforma-filme-paisagem\.mp4/);
  assert.doesNotMatch(opening, /opening-beat|opening-keyframe|opening-blackout/, 'frases soltas sobre imagem reprovadas não voltam');
  assert.doesNotMatch(opening, /arukheea/i, 'filme de Arukheea é entrada do mundo, não abertura da plataforma (Lucas 2026-12-28)');
  // Beats vivem dentro do filme (convite, U$1M piscando 3x, E agora?!,
  // Temos palavra... PAGAMOS..., Chamada Encerrada) — não no DOM.
  assert.doesNotMatch(opening, /opening-scene--/, 'storyboard CSS reprovado por Lucas não volta');
  assert.match(opening, /<button id="openingSkip" class="opening-skip" type="button">PULAR ABERTURA<\/button>/, 'PULAR ABERTURA só texto, sem ghost-btn/fundo (Lucas, 2026-12-29)');
  assert.doesNotMatch(opening, /<audio\b|\bautoplay\b/i, 'som mora dentro do filme; runtime liga com resgate por toque');
  assert.match(freeze, /FAÇA SEU CADASTRO — OU GAME OVER/);
  assert.match(freeze, /assets\/brand\/kr-emblem-official\.jpg/);

  const css = read('../src/game3d/styles3d.css');
  // Centrada nas duas orientações (Lucas, 2026-12-29, foto G100):
  // quadro inteiro contain, nunca cover cortando rosto/legenda.
  assert.match(css, /\.opening-film \{[^}]*object-fit: contain;[^}]*object-position: center center;/, 'filme inteiro e centrado, retrato e paisagem');
  assert.doesNotMatch(css, /\.opening-film \{[^}]*object-fit: cover;/, 'cover descentralizava/cortava a abertura');
  assert.match(css, /\.opening-skip \{[^}]*position: absolute;[^}]*right: max\(8px[^}]*bottom: max\(6px/, 'PULAR ABERTURA pequeno no canto inferior direito');
  assert.equal(openingFilmSrcForOrientation(true), 'assets/video/abertura-plataforma-filme-retrato.mp4');
  assert.equal(openingFilmSrcForOrientation(false), 'assets/video/abertura-plataforma-filme-paisagem.mp4');
  assert.doesNotMatch(css, /opening-beat|opening-blackout|opening-keyframe/, 'beats CSS sobre imagem removidos');
  assert.match(css, /\.opening-skip \{[^}]*border: none;[^}]*background: transparent;[^}]*font-size: 9px;/, 'PULAR ABERTURA somente texto menor (9px, Lucas 2026-12-29), sem fundo');
  assert.doesNotMatch(css, /\.opening-sound/, 'botão de som removido não volta');
  assert.doesNotMatch(css, /kr-opening-(pulse|qg|training)/, 'cenas CSS reprovadas removidas');

  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.match(runtime, /root\.dataset\.openingMotion = openingPrefersPoster\(doc\.defaultView \|\| globalThis\)/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', afterOpening\)/);
  assert.match(runtime, /openingFilm\.muted = false;/, 'runtime tenta tocar o filme com som em inglês');
  assert.match(runtime, /openingFilm\.muted = true;/, 'se o aparelho bloquear, segue mudo só até o toque');
  assert.doesNotMatch(runtime, /openingSound\b/, 'runtime sem botão de som');
  assert.match(runtime, /openingSoundBlocked = true;/, 'bloqueio de autoplay arma o toque que libera o som no aparelho');
  assert.match(runtime, /openingScreen\?\.addEventListener\('pointerdown'/, 'primeiro toque em qualquer ponto da abertura libera o som, sem mensagem');
  assert.match(runtime, /closest\?\.\('#openingSkip'\)/, 'toque em PULAR pula, não reinicia com som');
  assert.match(runtime, /openingFilm\.currentTime = 0;/, 'toque reinicia o filme com som para não perder fala');
  assert.match(runtime, /armOpeningTimer\(\);/, 'relógio da abertura rearma ao reiniciar com som');
  assert.match(runtime, /openingMotion === 'static'/, 'movimento reduzido mantém pôster');
  assert.match(runtime, /orientationQuery\?\.addEventListener\?\.\('change', syncOpeningOrientation\)/, 'girar o aparelho troca retrato/paisagem no mesmo ponto');
  assert.match(runtime, /globalThis\.__krOpeningActive = true;/, 'abertura anuncia que está na tela (música segurada)');
  assert.match(runtime, /globalThis\.__krOpeningActive = false;[\s\S]*OPENING_ENDED_EVENT/, 'música só libera depois que a abertura sai');
});
