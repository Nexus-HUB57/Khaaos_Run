// Guildas sincronizadas (Lucas, 2026-12-24): backend real end to end —
// cadastro no servidor, fundar/entrar/nomear/chat/mural/sair com
// sucessão, XP só do servidor, economia KRC fora (gated).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAuthoritativeServer } from '../server/server.js';
import { GuildService, JsonGuildStore } from '../server/guilds.js';
import { DurableJsonStore } from '../server/store.js';
import { SharedMemoryRateStore } from '../server/rateLimit.js';

async function boot(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-guilds-'));
  const guilds = new GuildService({ store: new JsonGuildStore(path.join(dir, 'guilds.json')) });
  const app = createAuthoritativeServer({
    port: 0, guilds, adminToken: 'legacy-test',
    store: new DurableJsonStore(path.join(dir, 'state.json')),
    rateStore: new SharedMemoryRateStore(),
  });
  await app.ready;
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await app.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  return { app, base: `http://127.0.0.1:${app.server.address().port}` };
}
const call = async (base, method, route, { token, body, origin } = {}) => {
  const res = await fetch(base + route, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(origin ? { origin } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
};

test('guildas servidor: cadastro, fundar, entrar, nomear, chat, mural, sucessão', async (t) => {
  const { app, base } = await boot(t);
  const lucas = await call(base, 'POST', '/auth/register', { body: { name: 'Lucas', email: 'lucas@kr.gg', password: 'senha-forte-1' } });
  assert.equal(lucas.status, 201);
  assert.ok(lucas.data.token);
  const dup = await call(base, 'POST', '/auth/register', { body: { name: 'Outro', email: 'lucas@kr.gg', password: 'senha-forte-2' } });
  assert.equal(dup.status, 409); assert.equal(dup.data.error, 'email_taken');
  const ben = await call(base, 'POST', '/auth/register', { body: { name: 'Ben', email: 'ben@kr.gg', password: 'senha-forte-3' } });
  const lt = lucas.data.token; const bt = ben.data.token;

  // login por e-mail no endpoint existente
  const login = await call(base, 'POST', '/auth/login', { body: { email: 'lucas@kr.gg', password: 'senha-forte-1' } });
  assert.equal(login.status, 200); assert.ok(login.data.token);
  const wrong = await call(base, 'POST', '/auth/login', { body: { email: 'lucas@kr.gg', password: 'errada-123' } });
  assert.equal(wrong.status, 401);

  // sem token, nada de guilda
  assert.equal((await call(base, 'GET', '/guilds/me')).status, 401);

  const found = await call(base, 'POST', '/guilds', { token: lt, body: { name: 'Legião KR', profile: 'precisao' }, origin: 'https://gcodegames.top' });
  assert.equal(found.status, 201);
  assert.equal(found.headers.get('access-control-allow-origin'), 'https://gcodegames.top');
  assert.equal(found.data.guild.myRole, 'alto-lider');
  assert.equal(found.data.guild.leader.name, 'Lucas');
  assert.equal(found.data.guild.score, 0, 'XP nasce 0, sem inventar');
  const guildId = found.data.guild.id;

  const joined = await call(base, 'POST', `/guilds/${guildId}/join`, { token: bt, body: {} });
  assert.equal(joined.status, 200);
  assert.equal(joined.data.guild.memberCount, 2);
  assert.equal(joined.data.guild.myRole, 'membro');
  // já em guilda não funda outra
  assert.equal((await call(base, 'POST', '/guilds', { token: bt, body: { name: 'Outra' } })).status, 409);

  const benId = ben.data.user.id;
  const appointed = await call(base, 'POST', '/guilds/me/appoint', { token: lt, body: { userId: benId, role: 'gestor' } });
  assert.equal(appointed.data.guild.command.gestor.name, 'Ben');
  // membro comum não nomeia
  assert.equal((await call(base, 'POST', '/guilds/me/appoint', { token: bt, body: { userId: benId, role: 'analista' } })).status, 403);

  const chat = await call(base, 'POST', '/guilds/me/chat', { token: bt, body: { text: 'Pronto para o ring, Alto Líder.' } });
  assert.equal(chat.status, 200);
  const chatList = await call(base, 'GET', '/guilds/me/chat', { token: lt });
  assert.equal(chatList.data.messages.length, 1);
  assert.equal(chatList.data.messages[0].name, 'Ben');

  const mural = await call(base, 'POST', '/guilds/me/mural', { token: bt, body: { title: 'Ordem do dia', text: 'Treino no CIGKV ao amanhecer.' } });
  assert.equal(mural.status, 200, 'Alto Comando publica no mural');

  // XP só do servidor, idempotente
  await app.guilds.grantXp(benId, 300, 'match:m1:ben');
  await app.guilds.grantXp(benId, 300, 'match:m1:ben');
  const ranking = await call(base, 'GET', '/guilds', { token: lt });
  assert.equal(ranking.data.guilds[0].score, 300, 'ranking soma XP real uma vez');

  // trincheiras fechadas recusam entrada
  await call(base, 'POST', '/guilds/me/trenches', { token: lt, body: { open: false, minXp: 100 } });
  const carol = await call(base, 'POST', '/auth/register', { body: { name: 'Carol', email: 'carol@kr.gg', password: 'senha-forte-4' } });
  const refused = await call(base, 'POST', '/guilds/join', { token: carol.data.token, body: { name: 'Legião KR' } });
  assert.equal(refused.status, 409); assert.equal(refused.data.error, 'trenches_closed');
  await call(base, 'POST', '/guilds/me/trenches', { token: lt, body: { open: true } });
  const xpRefused = await call(base, 'POST', '/guilds/join', { token: carol.data.token, body: { name: 'Legião KR' } });
  assert.equal(xpRefused.status, 403); assert.equal(xpRefused.data.error, 'xp_below_minimum');

  // líder sai: Gestor sucede
  const left = await call(base, 'POST', '/guilds/me/leave', { token: lt, body: {} });
  assert.equal(left.data.successor.name, 'Ben');
  const benMe = await call(base, 'GET', '/guilds/me', { token: bt });
  assert.equal(benMe.data.guild.myRole, 'alto-lider');
  assert.equal(benMe.data.guild.leader.name, 'Ben');
  const lucasMe = await call(base, 'GET', '/guilds/me', { token: lt });
  assert.equal(lucasMe.data.guild, null);
});

test('guildas servidor: sucessão por inatividade maior que 3 dias', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-guilds-'));
  let now = 1_000_000;
  const svc = new GuildService({ store: new JsonGuildStore(path.join(dir, 'g.json')), now: () => now });
  const a = await svc.register({ name: 'Ana', email: 'a@kr.gg', password: 'senha-forte-1' });
  const b = await svc.register({ name: 'Beto', email: 'b@kr.gg', password: 'senha-forte-2' });
  const actorA = { sub: a.id, username: a.email, name: 'Ana' };
  const actorB = { sub: b.id, username: b.email, name: 'Beto' };
  await svc.found(actorA, { name: 'Guilda Teste', profile: 'mista' });
  await svc.join(actorB, { name: 'Guilda Teste' });
  await svc.appoint(actorA, { userId: b.id, role: 'gestor' });
  now += 3 * 24 * 60 * 60 * 1000 + 1;
  const me = await svc.me(actorB);
  assert.equal(me.guild.myRole, 'alto-lider', 'Gestor sucede líder inativo');
  fs.rmSync(dir, { recursive: true, force: true });
});
