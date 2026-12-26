// Bandeiras das Guildas (Lucas, 2026-12-25 01:22 BRT): primeira
// bandeira é o padrão; outras 16 no mesmo padrão forjado; Alto Líder
// escolhe uma entre as 17, escolha salva no servidor e exibida.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUILD_BANNERS, GUILD_BANNER_IDS, guildBannerById, guildBannerImage, chooseGuildBanner, accountFromServerGuild } from '../src/game3d/platformEntry3d.js';
import { GuildService, JsonGuildStore, GUILD_BANNER_IDS as SERVER_BANNER_IDS } from '../server/guilds.js';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../index.html'), 'utf8');

test('bandeiras: 17 oficiais, primeira é o Estandarte do Fundador', () => {
  assert.equal(GUILD_BANNERS.length, 17);
  assert.equal(new Set(GUILD_BANNER_IDS).size, 17, 'ids únicos');
  assert.equal(GUILD_BANNERS[0].id, 'estandarte-fundador');
  assert.deepEqual([...SERVER_BANNER_IDS], [...GUILD_BANNER_IDS], 'cliente e servidor com o mesmo catálogo');
  for (const b of GUILD_BANNERS) {
    assert.ok(b.name.length > 3 && b.motto.length > 3, b.id);
    assert.equal(guildBannerById(b.id), b);
  }
  assert.equal(guildBannerById('inventada').id, 'estandarte-fundador', 'inválida cai na primeira, nunca inventa');
});

test('bandeiras fotográficas: 16 cargas do Lucas, assets reais e leves', () => {
  assert.deepEqual(GUILD_BANNERS.slice(1).map((b) => b.charge), ['rifles','pistolas','rifle-pistola','facas','espadas','faca-espada','caveira-humana','caveira-cachorro','caveira-touro','granada','aviao','tanque','municao','navio','pirata','arco-iris'], 'catálogo do Lucas 22:55: 3 armas de fogo, 3 lâminas, 3 caveiras e 7 cargas');
  const hashes = new Set();
  let total = 0;
  for (const b of GUILD_BANNERS) {
    const img = guildBannerImage(b);
    assert.equal(img, b.image, b.id);
    assert.ok(img.startsWith('assets/qg-wari/guild-banner'), `${b.id}: asset fotográfico oficial`);
    const file = resolve(here, '../public', img.replace('assets/', 'assets/'));
    const buf = readFileSync(file);
    assert.equal(buf.subarray(0, 4).toString(), 'RIFF', `${b.id}: WebP real`);
    assert.equal(buf.subarray(8, 12).toString(), 'WEBP', `${b.id}: WebP real`);
    assert.ok(buf.length < 60000, `${b.id}: leve no G100 (${buf.length} bytes)`);
    hashes.add(crypto.createHash('sha256').update(buf).digest('hex'));
    total += buf.length;
  }
  assert.equal(hashes.size, 17, 'nenhuma bandeira repetida');
  assert.ok(total < 560000, `17 bandeiras leves no total (${total} bytes)`);
  const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
  assert.ok(!src.includes('guildBannerSvg'), 'vetor reprovado removido, sem desenho infantil');
  assert.ok(src.includes('loading="lazy"'), 'grade carrega leve no G100');
});

test('bandeiras: escolha uma única vez na criação, imutável depois (cânone 2026-12-26)', () => {
  const semGuilda = { name: 'Lucas', guild: null, guildRole: null };
  assert.equal(chooseGuildBanner(semGuilda, 'tsunami-arukheea').guildBannerDraft, 'tsunami-arukheea', 'rascunho antes de fundar');
  const leader = { name: 'Lucas', guild: 'Legião KR', guildRole: 'alto-lider' };
  assert.equal(chooseGuildBanner(leader, 'tsunami-arukheea'), leader, 'com guilda ninguém troca, nem Alto Líder');
  assert.equal(chooseGuildBanner({ ...leader, guildRole: 'membro' }, 'tsunami-arukheea').guildBanner, undefined);
  assert.equal(chooseGuildBanner(semGuilda, 'inventada'), semGuilda);
  const synced = accountFromServerGuild(leader, { name: 'Legião KR', profile: 'assalto', myRole: 'alto-lider', id: 'g1', banner: 'lobo-barburhen' });
  assert.equal(synced.guildBanner, 'lobo-barburhen', 'bandeira do servidor chega à tela');
  for (const m of ['guildBannerHero', 'guildBannerGrid', 'guildImmutableConfirm', 'uma única vez, na criação', 'Nome e bandeira são imutáveis']) {
    assert.ok(html.includes(m), m);
  }
  for (const m of ['guildBannerName', 'guildBannerCard', 'Só o Alto Líder escolhe a bandeira', 'Bandeira da guilda:']) {
    assert.ok(!html.includes(m), `fora do painel: ${m}`);
  }
});

test('bandeiras servidor: fundar exige bandeira, troca responde imutável e preserva', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-banners-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const svc = new GuildService({ store: new JsonGuildStore(path.join(dir, 'guilds.json')) });
  const lucas = await svc.register({ name: 'Lucas', email: 'lucas@kr.gg', password: 'senha-forte-1' });
  const ben = await svc.register({ name: 'Ben', email: 'ben@kr.gg', password: 'senha-forte-2' });
  const actor = (u) => ({ sub: u.id, username: u.email });
  await assert.rejects(() => svc.found(actor(lucas), { name: 'Legião KR', profile: 'assalto' }), /invalid_banner/, 'fundar sem bandeira bloqueia');
  const founded = await svc.found(actor(lucas), { name: 'Legião KR', profile: 'assalto', banner: 'tsunami-arukheea' });
  assert.equal(founded.guild.banner, 'tsunami-arukheea');
  assert.ok(founded.guild.leader.avatar.endsWith('zheers-avatar.webp'), 'avatar do membro exposto');
  await svc.join(actor(ben), { name: 'Legião KR' });
  await assert.rejects(() => svc.setBanner(actor(ben), { banner: 'lobo-barburhen' }), /guild_identity_immutable/);
  await assert.rejects(() => svc.setBanner(actor(lucas), { banner: 'lobo-barburhen' }), /guild_identity_immutable/);
  const me = await svc.me(actor(ben));
  assert.equal(me.guild.banner, 'tsunami-arukheea', 'bandeira intacta após tentativas');
  assert.ok(me.guild.members.every((m) => m.avatar), 'todo membro com avatar');
  const list = await svc.list(actor(ben));
  assert.equal(list.guilds[0].banner, 'tsunami-arukheea', 'ranking carrega a bandeira');
  const reopened = new GuildService({ store: new JsonGuildStore(path.join(dir, 'guilds.json')) });
  assert.equal((await reopened.me(actor(lucas))).guild.banner, 'tsunami-arukheea', 'salva em disco');
});
