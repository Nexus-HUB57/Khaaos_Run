// Khaaos Run — P1.5: HUD sem colisões (2026-12-17).
//
// Evidência (observações ao vivo CIGKV 16–17/12, builds 41fa567/69c8171):
// título da música sobre logo/feed, killfeed sobre "ORDEM ATIVA",
// telemetria FPS dentro do botão da habilidade, rótulos dos vitais
// cortados contra as barras, controles apagados e MIX/GFX/MAPA/VISTA
// sem contraste contra o céu.
//
// Causa: cada painel fixo tinha um `top`/`bottom` solto, sem faixa
// reservada — música top:58 × feed top:64; minimapa(206)+killfeed
// (até ~108) crescendo até ~382 sobre a missão em top:300; telemetria
// e painel da arma no mesmo canto (right/bottom:14).
//
// Contrato pinado aqui: as zonas são derivadas das variáveis --hud-*
// do styles3d.css e os retângulos computados NÃO se sobrepõem em
// 1366×768, 1920×1080 e 390×844. Alturas estimadas documentadas por
// painel (conteúdo real do index.html); o teste lê os valores do CSS,
// não os copia — mudar uma zona sem ajustar a vizinha quebra aqui.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, ''); // comentários fora: o parser lê só declarações

// --- leitura mínima do CSS (padrão dos testes de fiação do repo) ---
const rule = (selector) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|\\n)${esc} \\{([^}]*)\\}`));
  assert.ok(m, `regra ${selector} existe`);
  return m[1];
};
const decl = (body, prop) => {
  const m = body.match(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+);`));
  return m ? m[1].trim() : null;
};
const vars = {};
for (const m of rule(':root').matchAll(/(--hud-[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
// resolve px e calc() só com + e var(--hud-*) — o vocabulário das zonas
const px = (expr) => {
  let e = String(expr).replace(/var\((--hud-[\w-]+)\)/g, (_, v) => `(${vars[v]})`);
  e = e.replace(/calc\((.*)\)$/, '$1').replace(/px/g, '');
  assert.match(e, /^[\d\s+().]+$/, `expressão de zona computável: ${expr} -> ${e}`);
  return Function(`return (${e})`)();
};
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('P1.5 zonas: música acima do feed, missão abaixo de minimapa+killfeed', () => {
  const top = px(vars['--hud-top']);
  const musicH = px(vars['--hud-now-playing-h']);
  const feedTop = px(vars['--hud-feed-top']);
  const missionTop = px(vars['--hud-mission-top']);
  assert.ok(feedTop >= top + musicH, `feed (${feedTop}) abaixo da música (${top}+${musicH})`);
  const killfeedBottom = top + px(vars['--hud-minimap-h']) + 8 + px(vars['--hud-killfeed-h']);
  assert.ok(missionTop >= killfeedBottom, `missão (${missionTop}) abaixo do killfeed (${killfeedBottom})`);
  // as regras consomem as variáveis (não voltam a número solto)
  assert.equal(decl(rule('.now-playing'), 'top'), 'var(--hud-top)');
  assert.equal(decl(rule('.feed-panel'), 'top'), 'var(--hud-feed-top)');
  assert.equal(decl(rule('.mission-panel'), 'top'), 'var(--hud-mission-top)');
  assert.equal(decl(rule('#killfeed'), 'max-height'), 'var(--hud-killfeed-h)');
});

test('P1.5 retângulos desktop 1366×768 e 1920×1080 sem sobreposição', () => {
  const gutter = px(vars['--hud-gutter']);
  for (const [W, H] of [[1366, 768], [1920, 1080]]) {
    const music = { x: gutter, y: px(vars['--hud-top']), w: 420, h: px(vars['--hud-now-playing-h']) };
    const feed = { x: gutter, y: px(vars['--hud-feed-top']), w: 280, h: 190 }; // rótulo + até 6 entradas
    const map = { x: W - gutter - 206, y: px(vars['--hud-top']), w: 206, h: px(vars['--hud-minimap-h']) };
    const kill = { x: W - gutter - 300, y: map.y + map.h + 8, w: 300, h: px(vars['--hud-killfeed-h']) };
    const mission = { x: W - gutter - 220, y: px(vars['--hud-mission-top']), w: 220, h: 118 };
    const vitals = { x: gutter, y: H - gutter - 128, w: 320, h: 128 }; // stats + 4 barras + painel
    const weapon = { x: W - gutter - 240, y: H - gutter - 230, w: 240, h: 230 }; // ícone+munição+chips+habilidade+painel
    const perfBottom = px(decl(rule('.perf-readout'), 'bottom'));
    const perf = { x: gutter, y: H - perfBottom - 21, w: 190, h: 21 };
    const controlsW = Math.min(920, W - 700);
    const controls = { x: (W - controlsW) / 2, y: H - 42 - 48, w: controlsW, h: 48 };
    const zones = { music, feed, map, kill, mission, vitals, weapon, perf, controls };
    const names = Object.keys(zones);
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        assert.ok(!overlap(zones[names[i]], zones[names[j]]),
          `${W}×${H}: ${names[i]} × ${names[j]} não se sobrepõem`);
      }
    }
    // telemetria fora do painel da arma (o bug original era o mesmo canto)
    assert.ok(perf.x + perf.w < weapon.x, `${W}×${H}: telemetria longe da arma`);
  }
});

test('P1.5 mobile 390×844: música/feed/mapa/telemetria em faixas próprias', () => {
  const mobile = css.slice(css.indexOf('@media (max-width: 700px)'));
  const mDecl = (sel, prop) => {
    const m = mobile.match(new RegExp(`${sel.replace('.', '\\.')} \\{([^}]*)\\}`));
    assert.ok(m, `${sel} no media mobile`);
    return decl(m[1], prop);
  };
  const musicTop = px(mDecl('.now-playing', 'top'));
  const feedTop = px(mDecl('.feed-panel', 'top'));
  assert.ok(feedTop >= musicTop + px(vars['--hud-now-playing-h']), 'feed abaixo da música no mobile');
  const perfBottom = px(mDecl('.perf-readout', 'bottom'));
  // joystick: bottom 118 + 104 de altura; telemetria acima dele
  assert.ok(perfBottom >= 118 + 104, `telemetria (${perfBottom}) acima do joystick`);
  // missão some ≤900px (regra existente preservada)
  assert.match(css, /@media \(max-width: 900px\) \{\s*\.mission-panel \{ display: none; \}/);
});

test('P1.5 contraste: botões da topbar, controles e painéis com fundo opaco', () => {
  const btn = rule('.audio-toggle');
  assert.match(decl(btn, 'background'), /rgba\(16,12,26,\.85\)/, 'MIX/GFX/MAPA/VISTA com fundo de painel');
  assert.equal(decl(btn, 'color'), 'var(--text)', 'texto claro, não muted');
  const hint = rule('.controls-hint');
  assert.equal(decl(hint, 'background'), 'var(--panel)');
  assert.equal(decl(hint, 'color'), 'var(--text)');
  assert.match(css, /body\.locked \.controls-hint \{ opacity: \.55; \}/, 'controles legíveis mesmo travado');
  for (const sel of ['.weapon-panel', '.now-playing']) {
    assert.equal(decl(rule(sel), 'background'), 'var(--panel)', `${sel} com fundo de painel`);
  }
  // Lucas 2026-12-28: vitais com fundo preto mais claro/translúcido
  // (o mundo aparece através), referências por extenso legíveis.
  assert.equal(decl(rule('.vitals'), 'background'), 'rgba(30,28,42,.62)', '.vitals translúcido claro');
});

test('P1.5 vitais: rótulo por extenso cabe e stats quebram sem cortar', () => {
  assert.equal(decl(rule('.vitality-row span'), 'width'), '68px'); // Vitalidade/Defesa/Sede/Fome (Lucas 2026-12-28)
  assert.match(rule('.stat-strip'), /flex-wrap: wrap/);
  // 1366: seed/operativo saem para a topbar não estourar
  assert.match(css, /@media \(max-width: 1400px\) \{\s*\.seed-box, \.operator-chip \{ display: none; \}/);
});
