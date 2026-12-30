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
  assert.equal(validateRegistration({ name: 'Lucas', email: 'a@b.com', password: '12345678', consent: true, ageConfirmed: true }).length, 0);
  assert.ok(validateRegistration({ name: '', email: 'x', password: '1', consent: false }).length >= 4);
  assert.equal(validateLogin({ email: 'a@b.com', password: 'x', ageConfirmed: true }).length, 0);
  assert.ok(validateLogin({ email: 'a@b.com', password: 'x', ageConfirmed: false }).some((e) => /18 anos/.test(e)));
  assert.ok(validateRegistration({ name: 'Lucas', email: 'a@b.com', password: '12345678', consent: true, ageConfirmed: true, minPasswordLength: 12 }).some((e) => /12 caracteres/.test(e)));
  assert.equal(validateRegistration({ name: 'Lucas', email: 'a@b.com', password: 'senha1234567', consent: true, ageConfirmed: true, minPasswordLength: 12 }).length, 0);
});

test('cadastro: conta nasce recruta, alistamento vira Zheers uma vez só', () => {
  const account = createAccountRecord({ name: ' Lucas ', email: 'A@B.com', salt: '00', passwordHash: 'ff', now: 1 });
  assert.equal(account.name, 'Lucas');
  assert.equal(account.email, 'a@b.com');
  assert.equal(account.rank, 'RECRUTA');
  assert.equal(nextStep(account, { email: account.email }), 'freeze', 'freeze sempre, sessão não pula o ritual');
  assert.equal(nextStep(null, null), 'freeze');
  const enlisted = enlistAccount(account, 2);
  assert.equal(enlisted.rank, 'ZHEERS');
  assert.equal(enlistAccount(enlisted, 3).enlistedAt, 2);
  assert.match(OATH_TEXT, /Zheers/);
  assert.match(OATH_TEXT, /EP555/);
});

test('cadastro: senha local como PBKDF2 com sal e sessão remota isolada', async () => {
  const hash = await hashPassword('senha-secreta', '00112233445566778899aabbccddeeff');
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, await hashPassword('senha-secreta', 'ffeeddccbbaa99887766554433221100'));
  const src = read('../src/game3d/platformEntry3d.js');
  assert.match(src, /PBKDF2/);
  // O fluxo local salva somente o registro derivado; a senha em claro
  // é enviada apenas nos requests HTTP de autenticação correspondentes.
  assert.match(src, /const passwordHash = await hashPassword\(input\.password, salt\)/);
  assert.doesNotMatch(src, /storage\.setItem\(\s*PLATFORM_ACCOUNT_KEY,\s*JSON\.stringify\(\s*input\b/);
  assert.doesNotMatch(src, /storage\.setItem\([^;]*input\.password/);
  assert.doesNotMatch(src, /console\.[a-z]+\([^)]*password/i);
  // O adaptador remoto usa cookie HttpOnly: os handlers remotos não
  // gravam/removem conta ou sessão em storage/localStorage.
  const remote = src.slice(src.indexOf("$('#platformAuthLogout')"), src.indexOf('// 3) Cadastro local-first'));
  assert.ok(remote.length > 0, 'logout/sessão remota encontrados');
  assert.doesNotMatch(remote, /storage\.(?:setItem|removeItem)\(/);
  const registerStart = src.indexOf("if (platformAuth.mode === 'remote') {", src.indexOf("$('#registerForm')"));
  const registerEndMarker = '      return;\n    }';
  const registerEnd = src.indexOf(registerEndMarker, registerStart) + registerEndMarker.length;
  const remoteRegister = src.slice(registerStart, registerEnd);
  assert.ok(registerStart >= 0 && registerEnd > registerStart, 'bloco de cadastro remoto encontrado');
  assert.doesNotMatch(remoteRegister, /storage\.(?:setItem|removeItem)\(/);
  const loginStart = src.indexOf("if (platformAuth.mode === 'remote' && !localLoginRequested)", src.indexOf("$('#loginForm')"));
  const localFallback = src.indexOf('localLoginRequested = false;', loginStart);
  const remoteLogin = src.slice(loginStart, localFallback);
  assert.ok(loginStart >= 0 && localFallback > loginStart, 'bloco de login remoto e retorno explícito encontrados');
  assert.doesNotMatch(remoteLogin, /storage\.(?:setItem|removeItem)\(/);
  assert.match(src, /validateRegistration\(\{ \.\.\.input, minPasswordLength: platformAuth\.mode === 'remote' \? 12 : 8 \}\)/);
  assert.match(src, /validateLogin\(\{ \.\.\.input, ageConfirmed \}\)/);
  assert.match(src, /const saveSession = \(\) => storage\.setItem\(PLATFORM_SESSION_KEY, JSON\.stringify\(\{ email: account\.email, at: Date\.now\(\) \}\)\)/);
});

test('entrada: abertura 15s pulável, neon, QG, EP555 e ponte CIGKV no shell leve', () => {
  assert.equal(OPENING_MS, 15000);
  const html = read('../index.html');
  for (const marker of ['platformEntry', 'PULAR ABERTURA', 'FAÇA SEU CADASTRO — OU GAME OVER',
    'CRIE SUA CONTA', 'KHAOS RUN - QG', 'ALISTAMENTO EP555', 'ENTRAR EM PARTIDA',
    'Bankhaaos', 'GOOGLE — CONFIGURAÇÃO PENDENTE', 'regAgeConfirmed', 'loginAgeConfirmed',
    'registerLegalLinks', 'loginLegalLinks', 'platformAuthSession', 'freezeAgeConfirmed']) assert.ok(html.includes(marker), marker);
  // Guarda anti-saldo/prêmio inventado no shell. Exceção estreita e
  // confinada: os preços canônicos gated dos Baús de Guilda (spec do
  // Lucas 2026-12-23, #656), rotulados "não cobrança" dentro da seção
  // de economia gated — desenho, nunca saldo nem cobrança. Qualquer
  // outro "\d+ KRC" no shell continua proibido.
  const shell = html.slice(html.indexOf('platformEntry'), html.indexOf('modal ZU'));
  const economy = shell.slice(shell.indexOf('qg-guild-economy'));
  for (const price of ['500 KRC', '1000 KRC', '2000 KRC']) {
    assert.equal(shell.split(price).length - 1, 1, `${price} uma vez só no shell`);
    assert.ok(economy.includes(price), `${price} confinado à economia gated`);
  }
  assert.ok(economy.includes('Loja Virtual gated — nenhuma cobrança, saldo ou compra nesta tela'));
  assert.doesNotMatch(
    shell.replace('500 KRC', '').replace('1000 KRC', '').replace('2000 KRC', ''),
    /US\$|saldo de|\d+ KRC|1,000,000|1\.000\.000/,
  );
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
  assert.ok((html.match(/data-qg-card=/g) || []).length >= 9, 'menu oficial do QG-WarI');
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
  const cards = ['warbag', 'forja', 'wari', 'bank', 'guild', 'config'].map((k) => makeEl({ qgCard: k }));
  const root = makeEl();
  root.querySelector = (sel) => (els[sel] ||= makeEl());
  root.querySelectorAll = (sel) => (sel === '[data-step]' ? steps : sel === '[data-qg-card]' ? cards : []);
  const doc = { querySelector: (sel) => (sel === '#platformEntry' ? root : makeEl()) };
  let assigned = null;
  const location = { search: '?scenario=CIGKV&beta=1', href: 'https://gcodegames.top/?scenario=CIGKV&beta=1', assign(u) { assigned = String(u); } };
  const bound = bindPlatformEntry({ doc, storage, sessionStorage: sessionStore, location, setTimeoutFn: () => 1, clearTimeoutFn: () => {} });
  bound.show('qg');
  assert.ok(els['#qgEnlistBtn'].classList.contains('hidden'), 'alistado não vê botão de alistamento');
  assert.ok(!els['#qgIncursionBtn'].classList.contains('hidden'), 'alistado vê botão de partida');
  cards[0].click();
  assert.ok(cards[0].listeners.click?.length, 'card WarBag abre painel');
  els['#qgWorldSelect'].value = 'Barburhen';
  els['#qgIncursionBtn'].click();
  assert.match(assigned, /scenario=Barburhen/);
  assert.equal(JSON.parse(sessionStore.getItem(PLATFORM_PASSED_KEY)).world, 'Barburhen');
});

test('qg: seletor sempre tocável (2026-12-20); CIGKV é o padrão, beta é compat', async () => {
  const { isBetaTest, qgWorldFor } = await import('../src/game3d/platformEntry3d.js');
  const noBeta = new URLSearchParams('scenario=Barburhen');
  assert.equal(isBetaTest(noBeta, null), false);
  assert.equal(qgWorldFor(noBeta, null, 'Barburhen'), 'Barburhen', 'sem beta o QG não tranca o mundo');
  assert.equal(qgWorldFor(new URLSearchParams(''), null, ''), 'CIGKV', 'padrão CIGKV');
  const beta = new URLSearchParams('beta=1');
  assert.equal(isBetaTest(beta, null), true);
  assert.equal(qgWorldFor(beta, null, 'Priadus'), 'Priadus');
});


// Regressão 2026-12-19 22:35 BRT (G100 do Lucas): página pulava o
// login — sessão salva ia direto ao QG e a marca de passagem escondia
// a plataforma em qualquer reload. Freeze sempre, com continuar/trocar
// conta; marca é de uso único e só vale no retorno imediato da troca.
test('freeze sempre: continuar como nome, trocar conta, marca de uso único', async () => {
  const { bindPlatformEntry, consumePassedMark, PLATFORM_ACCOUNT_KEY, PLATFORM_SESSION_KEY, PLATFORM_PASSED_KEY } =
    await import('../src/game3d/platformEntry3d.js');
  assert.equal(consumePassedMark(JSON.stringify({ world: 'CIGKV', at: 1000 }), 'CIGKV', 2000), true);
  assert.equal(consumePassedMark(JSON.stringify({ world: 'CIGKV', at: 1000 }), 'CIGKV', 99999), false, 'marca velha não vale');
  assert.equal(consumePassedMark('CIGKV', 'CIGKV', 2000), false, 'marca antiga em texto puro é descartada');
  assert.equal(consumePassedMark(JSON.stringify({ world: 'Priadus', at: 1000 }), 'CIGKV', 2000), false);

  const html = read('../index.html');
  assert.match(html, /id="freezeContinue"/);

  const makeEl = (dataset = {}) => {
    const el = { dataset, textContent: '', value: '', checked: false, listeners: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); }, toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      click() { for (const fn of this.listeners.click || []) fn({ preventDefault() {} }); } };
    return el;
  };
  const account = { name: 'Lucas Thomaz', email: 'a@b.com', salt: '00', passwordHash: 'ff', rank: 'ZHEERS', xp: 0, guild: null, enlistedAt: 1 };
  const build = (passed) => {
    const store = new Map([[PLATFORM_ACCOUNT_KEY, JSON.stringify(account)], [PLATFORM_SESSION_KEY, '{"email":"a@b.com"}']]);
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
    const sessionStore = { _m: new Map(passed ? [[PLATFORM_PASSED_KEY, passed]] : []),
      getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); }, removeItem(k) { this._m.delete(k); } };
    const els = {}; const steps = ['opening', 'freeze', 'register', 'login', 'qg', 'enlist'].map((x) => makeEl({ step: x }));
    const root = makeEl();
    root.querySelector = (sel) => (els[sel] ||= makeEl());
    root.querySelectorAll = (sel) => (sel === '[data-step]' ? steps : []);
    const doc = { querySelector: (sel) => (sel === '#platformEntry' ? root : makeEl()) };
    const location = { search: '?scenario=CIGKV', href: 'https://gcodegames.top/?scenario=CIGKV', assign() {} };
    let timerFn = null;
    const bound = bindPlatformEntry({ doc, storage, sessionStorage: sessionStore, location,
      setTimeoutFn: (fn) => { timerFn = fn; return 1; }, clearTimeoutFn: () => {} });
    return { bound, els, root, store, sessionStore, fireOpening: () => timerFn?.() };
  };

  // Reload comum com sessão salva: abertura → freeze (não QG).
  const a = build(null);
  a.fireOpening();
  assert.equal(a.root.dataset.step, 'freeze');
  assert.match(a.els['#freezeContinue'].textContent, /CONTINUAR COMO LUCAS THOMAZ/);
  assert.ok(!a.els['#freezeContinue'].classList.contains('hidden'));
  assert.ok(a.els['#freezeCta'].classList.contains('hidden'), 'com sessão, cadastro some do freeze');
  assert.equal(a.els['#freezeLogin'].textContent, 'TROCAR DE CONTA');
  a.els['#freezeContinue'].click();
  assert.equal(a.root.dataset.step, 'freeze', 'sem 18+ confirmado não retoma o QG');
  assert.match(a.els['#freezeStatus'].textContent, /18 anos/);
  a.els['#freezeAgeConfirmed'].checked = true;
  a.els['#freezeContinue'].click();
  assert.equal(a.root.dataset.step, 'qg');

  // Trocar de conta encerra a sessão e pede login.
  const b = build(null);
  b.fireOpening();
  b.els['#freezeLogin'].click();
  assert.equal(b.root.dataset.step, 'login');
  assert.equal(b.store.has(PLATFORM_SESSION_KEY), false);

  // Marca fresca da troca de mundo: esconde uma vez e é consumida.
  const c = build(JSON.stringify({ world: 'CIGKV', at: Date.now() }));
  assert.equal(c.bound, null);
  assert.equal(c.sessionStore.getItem(PLATFORM_PASSED_KEY), null, 'marca consumida: próximo reload mostra freeze');

  // Marca velha/texto puro não esconde nada.
  const d = build('CIGKV');
  assert.ok(d.bound, 'reload com marca antiga mostra a plataforma');
});

// Regressão 2026-12-22 (G100 do Lucas): tentou cadastrar outra conta e
// bateu em "Já tem conta neste aparelho" sem ver qual conta é nem ter
// caminho fora do QG; pediu "Mostrar Senha". E cadastrar de novo com o
// mesmo e-mail sobrescrevia nome/XP/alistamento em silêncio.
test('olho senha + conta do aparelho visível, sem sobrescrita silenciosa', async () => {
  const { bindPlatformEntry, PLATFORM_ACCOUNT_KEY, PLATFORM_SESSION_KEY } =
    await import('../src/game3d/platformEntry3d.js');
  const html = read('../index.html');
  for (const id of ['regPassword', 'loginPassword', 'loginPass']) {
    assert.match(html, new RegExp(`data-password-toggle="${id}"`), `olho em ${id}`);
    assert.match(html, new RegExp(`id="${id}" type="password"`), `${id} nasce oculto`);
  }
  assert.equal((html.match(/aria-label="Mostrar senha"/g) || []).length, 3);
  assert.equal((html.match(/aria-pressed="false"/g) || []).length >= 3, true);
  for (const id of ['registerExisting', 'loginExisting', 'registerExistingDelete', 'loginExistingDelete'])
    assert.ok(html.includes(`id="${id}"`), id);
  const css = read('../src/game3d/styles3d.css');
  assert.match(css, /\.password-eye \{[^}]*min-width: 48px;[^}]*min-height: 48px;/, 'alvo de toque do olho');

  const makeEl = (dataset = {}) => {
    const el = { dataset, textContent: '', value: '', checked: false, type: 'password', listeners: {}, attrs: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
        toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); }, contains(c) { return this._s.has(c); } },
      setAttribute(k, v) { this.attrs[k] = v; },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      click() { for (const fn of this.listeners.click || []) fn({ preventDefault() {} }); },
      submit() { for (const fn of this.listeners.submit || []) fn({ preventDefault() {} }); } };
    return el;
  };
  const account = { name: 'Lucas Thomaz', email: 'a@b.com', salt: '00', passwordHash: 'ff', rank: 'ZHEERS', xp: 42, guild: null, enlistedAt: 1 };
  const store = new Map([[PLATFORM_ACCOUNT_KEY, JSON.stringify(account)], [PLATFORM_SESSION_KEY, '{"email":"a@b.com"}']]);
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const sessionStore = { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, v); }, removeItem(k) { this._m.delete(k); } };
  const els = {}; const steps = ['opening', 'freeze', 'register', 'login', 'qg', 'enlist'].map((s) => makeEl({ step: s }));
  const eyes = ['regPassword', 'loginPassword', 'loginPass'].map((id) => makeEl({ passwordToggle: id }));
  const root = makeEl();
  root.querySelector = (sel) => (els[sel] ||= makeEl());
  root.querySelectorAll = (sel) => (sel === '[data-step]' ? steps : []);
  const doc = { querySelector: (sel) => (sel === '#platformEntry' ? root : (els[sel] ||= makeEl())),
    querySelectorAll: (sel) => (sel === '[data-password-toggle]' ? eyes : []) };
  const location = { search: '?scenario=CIGKV', href: 'https://gcodegames.top/?scenario=CIGKV', assign() {} };
  const bound = bindPlatformEntry({ doc, storage, sessionStorage: sessionStore, location, setTimeoutFn: () => 1, clearTimeoutFn: () => {} });

  for (const id of ['#regName','#regEmail','#regPassword','#regConsent','#regAgeConfirmed','#loginEmail','#loginPassword']) doc.querySelector(id);
  // Olho alterna e re-oculta ao trocar de tela.
  eyes[0].click();
  assert.equal(els['#regPassword'].type, 'text');
  assert.equal(eyes[0].attrs['aria-pressed'], 'true');
  assert.equal(eyes[0].attrs['aria-label'], 'Ocultar senha');
  bound.show('login');
  assert.equal(els['#regPassword'].type, 'password', 'trocar de tela re-oculta');
  assert.equal(eyes[0].attrs['aria-pressed'], 'false');

  // Conta existente visível nas duas telas, com nome e e-mail.
  bound.show('register');
  assert.ok(!els['#registerExisting'].classList.contains('hidden'));
  assert.match(els['#registerExistingText'].textContent, /Lucas Thomaz \(a@b\.com\)/);
  bound.show('login');
  assert.ok(!els['#loginExisting'].classList.contains('hidden'));
  assert.match(els['#loginExistingText'].textContent, /Lucas Thomaz \(a@b\.com\)/);
  assert.equal(els['#loginEmail'].value, 'a@b.com', 'login nasce com o e-mail da conta do aparelho');

  // Cadastro com MESMO e-mail não sobrescreve; com outro também não.
  bound.show('register');
  els['#regName'].value = 'Outro'; els['#regEmail'].value = 'a@b.com'; els['#regAgeConfirmed'].checked = true;
  els['#regPassword'].value = 'senha-nova-123'; els['#regConsent'].checked = true;
  await els['#registerForm'].submit();
  assert.equal(JSON.parse(store.get(PLATFORM_ACCOUNT_KEY)).xp, 42, 'mesmo e-mail não zera a conta');
  assert.match(els['#registerStatus'].textContent, /já existe neste aparelho/i);
  els['#regEmail'].value = 'outra@b.com';
  await els['#registerForm'].submit();
  assert.equal(JSON.parse(store.get(PLATFORM_ACCOUNT_KEY)).email, 'a@b.com', 'outro e-mail não troca a conta');

  // Apagar/trocar exige confirmação explícita em dois toques.
  els['#registerExistingDelete'].click();
  assert.ok(store.has(PLATFORM_ACCOUNT_KEY), 'primeiro toque só arma a confirmação');
  assert.match(els['#registerExistingDelete'].textContent, /CONFIRMAR/);
  els['#registerExistingDelete'].click();
  assert.equal(store.has(PLATFORM_ACCOUNT_KEY), false, 'segundo toque apaga');
  assert.equal(store.has(PLATFORM_SESSION_KEY), false);
  assert.ok(els['#registerExisting'].classList.contains('hidden'), 'sem conta, caixa some');
});

test('platform-auth: sem base URL fica local-first; configuração parcial falha fechada', async () => {
  const { resolvePlatformAuthConfig } = await import('../src/game3d/platformEntry3d.js');
  assert.equal(resolvePlatformAuthConfig({}).mode, 'local');
  assert.equal(resolvePlatformAuthConfig({ baseUrl: 'not a url' }).mode, 'misconfigured');
  assert.equal(resolvePlatformAuthConfig({ baseUrl: 'https://auth.gcodegames.top' }).mode, 'misconfigured');
  const ready = resolvePlatformAuthConfig({
    baseUrl: 'https://auth.gcodegames.top', termsVersion: 'v2026-12', privacyVersion: 'v2026-12',
    termsUrl: 'https://gcodegames.top/termos', privacyUrl: 'https://gcodegames.top/privacidade',
  });
  assert.equal(ready.mode, 'remote');
  assert.equal(resolvePlatformAuthConfig({ ...ready, baseUrl: 'http://auth.example.com' }).mode, 'misconfigured');
});

test('platform-auth: mutações usam JSON, CSRF, credentials include e não persistem sessão', async () => {
  const { resolvePlatformAuthConfig, platformAuthRequest } = await import('../src/game3d/platformEntry3d.js');
  const config = resolvePlatformAuthConfig({
    baseUrl: 'https://auth.gcodegames.top', termsVersion: 'v1', privacyVersion: 'v2',
    termsUrl: 'https://gcodegames.top/terms', privacyUrl: 'https://gcodegames.top/privacy',
  });
  let request;
  const fetchFn = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 202, json: async () => ({ accepted: true }) };
  };
  const result = await platformAuthRequest(fetchFn, config, '/v1/register', {
    method: 'POST', body: { email: 'a@example.com', ageConfirmed: true, termsVersion: 'v1', privacyVersion: 'v2' },
  });
  assert.deepEqual(result.data, { accepted: true });
  assert.equal(request.url, 'https://auth.gcodegames.top/v1/register');
  assert.equal(request.options.credentials, 'include');
  assert.equal(request.options.headers['content-type'], 'application/json');
  assert.equal(request.options.headers['x-csrf-token'], 'same-origin');
  assert.equal(JSON.parse(request.options.body).ageConfirmed, true);
  assert.equal(Object.hasOwn(result.data, 'token'), false, 'sessão não vem em JSON');
  await assert.rejects(platformAuthRequest(fetchFn, { mode: 'local' }, '/v1/session'), /auth_not_configured/);
});

// Regressão 2026-12-22 (Lucas, G100): Painel de Controle estático —
// nenhum card acessava comando, Guilda não existia como botão e a
// Especialização tinha botão exclusivo. Cada card abre seu painel.
test('painel: Guilda/WarBag/WarI/Bankhaaos/Config acessíveis, spec dentro do WarI', async () => {
  const mod = await import('../src/game3d/platformEntry3d.js');
  const html = read('../index.html');
  for (const card of ['guild', 'warbag', 'forja', 'wari', 'bank', 'config'])
    assert.ok(html.includes(`data-qg-card="${card}"`), card);
  assert.ok(!html.includes('data-qg-card="spec"'), 'sem botão exclusivo de Especialização');
  for (const panel of ['guild', 'warbag', 'forja', 'wari', 'bank', 'config'])
    assert.ok(html.includes(`data-qg-panel="${panel}"`), panel);
  assert.ok(html.indexOf('id="wariSpec"') > html.indexOf('data-qg-panel="wari"'), 'spec dentro do WarI');
  assert.deepEqual(mod.QG_PANELS, ['dados', 'calendario', 'mapa', 'wari', 'warbag', 'rank', 'bank', 'guild', 'config', 'forja']);
  const acc = { name: 'Ben57 AI', email: 'a@b.com', guild: null, specialization: null, enlistedAt: null };
  assert.equal(mod.applyGuild(acc, '  Legião KR ').guild, 'Legião KR');
  assert.equal(mod.applyGuild(acc, 'x').guild, null, 'nome curto não entra');
  assert.equal(mod.leaveGuild({ ...acc, guild: 'Legião KR' }).guild, null);
  assert.equal(mod.chooseSpecialization(acc, 'assalto').specialization, null, 'spec exige alistamento');
  assert.equal(mod.chooseSpecialization({ ...acc, enlistedAt: 1 }, 'assalto').specialization, 'assalto');
  assert.equal(mod.chooseSpecialization({ ...acc, enlistedAt: 1 }, 'nada').specialization, null);
  // PackBack grade de espaços (Lucas 2026-12-27, resumo): espaços só
  // p/ armamentos/explosivos; kit/água são constantes do coldre e
  // migram fora da grade sem duplicar; lixo cai fora.
  const bag = mod.normalizeWarBag({ armory: 'rifle', safe: 'kit', life: 'agua', lixo: 1 });
  assert.deepEqual(bag, { items: [{ id: 'rifle', qty: 1 }] });
  assert.match(mod.bankStatusText(acc), /moeda exclusiva/);
  assert.doesNotMatch(mod.bankStatusText(acc), /US\$|gated|em breve/i);
});
