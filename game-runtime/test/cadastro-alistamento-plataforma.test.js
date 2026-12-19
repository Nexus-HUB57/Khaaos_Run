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
    'CRIE SUA CONTA', 'QG // PAINEL DE CONTROLE', 'ALISTAMENTO EP555', 'PRIMEIRA INCURSÃO — CIGKV',
    'Bankhaaos', 'GOOGLE — EM BREVE']) assert.ok(html.includes(marker), marker);
  assert.doesNotMatch(html.slice(html.indexOf('platformEntry'), html.indexOf('modal ZU')), /US\$1|saldo|KRC/);
  const bootstrap = read('../src/game3d/bootstrap.js');
  assert.ok(bootstrap.indexOf('bindPlatformEntry()') < bootstrap.indexOf("import('./main3d.js')"));
  const chunks = JSON.parse(read('../vite.game-chunks.json'));
  assert.equal(chunks['platformEntry3d.js'], 'game-bootstrap');
});
