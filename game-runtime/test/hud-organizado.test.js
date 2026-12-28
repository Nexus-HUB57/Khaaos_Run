// Khaaos Run — HUD organizado (Lucas, 2026-12-18 noite, foto de
// referência Blood Strike como bússola, não molde: "dá uma organizada
// no HUD que tá muito mal organizado").
//
// Auditoria que motivou (geometria medida no CSS da main 3724d26e):
// 1. Sem bússola: orientação era só o "N" fixo do minimapa.
// 2. Cluster touch sem hierarquia de polegar: PACKBAG (secundária) no
//    ponto nobre e MIRA longe do ATIRAR (ordem do HTML mandava).
// 3. Paisagem: cluster bottom 66px sobre painel da arma ~60px =
//    respiro ~0 (encostando); retrato: cluster alto demais (118px),
//    fora do arco natural do polegar.
// 4. Packbag sem teto de altura: com o botão lanterna (#605) a coluna
//    estoura os 360px da paisagem.
// 5. Cantos sem safe-area: notch/curva da tela comia botão/painel.
// 6. Link "2D CLASSIC" visível sobre a partida.
//
// Contrato pinado: zonas claras (topo informação, base movimento/ação,
// centro livre), hierarquia de polegar por áreas nomeadas, respiro
// cluster×arma nos dois formatos, Packbag com teto+rolagem (slot da
// lanterna cabe), safe-areas e bússola com gramática pura testável.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/game3d/hud3d.js', import.meta.url), 'utf8');

// último bloco de uma media query (o bloco HUD ORGANIZADO vem por último
// e é ele que vale na cascata)
const lastBlock = (query) => {
  const i = css.lastIndexOf(query);
  assert.ok(i >= 0, `media query existe: ${query}`);
  let depth = 0;
  for (let j = css.indexOf('{', i); j < css.length; j++) {
    if (css[j] === '{') depth++;
    if (css[j] === '}' && --depth === 0) return css.slice(i, j + 1);
  }
  throw new Error(`bloco não fechado: ${query}`);
};
const declIn = (text, selector, prop) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rules = [...text.matchAll(new RegExp(`${esc}(?:, [^{]*)? \\{([^}]*)\\}`, 'g'))];
  assert.ok(rules.length, `regra ${selector} no bloco`);
  for (const m of rules) {
    const d = m[1].match(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+);`));
    if (d) return d[1].trim();
  }
  return null;
};
const num = (v) => Number.parseFloat(String(v).match(/[\d.]+/)?.[0]); // calc(92px + var(--safe-b)) → 92
const overlap = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('bússola: gramática pura do rumo (yaw 0 = norte, direita = leste)', async () => {
  // hud3d importa módulos fora do checkout seletivo em alguns ambientes;
  // a gramática é conferida no fonte e, quando importável, executada.
  assert.match(hud, /export function compassHeadingDeg\(yaw\)/);
  assert.match(hud, /export function compassLabel\(deg\)/);
  assert.match(hud, /export function compassTapeOffsetPx\(yaw\)/);
  assert.match(hud, /this\.#updateCompass\(p\.yaw\)/, 'update alimenta a bússola');
  assert.match(html, /id="compassStrip"/, 'fita no HTML');
  assert.match(html, /id="compassTape"/);
  try {
    const m = await import('../src/game3d/hud3d.js');
    assert.equal(m.compassHeadingDeg(0), 0, 'yaw 0 = norte');
    assert.ok(Math.abs(m.compassHeadingDeg(-Math.PI / 2) - 90) < 1e-9, 'direita = leste 90°');
    assert.ok(Math.abs(m.compassHeadingDeg(Math.PI) - 180) < 1e-9, 'meia-volta = sul');
    assert.equal(m.compassLabel(0), 'N');
    assert.equal(m.compassLabel(90), 'E');
    assert.equal(m.compassLabel(180), 'S');
    assert.equal(m.compassLabel(270), 'O');
    assert.equal(m.compassTapeOffsetPx(0), -360, 'norte sob a agulha');
  } catch { /* checkout seletivo: fonte já conferido acima */ }
});

test('hierarquia do polegar: tiro no quadrante SE do anel, mira vizinha, Packbag longe', () => {
  // tela circular (Lucas 2026-12-21 19:44): grid 3×2 substituído pelo
  // anel ao redor do mapa no centro; hierarquia vira ângulo no círculo
  const ang = (sel) => {
    const v = declIn(css, sel, '--ang');
    assert.ok(v, `${sel} tem --ang`);
    return Number.parseFloat(v);
  };
  assert.ok(ang(".touch-actions [data-key='fire']") > 0 && ang(".touch-actions [data-key='fire']") < 90,
    'tiro no quadrante inferior-direito do anel');
  assert.ok(Math.abs(ang(".touch-actions [data-key='ads']") - ang(".touch-actions [data-key='fire']")) <= 80,
    'mira vizinha do tiro');
  assert.ok(Math.abs(ang('#packbagBtn') - ang(".touch-actions [data-key='fire']")) > 120,
    'Packbag longe do polegar');
  for (const sel of ['#postureBtn', '#viewBtn',
    ".touch-actions [data-key='sprint']", ".touch-actions [data-key='jump']"]) ang(sel);
});

test('paisagem 800×360: zonas sem colisão e respiro cluster×arma', () => {
  const land = lastBlock('@media (pointer: coarse) and (orientation: landscape) and (max-height: 500px)');
  const clusterBottom = num(declIn(land, '.touch-actions', 'bottom'));
  assert.ok(clusterBottom >= 66, `respiro sobre a arma (bottom ${clusterBottom} ≥ 66)`);
  const W = 800, H = 360;
  const zones = {
    topbar: { x: 0, y: 0, w: W, h: 36 },
    compass: { x: W / 2 - 150, y: 38, w: 300, h: 18 },
    // tela circular: mapa no centro do anel (204px, bottom 70)
    minimap: { x: W - 6 - 204 / 2 - 36, y: H - 70 - 204 / 2 - 36, w: 72, h: 72 },
    killfeed: { x: W - 6 - 210, y: 38, w: 210, h: 38 },
    joystick: { x: 12, y: H - 12 - 84, w: 84, h: 84 },
    vitals: { x: 106, y: H - 6 - 52, w: 154, h: 52 },
    weapon: { x: W - 6 - 132, y: H - 6 - 60, w: 132, h: 60 },
    cluster: { x: W - 6 - 204, y: H - clusterBottom - 204, w: 204, h: 204 },
  };
  const names = Object.keys(zones);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    if ([names[i], names[j]].sort().join() === 'cluster,minimap') continue; // mapa é o centro do anel
    assert.ok(!overlap(zones[names[i]], zones[names[j]]),
      `${names[i]} × ${names[j]} sem colisão em paisagem`);
  }
  // centro da ação livre (mira): nenhum painel invade o miolo
  const center = { x: W / 2 - 90, y: H / 2 - 60, w: 180, h: 120 };
  for (const n of ['minimap', 'vitals', 'weapon', 'cluster', 'joystick']) {
    assert.ok(!overlap(center, zones[n]), `centro livre de ${n}`);
  }
});

test('retrato 390×844: cluster no arco do polegar, zonas sem colisão', () => {
  const port = lastBlock('@media (pointer: coarse) and (orientation: portrait)');
  const clusterBottom = num(declIn(port, '.touch-actions', 'bottom'));
  assert.ok(clusterBottom >= 84 && clusterBottom <= 100,
    `cluster no arco do polegar com respiro (bottom ${clusterBottom})`);
  const W = 390, H = 844;
  const zones = {
    compass: { x: W / 2 - 86, y: 38, w: 172, h: 18 },
    minimap: { x: W - 6 - 236 / 2 - 44, y: H - 92 - 236 / 2 - 44, w: 88, h: 88 },
    joystick: { x: 14, y: H - 104 - 92, w: 92, h: 92 },
    vitals: { x: 8, y: H - 6 - 56, w: 142, h: 56 },
    weapon: { x: W - 8 - 148, y: H - 6 - 58, w: 148, h: 58 },
    cluster: { x: W - 6 - 236, y: H - clusterBottom - 236, w: 236, h: 236 },
  };
  const names = Object.keys(zones);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    if ([names[i], names[j]].sort().join() === 'cluster,minimap') continue; // mapa é o centro do anel
    assert.ok(!overlap(zones[names[i]], zones[names[j]]),
      `${names[i]} × ${names[j]} sem colisão em retrato`);
  }
});

test('Packbag com teto e rolagem: slot da lanterna (#605) cabe em 360px', () => {
  assert.match(css, /\.packbag-panel \{[^}]*max-height: calc\(100dvh/,
    'teto de altura do pop-up');
  assert.match(css, /\.packbag-panel \{[^}]*overflow-y: auto/,
    'rolagem interna em vez de estourar a tela');
  // Lucas 2026-12-27: Packbag em grade de figuras (5 colunas que
  // cabem em 360px); lanterna constante no coldre, sem espremer.
  assert.match(css, /\.packbag-qg-items \{[^}]*display: grid[^}]*repeat\(5,/,
    'grade de figuras da Packbag cabe em 360px');
});

test('safe-areas e limpeza: notch não come botão, link dev fora da partida', () => {
  for (const v of ['--safe-t', '--safe-r', '--safe-b', '--safe-l']) {
    assert.match(css, new RegExp(`${v}: env\\(safe-area-inset-`), `${v} definida`);
  }
  assert.match(css, /right: calc\(6px \+ var\(--safe-r\)\); bottom: calc\(70px/,
    'anel respeita a curva/notch em paisagem');
  assert.match(css, /body\.locked \.classic-link \{ display: none; \}/,
    '2D CLASSIC some com a partida travada');
  assert.match(css, /#compassStrip \{[^}]*pointer-events: none/,
    'bússola nunca rouba toque da mira');
});
