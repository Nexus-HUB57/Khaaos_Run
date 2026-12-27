// Cânone Guildas Lucas 2026-12-26: bandeira única imutável, avatar
// do membro, Contribuição como Loja Virtual gated, sync automático.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guildMemberAvatar, GUILD_MEMBER_AVATAR } from '../src/game3d/platformEntry3d.js';
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../index.html'), 'utf8');
const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
const guild = html.slice(html.indexOf('data-qg-panel="guild"'), html.indexOf('data-qg-panel="dados"'));

test('canon: avatar do membro com fallback oficial', () => {
  assert.equal(guildMemberAvatar({ avatar: 'x.webp' }), 'x.webp');
  assert.equal(guildMemberAvatar({}), GUILD_MEMBER_AVATAR);
  assert.ok(src.includes('qg-guild-member-avatar'), 'imagem ao lado do nome');
  assert.ok(src.includes('memberHtml(serverGuild.leader'), 'Alto Líder com avatar');
  assert.ok(src.includes('memberHtml(occupant'), 'Alto Comando com avatar');
  assert.ok(src.includes('serverGuild.members.map((m) => memberHtml(m'), 'membros com avatar');
});

test('canon: Contribuição abre Loja Virtual gated sem descrições', () => {
  for (const m of ['guildContributionBtn', 'Contribuição da Guilda', 'guildStore', 'Baú do Khaaos', '500 KRC', '1000 KRC', '2000 KRC', 'COFRE GATED', 'SUBORNO GATED']) assert.ok(guild.includes(m), m);
  for (const m of ['A guilda poderá cobrar', 'O Cofre poderá pagar', 'valores canônicos de desenho, não cobrança']) assert.ok(!guild.includes(m), m);
  assert.ok(guild.includes('id="guildStore"') && guild.includes('hidden'), 'loja nasce fechada atrás do botão');
  assert.ok(src.includes("$('#guildContributionBtn')"), 'botão abre a loja');
  const store = guild.slice(guild.indexOf('guildStore'), guild.indexOf('modal-actions', guild.indexOf('guildStore')));
  assert.equal((store.match(/<img /g) || []).length, 6, 'vitrine com imagem por item');
  assert.ok(!(store.match(/<button[^>]*>/g) || []).some((b) => !b.includes('disabled')), 'nenhuma compra habilitada sem compliance');
});

test('canon: sync automático após primeira confirmação, freeze intacto', () => {
  assert.ok(src.includes('guildSyncConfirmed'), 'flag de aparelho confirmado');
  assert.ok(src.includes('account.guildSyncConfirmed && account.deviceKey'), 'auto-sync só após confirmar');
  assert.ok(src.includes("return 'freeze'"), 'freeze de login nunca pulado');
  assert.ok(!src.includes("'/guilds/me/banner'"), 'cliente nunca chama troca de bandeira');
});
