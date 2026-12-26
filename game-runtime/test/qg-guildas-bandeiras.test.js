// Bandeiras das Guildas (Lucas, 2026-12-25 01:22 BRT): primeira
// bandeira é o padrão; outras 16 no mesmo padrão forjado; Alto Líder
// escolhe uma entre as 17, escolha salva no servidor e exibida.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GUILD_BANNERS, GUILD_BANNER_IDS, guildBannerById, guildBannerSvg, chooseGuildBanner, accountFromServerGuild } from '../src/game3d/platformEntry3d.js';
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

test('bandeiras de guerra: 16 novas no padrão da primeira, distintas e leves', () => {
  const svgs = GUILD_BANNERS.slice(1).map((b) => guildBannerSvg(b));
  assert.equal(new Set(svgs).size, 16, 'nenhuma bandeira repetida');
  assert.deepEqual(GUILD_BANNERS.slice(1).map((b) => b.charge), ['rifles','pistolas','rifle-pistola','facas','espadas','faca-espada','caveira-humana','caveira-cachorro','caveira-touro','granada','aviao','tanque','municao','navio','pirata','arco-iris'], 'catálogo do Lucas 22:55: 3 armas de fogo, 3 lâminas, 3 caveiras e 7 cargas');
  assert.equal(new Set(GUILD_BANNERS.slice(1).map((b) => `${b.cut}|${b.field}|${b.scene}|${b.charge}`)).size, 16, 'nenhuma combinação corte/campo/ambiente/carga repetida');
  for (const [i, svg] of svgs.entries()) {
    const b = GUILD_BANNERS[i + 1];
    assert.ok(svg.startsWith('<svg'), b.id);
    assert.ok(svg.includes(b.name), b.id);
    assert.ok((svg.match(/<path/g) || []).length >= 50, `${b.id}: camadas forjadas`);
    // Anatomia da primeira bandeira: estandarte vertical com mastro,
    // lança, travessão, tecido pendurado e armas bordadas — bandeira
    // de verdade, não desenho em cartão com medalhão-ícone.
    assert.ok(svg.includes('viewBox="0 0 480 640"'), `${b.id}: estandarte vertical`);
    for (const part of ['pole', 'finial', 'crossbar', 'cloth', 'charge']) {
      assert.ok(svg.includes(`data-flag="${part}"`), `${b.id}: parte ${part}`);
    }
    assert.ok(!svg.includes('r="72"'), `${b.id}: sem medalhão-ícone`);
    assert.ok(svg.includes(`data-flag-cut="${b.cut}"`) && svg.includes(`data-flag-field="${b.field}"`) && svg.includes(`data-flag-scene="${b.scene}"`), `${b.id}: corte/campo/ambiente próprios`);
    assert.ok(svg.includes(`data-flag-charge="${b.charge}"`) && svg.includes('scale(.9)'), `${b.id}: carga central dominante harmonizada, sem arminha jogada`);
    assert.ok(!svg.includes('data-flag="arms"'), `${b.id}: sem arminhas da frente reprovadas`);
    assert.ok((svg.match(/<circle/g) || []).length >= 20, `${b.id}: correntes e brasas`);
    assert.ok(svg.length < 21000, `${b.id}: leve no G100 (${svg.length} bytes)`);
    assert.ok(!/(href|src)=/.test(svg), `${b.id}: sem asset externo`);
    assert.equal(guildBannerSvg(b), svg, `${b.id}: determinística`);
  }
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
