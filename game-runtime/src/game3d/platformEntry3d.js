// Khaaos Run — cadastro, QG e Alistamento EP555 (Lucas, 2026-12-19).
//
// Fluxo canônico (Docs/Diretrizes_Cadastro_Acesso_Plataforma.md):
// abertura pulável → congela neon → cadastro → QG em camadas →
// Alistamento EP555 + juramento → ponte ao CIGKV. Sem entrada live
// action nesta execução (decisão de Lucas, 2026-12-19): a abertura é
// pôster KR + neon, leve no G100, sem som automático.
//
// Honestidade de fase: a conta nasce LOCAL neste aparelho (local-first)
// enquanto o backend de identidade no VPS (Fase 2 das diretrizes) e o
// provedor Google (decisão Fase 0) não existem. Nada aqui finge
// sincronização, verificação de e-mail ou recuperação remota. A senha
// nunca é gravada em texto puro: só sal + PBKDF2-SHA256 (WebCrypto).
// Pagamento/KRC/Bankhaaos seguem [GATED]: vitrine "em breve", sem
// saldo, sem código de cobrança, sem promessa.
//
// Sem imports: mora no chunk leve game-bootstrap e é ligado pelo
// bootstrap.js ANTES de baixar o runtime pesado (régua do boot vivo).

export const PLATFORM_ACCOUNT_KEY = 'KR_PLATFORM_ACCOUNT_V1';
export const PLATFORM_SESSION_KEY = 'KR_PLATFORM_SESSION_V1';
export const OPENING_MS = 7000;
export const PLATFORM_PASSED_KEY = 'KR_PLATFORM_PASSED_V1';
export const QG_WORLDS = Object.freeze(['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']);
export function normalizeQgWorld(value) {
  return QG_WORLDS.find((w) => w.toLowerCase() === String(value ?? '').toLowerCase()) ?? 'CIGKV';
}
// Design do Lucas (2026-12-19): no lançamento o start é só pelo CIGKV.
// Correção de Lucas (2026-12-20, G100): o QG trancando o seletor atrás
// de ?beta=1 impediu o próprio dono de entrar em Barburhen — nesta fase
// de teste o seletor é sempre tocável, CIGKV segue o padrão e a escolha
// persiste no aparelho. ?beta=1 continua aceito (compat), sem trancar.
export const QG_WORLD_KEY = 'KR_QG_WORLD_V1';
export function isBetaTest(params, sessionStore) {
  if (params.get('beta') === '1') return true;
  try { return sessionStore?.getItem('KR_BETA_TEST_V1') === '1'; } catch { return false; }
}
export function qgWorldFor(params, store, selected) {
  if (selected) return normalizeQgWorld(selected);
  let saved = null;
  try { saved = store?.getItem?.(QG_WORLD_KEY); } catch { saved = null; }
  return normalizeQgWorld(saved || params.get('scenario'));
}
// QG-War'I OFICIAL (Lucas, 2026-12-23 — PDF War'I + print oficial;
// substitui o Painel genérico reprovado da #645): Painel de Controle =
// dados da conta/configurações + War'I (Inventário de Guerra/Arsenal,
// que abastece a PackBack Tática) + BanKhaaos gated. A Especialização
// Bélica (Hard Skill) mora no War'I, sem botão exclusivo. Tudo
// local-first neste aparelho, honesto: sem fingir servidor, guilda
// online ou valor financeiro que não existe.
export const QG_PANELS = Object.freeze(['dados', 'calendario', 'mapa', 'wari', 'warbag', 'rank', 'bank', 'guild', 'config', 'forja']);
// Arsenal do War'I: itens que abastecem a PackBack Tática, por pack.
// Origem oficial: Pilhagem / Forja do Armeiro / Tomadas — nesta fase o
// arsenal local é o kit de instrução; slots de pilhagem/forja nascem
// vazios e honestos, sem item inventado como conquistado.
export const WARI_ARSENAL = Object.freeze([
  { id: 'pistola', pack: 'armory', name: 'Pistola 9MM', type: 'TYPE: Sidearm · Armorypack', desc: 'Arma de instrução do Zheers. Vai para a PackBack pelo Armorypack.', icon: '⌖' },
  { id: 'rifle', pack: 'armory', name: 'Rifle de Assalto', type: 'TYPE: Rifle · Armorypack', desc: 'Fuzil de incursão do Arsenal. Dano e alcance de ring, sem promessa de loja.', icon: '➶' },
  { id: 'escopeta', pack: 'armory', name: 'Escopeta de Trincheira', type: 'TYPE: Shotgun · Armorypack', desc: 'Curta distância, impacto de trincheira. Armorypack da PackBack.', icon: '✦' },
  { id: 'kit', pack: 'safe', name: 'Kit Médico', type: 'TYPE: Cura · Safepack', desc: 'Restaura a Vitallity (VL) entre investidas — ela não renova sozinha.', icon: '✚' },
  { id: 'bandagem', pack: 'safe', name: 'Bandagem de Campo', type: 'TYPE: Cura · Safepack', desc: 'Estanca e devolve fôlego no ring. Safepack da PackBack.', icon: '✚' },
  { id: 'adrenalina', pack: 'safe', name: 'Adrenalina', type: 'TYPE: Estímulo · Safepack', desc: 'Pulso acelerado para sair do cerco. Safepack da PackBack.', icon: '⚡' },
  { id: 'agua', pack: 'life', name: 'Água', type: 'TYPE: Mantimento · Lifepack', desc: 'Sobrevivência básica do Zheers. Lifepack da PackBack.', icon: '◍' },
  { id: 'racao', pack: 'life', name: 'Ração de Campanha', type: 'TYPE: Mantimento · Lifepack', desc: 'Energia de marcha longa. Lifepack da PackBack.', icon: '▣' },
  { id: 'energetico', pack: 'life', name: 'Energético', type: 'TYPE: Mantimento · Lifepack', desc: 'Fôlego extra para o Pulso final. Lifepack da PackBack.', icon: '⚡' },
]);
export const WARI_LOCKED_SLOTS = Object.freeze([
  { id: 'pilhagem', name: 'Pilhagem de Batalha', desc: 'Slot do Arsenal abastecido por pilhagens no ring. Vazio nesta fase — nada aqui finge conquista.' },
  { id: 'forja', name: 'Forja do Armeiro', desc: 'Slot do Arsenal abastecido pela Forja (loja oficial), em construção. Sem cobrança, sem promessa.' },
]);
export function arsenalItem(id) {
  return WARI_ARSENAL.find((i) => i.id === id) || WARI_LOCKED_SLOTS.find((i) => i.id === id) || null;
}
// Enviar item do Arsenal para a PackBack Tática: troca o slot do pack
// correspondente, preservando os demais. Item travado não entra.
export function packbackWithItem(bag, itemId) {
  const item = arsenalItem(itemId);
  const current = normalizeWarBag(bag);
  if (!item || !item.pack) return current;
  return normalizeWarBag({ ...current, [item.pack]: item.id });
}
export function packbackSummary(bag) {
  const b = normalizeWarBag(bag);
  return ['armory', 'safe', 'life'].map((pack) => arsenalItem(b[pack])?.name || b[pack]).join(' · ');
}
export const WARBAG_KEY = 'KR_WARBAG_V1';
export const QG_SETTINGS_KEY = 'KR_QG_SETTINGS_V1';
export const SPECIALIZATIONS = Object.freeze(['assalto', 'reconhecimento', 'suporte', 'precisao']);
export function applyGuild(account, name) {
  const guild = String(name ?? '').trim().slice(0, 40);
  if (!account || guild.length < 3) return account;
  return { ...account, guild };
}
export function leaveGuild(account) {
  if (!account) return account;
  return { ...account, guild: null };
}
export function chooseSpecialization(account, spec) {
  if (!account || !account.enlistedAt || !SPECIALIZATIONS.includes(spec)) return account;
  return { ...account, specialization: spec };
}
export function normalizeWarBag(raw) {
  const pick = (v, allowed) => (allowed.includes(v) ? v : allowed[0]);
  return {
    armory: pick(raw?.armory, ['pistola', 'rifle', 'escopeta']),
    safe: pick(raw?.safe, ['kit', 'bandagem', 'adrenalina']),
    life: pick(raw?.life, ['agua', 'racao', 'energetico']),
  };
}
export function bankStatusText(account) {
  return `Bankhaaos de ${account?.name || 'Zheers'}: conta local neste aparelho, fase gated — sem cobrança e sem promessa até compliance.`;
}

export const OATH_TEXT = [
  'Eu me alisto como Zheers da Guerra do Khaaos.',
  'Entro no ring por vontade própria, respeito o EP555 e aceito o Pulso como lei.',
  'Não recuo diante do Zu, não abandono meu esquadrão e não confundo sorte com honra.',
  'Se eu cair, que meu nome fique. Se eu voltar, que seja com honra.',
].join(' ');

export function validateRegistration({ name, email, password, consent }) {
  const errors = [];
  if (!String(name ?? '').trim() || String(name).trim().length < 2) errors.push('Informe seu nome de guerra (mínimo 2 letras).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) errors.push('Informe um e-mail válido.');
  if (String(password ?? '').length < 8) errors.push('A senha precisa de pelo menos 8 caracteres.');
  if (!consent) errors.push('Aceite os termos e a privacidade para continuar.');
  return errors;
}

export function validateLogin({ email, password }) {
  const errors = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) errors.push('Informe um e-mail válido.');
  if (!String(password ?? '')) errors.push('Informe sua senha.');
  return errors;
}

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hashPassword(password, saltHex, subtle = globalThis.crypto?.subtle) {
  if (!subtle) throw new Error('WebCrypto indisponível neste navegador.');
  const enc = new TextEncoder();
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const key = await subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

export function newSalt(random = globalThis.crypto) {
  const bytes = new Uint8Array(16);
  random.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

export function createAccountRecord({ name, email, salt, passwordHash, now = Date.now() }) {
  return {
    v: 1,
    name: String(name).trim(),
    email: String(email).trim().toLowerCase(),
    salt,
    passwordHash,
    rank: 'RECRUTA',
    xp: 0,
    guild: null,
    specialization: null,
    enlistedAt: null,
    createdAt: now,
  };
}

export function enlistAccount(account, now = Date.now()) {
  if (!account) return account;
  if (account.enlistedAt) return account;
  return { ...account, rank: 'ZHEERS', enlistedAt: now };
}

// Freeze sempre (Lucas, 2026-12-19): a abertura congela no neon em
// todo carregamento — sessão salva não pula o ritual de entrada. O
// freeze oferece "continuar como [nome]" ou trocar de conta.
export function nextStep(account, session) {
  void account; void session;
  return 'freeze';
}

// Marca de passagem é de uso único e curta: vale só para o retorno da
// troca de mundo disparada pelo QG (navegação imediata), nunca para um
// reload qualquer da página. Valor antigo em texto puro é descartado.
export const PLATFORM_PASSED_TTL_MS = 30000;
export function consumePassedMark(raw, scenario, now = Date.now()) {
  try {
    const mark = JSON.parse(raw || 'null');
    if (!mark || typeof mark !== 'object') return false;
    if (String(mark.world || '').toLowerCase() !== String(scenario || '').toLowerCase()) return false;
    return Number.isFinite(mark.at) && now - mark.at >= 0 && now - mark.at <= PLATFORM_PASSED_TTL_MS;
  } catch { return false; }
}

// Olho mostrar/ocultar (Lucas, 2026-12-22): nasce oculto, alterna
// type password/text e volta a ocultar ao trocar de tela/enviar.
export function setPasswordVisible(input, button, visible) {
  if (!input || !button) return;
  input.type = visible ? 'text' : 'password';
  button.setAttribute?.('aria-pressed', visible ? 'true' : 'false');
  button.setAttribute?.('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
  button.setAttribute?.('title', visible ? 'Ocultar senha' : 'Mostrar senha');
}
export function existingAccountText(account) {
  if (!account) return '';
  return `Conta neste aparelho: ${account.name} (${account.email}). Entre com ela ou apague/troque de conta com confirmação — cadastrar por cima não sobrescreve nada.`;
}

function readJson(storage, key) {
  try { return JSON.parse(storage.getItem(key) || 'null'); } catch { return null; }
}

export function bindPlatformEntry({ doc = document, storage = localStorage, sessionStorage: sessionStore = globalThis.sessionStorage, location = globalThis.location, setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout } = {}) {
  const root = doc.querySelector('#platformEntry');
  if (!root || root.dataset.bound) return null;
  root.dataset.bound = '1';
  const params = new URLSearchParams(location.search || '');
  if (params.get('platform') === 'off') { root.classList.add('hidden'); return null; }
  // Retorno imediato da troca de mundo pelo QG não cai no freeze de
  // novo — mas a marca é consumida aqui: reload depois disso mostra o
  // freeze sempre (Lucas, 2026-12-19).
  try {
    const raw = sessionStore?.getItem(PLATFORM_PASSED_KEY);
    if (raw) {
      sessionStore?.removeItem?.(PLATFORM_PASSED_KEY);
      if (consumePassedMark(raw, params.get('scenario'))) { root.classList.add('hidden'); return null; }
    }
  } catch { /* segue o fluxo */ }
  const beta = isBetaTest(params, sessionStore);
  if (beta) { try { sessionStore?.setItem('KR_BETA_TEST_V1', '1'); } catch { /* segue */ } }

  const $ = (sel) => root.querySelector(sel);
  // Mundo salvo no aparelho (ou ?scenario=) nasce selecionado no QG —
  // o <select> do HTML nasce em CIGKV e não pode apagar a escolha.
  if ($('#qgWorldSelect')) $('#qgWorldSelect').value = qgWorldFor(params, storage, '');
  const steps = [...root.querySelectorAll('[data-step]')];
  let account = readJson(storage, PLATFORM_ACCOUNT_KEY);
  let session = readJson(storage, PLATFORM_SESSION_KEY);
  let openingTimer = null;

  const show = (step) => {
    hideAllPasswords();
    resetDeleteArms();
    for (const el of steps) el.classList.toggle('hidden', el.dataset.step !== step);
    root.dataset.step = step;
    if (step === 'freeze') renderFreeze();
    if (step === 'qg') renderQg();
    if (step === 'register' || step === 'login') renderExistingAccount();
  };
  const status = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };

  // Olho nos três campos (cadastro, login e modal de inserção, que
  // mora fora do platformEntry — por isso a busca é no documento).
  const passwordToggles = [...(doc.querySelectorAll?.('[data-password-toggle]') || [])]
    .map((button) => ({ button, input: doc.querySelector(`#${button.dataset.passwordToggle}`) }))
    .filter(({ input }) => input);
  function hideAllPasswords() {
    for (const { button, input } of passwordToggles) setPasswordVisible(input, button, false);
  }
  for (const { button, input } of passwordToggles) {
    button.addEventListener('click', () => setPasswordVisible(input, button, input.type !== 'text'));
  }

  // Conta do aparelho visível + apagar/trocar com confirmação em dois
  // toques (fim do beco: antes apagar só existia dentro do QG).
  const deleteArms = new Map();
  function resetDeleteArms() {
    for (const [btn, label] of deleteArms) btn.textContent = label;
    deleteArms.clear();
  }
  function renderExistingAccount() {
    for (const prefix of ['register', 'login']) {
      const box = $(`#${prefix}Existing`);
      if (!box) continue;
      box.classList.toggle('hidden', !account);
      const text = $(`#${prefix}ExistingText`);
      if (text) text.textContent = existingAccountText(account);
    }
    if (account && $('#loginEmail') && !$('#loginEmail').value) $('#loginEmail').value = account.email;
  }
  function deleteAccountHere(statusSel) {
    storage.removeItem(PLATFORM_ACCOUNT_KEY);
    storage.removeItem(PLATFORM_SESSION_KEY);
    account = null; session = null;
    resetDeleteArms(); renderExistingAccount(); renderFreeze();
    status(statusSel, 'Conta apagada deste aparelho. Agora você pode cadastrar outra.');
  }
  function armOrDelete(btn, statusSel) {
    if (!account) return;
    if (!deleteArms.has(btn)) {
      deleteArms.set(btn, btn.textContent);
      btn.textContent = 'CONFIRMAR: APAGAR CONTA DESTE APARELHO';
      status(statusSel, `Apagar ${account.name} (${account.email}) deste aparelho apaga nome, XP e alistamento locais. Toque de novo para confirmar.`);
      return;
    }
    deleteAccountHere(statusSel);
  }
  $('#registerExistingLogin')?.addEventListener('click', () => show('login'));
  $('#registerExistingDelete')?.addEventListener('click', () => armOrDelete($('#registerExistingDelete'), '#registerStatus'));
  $('#loginExistingDelete')?.addEventListener('click', () => armOrDelete($('#loginExistingDelete'), '#loginStatus'));

  function renderQg() {
    if (!account) return;
    $('#qgAvatar').textContent = account.name.slice(0, 2).toUpperCase();
    $('#qgName').textContent = account.name;
    if ($('#qgMenuName')) $('#qgMenuName').textContent = account.name;
    $('#qgRank').textContent = account.enlistedAt ? 'ZHEERS · EP555' : 'RECRUTA · ALISTAMENTO PENDENTE';
    $('#qgXp').textContent = String(account.xp ?? 0);
    $('#qgGuild').textContent = account.guild || 'Sem Guilda';
    if ($('#qgHardSkill')) $('#qgHardSkill').textContent = account.specialization || '—';
    if ($('#qgAccountData')) $('#qgAccountData').textContent = `${account.name} · ${account.email} · ${account.enlistedAt ? 'Zheers alistado (EP555)' : 'Recruta, alistamento pendente'} · Accur/XP ${account.xp ?? 0}`;
    if ($('#qgRankText')) $('#qgRankText').textContent = `Accur/XP ${account.xp ?? 0} neste aparelho. Posição no Rank XP e ranking de guilda entram com o servidor — nenhum número é inventado aqui.`;
    const accur = Math.max(0, Math.min(1000, Number(account.xp) || 0));
    if ($('#qgAccurText')) $('#qgAccurText').textContent = `${accur} / 1000`;
    if ($('#qgAccurBar')?.style) $('#qgAccurBar').style.width = `${Math.max(2, accur / 10)}%`;
    if ($('#qgVlBar')?.style) $('#qgVlBar').style.width = '100%';
    if ($('#qgVdBar')?.style) $('#qgVdBar').style.width = '60%';
    if ($('#guildCurrent')) $('#guildCurrent').textContent = account.guild ? `Guilda atual: ${account.guild}` : 'Sem guilda neste aparelho.';
    if ($('#wariSpecCurrent')) $('#wariSpecCurrent').textContent = account.specialization ? `Hard Skill / Especialização Bélica: ${account.specialization}` : (account.enlistedAt ? 'Hard Skill / Especialização Bélica: escolha abaixo.' : 'Hard Skill / Especialização Bélica: conquistada após o alistamento EP555.');
    if ($('#bankStatus')) $('#bankStatus').textContent = bankStatusText(account);
    $('#qgEnlistBtn').classList.toggle('hidden', Boolean(account.enlistedAt));
    $('#qgIncursionBtn').classList.toggle('hidden', !account.enlistedAt);
    const world = qgWorldFor(params, storage, $('#qgWorldSelect')?.value);
    if ($('#qgWorldSelect')) { $('#qgWorldSelect').value = world; $('#qgWorldSelect').disabled = false; }
    status('#qgStatus', `Mundo da incursão: ${world}. CIGKV é o start oficial; nesta fase todos os mundos são experimentáveis pelo QG.`);
    $('#qgIncursionBtn').textContent = `ENTRAR EM PARTIDA — ${world.toUpperCase()}`;
  }

  function renderFreeze() {
    const hasSession = Boolean(account && session);
    const cont = $('#freezeContinue');
    if (cont) {
      cont.classList.toggle('hidden', !hasSession);
      if (hasSession) cont.textContent = `CONTINUAR COMO ${account.name.toUpperCase()}`;
    }
    $('#freezeCta')?.classList.toggle('hidden', hasSession);
    const loginBtn = $('#freezeLogin');
    if (loginBtn) loginBtn.textContent = hasSession ? 'TROCAR DE CONTA' : 'JÁ TENHO CONTA NESTE APARELHO';
  }

  const saveSession = () => storage.setItem(PLATFORM_SESSION_KEY, JSON.stringify({ email: account.email, at: Date.now() }));

  // 1) Abertura pulável (7 s) → congela sempre (freeze é o ritual).
  show('opening');
  const afterOpening = () => { clearTimeoutFn(openingTimer); show(nextStep(account, session)); };
  openingTimer = setTimeoutFn(afterOpening, OPENING_MS);
  $('#openingSkip').addEventListener('click', afterOpening);

  // 2) Congela neon → cadastro.
  $('#freezeCta').addEventListener('click', () => show('register'));
  $('#freezeContinue')?.addEventListener('click', () => { if (account && session) show('qg'); });
  $('#freezeLogin').addEventListener('click', () => {
    // Trocar de conta: encerra a sessão salva e pede login de novo.
    if (account && session) { storage.removeItem(PLATFORM_SESSION_KEY); session = null; }
    show('login');
  });

  // 3) Cadastro local-first.
  $('#registerForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAllPasswords();
    const input = {
      name: $('#regName').value, email: $('#regEmail').value,
      password: $('#regPassword').value, consent: $('#regConsent').checked,
    };
    const errors = validateRegistration(input);
    if (errors.length) { status('#registerStatus', errors[0]); return; }
    if (account) {
      // Nem outro e-mail nem o mesmo: cadastrar por cima NUNCA
      // sobrescreve nome/XP/alistamento em silêncio (2026-12-22).
      renderExistingAccount();
      status('#registerStatus', `A conta de ${account.name} (${account.email}) já existe neste aparelho. Entre com ela ou apague/troque de conta acima.`);
      return;
    }
    try {
      const salt = newSalt();
      const passwordHash = await hashPassword(input.password, salt);
      account = createAccountRecord({ ...input, salt, passwordHash });
      storage.setItem(PLATFORM_ACCOUNT_KEY, JSON.stringify(account));
      saveSession(); session = readJson(storage, PLATFORM_SESSION_KEY);
      status('#registerStatus', '');
      show('qg');
    } catch {
      status('#registerStatus', 'Não foi possível proteger sua senha neste navegador. Tente de novo.');
    }
  });
  $('#registerToLogin').addEventListener('click', () => show('login'));

  // Login local (mesma conta do aparelho).
  $('#loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAllPasswords();
    const input = { email: $('#loginEmail').value, password: $('#loginPassword').value };
    const errors = validateLogin(input);
    if (errors.length) { status('#loginStatus', errors[0]); return; }
    if (!account || account.email !== input.email.trim().toLowerCase()) {
      renderExistingAccount();
      status('#loginStatus', account
        ? `Conta não encontrada neste aparelho. A conta daqui é ${account.name} (${account.email}) — entre com ela ou apague/troque acima.`
        : 'Conta não encontrada neste aparelho. Faça seu cadastro.');
      return;
    }
    const hash = await hashPassword(input.password, account.salt).catch(() => '');
    if (hash !== account.passwordHash) { status('#loginStatus', 'Senha incorreta.'); return; }
    saveSession(); session = readJson(storage, PLATFORM_SESSION_KEY);
    show('qg');
  });
  $('#loginToRegister').addEventListener('click', () => show('register'));

  // 4) QG em camadas + sair/apagar (LGPD local).
  $('#qgLogoutBtn').addEventListener('click', () => {
    storage.removeItem(PLATFORM_SESSION_KEY); session = null; show('freeze');
  });
  $('#qgDeleteBtn').addEventListener('click', () => {
    const btn = $('#qgDeleteBtn');
    if (!deleteArms.has(btn)) { armOrDelete(btn, '#qgStatus'); return; }
    deleteAccountHere('#qgStatus');
    show('freeze');
  });
  $('#qgEnlistBtn').addEventListener('click', () => show('enlist'));

  // 5) Alistamento EP555 + juramento explícito.
  $('#oathText').textContent = OATH_TEXT;
  $('#enlistConfirm').addEventListener('click', () => {
    if (!$('#oathConsent').checked) { status('#enlistStatus', 'Leia e confirme o juramento para se alistar.'); return; }
    account = enlistAccount(account);
    storage.setItem(PLATFORM_ACCOUNT_KEY, JSON.stringify(account));
    show('qg');
  });
  $('#enlistBack').addEventListener('click', () => show('qg'));

  // 6) Menu do QG-War'I oficial (Lucas, 2026-12-23): cada item abre seu
  // painel real; o Arsenal do War'I é a tela principal (voltar = arsenal).
  // Nenhum botão morto, nenhum painel genérico.
  const panels = [...root.querySelectorAll('[data-qg-panel]')];
  const openPanel = (name) => {
    const target = name || 'wari';
    for (const el of panels) el.classList.toggle('hidden', el.dataset.qgPanel !== target);
    for (const card of root.querySelectorAll('[data-qg-card]')) {
      card.classList?.toggle?.('active', card.dataset.qgCard === target);
    }
    status('#qgStatus', '');
  };
  for (const card of root.querySelectorAll('[data-qg-card]')) {
    card.addEventListener('click', () => openPanel(card.dataset.qgCard));
  }
  for (const btn of root.querySelectorAll('[data-qg-back]')) {
    btn.addEventListener('click', () => openPanel(null));
  }
  for (const btn of root.querySelectorAll('[data-qg-world]')) {
    btn.addEventListener('click', () => {
      const world = normalizeQgWorld(btn.dataset.qgWorld);
      if ($('#qgWorldSelect')) $('#qgWorldSelect').value = world;
      try { storage.setItem(QG_WORLD_KEY, world); } catch { /* segue */ }
      renderQg();
      status('#qgStatus', `Mundo da incursão: ${world}.`);
    });
  }
  // Arsenal do War'I → PackBack Tática: grade de itens com detalhe;
  // tocar num item mostra a descrição, enviar grava o slot do pack.
  let packback = normalizeWarBag(readJson(storage, WARBAG_KEY));
  let selectedItemId = packback.armory;
  const renderPackback = () => {
    if ($('#warbagArmory')) $('#warbagArmory').value = packback.armory;
    if ($('#warbagSafe')) $('#warbagSafe').value = packback.safe;
    if ($('#warbagLife')) $('#warbagLife').value = packback.life;
    if ($('#packbackSummary')) $('#packbackSummary').textContent = `PackBack Tática: ${packbackSummary(packback)}`;
  };
  const renderArsenal = () => {
    const grid = $('#wariGrid');
    if (!grid || !doc.createElement) return;
    grid.textContent = '';
    const cells = [
      ...WARI_ARSENAL.map((item) => ({ ...item, locked: false })),
      ...WARI_LOCKED_SLOTS.map((item) => ({ ...item, pack: null, icon: '🔒', locked: true })),
    ];
    for (const item of cells) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'qg-arsenal-cell'
        + (item.locked ? ' locked' : '')
        + (item.id === selectedItemId ? ' selected' : '')
        + (!item.locked && packback[item.pack] === item.id ? ' in-pack' : '');
      btn.dataset.itemId = item.id;
      btn.setAttribute?.('role', 'option');
      btn.setAttribute?.('aria-selected', item.id === selectedItemId ? 'true' : 'false');
      btn.textContent = `${item.icon} ${item.name}`;
      btn.addEventListener('click', () => { selectedItemId = item.id; renderArsenal(); });
      grid.appendChild?.(btn);
    }
    const item = arsenalItem(selectedItemId);
    if (item) {
      if ($('#wariItemName')) $('#wariItemName').textContent = item.name;
      if ($('#wariItemType')) $('#wariItemType').textContent = item.type || 'TYPE: Slot do Arsenal';
      if ($('#wariItemDesc')) $('#wariItemDesc').textContent = item.desc;
      const send = $('#wariToPackBtn');
      if (send) {
        send.disabled = !item.pack;
        send.textContent = item.pack
          ? (packback[item.pack] === item.id ? 'JÁ ESTÁ NA PACKBACK TÁTICA' : 'ENVIAR PARA A PACKBACK TÁTICA')
          : 'SLOT AINDA VAZIO — PILHAGEM / FORJA';
      }
    }
    renderPackback();
  };
  $('#wariToPackBtn')?.addEventListener('click', () => {
    const item = arsenalItem(selectedItemId);
    if (!item?.pack) { status('#wariStatus', 'Este slot do Arsenal ainda está vazio: pilhagem e Forja abastecem depois.'); return; }
    packback = packbackWithItem(packback, selectedItemId);
    storage.setItem(WARBAG_KEY, JSON.stringify(packback));
    renderArsenal();
    status('#wariStatus', `${item.name} na PackBack Tática. PackBack: ${packbackSummary(packback)}.`);
  });
  renderArsenal();
  const saveAccount = () => storage.setItem(PLATFORM_ACCOUNT_KEY, JSON.stringify(account));
  $('#guildJoinBtn')?.addEventListener('click', () => {
    const before = account?.guild;
    account = applyGuild(account, $('#guildName')?.value);
    if (account?.guild && account.guild !== before) { saveAccount(); renderQg(); status('#guildStatus', `Você entrou/criou a guilda ${account.guild} neste aparelho.`); }
    else status('#guildStatus', 'Informe um nome de guilda com pelo menos 3 letras.');
  });
  $('#guildLeaveBtn')?.addEventListener('click', () => {
    account = leaveGuild(account); saveAccount(); renderQg();
    status('#guildStatus', 'Você saiu da guilda neste aparelho.');
  });
  $('#warbagSaveBtn')?.addEventListener('click', () => {
    packback = normalizeWarBag({ armory: $('#warbagArmory')?.value, safe: $('#warbagSafe')?.value, life: $('#warbagLife')?.value });
    storage.setItem(WARBAG_KEY, JSON.stringify(packback));
    renderArsenal();
    status('#warbagStatus', `PackBack Tática pronta para o ring: ${packbackSummary(packback)}.`);
  });
  $('#wariSpecBtn')?.addEventListener('click', () => {
    const before = account?.specialization;
    account = chooseSpecialization(account, $('#wariSpec')?.value);
    if (account?.specialization && account.specialization !== before) { saveAccount(); renderQg(); status('#wariStatus', `Especialização escolhida: ${account.specialization}.`); }
    else status('#wariStatus', account?.enlistedAt ? 'Escolha uma especialização válida.' : 'Especialização é conquistada após o alistamento EP555.');
  });
  const savedSettings = readJson(storage, QG_SETTINGS_KEY) || {};
  if ($('#configAudio')) $('#configAudio').checked = savedSettings.audio !== false;
  if ($('#configQuality')) $('#configQuality').value = savedSettings.quality || 'low';
  $('#configSaveBtn')?.addEventListener('click', () => {
    const settings = { audio: Boolean($('#configAudio')?.checked), quality: $('#configQuality')?.value || 'low' };
    storage.setItem(QG_SETTINGS_KEY, JSON.stringify(settings));
    status('#configStatus', `Configurações salvas neste aparelho: áudio ${settings.audio ? 'ligado' : 'desligado'}, qualidade ${settings.quality}.`);
  });
  $('#qgWorldSelect')?.addEventListener('change', () => {
    try { storage.setItem(QG_WORLD_KEY, normalizeQgWorld($('#qgWorldSelect')?.value)); } catch { /* segue */ }
    renderQg();
  });

  // 7) Ponte à partida no mundo escolhido: revela o modal de inserção
  // já vivo do boot; trocar de mundo recarrega com o cenário certo e a
  // marca de passagem impede o QG de prender o jogador no retorno.
  $('#qgIncursionBtn').addEventListener('click', () => {
    const world = qgWorldFor(params, storage, $('#qgWorldSelect')?.value);
    try { storage.setItem(QG_WORLD_KEY, world); } catch { /* segue */ }
    try { sessionStore?.setItem(PLATFORM_PASSED_KEY, JSON.stringify({ world, at: Date.now() })); } catch { /* sem marca, segue */ }
    const scenario = params.get('scenario');
    if (!scenario || scenario.toLowerCase() !== world.toLowerCase()) {
      const url = new URL(location.href);
      url.searchParams.set('scenario', world);
      location.assign(url);
      return;
    }
    root.classList.add('hidden');
    doc.querySelector('#zuModal')?.classList.remove('hidden');
  });

  return { show, getAccount: () => account };
}
