// Lucas 2026-12-21 19:44 BRT (foto de referência): "preciso desse
// tipo de tela no jogo e é assim que quero os botões ... no lugar do
// tiro no meio eu quero o mapa ali e os botões em harmonia ao redor
// num formato circular ... vamos mudar os desenhos do pulo e correr
// — não ficaram bons". Princípio absorvido, ícones originais do KR:
// mapa redondo no CENTRO do arranjo circular do lado direito, os 7
// essenciais em anel ao redor (tiro de fogo mantido, mira alvo,
// Packbag, postura, 1ª/3ª pessoa), pulo/correr redesenhados como
// personagem em salto/corrida (sem depender de ^^^ / >>>).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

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
const num = (v) => Number.parseFloat(String(v).match(/[\d.]+/)?.[0]);

const RING = [
  ['#packbagBtn', 'packbag'], ['#postureBtn', 'posture'], ['#viewBtn', 'view'],
  [".touch-actions [data-key='ads']", 'ads'],
  [".touch-actions [data-key='sprint']", 'sprint'],
  [".touch-actions [data-key='jump']", 'jump'],
  [".touch-actions [data-key='fire']", 'fire'],
];

test('anel: 7 essenciais ao redor, cada um com ângulo próprio no círculo', () => {
  const cluster = html.slice(html.indexOf('class="touch-actions"'), html.indexOf('id="packbagPanel"'));
  for (const id of ['packbagBtn', 'postureBtn', 'viewBtn']) {
    assert.match(cluster, new RegExp(`id="${id}"`), `${id} dentro do anel`);
  }
  for (const key of ['ads', 'sprint', 'jump', 'fire']) {
    assert.match(cluster, new RegExp(`data-key="${key}"`), `${key} dentro do anel`);
  }
  assert.doesNotMatch(cluster, /data-key="interact"/, 'sem Recolher (aviso contextual basta)');
  // posição derivada do ângulo: centro → gira → raio → desgira
  assert.match(css, /\.touch-actions \.tbtn \{[^}]*position: absolute/s, 'botões absolutos no anel');
  assert.match(css, /rotate\(var\(--ang\)\) translate\(var\(--ring-r\)\) rotate\(calc\(-1 \* var\(--ang\)\)\)/,
    'fórmula do anel (ícone sempre em pé)');
  const angs = RING.map(([sel, name]) => {
    const v = declIn(css, sel, '--ang');
    assert.ok(v, `${name} tem --ang`);
    return num(v) * (v.includes('-') ? -1 : 1);
  });
  assert.equal(new Set(angs).size, 7, `ângulos distintos: ${angs}`);
  // hierarquia do polegar: tiro no quadrante inferior-direito, mira vizinha
  const ang = Object.fromEntries(RING.map(([, n], i) => [n, angs[i]]));
  assert.ok(ang.fire > 0 && ang.fire < 90, `tiro SE (${ang.fire}°)`);
  assert.ok(Math.abs(ang.ads - ang.fire) <= 80, 'mira vizinha do tiro');
});

test('mapa no centro do anel (mesma caixa), killfeed volta p/ o topo', () => {
  // mapa e anel compartilham a MESMA caixa (regra conjunta):
  // centro do mapa = centro do anel, por construção
  assert.match(css, /\.touch-actions, \.map-corner \{[^}]*width: var\(--ring-size\); height: var\(--ring-size\)/s,
    'caixa única mapa+anel');
  assert.match(css, /\.minimap-frame \{[^}]*left: 50%; top: 50%; transform: translate\(-50%, -50%\)/s,
    'minimapa centrado na caixa do anel');
  assert.match(css, /\.map-corner \{[^}]*pointer-events: none/s, 'caixa não rouba toque da mira');
  assert.match(css, /\.minimap-frame \{[^}]*pointer-events: auto/s, 'mapa segue tocável (tático)');
  assert.match(css, /#killfeed \{[^}]*position: fixed;[^}]*top:/s, 'killfeed no topo, fora do anel');
  assert.match(css, /\.minimap-frame canvas \{ display: block; border-radius: 50%; \}/, 'mapa redondo');
});

test('pulo e correr redesenhados: personagem, sem ^^^ / >>>', () => {
  const cluster = html.slice(html.indexOf('class="touch-actions"'), html.indexOf('id="packbagPanel"'));
  assert.match(cluster, /data-key="jump"[^>]*>.*data-icon="jump"/s, 'pulo = personagem em salto');
  assert.match(cluster, /data-key="sprint"[^>]*>.*data-icon="run"/s, 'correr = personagem em corrida');
  assert.doesNotMatch(cluster, /\^\^\^|&gt;&gt;&gt;/, 'sem depender de ^^^ / >>>');
  assert.match(cluster, /data-key="fire"[^>]*>.*data-fire-icon="gun".*<svg class="kr-icon"/s, 'tiro fuzil SVG (🔥 saiu 2026-12-29)');
  assert.ok(!cluster.includes('🔥'), 'nenhum emoji no cluster touch');
  assert.match(cluster, /data-key="ads"[^>]*>.*<circle cx="12" cy="12"/s, 'mira alvo mantida');
});

function ringGeometry(query, sizes, mapPx) {
  const block = lastBlock(query);
  const size = num(declIn(block, '.touch-actions', '--ring-size'));
  const r = num(declIn(block, '.touch-actions', '--ring-r'));
  const bottom = num(declIn(block, '.touch-actions', 'bottom'));
  const centers = RING.map(([sel, name]) => {
    const v = declIn(css, sel, '--ang');
    const a = num(v) * (v.includes('-') ? -1 : 1) * Math.PI / 180;
    return { name, x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a), d: sizes[name] };
  });
  for (const c of centers) {
    assert.ok(c.x - c.d / 2 >= 0 && c.x + c.d / 2 <= size, `${c.name} dentro da caixa (x)`);
    assert.ok(c.y - c.d / 2 >= 0 && c.y + c.d / 2 <= size, `${c.name} dentro da caixa (y)`);
    // botão não cobre o mapa central
    assert.ok(r - c.d / 2 >= mapPx / 2 + 4, `${c.name} não cobre o mapa (folga ${r - c.d / 2 - mapPx / 2}px)`);
  }
  for (let i = 0; i < centers.length; i++) for (let j = i + 1; j < centers.length; j++) {
    const a = centers[i], b = centers[j];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= (a.d + b.d) / 2 + 2,
      `${a.name} × ${b.name} sem sobreposição`);
  }
  return { size, r, bottom };
}

test('geometria paisagem 800×360: anel cabe, sem cobrir arma/centro', () => {
  const g = ringGeometry('@media (pointer: coarse) and (orientation: landscape) and (max-height: 500px)',
    { packbag: 40, posture: 40, view: 40, ads: 40, sprint: 40, jump: 48, fire: 58 }, 72);
  assert.ok(g.bottom >= 66, `respiro sobre o painel da arma (bottom ${g.bottom})`);
  assert.ok(g.bottom + g.size <= 360 - 40, `anel abaixo da topbar (${g.bottom}+${g.size})`);
  assert.ok(800 - 6 - g.size > 490, 'anel à direita, centro da mira livre');
});

test('geometria retrato 390×844: anel cabe, longe do joystick', () => {
  const g = ringGeometry('@media (pointer: coarse) and (orientation: portrait)',
    { packbag: 46, posture: 46, view: 46, ads: 46, sprint: 46, jump: 54, fire: 66 }, 88);
  assert.ok(g.bottom >= 84 && g.bottom <= 104, `anel no arco do polegar (bottom ${g.bottom})`);
  assert.ok(390 - 6 - g.size > 112, 'anel não invade o joystick (termina ~106px)');
});
