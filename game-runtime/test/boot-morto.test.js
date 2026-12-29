// Khaaos Run — guarda do "boot morto / botões estáticos" (2026-12-15).
//
// Incidente (G100 do Lucas, BUILD ff756a3): modal de inserção visível,
// seletor de teatro só com CIGKV/Barburhen (HTML estático), operativo
// em "CARREGANDO…" e botões sem resposta. Causa: seletores e handlers
// do modal só eram ligados no fim do construtor do Game3D, DEPOIS da
// construção síncrona do mundo 5× inteiro, e o bootstrap não tinha
// captura de erro — exceção/travamento/demora no aparelho = modal
// morto em silêncio (mesma família dos incidentes 2026-12-11/14).
//
// Contrato guardado aqui:
//  1. Seletores (5 mundos + operativos) e botões do modal são ligados
//     ANTES de `new Game3D(...)` no bootstrap (boot3d.js).
//  2. Clique de entrada durante o carregamento é enfileirado, nunca
//     perdido nem duplicado.
//  3. Falha de boot aparece na tela com ação de recarregar — nunca
//     silêncio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOT_SCENARIOS, populateBootSelectors, bindBootEntry, showBootError, setBootStatus } from '../src/game3d/boot3d.js';
import { SCENARIOS } from '../src/game3d/scenarios.js';

const here = dirname(fileURLToPath(import.meta.url));
const main3d = readFileSync(resolve(here, '../src/game3d/main3d.js'), 'utf8');
const chunks = JSON.parse(readFileSync(resolve(here, '../vite.game-chunks.json'), 'utf8'));

// DOM mínimo: elementos com filhos, listeners e dataset.
function fakeElement(tag = 'div') {
  return {
    tag, children: [], listeners: {}, dataset: {}, textContent: '', value: '',
    classList: { _set: new Set(['hidden']), add(c) { this._set.add(c); }, remove(c) { this._set.delete(c); }, contains(c) { return this._set.has(c); } },
    replaceChildren(...kids) { this.children = kids; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] ?? []).filter((f) => f !== fn); },
    dispatch(type) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ type }); },
  };
}
function fakeDocument() {
  const els = new Map();
  for (const sel of ['#scenarioSelect', '#operativeSelect', '#contentSelectionStatus', '#beltBtn', '#rushBtn', '#bootReloadBtn', 'label[for="operativeSelect"]', '#scenarioName']) {
    els.set(sel, fakeElement());
  }
  return {
    els,
    querySelector: (sel) => els.get(sel) ?? null,
    createElement: (tag) => fakeElement(tag),
    title: '',
  };
}
const SCEN = { CIGKV: { id: 'CIGKV', label: 'CIGKV — Campo', shortLabel: 'CIGKV', mapLabel: 'Khaaos Ville' },
  Barburhen: { id: 'Barburhen', label: 'Barburhen', shortLabel: 'Barburhen', mapLabel: 'Setor Industrial' },
  Priadus: { id: 'Priadus', label: 'Priadus', shortLabel: 'Priadus', mapLabel: 'Floresta' },
  Ckesalth: { id: 'Ckesalth', label: 'Ckesalth', shortLabel: 'Ckesalth', mapLabel: 'Deserto' },
  Arukheea: { id: 'Arukheea', label: 'Arukheea', shortLabel: 'Arukheea', mapLabel: 'Ilha' } };
const OPS = [{ id: 'khael', codename: 'KHAEL VANCE', rank: 'FUZILEIRO' },
  { id: 'talon', codename: 'TALON', rank: 'ZHEERS', selectable: false },
  { id: 'oce1', codename: 'OFICIAL', rank: 'OCE', officerWeapon: 'ar47' }];

test('boot morto: seletores nascem vivos — 5 mundos, operativos e rótulo com contagem', () => {
  const doc = fakeDocument();
  populateBootSelectors({ doc, scenarios: SCEN, operatives: OPS, scenarioId: 'Priadus', selectedOperativeId: 'khael' });
  const scen = doc.els.get('#scenarioSelect');
  assert.equal(scen.children.length, 5);
  assert.equal(scen.value, 'priadus');
  const ops = doc.els.get('#operativeSelect');
  assert.equal(ops.children.length, 2);
  assert.match(ops.children[1].textContent, /★/);
  assert.match(ops.children[1].textContent, /INSÍGNIA OCE/);
  assert.ok(!ops.children.some((option) => option.value === 'talon'), 'TALON legado não aparece no seletor');
  assert.match(doc.els.get('label[for="operativeSelect"]').textContent, /1 AVATAR · 1 INSÍGNIA OCE/);
  assert.doesNotMatch(doc.els.get('label[for="operativeSelect"]').textContent, /CARREGANDO/);
});

test('boot morto: clique de entrada durante o carregamento enfileira 1× e desliga ao ficar pronto', () => {
  const doc = fakeDocument();
  const queued = [];
  const unbind = bindBootEntry({ doc, onQueued: (entry) => queued.push(entry) });
  doc.els.get('#beltBtn').dispatch('click');
  doc.els.get('#rushBtn').dispatch('click'); // segundo clique não duplica a entrada
  assert.deepEqual(queued, ['belt']);
  unbind();
  doc.els.get('#beltBtn').dispatch('click');
  assert.deepEqual(queued, ['belt'], 'após pronto, quem responde é o HUD — sem duplicar');
});

test('boot morto: falha de boot aparece na tela com recarregar — nunca silêncio', () => {
  const doc = fakeDocument();
  showBootError({ doc, error: new Error('boom de construção') });
  assert.match(doc.els.get('#contentSelectionStatus').textContent, /falhou/i);
  assert.equal(doc.els.get('#bootReloadBtn').classList.contains('hidden'), false);
  setBootStatus({ doc, text: 'Carregando mundo…' });
  assert.equal(doc.els.get('#contentSelectionStatus').textContent, 'Carregando mundo…');
});

test('boot morto: bootstrap liga seletores/botões ANTES de construir o mundo e captura erro', () => {
  const boot = main3d.slice(main3d.indexOf('// ---------- bootstrap ----------'));
  const iPopulate = boot.indexOf('populateBootSelectors');
  const iBind = boot.indexOf('bindBootEntry');
  const iGame = boot.indexOf('new Game3D');
  assert.ok(iPopulate >= 0 && iPopulate < iGame, 'populateBootSelectors precisa vir antes de new Game3D');
  assert.ok(iBind >= 0 && iBind < iGame, 'bindBootEntry precisa vir antes de new Game3D');
  assert.match(boot, /try\s*\{[\s\S]*new Game3D[\s\S]*\}\s*catch/, 'bootstrap local com try/catch');
  assert.match(boot, /\.catch\(/, 'imports dinâmicos (online/espectador) com .catch');
  assert.match(boot, /showBootError/, 'erro de boot tem superfície na tela');
});

test('HUD retrato: sem chips duplicados sobre o cluster touch (prova G100)', () => {
  const css = readFileSync(resolve(here, '../src/game3d/styles3d.css'), 'utf8');
  const portrait = css.slice(css.indexOf('@media (pointer: coarse) and (orientation: portrait)'));
  assert.match(portrait, /\.throwables-row, \.ability-chip \{ display: none; \}/);
  assert.match(portrait, /\.minimap-frame canvas \{ width: 88px/);
});

test('boot morto: boot3d.js no shell leve e BOOT_SCENARIOS espelha o cânone', () => {
  assert.equal(chunks['boot3d.js'], chunks['bootstrap.js']);
  const canon = Object.values(SCENARIOS).map(({ id, label, shortLabel, mapLabel }) => ({ id, label, shortLabel, mapLabel }));
  assert.deepEqual(BOOT_SCENARIOS.map((s) => ({ ...s })), canon);
  const bootstrap = readFileSync(resolve(here, '../src/game3d/bootstrap.js'), 'utf8');
  const iPopulate = bootstrap.indexOf('populateBootSelectors');
  const iBind = bootstrap.indexOf('bindBootEntry');
  const iImport = bootstrap.indexOf("import('./main3d.js')");
  assert.ok(iPopulate >= 0 && iPopulate < iImport, 'shell leve popula seletores antes de baixar o runtime');
  assert.ok(iBind >= 0 && iBind < iImport, 'shell leve liga botões antes de baixar o runtime');
});

test('performance: Three/runtime aguardam LCP+idle, mas a intenção de entrada antecipa a carga', () => {
  const bootstrap = readFileSync(resolve(here, '../src/game3d/bootstrap.js'), 'utf8');
  assert.match(bootstrap, /state:\s*'scheduled'/, 'runtime não começa eager no módulo do shell');
  assert.match(bootstrap, /largest-contentful-paint/, 'LCP observado antes da carga pesada');
  assert.match(bootstrap, /requestIdleCallback/, 'runtime começa durante idle após a pintura');
  assert.match(bootstrap, /startRuntimeLoad\('entry'\)/, 'toque em entrar antecipa o import sem perder a fila');
  assert.match(bootstrap, /shellInteractiveAt[\s\S]*timeToInteractiveMs/, 'TTI do shell fica mensurável');
  assert.match(bootstrap, /gameReadyAt[\s\S]*gameReadyDurationMs/, 'prontidão do jogo é separada da interatividade do shell');
  assert.match(main3d, /kr:runtime-ready/, 'o boot publica a prontidão da cena 3D');
});
