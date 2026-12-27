// Khaaos Run — servidor sincronizado de Guildas (Lucas, 2026-12-24).
//
// Fonte da verdade: este serviço. O aparelho guarda cache, nunca inventa
// membro, posto, XP ou ranking. XP nasce 0 e só o servidor concede
// (grantXp é interno: nenhuma rota HTTP aceita XP vindo do cliente).
// Economia KRC da guilda (loja/baús/Cofre/taxa/Suborno) NÃO mora aqui:
// segue gated até compliance, sem cobrança, saldo ou compra.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { hashPassword, verifyPassword } from './auth.js';

const { Pool } = pg;

export const GUILD_PROFILES = Object.freeze(['assalto', 'reconhecimento', 'suporte', 'precisao', 'mista']);
export const GUILD_CAPACITY = 100;
// Bandeiras oficiais (Lucas, 2026-12-25/26): 17 estandartes; a escolha
// acontece UMA ÚNICA VEZ, na criação, junto do nome — nome e bandeira
// são imutáveis depois (cânone Lucas, 2026-12-26).
export const GUILD_BANNER_IDS = Object.freeze(['estandarte-fundador','lobo-barburhen','falcao-priadus','tsunami-arukheea','palmeira-guerra','templo-pedra','escorpiao-ckesalth','trem-ferro','comboio-deserto','drone-resgate','faca-coldre','escudo-gloo','chama-ring','caveira-baleia','jacare-pantano','rato-dedo-duro','marechal-ferro']);
export const DEFAULT_GUILD_BANNER = GUILD_BANNER_IDS[0];
export const COMMAND_ROLES = Object.freeze(['gestor', 'estrategista', 'executor', 'analista', 'head-hunter']);
export const ROLE_LABELS = Object.freeze({
  'alto-lider': 'Alto Líder', gestor: 'Gestor', estrategista: 'Estrategista',
  executor: 'Executor', analista: 'Analista', 'head-hunter': 'Head Hunter', membro: 'Cabeça de Prego',
});
export const DDT_TYPES = Object.freeze(['desertor','traidor']);
const INACTIVITY_MS = 3 * 24 * 60 * 60 * 1000;

export class GuildError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
const fail = (code, status) => { throw new GuildError(code, status); };
const clean = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const nameKey = (v) => clean(v, 40).toLocaleLowerCase('pt-BR');

const emptyState = () => ({ v: 1, users: {}, guilds: {}, xpKeys: {} });

// Store JSON durável (escrita atômica tmp+rename, mesmo padrão do
// DurableJsonStore). Default na VPS: .data/guilds.json dentro do app,
// preservado entre deploys do runtime (o tar extrai por cima).
export class JsonGuildStore {
  constructor(filePath = process.env.KR_GUILD_STORE_FILE || path.join(process.cwd(), '.data', 'guilds.json')) {
    this.filePath = filePath;
  }
  async load() {
    try { return { ...emptyState(), ...JSON.parse(fs.readFileSync(this.filePath, 'utf8')) }; }
    catch { return emptyState(); }
  }
  async save(state) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, this.filePath);
  }
  async close() {}
}

// Store PostgreSQL (migration 004_guild_state.sql): documento versionado
// único com lock otimista por revisão — escala sem reescrever o serviço.
export class PostgresGuildStore {
  constructor({ connectionString = process.env.KR_GUILD_DATABASE_URL || process.env.KR_DATABASE_URL || process.env.DATABASE_URL, pool } = {}) {
    if (!pool && !connectionString) throw new Error('KR_DATABASE_URL é obrigatório para KR_GUILD_STORE=postgres');
    this.pool = pool || new Pool({ connectionString, max: Number(process.env.KR_PG_POOL_MAX || 10), idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
    this.revision = 0;
  }
  async load() {
    const r = await this.pool.query('SELECT doc, revision FROM guild_state WHERE id = 1');
    if (!r.rows[0]) { this.revision = 0; return emptyState(); }
    this.revision = Number(r.rows[0].revision);
    return { ...emptyState(), ...r.rows[0].doc };
  }
  async save(state) {
    const r = await this.pool.query(
      `INSERT INTO guild_state (id, doc, revision) VALUES (1, $1::jsonb, 1)
       ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, revision = guild_state.revision + 1, updated_at = now()
       WHERE guild_state.revision = $2 RETURNING revision`,
      [JSON.stringify(state), this.revision],
    );
    if (!r.rows[0]) fail('guild_state_conflict', 409);
    this.revision = Number(r.rows[0].revision);
  }
  async close() { await this.pool.end(); }
}

export function createGuildStore({ mode = process.env.KR_GUILD_STORE || 'json', filePath } = {}) {
  if (mode === 'postgres') return new PostgresGuildStore();
  if (mode !== 'json') throw new Error(`KR_GUILD_STORE inválido: ${mode}`);
  return new JsonGuildStore(filePath);
}

export class GuildService {
  constructor({ store = createGuildStore(), now = () => Date.now() } = {}) {
    this.store = store;
    this.now = now;
    this.state = null;
    this.queue = Promise.resolve();
  }

  // Serializa mutações: duas requisições concorrentes nunca perdem escrita.
  #run(fn) {
    const job = this.queue.then(async () => {
      if (!this.state) this.state = await this.store.load();
      const before = JSON.stringify(this.state);
      try {
        const out = await fn(this.state);
        if (JSON.stringify(this.state) !== before) await this.store.save(this.state);
        return out;
      } catch (error) {
        this.state = JSON.parse(before); // rollback em memória; disco intocado
        throw error;
      }
    });
    this.queue = job.catch(() => {});
    return job;
  }

  #userById(state, id) { return Object.values(state.users).find((u) => u.id === id) || null; }
  #guildOf(state, userId) {
    return Object.values(state.guilds).find((g) => g.members.some((m) => m.userId === userId)) || null;
  }
  #member(guild, userId) { return guild?.members.find((m) => m.userId === userId) || null; }

  // Sucessão por inatividade (>3 dias): Gestor assume; sem Gestor, o
  // próximo do Alto Comando na ordem canônica; sem comando, o membro
  // mais antigo. Roda ANTES de registrar atividade do ator — líder que
  // volta depois do prazo encontra a sucessão já feita.
  #succession(state, at) {
    for (const guild of Object.values(state.guilds)) {
      const leaders = guild.members.filter((m) => m.role === 'alto-lider');
      // Repara apenas o caso inequívoco: não existe Alto Líder e o
      // createdBy ainda identifica exatamente um membro desta guilda.
      // Nunca desfaz uma liderança válida nem inventa sucessor quando
      // os dados de autoria/membros são ambíguos.
      if (leaders.length === 0) {
        const founders = guild.members.filter((m) => m.userId === guild.createdBy);
        if (founders.length !== 1) continue;
        const founder = founders[0];
        founder.role = 'alto-lider';
        if (!Number.isFinite(guild.leaderSince)) guild.leaderSince = at;
        // A sucessão por inatividade é avaliada em uma próxima operação;
        // uma leitura que acabou de reparar não deve desfazer o reparo.
        continue;
      }
      // Mais de um Alto Líder é uma anomalia distinta e exige reparo
      // explícito; escolher/rebaixar alguém automaticamente seria inseguro.
      if (leaders.length !== 1) continue;
      const leader = leaders[0];
      if (!leader || at - leader.lastActiveAt <= INACTIVITY_MS || guild.members.length < 2) continue;
      const heir = COMMAND_ROLES.map((r) => guild.members.find((m) => m.role === r)).find(Boolean)
        || [...guild.members].filter((m) => m !== leader).sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (!heir) continue;
      leader.role = 'membro';
      heir.role = 'alto-lider';
      guild.leaderSince = at;
      guild.succession = { from: leader.userId, to: heir.userId, at, reason: 'inatividade_3_dias' };
    }
  }

  #touch(state, actor, at) {
    const user = this.#ensureUser(state, actor, at);
    user.lastActiveAt = at;
    const guild = this.#guildOf(state, user.id);
    const member = this.#member(guild, user.id);
    if (member) { member.lastActiveAt = at; member.name = user.name; }
    return user;
  }

  // Jogador de qualquer origem (cadastro, estático, OIDC) ganha perfil
  // de servidor com XP 0 — nunca XP vindo do cliente.
  #ensureUser(state, actor, at) {
    let user = this.#userById(state, actor.sub);
    if (!user) {
      user = {
        id: actor.sub, name: clean(actor.name || actor.username || 'Zheers', 60) || 'Zheers',
        email: actor.email ? String(actor.email).toLowerCase() : null,
        passwordHash: null, xp: 0, createdAt: at, lastActiveAt: at,
      };
      state.users[user.id] = user;
    }
    return user;
  }

  async register({ name, email, password } = {}) {
    return this.#run((state) => {
      const at = this.now();
      const cleanName = clean(name, 60);
      const cleanEmail = String(email ?? '').trim().toLowerCase();
      if (cleanName.length < 2) fail('invalid_name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) fail('invalid_email');
      if (String(password ?? '').length < 8) fail('weak_password');
      if (Object.values(state.users).some((u) => u.email === cleanEmail)) fail('email_taken', 409);
      const user = {
        id: `player-${crypto.randomUUID()}`, name: cleanName, email: cleanEmail,
        passwordHash: hashPassword(password), xp: 0, createdAt: at, lastActiveAt: at,
      };
      state.users[user.id] = user;
      return { id: user.id, username: user.email, name: user.name, email: user.email, role: 'player', region: 'sa-east' };
    });
  }

  // Confirmar sem senha (Lucas, 2026-12-25): jogador já logado neste
  // aparelho confirma com a chave do aparelho (segredo aleatório de
  // 32 bytes gerado no cliente, guardado só como hash aqui). Conta
  // nova nasce vinculada a este aparelho; conta já vinculada só abre
  // com a mesma chave; conta com senha e sem vínculo NÃO é aberta por
  // confirmação — vínculo nasce no login/cadastro com senha, e daí em
  // diante o Confirmar basta. Nada de senha pedida na tela de Guildas.
  async deviceConfirm({ name, email, deviceKey } = {}) {
    return this.#run((state) => {
      const at = this.now();
      const cleanName = clean(name, 60);
      const cleanEmail = String(email ?? '').trim().toLowerCase();
      if (cleanName.length < 2) fail('invalid_name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) fail('invalid_email');
      if (String(deviceKey ?? '').length < 32) fail('invalid_device_key');
      let user = Object.values(state.users).find((u) => u.email === cleanEmail);
      if (!user) {
        user = {
          id: `player-${crypto.randomUUID()}`, name: cleanName, email: cleanEmail,
          passwordHash: null, deviceKeyHash: hashPassword(deviceKey),
          xp: 0, createdAt: at, lastActiveAt: at,
        };
        state.users[user.id] = user;
      } else if (user.deviceKeyHash) {
        if (!verifyPassword(deviceKey, user.deviceKeyHash)) fail('device_not_linked', 409);
      } else if (!user.passwordHash) {
        user.deviceKeyHash = hashPassword(deviceKey);
      } else {
        fail('device_not_linked', 409);
      }
      user.lastActiveAt = at;
      return { id: user.id, username: user.email, name: user.name, email: user.email, role: 'player', region: 'sa-east' };
    });
  }

  // Vínculo da chave do aparelho a partir de sessão já autenticada
  // (cadastro/login com senha): depois disso, Confirmar basta.
  async bindDevice(actor, deviceKey) {
    return this.#run((state) => {
      if (String(deviceKey ?? '').length < 32) fail('invalid_device_key');
      const user = this.#touch(state, actor, this.now());
      user.deviceKeyHash = hashPassword(deviceKey);
      return { id: user.id, username: user.email || actor.username, name: user.name, email: user.email, role: 'player', region: 'sa-east' };
    });
  }

  async login(email, password) {
    return this.#run((state) => {
      const cleanEmail = String(email ?? '').trim().toLowerCase();
      const user = Object.values(state.users).find((u) => u.email === cleanEmail);
      if (!user?.passwordHash || !verifyPassword(password, user.passwordHash)) return null;
      user.lastActiveAt = this.now();
      return { id: user.id, username: user.email, name: user.name, email: user.email, role: 'player', region: 'sa-east' };
    });
  }

  // XP real de partida: interno, idempotente por chave (matchId+user).
  async grantXp(userId, amount, idempotencyKey) {
    return this.#run((state) => {
      const xp = Math.floor(Number(amount));
      if (!userId || !Number.isFinite(xp) || xp <= 0) return { granted: 0 };
      const key = String(idempotencyKey || '');
      if (key && state.xpKeys[key]) return { granted: 0, duplicate: true };
      const user = this.#userById(state, userId);
      if (!user) return { granted: 0 };
      user.xp = (user.xp || 0) + xp;
      if (key) state.xpKeys[key] = this.now();
      return { granted: xp, xp: user.xp };
    });
  }

  #publicGuild(state, guild, viewerId = null) {
    const members = guild.members.map((m) => ({
      userId: m.userId, name: m.name, role: m.role, roleLabel: ROLE_LABELS[m.role] || m.role,
      avatar: this.#userById(state, m.userId)?.avatar || 'assets/qg-wari/zheers-avatar.webp',
      xp: this.#userById(state, m.userId)?.xp ?? 0, joinedAt: m.joinedAt, lastActiveAt: m.lastActiveAt,
    })).sort((a, b) => (b.xp - a.xp) || (a.joinedAt - b.joinedAt));
    const score = members.reduce((sum, m) => sum + m.xp, 0);
    const command = Object.fromEntries(COMMAND_ROLES.map((r) => [r, members.find((m) => m.role === r) || null]));
    // Coordenação de Guerra computada por XP real entre quem não é
    // Alto Líder nem Alto Comando: 3 Espiões, 3 Armeiros, 4 Especialistas.
    const pool = members.filter((m) => m.role === 'membro');
    const coordination = {
      espioes: pool.slice(0, 3), armeiros: pool.slice(3, 6), especialistas: pool.slice(6, 10),
      computed: true,
    };
    const mine = viewerId ? members.find((m) => m.userId === viewerId) || null : null;
    return {
      id: guild.id, name: guild.name, profile: guild.profile, banner: GUILD_BANNER_IDS.includes(guild.banner) ? guild.banner : DEFAULT_GUILD_BANNER, createdAt: guild.createdAt,
      memberCount: members.length, capacity: GUILD_CAPACITY, score,
      trenches: { ...guild.trenches }, decrees: [...(guild.decrees||[])], allies: [...(guild.allies || [])],
      leader: members.find((m) => m.role === 'alto-lider') || null,
      command, coordination, members, myRole: mine?.role || null,
    };
  }

  async me(actor) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      return {
        user: { id: user.id, name: user.name, xp: user.xp || 0 },
        guild: guild ? this.#publicGuild(state, guild, user.id) : null,
      };
    });
  }

  async list(actor) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guilds = Object.values(state.guilds)
        .map((g) => {
          const pub = this.#publicGuild(state, g, user.id);
          return {
            id: pub.id, name: pub.name, profile: pub.profile, banner: pub.banner, memberCount: pub.memberCount,
            capacity: pub.capacity, score: pub.score, trenches: pub.trenches,
            leaderName: pub.leader?.name || null, myRole: pub.myRole,
          };
        })
        .sort((a, b) => (b.score - a.score) || (b.memberCount - a.memberCount) || a.name.localeCompare(b.name));
      return { guilds };
    });
  }

  async found(actor, { name, profile, banner } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      if (this.#guildOf(state, user.id)) fail('already_in_guild', 409);
      const guildName = clean(name, 40);
      if (guildName.length < 3) fail('invalid_guild_name');
      if (Object.values(state.guilds).some((g) => nameKey(g.name) === nameKey(guildName))) fail('guild_name_taken', 409);
      if (!GUILD_BANNER_IDS.includes(banner)) fail('invalid_banner');
      const guild = {
        id: `guild-${crypto.randomUUID()}`, name: guildName,
        profile: GUILD_PROFILES.includes(profile) ? profile : 'mista',
        banner,
        createdAt: at, createdBy: user.id, leaderSince: at,
        trenches: { open: true, minXp: 0 }, allies: [], chat: [], mural: [], decrees: [],
        members: [{ userId: user.id, name: user.name, role: 'alto-lider', joinedAt: at, lastActiveAt: at }],
      };
      state.guilds[guild.id] = guild;
      return { guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  async join(actor, { guildId, name } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      if (this.#guildOf(state, user.id)) fail('already_in_guild', 409);
      const guild = state.guilds[guildId]
        || Object.values(state.guilds).find((g) => nameKey(g.name) === nameKey(name));
      if (!guild) fail('guild_not_found', 404);
      if ((guild.decrees||[]).some(d=>d.active && d.userId===user.id)) fail('ddt_active', 403);
      if (!guild.trenches.open) fail('trenches_closed', 409);
      if ((user.xp || 0) < (guild.trenches.minXp || 0)) fail('xp_below_minimum', 403);
      if (guild.members.length >= GUILD_CAPACITY) fail('guild_full', 409);
      guild.members.push({ userId: user.id, name: user.name, role: 'membro', joinedAt: at, lastActiveAt: at });
      return { guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  #leave(state, guild, userId, at) {
    const member = this.#member(guild, userId);
    guild.members = guild.members.filter((m) => m.userId !== userId);
    let successor = null;
    if (member?.role === 'alto-lider' && guild.members.length) {
      successor = COMMAND_ROLES.map((r) => guild.members.find((m) => m.role === r)).find(Boolean)
        || [...guild.members].sort((a, b) => a.joinedAt - b.joinedAt)[0];
      successor.role = 'alto-lider';
      guild.leaderSince = at;
      guild.succession = { from: userId, to: successor.userId, at, reason: 'saida_do_lider' };
    }
    if (!guild.members.length) delete state.guilds[guild.id];
    return successor;
  }

  async leave(actor) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild) fail('not_in_guild', 409);
      const successor = this.#leave(state, guild, user.id, at);
      return { left: true, successor: successor ? { userId: successor.userId, name: successor.name } : null };
    });
  }

  async expel(actor, { userId } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      if (!userId || userId === user.id || !this.#member(guild, userId)) fail('member_not_found', 404);
      this.#leave(state, guild, userId, at);
      return { expelled: true, guild: this.#publicGuild(state, guild, user.id) };
    });
  }


  // DDT — Decreto Desertor/Traidor (Guildas): Alto Líder decreta,
  // membro sai e fica impedido de reentrar nesta guilda enquanto o
  // decreto estiver ativo; revogação só do Alto Líder. Dinheiro
  // GATED: nenhuma multa/recompensa/KRC é cobrada, debitada ou
  // prometida — campo monetário no pedido é recusado nomeado.
  async decree(actor, { userId, type, reason, ...rest } = {}) {
    return this.#run((state) => {
      const at = this.now(); this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      if (['amount','krc','fine','multa','reward','recompensa','price'].some(k=>k in rest)) fail('ddt_money_gated', 403);
      if (!DDT_TYPES.includes(type)) fail('invalid_ddt_type');
      const target = this.#member(guild, userId);
      if (!target || userId === user.id) fail('member_not_found', 404);
      const decree = { id: crypto.randomUUID(), userId, name: target.name, type, reason: clean(reason,200), by: user.id, at, active: true, economia: { gated: true, cobranca: false } };
      guild.decrees = [...(guild.decrees||[]), decree].slice(-100);
      this.#leave(state, guild, userId, at);
      return { decree, guild: state.guilds[guild.id] ? this.#publicGuild(state, guild, user.id) : null };
    });
  }
  async revokeDecree(actor, { decreeId } = {}) {
    return this.#run((state) => {
      const at = this.now(); this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      const decree = (guild.decrees||[]).find(d=>d.id===decreeId && d.active);
      if (!decree) fail('decree_not_found', 404);
      decree.active = false; decree.revokedAt = at; decree.revokedBy = user.id;
      return { decree, guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  async appoint(actor, { userId, role } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      if (!COMMAND_ROLES.includes(role) && role !== 'membro') fail('invalid_role');
      const target = this.#member(guild, userId);
      if (!target || target.role === 'alto-lider') fail('member_not_found', 404);
      if (role !== 'membro') {
        const current = guild.members.find((m) => m.role === role);
        if (current && current !== target) current.role = 'membro';
      }
      target.role = role;
      return { guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  // Cânone Lucas (2026-12-26): nome e bandeira imutáveis após a
  // fundação. A rota antiga responde erro nomeado e nunca troca —
  // sucessão de Alto Líder também não reabre a escolha.
  async setBanner(actor) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      if (!this.#guildOf(state, user.id)) fail('not_in_guild', 409);
      fail('guild_identity_immutable', 409);
    });
  }

  async trenches(actor, { open, minXp } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      if (typeof open === 'boolean') guild.trenches.open = open;
      if (minXp !== undefined) {
        const xp = Math.floor(Number(minXp));
        if (!Number.isFinite(xp) || xp < 0 || xp > 1_000_000) fail('invalid_min_xp');
        guild.trenches.minXp = xp;
      }
      return { guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  async ally(actor, { name, allow = true } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild || this.#member(guild, user.id)?.role !== 'alto-lider') fail('leader_only', 403);
      const other = Object.values(state.guilds).find((g) => nameKey(g.name) === nameKey(name));
      if (!other || other.id === guild.id) fail('guild_not_found', 404);
      guild.allies = allow
        ? [...new Set([...(guild.allies || []), other.id])]
        : (guild.allies || []).filter((id) => id !== other.id);
      return { guild: this.#publicGuild(state, guild, user.id) };
    });
  }

  #chatGuild(state, user, guildId) {
    const own = this.#guildOf(state, user.id);
    const guild = guildId ? state.guilds[guildId] : own;
    if (!guild) fail('not_in_guild', 409);
    const allowed = own?.id === guild.id || (own && (guild.allies || []).includes(own.id));
    if (!allowed) fail('chat_members_only', 403);
    return guild;
  }

  async chatList(actor, { guildId, limit = 50 } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#chatGuild(state, user, guildId);
      const n = Math.max(1, Math.min(200, Math.floor(Number(limit)) || 50));
      return { guildId: guild.id, messages: guild.chat.slice(-n) };
    });
  }

  async chatPost(actor, { guildId, text } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#chatGuild(state, user, guildId);
      const body = clean(text, 500);
      if (!body) fail('empty_message');
      const message = { id: crypto.randomUUID(), userId: user.id, name: user.name, text: body, at };
      guild.chat.push(message);
      guild.chat = guild.chat.slice(-500);
      return { message };
    });
  }

  async muralList(actor) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      if (!guild) fail('not_in_guild', 409);
      return { posts: [...guild.mural].reverse() };
    });
  }

  async muralPost(actor, { title, text } = {}) {
    return this.#run((state) => {
      const at = this.now();
      this.#succession(state, at);
      const user = this.#touch(state, actor, at);
      const guild = this.#guildOf(state, user.id);
      const role = this.#member(guild, user.id)?.role;
      if (!guild) fail('not_in_guild', 409);
      if (role !== 'alto-lider' && !COMMAND_ROLES.includes(role)) fail('command_only', 403);
      const body = clean(text, 1000);
      if (!body) fail('empty_message');
      const post = { id: crypto.randomUUID(), userId: user.id, name: user.name, role, title: clean(title, 80) || 'Aviso de guerra', text: body, at };
      guild.mural.push(post);
      guild.mural = guild.mural.slice(-100);
      return { post };
    });
  }

  async close() { await this.store.close?.(); }
}
