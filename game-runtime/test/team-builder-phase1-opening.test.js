import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPENING_MS, OPENING_TV_OFF_MS, OPENING_LOGO_SRC, openingPrefersPoster, openingFilmSrcForOrientation } from '../src/game3d/platformEntry3d.js';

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
  // Tela inteira sem preto nas laterais (Lucas, 2026-12-29): backdrop
  // é o mesmo filme, mudo, atrás do quadro inteiro.
  assert.match(opening, /<video id="openingFilmBackdrop" class="opening-film-backdrop" muted playsinline/, 'backdrop do filme preenche a tela sem faixa preta');
  assert.ok(opening.indexOf('openingFilmBackdrop') < opening.indexOf('id="openingFilm"'), 'backdrop atrás do filme principal');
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
  // Centrada e em tela inteira nas duas orientações (Lucas, 2026-12-29,
  // foto G100 + "sem esse espaço preto nas laterais"): quadro inteiro
  // contain no filme principal, nunca cover cortando rosto/legenda;
  // quem ocupa a tela é o backdrop desfocado em cover atrás dele.
  assert.match(css, /\.opening-film \{[^}]*object-fit: contain;[^}]*object-position: center center;/, 'filme inteiro e centrado, retrato e paisagem');
  assert.doesNotMatch(css, /\.opening-film \{[^}]*object-fit: cover;/, 'cover no filme principal cortava legenda/rosto');
  assert.match(css, /\.opening-film-backdrop \{[^}]*object-fit: cover;[^}]*filter: blur\(28px\)/, 'backdrop desfocado em cover: tela inteira, sem preto nas laterais');
  assert.doesNotMatch(css, /\.opening-film \{[^}]*background: #000;/, 'filme principal sem fundo preto atrás do quadro');
  assert.match(css, /\.opening-skip \{[^}]*position: absolute;[^}]*right: max\(8px[^}]*bottom: max\(6px/, 'PULAR ABERTURA pequeno no canto inferior direito');
  assert.equal(openingFilmSrcForOrientation(true), 'assets/video/abertura-plataforma-filme-retrato.mp4');
  assert.equal(openingFilmSrcForOrientation(false), 'assets/video/abertura-plataforma-filme-paisagem.mp4');
  assert.doesNotMatch(css, /opening-beat|opening-blackout|opening-keyframe/, 'beats CSS sobre imagem removidos');
  assert.match(css, /\.opening-skip \{[^}]*border: none;[^}]*background: transparent;[^}]*font-size: 9px;/, 'PULAR ABERTURA somente texto menor (9px, Lucas 2026-12-29), sem fundo');
  assert.doesNotMatch(css, /\.opening-sound/, 'botão de som removido não volta');
  assert.doesNotMatch(css, /kr-opening-(pulse|qg|training)/, 'cenas CSS reprovadas removidas');

  const runtime = read('../src/game3d/platformEntry3d.js');
  assert.match(runtime, /root\.dataset\.openingMotion = openingPrefersPoster\(doc\.defaultView \|\| globalThis\)/);
  assert.match(runtime, /\$\('#openingSkip'\)\.addEventListener\('click', skipOpening\)/, 'PULAR vai direto, sem TV desligando nem logo');
  assert.match(runtime, /openingFilm\.muted = false;/, 'runtime tenta tocar o filme com som em inglês');
  assert.match(runtime, /openingFilm\.pause\(\); openingFilm\.currentTime = 0;/, 'bloqueado segura no início: nunca roda mudo perdendo a primeira fala (Lucas 2026-12-30)');
  assert.doesNotMatch(runtime, /openingSound\b/, 'runtime sem botão de som');
  assert.match(runtime, /openingSoundBlocked = true;/, 'bloqueio de autoplay arma o toque que libera o som no aparelho');
  assert.match(runtime, /openingScreen\?\.addEventListener\('pointerdown'/, 'primeiro toque em qualquer ponto da abertura libera o som, sem mensagem');
  assert.match(runtime, /closest\?\.\('#openingSkip'\)/, 'toque em PULAR pula, não reinicia com som');
  // Veredito G100 (Lucas, 2026-12-29 23:16): relay proibido — primeira
  // cena sem som e a mesma cena retornando com som. Toque desmuta no
  // ponto atual, sem reiniciar filme/backdrop nem rearmar o relógio.
  assert.match(runtime, /armOpeningClockOnce/, 'relógio de 15 s só arma quando o filme toca com som');
  assert.doesNotMatch(runtime, /syncOpeningBackdrop\('restart'\)/, 'toque NÃO reinicia o backdrop (sem relay)');
  assert.match(runtime, /openingFilm\.muted = false;[\s\S]*?openingFilm\.volume = 1;[\s\S]*?syncOpeningBackdrop\('play'\);/, 'toque toca do início com som desde a primeira fala, abertura única contínua');
  assert.match(runtime, /openingMotion === 'static'/, 'movimento reduzido mantém pôster');
  assert.match(runtime, /orientationQuery\?\.addEventListener\?\.\('change', syncOpeningOrientation\)/, 'girar o aparelho troca retrato/paisagem no mesmo ponto');
  assert.match(runtime, /globalThis\.__krOpeningActive = true;/, 'abertura anuncia que está na tela (música segurada)');
  assert.match(runtime, /globalThis\.__krOpeningActive = false;[\s\S]*OPENING_ENDED_EVENT/, 'música só libera depois que a abertura sai');
  assert.match(runtime, /openingBackdrop\.muted = true;/, 'backdrop sempre mudo: som só do filme principal');
  assert.match(runtime, /openingBackdrop\.src = wanted;/, 'girar o aparelho troca o backdrop junto, tela inteira nas duas orientações');
  // Cânone 2026-12-29 23:19: após "Chamada Encerrada", TV desligando
  // (colapso CRT linha/ponto) e surge o logo oficial do KR.
  assert.equal(OPENING_TV_OFF_MS, 1600);
  assert.equal(OPENING_LOGO_SRC, 'assets/brand/kr-emblem-official.jpg', 'logo é o emblema oficial, não texto KR');
  assert.match(runtime, /opening-tv-off/, 'overlay de TV desligando ao fim da abertura');
  assert.match(runtime, /opening-tv-line/, 'imagem colapsa para linha/ponto como CRT');
  assert.match(runtime, /opening-kr-logo/, 'logo do KR surge após o colapso');
  assert.match(runtime, /addEventListener\?\.\('ended'/, 'fim do filme dispara TV desligando + logo');
});
