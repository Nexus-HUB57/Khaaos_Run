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
// Bandeiras das Guildas (Lucas, 2026-12-25 01:22 BRT): a primeira
// bandeira (estandarte forjado, guild-banner.webp) é o padrão oficial;
// outras 16 no mesmo padrão e o Alto Líder escolhe uma entre as 17.
// Arte própria procedural (SVG), sem asset externo: pedra rachada,
// tecido com dobras, louros dourados, rebites, franja e brasão único
// por bandeira — leve no G100 e nítida em qualquer tamanho.
export const GUILD_BANNERS = Object.freeze([
  { id: 'estandarte-fundador', name: 'Estandarte do Fundador', motto: 'A primeira bandeira', cloth: '#6e1420', cloth2: '#3d0a12', accent: '#d8a94e', sigil: 'fundador' },
  { id: 'lobo-barburhen', name: 'Lobo de Barburhen', motto: 'Cidade fantasma, matilha viva', cloth: '#3a1114', cloth2: '#180708', accent: '#cfd6dd', sigil: 'lobo' },
  { id: 'falcao-priadus', name: 'Falcão de Priadus', motto: 'Olhos sobre a floresta escura', cloth: '#12351f', cloth2: '#081c10', accent: '#d8a94e', sigil: 'falcao' },
  { id: 'tsunami-arukheea', name: 'Tsunami de Arukheea', motto: 'A onda cerca, nós ficamos', cloth: '#0d3552', cloth2: '#062033', accent: '#7fd4e8', sigil: 'onda' },
  { id: 'palmeira-guerra', name: 'Palmeira de Guerra', motto: 'Praia tomada, sombra nossa', cloth: '#0d3a4a', cloth2: '#06222c', accent: '#7fb069', sigil: 'palmeira' },
  { id: 'templo-pedra', name: 'Templo de Pedra', motto: 'Degrau a degrau até o topo', cloth: '#4a3a22', cloth2: '#2a1f10', accent: '#e0b45c', sigil: 'templo' },
  { id: 'escorpiao-ckesalth', name: 'Escorpião de Ckesalth', motto: 'O deserto pica de volta', cloth: '#6b4a16', cloth2: '#3d2a0a', accent: '#f0c75e', sigil: 'escorpiao' },
  { id: 'trem-ferro', name: 'Trem de Ferro', motto: 'Ninguém para o Zu', cloth: '#2e2a33', cloth2: '#17141c', accent: '#e07b39', sigil: 'trem' },
  { id: 'comboio-deserto', name: 'Comboio do Deserto', motto: 'Rota aberta na marra', cloth: '#54401e', cloth2: '#2e2210', accent: '#d8a94e', sigil: 'comboio' },
  { id: 'drone-resgate', name: 'Drone de Resgate', motto: 'O céu desce e busca', cloth: '#1d2b3a', cloth2: '#0d1620', accent: '#e07b39', sigil: 'drone' },
  { id: 'faca-coldre', name: 'Faca do Coldre', motto: 'Nível 1, honra máxima', cloth: '#3a1220', cloth2: '#1e0810', accent: '#e8e3d5', sigil: 'faca' },
  { id: 'escudo-gloo', name: 'Escudo Gloo', motto: 'Parede onde não havia', cloth: '#123a4a', cloth2: '#081e28', accent: '#9fe8f2', sigil: 'escudo' },
  { id: 'chama-ring', name: 'Chama do Ring', motto: 'O anel fecha, a chama fica', cloth: '#5c1a08', cloth2: '#300d04', accent: '#ffb03a', sigil: 'chama' },
  { id: 'caveira-baleia', name: 'Caveira de Baleia', motto: 'O cemitério guarda os nossos', cloth: '#26343a', cloth2: '#121c20', accent: '#e5d9b8', sigil: 'baleia' },
  { id: 'jacare-pantano', name: 'Jacaré do Pântano', motto: 'Parado, esperando, faminto', cloth: '#1e3a1a', cloth2: '#0e1e0c', accent: '#c9d66b', sigil: 'jacare' },
  { id: 'rato-dedo-duro', name: 'Rato Dedo-Duro', motto: 'Ele viu. Ele contou.', cloth: '#33241a', cloth2: '#1a110a', accent: '#d8a94e', sigil: 'rato' },
  { id: 'marechal-ferro', name: 'Marechal de Ferro', motto: 'GO! GO! GO! RUN!', cloth: '#26221c', cloth2: '#131008', accent: '#d8a94e', sigil: 'marechal' },
]);
export const GUILD_BANNER_IDS = Object.freeze(GUILD_BANNERS.map((b) => b.id));
export const guildBannerById = (id) => GUILD_BANNERS.find((b) => b.id === id) || GUILD_BANNERS[0];
// Só o Alto Líder escolhe a bandeira; membro e quem está sem guilda
// não trocam nada (o servidor repete a mesma guarda).
export function chooseGuildBanner(account, bannerId) {
  if (!account?.guild || account.guildRole !== GUILD_TOP_ROLE || !GUILD_BANNER_IDS.includes(bannerId)) return account;
  return { ...account, guildBanner: bannerId };
}
const SIGILS = {
  lobo: (a, c) => `<path d="M320 78 L356 128 L402 112 L386 168 L414 196 L366 214 L348 268 L320 232 L292 268 L274 214 L226 196 L254 168 L238 112 L284 128 Z" fill="${a}"/><path d="M320 118 L346 156 L330 208 L320 190 L310 208 L294 156 Z" fill="${c}"/><circle cx="298" cy="164" r="7" fill="#ffb03a"/><circle cx="342" cy="164" r="7" fill="#ffb03a"/><path d="M306 222 L320 238 L334 222 L328 248 L320 240 L312 248 Z" fill="#e8e3d5"/>`,
  falcao: (a, c) => `<path d="M320 96 C300 130 252 128 206 96 C232 150 268 172 306 176 L320 250 L334 176 C372 172 408 150 434 96 C388 128 340 130 320 96Z" fill="${a}"/><path d="M320 120 C306 146 276 150 248 138 C268 164 292 176 312 178 L320 222 L328 178 C348 176 372 164 392 138 C364 150 334 146 320 120Z" fill="${c}"/><circle cx="320" cy="112" r="16" fill="${a}"/><path d="M308 122 L320 140 L332 122 L320 128Z" fill="#ffb03a"/><path d="M292 252 L320 236 L348 252 L338 274 L320 262 L302 274Z" fill="${a}"/>`,
  onda: (a, c) => `<path d="M214 250 C214 160 286 92 366 92 C430 92 452 140 436 178 C424 208 386 214 368 190 C354 172 366 146 388 146 C374 122 330 118 300 146 C262 182 262 232 286 258 L214 258Z" fill="${a}"/><path d="M238 258 C252 196 300 140 362 132 C332 158 314 196 322 236 C300 214 268 226 262 258Z" fill="${c}" opacity=".75"/><path d="M206 282 Q244 262 282 282 T358 282 T434 282" stroke="${a}" stroke-width="12" fill="none" stroke-linecap="round"/><circle cx="404" cy="104" r="7" fill="${a}"/><circle cx="432" cy="132" r="5" fill="${a}"/><circle cx="378" cy="84" r="5" fill="${a}"/>`,
  palmeira: (a, c) => `<path d="M306 276 C312 214 316 168 320 128 L334 128 C332 176 334 224 344 276Z" fill="#7a5230"/><path d="M312 210 Q326 202 340 210 M310 238 Q326 230 342 238" stroke="#54371c" stroke-width="6" fill="none"/><path d="M327 126 C286 88 238 84 202 106 C244 104 282 120 310 146 C292 100 306 70 327 52 C348 70 362 100 344 146 C372 120 410 104 452 106 C416 84 368 88 327 126Z" fill="${a}"/><circle cx="306" cy="142" r="13" fill="#8a5a2b"/><circle cx="336" cy="146" r="13" fill="#a06a33"/><path d="M232 282 Q320 260 408 282 L408 296 Q320 276 232 296Z" fill="${c}"/>`,
  templo: (a, c) => `<path d="M320 72 L368 132 L272 132Z" fill="${a}"/><rect x="302" y="52" width="36" height="34" fill="${a}"/><path d="M258 150 L382 150 L398 190 L242 190Z" fill="${a}" opacity=".88"/><path d="M240 206 L400 206 L418 250 L222 250Z" fill="${a}" opacity=".72"/><path d="M222 264 L418 264 L434 296 L206 296Z" fill="${a}" opacity=".55"/><path d="M306 296 L320 150 L334 296Z" fill="${c}"/><path d="M262 168 H378 M248 226 H392 M232 278 H408" stroke="${c}" stroke-width="5" opacity=".6"/><circle cx="320" cy="66" r="8" fill="#ffb03a"/>`,
  escorpiao: (a, c) => `<ellipse cx="320" cy="216" rx="42" ry="58" fill="${a}"/><path d="M320 162 C356 120 420 118 438 78 L458 108 C430 158 376 176 338 178Z" fill="${a}"/><path d="M438 78 L470 62 L452 104Z" fill="#ffb03a"/><path d="M288 176 C246 150 214 158 196 124 L228 108 C240 138 262 148 292 150Z M352 176 C394 150 426 158 444 124 L412 108 C400 138 378 148 348 150Z" fill="${a}"/><path d="M284 216 L226 244 M286 246 L238 282 M356 216 L414 244 M354 246 L402 282" stroke="${a}" stroke-width="13" stroke-linecap="round"/><path d="M292 196 H348 M290 226 H350 M296 254 H344" stroke="${c}" stroke-width="6"/>`,
  trem: (a, c) => `<rect x="252" y="110" width="136" height="118" rx="14" fill="${a}"/><rect x="272" y="130" width="96" height="44" rx="8" fill="${c}"/><circle cx="320" cy="204" r="17" fill="#ffe9a8"/><rect x="300" y="76" width="40" height="38" fill="${a}"/><path d="M236 252 L404 252 L440 292 L200 292Z" fill="${a}" opacity=".8"/><circle cx="282" cy="252" r="16" fill="#17141c"/><circle cx="358" cy="252" r="16" fill="#17141c"/><path d="M252 292 L220 322 M388 292 L420 322 M240 322 H400" stroke="${a}" stroke-width="9" stroke-linecap="round"/><path d="M286 66 C276 48 292 40 284 24 M330 66 C320 48 336 40 328 24" stroke="#cfd6dd" stroke-width="9" fill="none" stroke-linecap="round" opacity=".8"/>`,
  comboio: (a, c) => `<path d="M196 236 L196 168 L300 168 L300 236Z" fill="${a}"/><path d="M300 236 L300 190 L352 190 L392 222 L392 236Z" fill="${a}" opacity=".85"/><rect x="206" y="180" width="84" height="34" fill="${c}" opacity=".55"/><path d="M316 202 H348 L372 222 H316Z" fill="${c}"/><circle cx="238" cy="248" r="20" fill="#17141c"/><circle cx="238" cy="248" r="8" fill="${a}"/><circle cx="348" cy="248" r="20" fill="#17141c"/><circle cx="348" cy="248" r="8" fill="${a}"/><path d="M196 150 L448 150 M448 150 L430 132 M448 150 L430 168" stroke="${a}" stroke-width="8" stroke-linecap="round"/><path d="M210 292 H430" stroke="${a}" stroke-width="8" stroke-dasharray="26 16" stroke-linecap="round"/>`,
  drone: (a, c) => `<rect x="272" y="158" width="96" height="52" rx="20" fill="${a}"/><circle cx="320" cy="184" r="15" fill="${c}"/><circle cx="320" cy="184" r="7" fill="#9fe8f2"/><path d="M272 168 L222 132 M368 168 L418 132 M272 200 L232 232 M368 200 L408 232" stroke="${a}" stroke-width="12" stroke-linecap="round"/><ellipse cx="214" cy="126" rx="52" ry="10" fill="${a}" opacity=".85"/><ellipse cx="426" cy="126" rx="52" ry="10" fill="${a}" opacity=".85"/><ellipse cx="226" cy="240" rx="40" ry="8" fill="${a}" opacity=".6"/><ellipse cx="414" cy="240" rx="40" ry="8" fill="${a}" opacity=".6"/><path d="M320 210 L320 262" stroke="#e8e3d5" stroke-width="6"/><path d="M296 262 H344 L336 292 H304Z" fill="#e07b39"/><circle cx="272" cy="158" r="6" fill="#ff4d4d"/><circle cx="368" cy="158" r="6" fill="#7dff8a"/>`,
  faca: (a, c) => `<path d="M356 62 C386 118 380 186 338 232 L306 204 C336 164 344 112 336 74Z" fill="${a}"/><path d="M340 84 C352 132 344 178 318 212" stroke="#9aa4ae" stroke-width="6" fill="none"/><rect x="282" y="222" width="52" height="18" rx="6" transform="rotate(42 308 231)" fill="#d8a94e"/><rect x="238" y="246" width="66" height="26" rx="10" transform="rotate(42 271 259)" fill="#4a2e1a"/><path d="M252 252 L282 282 M268 240 L298 270" stroke="#2a1a0e" stroke-width="6"/><circle cx="232" cy="292" r="12" fill="none" stroke="#d8a94e" stroke-width="7"/><path d="M386 92 L412 70 M398 126 L430 112" stroke="${a}" stroke-width="7" stroke-linecap="round" opacity=".8"/>`,
  escudo: (a, c) => `<path d="M320 66 L424 104 V196 C424 252 378 288 320 312 C262 288 216 252 216 196 V104Z" fill="${a}"/><path d="M320 92 L396 120 V194 C396 238 362 266 320 284 C278 266 244 238 244 194 V120Z" fill="${c}"/><path d="M320 92 V284 M244 150 H396" stroke="${a}" stroke-width="10"/><path d="M282 196 L310 224 L366 158" stroke="#eaffff" stroke-width="17" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="320" cy="66" r="10" fill="#eaffff"/>`,
  chama: (a, c) => `<path d="M320 52 C348 112 414 146 414 220 C414 274 372 308 320 308 C268 308 226 274 226 220 C226 176 258 150 276 112 C284 140 298 152 310 158 C302 118 306 84 320 52Z" fill="${a}"/><path d="M320 140 C340 176 372 194 372 232 C372 264 350 284 320 284 C290 284 268 264 268 232 C268 204 292 184 304 158 C310 176 318 184 326 188 C320 170 318 154 320 140Z" fill="#ff7a26"/><path d="M320 214 C334 234 348 244 348 262 C348 278 336 288 320 288 C304 288 292 278 292 262 C292 244 308 232 320 214Z" fill="#ffe9a8"/><circle cx="252" cy="120" r="6" fill="${a}"/><circle cx="392" cy="104" r="5" fill="${a}"/><circle cx="410" cy="168" r="4" fill="${a}"/>`,
  baleia: (a, c) => `<path d="M196 268 C220 176 282 118 356 118 L356 142 C296 142 248 192 228 268Z M252 268 C268 196 312 150 372 146 L372 170 C326 176 292 214 280 268Z M308 268 C316 214 344 180 388 172 L392 196 C360 204 340 232 334 268Z" fill="${a}"/><path d="M188 268 H452" stroke="${a}" stroke-width="14" stroke-linecap="round"/><path d="M404 150 C440 150 462 176 462 206 C462 236 438 254 404 254 L392 202Z" fill="${a}"/><circle cx="430" cy="196" r="10" fill="${c}"/><path d="M404 254 L404 282 M428 250 L428 278" stroke="${a}" stroke-width="9"/><path d="M214 292 Q320 274 426 292" stroke="${a}" stroke-width="7" fill="none" opacity=".6"/>`,
  jacare: (a, c) => `<path d="M178 238 C240 196 330 186 420 206 L470 226 L420 246 C330 268 240 262 178 238Z" fill="${a}"/><path d="M420 206 L486 218 L470 240 L420 246Z" fill="${a}"/><path d="M448 240 L456 256 L464 240 M424 246 L432 260 L440 246" fill="#e8e3d5"/><circle cx="404" cy="198" r="13" fill="${a}"/><circle cx="404" cy="198" r="6" fill="#101408"/><path d="M196 232 C160 220 140 196 146 168 C168 196 196 204 224 204Z" fill="${a}" opacity=".85"/><path d="M240 208 L262 182 L284 206 L306 180 L328 204 L350 182 L368 206" stroke="${a}" stroke-width="12" fill="none" stroke-linejoin="round"/><path d="M258 258 L244 288 M372 256 L386 288" stroke="${a}" stroke-width="14" stroke-linecap="round"/><path d="M196 300 Q320 282 444 300" stroke="${c}" stroke-width="8" fill="none"/>`,
  rato: (a, c) => `<ellipse cx="316" cy="226" rx="86" ry="58" fill="${a}"/><circle cx="248" cy="176" r="34" fill="${a}"/><circle cx="248" cy="176" r="18" fill="#c98a7a"/><path d="M376 196 L452 226 L376 256 C392 236 392 216 376 196Z" fill="${a}"/><circle cx="428" cy="224" r="7" fill="#2a1a0e"/><circle cx="386" cy="208" r="8" fill="#101408"/><path d="M238 252 C190 286 150 282 128 246" stroke="#c98a7a" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M420 240 L462 252 M418 228 L464 226" stroke="#e8e3d5" stroke-width="4"/><path d="M282 282 L276 304 M352 282 L358 304" stroke="${a}" stroke-width="13" stroke-linecap="round"/><path d="M386 150 L386 104 M386 104 L420 118 L386 134" stroke="#ffb03a" stroke-width="8" fill="#ffb03a"/>`,
  marechal: (a, c) => `<path d="M238 210 C238 130 276 84 320 84 C364 84 402 130 402 210 L424 210 L424 238 L216 238 L216 210Z" fill="${a}"/><path d="M320 84 V238" stroke="${c}" stroke-width="10"/><path d="M252 150 H388" stroke="${c}" stroke-width="8" opacity=".7"/><path d="M320 118 L334 152 L370 154 L342 176 L352 210 L320 190 L288 210 L298 176 L270 154 L306 152Z" fill="#ffb03a"/><path d="M252 262 L320 238 L388 262 L372 296 L320 276 L268 296Z" fill="${a}"/><circle cx="238" cy="210" r="9" fill="#ffb03a"/><circle cx="402" cy="210" r="9" fill="#ffb03a"/>`,
};
export function guildBannerSvg(banner) {
  const b = typeof banner === 'string' ? guildBannerById(banner) : (banner || GUILD_BANNERS[0]);
  const seed = [...b.id].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const cracks = Array.from({ length: 9 }, (_, i) => {
    const x = (seed * (i + 7) * 37) % 640; const y = (seed * (i + 3) * 53) % 400;
    return `<path d="M${x} ${y} l${18 + (i % 4) * 9} ${26 + (i % 3) * 12} l-${12 + (i % 5) * 6} ${30 + (i % 4) * 8}" stroke="#000" stroke-width="2" fill="none" opacity=".45"/>`;
  }).join('');
  const embers = Array.from({ length: 14 }, (_, i) => `<circle cx="${(seed * (i + 11) * 29) % 640}" cy="${(seed * (i + 5) * 41) % 400}" r="${2 + (i % 3)}" fill="#ff9a3a" opacity=".55"/>`).join('');
  const laurel = (side) => Array.from({ length: 7 }, (_, i) => {
    const x = side < 0 ? 150 - i * 4 : 490 + i * 4; const y = 292 - i * 34;
    return `<ellipse cx="${x}" cy="${y}" rx="13" ry="26" transform="rotate(${side * (38 - i * 4)} ${x} ${y})" fill="#c9973f" opacity="${0.65 + i * 0.05}"/>`;
  }).join('');
  const folds = [210, 262, 320, 378, 430].map((x, i) => `<path d="M${x} 44 C${x - 14} 140 ${x + 12} 240 ${x - 6} 338" stroke="${i % 2 ? '#000' : '#fff'}" stroke-width="17" fill="none" opacity="${i % 2 ? 0.16 : 0.07}"/>`).join('');
  const fringe = Array.from({ length: 13 }, (_, i) => `<path d="M${186 + i * 22} 340 l6 26 l6 -26Z" fill="#c9973f"/>`).join('');
  const sigil = (SIGILS[b.sigil] || SIGILS.chama)(b.accent, b.cloth2);
  const stones = Array.from({ length: 5 }, (_, r) => `<path d="M0 ${64 + r * 72} H640" stroke="#000" stroke-width="3" opacity=".5"/>` + Array.from({ length: 4 }, (_, c) => `<path d="M${(c * 160 + (r % 2) * 80 + seed % 40)} ${r * 72} V${64 + r * 72}" stroke="#000" stroke-width="3" opacity=".45"/>`).join('')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="Bandeira ${b.name}"><defs><linearGradient id="cloth-${b.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.cloth}"/><stop offset="1" stop-color="${b.cloth2}"/></linearGradient><linearGradient id="sigil-${b.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.accent}"/><stop offset="1" stop-color="${b.accent}" stop-opacity=".55"/></linearGradient><radialGradient id="glow-${b.id}" cx=".5" cy=".42" r=".65"><stop offset="0" stop-color="#ffb03a" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><rect width="640" height="400" fill="#241c15"/><rect width="640" height="400" fill="url(#glow-${b.id})"/>${stones}${cracks}<rect x="14" y="14" width="612" height="372" fill="none" stroke="#6b4a2f" stroke-width="5"/><rect x="26" y="26" width="588" height="348" fill="none" stroke="#c9973f" stroke-width="2" opacity=".7"/>${laurel(-1)}${laurel(1)}<path d="M178 52 H478 V350 L320 304 L178 350Z" fill="#000" opacity=".55"/><path d="M170 40 H470 V338 L320 292 L170 338Z" fill="url(#cloth-${b.id})" stroke="#c9973f" stroke-width="5"/>${folds}<path d="M186 56 H454 V318 L320 276 L186 318Z" fill="none" stroke="#c9973f" stroke-width="2" stroke-dasharray="7 5" opacity=".85"/><g transform="translate(5 7)" opacity=".45">${sigil}</g><g fill="url(#sigil-${b.id})" stroke="#2a1a0e" stroke-width="2">${sigil}</g>${fringe}<circle cx="170" cy="40" r="9" fill="#c9973f"/><circle cx="470" cy="40" r="9" fill="#c9973f"/><circle cx="170" cy="338" r="7" fill="#c9973f"/><circle cx="470" cy="338" r="7" fill="#c9973f"/>${embers}</svg>`;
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
