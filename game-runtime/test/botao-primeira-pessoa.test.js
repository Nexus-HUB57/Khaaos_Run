// Lucas, 2026-12-29 (G100): "precisamos voltar com o botão em
// primeira pessoa ... ainda estamos sem a opção".
//
// Causa provada: o #viewBtn existia no DOM e no anel circular, mas
// regras legadas `#viewBtn { right/top }` venciam o left/top:50% do
// anel (especificidade do ID) e o transform do anel jogava o botão
// para fora do topo da tela na paisagem. E a bordo do transporte o
// toque alternava só o modo a pé — a câmera da viagem não mudava.
//
// Guarda: posição do botão é SÓ do anel; centro calculado dentro da
// tela nas duas orientações; o mesmo alternador move a câmera do
// trem/comboio/lancha e a preferência vale desde o embarque.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/game3d/styles3d.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/game3d/main3d.js', import.meta.url), 'utf8');

const viewRules = [...css.matchAll(/#viewBtn\s*\{([^}]*)\}/g)].map((m) => m[1]);

test('botão 1ª pessoa: nenhuma regra legada de posição fora do anel', () => {
  assert.ok(viewRules.length >= 3, 'regras do #viewBtn presentes');
  for (const rule of viewRules) {
    assert.doesNotMatch(rule, /\b(top|right|bottom|left)\s*:/,
      `posição legada ressuscitou e joga o botão fora da tela: {${rule}}`);
    assert.doesNotMatch(rule, /display\s*:\s*none/, 'botão não some no toque');
  }
  assert.match(css, /#viewBtn \{ --ang: 292deg; \}/, 'ângulo próprio no anel');
  assert.match(html, /class="tbtn view" id="viewBtn"/, 'botão redondo no cluster');
  assert.match(html, /id="viewLabel">3ª PESSOA</, 'estado legível no botão');
});

test('botão 1ª pessoa: centro dentro da tela em retrato e paisagem', () => {
  // Geometria do anel circular (styles3d.css): centro do anel +
  // rotate(292deg) translate(--ring-r). Sem top/right legados.
  const ang = (292 * Math.PI) / 180;
  const cases = [
    // paisagem G100: anel 204px, raio 74, right 6, bottom 70
    { nome: 'paisagem', vw: 800, vh: 360, ring: 204, r: 74, right: 6, bottom: 70, btn: 44 },
    // retrato G100: anel 236px, raio 88, right 6, bottom 92
    { nome: 'retrato', vw: 360, vh: 800, ring: 236, r: 88, right: 6, bottom: 92, btn: 48 },
  ];
  for (const c of cases) {
    const cx = c.vw - c.right - c.ring / 2 + Math.cos(ang) * c.r;
    const cy = c.vh - c.bottom - c.ring / 2 + Math.sin(ang) * c.r;
    assert.ok(cx - c.btn / 2 >= 0 && cx + c.btn / 2 <= c.vw,
      `${c.nome}: botão inteiro na largura (cx=${cx.toFixed(1)})`);
    assert.ok(cy - c.btn / 2 >= 0 && cy + c.btn / 2 <= c.vh,
      `${c.nome}: botão inteiro na altura (cy=${cy.toFixed(1)}) — fora do topo era o defeito`);
    assert.ok(c.btn >= 44, `${c.nome}: tamanho de polegar (${c.btn}px)`);
  }
  assert.match(css, /#viewBtn \{ width: 44px; height: 44px; \}/, 'paisagem 44px');
  assert.match(css, /#viewBtn \{ width: 48px; height: 48px; \}/, 'retrato 48px');
});

test('botão 1ª pessoa: o toque move também a câmera do transporte', () => {
  assert.match(main, /this\.hud\.onViewToggle = \(\) => this\.toggleView\(\)/,
    'toque no botão chama o alternador');
  assert.match(main, /#syncRideCameraToView\(\) \{[^}]*ride\.setCameraMode\(this\.viewMode === 'fps' \? 'interior' : 'cinema'\)/s,
    '1ª pessoa = POV interior a bordo; 3ª = vista externa');
  const setView = main.slice(main.indexOf('setViewMode(mode) {'));
  assert.match(setView.slice(0, 400), /this\.#syncRideCameraToView\(\);/,
    'alternar sincroniza a câmera da viagem no mesmo toque');
  assert.equal((main.match(/#syncRideCameraToView\(\); \/\/ preferência/g) ?? []).length, 3,
    'trem, comboio e lancha nascem na preferência salva do jogador');
  assert.doesNotMatch(main, /ride\.toggleCameraMode\(\)/,
    'X não é um segundo alternador dessincronizado do botão');
});
