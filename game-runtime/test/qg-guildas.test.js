// Página das Guildas (Lucas 2026-12-23, após aprovar evolução do War'I):
// semântica oficial do PDF — até 100, sem fogo amigo, ranking = soma
// Accur/XP, perfil/especialidade; local-first honesto, sem ranking inventado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyGuild, foundGuild, joinGuild, leaveGuild, expelFromGuild, guildCommandsVisible, guildRoleLabel, guildTopOccupantText, migrateLegacyGuild, ensureDeviceKey, GUILD_PROFILES, GUILD_TOP_ROLE } from '../src/game3d/platformEntry3d.js';
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, '../index.html'), 'utf8');
const guild = html.slice(html.indexOf('data-qg-panel="guild"'), html.indexOf('data-qg-panel="dados"'));
test('guildas: página oficial, estados separados, ranking honesto', () => {
  for (const m of ['Guildas — Comunidades de Aquartelados','Fundar Guilda','Entrar em Guilda','Ranking de Guildas','sem fogo amigo','soma exclusiva do Accur/XP','dois primeiros ciclos','guild-banner.webp','FUNDAR GUILDA','ENTRAR NA GUILDA','nenhuma guilda, membro ou posição fabricados']) assert.ok(guild.includes(m), m);
  assert.ok(!guild.includes('CRIAR / ENTRAR'), 'criar e entrar separados');
  const asset = resolve(here, '../public/assets/qg-wari/guild-banner.webp');
  assert.ok(existsSync(asset) && statSync(asset).size > 10000, 'estandarte real versionado');
});
test('guildas: perfil gravado, sair limpa, nome curto recusado', () => {
  const a = { name: 'Lucas', guild: null };
  const g = applyGuild(a, 'Legião KR', 'precisao');
  assert.equal(g.guild, 'Legião KR'); assert.equal(g.guildProfile, 'precisao');
  assert.equal(applyGuild(a, 'ab'), a);
  assert.equal(applyGuild(a, 'Legião KR', 'inventado').guildProfile, null);
  assert.deepEqual(GUILD_PROFILES, ['assalto','reconhecimento','suporte','precisao','mista']);
  const out = leaveGuild(g); assert.equal(out.guild, null); assert.equal(out.guildProfile, null);
});
test('guildas: hierarquia oficial e economia gated honesta', () => {
  for (const m of ['Hierarquia da Guilda','Alto Líder','mais de 3 dias','Gestor','Estrategista','Executor','Analista','Head Hunter','Coordenação de Guerra — 10 postos','3 Espiões · 3 Armeiros · 4 Especialistas','maior XP','só perdem o posto manualmente','Cabeças de Prego — até 84','Contribuição da Guilda','Baú do Khaaos','Baú de Guerra','Baú do Marechal','500 KRC','1000 KRC','2000 KRC','Suborno do Armeiro','nenhuma cobrança, saldo ou compra']) assert.ok(guild.includes(m), m);
  for (const m of ['A guilda poderá cobrar','O Cofre poderá pagar','Longo e curto alcance']) assert.ok(!guild.includes(m), `descrição removida: ${m}`);
  const economy = guild.slice(guild.indexOf('qg-guild-economy'));
  assert.equal((economy.match(/disabled aria-disabled="true"/g) || []).length, 6, 'vitrine gated desabilitada');
  assert.ok(guild.includes('Nenhum nome, membro ou XP inventados'));
});
test('guildas: Trincheiras abertas/fechadas e critério XP sincronizados', () => {
  for (const m of ['Trincheiras da Guilda','Trincheiras Abertas','aceitando novos membros','Trincheiras Fechadas','não está aceitando novos membros','Critérios de Aceite','considerando o XP do candidato','ABRIR TRINCHEIRAS','FECHAR TRINCHEIRAS','XP mínimo de aceite','Recrutamento sincronizado com o servidor']) assert.ok(guild.includes(m), m);
  const trenches = guild.slice(guild.indexOf('qg-guild-trenches'), guild.indexOf('qg-guild-chat'));
  assert.equal((trenches.match(/disabled aria-disabled="true"/g) || []).length, 0, 'trincheiras vivas no servidor');
});

test('guildas: Chat exclusivo membros, aliadas permitidas, sincronizado', () => {
  for (const m of ['Chat da Guilda','Exclusivo para Membros','exclusivo para membros da guilda','Guildas Aliadas Permitidas','Guildas aliadas são permitidas no chat','guildChatSendBtn','Chat sincronizado']) assert.ok(guild.includes(m), m);
  const chat = guild.slice(guild.indexOf('qg-guild-chat'), guild.indexOf('qg-guild-mural'));
  assert.equal((chat.match(/disabled aria-disabled="true"/g) || []).length, 0, 'chat vivo no servidor');
});

test('guildas: abrir painel rola até ele (botão estático no retrato)', () => {
  // Lucas 2026-12-23 18:35 BRT: toque na barra Guilda abria o painel
  // fora do campo de visão no retrato — botão "estático" para o dedo.
  const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
  const openPanel = src.slice(src.indexOf('const openPanel'), src.indexOf('let bankLoading'));
  assert.ok(openPanel.includes('scrollIntoView'), 'openPanel rola até o painel aberto');
  assert.ok(openPanel.includes("block: 'start'"), 'topo do painel na tela');
});

test('guildas: Mural de Guerra sincronizado', () => {
  for (const m of ['Mural de Guerra','Mural de Guerra sincronizado','PUBLICAR NO MURAL','guildMuralList']) assert.ok(guild.includes(m), m);
  const mural = guild.slice(guild.indexOf('qg-guild-mural'), guild.indexOf('guildContributionBtn'));
  assert.equal((mural.match(/disabled aria-disabled="true"/g) || []).length, 0, 'mural vivo no servidor');
});

test('guildas: fundador ocupa o posto mais alto; em guilda Fundar/Entrar somem', () => {
  // Lucas 2026-12-24 09:37 BRT (screenshots G100): criar guilda =
  // posto mais alto automático; estando em guilda, Fundar/Entrar não
  // aparecem; só voltam ao sair ou ser expulso.
  const a = { name: 'Lucas', guild: null, guildRole: null };
  assert.equal(guildCommandsVisible(a), true, 'sem guilda: comandos visíveis');
  assert.equal(foundGuild(a, 'Esquadrão Comandos BR', 'assalto'), a, 'fundar sem bandeira bloqueia');
  const founder = foundGuild(a, 'Esquadrão Comandos BR', 'assalto', 'tsunami-arukheea');
  assert.equal(founder.guildBanner, 'tsunami-arukheea');
  assert.equal(founder.guildRole, GUILD_TOP_ROLE);
  assert.match(guildRoleLabel(founder), /Alto Líder — posto mais alto \(fundador\)/);
  assert.equal(guildCommandsVisible(founder), false, 'em guilda: Fundar/Entrar somem');
  // sem troca direta: fundar/entrar estando em guilda não muda nada
  assert.equal(foundGuild(founder, 'Outra Guilda'), founder);
  assert.equal(joinGuild(founder, 'Outra Guilda'), founder);
  // sair traz os comandos de volta e limpa o posto
  const out = leaveGuild(founder);
  assert.equal(out.guild, null); assert.equal(out.guildRole, null);
  assert.equal(guildCommandsVisible(out), true, 'saiu: comandos voltam');
  // ser expulso idem
  const member = joinGuild(a, 'Legião KR');
  assert.equal(member.guildRole, 'membro');
  assert.equal(guildCommandsVisible(member), false);
  const expelled = expelFromGuild(member);
  assert.equal(expelled.guild, null); assert.equal(expelled.guildRole, null);
  assert.equal(guildCommandsVisible(expelled), true, 'expulso: comandos voltam');
  // guilda legada sem posto gravado: comandos somem, posto não inventado
  const legacy = { name: 'Lucas', guild: 'Esquadrão Comandos BR' };
  assert.equal(guildCommandsVisible(legacy), false);
  assert.equal(guildRoleLabel(legacy), 'membro');
  // tela: cartões com id alternável e fundador nomeado no quadro
  for (const m of ['id="guildCreateCard"', 'id="guildJoinCard"', 'id="guildTopOccupant"', 'ocupa automaticamente o posto mais alto: Alto Líder']) assert.ok(guild.includes(m), m);
  assert.ok(!guild.includes('Posto principal, não automático'), 'decisão de Lucas substitui o não-automático');
  const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
  assert.ok(src.includes("$('#guildCreateCard')?.classList.toggle('hidden', !guildCmds)"), 'Fundar some em guilda');
  assert.ok(src.includes("$('#guildJoinCard')?.classList.toggle('hidden', !guildCmds)"), 'Entrar some em guilda');
});

test('guildas: ocupante do Alto Líder distingue falta de sessão, sync e integridade', () => {
  const localFounder = { name: 'Lucas', guild: 'Legião KR', guildRole: GUILD_TOP_ROLE };
  assert.match(guildTopOccupantText({ account: localFounder }), /Sem sessão do servidor/);
  assert.doesNotMatch(guildTopOccupantText({ account: localFounder }), /Lucas|fundador ocupa/);
  assert.match(guildTopOccupantText({ account: localFounder, serverSession: { token: 'tok' }, syncing: true }), /Consultando/);
  assert.equal(guildTopOccupantText({ account: localFounder, serverSession: { token: 'tok' }, serverGuild: { leader: { name: 'Lucas' } } }), 'Lucas — Alto Líder (servidor)');
  const noLeader = guildTopOccupantText({ account: localFounder, serverSession: { token: 'tok' }, serverGuild: { leader: null } });
  assert.match(noLeader, /Integridade pendente/);
  assert.doesNotMatch(noLeader, /Aguardando sincronização|Lucas/);
  assert.match(guildTopOccupantText({ account: localFounder, serverSession: { token: 'tok' }, syncError: true }), /Não foi possível confirmar/);
  assert.match(guildTopOccupantText({ account: { name: 'Lucas' }, serverSession: { token: 'tok' }, syncComplete: true }), /vaga não aplicável/);
  assert.ok(guild.includes('id="guildRetrySyncBtn"') && guild.includes('aria-live="polite"'), 'retry acessível na hierarquia');
  assert.ok(guild.includes('Quadro de hierarquia aguardando confirmação do servidor'), 'HTML inicial não declara sync inexistente');
});

test('guildas: cliente sincroniza com servidor, economia segue gated', () => {
  const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
  for (const m of ['guildApiBase','/auth/register','/guilds/me','/guilds/me/appoint','/guilds/me/chat','/guilds/me/mural','SERVER_SESSION_KEY','Migração honesta da guilda local']) assert.ok(src.includes(m), m);
  assert.ok(!guild.includes('Aguardando servidor de guildas'), 'sem aguardando servidor como destino');
  const economy = guild.slice(guild.indexOf('qg-guild-economy'));
  assert.equal((economy.match(/disabled aria-disabled="true"/g) || []).length, 6, 'economia KRC segue gated');
});

test('guildas: migração legada tenta entrar primeiro e só funda se ausente', async () => {
  // Lucas G100 2026-12-24: criou a guilda antes do cânone, gravada
  // como "membro" sem perfil, Alto Líder vago. Guilda inexistente no
  // servidor = fundada agora por ele, posto mais alto automático.
  const response = (status, payload) => ({ ok: status >= 200 && status < 300, status, json: async () => payload });
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push({ route: url, body: opts.body ? JSON.parse(opts.body) : null });
    if (url.endsWith('/guilds/join')) return response(404, { error: 'guild_not_found' });
    return response(201, { guild: { name: 'Esquadrão Comandos BR', myRole: 'alto-lider' } });
  };
  const legacy = { guild: 'Esquadrão Comandos BR', guildRole: 'membro', guildProfile: 'assalto' };
  const guild = await migrateLegacyGuild(fetchFn, '', 'tok', legacy);
  assert.equal(guild.myRole, 'alto-lider');
  assert.deepEqual(calls.map((c) => c.route), ['/guilds/join', '/guilds']);
  assert.deepEqual(calls[1].body, { name: 'Esquadrão Comandos BR', profile: 'assalto', banner: 'estandarte-fundador' });
  // Guilda existente: mesmo perfil/papel local não tenta fundar por cima.
  const existingCalls = [];
  const existingFetch = async (url) => {
    existingCalls.push(url);
    return response(200, { guild: { name: 'Legião KR', myRole: 'membro', profile: 'mista' } });
  };
  assert.equal((await migrateLegacyGuild(existingFetch, '', 'tok', { guild: 'Legião KR', guildRole: 'alto-lider', guildProfile: 'assalto' })).myRole, 'membro');
  assert.deepEqual(existingCalls, ['/guilds/join']);
  // Corrida: criação colide e a segunda tentativa só entra se autorizada.
  const raceCalls = [];
  const raceFetch = async (url) => {
    raceCalls.push(url);
    if (url.endsWith('/guilds/join') && raceCalls.length === 1) return response(404, { error: 'guild_not_found' });
    if (url.endsWith('/guilds')) return response(409, { error: 'guild_name_taken' });
    return response(200, { guild: { name: 'Legião KR', myRole: 'membro' } });
  };
  assert.equal((await migrateLegacyGuild(raceFetch, '', 'tok', legacy)).myRole, 'membro');
  assert.deepEqual(raceCalls, ['/guilds/join', '/guilds', '/guilds/join']);
  // Erro de entrada diferente de não encontrada nunca vira fundação.
  const refusalCalls = [];
  const refusalFetch = async (url) => {
    refusalCalls.push(url);
    return response(409, { error: 'trenches_closed' });
  };
  await assert.rejects(migrateLegacyGuild(refusalFetch, '', 'tok', legacy), { code: 'trenches_closed' });
  assert.deepEqual(refusalCalls, ['/guilds/join']);
});
test('guildas: Confirmar sem senha — já logado, chave do aparelho', () => {
  // Lucas 2026-12-25 01:48 BRT: "Guildas pedindo senha? Trocar por
  // botão Confirmar pois o jogador já está logado" + botão estático.
  for (const m of ['guildSyncCard','guildSyncBtn','>CONFIRMAR<','guildSyncStatus','sem senha de novo']) assert.ok(guild.includes(m), m);
  assert.ok(!guild.includes('guildSyncPassword'), 'sem campo de senha nas Guildas');
  assert.ok(!guild.includes('Senha da sua conta'), 'sem pedir senha nas Guildas');
  const src = readFileSync(resolve(here, '../src/game3d/platformEntry3d.js'), 'utf8');
  assert.ok(src.includes("'/auth/device-confirm'"), 'Confirmar chama o endpoint da chave do aparelho');
  assert.ok(src.includes('SINCRONIZANDO…'), 'toque responde na hora, botão não fica estático');
  assert.ok(src.includes("status('#guildSyncStatus'"), 'estado dentro do cartão, visível no toque');
  assert.ok(!src.includes('confirme sua senha'), 'nenhum pedido de senha no fluxo de Guildas');
  assert.ok(src.includes('Servidor de guildas indisponível agora'), 'indisponibilidade nomeada');
  // chave do aparelho: nasce uma vez, persiste na conta, nunca regenera
  const a = { name: 'Lucas', email: 'lucas@kr.gg' };
  const first = ensureDeviceKey(a);
  assert.equal(first.created, true); assert.ok(first.deviceKey.length >= 32);
  const again = ensureDeviceKey(first.account);
  assert.equal(again.created, false); assert.equal(again.deviceKey, first.deviceKey);
});
