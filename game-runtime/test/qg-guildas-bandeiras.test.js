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

test('bandeiras: só Alto Líder escolhe; exibição sincronizada', () => {
  const leader = { name: 'Lucas', guild: 'Legião KR', guildRole: 'alto-lider' };
  assert.equal(chooseGuildBanner(leader, 'tsunami-arukheea').guildBanner, 'tsunami-arukheea');
  assert.equal(chooseGuildBanner({ ...leader, guildRole: 'membro' }, 'tsunami-arukheea').guildBanner, undefined);
  assert.equal(chooseGuildBanner({ name: 'X', guild: null, guildRole: null }, 'tsunami-arukheea').guildBanner, undefined);
  assert.equal(chooseGuildBanner(leader, 'inventada'), leader);
  const synced = accountFromServerGuild(leader, { name: 'Legião KR', profile: 'assalto', myRole: 'alto-lider', id: 'g1', banner: 'lobo-barburhen' });
  assert.equal(synced.guildBanner, 'lobo-barburhen', 'bandeira do servidor chega à tela');
  for (const m of ['guildBannerHero', 'guildBannerName', 'guildBannerCard', 'guildBannerGrid', '17 estandartes', 'Só o Alto Líder escolhe a bandeira']) {
    assert.ok(html.includes(m), m);
  }
});

test('bandeiras servidor: fundar nasce na primeira, Alto Líder troca e salva', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-banners-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const svc = new GuildService({ store: new JsonGuildStore(path.join(dir, 'guilds.json')) });
  const lucas = await svc.register({ name: 'Lucas', email: 'lucas@kr.gg', password: 'senha-forte-1' });
  const ben = await svc.register({ name: 'Ben', email: 'ben@kr.gg', password: 'senha-forte-2' });
  const actor = (u) => ({ sub: u.id, username: u.email });
  const founded = await svc.found(actor(lucas), { name: 'Legião KR', profile: 'assalto' });
  assert.equal(founded.guild.banner, 'estandarte-fundador');
  await svc.join(actor(ben), { name: 'Legião KR' });
  await assert.rejects(() => svc.setBanner(actor(ben), { banner: 'lobo-barburhen' }), /leader_only/);
  await assert.rejects(() => svc.setBanner(actor(lucas), { banner: 'inventada' }), /invalid_banner/);
  const changed = await svc.setBanner(actor(lucas), { banner: 'tsunami-arukheea' });
  assert.equal(changed.guild.banner, 'tsunami-arukheea');
  const me = await svc.me(actor(ben));
  assert.equal(me.guild.banner, 'tsunami-arukheea', 'membro vê a bandeira escolhida');
  const list = await svc.list(actor(ben));
  assert.equal(list.guilds[0].banner, 'tsunami-arukheea', 'ranking carrega a bandeira');
  const reopened = new GuildService({ store: new JsonGuildStore(path.join(dir, 'guilds.json')) });
  assert.equal((await reopened.me(actor(lucas))).guild.banner, 'tsunami-arukheea', 'salva em disco');
});
