// Khaaos Run — cadastro, QG e Alistamento EP555 (Lucas, 2026-12-19).
//
// Fluxo canônico (Docs/Diretrizes_Cadastro_Acesso_Plataforma.md):
// abertura pulável → congela neon → cadastro → QG em camadas →
// Alistamento EP555 + juramento → ponte ao CIGKV. Sem entrada live
// action nesta execução (decisão de Lucas, 2026-12-19): a abertura é
// pôster KR + neon, leve no G100, sem som automático.
//
// Conta local-first com sincronização real (Lucas, 2026-12-24):
// cadastro/login também criam/entram na conta do servidor e o token
// sincroniza Guildas (membros, hierarquia, ranking, chat, mural).
// Servidor fora do ar = tela diz isso, nunca finge sincronização.
// A senha local nunca é gravada em texto puro: sal + PBKDF2-SHA256.
// Bankhaaos/KRC (Lucas, 2026-12-23): o card do QG abre o cofre real
// aqui dentro — saldos e extrato vêm do ledger do servidor
// (/api/bank), nunca de valor inventado no aparelho. Sem sessão do
// servidor, o cofre diz isso ao jogador e não mostra número algum.
//
// Sem imports: mora no chunk leve game-bootstrap e é ligado pelo
// bootstrap.js ANTES de baixar o runtime pesado (régua do boot vivo).

export const PLATFORM_ACCOUNT_KEY = 'KR_PLATFORM_ACCOUNT_V1';
export const PLATFORM_SESSION_KEY = 'KR_PLATFORM_SESSION_V1';
export const OPENING_MS = 7000;
export const PLATFORM_PASSED_KEY = 'KR_PLATFORM_PASSED_V1';
export const SERVER_SESSION_KEY = 'KR_SERVER_SESSION_V1';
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
// que abastece a PackBack Tática) + BanKhaaos (cofre KRC real). A Especialização
// Bélica (Hard Skill) mora no War'I, sem botão exclusivo. Tudo
// local-first neste aparelho, honesto: sem fingir servidor, guilda
// online ou valor financeiro que não existe.
export const QG_PANELS = Object.freeze(['dados', 'calendario', 'mapa', 'wari', 'warbag', 'rank', 'bank', 'guild', 'config', 'forja']);
// Música dos painéis (Lucas, 2026-12-25, singles aprovados do pacote #526):
// QG geral = Voices Through Stone (Single 9); Bankhaaos e Guildas = Ledger
// of Fire (Single 2). Precedência: painel específico > QG geral. Este módulo
// mora no chunk leve sem imports — só anuncia a troca; quem toca é o
// MusicEngine no main3d (evento + slot pendente p/ quando ele carregar).
export const QG_PANEL_MUSIC_EVENT = 'kr:qg-panel-music';
export function musicSlotForQgPanel(panel) {
  if (panel === 'bank') return 'bankhaaos';
  if (panel === 'guild') return 'guildas';
  return 'qg';
}
// Mapa dos Mundos ilustrado (Lucas, 2026-12-24 19:56 -03): o painel
// era só lista de texto e tocar num mundo não mostrava mapa algum.
// Cada mundo ganha carta ilustrada própria (SVG procedural, identidade
// KR, sem copiar arte de terceiros e sem baixar asset: leve no G100),
// com terreno, água, caminhos, vegetação/estruturas e pontos de
// interesse demarcados e numerados. Referência é bússola, não molde.
export const WORLD_MAPS = Object.freeze({
  CIGKV: {
    title: 'CIGKV — Campo de Instrução', seed: 1101,
    desc: 'Start oficial da Guerra: trem do Zu, trincheiras de instrução e o pátio de extração marcado no mapa.',
    water: ['#7fb6c9', '#3d7ea6'], land: ['#b7c48a', '#7d9a5c'], sand: '#e6d7a8', accent: '#c2410c',
    landPath: 'M120 150 C210 70 380 55 520 90 C660 125 720 220 690 340 C660 460 540 520 400 505 C260 490 130 450 95 345 C70 265 80 205 120 150 Z',
    river: 'M95 345 C220 320 300 380 420 350 C540 320 620 360 690 340',
    roads: ['M150 430 C300 360 430 300 610 180', 'M250 120 C330 230 430 330 560 440'],
    zones: [
      { type: 'pine', n: 34, x: 250, y: 170, rx: 130, ry: 60 },
      { type: 'tree', n: 26, x: 560, y: 400, rx: 110, ry: 55 },
      { type: 'building', n: 12, x: 430, y: 270, rx: 120, ry: 60 },
      { type: 'mountain', n: 7, x: 620, y: 150, rx: 70, ry: 40 },
    ],
    pois: [
      { x: 180, y: 420, label: 'Trincheira Sul' }, { x: 400, y: 285, label: 'Campo de Instrução' },
      { x: 610, y: 180, label: 'Estação do Zu' }, { x: 520, y: 430, label: 'Pátio de Extração' },
      { x: 270, y: 150, label: 'Bosque de Treino' }, { x: 640, y: 320, label: 'Torre de Vigia' },
    ],
  },
  Barburhen: {
    title: 'Barburhen — O Mundo da Destruição', seed: 2202,
    desc: 'Cidade fantasma sob chuva: estação, pátio de contêineres, fábrica e ruas tomadas pela fauna faminta.',
    water: ['#5b7d8c', '#2e4a5a'], land: ['#9aa08b', '#5f6a58'], sand: '#b8b09a', accent: '#b91c1c',
    landPath: 'M90 210 C140 100 320 60 480 85 C640 110 725 200 700 330 C675 455 545 515 390 500 C235 485 105 430 80 330 C68 280 72 250 90 210 Z',
    river: 'M80 330 C230 300 360 360 520 330 C610 315 660 325 700 330',
    roads: ['M120 440 C280 350 470 260 660 150', 'M200 130 C300 250 430 360 600 450', 'M120 260 C320 240 520 250 690 240'],
    zones: [
      { type: 'ruin', n: 30, x: 400, y: 250, rx: 210, ry: 110 },
      { type: 'building', n: 16, x: 300, y: 380, rx: 130, ry: 55 },
      { type: 'tree', n: 18, x: 600, y: 420, rx: 90, ry: 45 },
      { type: 'rock', n: 12, x: 180, y: 150, rx: 90, ry: 45 },
    ],
    pois: [
      { x: 170, y: 430, label: 'Estação do Trem' }, { x: 400, y: 240, label: 'Cidade Fantasma' },
      { x: 600, y: 160, label: 'Pátio de Contêineres' }, { x: 540, y: 420, label: 'Fábrica Morta' },
      { x: 250, y: 140, label: 'Cemitério de Carros' }, { x: 660, y: 320, label: 'Ponte Quebrada' },
    ],
  },
  Priadus: {
    title: 'Priadus — A Floresta da Escuridão', seed: 3303,
    desc: 'Selva fechada e templo-pirâmide de pedra: rio escuro, aldeia ribeirinha e trilhas que somem na mata.',
    water: ['#4f8f7b', '#1f5c4d'], land: ['#6fae5e', '#2f6b3a'], sand: '#d9c98f', accent: '#7c2d12',
    landPath: 'M150 120 C260 55 470 60 590 120 C700 175 730 300 660 410 C590 510 430 530 300 490 C175 452 85 380 95 265 C102 195 112 152 150 120 Z',
    river: 'M95 300 C240 260 330 340 470 300 C580 270 640 320 700 300',
    roads: ['M180 450 C300 360 420 280 580 170', 'M260 130 C340 240 450 350 590 440'],
    zones: [
      { type: 'tree', n: 54, x: 400, y: 270, rx: 240, ry: 150 },
      { type: 'pine', n: 30, x: 220, y: 180, rx: 110, ry: 70 },
      { type: 'rock', n: 10, x: 620, y: 420, rx: 70, ry: 40 },
    ],
    pois: [
      { x: 420, y: 230, label: 'Templo-Pirâmide' }, { x: 200, y: 430, label: 'Aldeia Ribeirinha' },
      { x: 600, y: 170, label: 'Estação do Zu' }, { x: 300, y: 360, label: 'Rio Escuro' },
      { x: 560, y: 430, label: 'Clareira dos Ossos' }, { x: 190, y: 170, label: 'Mata Fechada' },
    ],
  },
  Ckesalth: {
    title: 'Ckesalth — O Deserto das Almas Esquecidas', seed: 4404,
    desc: 'Deserto de mesas e resort abandonado: comboio de guerra, dunas e o oásis que não salva ninguém.',
    water: ['#8ec9d8', '#4a90a4'], land: ['#ecd29a', '#d9a45b'], sand: '#f4e3b2', accent: '#9a3412',
    landPath: 'M110 180 C190 85 400 60 545 100 C675 136 725 240 685 365 C645 475 500 520 365 500 C230 480 110 425 88 320 C76 262 82 222 110 180 Z',
    river: '',
    roads: ['M110 450 C300 380 480 300 670 190', 'M240 120 C330 240 450 360 600 450'],
    zones: [
      { type: 'dune', n: 36, x: 400, y: 300, rx: 240, ry: 140 },
      { type: 'cactus', n: 22, x: 250, y: 400, rx: 130, ry: 60 },
      { type: 'mountain', n: 9, x: 600, y: 160, rx: 90, ry: 50 },
      { type: 'building', n: 10, x: 430, y: 250, rx: 100, ry: 50 },
    ],
    pois: [
      { x: 430, y: 240, label: 'Resort Abandonado' }, { x: 620, y: 170, label: 'Mesas de Pedra' },
      { x: 180, y: 430, label: 'Rota do Comboio' }, { x: 560, y: 420, label: 'Oásis Seco' },
      { x: 260, y: 160, label: 'Cemitério de Dunas' }, { x: 650, y: 330, label: 'Posto de Vigia' },
    ],
  },
  Arukheea: {
    title: 'Arukheea — A Ilha dos Gritos Calados', seed: 5505,
    desc: 'Praia de céu azul e areia clara cercada pelo tsunami: prisão, marina, farol e o cemitério de baleias.',
    water: ['#57b6d9', '#1d6f9f'], land: ['#a8d08a', '#5e9a52'], sand: '#f2e2ac', accent: '#0e7490',
    landPath: 'M170 130 C290 65 500 70 610 140 C705 200 720 320 640 425 C560 520 390 535 275 485 C165 437 90 360 105 255 C115 195 132 158 170 130 Z',
    river: 'M105 320 C250 290 360 350 510 315 C590 297 650 315 705 300',
    roads: ['M190 450 C320 370 460 290 610 190', 'M300 130 C370 240 470 350 590 440'],
    zones: [
      { type: 'palm', n: 28, x: 400, y: 380, rx: 220, ry: 85 },
      { type: 'tree', n: 26, x: 330, y: 190, rx: 150, ry: 70 },
      { type: 'building', n: 12, x: 520, y: 250, rx: 110, ry: 60 },
      { type: 'rock', n: 10, x: 180, y: 300, rx: 70, ry: 60 },
    ],
    pois: [
      { x: 520, y: 230, label: 'Prisão da Ilha' }, { x: 640, y: 360, label: 'Marina e Farol' },
      { x: 210, y: 430, label: 'Cemitério de Baleias' }, { x: 400, y: 440, label: 'Praia das Palmeiras' },
      { x: 300, y: 170, label: 'Fábrica do Porto' }, { x: 610, y: 160, label: 'Pátio de Extração' },
    ],
  },
});
function mapRng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function mapGlyph(type, x, y, s, rnd) {
  const f = (n) => n.toFixed(1);
  if (type === 'pine') return `<path d="M${f(x)} ${f(y - 16 * s)} L${f(x + 8 * s)} ${f(y)} L${f(x + 3 * s)} ${f(y)} L${f(x + 3 * s)} ${f(y + 6 * s)} L${f(x - 3 * s)} ${f(y + 6 * s)} L${f(x - 3 * s)} ${f(y)} L${f(x - 8 * s)} ${f(y)} Z" fill="#2e5d33" stroke="#1d3d22" stroke-width="1"/>`;
  if (type === 'palm') {
    let fronds = '';
    for (let i = 0; i < 5; i += 1) { const a = (Math.PI * i) / 2.5 + rnd() * 0.4; fronds += `<path d="M${f(x + 4 * s)} ${f(y - 18 * s)} Q${f(x + 4 * s + Math.cos(a) * 15 * s)} ${f(y - 18 * s + Math.sin(a) * 7 * s - 6 * s)} ${f(x + 4 * s + Math.cos(a) * 20 * s)} ${f(y - 18 * s + Math.sin(a) * 10 * s + 4 * s)}" fill="none" stroke="#2f7d3a" stroke-width="${f(2.4 * s)}" stroke-linecap="round"/>`; }
    return `<path d="M${f(x)} ${f(y + 8 * s)} Q${f(x + 2 * s)} ${f(y - 6 * s)} ${f(x + 4 * s)} ${f(y - 18 * s)}" fill="none" stroke="#8a6238" stroke-width="${f(3 * s)}" stroke-linecap="round"/>${fronds}<circle cx="${f(x + 2 * s)}" cy="${f(y - 16 * s)}" r="${f(2.4 * s)}" fill="#6b4a2f"/>`;
  }
  if (type === 'mountain') return `<path d="M${f(x - 20 * s)} ${f(y + 10 * s)} L${f(x)} ${f(y - 20 * s)} L${f(x + 20 * s)} ${f(y + 10 * s)} Z" fill="#8d8578" stroke="#5f594e" stroke-width="1.2"/><path d="M${f(x - 7 * s)} ${f(y - 9 * s)} L${f(x)} ${f(y - 20 * s)} L${f(x + 7 * s)} ${f(y - 9 * s)} L${f(x + 2 * s)} ${f(y - 6 * s)} L${f(x - 2 * s)} ${f(y - 10 * s)} Z" fill="#f4f1e8"/>`;
  if (type === 'building') return `<rect x="${f(x - 9 * s)}" y="${f(y - 6 * s)}" width="${f(18 * s)}" height="${f(13 * s)}" fill="#cbb59a" stroke="#7a5636"/><path d="M${f(x - 11 * s)} ${f(y - 6 * s)} L${f(x)} ${f(y - 15 * s)} L${f(x + 11 * s)} ${f(y - 6 * s)} Z" fill="#9a4a2f" stroke="#6e3320"/>`;
  if (type === 'ruin') return `<path d="M${f(x - 10 * s)} ${f(y + 8 * s)} L${f(x - 10 * s)} ${f(y - 12 * s)} L${f(x - 2 * s)} ${f(y - 7 * s)} L${f(x + 3 * s)} ${f(y - 14 * s)} L${f(x + 10 * s)} ${f(y - 4 * s)} L${f(x + 10 * s)} ${f(y + 8 * s)} Z" fill="#7d7a72" stroke="#4c4a44"/><rect x="${f(x - 3 * s)}" y="${f(y - 2 * s)}" width="${f(6 * s)}" height="${f(8 * s)}" fill="#33312c"/>`;
  if (type === 'dune') return `<path d="M${f(x - 22 * s)} ${f(y + 6 * s)} Q${f(x)} ${f(y - 14 * s)} ${f(x + 22 * s)} ${f(y + 6 * s)}" fill="none" stroke="#c98f3d" stroke-width="${f(2.6 * s)}" stroke-linecap="round"/><path d="M${f(x - 14 * s)} ${f(y + 2 * s)} Q${f(x + 2 * s)} ${f(y - 8 * s)} ${f(x + 16 * s)} ${f(y + 3 * s)}" fill="none" stroke="#e0aa54" stroke-width="${f(1.8 * s)}" stroke-linecap="round"/>`;
  if (type === 'cactus') return `<path d="M${f(x)} ${f(y + 10 * s)} L${f(x)} ${f(y - 14 * s)} M${f(x)} ${f(y - 4 * s)} L${f(x - 8 * s)} ${f(y - 4 * s)} L${f(x - 8 * s)} ${f(y - 10 * s)} M${f(x)} ${f(y)} L${f(x + 8 * s)} ${f(y)} L${f(x + 8 * s)} ${f(y - 7 * s)}" fill="none" stroke="#3e7d44" stroke-width="${f(4 * s)}" stroke-linecap="round"/>`;
  if (type === 'rock') return `<path d="M${f(x - 12 * s)} ${f(y + 7 * s)} L${f(x - 6 * s)} ${f(y - 6 * s)} L${f(x + 4 * s)} ${f(y - 10 * s)} L${f(x + 12 * s)} ${f(y + 2 * s)} L${f(x + 8 * s)} ${f(y + 7 * s)} Z" fill="#96907f" stroke="#655f52"/>`;
  return `<circle cx="${f(x)}" cy="${f(y - 8 * s)}" r="${f(11 * s)}" fill="#3f7d3a" stroke="#28512a"/><circle cx="${f(x - 8 * s)}" cy="${f(y - 2 * s)}" r="${f(8 * s)}" fill="#4c8a42"/><circle cx="${f(x + 8 * s)}" cy="${f(y - 2 * s)}" r="${f(8 * s)}" fill="#35703a"/><rect x="${f(x - 2 * s)}" y="${f(y)}" width="${f(4 * s)}" height="${f(9 * s)}" fill="#6b4a2f"/>`;
}
export function worldMapSvg(world) {
  const map = WORLD_MAPS[normalizeQgWorld(world)];
  const id = normalizeQgWorld(world).toLowerCase();
  const rnd = mapRng(map.seed);
  let waves = '';
  for (let i = 0; i < 46; i += 1) {
    const x = 24 + rnd() * 752; const y = 24 + rnd() * 512; const w = 16 + rnd() * 26;
    waves += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(w / 4).toFixed(0)} -6 ${(w / 2).toFixed(0)} 0 q${(w / 4).toFixed(0)} 6 ${(w / 2).toFixed(0)} 0" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2" stroke-linecap="round"/>`;
  }
  let features = '';
  for (const zone of map.zones) {
    for (let i = 0; i < zone.n; i += 1) {
      const a = rnd() * Math.PI * 2; const r = Math.sqrt(rnd());
      const x = zone.x + Math.cos(a) * zone.rx * r; const y = zone.y + Math.sin(a) * zone.ry * r;
      features += mapGlyph(zone.type, x, y, 0.75 + rnd() * 0.7, rnd);
    }
  }
  const roads = map.roads.map((d) => `<path d="${d}" fill="none" stroke="rgba(90,64,36,.55)" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f3e2c7" stroke-width="4.5" stroke-dasharray="12 8" stroke-linecap="round"/>`).join('');
  const river = map.river ? `<path d="${map.river}" fill="none" stroke="#2e7ea6" stroke-width="13" stroke-linecap="round" opacity=".75"/><path d="${map.river}" fill="none" stroke="#9fd4e8" stroke-width="5" stroke-linecap="round" opacity=".8"/>` : '';
  const pois = map.pois.map((poi, i) => {
    const anchor = poi.x > 620 ? 'end' : 'start'; const lx = poi.x > 620 ? poi.x - 20 : poi.x + 20;
    return `<g class="qg-map-poi"><circle cx="${poi.x}" cy="${poi.y}" r="15" fill="${map.accent}" stroke="#fff7e6" stroke-width="3"/><text x="${poi.x}" y="${poi.y + 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff7e6">${i + 1}</text><text x="${lx}" y="${poi.y + 5}" text-anchor="${anchor}" font-size="19" font-weight="800" fill="#2c1d12" stroke="rgba(255,247,230,.9)" stroke-width="4" paint-order="stroke">${poi.label}</text></g>`;
  }).join('');
  return `<svg class="qg-world-map-svg" viewBox="0 0 800 560" role="img" aria-label="Mapa ilustrado de ${map.title}" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="wm-water-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.water[0]}"/><stop offset="1" stop-color="${map.water[1]}"/></linearGradient><linearGradient id="wm-land-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.land[0]}"/><stop offset="1" stop-color="${map.land[1]}"/></linearGradient><clipPath id="wm-emblem-${id}"><circle cx="742" cy="500" r="34"/></clipPath></defs>`
    + `<rect width="800" height="560" fill="url(#wm-water-${id})"/>${waves}`
    + `<path d="${map.landPath}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="26"/>`
    + `<path d="${map.landPath}" fill="${map.sand}" stroke="#a98a52" stroke-width="3"/>`
    + `<path d="${map.landPath}" transform="translate(400 280) scale(.93) translate(-400 -280)" fill="url(#wm-land-${id})" stroke="rgba(70,90,50,.45)" stroke-width="2"/>`
    + `<path d="${map.landPath}" transform="translate(400 280) scale(.8) translate(-400 -280)" fill="none" stroke="rgba(255,247,230,.35)" stroke-width="2" stroke-dasharray="4 7"/>`
    + `${river}${roads}${features}${pois}`
    + `<g><rect x="22" y="20" rx="10" width="${Math.min(470, 26 + map.title.length * 13)}" height="52" fill="rgba(28,17,8,.88)" stroke="#d9a45b" stroke-width="2"/><text x="40" y="54" font-size="25" font-weight="900" fill="#ffd28a">${map.title}</text></g>`
    + `<g transform="translate(736 66)"><circle r="34" fill="rgba(28,17,8,.85)" stroke="#d9a45b" stroke-width="2"/><path d="M0 -27 L8 6 L0 0 L-8 6 Z" fill="#ffd28a"/><path d="M0 27 L8 -6 L0 0 L-8 -6 Z" fill="#8a6238"/><text y="-40" text-anchor="middle" font-size="17" font-weight="900" fill="#fff7e6">N</text></g>`
    + `<image href="assets/brand/kr-emblem-official.jpg" x="708" y="466" width="68" height="68" clip-path="url(#wm-emblem-${id})"/><circle cx="742" cy="500" r="34" fill="none" stroke="#d9a45b" stroke-width="3"/>`
    + `<g font-size="14" font-weight="800" fill="#fff7e6"><rect x="26" y="516" width="70" height="8" fill="#fff7e6"/><rect x="96" y="516" width="70" height="8" fill="#2c1d12"/><text x="26" y="508">0</text><text x="150" y="508">500 m</text></g></svg>`;
}
export function worldMapPois(world) { return WORLD_MAPS[normalizeQgWorld(world)].pois; }
// Arsenal do War'I: itens que abastecem a PackBack Tática, por pack.
// Origem oficial: Pilhagem / Forja do Armeiro / Tomadas — nesta fase o
// arsenal local é o kit de instrução; slots de pilhagem/forja nascem
// vazios e honestos, sem item inventado como conquistado.
export const WARI_ARSENAL = Object.freeze([
  { id: 'pistola', pack: 'armory', name: 'Pistola 9MM', type: 'TYPE: Sidearm · Armorypack', desc: 'Arma de instrução do Zheers. Vai para a PackBack pelo Armorypack.', icon: '⌖', img: 'assets/qg-wari/item-pistola.webp', attrs: [['DANO','Médio'],['ALCANCE','Curto'],['CADÊNCIA','Rápida'],['PACK','Armorypack']] },
  { id: 'rifle', pack: 'armory', name: 'Rifle de Assalto', type: 'TYPE: Rifle · Armorypack', desc: 'Fuzil de incursão do Arsenal. Dano e alcance de ring, sem promessa de loja.', icon: '➶', img: 'assets/qg-wari/item-rifle.webp', attrs: [['DANO','Alto'],['ALCANCE','Longo'],['CADÊNCIA','Automática'],['PACK','Armorypack']] },
  { id: 'escopeta', pack: 'armory', name: 'Escopeta de Trincheira', type: 'TYPE: Shotgun · Armorypack', desc: 'Curta distância, impacto de trincheira. Armorypack da PackBack.', icon: '✦', img: 'assets/qg-wari/item-escopeta.webp', attrs: [['DANO','Devastador'],['ALCANCE','Muito curto'],['CADÊNCIA','Lenta'],['PACK','Armorypack']] },
  { id: 'kit', pack: 'safe', name: 'Kit Médico', type: 'TYPE: Cura · Safepack', desc: 'Restaura a Vitallity (VL) entre investidas — ela não renova sozinha.', icon: '✚', img: 'assets/qg-wari/item-kit.webp', attrs: [['EFEITO','Restaura VL'],['USO','Entre investidas'],['PACK','Safepack']] },
  { id: 'bandagem', pack: 'safe', name: 'Bandagem de Campo', type: 'TYPE: Cura · Safepack', desc: 'Estanca e devolve fôlego no ring. Safepack da PackBack.', icon: '✚', img: 'assets/qg-wari/item-bandagem.webp', attrs: [['EFEITO','Estanca e recupera'],['USO','Rápido no ring'],['PACK','Safepack']] },
  { id: 'adrenalina', pack: 'safe', name: 'Adrenalina', type: 'TYPE: Estímulo · Safepack', desc: 'Pulso acelerado para sair do cerco. Safepack da PackBack.', icon: '⚡', img: 'assets/qg-wari/item-adrenalina.webp', attrs: [['EFEITO','Pulso e fôlego'],['USO','Saída do cerco'],['PACK','Safepack']] },
  { id: 'agua', pack: 'life', name: 'Água', type: 'TYPE: Mantimento · Lifepack', desc: 'Sobrevivência básica do Zheers. Lifepack da PackBack.', icon: '◍', img: 'assets/qg-wari/item-agua.webp', attrs: [['EFEITO','Sobrevivência'],['USO','Marcha longa'],['PACK','Lifepack']] },
  { id: 'racao', pack: 'life', name: 'Ração de Campanha', type: 'TYPE: Mantimento · Lifepack', desc: 'Energia de marcha longa. Lifepack da PackBack.', icon: '▣', img: 'assets/qg-wari/item-racao.webp', attrs: [['EFEITO','Energia de campanha'],['USO','Marcha longa'],['PACK','Lifepack']] },
  { id: 'energetico', pack: 'life', name: 'Energético', type: 'TYPE: Mantimento · Lifepack', desc: 'Fôlego extra para o Pulso final. Lifepack da PackBack.', icon: '⚡', img: 'assets/qg-wari/item-energetico.webp', attrs: [['EFEITO','Fôlego extra'],['USO','Pulso final'],['PACK','Lifepack']] },
]);
export const WARI_LOCKED_SLOTS = Object.freeze([
  { id: 'pilhagem', name: 'Pilhagem de Batalha', desc: 'Slot do Arsenal abastecido por pilhagens no ring. Vazio nesta fase — nada aqui finge conquista.' },
  { id: 'forja', name: 'Forja do Armeiro', desc: 'Slot do Arsenal abastecido pela Forja (loja oficial), em construção. Sem cobrança, sem promessa.' },
]);
export function arsenalItem(id) {
  return WARI_ARSENAL.find((i) => i.id === id) || WARI_LOCKED_SLOTS.find((i) => i.id === id) || null;
}
// PackBack/Warbag (Lucas, 2026-12-24 12:50 -03): não é uma seleção por
// segmento. É uma grade de espaços — o jogador leva quantas armas,
// acessórios e itens quiser até encher os espaços, e cada item distinto
// ocupa UM espaço independente da quantidade (20 bandagens = 1 espaço;
// escopeta + fuzil + pistola = 3 espaços). Regramento dos espaços
// (Lucas, 2026-12-24 12:51 -03: rever a regra, Packbag é item inicial
// do jogador): a PackBack inicial tem 5 espaços — "mochila leve
// PackBack de 5 slots" (shared/character-studio.ts), regra citada em
// docs/AUDITORIA_WARI como documentada e ainda não implementada.
// Divergências nomeadas, não misturadas: servidor usa capacidade/peso
// 50→150 pontos (server/game/loadout.ts) e a Mochila Tática da Forja
// soma +20 de capacidade — outra régua, frente do servidor. A faca
// nível 1 é item inicial, vai no
// coldre e não ocupa espaço da PackBack.
export const PACKBACK_SPACES = 5;
export const HOLSTER_KNIFE = Object.freeze({
  id: 'faca-nivel-1', name: 'Faca Nível 1',
  type: 'TYPE: Item inicial · Coldre',
  desc: 'Item inicial do Zheers, carregada no coldre. Não ocupa espaço da PackBack.',
});
export function packbackSpacesUsed(bag) {
  return normalizeWarBag(bag).items.length;
}
export function packbackHasItem(bag, itemId) {
  return normalizeWarBag(bag).items.some((entry) => entry.id === itemId);
}
// Enviar item do Arsenal para a PackBack: item novo ocupa 1 espaço;
// item já presente só soma quantidade no mesmo espaço (stack).
// Grade cheia recusa item novo sem expulsar nada. Travado não entra.
export function packbackWithItem(bag, itemId, qty = 1) {
  const item = arsenalItem(itemId);
  const current = normalizeWarBag(bag);
  if (!item || !item.pack) return current;
  const amount = Math.max(1, Math.min(99, Math.floor(Number(qty) || 1)));
  const existing = current.items.find((entry) => entry.id === item.id);
  if (existing) {
    return normalizeWarBag({ items: current.items.map((entry) => (
      entry.id === item.id ? { id: entry.id, qty: Math.min(99, entry.qty + amount) } : entry
    )) });
  }
  if (current.items.length >= PACKBACK_SPACES) return current;
  return normalizeWarBag({ items: [...current.items, { id: item.id, qty: amount }] });
}
export function packbackWithoutItem(bag, itemId) {
  const current = normalizeWarBag(bag);
  return normalizeWarBag({ items: current.items.filter((entry) => entry.id !== itemId) });
}
export function packbackWithQty(bag, itemId, qty) {
  const current = normalizeWarBag(bag);
  const amount = Math.floor(Number(qty) || 0);
  if (amount <= 0) return packbackWithoutItem(current, itemId);
  return normalizeWarBag({ items: current.items.map((entry) => (
    entry.id === itemId ? { id: entry.id, qty: Math.min(99, amount) } : entry
  )) });
}
export function packbackSummary(bag) {
  const b = normalizeWarBag(bag);
  const parts = b.items.map((entry) => {
    const name = arsenalItem(entry.id)?.name || entry.id;
    return entry.qty > 1 ? `${name} ×${entry.qty}` : name;
  });
  return `${b.items.length}/${PACKBACK_SPACES} espaços`
    + (parts.length ? `: ${parts.join(' · ')}` : ' — PackBack vazia')
    + ` · ${HOLSTER_KNIFE.name} no coldre (sem espaço)`;
}
export const WARBAG_KEY = 'KR_WARBAG_V1';
export const QG_SETTINGS_KEY = 'KR_QG_SETTINGS_V1';
export const SPECIALIZATIONS = Object.freeze(['assalto', 'reconhecimento', 'suporte', 'precisao']);
export const GUILD_PROFILES = Object.freeze(['assalto', 'reconhecimento', 'suporte', 'precisao', 'mista']);
// Lucas 2026-12-24 09:37 BRT: quem cria a guilda ocupa automaticamente
// o posto mais alto (Alto Líder, 1º da hierarquia); estando em uma
// guilda, Fundar/Entrar não aparecem — só voltam ao sair ou ser expulso.
export const GUILD_TOP_ROLE = 'alto-lider';
export const GUILD_MEMBER_ROLE = 'membro';
export function guildRoleLabel(account) {
  if (!account?.guild) return 'Sem Guilda';
  return account.guildRole === GUILD_TOP_ROLE ? 'Alto Líder — posto mais alto (fundador)' : 'membro';
}
export function guildCommandsVisible(account) {
  return !account?.guild;
}
// Bandeiras das Guildas (Lucas, 2026-12-25): a primeira bandeira
// (estandarte forjado, guild-banner.webp) é o padrão oficial — tecido
// de guerra rasgado sobre pedra rachada, louros dourados e armas
// cruzadas forjadas. As outras 16 seguem EXATAMENTE esse padrão:
// bandeiras de guerra, não ícones. Alto Líder escolhe uma entre as 17.
// Arte própria procedural (SVG em camadas), sem asset externo.
export const GUILD_BANNERS = Object.freeze([
  { id: 'estandarte-fundador', name: 'Estandarte do Fundador', motto: 'A primeira bandeira', cloth: '#6e1420', cloth2: '#3d0a12', accent: '#d8a94e', sigil: 'fundador', arms: 'rifles' },
  { id: 'lobo-barburhen', name: 'Legião do Lobo', motto: 'Cidade fantasma, matilha viva', cloth: '#4a0f16', cloth2: '#22060a', accent: '#cfd6dd', sigil: 'lobo', arms: 'rifles' },
  { id: 'falcao-priadus', name: 'Falcões de Assalto', motto: 'Olhos sobre a floresta escura', cloth: '#12351f', cloth2: '#06180d', accent: '#d8a94e', sigil: 'falcao', arms: 'rifles' },
  { id: 'tsunami-arukheea', name: 'Muralha do Tsunami', motto: 'A onda cerca, nós ficamos', cloth: '#0d3552', cloth2: '#041a2c', accent: '#9fd8e8', sigil: 'onda', arms: 'spears' },
  { id: 'palmeira-guerra', name: 'Fuzis da Praia', motto: 'Praia tomada, posição nossa', cloth: '#0d3a4a', cloth2: '#041e28', accent: '#d8c98a', sigil: 'praia', arms: 'blades' },
  { id: 'templo-pedra', name: 'Sentinelas do Templo', motto: 'Degrau a degrau até o topo', cloth: '#4a3a22', cloth2: '#241a0c', accent: '#e0b45c', sigil: 'templo', arms: 'spears' },
  { id: 'escorpiao-ckesalth', name: 'Escorpiões do Deserto', motto: 'O deserto pica de volta', cloth: '#5c3d12', cloth2: '#2e1e06', accent: '#f0c75e', sigil: 'escorpiao', arms: 'blades' },
  { id: 'trem-ferro', name: 'Blindados do Zu', motto: 'Ninguém para o Zu', cloth: '#2e2a33', cloth2: '#121016', accent: '#e07b39', sigil: 'blindado', arms: 'rifles' },
  { id: 'comboio-deserto', name: 'Comboio de Guerra', motto: 'Rota aberta na marra', cloth: '#54401e', cloth2: '#281c0a', accent: '#d8a94e', sigil: 'comboio', arms: 'rifles' },
  { id: 'drone-resgate', name: 'Esquadrão Resgate Aéreo', motto: 'O céu desce e busca', cloth: '#1d2b3a', cloth2: '#0a121c', accent: '#e07b39', sigil: 'drone', arms: 'rifles' },
  { id: 'faca-coldre', name: 'Lâminas do Coldre', motto: 'Nível 1, honra máxima', cloth: '#3a1220', cloth2: '#1a060e', accent: '#e8e3d5', sigil: 'estrela', arms: 'knives' },
  { id: 'escudo-gloo', name: 'Muralha Gloo', motto: 'Parede onde não havia', cloth: '#123a4a', cloth2: '#061c26', accent: '#9fe8f2', sigil: 'muralha', arms: 'rifles' },
  { id: 'chama-ring', name: 'Artilharia do Ring', motto: 'O anel fecha, nós ficamos', cloth: '#5c1a08', cloth2: '#280b02', accent: '#ffb03a', sigil: 'artilharia', arms: 'axes' },
  { id: 'caveira-baleia', name: 'Legião dos Caídos', motto: 'Os nossos nunca ficam para trás', cloth: '#26343a', cloth2: '#0e161a', accent: '#e5d9b8', sigil: 'capacete', arms: 'rifles' },
  { id: 'jacare-pantano', name: 'Feras do Pântano', motto: 'Parado, esperando, faminto', cloth: '#1e3a1a', cloth2: '#0a1808', accent: '#9aa84e', sigil: 'fera', arms: 'blades' },
  { id: 'rato-dedo-duro', name: 'Olhos da Ruína', motto: 'Ele viu. Ele contou.', cloth: '#33241a', cloth2: '#160e08', accent: '#d8a94e', sigil: 'mira', arms: 'rifles' },
  { id: 'marechal-ferro', name: 'Marechal de Guerra', motto: 'GO! GO! GO! RUN!', cloth: '#26221c', cloth2: '#100c06', accent: '#d8a94e', sigil: 'marechal', arms: 'rifles' },
]);
export const GUILD_BANNER_IDS = Object.freeze(GUILD_BANNERS.map((b) => b.id));
export const guildBannerById = (id) => GUILD_BANNERS.find((b) => b.id === id) || GUILD_BANNERS[0];
// Só o Alto Líder escolhe a bandeira; membro e quem está sem guilda
// não trocam nada (o servidor repete a mesma guarda).
export function chooseGuildBanner(account, bannerId) {
  if (!account?.guild || account.guildRole !== GUILD_TOP_ROLE || !GUILD_BANNER_IDS.includes(bannerId)) return account;
  return { ...account, guildBanner: bannerId };
}
// Brasões de guerra forjados: metal em camadas (sombra, corpo,
// relevo, brilho), nunca ícone chapado. Coordenadas no escudo
// central (centro 320,196).
const SIGILS = {
  lobo: (g, d) => `<path d="M320 104 L352 142 L398 124 L384 176 L410 206 L362 220 L344 272 L320 238 L296 272 L278 220 L230 206 L256 176 L242 124 L288 142Z" fill="${g}"/><path d="M320 140 L344 176 L330 224 L320 204 L310 224 L296 176Z" fill="${d}"/><path d="M262 158 L296 150 L288 176 L266 182Z M378 158 L344 150 L352 176 L374 182Z" fill="${d}" opacity=".65"/><circle cx="297" cy="176" r="7" fill="#ffb03a"/><circle cx="343" cy="176" r="7" fill="#ffb03a"/><path d="M304 234 L320 252 L336 234 L330 262 L320 252 L310 262Z" fill="#e8e3d5"/><path d="M320 104 L320 140" stroke="${d}" stroke-width="6"/>`,
  falcao: (g, d) => `<path d="M320 110 C298 146 248 146 200 110 C228 168 268 192 308 196 L320 272 L332 196 C372 192 412 168 440 110 C392 146 342 146 320 110Z" fill="${g}"/><path d="M320 136 C304 164 272 170 242 156 C264 184 290 198 312 200 L320 244 L328 200 C350 198 376 184 398 156 C368 170 336 164 320 136Z" fill="${d}" opacity=".8"/><path d="M228 138 C258 162 286 172 306 174 M412 138 C382 162 354 172 334 174" stroke="${d}" stroke-width="6" fill="none" opacity=".6"/><circle cx="320" cy="124" r="18" fill="${g}"/><path d="M306 134 L320 156 L334 134 L320 142Z" fill="#ffb03a"/><circle cx="313" cy="120" r="4" fill="#14100a"/><circle cx="327" cy="120" r="4" fill="#14100a"/>`,
  onda: (g, d) => `<path d="M222 262 C222 172 292 104 368 104 C428 104 452 148 438 188 C426 220 386 228 366 202 C350 182 364 154 388 154 C372 128 328 124 298 154 C262 190 262 238 288 268 L222 268Z" fill="${g}"/><path d="M248 268 C262 204 308 150 366 142 C334 170 316 210 326 248 C302 224 272 238 266 268Z" fill="${d}" opacity=".75"/><path d="M214 292 Q252 272 290 292 T366 292 T442 292" stroke="${g}" stroke-width="13" fill="none" stroke-linecap="round"/><circle cx="410" cy="112" r="8" fill="${g}"/><circle cx="440" cy="142" r="6" fill="${g}"/><circle cx="382" cy="92" r="6" fill="${g}"/>`,
  praia: (g, d) => `<path d="M320 118 L386 262 L254 262Z" fill="${g}"/><path d="M320 118 L386 262 L320 262Z" fill="${d}" opacity=".55"/><path d="M282 214 H358 M268 240 H372" stroke="${d}" stroke-width="7" opacity=".7"/><circle cx="320" cy="104" r="17" fill="#ffb03a"/><path d="M226 284 Q272 264 320 284 T414 284" stroke="${g}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M238 262 L226 284 M402 262 L414 284" stroke="${g}" stroke-width="9" stroke-linecap="round"/>`,
  templo: (g, d) => `<rect x="300" y="92" width="40" height="38" fill="${g}"/><path d="M320 130 L372 186 L268 186Z" fill="${g}"/><path d="M254 200 L386 200 L404 240 L236 240Z" fill="${g}" opacity=".88"/><path d="M232 252 L408 252 L426 290 L214 290Z" fill="${g}" opacity=".72"/><path d="M308 290 L320 150 L332 290Z" fill="${d}"/><path d="M264 218 H376 M248 270 H392" stroke="${d}" stroke-width="6" opacity=".65"/><circle cx="320" cy="106" r="9" fill="#ffb03a"/>`,
  escorpiao: (g, d) => `<ellipse cx="320" cy="226" rx="44" ry="60" fill="${g}"/><path d="M320 172 C358 126 424 124 444 80 L466 112 C436 164 378 184 338 186Z" fill="${g}"/><path d="M444 80 L478 62 L458 108Z" fill="#ffb03a"/><path d="M286 184 C242 156 208 164 188 126 L224 108 C236 140 260 152 292 156Z M354 184 C398 156 432 164 452 126 L416 108 C404 140 380 152 348 156Z" fill="${g}"/><path d="M282 226 L220 256 M284 256 L232 294 M358 226 L420 256 M356 256 L408 294" stroke="${g}" stroke-width="14" stroke-linecap="round"/><path d="M290 204 H350 M288 236 H352 M294 264 H346" stroke="${d}" stroke-width="7"/><circle cx="304" cy="188" r="6" fill="#14100a"/><circle cx="336" cy="188" r="6" fill="#14100a"/>`,
  blindado: (g, d) => `<path d="M238 236 L262 186 L378 186 L402 236Z" fill="${g}"/><path d="M284 186 L300 148 L356 148 L372 186Z" fill="${g}" opacity=".9"/><rect x="348" y="158" width="104" height="16" rx="7" fill="${g}"/><rect x="438" y="150" width="20" height="32" rx="5" fill="${g}"/><rect x="222" y="236" width="196" height="44" rx="22" fill="${d}"/><circle cx="258" cy="258" r="14" fill="${g}"/><circle cx="320" cy="258" r="14" fill="${g}"/><circle cx="382" cy="258" r="14" fill="${g}"/><path d="M262 210 H378" stroke="${d}" stroke-width="8" opacity=".7"/><path d="M320 120 L330 140 L352 142 L336 156 L342 178 L320 164 L298 178 L304 156 L288 142 L310 140Z" fill="#ffb03a"/>`,
  comboio: (g, d) => `<path d="M204 246 L204 166 L306 166 L306 246Z" fill="${g}"/><path d="M306 246 L306 192 L360 192 L404 226 L404 246Z" fill="${g}" opacity=".85"/><path d="M216 180 H294 V216 H216Z" fill="${d}" opacity=".6"/><path d="M320 206 H354 L380 228 H320Z" fill="${d}"/><circle cx="246" cy="260" r="22" fill="#14100a"/><circle cx="246" cy="260" r="9" fill="${g}"/><circle cx="358" cy="260" r="22" fill="#14100a"/><circle cx="358" cy="260" r="9" fill="${g}"/><path d="M204 146 H452 M452 146 L432 126 M452 146 L432 166" stroke="${g}" stroke-width="9" stroke-linecap="round"/><path d="M216 300 H424" stroke="${g}" stroke-width="9" stroke-dasharray="28 17" stroke-linecap="round"/>`,
  drone: (g, d) => `<rect x="266" y="164" width="108" height="58" rx="22" fill="${g}"/><circle cx="320" cy="193" r="17" fill="${d}"/><circle cx="320" cy="193" r="8" fill="#9fe8f2"/><path d="M266 174 L212 134 M374 174 L428 134 M266 210 L224 244 M374 210 L416 244" stroke="${g}" stroke-width="13" stroke-linecap="round"/><ellipse cx="202" cy="126" rx="58" ry="11" fill="${g}" opacity=".9"/><ellipse cx="438" cy="126" rx="58" ry="11" fill="${g}" opacity=".9"/><ellipse cx="216" cy="254" rx="44" ry="9" fill="${g}" opacity=".6"/><ellipse cx="424" cy="254" rx="44" ry="9" fill="${g}" opacity=".6"/><path d="M320 222 V268" stroke="#e8e3d5" stroke-width="7"/><path d="M292 268 H348 L338 300 H302Z" fill="#e07b39"/><circle cx="266" cy="164" r="7" fill="#ff4d4d"/><circle cx="374" cy="164" r="7" fill="#7dff8a"/>`,
  estrela: (g, d) => `<path d="M320 96 L348 168 L424 172 L364 220 L384 294 L320 250 L256 294 L276 220 L216 172 L292 168Z" fill="${g}"/><path d="M320 96 L348 168 L424 172 L364 220 L384 294 L320 250Z" fill="${d}" opacity=".45"/><circle cx="320" cy="198" r="26" fill="${d}"/><circle cx="320" cy="198" r="15" fill="${g}"/>`,
  muralha: (g, d) => `<path d="M320 84 L428 122 V204 C428 262 380 300 320 324 C260 300 212 262 212 204 V122Z" fill="${g}"/><path d="M320 112 L398 140 V202 C398 244 364 274 320 292 C276 274 242 244 242 202 V140Z" fill="${d}"/><path d="M320 112 V292 M242 166 H398" stroke="${g}" stroke-width="11"/><path d="M282 210 L312 240 L370 168" stroke="#eaffff" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  artilharia: (g, d) => `<path d="M252 268 L392 140 L424 172 L292 292Z" fill="${g}"/><path d="M392 140 L438 118 L456 156 L424 172Z" fill="${g}"/><circle cx="286" cy="272" r="42" fill="${d}"/><circle cx="286" cy="272" r="30" fill="${g}"/><circle cx="286" cy="272" r="11" fill="${d}"/><path d="M286 272 L286 242 M286 272 L312 288 M286 272 L260 288" stroke="${d}" stroke-width="8"/><path d="M330 292 L440 292 L452 312 L318 312Z" fill="${g}" opacity=".85"/><circle cx="452" cy="104" r="10" fill="#ffb03a"/><circle cx="478" cy="132" r="7" fill="#ffb03a"/>`,
  capacete: (g, d) => `<path d="M238 222 C238 138 276 92 320 92 C364 92 402 138 402 222 L430 222 C430 244 412 256 320 256 C228 256 210 244 210 222Z" fill="${g}"/><path d="M320 92 V256" stroke="${d}" stroke-width="11"/><path d="M254 158 H386" stroke="${d}" stroke-width="9" opacity=".7"/><path d="M320 124 L334 156 L368 158 L342 180 L352 214 L320 194 L288 214 L298 180 L272 158 L306 156Z" fill="#ffb03a"/><path d="M252 282 L320 258 L388 282 L372 314 L320 294 L268 314Z" fill="${g}"/>`,
  fera: (g, d) => `<path d="M186 244 C248 200 338 190 428 212 L478 234 L428 254 C338 276 248 270 186 244Z" fill="${g}"/><path d="M428 212 L494 226 L478 250 L428 254Z" fill="${g}"/><path d="M456 250 L464 268 L472 250 M432 254 L440 270 L448 254" fill="#e8e3d5"/><circle cx="412" cy="204" r="14" fill="${g}"/><circle cx="412" cy="204" r="6" fill="#ffb03a"/><path d="M204 238 C166 226 146 200 152 170 C176 200 206 208 234 208Z" fill="${g}" opacity=".85"/><path d="M248 214 L272 186 L296 212 L320 184 L344 210 L368 188 L386 212" stroke="${g}" stroke-width="13" fill="none" stroke-linejoin="round"/><path d="M266 266 L250 298 M380 264 L396 298" stroke="${g}" stroke-width="15" stroke-linecap="round"/>`,
  mira: (g, d) => `<circle cx="320" cy="196" r="92" fill="none" stroke="${g}" stroke-width="17"/><circle cx="320" cy="196" r="58" fill="none" stroke="${g}" stroke-width="7" opacity=".75"/><path d="M320 78 V150 M320 242 V314 M202 196 H274 M366 196 H438" stroke="${g}" stroke-width="13" stroke-linecap="round"/><circle cx="320" cy="196" r="13" fill="#ffb03a"/><path d="M256 132 L384 260" stroke="${d}" stroke-width="6" opacity=".55"/>`,
  marechal: (g, d) => `<path d="M232 218 C232 132 272 84 320 84 C368 84 408 132 408 218 L434 218 L434 248 L206 248 L206 218Z" fill="${g}"/><path d="M320 84 V248" stroke="${d}" stroke-width="11"/><path d="M248 156 H392" stroke="${d}" stroke-width="9" opacity=".7"/><path d="M320 120 L336 156 L374 158 L344 182 L354 218 L320 196 L286 218 L296 182 L266 158 L304 156Z" fill="#ffb03a"/><path d="M244 276 L320 250 L396 276 L378 312 L320 290 L262 312Z" fill="${g}"/><circle cx="232" cy="218" r="10" fill="#ffb03a"/><circle cx="408" cy="218" r="10" fill="#ffb03a"/>`,
};
// Armas cruzadas forjadas atrás do escudo, como na primeira bandeira.
function crossedArms(kind, gold, steel, dark) {
  const rifle = (flip) => `<g transform="translate(320 202) rotate(${flip * -40}) scale(${flip} 1)"><path d="M-258 34 L-204 8 L-156 14 L-146 36 L-204 48 L-244 60Z" fill="${dark}"/><path d="M-238 40 L-196 24" stroke="${gold}" stroke-width="5" opacity=".8"/><rect x="-156" y="0" width="124" height="30" rx="7" fill="${gold}"/><rect x="-146" y="6" width="104" height="9" rx="4" fill="${dark}" opacity=".55"/><path d="M-32 -6 L122 -6 L132 16 L-22 20Z" fill="${gold}"/><path d="M-18 2 H112 M-12 11 H104" stroke="${gold}" stroke-width="4" opacity=".65"/><rect x="128" y="0" width="92" height="10" rx="5" fill="${steel}"/><rect x="218" y="-5" width="40" height="20" rx="4" fill="${dark}"/><path d="M228 -5 V15 M240 -5 V15 M252 -5 V15" stroke="${gold}" stroke-width="4"/><path d="M196 -14 L206 -14 L202 0 L192 0Z" fill="${dark}"/><path d="M-98 30 L-68 30 L-54 92 L-86 96Z" fill="${dark}"/><path d="M-88 44 L-66 44 M-82 62 L-60 62" stroke="${gold}" stroke-width="4" opacity=".7"/><path d="M-142 30 L-116 30 L-102 72 L-128 74Z" fill="${dark}"/><rect x="-108" y="-30" width="72" height="19" rx="9" fill="${dark}"/><circle cx="-94" cy="-20" r="9" fill="${steel}"/><circle cx="-48" cy="-20" r="9" fill="${steel}"/><path d="M-154 4 H120" stroke="#fff3d6" stroke-width="3.4" opacity=".5"/></g>`;
  const blade = (flip) => `<g transform="translate(320 200) rotate(${flip * -40}) scale(${flip} 1)"><path d="M-70 0 C50 -18 160 -14 238 12 C160 24 50 24 -70 16Z" fill="${steel}"/><path d="M-70 4 C50 -10 150 -8 226 11" stroke="#ffffff" stroke-width="5" fill="none" opacity=".65"/><rect x="-96" y="-12" width="20" height="48" rx="7" fill="${gold}"/><rect x="-196" y="-4" width="102" height="26" rx="12" fill="${dark}"/><path d="M-182 -4 L-160 22 M-152 -4 L-130 22 M-122 -4 L-102 20" stroke="${gold}" stroke-width="6"/><circle cx="-208" cy="9" r="15" fill="${gold}"/></g>`;
  const spear = (flip) => `<g transform="translate(320 200) rotate(${flip * -36}) scale(${flip} 1)"><rect x="-268" y="-6" width="430" height="13" rx="6" fill="${dark}"/><path d="M166 -20 L272 0 L166 21 L188 0Z" fill="${steel}"/><path d="M186 0 H268" stroke="#ffffff" stroke-width="4" opacity=".6"/><rect x="132" y="-13" width="34" height="27" rx="5" fill="${gold}"/><path d="M104 8 L146 8 L138 34 L112 34Z" fill="${gold}" opacity=".9"/><circle cx="-278" cy="0" r="13" fill="${gold}"/></g>`;
  const axe = (flip) => `<g transform="translate(320 200) rotate(${flip * -40}) scale(${flip} 1)"><rect x="-250" y="-8" width="400" height="17" rx="8" fill="${dark}"/><path d="M118 -74 C190 -62 226 -24 230 30 C186 8 150 4 112 14Z" fill="${steel}"/><path d="M132 -58 C186 -48 214 -20 220 18" stroke="#ffffff" stroke-width="5" fill="none" opacity=".55"/><path d="M104 14 L150 14 L138 74 L96 58Z" fill="${steel}" opacity=".85"/><rect x="86" y="-18" width="42" height="38" rx="7" fill="${gold}"/><circle cx="-262" cy="0" r="14" fill="${gold}"/></g>`;
  const knife = (flip) => `<g transform="translate(320 200) rotate(${flip * -42}) scale(${flip} 1)"><path d="M-40 -16 C90 -34 210 -20 286 18 C200 34 80 30 -40 16Z" fill="${steel}"/><path d="M-34 -8 C90 -22 200 -12 268 16" stroke="#ffffff" stroke-width="5" fill="none" opacity=".65"/><rect x="-68" y="-20" width="24" height="54" rx="8" fill="${gold}"/><rect x="-188" y="-9" width="122" height="32" rx="14" fill="${dark}"/><path d="M-170 -9 L-146 23 M-138 -9 L-114 23 M-106 -9 L-84 21" stroke="${gold}" stroke-width="7"/><circle cx="-202" cy="7" r="16" fill="none" stroke="${gold}" stroke-width="9"/></g>`;
  const draw = { rifles: rifle, blades: blade, spears: spear, axes: axe, knives: knife }[kind] || rifle;
  return `<g opacity=".55" transform="translate(7 9)">${draw(-1)}${draw(1)}</g>${draw(-1)}${draw(1)}`;
}
export function guildBannerSvg(banner) {
  const b = typeof banner === 'string' ? guildBannerById(banner) : (banner || GUILD_BANNERS[0]);
  const seed = [...b.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const id = b.id;
  const cracks = Array.from({ length: 6 }, (_, i) => {
    const x = (seed * (i + 7) * 37) % 640; const y = (seed * (i + 3) * 53) % 400;
    return `<path d="M${x} ${y} l${20 + (i % 4) * 10} ${28 + (i % 3) * 13} l-${13 + (i % 5) * 7} ${32 + (i % 4) * 9} l${16 + (i % 3) * 8} ${20 + (i % 4) * 7}" stroke="#000" stroke-width="2.4" fill="none" opacity=".5"/>`;
  }).join('');
  const embers = Array.from({ length: 10 }, (_, i) => `<circle cx="${(seed * (i + 11) * 29) % 640}" cy="${(seed * (i + 5) * 41) % 400}" r="${1.8 + (i % 3)}" fill="#ff9a3a" opacity="${0.35 + (i % 4) * 0.14}"/>`).join('');
  const stones = Array.from({ length: 5 }, (_, r) => `<path d="M0 ${58 + r * 66} H640" stroke="#000" stroke-width="4" opacity=".34"/><path d="M0 ${61 + r * 66} H640" stroke="#8a7460" stroke-width="1.4" opacity=".16"/>` + Array.from({ length: 3 }, (_, c) => `<path d="M${(c * 160 + (r % 2) * 80 + seed % 40)} ${r * 66} V${58 + r * 66}" stroke="#000" stroke-width="4" opacity=".5"/>`).join('')).join('');
  const laurel = (side) => {
    const leaves = Array.from({ length: 8 }, (_, i) => {
      const x = 320 + side * (196 - i * 7); const y = 330 - i * 30;
      return `<path d="M0 0 C16 -20 18 -44 6 -64 C-8 -42 -8 -18 0 0Z" transform="translate(${x} ${y}) rotate(${side * (52 - i * 5)})" fill="url(#gold-${id})" stroke="#4a320e" stroke-width="1.6" opacity="${0.82 + i * 0.02}"/>`;
    }).join('');
    return `<path d="M${320 + side * 204} 348 C${320 + side * 226} 260 ${320 + side * 214} 150 ${320 + side * 168} 74" stroke="#6e5518" stroke-width="7" fill="none"/>${leaves}`;
  };
  const folds = [216, 258, 300, 342, 384, 424].map((x, i) => `<path d="M${x} 58 C${x - 16} 150 ${x + 13} 248 ${x - 7} 344" stroke="${i % 2 ? '#000' : '#ffe9c4'}" stroke-width="21" fill="none" opacity="${i % 2 ? 0.14 : 0.05}"/>`).join('');
  const tears = `<path d="M196 150 l20 12 l-20 14Z M444 196 l-20 12 l20 14Z M252 344 l14 -22 l14 22Z M366 344 l14 -22 l14 22Z" fill="#171008" opacity=".85"/>`;
  const fringe = [212, 428].map((x) => `<path d="M${x} 344 l7 34 l7 -34Z" fill="url(#gold-${id})"/><circle cx="${x + 7}" cy="342" r="6" fill="url(#gold-${id})"/>`).join('');
  const chains = [-1, 1].map((s) => Array.from({ length: 4 }, (_, i) => `<circle cx="${320 + s * (132 + i * 13)}" cy="${44 + i * 3}" r="6" fill="none" stroke="#a37c34" stroke-width="3.4"/>`).join('')).join('');
  const rivets = [[206, 76], [434, 76], [206, 322], [434, 322], [320, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2"/><circle cx="${x - 2}" cy="${y - 2}" r="2.2" fill="#fff3d6"/>`).join('');
  const sigil = (SIGILS[b.sigil] || SIGILS.estrela)(`url(#sigil-${id})`, b.cloth2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="Bandeira ${b.name}"><defs><linearGradient id="cloth-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.cloth}"/><stop offset=".55" stop-color="${b.cloth}"/><stop offset="1" stop-color="${b.cloth2}"/></linearGradient><linearGradient id="gold-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9b878"/><stop offset=".45" stop-color="#a37c34"/><stop offset="1" stop-color="#5c4214"/></linearGradient><linearGradient id="steel-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8edf2"/><stop offset=".5" stop-color="#9aa6b2"/><stop offset="1" stop-color="#525d68"/></linearGradient><linearGradient id="sigil-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.accent}"/><stop offset=".55" stop-color="${b.accent}"/><stop offset="1" stop-color="#6e5518"/></linearGradient><radialGradient id="glow-${id}" cx=".5" cy=".4" r=".68"><stop offset="0" stop-color="#ffb03a" stop-opacity=".36"/><stop offset=".6" stop-color="#7a2c08" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><filter id="grain-${id}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${seed % 97}"/><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0"/></filter><radialGradient id="vig-${id}" cx=".5" cy=".46" r=".78"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient></defs><rect width="640" height="400" fill="#1c1510"/>${cracks}<rect width="640" height="400" fill="url(#glow-${id})"/><rect x="12" y="12" width="616" height="376" fill="none" stroke="#5c4028" stroke-width="6"/><rect x="24" y="24" width="592" height="352" fill="none" stroke="#a37c34" stroke-width="2.4" opacity=".75"/><ellipse cx="320" cy="372" rx="196" ry="20" fill="#000" opacity=".55"/><path d="M202 66 H452 V356 L320 308 L202 356Z" fill="#000" opacity=".6"/><path d="M192 52 H448 V344 L320 296 L192 344Z" fill="url(#cloth-${id})" stroke="#a37c34" stroke-width="5"/>${folds}${tears}<path d="M208 68 H432 V326 L320 282 L208 326Z" fill="none" stroke="#a37c34" stroke-width="2.4" stroke-dasharray="8 6" opacity=".9"/>${crossedArms(b.arms, `url(#gold-${id})`, `url(#steel-${id})`, '#241a12')}<circle cx="327" cy="203" r="72" fill="#000" opacity=".55"/><circle cx="320" cy="196" r="72" fill="${b.cloth2}" stroke="url(#gold-${id})" stroke-width="8"/><circle cx="320" cy="196" r="60" fill="none" stroke="#a37c34" stroke-width="2.4" opacity=".85"/><g transform="translate(320 196) scale(${({fera:'.4',comboio:'.42',drone:'.44',blindado:'.46',falcao:'.46',escorpiao:'.46'})[b.sigil] || '.52'}) translate(-320 -196)"><g transform="translate(6 8)" opacity=".5">${sigil}</g>${sigil}</g><circle cx="320" cy="124" r="7" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2"/><circle cx="320" cy="268" r="7" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2"/>${laurel(-1)}${laurel(1)}<rect x="168" y="34" width="304" height="15" rx="7" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2"/>${chains}<circle cx="164" cy="42" r="14" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2.4"/><circle cx="476" cy="42" r="14" fill="url(#gold-${id})" stroke="#3a2808" stroke-width="2.4"/>${fringe}${rivets}${embers}<rect width="640" height="400" filter="url(#grain-${id})" opacity=".16"/><path d="M192 344 L250 252 L286 344Z M448 344 L396 258 L356 344Z" fill="#000" opacity=".34"/><rect width="640" height="400" fill="url(#vig-${id})"/></svg>`;
}
function withGuild(account, name, profile, role) {
  const guild = String(name ?? '').trim().slice(0, 40);
  if (!account || account.guild || guild.length < 3) return account;
  return { ...account, guild, guildRole: role, guildProfile: GUILD_PROFILES.includes(profile) ? profile : null };
}
export function foundGuild(account, name, profile = null) {
  return withGuild(account, name, profile, GUILD_TOP_ROLE);
}
export function joinGuild(account, name) {
  return withGuild(account, name, null, GUILD_MEMBER_ROLE);
}
export function applyGuild(account, name, profile = null) {
  return withGuild(account, name, profile, GUILD_MEMBER_ROLE);
}
export function leaveGuild(account) {
  if (!account) return account;
  return { ...account, guild: null, guildProfile: null, guildRole: null, guildBanner: null, guildBannerPending: null };
}
// Expulsão (servidor de guildas, frente futura) tem o mesmo efeito de
// estado que sair: sem guilda, Fundar/Entrar voltam a aparecer.
export function expelFromGuild(account) {
  return leaveGuild(account);
}
// Servidor sincronizado de Guildas (Lucas, 2026-12-24): o QG lê e
// escreve no runtime autoritativo; cache local nunca é fonte da
// verdade. Base configurável por ?api=; na plataforma, runtime da VPS;
// em dev, same-origin (proxy do Vite para :8787).
export function guildApiBase(locationLike = globalThis.location) {
  try {
    const params = new URLSearchParams(locationLike?.search || '');
    const override = params.get('api');
    if (override) return override.replace(/\/$/, '');
    const host = String(locationLike?.hostname || '');
    if (host === 'gcodegames.top' || host === 'www.gcodegames.top') return 'https://staging.143-95-213-237.sslip.io';
  } catch { /* segue same-origin */ }
  return '';
}
export async function guildApi(fetchFn, base, token, method, route, body) {
  const res = await fetchFn(`${base}${route}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) { const err = new Error(data?.error || 'guild_error'); err.code = data?.error; err.status = res.status; throw err; }
  return data;
}
export function accountFromServerGuild(account, guild) {
  if (!account) return account;
  if (!guild) return { ...account, guild: null, guildProfile: null, guildRole: null, guildId: null, guildBanner: null, guildBannerPending: null };
  return { ...account, guild: guild.name, guildProfile: guild.profile, guildRole: guild.myRole, guildId: guild.id, guildBanner: guildBannerById(guild.banner).id };
}
// Migração da guilda local legada (Lucas G100 2026-12-24): guilda
// criada antes do cânone do fundador pode estar gravada como "membro"
// e sem perfil. Quem fundou tem que cair no posto mais alto: se a
// guilda ainda não existe no servidor, ela é fundada agora por quem a
// carrega neste aparelho (Alto Líder automático); se já existe, entra
// como membro. Conflito nomeado, nunca sobrescreve guilda alheia.
export async function migrateLegacyGuild(fetchFn, base, token, account) {
  if (!account?.guild) return null;
  if (account.guildRole === GUILD_TOP_ROLE || account.guildProfile) {
    return (await guildApi(fetchFn, base, token, 'POST', '/guilds', { name: account.guild, profile: account.guildProfile })).guild;
  }
  try {
    return (await guildApi(fetchFn, base, token, 'POST', '/guilds/join', { name: account.guild })).guild;
  } catch (error) {
    if (error?.code !== 'guild_not_found') throw error;
    return (await guildApi(fetchFn, base, token, 'POST', '/guilds', { name: account.guild, profile: account.guildProfile })).guild;
  }
}
export const GUILD_ERROR_TEXT = Object.freeze({
  guild_name_taken: 'Esse nome de guilda já existe no servidor.',
  guild_not_found: 'Guilda não encontrada no servidor.',
  already_in_guild: 'Você já está em uma guilda no servidor. Saia antes de fundar ou entrar em outra.',
  trenches_closed: 'Trincheiras fechadas: esta guilda não está aceitando membros agora.',
  xp_below_minimum: 'Seu Accur/XP do servidor ainda não alcança o mínimo desta guilda.',
  guild_full: 'Guilda lotada: limite oficial de 100 membros.',
  leader_only: 'Só o Alto Líder pode fazer isso.',
  invalid_banner: 'Bandeira inválida: escolha uma das 17 bandeiras oficiais.',
  command_only: 'Só Alto Líder e Alto Comando publicam no Mural.',
  chat_members_only: 'Chat exclusivo para membros e guildas aliadas permitidas.',
  email_taken: 'Este e-mail já tem conta no servidor. Entre com sua senha.',
  unauthorized: 'Sessão do servidor expirada. Toque em Confirmar para sincronizar de novo.',
  device_not_linked: 'Esta conta já existe no servidor sem vínculo com este aparelho. Entre uma vez pelo login do QG e o Confirmar passa a bastar — nada foi alterado.',
});
export function chooseSpecialization(account, spec) {
  if (!account || !account.enlistedAt || !SPECIALIZATIONS.includes(spec)) return account;
  return { ...account, specialization: spec };
}
// Formato atual: { items: [{ id, qty }] } — 1 espaço por item distinto.
// Migra o formato antigo de um item por segmento ({armory,safe,life})
// sem perder a seleção salva no aparelho. Desconhecido/travado cai fora,
// duplicado soma no mesmo espaço, grade corta em PACKBACK_SPACES.
export function normalizeWarBag(raw) {
  const entries = Array.isArray(raw?.items)
    ? raw.items
    : [raw?.armory, raw?.safe, raw?.life].filter(Boolean).map((id) => ({ id, qty: 1 }));
  const byId = new Map();
  for (const entry of entries) {
    const item = arsenalItem(entry?.id);
    if (!item || !item.pack) continue;
    const qty = Math.max(1, Math.min(99, Math.floor(Number(entry?.qty) || 1)));
    const prev = byId.get(item.id);
    if (prev) prev.qty = Math.min(99, prev.qty + qty);
    else if (byId.size < PACKBACK_SPACES) byId.set(item.id, { id: item.id, qty });
  }
  return { items: [...byId.values()] };
}
export function bankStatusText(account) {
  return `Bankhaaos de ${account?.name || 'Zheers'} — cofre da KRC, moeda exclusiva do Khaaos Run.`;
}
// Cofre real no QG (veredito Lucas 2026-12-23 01:33: card abria só
// placeholder "Em breve"). A página React /bank não mora no root
// estático de gcodegames.top (game-runtime/dist), então o Bankhaaos
// vive neste painel e lê a mesma API autoritativa do servidor.
export const BANK_API = Object.freeze({
  account: '/api/bank',
  transactions: '/api/bank/transactions',
  transfer: '/api/bank/transfer',
});
export const KRC_VAULTS = Object.freeze([
  Object.freeze({ id: 'weapons', field: 'weaponsBalance', name: 'Conta Principal', role: 'Saldo de operação: arsenal, forja, reparos e empréstimos.' }),
  Object.freeze({ id: 'bonus', field: 'bonusBalance', name: 'Conta Bônus', role: 'Recompensas internas de progressão e eventos.' }),
  Object.freeze({ id: 'fbm', field: 'fbmBalance', name: 'FBM — Fundo Battle Million', role: 'Registro interno protegido do fundo, sem prêmio externo.' }),
]);
// Espelho exato de shared/krc.ts (chunk leve sem imports): minor units
// inteiros, nunca float; inválido -> null, nunca zero inventado.
export function formatKrcAmount(value) {
  if (value === null || value === undefined) return null;
  const m = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!m) return null;
  const minor = BigInt(m[2]) * 100n + BigInt((m[3] ?? '').padEnd(2, '0') || '0');
  const abs = minor < 0n ? -minor : minor;
  const whole = String(abs / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${m[1] === '-' && minor !== 0n ? '-' : ''}${whole},${String(abs % 100n).padStart(2, '0')}`;
}
export function bankView(account) {
  if (!account || typeof account !== 'object') return null;
  const vaults = KRC_VAULTS.map((v) => ({ ...v, balance: formatKrcAmount(account[v.field]) }));
  if (vaults.some((v) => v.balance === null)) return null;
  let total = 0n;
  for (const v of KRC_VAULTS) {
    const m = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(account[v.field]).trim());
    total += (m[1] === '-' ? -1n : 1n) * (BigInt(m[2]) * 100n + BigInt((m[3] ?? '').padEnd(2, '0') || '0'));
  }
  const abs = total < 0n ? -total : total;
  const whole = String(abs / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return { vaults, total: `${total < 0n ? '-' : ''}${whole},${String(abs % 100n).padStart(2, '0')}` };
}
// Estado do cofre a partir da resposta do servidor: ready com saldos
// reais, auth sem sessão, error honesto. Nenhum estado inventa saldo.
export async function loadBankhaaos(fetchFn = globalThis.fetch) {
  let res;
  try { res = await fetchFn(BANK_API.account, { credentials: 'include' }); }
  catch { return { kind: 'error' }; }
  if (res.status === 401 || res.status === 403) return { kind: 'auth' };
  if (!res.ok) return { kind: 'error' };
  const view = bankView(await res.json().catch(() => null));
  if (!view) return { kind: 'error' };
  let transactions = null;
  try {
    const txRes = await fetchFn(BANK_API.transactions, { credentials: 'include' });
    if (txRes.ok) { const data = await txRes.json().catch(() => null); if (Array.isArray(data)) transactions = data; }
  } catch { transactions = null; }
  return { kind: 'ready', ...view, transactions };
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

// Chave do aparelho (Lucas, 2026-12-25): segredo aleatório gerado
// neste aparelho e guardado na conta local; o servidor guarda só o
// hash. É ela que o botão Confirmar apresenta — jogador já logado
// não digita senha de novo para sincronizar as Guildas.
export function newDeviceKey(random = globalThis.crypto) {
  const bytes = new Uint8Array(32);
  random.getRandomValues(bytes);
  return toHex(bytes.buffer);
}
export function ensureDeviceKey(account, random = globalThis.crypto) {
  if (!account) return { account, deviceKey: null, created: false };
  if (typeof account.deviceKey === 'string' && account.deviceKey.length >= 32) {
    return { account, deviceKey: account.deviceKey, created: false };
  }
  const deviceKey = newDeviceKey(random);
  return { account: { ...account, deviceKey }, deviceKey, created: true };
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
    guildProfile: null,
    guildRole: null,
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

export function bindPlatformEntry({ doc = document, storage = localStorage, sessionStorage: sessionStore = globalThis.sessionStorage, location = globalThis.location, setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout, fetchFn = globalThis.fetch } = {}) {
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
  let serverSession = readJson(storage, SERVER_SESSION_KEY);
  let serverGuild = null;
  let guildSyncing = false;
  const apiBase = guildApiBase(location);
  let openingTimer = null;

  let currentPanel = 'wari';
  const announcePanelMusic = (panel) => {
    const slot = musicSlotForQgPanel(panel);
    try { globalThis.__krQgMusicSlot = slot; } catch { /* best-effort */ }
    try {
      const view = doc.defaultView || globalThis;
      view.dispatchEvent?.(new view.CustomEvent(QG_PANEL_MUSIC_EVENT, { detail: { panel, slot } }));
    } catch { /* música nunca quebra o painel */ }
  };
  const show = (step) => {
    hideAllPasswords();
    resetDeleteArms();
    for (const el of steps) el.classList.toggle('hidden', el.dataset.step !== step);
    root.dataset.step = step;
    if (step === 'freeze') renderFreeze();
    if (step === 'qg') { renderQg(); announcePanelMusic(currentPanel); }
    if (step === 'register' || step === 'login') renderExistingAccount();
  };
  const status = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  const saveAccount = () => storage.setItem(PLATFORM_ACCOUNT_KEY, JSON.stringify(account));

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
    storage.removeItem(SERVER_SESSION_KEY);
    account = null; session = null; serverSession = null; serverGuild = null;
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


  // Bandeira da guilda (Lucas, 2026-12-25): hero mostra a bandeira
  // escolhida; a grade das 17 só abre para o Alto Líder escolher.
  let guildBannerGridBuilt = false;
  function renderGuildBanner() {
    const hero = $('#guildBannerHero');
    const chosen = guildBannerById(serverGuild?.banner || account?.guildBanner);
    if (hero) {
      hero.innerHTML = chosen.sigil === 'fundador'
        ? '<img class="qg-guild-banner" src="assets/qg-wari/guild-banner.webp" alt="Estandarte de guerra da Guilda" />'
        : guildBannerSvg(chosen);
    }
    if ($('#guildBannerName')) $('#guildBannerName').textContent = account?.guild
      ? `Bandeira da guilda: ${chosen.name} — ${chosen.motto}`
      : `Bandeiras das Guildas: 17 estandartes oficiais. A primeira é o ${GUILD_BANNERS[0].name}; o Alto Líder escolhe a da guilda.`;
    const isLeader = account?.guildRole === GUILD_TOP_ROLE || serverGuild?.myRole === GUILD_TOP_ROLE;
    const card = $('#guildBannerCard');
    card?.classList.toggle('hidden', !account?.guild);
    if ($('#guildBannerHint')) $('#guildBannerHint').textContent = isLeader
      ? 'Você é o Alto Líder: toque numa das 17 bandeiras para hastear na sua guilda.'
      : 'Só o Alto Líder escolhe a bandeira da guilda.';
    const grid = $('#guildBannerGrid');
    if (!grid || !account?.guild) return;
    if (!guildBannerGridBuilt && doc.createElement) {
      guildBannerGridBuilt = true;
      grid.textContent = '';
      for (const banner of GUILD_BANNERS) {
        const btn = doc.createElement('button');
        btn.type = 'button'; btn.className = 'qg-guild-banner-option';
        btn.dataset.bannerId = banner.id;
        btn.setAttribute?.('aria-label', `Bandeira ${banner.name}`);
        btn.innerHTML = banner.sigil === 'fundador'
          ? '<img src="assets/qg-wari/guild-banner.webp" alt="" />'
          : guildBannerSvg(banner);
        const label = doc.createElement('span'); label.textContent = banner.name;
        btn.appendChild?.(label);
        grid.appendChild?.(btn);
      }
    }
    for (const btn of root.querySelectorAll('[data-banner-id]')) {
      const active = btn.dataset.bannerId === chosen.id;
      btn.classList?.toggle?.('active', active);
      btn.disabled = !isLeader;
      btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
    }
  }
  function renderQg() {
    if (!account) return;
    const qgAvatar = $('#qgAvatar'); if (qgAvatar) qgAvatar.alt = `Avatar Zheers de ${account.name}`;
    $('#qgName').textContent = account.name;
    if ($('#qgMenuName')) $('#qgMenuName').textContent = account.name;
    $('#qgRank').textContent = account.enlistedAt ? 'ZHEERS · EP555' : 'RECRUTA · ALISTAMENTO PENDENTE';
    $('#qgXp').textContent = String(account.xp ?? 0);
    $('#qgGuild').textContent = account.guild ? `${account.guild} · ${guildRoleLabel(account)}` : 'Sem Guilda';
    if ($('#qgHardSkill')) $('#qgHardSkill').textContent = account.specialization || '—';
    if ($('#qgAccountData')) $('#qgAccountData').textContent = `${account.name} · ${account.email} · ${account.enlistedAt ? 'Zheers alistado (EP555)' : 'Recruta, alistamento pendente'} · Accur/XP ${account.xp ?? 0}`;
    if ($('#qgRankText')) $('#qgRankText').textContent = `Accur/XP ${account.xp ?? 0} neste aparelho. Posição no Rank XP e ranking de guilda entram com o servidor — nenhum número é inventado aqui.`;
    const accur = Math.max(0, Math.min(1000, Number(account.xp) || 0));
    if ($('#qgAccurText')) $('#qgAccurText').textContent = `${accur} / 1000`;
    if ($('#qgAccurBar')?.style) $('#qgAccurBar').style.width = `${Math.max(2, accur / 10)}%`;
    if ($('#qgVlBar')?.style) $('#qgVlBar').style.width = '100%';
    if ($('#qgVdBar')?.style) $('#qgVdBar').style.width = '60%';
    if ($('#guildCurrent')) $('#guildCurrent').textContent = account.guild ? `Guilda atual: ${account.guild}${account.guildProfile ? ` · perfil ${account.guildProfile}` : ''} · Posição na Guilda: ${guildRoleLabel(account)}${serverGuild ? ' (servidor)' : ''}` : 'Sem guilda.';
    const guildCmds = guildCommandsVisible(account);
    $('#guildCreateCard')?.classList.toggle('hidden', !guildCmds);
    $('#guildJoinCard')?.classList.toggle('hidden', !guildCmds);
    $('#guildLeaveBtn')?.classList.toggle('hidden', guildCmds);
    if ($('#guildTopOccupant')) $('#guildTopOccupant').textContent = serverGuild?.leader ? `${serverGuild.leader.name} — Alto Líder (servidor)` : (account.guildRole === GUILD_TOP_ROLE ? `Você — ${account.name}, Alto Líder (fundador)` : (account.guild ? 'Aguardando sincronização com o servidor — fundador ocupa este posto' : 'Vaga — aguardando nomeação'));
    if ($('#guildMeta')) $('#guildMeta').textContent = serverGuild ? `Membros reais: ${serverGuild.memberCount}/100 · pontuação da guilda ${serverGuild.score} Accur/XP (soma do servidor) · sem fogo amigo interno.` : 'Até 100 membros · sem fogo amigo interno · ranking pela soma do Accur/XP dos membros.';
    renderGuildBanner();
    if ($('#wariSpecCurrent')) $('#wariSpecCurrent').textContent = account.specialization ? `Hard Skill / Especialização Bélica: ${account.specialization}` : (account.enlistedAt ? 'Hard Skill / Especialização Bélica: escolha abaixo.' : 'Hard Skill / Especialização Bélica: conquistada após o alistamento EP555.');
    if ($('#bankStatus')) $('#bankStatus').textContent = bankStatusText(account);
    $('#qgEnlistBtn').classList.toggle('hidden', Boolean(account.enlistedAt));
    $('#qgIncursionBtn').classList.toggle('hidden', !account.enlistedAt);
    const world = qgWorldFor(params, storage, $('#qgWorldSelect')?.value);
    if ($('#qgWorldSelect')) { $('#qgWorldSelect').value = world; $('#qgWorldSelect').disabled = false; }
    status('#qgStatus', `Mundo da incursão: ${world}. CIGKV é o start oficial; nesta fase todos os mundos são experimentáveis pelo QG.`);
    $('#qgIncursionBtn').textContent = `ENTRAR EM PARTIDA — ${world.toUpperCase()}`;
  }

  const guildErrorText = (error) => GUILD_ERROR_TEXT[error?.code] || 'Servidor de guildas indisponível agora. Nada foi alterado sem confirmação.';
  async function syncServerAccount(input, mode) {
    try {
      const data = mode === 'register'
        ? await guildApi(fetchFn, apiBase, null, 'POST', '/auth/register', input)
        : await guildApi(fetchFn, apiBase, null, 'POST', '/auth/login', { email: input.email, password: input.password });
      serverSession = { token: data.token, userId: data.user.id, email: input.email.trim().toLowerCase(), at: Date.now() };
      storage.setItem(SERVER_SESSION_KEY, JSON.stringify(serverSession));
      // Vínculo do aparelho nesta sessão autenticada: daqui em diante
      // o botão Confirmar sincroniza sem pedir senha (Lucas, 2026-12-25).
      try {
        const ensured = ensureDeviceKey(account);
        if (ensured.deviceKey) {
          account = ensured.account; saveAccount();
          await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/auth/device-confirm', { deviceKey: ensured.deviceKey });
        }
      } catch { /* vínculo tenta de novo no próximo login/Confirmar */ }
      return true;
    } catch (error) {
      if (mode === 'register' && error?.code === 'email_taken') return syncServerAccount(input, 'login');
      return false;
    }
  }
  function renderServerGuild() {
    $('#guildSyncCard')?.classList.toggle('hidden', Boolean(serverSession?.token));
    const state = $('#guildSyncState');
    if (state) state.textContent = serverGuild
      ? `Sincronizado com o servidor — ${serverGuild.memberCount} membro(s) real(is), pontuação ${serverGuild.score} Accur/XP.`
      : (serverSession ? 'Sincronizado com o servidor — você ainda não está em uma guilda.' : 'Sem sessão do servidor: toque em Confirmar abaixo para sincronizar as Guildas — você já está logado. Nada é inventado aqui.');
    for (const el of root.querySelectorAll('[data-guild-role]')) {
      const occupant = serverGuild?.command?.[el.dataset.guildRole];
      el.textContent = occupant ? `${occupant.name} — ${occupant.xp} Accur/XP (servidor)` : 'Vaga — aguardando nomeação';
    }
    const coord = $('#guildCoordination');
    if (coord) {
      const c = serverGuild?.coordination;
      const names = (list) => (list?.length ? list.map((m) => m.name).join(', ') : 'vagas');
      coord.textContent = c ? `Espioes: ${names(c.espioes)} · Armeiros: ${names(c.armeiros)} · Especialistas: ${names(c.especialistas)} (computado por XP real)` : '10 vagas — computadas por XP real do servidor';
    }
    const membersEl = $('#guildMembers');
    if (membersEl) membersEl.textContent = serverGuild?.members?.length
      ? serverGuild.members.map((m) => `${m.name} (${m.roleLabel}, ${m.xp} XP)`).join(' · ')
      : 'Aguardando membros reais';
    const appointSel = $('#guildAppointMember');
    if (appointSel && doc.createElement) {
      appointSel.textContent = '';
      for (const m of (serverGuild?.members || []).filter((x) => x.role !== GUILD_TOP_ROLE)) {
        const opt = doc.createElement('option'); opt.value = m.userId; opt.textContent = `${m.name} — ${m.roleLabel}`; appointSel.appendChild?.(opt);
      }
    }
    const trenchesState = $('#guildTrenchesState');
    if (trenchesState && serverGuild) trenchesState.textContent = `Trincheiras ${serverGuild.trenches.open ? 'ABERTAS' : 'FECHADAS'} · XP mínimo de aceite ${serverGuild.trenches.minXp} (servidor).`;
    if ($('#guildTrenchesMinXp') && serverGuild) $('#guildTrenchesMinXp').value = String(serverGuild.trenches.minXp);
  }
  async function refreshGuilds() {
    if (guildSyncing || !account) return;
    if (!serverSession?.token) { renderServerGuild(); return; }
    guildSyncing = true;
    try {
      let me = await guildApi(fetchFn, apiBase, serverSession.token, 'GET', '/guilds/me');
      // Migração honesta da guilda local legada: servidor vazio + guilda
      // neste aparelho = fundar/entrar de verdade; conflito é nomeado.
      if (!me.guild && account.guild) {
        try {
          me = { ...me, guild: await migrateLegacyGuild(fetchFn, apiBase, serverSession.token, account) };
          status('#guildStatus', `Guilda ${account.guild} sincronizada no servidor.`);
        } catch (error) {
          status('#guildStatus', `Sua guilda local ainda não sincronizou: ${guildErrorText(error)}`);
        }
      }
      serverGuild = me.guild;
      if (serverGuild && account.guildBannerPending && serverGuild.myRole === GUILD_TOP_ROLE
        && guildBannerById(serverGuild.banner).id !== account.guildBannerPending) {
        try {
          const out = await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/guilds/me/banner', { banner: account.guildBannerPending });
          serverGuild = out.guild;
        } catch { /* escolha local segue pendente, nomeada na tela */ }
      }
      const pendingBanner = serverGuild && guildBannerById(serverGuild.banner).id === account.guildBannerPending ? null : account.guildBannerPending;
      account = { ...accountFromServerGuild(account, serverGuild), xp: me.user?.xp ?? account.xp, guildBannerPending: pendingBanner || null };
      saveAccount(); renderQg(); renderServerGuild();
      const ranking = await guildApi(fetchFn, apiBase, serverSession.token, 'GET', '/guilds');
      const rankingEl = $('#guildRanking');
      if (rankingEl) rankingEl.textContent = ranking.guilds.length
        ? ranking.guilds.map((g, i) => `${i + 1}º ${g.name} — bandeira ${guildBannerById(g.banner).name} · ${g.score} Accur/XP · ${g.memberCount}/100 membros · Alto Líder ${g.leaderName || '—'}`).join('\n')
        : 'Nenhuma guilda no servidor ainda. Funde a primeira.';
      if (serverGuild) {
        const chat = await guildApi(fetchFn, apiBase, serverSession.token, 'GET', '/guilds/me/chat');
        if ($('#guildChatList')) $('#guildChatList').textContent = chat.messages.length ? chat.messages.map((m) => `${m.name}: ${m.text}`).join('\n') : 'Sem mensagens ainda.';
        const mural = await guildApi(fetchFn, apiBase, serverSession.token, 'GET', '/guilds/me/mural');
        if ($('#guildMuralList')) $('#guildMuralList').textContent = mural.posts.length ? mural.posts.map((m) => `${m.title} — ${m.text} (${m.name})`).join('\n') : 'Nenhum aviso publicado ainda.';
      }
    } catch (error) {
      if (error?.status === 401) { serverSession = null; storage.removeItem(SERVER_SESSION_KEY); }
      status('#guildStatus', guildErrorText(error));
      renderServerGuild();
    } finally { guildSyncing = false; }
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
      const synced = await syncServerAccount(input, 'register');
      status('#registerStatus', synced ? '' : 'Conta criada neste aparelho; servidor indisponível agora — Guildas sincronizam no próximo login.');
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
    await syncServerAccount({ name: account.name, email: input.email, password: input.password }, 'login')
      .then(async (ok) => { if (!ok) await syncServerAccount({ name: account.name, email: input.email, password: input.password }, 'register'); });
    show('qg');
  });
  $('#loginToRegister').addEventListener('click', () => show('register'));

  // 4) QG em camadas + sair/apagar (LGPD local).
  $('#qgLogoutBtn').addEventListener('click', () => {
    storage.removeItem(PLATFORM_SESSION_KEY); session = null;
    storage.removeItem(SERVER_SESSION_KEY); serverSession = null; serverGuild = null;
    show('freeze');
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
    currentPanel = target;
    announcePanelMusic(target);
    for (const el of panels) el.classList.toggle('hidden', el.dataset.qgPanel !== target);
    for (const card of root.querySelectorAll('[data-qg-card]')) {
      card.classList?.toggle?.('active', card.dataset.qgCard === target);
    }
    status('#qgStatus', '');
    // Lucas 2026-12-23 18:35 BRT (G100, retrato): "Botões estáticos ...
    // sem acesso a Guilda". O painel abria acima, fora do campo de
    // visão — para o dedo, nada mudava na tela. Abrir painel rola até
    // ele: o toque tem resposta visível em qualquer orientação.
    const panel = panels.find((el) => el.dataset.qgPanel === target);
    panel?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    if (target === 'bank') void refreshBankhaaos();
    if (target === 'guild') void refreshGuilds();
    if (target === 'mapa') renderWorldMap(qgWorldFor(params, storage, $('#qgWorldSelect')?.value));
  };
  // Bankhaaos real: abrir o card lê o cofre no servidor e desenha
  // total, três cofres e extrato; sem sessão/erro, estado honesto
  // com tentar de novo — nunca placeholder, nunca saldo inventado.
  let bankLoading = false;
  async function refreshBankhaaos() {
    if (bankLoading || !$('#bankVaults')) return;
    bankLoading = true;
    status('#bankState', 'Abrindo o cofre…');
    const state = await loadBankhaaos(fetchFn);
    bankLoading = false;
    const vaultsEl = $('#bankVaults');
    const txEl = $('#bankTransactions');
    if (state.kind !== 'ready') {
      if ($('#bankTotal')) $('#bankTotal').textContent = '—';
      if (vaultsEl) vaultsEl.textContent = '';
      if (txEl) txEl.textContent = '';
      status('#bankState', state.kind === 'auth'
        ? 'Entre com sua conta do servidor para abrir o cofre. Seu saldo KRC fica registrado no Bankhaaos — nenhum valor é mostrado sem confirmação do servidor.'
        : 'Não foi possível ler seu saldo no servidor agora. Nenhum valor é exibido sem confirmação — toque em tentar de novo.');
      return;
    }
    if ($('#bankTotal')) $('#bankTotal').textContent = `${state.total} KRC NO COFRE`;
    status('#bankState', '1 KRC = 100 centi-KRC. Moeda interna do jogo, registrada no ledger do Bankhaaos — sem saque e sem promessa de dinheiro real.');
    if (vaultsEl && doc.createElement) {
      vaultsEl.textContent = '';
      for (const vault of state.vaults) {
        const cell = doc.createElement('div');
        cell.className = 'qg-bank-cell';
        const title = doc.createElement('strong'); title.textContent = vault.name;
        const balance = doc.createElement('span'); balance.className = 'qg-bank-balance'; balance.textContent = `${vault.balance} KRC`;
        const role = doc.createElement('small'); role.textContent = vault.role;
        cell.appendChild?.(title); cell.appendChild?.(balance); cell.appendChild?.(role);
        vaultsEl.appendChild?.(cell);
      }
    }
    if (txEl && doc.createElement) {
      txEl.textContent = '';
      if (state.transactions === null) {
        const p = doc.createElement('p'); p.textContent = 'Extrato indisponível agora. Seu saldo não foi alterado por esta leitura.'; txEl.appendChild?.(p);
      } else if (!state.transactions.length) {
        const p = doc.createElement('p'); p.textContent = 'Nenhuma movimentação registrada ainda. Quando a KRC entrar ou sair, ela aparece aqui.'; txEl.appendChild?.(p);
      } else {
        for (const tx of state.transactions.slice(0, 50)) {
          const row = doc.createElement('div'); row.className = 'qg-bank-tx';
          const label = doc.createElement('span'); label.textContent = tx.description || tx.type || 'Movimentação';
          const amount = doc.createElement('strong'); amount.textContent = `${formatKrcAmount(tx.amountKrc) ?? '—'} KRC`;
          row.appendChild?.(label); row.appendChild?.(amount);
          txEl.appendChild?.(row);
        }
      }
    }
  }
  $('#bankRetryBtn')?.addEventListener('click', () => void refreshBankhaaos());
  $('#bankTransferBtn')?.addEventListener('click', async () => {
    const amount = String($('#bankTransferAmount')?.value || '').trim().replace(',', '.');
    const destination = $('#bankTransferDest')?.value;
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) { status('#bankTransferStatus', 'Informe um valor em KRC maior que zero.'); return; }
    try {
      const res = await fetchFn(BANK_API.transfer, {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': globalThis.crypto?.randomUUID?.() || `qg-${Date.now()}` },
        body: JSON.stringify({ amountKrc: amount, destination }),
      });
      if (res.status === 402) { status('#bankTransferStatus', 'Saldo insuficiente na Conta Principal para esta transferência.'); return; }
      if (res.status === 401 || res.status === 403) { status('#bankTransferStatus', 'Entre com sua conta do servidor para transferir.'); return; }
      if (!res.ok) { status('#bankTransferStatus', 'Transferência não confirmada pelo servidor. Nada foi debitado sem confirmação.'); return; }
      status('#bankTransferStatus', 'Transferência registrada no Bankhaaos.');
      await refreshBankhaaos();
    } catch { status('#bankTransferStatus', 'Transferência não confirmada pelo servidor. Nada foi debitado sem confirmação.'); }
  });
  for (const card of root.querySelectorAll('[data-qg-card]')) {
    card.addEventListener('click', () => openPanel(card.dataset.qgCard));
  }
  for (const btn of root.querySelectorAll('[data-qg-back]')) {
    btn.addEventListener('click', () => openPanel(null));
  }
  // Mapa dos Mundos (Lucas, 2026-12-24): tocar num mundo mostra o
  // mapa ilustrado dele na hora, dentro do painel e no campo de visão
  // — nunca só troca um seletor abaixo da dobra em silêncio.
  function renderWorldMap(world) {
    const name = normalizeQgWorld(world);
    const map = WORLD_MAPS[name];
    const art = $('#worldMapArt');
    if (art) art.innerHTML = worldMapSvg(name);
    if ($('#worldMapTitle')) $('#worldMapTitle').textContent = map.title;
    if ($('#worldMapDesc')) $('#worldMapDesc').textContent = map.desc;
    const legend = $('#worldMapPois');
    if (legend && doc.createElement) {
      legend.textContent = '';
      map.pois.forEach((poi, i) => {
        const chip = doc.createElement('span');
        chip.className = 'qg-map-poi-chip';
        chip.textContent = `${i + 1} · ${poi.label}`;
        legend.appendChild?.(chip);
      });
    }
    for (const btn of root.querySelectorAll('[data-qg-world]')) {
      const active = normalizeQgWorld(btn.dataset.qgWorld) === name;
      btn.classList?.toggle?.('active', active);
      btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
    }
    status('#worldMapStatus', `Mapa de ${name} aberto. Mundo da incursão: ${name}.`);
  }
  for (const btn of root.querySelectorAll('[data-qg-world]')) {
    btn.addEventListener('click', () => {
      const world = normalizeQgWorld(btn.dataset.qgWorld);
      if ($('#qgWorldSelect')) $('#qgWorldSelect').value = world;
      try { storage.setItem(QG_WORLD_KEY, world); } catch { /* segue */ }
      renderQg();
      renderWorldMap(world);
      $('#worldMapFigure')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      status('#qgStatus', `Mundo da incursão: ${world}.`);
    });
  }
  renderWorldMap(qgWorldFor(params, storage, $('#qgWorldSelect')?.value));
  // Arsenal do War'I → PackBack Tática: grade de itens com detalhe;
  // tocar num item mostra a descrição, enviar grava o slot do pack.
  let packback = normalizeWarBag(readJson(storage, WARBAG_KEY));
  let selectedItemId = packback.items[0]?.id || 'pistola';
  const savePackback = () => storage.setItem(WARBAG_KEY, JSON.stringify(packback));
  const renderPackback = () => {
    if ($('#packbackSummary')) $('#packbackSummary').textContent = `PackBack Tática: ${packbackSummary(packback)}`;
    const grid = $('#packbackGrid');
    if (!grid || !doc.createElement) return;
    grid.textContent = '';
    // Grade de espaços: item distinto = 1 espaço, quantidade empilha.
    for (let slot = 0; slot < PACKBACK_SPACES; slot += 1) {
      const entry = packback.items[slot];
      const cell = doc.createElement('div');
      cell.className = 'qg-packback-slot' + (entry ? ' filled' : ' empty');
      if (!entry) { cell.textContent = 'Espaço livre'; grid.appendChild?.(cell); continue; }
      const item = arsenalItem(entry.id);
      const label = doc.createElement('span');
      label.className = 'qg-packback-slot-name';
      label.textContent = entry.qty > 1 ? `${item.name} ×${entry.qty}` : item.name;
      cell.appendChild?.(label);
      const controls = doc.createElement('span');
      controls.className = 'qg-packback-qty';
      for (const [delta, glyph, aria] of [[-1, '−', 'Diminuir quantidade'], [1, '+', 'Aumentar quantidade']]) {
        const btn = doc.createElement('button');
        btn.type = 'button'; btn.textContent = glyph;
        btn.setAttribute?.('aria-label', `${aria} de ${item.name}`);
        btn.addEventListener('click', () => {
          packback = packbackWithQty(packback, entry.id, entry.qty + delta);
          savePackback(); renderArsenal();
        });
        controls.appendChild?.(btn);
      }
      const remove = doc.createElement('button');
      remove.type = 'button'; remove.textContent = 'RETIRAR';
      remove.setAttribute?.('aria-label', `Retirar ${item.name} da PackBack`);
      remove.addEventListener('click', () => {
        packback = packbackWithoutItem(packback, entry.id);
        savePackback(); renderArsenal();
        status('#warbagStatus', `${item.name} retirado. PackBack: ${packbackSummary(packback)}.`);
      });
      controls.appendChild?.(remove);
      cell.appendChild?.(controls);
      grid.appendChild?.(cell);
    }
    // Itens do Arsenal fora da grade: toque adiciona (1 espaço).
    const picker = $('#packbackPicker');
    if (picker) {
      picker.textContent = '';
      for (const item of WARI_ARSENAL) {
        if (packbackHasItem(packback, item.id)) continue;
        const btn = doc.createElement('button');
        btn.type = 'button'; btn.className = 'qg-packback-add';
        btn.textContent = `+ ${item.name}`;
        btn.addEventListener('click', () => {
          const before = packbackSpacesUsed(packback);
          packback = packbackWithItem(packback, item.id);
          savePackback(); renderArsenal();
          status('#warbagStatus', packbackSpacesUsed(packback) > before
            ? `${item.name} na PackBack. ${packbackSummary(packback)}.`
            : `PackBack cheia: ${PACKBACK_SPACES} espaços ocupados. Retire um item antes.`);
        });
        picker.appendChild?.(btn);
      }
    }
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
        + (!item.locked && packbackHasItem(packback, item.id) ? ' in-pack' : '');
      btn.dataset.itemId = item.id;
      btn.setAttribute?.('role', 'option');
      btn.setAttribute?.('aria-selected', item.id === selectedItemId ? 'true' : 'false');
      if (item.img && doc.createElement) {
        const img = doc.createElement('img');
        img.src = item.img; img.alt = ''; img.loading = 'lazy'; img.className = 'qg-arsenal-img';
        btn.appendChild?.(img);
        const label = doc.createElement('span');
        label.textContent = item.name; label.className = 'qg-arsenal-label';
        btn.appendChild?.(label);
      } else {
        btn.textContent = `${item.icon} ${item.name}`;
      }
      btn.addEventListener('click', () => { selectedItemId = item.id; renderArsenal(); });
      grid.appendChild?.(btn);
    }
    const item = arsenalItem(selectedItemId);
    if (item) {
      if ($('#wariItemName')) $('#wariItemName').textContent = item.name;
      if ($('#wariItemType')) $('#wariItemType').textContent = item.type || 'TYPE: Slot do Arsenal';
      if ($('#wariItemDesc')) $('#wariItemDesc').textContent = item.desc;
      const detailImg = $('#wariItemImg');
      if (detailImg) {
        if (item.img) { detailImg.src = item.img; detailImg.alt = item.name; detailImg.classList?.remove('hidden'); }
        else detailImg.classList?.add('hidden');
      }
      const attrsEl = $('#wariItemAttrs');
      if (attrsEl) {
        attrsEl.textContent = '';
        for (const [k, v] of (item.attrs || [['ORIGEM', 'Pilhagem / Forja'], ['ESTADO', 'Slot vazio nesta fase']])) {
          const li = doc.createElement('li');
          const b = doc.createElement('b'); b.textContent = k;
          const span = doc.createElement('span'); span.textContent = v;
          li.appendChild?.(b); li.appendChild?.(span); attrsEl.appendChild?.(li);
        }
      }
      const send = $('#wariToPackBtn');
      if (send) {
        send.disabled = !item.pack;
        send.textContent = item.pack
          ? (packbackHasItem(packback, item.id) ? 'NA PACKBACK — RETIRAR' : 'ENVIAR PARA A PACKBACK TÁTICA')
          : 'SLOT AINDA VAZIO — PILHAGEM / FORJA';
      }
    }
    renderPackback();
  };
  $('#wariToPackBtn')?.addEventListener('click', () => {
    const item = arsenalItem(selectedItemId);
    if (!item?.pack) { status('#wariStatus', 'Este slot do Arsenal ainda está vazio: pilhagem e Forja abastecem depois.'); return; }
    if (packbackHasItem(packback, selectedItemId)) {
      packback = packbackWithoutItem(packback, selectedItemId);
      savePackback(); renderArsenal();
      status('#wariStatus', `${item.name} retirado da PackBack Tática. PackBack: ${packbackSummary(packback)}.`);
      return;
    }
    const before = packbackSpacesUsed(packback);
    packback = packbackWithItem(packback, selectedItemId);
    savePackback(); renderArsenal();
    status('#wariStatus', packbackSpacesUsed(packback) > before
      ? `${item.name} na PackBack Tática. PackBack: ${packbackSummary(packback)}.`
      : `PackBack cheia: ${PACKBACK_SPACES} espaços ocupados. Retire um item antes.`);
  });
  renderArsenal();
  // Confirmar (Lucas, 2026-12-25): já logado neste aparelho, sem
  // senha de novo e sem botão estático — toque responde na hora
  // (botão trava, texto muda, estado dentro do cartão) e a sessão do
  // servidor nasce da chave do aparelho. Servidor fora ou conta sem
  // vínculo = mensagem honesta no cartão, nada fingido.
  let guildConfirming = false;
  $('#guildSyncBtn')?.addEventListener('click', async () => {
    if (!account || guildConfirming) return;
    guildConfirming = true;
    const btn = $('#guildSyncBtn');
    const label = btn?.textContent;
    if (btn) { btn.disabled = true; btn.textContent = 'SINCRONIZANDO…'; }
    status('#guildSyncStatus', 'Confirmando sua sessão e sincronizando a guilda com o servidor…');
    try {
      const ensured = ensureDeviceKey(account);
      account = ensured.account; saveAccount();
      const data = await guildApi(fetchFn, apiBase, null, 'POST', '/auth/device-confirm', {
        name: account.name, email: account.email, deviceKey: ensured.deviceKey,
      });
      serverSession = { token: data.token, userId: data.user.id, email: account.email, at: Date.now() };
      storage.setItem(SERVER_SESSION_KEY, JSON.stringify(serverSession));
      status('#guildSyncStatus', 'Confirmado. Sincronizando sua guilda…');
      renderServerGuild();
      await refreshGuilds();
      if (serverGuild) {
        status('#guildStatus', `Guilda ${serverGuild.name} sincronizada — sua posição: ${guildRoleLabel(account)}.`);
      }
    } catch (error) {
      const text = error?.code === 'device_not_linked'
        ? GUILD_ERROR_TEXT.device_not_linked
        : 'Servidor de guildas indisponível agora. Sua guilda local está guardada; toque em Confirmar de novo quando o servidor responder.';
      status('#guildSyncStatus', text);
      status('#guildStatus', text);
      renderServerGuild();
    } finally {
      guildConfirming = false;
      if (btn) { btn.disabled = false; btn.textContent = label || 'CONFIRMAR'; }
    }
  });
  const guildAct = async (kind) => {
    if (!serverSession?.token) { status('#guildStatus', 'Toque em Confirmar no cartão de sincronização para conectar ao servidor de guildas.'); return; }
    if (serverGuild) { status('#guildStatus', `Você já está na guilda ${serverGuild.name}. Saia antes de fundar ou entrar em outra.`); return; }
    try {
      const out = kind === 'found'
        ? await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/guilds', { name: $('#guildName')?.value, profile: $('#guildProfile')?.value })
        : await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/guilds/join', { name: $('#guildJoinName')?.value });
      serverGuild = out.guild;
      account = accountFromServerGuild(account, serverGuild);
      saveAccount(); renderQg(); renderServerGuild();
      status('#guildStatus', kind === 'found'
        ? `Você fundou a guilda ${serverGuild.name} no servidor e ocupa o posto mais alto: Alto Líder.`
        : `Você entrou na guilda ${serverGuild.name} no servidor como membro.`);
      void refreshGuilds();
    } catch (error) { status('#guildStatus', guildErrorText(error)); }
  };
  $('#guildCreateBtn')?.addEventListener('click', () => void guildAct('found'));
  $('#guildJoinBtn')?.addEventListener('click', () => void guildAct('join'));
  let guildLeaveArmed = false;
  $('#guildLeaveBtn')?.addEventListener('click', async () => {
    if (!serverGuild && !account?.guild) { status('#guildStatus', 'Você não está em nenhuma guilda.'); return; }
    if (!guildLeaveArmed) { guildLeaveArmed = true; status('#guildStatus', `Toque de novo para confirmar a saída da guilda ${account.guild}.`); return; }
    guildLeaveArmed = false;
    try {
      if (serverSession?.token && serverGuild) await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/guilds/me/leave', {});
      serverGuild = null;
      account = leaveGuild(account); saveAccount(); renderQg(); renderServerGuild();
      status('#guildStatus', 'Você saiu da guilda no servidor. Fundar Guilda e Entrar em Guilda voltaram.');
      void refreshGuilds();
    } catch (error) { status('#guildStatus', guildErrorText(error)); }
  });
  const guildPost = async (route, body, okText) => {
    if (!serverSession?.token) { status('#guildStatus', 'Toque em Confirmar no cartão de sincronização para conectar ao servidor de guildas.'); return null; }
    try {
      const out = await guildApi(fetchFn, apiBase, serverSession.token, 'POST', route, body);
      if (out.guild) { serverGuild = out.guild; account = accountFromServerGuild(account, serverGuild); saveAccount(); renderQg(); renderServerGuild(); }
      status('#guildStatus', okText);
      void refreshGuilds();
      return out;
    } catch (error) { status('#guildStatus', guildErrorText(error)); return null; }
  };
  $('#guildBannerGrid')?.addEventListener('click', async (event) => {
    const btn = event.target?.closest?.('[data-banner-id]');
    if (!btn || btn.disabled) return;
    const banner = guildBannerById(btn.dataset.bannerId);
    const next = chooseGuildBanner(account, banner.id);
    if (next === account) { status('#guildStatus', 'Só o Alto Líder escolhe a bandeira da guilda.'); return; }
    account = { ...next, guildBannerPending: banner.id };
    saveAccount(); renderQg();
    if (!serverSession?.token) {
      status('#guildStatus', `Bandeira ${banner.name} hasteada neste aparelho. Sincroniza com o servidor no próximo login.`);
      return;
    }
    const out = await guildPost('/guilds/me/banner', { banner: banner.id }, `Bandeira ${banner.name} hasteada e salva no servidor.`);
    if (out?.guild) { account = { ...account, guildBannerPending: null }; saveAccount(); renderQg(); }
  });
  $('#guildAppointBtn')?.addEventListener('click', () => void guildPost('/guilds/me/appoint', { userId: $('#guildAppointMember')?.value, role: $('#guildAppointRole')?.value }, 'Nomeação registrada no servidor.'));
  $('#guildTrenchesOpenBtn')?.addEventListener('click', () => void guildPost('/guilds/me/trenches', { open: true }, 'Trincheiras abertas no servidor.'));
  $('#guildTrenchesCloseBtn')?.addEventListener('click', () => void guildPost('/guilds/me/trenches', { open: false }, 'Trincheiras fechadas no servidor.'));
  $('#guildTrenchesSaveBtn')?.addEventListener('click', () => void guildPost('/guilds/me/trenches', { minXp: Number($('#guildTrenchesMinXp')?.value || 0) }, 'Critério de XP salvo no servidor.'));
  $('#guildChatSendBtn')?.addEventListener('click', async () => {
    const input = $('#guildChatInput');
    const out = await guildPost('/guilds/me/chat', { text: input?.value }, 'Mensagem enviada ao chat da guilda.');
    if (out && input) input.value = '';
  });
  $('#guildAllyBtn')?.addEventListener('click', () => void guildPost('/guilds/me/allies', { name: $('#guildAllyName')?.value, allow: true }, 'Guilda aliada permitida no chat.'));
  $('#guildMuralBtn')?.addEventListener('click', async () => {
    const out = await guildPost('/guilds/me/mural', { title: $('#guildMuralTitle')?.value, text: $('#guildMuralInput')?.value }, 'Aviso publicado no Mural de Guerra.');
    if (out && $('#guildMuralInput')) $('#guildMuralInput').value = '';
  });
  $('#warbagSaveBtn')?.addEventListener('click', () => {
    savePackback();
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
