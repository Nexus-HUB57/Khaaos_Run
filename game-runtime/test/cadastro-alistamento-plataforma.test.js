// Guarda do cadastro/QG/Alistamento EP555 (Lucas, 2026-12-19).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OPENING_MS, OATH_TEXT, validateRegistration, validateLogin,
  createAccountRecord, enlistAccount, nextStep, hashPassword,
} from '../src/game3d/platformEntry3d.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(resolve(here, p), 'utf8');

test('cadastro: validação exige nome, e-mail, senha forte e consentimento', () => {
  assert.equal(validateRegistration({ name: 'Lucas', email: 'a@b.com', password: '12345678', consent: true }).length, 0);
  assert.ok(validateRegistration({ name: '', email: 'x', password: '1', consent: false }).length >= 4);
  assert.equal(validateLogin({ email: 'a@b.com', password: 'x' }).length, 0);
});

test('cadastro: conta nasce recruta, alistamento vira Zheers uma vez só', () => {
  const account = createAccountRecord({ name: ' Lucas ', email: 'A@B.com', salt: '00', passwordHash: 'ff', now: 1 });
  assert.equal(account.name, 'Lucas');
  assert.equal(account.email, 'a@b.com');
  assert.equal(account.rank, 'RECRUTA');
  assert.equal(nextStep(account, { email: account.email }), 'qg');
  const enlisted = enlistAccount(account, 2);
  assert.equal(enlisted.rank, 'ZHEERS');
  assert.equal(enlistAccount(enlisted, 3).enlistedAt, 2);
  assert.match(OATH_TEXT, /Zheers/);
  assert.match(OATH_TEXT, /EP555/);
});

test('cadastro: senha só como PBKDF2 com sal, nunca texto puro', async () => {
  const hash = await hashPassword('senha-secreta', '00112233445566778899aabbccddeeff');
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, await hashPassword('senha-secreta', 'ffeeddccbbaa99887766554433221100'));
  const src = read('../src/game3d/platformEntry3d.js');
  assert.match(src, /PBKDF2/);
  assert.doesNotMatch(src, /password:\s*input\.password|senha:\s*input/);
});

test('entrada: abertura 7s pulável, neon, QG, EP555 e ponte CIGKV no shell leve', () => {
  assert.equal(OPENING_MS, 7000);
  const html = read('../index.html');
  for (const marker of ['platformEntry', 'PULAR ABERTURA', 'FAÇA SEU CADASTRO — OU GAME OVER',
    'CRIE SUA CONTA', 'QG // PAINEL DE CONTROLE', 'ALISTAMENTO EP555', 'ENTRAR EM PARTIDA',
    'Bankhaaos', 'GOOGLE — EM BREVE']) assert.ok(html.includes(marker), marker);
  assert.doesNotMatch(html.slice(html.indexOf('platformEntry'), html.indexOf('modal ZU')), /US\$1|saldo|KRC/);
  const bootstrap = read('../src/game3d/bootstrap.js');
  assert.ok(bootstrap.indexOf('bindPlatformEntry()') < bootstrap.indexOf("import('./main3d.js')"));
  const chunks = JSON.parse(read('../vite.game-chunks.json'));
  assert.equal(chunks['platformEntry3d.js'], 'game-bootstrap');
});

// Regressão 2026-12-19 (G100 do Lucas): QG com botões estáticos e sem
// caminho para Barburhen. Causas: cards eram <div> sem handler, a
// classe .hidden não escondia botões (alistamento e incursão visíveis
// juntos, incursão fora da dobra) e a ponte forçava CIGKV.
test('qg: cards respondem, mundo é escolhível e Barburhen entra', async () => {
  const { bindPlatformEntry, PLATFORM_ACCOUNT_KEY, PLATFORM_SESSION_KEY, PLATFORM_PASSED_KEY, normalizeQgWorld } =
    await import('../src/game3d/platformEntry3d.js');
  assert.equal(normalizeQgWorld('barburhen'), 'Barburhen');
  assert.equal(normalizeQgWorld('nada'), 'CIGKV');
  const html = read('../index.html');
  assert.match(html, /id="qgWorldSelect"/);
  for (const w of ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']) assert.ok(html.includes(`value="${w}"`), w);
  assert.equal((html.match(/<button class="qg-card"/g) || []).length, 6);
  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.platform-entry \.hidden \{ display: none !important; \}/);

  const makeEl = (dataset = {}) => {
    const el = { dataset, textContent: '', value: '', checked: false, listeners: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); }, toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      click() { for (const fn of this.listeners.click || []) fn({ preventDefault() {} }); } };
    return el;
  };
  const account = { name: 'Lucas Thomaz', email: 'a@b.com', salt: '00', passwordHash: 'ff', rank: 'ZHEERS', xp: 0, guild: null, enlistedAt: 1 };
  const store = new Map([[PLATFORM_ACCOUNT_KEY, JSON.stringify(account)], [PLATFORM_SESSION_KEY, '{"email":"a@b.com"}']]);
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const sessionStore = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); } };
  const els = {}; const steps = ['opening', 'freeze', 'register', 'login', 'qg', 'enlist'].map((s) => makeEl({ step: s }));
  const cards = ['warbag', 'forja', 'wari', 'bank', 'spec', 'config'].map((k) => makeEl({ qgCard: k }));
  const root = makeEl();
  root.querySelector = (sel) => (els[sel] ||= makeEl());
  root.querySelectorAll = (sel) => (sel === '[data-step]' ? steps : cards);
  const doc = { querySelector: (sel) => (sel === '#platformEntry' ? root : makeEl()) };
  let assigned = null;
  const location = { search: '?scenario=CIGKV&beta=1', href: 'https://gcodegames.top/?scenario=CIGKV&beta=1', assign(u) { assigned = String(u); } };
  const bound = bindPlatformEntry({ doc, storage, sessionStorage: sessionStore, location, setTimeoutFn: () => 1, clearTimeoutFn: () => {} });
  bound.show('qg');
  assert.ok(els['#qgEnlistBtn'].classList.contains('hidden'), 'alistado não vê botão de alistamento');
  assert.ok(!els['#qgIncursionBtn'].classList.contains('hidden'), 'alistado vê botão de partida');
  cards[0].click();
  assert.match(els['#qgStatus'].textContent, /WarBag/);
  els['#qgWorldSelect'].value = 'Barburhen';
  els['#qgIncursionBtn'].click();
  assert.match(assigned, /scenario=Barburhen/);
  assert.equal(sessionStore.getItem(PLATFORM_PASSED_KEY), 'Barburhen');
});

test('qg: lançamento só CIGKV; beta=1 libera todos os mundos', async () => {
  const { isBetaTest, qgWorldFor } = await import('../src/game3d/platformEntry3d.js');
  const noBeta = new URLSearchParams('scenario=Barburhen');
  assert.equal(isBetaTest(noBeta, null), false);
  assert.equal(qgWorldFor(noBeta, null, 'Barburhen'), 'CIGKV');
  const beta = new URLSearchParams('beta=1');
  assert.equal(isBetaTest(beta, null), true);
  assert.equal(qgWorldFor(beta, null, 'Priadus'), 'Priadus');
});
