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
export const OPENING_MS = 15000;
// Fim da abertura (Lucas, 2026-12-29 23:19): depois de "Chamada
// Encerrada", efeito de TV desligando (imagem colapsa para linha e
// ponto, como CRT) e surge o logo oficial do KR antes do lobby.
export const OPENING_TV_OFF_MS = 1600;
export const OPENING_LOGO_SRC = 'assets/brand/kr-emblem-official.jpg';
// A abertura não depende de mídia remota: em movimento reduzido ou
// conexão econômica, mantém o pôster/primeiro quadro estático.
export function openingPrefersPoster(view = globalThis) {
  try {
    if (view?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return true;
  } catch { /* preferência indisponível: avalia a rede abaixo */ }
  const connection = view?.navigator?.connection;
  const type = String(connection?.effectiveType || '').toLowerCase();
  return Boolean(connection?.saveData) || type === 'slow-2g' || type === '2g';
}
// Fonte do filme por orientação (Lucas, 2026-12-29: abertura
// descentralizada no G100). <source media> só escolhe no load: girar o
// aparelho mantinha o filme da outra orientação e o cover virava zoom
// no ombro do Marechal. O runtime troca a fonte ao girar, preservando
// tempo/mudo, e o CSS contain mantém o quadro inteiro centrado.
export const OPENING_FILM_PORTRAIT_SRC = 'assets/video/abertura-plataforma-filme-retrato.mp4';
export const OPENING_FILM_LANDSCAPE_SRC = 'assets/video/abertura-plataforma-filme-paisagem.mp4';
export function openingFilmSrcForOrientation(portrait) {
  return portrait ? OPENING_FILM_PORTRAIT_SRC : OPENING_FILM_LANDSCAPE_SRC;
}
// Música junto da abertura (Lucas, 2026-12-29): enquanto a abertura está
// na tela, o lobby NÃO toca por cima do filme. O chunk leve anuncia o
// estado; quem segura/libera a música é o main3d/audio3d.
export const OPENING_ENDED_EVENT = 'kr:opening-ended';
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
// Mapa dos Mundos ilustrado (Lucas, 2026-12-24 19:56 -03; refeito
// 2026-12-25 19:44 -03 após reprovação: "Mapas reprovados... péssimos,
// nada criativos e nem profissionais; nível Devs PhD é protocolo
// oficial"). A carta anterior era uma oval plana com ícones espalhados,
// estradas retas em X e rótulos cortados. Esta é um diorama isométrico
// por mundo, auditado contra as referências do Lucas (ilha low-poly,
// mapa ilustrado com caminhos/rios/pontes): relevo com falésia e
// estratos, costa irregular própria, rio sinuoso com ponte, rede de
// caminhos ligando os pontos, landmark herói desenhado em cada POI
// (trem do Zu, templo-pirâmide, prisão, cemitério de baleias...),
// vegetação densa em camadas com sombra e luz, primeiro plano e fundo.
// SVG procedural próprio, sem asset externo: leve no G100 (símbolos
// reutilizados via <use>), um mapa por vez. Referência é bússola.
export const WORLD_MAPS = Object.freeze({
  CIGKV: {
    title: 'CIGKV — Campo de Instrução', seed: 1101, mood: 'day',
    desc: 'Start oficial da Guerra: trem do Zu, trincheiras de instrução e o pátio de extração marcado no mapa.',
    sky: ['#bfe3f2', '#eaf6ef'], far: '#8fb8a4', water: ['#7fc4d8', '#3d84a8'],
    land: ['#a9c46e', '#6f9a4c'], cliff: '#8a6b42', sand: '#e8d9a8', texture: 'mud', wall: 'compound', final: [480, 360], sectors: [{ name: 'PÁTIO DE ARMAMENTO', x: 285, y: 215 }, { name: 'PROVING GROUNDS', x: 675, y: 215 }, { name: 'PARQUE ABANDONADO', x: 285, y: 505 }, { name: 'URBANO DENSO', x: 675, y: 505 }, { name: 'TERMINAL ZEX', x: 480, y: 360 }], accent: '#c2410c',
    landPath: 'M120 150 L840 150 L880 210 L880 520 L820 585 L150 585 L85 520 L85 215 Z',
    patches: [
      { d: 'M190 250 C300 200 470 196 560 250 C500 320 330 340 230 310 C180 295 165 272 190 250 Z', fill: '#c2d488' },
      { d: 'M560 380 C660 350 770 390 760 460 C700 520 580 520 540 465 C520 430 525 395 560 380 Z', fill: '#93b95e' },
      { d: 'M170 420 C260 390 380 410 400 470 C360 530 220 535 175 485 C150 458 150 435 170 420 Z', fill: '#b7a86b' },
    ],
    river: 'M60 478 C180 430 250 500 370 462 C490 424 560 500 690 460 C790 430 850 462 918 430',
    bridge: { x: 430, y: 448, a: -8 },
    roads: ['M150 375 C320 360 640 360 820 375', 'M480 175 C470 300 470 450 480 565', 'M285 255 C360 310 420 340 480 375 C560 410 620 450 675 495', 'M675 255 C600 310 540 340 480 375 C400 410 340 450 285 495'],
    rail: 'M790 224 C845 275 858 340 830 420',
    zones: [
      { type: 'pine', n: 42, x: 285, y: 225, rx: 150, ry: 62 },
      { type: 'tree', n: 34, x: 655, y: 330, rx: 130, ry: 80 },
      { type: 'bush', n: 30, x: 420, y: 500, rx: 210, ry: 48 },
      { type: 'grass', n: 40, x: 480, y: 300, rx: 260, ry: 130 },
      { type: 'rock', n: 10, x: 180, y: 330, rx: 60, ry: 70 },
    ],
    pois: [
      { x: 285, y: 255, label: 'Pátio de Armamento', art: 'training', side: 'r' },
      { x: 675, y: 255, label: 'Proving Grounds', art: 'watchtower', side: 'l' },
      { x: 285, y: 495, label: 'Parque Abandonado', art: 'forestGate', side: 'r' },
      { x: 675, y: 495, label: 'Urbano Denso', art: 'village', side: 'l' },
      { x: 480, y: 375, label: 'Terminal ZEX', art: 'zex', side: 'r' },
      { x: 480, y: 545, label: 'Trincheira Sul', art: 'trench', side: 'r' },
    ],
  },
  Barburhen: {
    title: 'Barburhen — O Mundo da Destruição', seed: 2202, mood: 'storm',
    desc: 'Cidade fantasma sob chuva: estação, pátio de contêineres, fábrica e ruas tomadas pela fauna faminta.',
    sky: ['#5d6d7a', '#93a3a8'], far: '#46545e', water: ['#4d6a76', '#263c46'],
    land: ['#8b927c', '#565f4e'], cliff: '#5d5648', sand: '#a49a80', texture: 'cracked', wall: 'fence', final: [285, 495], sectors: [{ name: 'ÁREA URBANA', x: 285, y: 215 }, { name: 'ZONA DE EXTRAÇÃO', x: 675, y: 215 }, { name: 'PARQUE ABANDONADO', x: 285, y: 505 }, { name: 'SETOR INDUSTRIAL', x: 675, y: 505 }, { name: 'TERMINAL ZEX', x: 480, y: 360 }], accent: '#b91c1c',
    landPath: 'M95 190 L520 140 L865 175 L900 330 L845 470 L870 560 L430 600 L120 575 L70 430 L105 320 Z',
    patches: [
      { d: 'M210 250 C360 200 620 205 720 270 C660 360 420 385 285 345 C205 322 165 282 210 250 Z', fill: '#6e7466' },
      { d: 'M150 430 C280 395 430 420 450 480 C390 545 220 545 165 495 C140 470 132 445 150 430 Z', fill: '#7c7a68' },
      { d: 'M600 420 C700 395 800 430 785 485 C730 540 620 535 590 485 C575 458 578 430 600 420 Z', fill: '#5f6a58' },
    ],
    river: 'M52 500 C190 458 300 528 450 492 C600 456 700 522 830 482 C870 470 895 478 918 466',
    bridge: { x: 520, y: 478, a: -6 },
    roads: ['M150 375 C320 360 640 360 820 375', 'M480 175 C470 300 470 450 480 565', 'M285 255 C360 310 420 340 480 375 C560 410 620 450 675 495', 'M675 255 C600 310 540 340 480 375 C400 410 340 450 285 495'],
    rail: 'M215 515 C145 445 128 355 165 268',
    zones: [
      { type: 'ruin', n: 26, x: 470, y: 285, rx: 240, ry: 95 },
      { type: 'dead', n: 22, x: 650, y: 430, rx: 150, ry: 70 },
      { type: 'bush', n: 20, x: 260, y: 420, rx: 140, ry: 60 },
      { type: 'rock', n: 18, x: 480, y: 500, rx: 240, ry: 45 },
      { type: 'grass', n: 24, x: 420, y: 360, rx: 280, ry: 110 },
    ],
    pois: [
      { x: 285, y: 265, label: 'Área Urbana e Comercial', art: 'ruinedCity', side: 'r' },
      { x: 675, y: 255, label: 'Estação — Extração', art: 'station', side: 'l' },
      { x: 285, y: 495, label: 'Parque Abandonado', art: 'park', side: 'r' },
      { x: 675, y: 495, label: 'Setor Industrial', art: 'factory', side: 'l' },
      { x: 480, y: 375, label: 'Terminal ZEX', art: 'zex', side: 'r' },
      { x: 675, y: 375, label: 'Pátio de Contêineres', art: 'containers', side: 'l' },
    ],
  },
  Priadus: {
    title: 'Priadus — A Floresta da Escuridão', seed: 3303, mood: 'jungle',
    desc: 'Selva fechada e templo-pirâmide de pedra: rio escuro, aldeia ribeirinha e trilhas que somem na mata.',
    sky: ['#9fd0b8', '#e2f0d8'], far: '#4d7d5c', water: ['#3f9a7d', '#175c48'],
    land: ['#5da24e', '#2c6634'], cliff: '#6b5433', sand: '#dcc98e', texture: 'canopy', wall: 'none', final: [675, 495], sectors: [{ name: 'ÁREA PANTANOSA', x: 285, y: 215 }, { name: 'BOSQUE', x: 675, y: 215 }, { name: 'ÁREA DE CAÇA', x: 285, y: 505 }, { name: 'TEMPLO ANTIGO', x: 675, y: 505 }, { name: 'TERMINAL ZEX', x: 480, y: 360 }], accent: '#92400e',
    landPath: 'M180 135 L620 120 L845 210 L880 400 L790 560 L420 600 L150 555 L80 400 L105 240 Z',
    patches: [
      { d: 'M230 260 C360 205 600 210 690 285 C620 375 400 400 290 355 C215 325 185 292 230 260 Z', fill: '#478a42' },
      { d: 'M180 450 C300 415 450 440 465 500 C400 560 240 558 190 510 C165 486 160 462 180 450 Z', fill: '#6fae52' },
      { d: 'M620 440 C715 415 805 450 790 505 C735 555 640 548 612 500 C598 474 600 450 620 440 Z', fill: '#3c7d3e' },
    ],
    river: 'M96 505 C230 455 320 535 465 495 C610 455 710 528 845 478 C880 466 900 472 920 460',
    bridge: { x: 490, y: 482, a: -10 },
    roads: ['M150 375 C320 360 640 360 820 375', 'M480 175 C470 300 470 450 480 565', 'M285 255 C360 310 420 340 480 375 C560 410 620 450 675 495', 'M675 255 C600 310 540 340 480 375 C400 410 340 450 285 495'],
    rail: 'M790 228 C850 285 862 360 835 445',
    zones: [
      { type: 'tree', n: 70, x: 470, y: 310, rx: 300, ry: 150 },
      { type: 'treeDark', n: 44, x: 300, y: 240, rx: 170, ry: 90 },
      { type: 'palm', n: 18, x: 640, y: 470, rx: 150, ry: 60 },
      { type: 'bush', n: 36, x: 470, y: 480, rx: 260, ry: 70 },
      { type: 'grass', n: 30, x: 480, y: 380, rx: 280, ry: 130 },
    ],
    pois: [
      { x: 285, y: 255, label: 'Área Pantanosa', art: 'swamp', side: 'r' },
      { x: 675, y: 255, label: 'Bosque', art: 'jungleGate', side: 'l' },
      { x: 285, y: 495, label: 'Área de Caça', art: 'boneClearing', side: 'r' },
      { x: 675, y: 495, label: 'Templo-Pirâmide Antigo', art: 'temple', side: 'l' },
      { x: 480, y: 375, label: 'Terminal ZEX', art: 'zex', side: 'r' },
      { x: 480, y: 530, label: 'Rio Escuro', art: 'riverBoat', side: 'r' },
    ],
  },
  Ckesalth: {
    title: 'Ckesalth — O Deserto das Almas Esquecidas', seed: 4404, mood: 'desert',
    desc: 'Deserto de mesas e resort abandonado: comboio de guerra, dunas e o oásis que não salva ninguém.',
    sky: ['#f7d9a0', '#fdeecb'], far: '#c98d54', water: ['#e8bd7d', '#d29a4e'],
    land: ['#efcf92', '#dda95c'], cliff: '#a8743c', sand: '#f6e3ae', texture: 'dune', wall: 'none', final: [675, 255], sectors: [{ name: 'RESORT ABANDONADO', x: 285, y: 215 }, { name: 'VILAREJO DOS BEDUÍNOS', x: 675, y: 215 }, { name: 'REFINARIA DE PETRÓLEO', x: 285, y: 505 }, { name: 'AREIA MOVEDIÇA', x: 675, y: 505 }, { name: 'TERMINAL ZEX', x: 480, y: 360 }], accent: '#9a3412',
    landPath: 'M140 165 L700 135 L885 250 L860 470 L760 585 L260 600 L95 500 L80 300 Z',
    patches: [
      { d: 'M210 270 C360 215 620 220 715 290 C645 380 420 405 295 360 C215 332 170 300 210 270 Z', fill: '#e6bd76' },
      { d: 'M170 450 C300 415 450 440 465 500 C400 562 235 560 185 510 C160 486 152 462 170 450 Z', fill: '#f0d49a' },
      { d: 'M610 440 C710 415 805 450 790 505 C735 558 640 550 612 500 C598 474 592 452 610 440 Z', fill: '#dfae63' },
    ],
    river: '',
    bridge: null,
    roads: ['M150 375 C320 360 640 360 820 375', 'M480 175 C470 300 470 450 480 565', 'M285 255 C360 310 420 340 480 375 C560 410 620 450 675 495', 'M675 255 C600 310 540 340 480 375 C400 410 340 450 285 495'],
    rail: '',
    zones: [
      { type: 'dune', n: 40, x: 480, y: 360, rx: 300, ry: 160 },
      { type: 'cactus', n: 26, x: 320, y: 450, rx: 180, ry: 80 },
      { type: 'rock', n: 20, x: 660, y: 260, rx: 170, ry: 90 },
      { type: 'dead', n: 12, x: 620, y: 470, rx: 140, ry: 60 },
      { type: 'grass', n: 22, x: 460, y: 300, rx: 270, ry: 120 },
    ],
    pois: [
      { x: 285, y: 265, label: 'Resort Abandonado', art: 'resort', side: 'r' },
      { x: 675, y: 255, label: 'Vila Sombria', art: 'tents', side: 'l' },
      { x: 285, y: 495, label: 'Refinaria de Petróleo', art: 'factory', side: 'r' },
      { x: 675, y: 495, label: 'Areia Movediça', art: 'dryOasis', side: 'l' },
      { x: 480, y: 375, label: 'Terminal ZEX', art: 'zex', side: 'r' },
      { x: 480, y: 545, label: 'Rota do Comboio', art: 'convoy', side: 'r' },
    ],
  },
  Arukheea: {
    title: 'Arukheea — A Ilha dos Gritos Calados', seed: 5505, mood: 'sea',
    desc: 'Praia de céu azul e areia clara cercada pelo tsunami: prisão, marina, farol e o cemitério de baleias.',
    sky: ['#8fd0f2', '#e3f4fb'], far: '#5b9db8', water: ['#4db3dd', '#1668a0'],
    land: ['#93c96a', '#4f9448'], cliff: '#9a7a4a', sand: '#f6e7b4', texture: 'sand', wall: 'none', final: [675, 255], sectors: [{ name: 'BOSQUE DOS PERDIDOS', x: 285, y: 215 }, { name: 'PRISÃO DO SOL DA NOITE', x: 675, y: 215 }, { name: 'FÁBRICA / CEMITÉRIO', x: 285, y: 505 }, { name: 'MARINA FANTASMA', x: 675, y: 505 }, { name: 'TERMINAL ZEX', x: 480, y: 360 }], accent: '#0e7490',
    landPath: 'M230 140 L660 125 L855 230 L835 420 L720 560 L380 595 L175 520 L120 360 L160 225 Z',
    patches: [
      { d: 'M260 270 C400 218 620 225 700 295 C630 382 425 405 320 360 C250 330 220 298 260 270 Z', fill: '#7ab856' },
      { d: 'M190 460 C315 425 460 450 475 508 C410 568 250 565 200 515 C175 490 172 472 190 460 Z', fill: '#a9d47e' },
      { d: 'M615 445 C712 420 800 452 786 505 C732 558 642 550 614 502 C600 477 598 456 615 445 Z', fill: '#86bf5e' },
    ],
    river: 'M150 490 C280 445 370 518 515 482 C650 448 750 505 875 462',
    bridge: { x: 530, y: 472, a: -8 },
    roads: ['M150 375 C320 360 640 360 820 375', 'M480 175 C470 300 470 450 480 565', 'M285 255 C360 310 420 340 480 375 C560 410 620 450 675 495', 'M675 255 C600 310 540 340 480 375 C400 410 340 450 285 495'],
    rail: '',
    zones: [
      { type: 'palm', n: 44, x: 490, y: 470, rx: 280, ry: 85 },
      { type: 'tree', n: 40, x: 420, y: 270, rx: 220, ry: 95 },
      { type: 'bush', n: 28, x: 600, y: 400, rx: 200, ry: 80 },
      { type: 'grass', n: 30, x: 490, y: 370, rx: 280, ry: 130 },
      { type: 'rock', n: 12, x: 210, y: 350, rx: 70, ry: 80 },
    ],
    pois: [
      { x: 285, y: 255, label: 'Bosque dos Perdidos', art: 'jungleGate', side: 'r' },
      { x: 675, y: 265, label: 'Prisão do Sol da Noite', art: 'prison', side: 'l' },
      { x: 300, y: 510, label: 'Cemitério de Baleias', art: 'whale', side: 'r' },
      { x: 675, y: 495, label: 'Marina Fantasma', art: 'marina', side: 'l' },
      { x: 480, y: 375, label: 'Terminal ZEX', art: 'zex', side: 'r' },
      { x: 480, y: 545, label: 'Praia das Palmeiras', art: 'palmBeach', side: 'r' },
    ],
  },
});
function mapRng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const mf = (n) => Math.round(n * 10) / 10;
// Símbolos reutilizáveis: cada glifo é desenhado uma vez em <defs> e
// carimbado dezenas de vezes com <use> — densidade de ilustração sem
// peso de arquivo, sombra própria e luz de cima à esquerda.
function mapSymbols(id) {
  const g = (name, body) => `<g id="wm-${id}-${name}">${body}</g>`;
  const shadow = '<ellipse cx="2" cy="3" rx="17" ry="5" fill="rgba(30,40,20,.28)"/>';
  return [
    g('tree', `${shadow}<path d="M-2 2 L0 -14 L3 2 Z" fill="#6b4a2f"/><circle cx="-11" cy="-16" r="12" fill="#2f6b34"/><circle cx="11" cy="-17" r="13" fill="#35753a"/><circle cx="0" cy="-27" r="16" fill="#3f8a42"/><circle cx="-6" cy="-31" r="8" fill="#57a34e"/><circle cx="7" cy="-24" r="6" fill="#6cb85c"/><circle cx="-13" cy="-12" r="5" fill="#26592c"/>`),
    g('treeDark', `${shadow}<path d="M-2 2 L0 -16 L3 2 Z" fill="#4a3421"/><circle cx="-12" cy="-18" r="13" fill="#1e4d2a"/><circle cx="12" cy="-19" r="14" fill="#245732"/><circle cx="0" cy="-31" r="17" fill="#2c6638"/><circle cx="-6" cy="-35" r="8" fill="#3a7d46"/><circle cx="8" cy="-27" r="6" fill="#478a4e"/>`),
    g('pine', `${shadow}<rect x="-2" y="-6" width="5" height="9" fill="#5d4128"/><path d="M0 -46 L15 -18 L7 -18 L18 0 L-18 0 L-7 -18 L-15 -18 Z" fill="#26592c"/><path d="M0 -46 L15 -18 L7 -18 L12 -6 L0 -12 Z" fill="#35753a"/><path d="M0 -46 L-6 -30 L0 -28 Z" fill="#57a34e"/>`),
    g('palm', `${shadow}<path d="M0 3 Q3 -14 9 -30" fill="none" stroke="#8a6238" stroke-width="5" stroke-linecap="round"/><path d="M0 3 Q3 -14 9 -30" fill="none" stroke="#a87c4c" stroke-width="2" stroke-linecap="round"/><g fill="none" stroke="#2f7d3a" stroke-width="4" stroke-linecap="round"><path d="M9 -30 Q-8 -42 -22 -34"/><path d="M9 -30 Q-2 -46 -14 -46"/><path d="M9 -30 Q14 -47 26 -48"/><path d="M9 -30 Q26 -40 34 -30"/><path d="M9 -30 Q24 -28 30 -18"/></g><g fill="none" stroke="#57a34e" stroke-width="2" stroke-linecap="round"><path d="M9 -30 Q-4 -40 -18 -36"/><path d="M9 -30 Q18 -42 28 -40"/></g><circle cx="6" cy="-27" r="3.4" fill="#6b4a2f"/><circle cx="12" cy="-26" r="3" fill="#7d5836"/>`),
    g('bush', `<ellipse cx="1" cy="2" rx="15" ry="4.5" fill="rgba(30,40,20,.25)"/><circle cx="-9" cy="-5" r="8" fill="#35753a"/><circle cx="8" cy="-6" r="9" fill="#3f8a42"/><circle cx="0" cy="-11" r="9" fill="#4c9a4a"/><circle cx="-4" cy="-13" r="4" fill="#6cb85c"/>`),
    g('rock', `<ellipse cx="2" cy="3" rx="16" ry="4.5" fill="rgba(30,30,25,.3)"/><path d="M-16 2 L-9 -13 L3 -19 L16 -6 L13 2 Z" fill="#8d8578"/><path d="M-9 -13 L3 -19 L8 -8 L-2 -5 Z" fill="#a89e8c"/><path d="M3 -19 L16 -6 L13 2 L6 0 L8 -8 Z" fill="#6f675a"/>`),
    g('grass', `<g fill="none" stroke="#4c8a42" stroke-width="2.4" stroke-linecap="round"><path d="M0 2 Q-2 -8 -7 -13"/><path d="M2 2 Q2 -9 0 -16"/><path d="M4 2 Q7 -7 12 -11"/></g>`),
    g('dead', `${shadow}<path d="M0 3 L2 -22 M2 -14 L-12 -24 M2 -18 L15 -28 M2 -22 L-4 -34 M15 -28 L22 -34 M-12 -24 L-18 -30" fill="none" stroke="#4c4238" stroke-width="4" stroke-linecap="round"/>`),
    g('cactus', `<ellipse cx="1" cy="3" rx="12" ry="4" fill="rgba(90,60,20,.3)"/><path d="M0 3 L0 -26 M0 -12 L-11 -12 L-11 -20 M0 -7 L11 -7 L11 -16" fill="none" stroke="#3e7d44" stroke-width="7" stroke-linecap="round"/><path d="M-2 0 L-2 -22" stroke="#57a34e" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="-28" r="3" fill="#e0654f"/>`),
    g('dune', `<path d="M-34 4 Q0 -20 34 4 Q12 -4 -8 2 Q-22 6 -34 4 Z" fill="#e9c37c"/><path d="M-34 4 Q0 -20 34 4" fill="none" stroke="#c98f3d" stroke-width="2.6"/><path d="M-18 0 Q2 -12 20 0" fill="none" stroke="#f4dc9e" stroke-width="2.2"/>`),
    g('ruin', `<ellipse cx="2" cy="3" rx="18" ry="5" fill="rgba(25,25,22,.35)"/><path d="M-15 2 L-15 -30 L-6 -24 L0 -34 L8 -22 L15 -27 L15 2 Z" fill="#7d7a72"/><path d="M0 -34 L8 -22 L15 -27 L15 2 L6 2 L6 -20 Z" fill="#5f5c54"/><rect x="-9" y="-18" width="6" height="8" fill="#2c2a26"/><rect x="3" y="-12" width="6" height="8" fill="#2c2a26"/><path d="M-15 -8 L-4 -12 M4 -26 L12 -18" stroke="#4c4a44" stroke-width="1.6"/>`),
    g('cloud', `<g fill="rgba(255,255,255,.92)"><ellipse cx="0" cy="0" rx="34" ry="13"/><ellipse cx="-20" cy="4" rx="22" ry="10"/><ellipse cx="22" cy="4" rx="24" ry="11"/><ellipse cx="2" cy="-9" rx="22" ry="12"/></g>`),
  ].join('');
}
// Landmarks herói: cada POI é uma ilustração própria, não um ícone.
function mapLandmark(art, x, y, accent) {
  const sc = { whale: .92, marina: .95, extraction: .95, station: 1.02, convoy: .95, zex: .82 }[art] || 1.18;
  const T = (body) => `<g class="qg-map-landmark" data-art="${art}" transform="translate(${x} ${y}) scale(${sc})">${body}</g>`;
  const sh = '<ellipse cx="4" cy="6" rx="58" ry="13" fill="rgba(25,35,20,.3)"/>';
  const flag = (fx, fy, c) => `<path d="M${fx} ${fy} L${fx} ${fy - 52}" stroke="#4a3421" stroke-width="4" stroke-linecap="round"/><path d="M${fx} ${fy - 52} L${fx + 34} ${fy - 44} L${fx} ${fy - 34} Z" fill="${c}"/><circle cx="${fx + 11}" cy="${fy - 43}" r="5" fill="none" stroke="#ffd28a" stroke-width="2.4"/>`;
  switch (art) {
    case 'station': return T(`${sh}<rect x="-72" y="-6" width="150" height="12" rx="3" fill="#8d8578"/><rect x="-72" y="-6" width="150" height="4" fill="#a89e8c"/><g><rect x="-58" y="-58" width="74" height="52" fill="#cbb59a"/><path d="M16 -58 L34 -46 L34 0 L16 0 Z" fill="#a98a68"/><path d="M-66 -58 L-21 -84 L24 -58 L42 -46 L-48 -46 Z" fill="#7c3f28"/><rect x="-48" y="-44" width="14" height="18" fill="#3d2c1c"/><rect x="-24" y="-44" width="14" height="18" fill="#3d2c1c"/><rect x="-2" y="-44" width="12" height="18" fill="#54402a"/><rect x="-52" y="-24" width="56" height="8" fill="${accent}"/></g><g><rect x="6" y="-34" width="76" height="30" rx="6" fill="#37424a"/><rect x="6" y="-34" width="76" height="9" rx="4" fill="${accent}"/><rect x="62" y="-52" width="20" height="22" rx="3" fill="#2c353d"/><rect x="66" y="-48" width="12" height="10" fill="#bfe3f2"/><rect x="14" y="-20" width="12" height="10" fill="#bfe3f2"/><rect x="32" y="-20" width="12" height="10" fill="#bfe3f2"/><rect x="48" y="-20" width="10" height="10" fill="#bfe3f2"/><circle cx="22" cy="-1" r="7" fill="#1d242a"/><circle cx="44" cy="-1" r="7" fill="#1d242a"/><circle cx="70" cy="-1" r="7" fill="#1d242a"/><path d="M72 -58 q6 -14 -4 -20 q14 -4 16 8 q10 2 4 12" fill="rgba(240,244,246,.85)"/></g>`);
    case 'trench': return T(`${sh}<path d="M-78 8 L-40 -14 L-6 8 L28 -16 L66 6 L78 14 L40 26 L-30 26 Z" fill="#6b5433"/><path d="M-70 4 L-40 -12 L-6 6 L28 -14 L62 4" fill="none" stroke="#3d2c1c" stroke-width="9" stroke-linejoin="round"/><g fill="#b7a86b" stroke="#8a7a4c">${[-62,-44,-26,14,32,50].map((bx,i)=>`<ellipse cx="${bx}" cy="${i%2?-16:2}" rx="11" ry="6"/>`).join('')}</g><g stroke="#7d5836" stroke-width="5"><path d="M-30 18 L-18 -2 M22 18 L34 -2"/></g>${flag(58, 2, accent)}`);
    case 'training': return T(`${sh}<path d="M-80 14 L0 -22 L84 14 L0 34 Z" fill="#c9b47e"/><path d="M-80 14 L0 -22 L84 14 L0 34 Z" fill="none" stroke="#a98a52" stroke-width="3"/><g>${[-46,0,46].map((tx)=>`<path d="M${tx} 8 L${tx} -26" stroke="#5d4128" stroke-width="4"/><circle cx="${tx}" cy="-34" r="13" fill="#f4f1e8" stroke="#8a6238" stroke-width="2"/><circle cx="${tx}" cy="-34" r="8" fill="${accent}"/><circle cx="${tx}" cy="-34" r="3.4" fill="#f4f1e8"/>`).join('')}</g><g fill="#7d6a4a"><rect x="-66" y="-6" width="26" height="14"/><rect x="42" y="-6" width="26" height="14"/></g>${flag(-72, 10, accent)}`);
    case 'extraction': return T(`${sh}<ellipse cx="0" cy="8" rx="76" ry="24" fill="#9aa08b"/><ellipse cx="0" cy="8" rx="76" ry="24" fill="none" stroke="#f4f1e8" stroke-width="3" stroke-dasharray="10 7"/><ellipse cx="0" cy="8" rx="40" ry="13" fill="none" stroke="${accent}" stroke-width="4"/>${flag(-58, 8, accent)}<g><path d="M18 -34 L18 -8" stroke="#37424a" stroke-width="2.6"/><rect x="2" y="-52" width="34" height="15" rx="7" fill="#37424a"/><circle cx="19" cy="-44" r="4" fill="${accent}"/><g stroke="#2c353d" stroke-width="4" stroke-linecap="round"><path d="M-8 -58 L12 -50 M30 -58 L50 -50 M-8 -38 L12 -46 M30 -38 L50 -46"/></g><g fill="rgba(240,244,246,.7)"><ellipse cx="-12" cy="-60" rx="15" ry="3.4"/><ellipse cx="54" cy="-60" rx="15" ry="3.4"/><ellipse cx="-12" cy="-36" rx="15" ry="3.4"/><ellipse cx="54" cy="-36" rx="15" ry="3.4"/></g><rect x="8" y="-12" width="20" height="14" fill="#8a6238"/><path d="M8 -12 L28 2 M28 -12 L8 2" stroke="#6b4a2f" stroke-width="2"/></g>`);
    case 'forestGate': case 'jungleGate': return T(`${sh}<g><path d="M-38 8 Q-34 -50 -22 -86" fill="none" stroke="#5d4128" stroke-width="11" stroke-linecap="round"/><circle cx="-34" cy="-92" r="34" fill="#2c6634"/><circle cx="-58" cy="-72" r="24" fill="#35753a"/><circle cx="-12" cy="-76" r="25" fill="#3f8a42"/><circle cx="-38" cy="-102" r="17" fill="#57a34e"/></g><g><path d="M42 8 Q38 -44 28 -76" fill="none" stroke="#6b4a2f" stroke-width="10" stroke-linecap="round"/><circle cx="34" cy="-84" r="30" fill="#35753a"/><circle cx="58" cy="-66" r="21" fill="#2f6b34"/><circle cx="14" cy="-68" r="21" fill="#4c9a4a"/><circle cx="30" cy="-94" r="14" fill="#6cb85c"/></g><path d="M-14 10 Q0 -4 16 10" fill="none" stroke="#c9b47e" stroke-width="9" stroke-linecap="round"/><g><rect x="-4" y="-34" width="7" height="40" fill="#7d5836"/><path d="M3 -34 L34 -27 L3 -18 Z" fill="#a87c4c"/><path d="M-4 -22 L-30 -16 L-4 -9 Z" fill="#8a6238"/></g>`);
    case 'watchtower': case 'watchPost': return T(`${sh}<g stroke="#5d4128" stroke-width="6" stroke-linecap="round"><path d="M-26 8 L-14 -58 M26 8 L14 -58 M-22 -22 L22 -22 M-24 -40 L24 -40 M-26 8 L20 -40 M26 8 L-20 -40"/></g><rect x="-30" y="-92" width="60" height="38" fill="#a87c4c"/><path d="M30 -92 L44 -82 L44 -48 L30 -54 Z" fill="#8a6238"/><path d="M-38 -92 L0 -116 L38 -92 L52 -82 L-24 -82 Z" fill="#7c3f28"/><rect x="-20" y="-84" width="40" height="18" fill="#2c353d"/><rect x="-20" y="-84" width="40" height="6" fill="#bfe3f2"/>${flag(34, -54, accent)}<g fill="#b7a86b" stroke="#8a7a4c"><ellipse cx="-40" cy="6" rx="13" ry="7"/><ellipse cx="-18" cy="10" rx="13" ry="7"/><ellipse cx="34" cy="8" rx="13" ry="7"/></g>`);
    case 'ruinedCity': return T(`${sh}<g><path d="M-78 8 L-78 -78 L-58 -66 L-46 -88 L-34 -60 L-34 8 Z" fill="#6e6a60"/><path d="M-34 8 L-34 -104 L-14 -90 L2 -112 L16 -84 L16 8 Z" fill="#7d7a72"/><path d="M16 8 L16 -66 L34 -78 L48 -54 L62 -70 L62 8 Z" fill="#5f5c54"/><g fill="#26241f">${[[-66,-56],[-52,-38],[-66,-20],[-22,-84],[-6,-64],[-22,-42],[-4,-24],[28,-46],[44,-30],[28,-14]].map(([wx,wy])=>`<rect x="${wx}" y="${wy}" width="9" height="13"/>`).join('')}</g><path d="M-78 -30 L-40 -44 M-20 -100 L8 -78 M20 -40 L58 -52" stroke="#45423c" stroke-width="2.4"/><g fill="#8d8578"><path d="M-70 10 L-48 -4 L-30 10 Z"/><path d="M-8 12 L16 -6 L42 12 Z"/><path d="M44 10 L62 -2 L78 10 Z"/></g></g>`);
    case 'containers': return T(`${sh}<g>${[[-64,-34,'#b3543a'],[-64,-8,'#3a6ea8'],[-16,-34,'#c98a2e'],[-16,-8,'#4d7d5c'],[32,-8,'#7d4d8a']].map(([cx,cy,c])=>`<g><rect x="${cx}" y="${cy}" width="46" height="24" fill="${c}"/><path d="M${cx+46} ${cy} L${cx+56} ${cy-8} L${cx+56} ${cy+16} L${cx+46} ${cy+24} Z" fill="${c}" opacity=".72"/><g stroke="rgba(0,0,0,.28)" stroke-width="2.4">${[8,16,24,32,40].map((o)=>`<path d="M${cx+o} ${cy+2} L${cx+o} ${cy+22}"/>`).join('')}</g></g>`).join('')}</g><g stroke="#37424a" stroke-width="5" fill="none"><path d="M66 8 L66 -96 M66 -96 L-30 -96 M-6 -96 L-6 -62"/></g><rect x="-20" y="-62" width="28" height="16" fill="#c98a2e"/>`);
    case 'factory': case 'portFactory': return T(`${sh}<g><rect x="-72" y="-46" width="104" height="52" fill="#8a7a68"/><path d="M32 -46 L50 -34 L50 6 L32 6 Z" fill="#6e6050"/><path d="M-78 -46 L-52 -66 L-26 -46 L0 -66 L26 -46 L44 -34 L-60 -34 Z" fill="#54483c"/><g fill="#2c353d">${[-60,-38,-16,6].map((wx)=>`<rect x="${wx}" y="-30" width="13" height="16"/>`).join('')}</g><rect x="-52" y="-96" width="15" height="52" fill="#9a5a44"/><rect x="-52" y="-96" width="15" height="10" fill="#7c4634"/><rect x="-24" y="-82" width="13" height="38" fill="#8a5040"/><path d="M-44 -104 q8 -16 -4 -24 q16 -6 20 8 q12 0 6 14" fill="rgba(220,226,228,.8)"/><ellipse cx="58" cy="-18" rx="20" ry="26" fill="#a89e8c"/><path d="M38 -18 L78 -18" stroke="#7d7462" stroke-width="3"/></g>`);
    case 'carCemetery': return T(`${sh}<g>${[[-58,-16,'#8a4a38',-4],[-6,-30,'#5d6d7a',3],[44,-14,'#7d6a3a',-2],[-32,4,'#6e4a5a',2],[24,6,'#54604e',-3]].map(([cx,cy,c,r])=>`<g transform="translate(${cx} ${cy}) rotate(${r})"><path d="M-26 6 L-22 -6 L-8 -9 L-2 -18 L14 -18 L22 -8 L27 6 Z" fill="${c}"/><rect x="-4" y="-16" width="15" height="8" fill="#2c353d"/><circle cx="-15" cy="7" r="6" fill="#1d242a"/><circle cx="16" cy="7" r="6" fill="#1d242a"/><path d="M-20 -4 L20 -4" stroke="rgba(0,0,0,.3)" stroke-width="2.4"/></g>`).join('')}</g>`);
    case 'brokenBridge': return T(`${sh}<g><path d="M-88 -18 L-18 -30 L-6 -12 L-78 2 Z" fill="#8a6238"/><path d="M30 -34 L90 -22 L84 -2 L38 -14 Z" fill="#7d5836"/><g stroke="#5d4128" stroke-width="3.4">${[-70,-52,-34].map((bx)=>`<path d="M${bx} -24 L${bx+8} -2"/>`).join('')}${[48,66].map((bx)=>`<path d="M${bx} -30 L${bx+6} -8"/>`).join('')}</g><path d="M-18 -30 L8 6 M30 -34 L14 2" stroke="#5d4128" stroke-width="4"/><rect x="-52" y="-6" width="13" height="34" fill="#7d7a72"/><rect x="46" y="-12" width="13" height="36" fill="#6e6a60"/><path d="M-30 22 q14 -8 28 0 q14 8 28 0" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="3.4"/></g>`);
    case 'temple': return T(`${sh}<g><path d="M-84 8 L84 8 L66 -22 L-66 -22 Z" fill="#8d8272"/><path d="M-66 -22 L66 -22 L50 -50 L-50 -50 Z" fill="#9a8d76"/><path d="M-50 -50 L50 -50 L36 -76 L-36 -76 Z" fill="#857862"/><path d="M-36 -76 L36 -76 L24 -98 L-24 -98 Z" fill="#94876e"/><g stroke="rgba(60,50,36,.4)" stroke-width="2.2"><path d="M-76 -8 L76 -8 M-58 -36 L58 -36 M-42 -63 L42 -63 M-28 -87 L28 -87"/></g><path d="M-13 8 L-9 -98 L9 -98 L13 8 Z" fill="#6e6050"/><g stroke="#4c4238" stroke-width="2.4">${[-84,-66,-48,-30,-12].map((sy)=>`<path d="M-12 ${sy+8} L12 ${sy+8}"/>`).join('')}</g><rect x="-17" y="-126" width="34" height="30" fill="#7d6f58"/><path d="M-23 -126 L0 -146 L23 -126 Z" fill="#5d5040"/><rect x="-7" y="-118" width="14" height="22" fill="#241c12"/><g fill="none" stroke="#3a7d46" stroke-width="3.4" stroke-linecap="round"><path d="M-60 -24 q10 14 4 30 M58 -52 q-12 16 -6 34 M-34 -78 q8 12 3 24"/></g><g><circle cx="-30" cy="-4" r="5" fill="#f08a2e"/><circle cx="30" cy="-4" r="5" fill="#f08a2e"/><path d="M-30 2 L-30 10 M30 2 L30 10" stroke="#4a3421" stroke-width="3.4"/></g></g>`);
    case 'village': return T(`${sh}<g>${[[-52,-6,1],[0,-22,1.15],[52,-4,.95]].map(([hx,hy,s])=>`<g transform="translate(${hx} ${hy}) scale(${s})"><path d="M-16 12 L-12 -8 M16 12 L12 -8" stroke="#5d4128" stroke-width="4"/><rect x="-20" y="-26" width="40" height="22" fill="#b98d5a"/><path d="M20 -26 L30 -18 L30 0 L20 -4 Z" fill="#9a7448"/><path d="M-28 -26 L0 -48 L28 -26 L36 -18 L-20 -18 Z" fill="#7d9a3a"/><path d="M-28 -26 L0 -48 L10 -26 Z" fill="#93b34a"/><rect x="-6" y="-20" width="12" height="16" fill="#3d2c1c"/></g>`).join('')}</g>`);
    case 'riverBoat': return T(`<ellipse cx="0" cy="14" rx="70" ry="13" fill="rgba(20,60,50,.35)"/><g><path d="M-62 -6 L62 -6 L44 16 L-40 16 Z" fill="#7c4a2e"/><path d="M-62 -6 L62 -6 L56 2 L-54 2 Z" fill="#9a6238"/><rect x="-24" y="-30" width="44" height="24" fill="#cbb59a"/><path d="M-30 -30 L-2 -46 L26 -30 Z" fill="#8a4a38"/><rect x="-16" y="-24" width="11" height="11" fill="#2c353d"/><rect x="2" y="-24" width="11" height="11" fill="#2c353d"/><path d="M38 -6 L38 -58" stroke="#5d4128" stroke-width="4"/><path d="M38 -58 L58 -24 L38 -24 Z" fill="#f4ead2"/><path d="M-70 22 q16 -8 32 0 q16 8 32 0 q16 -8 32 0" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="3.4"/></g>`);
    case 'boneClearing': return T(`${sh}<g fill="none" stroke="#e8e0c8" stroke-width="7" stroke-linecap="round"><path d="M-58 8 Q-52 -38 -22 -44"/><path d="M-34 10 Q-30 -44 2 -50"/><path d="M-8 10 Q-4 -42 26 -46"/><path d="M18 10 Q24 -34 50 -36"/></g><path d="M-64 12 L62 12" stroke="#d8cdb0" stroke-width="8" stroke-linecap="round"/><g><ellipse cx="58" cy="-6" rx="24" ry="17" fill="#efe6cc"/><path d="M74 -12 L96 -4 L74 6 Z" fill="#e2d6b4"/><circle cx="52" cy="-10" r="6" fill="#4c4238"/><g stroke="#c9bda2" stroke-width="2.6"><path d="M78 2 L78 12 M86 0 L86 9"/></g></g><g stroke="#e8e0c8" stroke-width="5" stroke-linecap="round"><path d="M-70 20 L-44 26 M30 24 L56 18"/></g>`);
    case 'resort': return T(`${sh}<g><rect x="-66" y="-88" width="104" height="92" fill="#e8dcc2"/><path d="M38 -88 L58 -74 L58 4 L38 4 Z" fill="#cbbc9c"/><path d="M-74 -88 L-14 -112 L46 -88 L64 -74 L-56 -74 Z" fill="#b3543a"/><g>${[-70,-46,-22].map((fy)=>`<rect x="-60" y="${fy}" width="92" height="7" fill="#a98a68"/>${[-50,-26,-2,20].map((wx)=>`<rect x="${wx}" y="${fy-16}" width="14" height="15" fill="#5d7d8a"/>`).join('')}`).join('')}</g><path d="M-58 -88 L-30 -40 L-44 0 M20 -74 L6 -30" stroke="rgba(90,70,45,.5)" stroke-width="2.6" fill="none"/><ellipse cx="42" cy="18" rx="46" ry="14" fill="#7fc4d8"/><ellipse cx="42" cy="18" rx="46" ry="14" fill="none" stroke="#e8dcc2" stroke-width="5"/><path d="M10 14 L44 22 L70 12" stroke="#4a90a4" stroke-width="2.6" fill="none"/></g>`);
    case 'mesas': return T(`${sh}<g><path d="M-86 8 L-70 -52 L-18 -52 L-4 8 Z" fill="#b87344"/><path d="M-70 -52 L-18 -52 L-24 -38 L-64 -38 Z" fill="#d99a5c"/><path d="M-62 -24 L-14 -24" stroke="#8a5430" stroke-width="5"/><path d="M-10 8 L4 -78 L58 -78 L76 8 Z" fill="#c47f4a"/><path d="M4 -78 L58 -78 L50 -60 L12 -60 Z" fill="#e8ac6a"/><path d="M2 -38 L66 -38 M0 -16 L72 -16" stroke="#96603a" stroke-width="5"/><path d="M52 8 L64 -34 L92 -34 L100 8 Z" fill="#a8663c"/><path d="M64 -34 L92 -34 L86 -24 L70 -24 Z" fill="#d99a5c"/></g>`);
    case 'convoy': return T(`${sh}<g>${[[-58,2,1],[2,-16,1.08],[60,-32,.95]].map(([tx,ty,s])=>`<g transform="translate(${tx} ${ty}) scale(${s})"><rect x="-34" y="-30" width="44" height="28" rx="3" fill="#5d6b4a"/><path d="M-34 -30 Q-12 -44 10 -30" fill="#6e7d58"/><path d="M10 -26 L30 -26 L40 -12 L40 -2 L10 -2 Z" fill="#4c5a3e"/><rect x="16" y="-22" width="13" height="10" fill="#bfe3f2"/><circle cx="-20" cy="0" r="8" fill="#1d242a"/><circle cx="24" cy="0" r="8" fill="#1d242a"/><circle cx="-20" cy="0" r="3.4" fill="#8d8578"/><circle cx="24" cy="0" r="3.4" fill="#8d8578"/></g>`).join('')}<g fill="rgba(232,205,150,.75)"><ellipse cx="-86" cy="4" rx="22" ry="8"/><ellipse cx="-66" cy="-8" rx="16" ry="6"/></g></g>`);
    case 'dryOasis': return T(`${sh}<ellipse cx="0" cy="10" rx="78" ry="22" fill="#e2d2a8"/><g stroke="#b08d54" stroke-width="2.6" fill="none"><path d="M-60 8 L-24 14 L6 6 L44 16 M-30 20 L4 12 L38 22 M-8 2 L-2 20"/></g><g stroke="#8a7a5c" stroke-width="5" fill="none" stroke-linecap="round"><path d="M-38 8 Q-34 -22 -24 -40 M-24 -40 L-42 -50 M-24 -40 L-10 -54"/><path d="M36 8 Q40 -18 50 -32 M50 -32 L64 -40 M50 -32 L40 -46"/></g><g fill="none" stroke="#e8e0c8" stroke-width="5" stroke-linecap="round"><path d="M-12 14 Q-8 -12 8 -16 M8 14 Q12 -8 26 -12"/></g>`);
    case 'duneCemetery': return T(`${sh}<path d="M-88 12 Q-30 -34 40 2 Q70 16 92 8 L92 22 L-88 22 Z" fill="#e9c37c"/><path d="M-88 12 Q-30 -34 40 2" fill="none" stroke="#c98f3d" stroke-width="3"/><g>${[[-52,-8],[-18,-20],[18,-12],[52,0]].map(([gx,gy])=>`<g transform="translate(${gx} ${gy})"><path d="M-9 12 L-9 -12 Q0 -20 9 -12 L9 12 Z" fill="#a89e8c"/><path d="M-4 -6 L4 -6 M0 -12 L0 2" stroke="#6e675a" stroke-width="2.4"/></g>`).join('')}</g>${flag(72, 6, accent)}`);
    case 'prison': return T(`${sh}<g><rect x="-76" y="-64" width="128" height="70" fill="#9a9484"/><path d="M52 -64 L72 -50 L72 6 L52 6 Z" fill="#7d7868"/><g fill="#6e6a5e">${[-76,-52,-28,-4,20].map((bx)=>`<rect x="${bx}" y="-76" width="16" height="14"/>`).join('')}</g><g><rect x="-88" y="-92" width="30" height="98" fill="#8a8474"/><path d="M-94 -92 L-73 -112 L-52 -92 Z" fill="#54483c"/><rect x="42" y="-92" width="30" height="98" fill="#7d7868"/><path d="M36 -92 L57 -112 L78 -92 Z" fill="#463c30"/></g><g fill="#26241f">${[-44,-18,8].map((wx)=>`<rect x="${wx}" y="-48" width="12" height="20"/>`).join('')}<rect x="-80" y="-74" width="12" height="16"/><rect x="50" y="-74" width="12" height="16"/></g><g stroke="#45423c" stroke-width="2.2">${[-44,-18,8].map((wx)=>`<path d="M${wx+4} -48 L${wx+4} -28 M${wx+8} -48 L${wx+8} -28"/>`).join('')}</g><path d="M-16 6 L-16 -26 Q0 -36 16 -26 L16 6 Z" fill="#3d382e"/><path d="M0 -32 L0 6" stroke="#26241f" stroke-width="3.4"/></g>${flag(-73, -92, accent)}`);
    case 'marina': return T(`<ellipse cx="0" cy="18" rx="84" ry="15" fill="rgba(15,70,110,.35)"/><g><path d="M-84 10 L30 10 L30 20 L-84 20 Z" fill="#8a6238"/><g stroke="#6b4a2f" stroke-width="3">${[-70,-46,-22,2].map((px)=>`<path d="M${px} 10 L${px} 20"/>`).join('')}</g><g>${[[-56,0],[0,-4]].map(([bx,by])=>`<g transform="translate(${bx} ${by})"><path d="M-26 8 L26 8 L16 20 L-16 20 Z" fill="#b3543a"/><path d="M0 8 L0 -38" stroke="#5d4128" stroke-width="3.6"/><path d="M0 -38 L20 -8 L0 -8 Z" fill="#f4ead2"/><path d="M0 -32 L-16 -8 L0 -8 Z" fill="#e8dcc2"/></g>`).join('')}</g><g><path d="M52 14 L60 -72 L76 -72 L84 14 Z" fill="#f4f1e8"/><path d="M56 -34 L80 -34 L82 -14 L54 -14 Z" fill="#c2410c"/><path d="M59 -58 L77 -58 L78 -46 L58 -46 Z" fill="#c2410c"/><rect x="58" y="-86" width="20" height="15" fill="#37424a"/><circle cx="68" cy="-78" r="5" fill="#ffd28a"/><path d="M52 -86 L68 -100 L84 -86 Z" fill="#7c3f28"/><path d="M58 -78 L-30 -52 L-30 -34 Z" fill="rgba(255,210,138,.4)"/></g></g>`);
    case 'whale': return T(`${sh}<g fill="none" stroke="#e8e0c8" stroke-linecap="round"><path d="M-72 10 Q-66 -52 -26 -62" stroke-width="9"/><path d="M-42 12 Q-38 -62 4 -70" stroke-width="9"/><path d="M-10 12 Q-6 -58 34 -64" stroke-width="8"/><path d="M22 12 Q28 -46 62 -50" stroke-width="7"/></g><path d="M-80 14 L70 14" stroke="#d8cdb0" stroke-width="10" stroke-linecap="round"/><g fill="#efe6cc">${[-56,-28,0,28,52].map((vx)=>`<rect x="${vx}" y="6" width="13" height="15" rx="4"/>`).join('')}</g><g><path d="M62 -2 Q96 -18 112 2 Q92 18 62 12 Z" fill="#efe6cc"/><circle cx="80" cy="-2" r="7" fill="#4c4238"/><path d="M66 12 Q92 26 110 12" fill="none" stroke="#d8cdb0" stroke-width="6"/><g stroke="#c9bda2" stroke-width="2.6">${[78,88,98].map((tx)=>`<path d="M${tx} 8 L${tx} 18"/>`).join('')}</g></g>`);
    case 'palmBeach': return T(`${sh}<path d="M-86 16 Q0 -8 88 14 L88 26 L-86 26 Z" fill="#f6e7b4"/><g>${[[-52,0,1.1],[6,-8,1.25],[58,2,1]].map(([px,py,s])=>`<g transform="translate(${px} ${py}) scale(${s})"><path d="M0 12 Q4 -16 12 -36" fill="none" stroke="#8a6238" stroke-width="6" stroke-linecap="round"/><g fill="none" stroke="#2f7d3a" stroke-width="5" stroke-linecap="round"><path d="M12 -36 Q-10 -50 -28 -40"/><path d="M12 -36 Q2 -56 -12 -56"/><path d="M12 -36 Q20 -57 36 -57"/><path d="M12 -36 Q34 -47 44 -34"/></g><circle cx="8" cy="-32" r="4" fill="#6b4a2f"/><circle cx="16" cy="-31" r="3.6" fill="#7d5836"/></g>`).join('')}</g><g><rect x="-24" y="8" width="30" height="18" fill="#8a6238"/><path d="M-24 8 L6 26 M6 8 L-24 26" stroke="#6b4a2f" stroke-width="2.6"/><rect x="16" y="12" width="24" height="15" fill="#a87c4c"/></g>${flag(80, 14, accent)}`);
    case 'zex': return T(`${sh}<ellipse cx="0" cy="10" rx="62" ry="18" fill="rgba(240,244,246,.35)"/><ellipse cx="0" cy="10" rx="62" ry="18" fill="none" stroke="#7fd4e8" stroke-width="3" stroke-dasharray="9 7"/><path d="M-14 8 L-8 -78 L8 -78 L14 8 Z" fill="#37424a"/><path d="M8 -78 L20 -66 L20 8 L14 8 Z" fill="#2c353d"/><rect x="-9" y="-66" width="18" height="34" fill="#12303e"/><rect x="-9" y="-66" width="18" height="34" fill="none" stroke="#7fd4e8" stroke-width="2.6"/><path d="M0 -60 L0 -38 M-6 -52 L6 -52" stroke="#aee9f7" stroke-width="3"/><path d="M0 -78 L0 -96" stroke="#7fd4e8" stroke-width="3.4"/><circle cx="0" cy="-100" r="6" fill="#aee9f7"/><g stroke="#7fd4e8" stroke-width="2.6" opacity=".8"><path d="M-44 -30 L-16 -44 M44 -30 L16 -44"/></g>`);
    case 'park': return T(`${sh}<g><path d="M-34 6 L-30 -34 M34 6 L30 -34 M0 6 L0 -40" stroke="#7d6a4a" stroke-width="5"/><path d="M-46 -34 L0 -62 L46 -34 L34 -26 L-34 -26 Z" fill="#6e5a44"/><circle cx="0" cy="-66" r="6" fill="#a87c4c"/><rect x="-30" y="-6" width="60" height="8" fill="#8a7a5c"/></g><g stroke="#4c4238" stroke-width="4.4" fill="none" stroke-linecap="round"><path d="M-62 8 L-58 -26 M-58 -16 L-74 -28 M-58 -22 L-44 -34"/><path d="M62 8 L58 -30 M58 -18 L74 -30 M58 -24 L44 -36"/></g><ellipse cx="0" cy="16" rx="52" ry="11" fill="rgba(90,110,90,.5)"/>`);
    case 'swamp': return T(`<ellipse cx="0" cy="10" rx="76" ry="20" fill="#2e6b5c"/><ellipse cx="-18" cy="6" rx="34" ry="10" fill="#3f8a72"/><g stroke="#4c8a42" stroke-width="3.4" stroke-linecap="round">${[-56,-38,-20,24,42,58].map((rx)=>`<path d="M${rx} 12 Q${rx-3} -14 ${rx-8} -28 M${rx+6} 12 Q${rx+8} -10 ${rx+14} -22"/>`).join('')}</g><g fill="#57a34e"><ellipse cx="-30" cy="8" rx="13" ry="5"/><ellipse cx="30" cy="12" rx="15" ry="5"/><ellipse cx="2" cy="2" rx="11" ry="4.4"/></g><circle cx="-30" cy="4" r="4" fill="#e8a2c0"/><path d="M-70 20 L70 20" stroke="#7d5836" stroke-width="6" stroke-linecap="round"/>`);
    case 'tents': return T(`${sh}<g>${[[-46,4,1],[6,-12,1.15],[52,6,.95]].map(([tx,ty,ts])=>`<g transform="translate(${tx} ${ty}) scale(${ts})"><path d="M-34 8 L0 -34 L34 8 Z" fill="#c9a86a"/><path d="M0 -34 L34 8 L12 8 Z" fill="#a98a52"/><path d="M-9 8 L0 -14 L9 8 Z" fill="#3d2c1c"/><path d="M-34 8 L34 8" stroke="#8a6b3c" stroke-width="3.4"/></g>`).join('')}</g>${flag(74, 4, accent)}`);
    default: return T(`${sh}<circle cx="0" cy="-30" r="26" fill="${accent}"/>`);
  }
}
export function worldMapSvg(world) {
  const name = normalizeQgWorld(world);
  const map = WORLD_MAPS[name];
  const id = name.toLowerCase();
  const rnd = mapRng(map.seed);
  // Fundo: céu, silhueta distante, nuvens, astro e pássaros.
  let backdrop = `<rect width="960" height="640" fill="url(#wm-sky-${id})"/>`;
  if (map.mood === 'desert') {
    backdrop += `<circle cx="812" cy="86" r="40" fill="#ffd98a"/><circle cx="812" cy="86" r="58" fill="rgba(255,217,138,.35)"/>`
      + `<path d="M0 300 L120 300 L150 238 L300 238 L330 300 L520 300 L555 222 L720 222 L755 300 L960 300 L960 640 L0 640 Z" fill="${map.far}" opacity=".55"/>`
      + `<rect y="292" width="960" height="348" fill="url(#wm-water-${id})"/>`
      + Array.from({ length: 16 }, () => { const x = rnd() * 900; const y = 320 + rnd() * 300; return `<path d="M${mf(x)} ${mf(y)} q60 -26 130 0" fill="none" stroke="rgba(180,120,55,.5)" stroke-width="3.4"/>`; }).join('');
  } else {
    const sun = map.mood === 'storm'
      ? '<circle cx="820" cy="80" r="34" fill="#d8dee0" opacity=".8"/>'
      : `<circle cx="820" cy="82" r="36" fill="#fff3c4"/><circle cx="820" cy="82" r="54" fill="rgba(255,243,196,.4)"/>`;
    backdrop += sun
      + `<path d="M0 286 L110 196 L210 258 L330 168 L450 252 L580 180 L700 256 L820 190 L960 268 L960 340 L0 340 Z" fill="${map.far}" opacity=".5"/>`
      + `<rect y="300" width="960" height="340" fill="url(#wm-water-${id})"/>`
      + Array.from({ length: 28 }, () => { const x = 16 + rnd() * 920; const y = 322 + rnd() * 300; const w = 22 + rnd() * 38; return `<path d="M${mf(x)} ${mf(y)} q${mf(w / 4)} -7 ${mf(w / 2)} 0 q${mf(w / 4)} 7 ${mf(w / 2)} 0" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
  }
  backdrop += Array.from({ length: 5 }, (_, i) => `<use href="#wm-${id}-cloud" transform="translate(${mf(120 + rnd() * 720)} ${mf(52 + rnd() * 90)}) scale(${mf(0.8 + rnd() * 0.9)})" opacity="${map.mood === 'storm' ? '.55' : '.9'}"/>`).join('')
    + Array.from({ length: 6 }, () => { const x = 90 + rnd() * 760; const y = 60 + rnd() * 110; return `<path d="M${mf(x)} ${mf(y)} q7 -7 14 0 q7 -7 14 0" fill="none" stroke="rgba(40,55,60,.65)" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
  if (map.mood === 'storm') {
    backdrop += Array.from({ length: 28 }, () => { const x = rnd() * 960; const y = rnd() * 560; return `<path d="M${mf(x)} ${mf(y)} l-9 26" stroke="rgba(220,235,242,.4)" stroke-width="2.2" stroke-linecap="round"/>`; }).join('');
  }
  if (name === 'Arukheea') {
    // Tsunami cercando a ilha (Lucas, 2026-12-24): parede de onda com
    // crista de espuma atrás da praia, assinatura do mundo no mapa.
    backdrop += `<path d="M-16 520 C30 360 26 220 96 138 C150 76 238 66 282 112 C240 104 196 128 178 176 C158 230 186 300 168 520 Z" fill="#1668a0"/>`
      + `<path d="M-16 520 C30 360 26 220 96 138 C138 88 214 74 262 104 C214 100 172 130 156 182 C138 240 160 330 148 520 Z" fill="#2e93c4"/>`
      + `<path d="M96 138 C150 76 238 66 282 112 C240 104 196 128 178 176" fill="none" stroke="#eaf7fd" stroke-width="16" stroke-linecap="round"/>`
      + `<path d="M178 176 C158 230 186 300 168 520" fill="none" stroke="rgba(234,247,253,.85)" stroke-width="9" stroke-linecap="round"/>`
      + Array.from({ length: 16 }, (_, i) => `<circle cx="${mf(120 + rnd() * 130)}" cy="${mf(96 + rnd() * 90)}" r="${mf(4 + rnd() * 8)}" fill="rgba(234,247,253,.95)"/>`).join('');
  }
  // Terreno elevado: falésia extrudada com estratos, praia, manchas de
  // bioma e curvas de nível — volume de diorama, não oval plana.
  const texMark = {
    mud: '<path d="M2 8 q8 -6 16 0" fill="none" stroke="rgba(90,64,36,.4)" stroke-width="2.6"/><circle cx="22" cy="16" r="2.6" fill="rgba(90,64,36,.4)"/>',
    cracked: '<path d="M0 14 L12 6 L20 14 L30 4 M12 6 L14 18" fill="none" stroke="rgba(50,44,36,.45)" stroke-width="2"/>',
    canopy: '<circle cx="8" cy="9" r="5" fill="rgba(30,80,40,.35)"/><circle cx="22" cy="16" r="4" fill="rgba(90,160,80,.35)"/>',
    dune: '<path d="M0 14 q15 -10 30 0" fill="none" stroke="rgba(180,120,55,.5)" stroke-width="2.6"/>',
    sand: '<circle cx="7" cy="8" r="2" fill="rgba(170,140,80,.55)"/><circle cx="20" cy="16" r="1.7" fill="rgba(170,140,80,.55)"/><path d="M12 20 q6 -4 12 0" stroke="rgba(170,140,80,.5)" fill="none" stroke-width="2"/>',
  }[map.texture];
  const sectorZones = map.sectors.slice(0, 4).map((sec, i) => {
    const zx = i % 2 === 0 ? 105 : 480; const zy = i < 2 ? 140 : 375;
    return `<rect x="${zx}" y="${zy}" width="375" height="235" fill="${i % 2 ? 'rgba(255,250,230,.10)' : 'rgba(30,40,25,.10)'}"/>`;
  }).join('');
  const sectorNames = map.sectors.map((sec, i) => { const ny = i === 4 ? 292 : sec.y < 300 ? 160 : 580; return `<text x="${sec.x}" y="${ny}" text-anchor="middle" font-size="15" font-weight="900" letter-spacing="2.4" fill="rgba(46,32,18,.82)">${sec.name}</text>`; }).join('');
  const perimeter = map.wall === 'compound'
    ? `<path d="${map.landPath}" fill="none" stroke="#6e5a44" stroke-width="13"/><path d="${map.landPath}" fill="none" stroke="#a87c4c" stroke-width="5" stroke-dasharray="18 7"/>`
    : `<path d="${map.landPath}" fill="none" stroke="rgba(28,17,8,.65)" stroke-width="4" stroke-dasharray="14 8"/>`;
  const ring = `<circle cx="480" cy="375" r="215" fill="none" stroke="rgba(255,120,60,.85)" stroke-width="3.4" stroke-dasharray="12 9"/><circle cx="${map.final[0]}" cy="${map.final[1]}" r="46" fill="none" stroke="#ffd28a" stroke-width="3.4"/><text x="${map.final[0]}" y="${map.final[1] + 68}" text-anchor="middle" font-size="13.5" font-weight="900" fill="#ffd28a" stroke="rgba(28,17,8,.8)" stroke-width="3.4" paint-order="stroke">FECHO DO ANEL</text>`;
  const terrain = `<path d="${map.landPath}" transform="translate(0 34)" fill="${map.cliff}"/>`
    + `<path d="${map.landPath}" transform="translate(0 34)" fill="none" stroke="rgba(60,42,22,.55)" stroke-width="3"/>`
    + `<path d="${map.landPath}" transform="translate(0 18)" fill="none" stroke="rgba(255,240,210,.35)" stroke-width="7"/>`
    + `<path d="${map.landPath}" fill="${map.sand}" stroke="rgba(120,90,45,.6)" stroke-width="3"/>`
    + `<path d="${map.landPath}" transform="translate(480 360) scale(.975) translate(-480 -360)" fill="url(#wm-land-${id})"/>`
    + map.patches.map((p) => `<path d="${p.d}" fill="${p.fill}" opacity=".55"/>`).join('')
    + `<clipPath id="wm-texclip-${id}"><path d="${map.landPath}"/></clipPath><g clip-path="url(#wm-texclip-${id})"><rect x="60" y="110" width="840" height="510" fill="url(#wm-tex-${id})"/>${sectorZones}</g>`
    + `<clipPath id="wm-landclip-${id}"><path d="${map.landPath}"/></clipPath><g clip-path="url(#wm-landclip-${id})">${Array.from({ length: 40 }, () => { const x = 60 + rnd() * 840; const y = 130 + rnd() * 480; return `<path d="M${mf(x)} ${mf(y)} q6 -5 13 0" fill="none" stroke="rgba(70,90,45,.18)" stroke-width="2.2" stroke-linecap="round"/>`; }).join('')}</g>`
    + `<path d="${map.landPath}" transform="translate(480 360) scale(.82) translate(-480 -360)" fill="none" stroke="rgba(255,250,230,.4)" stroke-width="2.4" stroke-dasharray="3 8"/>`
    + `<path d="${map.landPath}" transform="translate(480 360) scale(.66) translate(-480 -360)" fill="none" stroke="rgba(60,80,40,.28)" stroke-width="2.2" stroke-dasharray="3 9"/>`;
  const river = map.river
    ? `<path d="${map.river}" fill="none" stroke="${map.sand}" stroke-width="30" stroke-linecap="round"/>`
      + `<path d="${map.river}" fill="none" stroke="url(#wm-water-${id})" stroke-width="21" stroke-linecap="round"/>`
      + `<path d="${map.river}" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="4" stroke-dasharray="16 22" stroke-linecap="round"/>`
    : '';
  const roads = map.roads.map((d) => `<path d="${d}" fill="none" stroke="rgba(105,76,40,.6)" stroke-width="15" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#efdcb2" stroke-width="10" stroke-linecap="round"/><path d="${d}" fill="none" stroke="rgba(140,105,60,.75)" stroke-width="2.6" stroke-dasharray="11 10" stroke-linecap="round"/>`).join('');
  const rail = map.rail
    ? `<path d="${map.rail}" fill="none" stroke="#6e6050" stroke-width="13" stroke-linecap="round"/><path d="${map.rail}" fill="none" stroke="#4a3421" stroke-width="11" stroke-dasharray="4 9"/><path d="${map.rail}" fill="none" stroke="#c9ced2" stroke-width="2.4"/>`
    : '';
  const bridge = map.bridge
    ? `<g transform="translate(${map.bridge.x} ${map.bridge.y}) rotate(${map.bridge.a})"><rect x="-52" y="-17" width="104" height="34" rx="5" fill="#a87c4c"/><g stroke="#7d5836" stroke-width="3.4">${[-40,-24,-8,8,24,40].map((px) => `<path d="M${px} -17 L${px} 17"/>`).join('')}</g><path d="M-52 -17 L52 -17 M-52 17 L52 17" stroke="#5d4128" stroke-width="5"/></g>`
    : '';
  // Vegetação e landmarks ordenados por profundidade (y): quem está
  // na frente cobre quem está atrás, como na referência isométrica.
  const items = [];
  for (const zone of map.zones) {
    for (let i = 0; i < zone.n; i += 1) {
      const a = rnd() * Math.PI * 2; const r = Math.sqrt(rnd());
      const x = zone.x + Math.cos(a) * zone.rx * r;
      const y = zone.y + Math.sin(a) * zone.ry * r;
      if (map.pois.some((poi) => Math.hypot(poi.x - x, poi.y - y) < 78)) continue;
      const s = (0.55 + (y / 640) * 0.75) * (0.8 + rnd() * 0.45);
      items.push({ y, svg: `<use href="#wm-${id}-${zone.type}" transform="translate(${mf(x)} ${mf(y)}) scale(${mf(s)})"/>` });
    }
  }
  for (const poi of map.pois) items.push({ y: poi.y + 6, svg: mapLandmark(poi.art, poi.x, poi.y, map.accent) });
  items.sort((p, q) => p.y - q.y);
  const scene = items.map((i) => i.svg).join('');
  // Primeiro plano: moldura viva nos cantos inferiores.
  const fgType = name === 'Arukheea' ? 'palm' : name === 'Ckesalth' ? 'cactus' : name === 'Barburhen' ? 'dead' : 'tree';
  const foreground = `<use href="#wm-${id}-${fgType}" transform="translate(52 612) scale(1.55)"/><use href="#wm-${id}-rock" transform="translate(112 626) scale(1.7)"/><use href="#wm-${id}-${fgType}" transform="translate(906 614) scale(1.45)"/><use href="#wm-${id}-bush" transform="translate(852 630) scale(1.8)"/>`;
  // POIs: pino numerado + placa legível dentro da carta, nunca cortada.
  const pois = map.pois.map((poi, i) => {
    const w = Math.round(poi.label.length * 8.6 + 22);
    let lx = poi.side === 'l' ? poi.x - w - 24 : poi.x + 24;
    lx = Math.max(10, Math.min(950 - w, lx));
    const ly = Math.max(84, Math.min(586, poi.y - 14 + (poi.dy ?? [-48, 38, 36, -48, 0, 0][i] ?? 0)));
    return `<g class="qg-map-poi"><circle cx="${poi.x}" cy="${poi.y + 16}" r="21" fill="none" stroke="${map.accent}" stroke-width="3" opacity=".65"/><circle cx="${poi.x}" cy="${poi.y + 16}" r="15" fill="${map.accent}" stroke="#fff7e6" stroke-width="3.4"/><text x="${poi.x}" y="${poi.y + 21.5}" text-anchor="middle" font-size="16" font-weight="900" fill="#fff7e6">${i + 1}</text>`
      + `<rect x="${lx}" y="${ly}" width="${w}" height="29" rx="8" fill="rgba(28,17,8,.9)" stroke="#d9a45b" stroke-width="2"/><text x="${lx + w / 2}" y="${ly + 20}" text-anchor="middle" font-size="16.5" font-weight="800" fill="#ffe9c4">${poi.label}</text></g>`;
  }).join('');
  const titleW = Math.min(620, 44 + map.title.length * 14.5);
  return `<svg class="qg-world-map-svg" viewBox="0 0 960 640" role="img" aria-label="Mapa ilustrado de ${map.title}" xmlns="http://www.w3.org/2000/svg"><defs>`
    + `<linearGradient id="wm-sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.sky[0]}"/><stop offset="1" stop-color="${map.sky[1]}"/></linearGradient>`
    + `<linearGradient id="wm-water-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.water[0]}"/><stop offset="1" stop-color="${map.water[1]}"/></linearGradient>`
    + `<linearGradient id="wm-land-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${map.land[0]}"/><stop offset="1" stop-color="${map.land[1]}"/></linearGradient>`
    + `<pattern id="wm-tex-${id}" width="32" height="26" patternUnits="userSpaceOnUse">${texMark}</pattern>`
    + `<clipPath id="wm-emblem-${id}"><circle cx="892" cy="566" r="38"/></clipPath>${mapSymbols(id)}</defs>`
    + `${backdrop}${terrain}${river}${roads}${rail}${bridge}${scene}${ring}${perimeter}${sectorNames}${foreground}${pois}`
    + `<rect x="5" y="5" width="950" height="630" rx="18" fill="none" stroke="#d9a45b" stroke-width="4"/><rect x="15" y="15" width="930" height="610" rx="13" fill="none" stroke="rgba(28,17,8,.55)" stroke-width="2.4"/>`
    + `<g><rect x="24" y="22" rx="12" width="${mf(titleW)}" height="58" fill="rgba(28,17,8,.92)" stroke="#d9a45b" stroke-width="2.6"/><rect x="32" y="30" rx="8" width="${mf(titleW - 16)}" height="42" fill="none" stroke="rgba(217,164,91,.5)" stroke-width="1.6"/><text x="48" y="60" font-size="27" font-weight="900" fill="#ffd28a">${map.title}</text></g>`
    + `<g transform="translate(886 74)"><circle r="37" fill="rgba(28,17,8,.9)" stroke="#d9a45b" stroke-width="2.6"/><path d="M0 -29 L9 7 L0 0 L-9 7 Z" fill="#ffd28a"/><path d="M0 29 L9 -7 L0 0 L-9 -7 Z" fill="#8a6238"/><path d="M-29 0 L7 -9 L0 0 L7 9 Z" fill="#a87c4c"/><path d="M29 0 L-7 -9 L0 0 L-7 9 Z" fill="#6e5230"/><text y="-44" text-anchor="middle" font-size="18" font-weight="900" fill="#fff7e6" stroke="rgba(28,17,8,.8)" stroke-width="3" paint-order="stroke">N</text></g>`
    + `<image href="assets/brand/kr-emblem-official.jpg" x="854" y="528" width="76" height="76" clip-path="url(#wm-emblem-${id})"/><circle cx="892" cy="566" r="38" fill="none" stroke="#d9a45b" stroke-width="3.4"/>`
    + `<g><rect x="24" y="584" width="196" height="36" rx="9" fill="rgba(28,17,8,.88)" stroke="#d9a45b" stroke-width="2"/><rect x="38" y="604" width="72" height="7" fill="#fff7e6"/><rect x="110" y="604" width="72" height="7" fill="#8a6238"/><text x="38" y="600" font-size="13" font-weight="800" fill="#ffe9c4">0</text><text x="150" y="600" font-size="13" font-weight="800" fill="#ffe9c4">500 m</text></g></svg>`;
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
  { id: 'granada', pack: 'armory', name: 'Granada', type: 'TYPE: Arremessável · Armorypack', desc: 'Granada de fragmentação. Ocupa um espaço da PackBack.', icon: '✦', img: 'assets/qg-wari/item-granada.webp', attrs: [['EFEITO','Explosão em área'],['PACK','Armorypack'],['ESPAÇO','1 espaço']] },
  { id: 'mina', pack: 'armory', name: 'Mina Terrestre', type: 'TYPE: Armadilha · Armorypack', desc: 'Mina terrestre armadilha. Ocupa um espaço da PackBack.', icon: '✦', img: 'assets/qg-wari/item-mina.webp', attrs: [['EFEITO','Armadilha'],['PACK','Armorypack'],['ESPAÇO','1 espaço']] },
]);
export const WARI_LOCKED_SLOTS = Object.freeze([
  { id: 'pilhagem', name: 'Pilhagem de Batalha', desc: 'Slot do Arsenal abastecido por pilhagens no ring: tudo que você pilhar continua com você até o GAME OVER.' },
  { id: 'forja', name: 'Forja do Armeiro', desc: 'Slot do Arsenal abastecido pela Forja (loja oficial), em construção. Sem cobrança, sem promessa.' },
]);
export function arsenalItem(id) {
  return WARI_ARSENAL.find((i) => i.id === id) || WARI_INNATE.find((i) => i.id === id) || WARI_LOCKED_SLOTS.find((i) => i.id === id) || null;
}
// PackBack/Warbag (Lucas, 2026-12-27 resumo): os espaços limitados são
// normalmente armamentos e explosivos. Cada item distinto ocupa UM
// espaço independente da quantidade. Constantes, kits/medicamentos e
// munições ficam no segmento inferior, sem ocupar espaço. Regramento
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
  id: 'faca-nivel-1', name: 'Faca Nível 1', img: 'assets/qg-wari/item-faca.webp',
  type: 'TYPE: Item inicial · Coldre',
  desc: 'Item inicial do Zheers, carregada no coldre. Não ocupa espaço da PackBack. Na partida, toque na figura da Packbag para equipar.',
  attrs: [['DANO','Corpo-a-corpo'],['ORIGEM','Coldre'],['ESPAÇO','Nenhum']],
});
export const INNATE_KRAVMAGA = Object.freeze({
  id: 'kravmaga', name: 'Kravmaga', img: 'assets/qg-wari/item-kravmaga.webp',
  type: 'TYPE: Habilidade nata · Corpo-a-corpo',
  desc: 'Habilidade nata do Zheers. Sempre disponível na Packbag, sem ocupar espaço: toque na figura para assumir a guarda e atacar com o botão de fogo.',
  attrs: [['DANO','Corpo-a-corpo'],['ORIGEM','Habilidade nata'],['ESPAÇO','Nenhum']],
});
// Lucas 2026-12-27: segundo segmento da Packbag — coldre, sem espaço.
export const WARI_HOLSTER = Object.freeze([
  Object.freeze({ id: 'agua', name: 'Água', img: 'assets/qg-wari/item-agua.webp', type: 'TYPE: Coldre · Infinita', desc: 'Água constante: não acaba e não ocupa espaço.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum'],['ESTOQUE','Infinito']] }),
  Object.freeze({ id: 'racao', name: 'Ração de Campanha', img: 'assets/qg-wari/item-racao.webp', type: 'TYPE: Coldre · Infinita', desc: 'Alimento constante: não acaba e não ocupa espaço.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum'],['ESTOQUE','Infinito']] }),
  HOLSTER_KNIFE,
  INNATE_KRAVMAGA,
  Object.freeze({ id: 'lanterna', name: 'Lanterna', img: 'assets/qg-wari/item-lanterna.webp', type: 'TYPE: Coldre · Constante', desc: 'Lanterna constante, sempre disponível e sem ocupar espaço; equipar é decisão do jogador.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'mascara-gas', name: 'Máscara de Gás', img: 'assets/qg-wari/item-mascara-gas.webp', type: 'TYPE: Coldre · Constante', desc: 'Máscara de gás constante, sempre disponível e sem ocupar espaço; equipar é decisão do jogador.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum'],['EFEITO','Protege do gás']] }),
  Object.freeze({ id: 'muro', name: 'Muro de Proteção', img: 'assets/qg-wari/item-muro.webp', type: 'TYPE: Coldre · 1 por Ring', desc: 'Muro de sacos de areia: 1 por Ring, sem ocupar espaço.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum'],['USO','1 por Ring']] }),
  Object.freeze({ id: 'kit', name: 'Kit de Primeiros Socorros', img: 'assets/qg-wari/item-kit.webp', type: 'TYPE: Constante · Medicamento', desc: 'Um dos 3 kits iniciais. Recupera 100% da Vitallity; número limitado, sem ocupar espaço.', attrs: [['RECUPERA','100%'],['INICIAL','1'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'bandagem', name: 'Bandagem de Campo', img: 'assets/qg-wari/item-bandagem.webp', type: 'TYPE: Constante · Medicamento', desc: 'Um dos 3 kits iniciais. Recupera 50% da Vitallity; número limitado, sem ocupar espaço.', attrs: [['RECUPERA','50%'],['INICIAL','1'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'adrenalina', name: 'Adrenalina', img: 'assets/qg-wari/item-adrenalina.webp', type: 'TYPE: Constante · Medicamento', desc: 'Um dos 3 kits iniciais. Recupera 25% da Vitallity; número limitado, sem ocupar espaço.', attrs: [['RECUPERA','25%'],['INICIAL','1'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'energetico', name: 'Energético', img: 'assets/qg-wari/item-energetico.webp', type: 'TYPE: Constante · Como água', desc: 'Energético constante como água: não acaba, recupera 200 de fôlego e não ocupa espaço.', attrs: [['RECUPERA','200'],['ESTOQUE','Infinito'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'municoes', name: 'Munições', img: 'assets/qg-wari/item-carregador.webp', type: 'TYPE: Coldre · Número limitado', desc: 'Número total de munições; começa com 100 de cada arma nível 1.', attrs: [['ORIGEM','Coldre'],['ESPAÇO','Nenhum'],['INICIAL','100 por arma nível 1']] }),
  Object.freeze({ id: 'colete', name: 'Colete', img: 'assets/qg-wari/item-colete.webp', type: 'TYPE: Coldre · Constante', desc: 'Defesa equipável junto com as demais peças (borda azul). Nível 1 soma 25 de defesa, atingida antes da vitalidade; atualiza a cada Ring, sem se perder e sem ocupar espaço. Cores: preta, azul marinho, camuflado verde, camuflado cinza; do nível 5, vibrantes.', attrs: [['NÍVEL INICIAL','1'],['DEFESA','+25'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'luva', name: 'Luva Tática', img: 'assets/qg-wari/item-luva.webp', type: 'TYPE: Defesa · Constante', desc: 'Defesa equipável junto com colete, capacete, joelheira e coturno (borda azul): soma 10 de defesa, atingida antes da vitalidade. Cor preta no nível 1; vibrante do nível 5.', attrs: [['DEFESA','+10'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'joelheira', name: 'Joelheira', img: 'assets/qg-wari/item-joelheira.webp', type: 'TYPE: Defesa · Constante', desc: 'Defesa equipável junto com as demais peças (borda azul): soma 10 de defesa, atingida antes da vitalidade. Cor preta no nível 1; vibrante do nível 5.', attrs: [['DEFESA','+10'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'coturno', name: 'Coturno', img: 'assets/qg-wari/item-coturno.webp', type: 'TYPE: Defesa · Constante', desc: 'Defesa equipável junto com as demais peças (borda azul): soma 10 de defesa, atingida antes da vitalidade. Cor preta no nível 1; vibrante do nível 5.', attrs: [['DEFESA','+10'],['ESPAÇO','Nenhum']] }),
  Object.freeze({ id: 'capacete', name: 'Capacete', img: 'assets/qg-wari/item-capacete.webp', type: 'TYPE: Coldre · Constante', desc: 'Defesa equipável junto com as demais peças (borda azul). Nível 1 soma 25 de defesa, atingida antes da vitalidade; atualiza a cada Ring, sem se perder e sem ocupar espaço. Cores: preta, azul marinho, camuflado verde, camuflado cinza; do nível 5, vibrantes.', attrs: [['NÍVEL INICIAL','1'],['DEFESA','+25'],['ESPAÇO','Nenhum']] }),
]);
export const WARI_INNATE = WARI_HOLSTER;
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
    + ` · coldre sem espaço: ${WARI_HOLSTER.map((i) => i.name).join(' · ')}`;
}
export const WARBAG_KEY = 'KR_WARBAG_V1';
// Pilhagem persistente (Lucas, 2026-12-29): mesma chave gravada pela
// partida (packbagRules3d LOOT_PERSIST_KEY — chunk leve sem imports,
// teste de deriva pina os dois lados). O War'I lê e mostra o que foi
// pilhado; só o GAME OVER apaga.
export const LOOT_PERSIST_KEY = 'KR_PILHAGEM_PERSISTENTE_V1';
const LOOT_WEAPON_NAMES = Object.freeze({
  g19: 'Pistola 9MM', m4: 'Fuzil de Assalto M4', ar47: 'Fuzil de Assalto AR-47',
  mp5: 'Submetralhadora MP5', barrett: 'Barrett MRAD MK22',
  pulse: 'Rifle de Pulso General', shotgun: 'Shotgun Breach SG-12',
  lmg: 'LMG Skeetw MG-6', sucata: 'Lança de Sucata',
});
export function lootPersistItems(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const items = [];
  const seen = new Set();
  for (const slot of [1, 2, 4]) {
    const weaponId = raw.slots?.[slot] ?? raw.slots?.[String(slot)];
    if (!weaponId || seen.has(weaponId)) continue;
    seen.add(weaponId);
    items.push({ id: weaponId, name: LOOT_WEAPON_NAMES[weaponId] ?? weaponId, qty: 1 });
  }
  const labels = [
    ['frag', 'Granada'], ['mine', 'Mina Terrestre'], ['medkit', 'Kit de Primeiros Socorros'],
    ['bandage', 'Bandagem de Campo'], ['adrenaline', 'Adrenalina'], ['gloo', 'Muro de Proteção'],
    ['food', 'Ração'], ['water', 'Água'], ['metal', 'Metal'], ['wood', 'Madeira'],
    ['components', 'Componentes'], ['fuel', 'Combustível'],
  ];
  for (const [key, name] of labels) {
    const qty = Math.floor(Number(raw.inventory?.[key]) || 0);
    if (qty > 0) items.push({ id: key, name, qty });
  }
  const ammo = Object.entries(raw.inventory?.ammo ?? {})
    .reduce((sum, [, qty]) => sum + Math.max(0, Math.floor(Number(qty) || 0)), 0)
    + Math.max(0, Math.floor(Number(raw.ammoMag) || 0));
  if (ammo > 0) items.push({ id: 'municoes', name: 'Munições', qty: ammo });
  if ((raw.gear?.vest ?? 0) > 1) items.push({ id: 'colete', name: `Colete nível ${raw.gear.vest}`, qty: 1 });
  if ((raw.gear?.helmet ?? 0) > 1) items.push({ id: 'capacete', name: `Capacete nível ${raw.gear.helmet}`, qty: 1 });
  for (const att of [...(raw.weaponAttachments ?? []), ...(raw.attachmentBag ?? [])]) {
    if (typeof att === 'string' && att) items.push({ id: att, name: `Anexo ${att}`, qty: 1 });
  }
  return items;
}
export function lootPersistSummary(raw) {
  const items = lootPersistItems(raw);
  if (!items.length) return null;
  return items.map((item) => (item.qty > 1 ? `${item.name} ×${item.qty}` : item.name)).join(' · ');
}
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
export function guildTopOccupantText({ account, serverSession, serverGuild, syncing = false, syncComplete = false, syncError = false } = {}) {
  if (serverGuild) {
    const leaderName = typeof serverGuild.leader?.name === 'string' ? serverGuild.leader.name.trim() : '';
    return leaderName
      ? `${leaderName} — Alto Líder (servidor)`
      : 'Integridade pendente — guilda sincronizada sem Alto Líder. Tente atualizar; a hierarquia não foi alterada.';
  }
  if (!serverSession?.token) return account?.guild ? 'Sem sessão do servidor — confirme para sincronizar.' : 'Sem sessão do servidor.';
  if (syncing) return 'Consultando o Alto Líder no servidor…';
  if (syncError) return 'Não foi possível confirmar o Alto Líder. Tente atualizar o servidor.';
  if (syncComplete) return account?.guild ? 'Guilda local ainda não confirmada no servidor.' : 'Sem guilda no servidor — vaga não aplicável.';
  return 'Sessão ativa — aguardando primeira consulta ao servidor.';
}
export function guildCommandsVisible(account) {
  return !account?.guild;
}
// Bandeiras das Guildas (Lucas, 2026-12-25/26): a primeira bandeira
// fotográfica é o padrão oficial Devs PhD. As outras 16 foram
// refeitas como assets fotográficos realistas harmonizados nela —
// mesmo fundo aprovado (pedra rachada, tecido vermelho rasgado,
// travessão de ferro, louros, estrela e losango), carga central
// dominante em relevo de ouro/aço/osso. Vetor reprovado removido.
// Alto Líder escolhe uma entre as 17; IDs inalterados.
export const GUILD_BANNERS = Object.freeze([
  { id: 'estandarte-fundador', image: 'assets/qg-wari/guild-banner.webp', name: 'Estandarte do Fundador', motto: 'A primeira bandeira', cloth: '#6e1420', cloth2: '#3d0a12', accent: '#d8a94e', charge: 'rifles', cut: 'gonfalon', field: 'gores', scene: 'ember' },
  { id: 'lobo-barburhen', image: 'assets/qg-wari/guild-banner-lobo-barburhen.webp', name: 'Fuzis Cruzados', motto: 'Dois fuzis, uma sentença', cloth: '#4a0f16', cloth2: '#1c0509', accent: '#cfd6dd', charge: 'rifles', cut: 'gonfalon', field: 'pale', scene: 'ash' },
  { id: 'falcao-priadus', image: 'assets/qg-wari/guild-banner-falcao-priadus.webp', name: 'Pistolas Cruzadas', motto: 'Curta distância, decisão final', cloth: '#12351f', cloth2: '#04140a', accent: '#d8a94e', charge: 'pistolas', cut: 'swallow', field: 'chevron', scene: 'jungle' },
  { id: 'tsunami-arukheea', image: 'assets/qg-wari/guild-banner-tsunami-arukheea.webp', name: 'Rifle e Pistola', motto: 'Longo e curto alcance', cloth: '#0d3552', cloth2: '#031626', accent: '#9fd8e8', charge: 'rifle-pistola', cut: 'triple', field: 'waves', scene: 'sea' },
  { id: 'palmeira-guerra', image: 'assets/qg-wari/guild-banner-palmeira-guerra.webp', name: 'Facas Cruzadas', motto: 'Silêncio antes do corte', cloth: '#0d3a4a', cloth2: '#03202b', accent: '#d8c98a', charge: 'facas', cut: 'swallow', field: 'bend', scene: 'coast' },
  { id: 'templo-pedra', image: 'assets/qg-wari/guild-banner-templo-pedra.webp', name: 'Espadas Cruzadas', motto: 'Honra em fio duplo', cloth: '#4a3a22', cloth2: '#1f1508', accent: '#e0b45c', charge: 'espadas', cut: 'rect', field: 'chief', scene: 'temple' },
  { id: 'escorpiao-ckesalth', image: 'assets/qg-wari/guild-banner-escorpiao-ckesalth.webp', name: 'Faca e Espada', motto: 'Corte curto, corte nobre', cloth: '#5c3d12', cloth2: '#271a04', accent: '#f0c75e', charge: 'faca-espada', cut: 'triple', field: 'saltire', scene: 'desert' },
  { id: 'trem-ferro', image: 'assets/qg-wari/guild-banner-trem-ferro.webp', name: 'Caveira Humana', motto: 'Os caídos marcham conosco', cloth: '#2e2a33', cloth2: '#100e14', accent: '#e07b39', charge: 'caveira-humana', cut: 'rect', field: 'rail', scene: 'iron' },
  { id: 'comboio-deserto', image: 'assets/qg-wari/guild-banner-comboio-deserto.webp', name: 'Caveira de Cachorro', motto: 'Fidelidade além da morte', cloth: '#54401e', cloth2: '#221806', accent: '#d8a94e', charge: 'caveira-cachorro', cut: 'gonfalon', field: 'bend', scene: 'dust' },
  { id: 'drone-resgate', image: 'assets/qg-wari/guild-banner-drone-resgate.webp', name: 'Caveira de Touro', motto: 'Força que não recua', cloth: '#1d2b3a', cloth2: '#070f18', accent: '#e07b39', charge: 'caveira-touro', cut: 'swallow', field: 'canton', scene: 'sky' },
  { id: 'faca-coldre', image: 'assets/qg-wari/guild-banner-faca-coldre.webp', name: 'Granada', motto: 'Três segundos de destino', cloth: '#3a1220', cloth2: '#15050c', accent: '#e8e3d5', charge: 'granada', cut: 'triple', field: 'pile', scene: 'wine' },
  { id: 'escudo-gloo', image: 'assets/qg-wari/guild-banner-escudo-gloo.webp', name: 'Avião de Guerra', motto: 'O céu também ataca', cloth: '#123a4a', cloth2: '#041a24', accent: '#9fe8f2', charge: 'aviao', cut: 'rect', field: 'bordure', scene: 'ice' },
  { id: 'chama-ring', image: 'assets/qg-wari/guild-banner-chama-ring.webp', name: 'Tanque de Guerra', motto: 'Blindagem sobre a ruína', cloth: '#5c1a08', cloth2: '#220a02', accent: '#ffb03a', charge: 'tanque', cut: 'gonfalon', field: 'quarters', scene: 'ember' },
  { id: 'caveira-baleia', image: 'assets/qg-wari/guild-banner-caveira-baleia.webp', name: 'Munição', motto: 'Nunca sem o próximo tiro', cloth: '#26343a', cloth2: '#0a1216', accent: '#e5d9b8', charge: 'municao', cut: 'swallow', field: 'cross', scene: 'bone' },
  { id: 'jacare-pantano', image: 'assets/qg-wari/guild-banner-jacare-pantano.webp', name: 'Navio de Guerra', motto: 'A maré obedece ao canhão', cloth: '#1e3a1a', cloth2: '#071206', accent: '#9aa84e', charge: 'navio', cut: 'triple', field: 'chevron', scene: 'swamp' },
  { id: 'rato-dedo-duro', image: 'assets/qg-wari/guild-banner-rato-dedo-duro.webp', name: 'Pirata', motto: 'Sem porto, sem perdão', cloth: '#33241a', cloth2: '#120b06', accent: '#d8a94e', charge: 'pirata', cut: 'rect', field: 'lozenge', scene: 'ruin' },
  { id: 'marechal-ferro', image: 'assets/qg-wari/guild-banner-marechal-ferro.webp', name: 'Arco-Íris de Guerra', motto: 'Depois da tempestade, o ring', cloth: '#26221c', cloth2: '#0c0905', accent: '#d8a94e', charge: 'arco-iris', cut: 'gonfalon', field: 'imperial', scene: 'imperial' },
]);
export const GUILD_BANNER_IDS = Object.freeze(GUILD_BANNERS.map((b) => b.id));
export const guildBannerById = (id) => GUILD_BANNERS.find((b) => b.id === id) || GUILD_BANNERS[0];
// Cânone Lucas (2026-12-26): bandeira se escolhe UMA ÚNICA VEZ, na
// criação, junto do nome; nome e bandeira imutáveis depois. Antes de
// fundar, a escolha é rascunho; com guilda, ninguém troca nada — o
// servidor repete a trava (guild_identity_immutable).
export function chooseGuildBanner(account, bannerId) {
  if (!account || account.guild || !GUILD_BANNER_IDS.includes(bannerId)) return account;
  return { ...account, guildBannerDraft: bannerId };
}
export const GUILD_MEMBER_AVATAR = 'assets/qg-wari/zheers-avatar.webp';
export function guildMemberAvatar(member) {
  return member?.avatar || GUILD_MEMBER_AVATAR;
}
export function guildBannerImage(banner) {
  const b = typeof banner === 'string' ? guildBannerById(banner) : (banner || GUILD_BANNERS[0]);
  return b.image || GUILD_BANNERS[0].image;
}
function withGuild(account, name, profile, role, banner = null) {
  const guild = String(name ?? '').trim().slice(0, 40);
  if (!account || account.guild || guild.length < 3) return account;
  return { ...account, guild, guildRole: role, guildProfile: GUILD_PROFILES.includes(profile) ? profile : null, guildBanner: banner, guildBannerDraft: null };
}
export function foundGuild(account, name, profile = null, banner = null) {
  if (!GUILD_BANNER_IDS.includes(banner)) return account;
  return withGuild(account, name, profile, GUILD_TOP_ROLE, banner);
}
export function joinGuild(account, name) {
  return withGuild(account, name, null, GUILD_MEMBER_ROLE);
}
export function applyGuild(account, name, profile = null) {
  return withGuild(account, name, profile, GUILD_MEMBER_ROLE);
}
export function leaveGuild(account) {
  if (!account) return account;
  return { ...account, guild: null, guildProfile: null, guildRole: null, guildBanner: null, guildBannerDraft: null, guildBannerPending: null };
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
  if (!guild) return { ...account, guild: null, guildProfile: null, guildRole: null, guildId: null, guildBanner: null, guildBannerDraft: null, guildBannerPending: null };
  return { ...account, guild: guild.name, guildProfile: guild.profile, guildRole: guild.myRole, guildId: guild.id, guildBanner: guildBannerById(guild.banner).id, guildBannerDraft: null, guildBannerPending: null };
}
// Migração da guilda local legada (Lucas G100 2026-12-24): guilda
// criada antes do cânone do fundador pode estar gravada como "membro"
// e sem perfil. Quem fundou tem que cair no posto mais alto: se a
// guilda ainda não existe no servidor, ela é fundada agora por quem a
// carrega neste aparelho (Alto Líder automático); se já existe, entra
// como membro. Conflito nomeado, nunca sobrescreve guilda alheia.
export async function migrateLegacyGuild(fetchFn, base, token, account) {
  if (!account?.guild) return null;
  const join = async () => {
    const out = await guildApi(fetchFn, base, token, 'POST', '/guilds/join', { name: account.guild });
    if (!out?.guild) throw Object.assign(new Error('guild_error'), { code: 'guild_error' });
    return out.guild;
  };
  try {
    return await join();
  } catch (error) {
    if (error?.code !== 'guild_not_found') throw error;
    let created;
    try {
      created = await guildApi(fetchFn, base, token, 'POST', '/guilds', {
        name: account.guild,
        profile: GUILD_PROFILES.includes(account.guildProfile) ? account.guildProfile : null,
        // Legado anterior ao cânone da bandeira única: migra com a
        // bandeira gravada neste aparelho ou o Estandarte do Fundador.
        banner: GUILD_BANNER_IDS.includes(account.guildBanner) ? account.guildBanner : GUILD_BANNERS[0].id,
      });
    } catch (createError) {
      if (createError?.code !== 'guild_name_taken') throw createError;
      return join(); // colisão concorrente: só entra se o servidor autorizar
    }
    if (!created?.guild) throw Object.assign(new Error('guild_error'), { code: 'guild_error' });
    return created.guild;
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
  invalid_banner: 'Escolha a bandeira da guilda: uma das 17 oficiais, uma única vez na criação.',
  guild_identity_immutable: 'Nome e bandeira da guilda são imutáveis após a fundação.',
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

export function validateRegistration({ name, email, password, consent, ageConfirmed, minPasswordLength = 8 }) {
  const errors = [];
  if (!String(name ?? '').trim() || String(name).trim().length < 2) errors.push('Informe seu nome de guerra (mínimo 2 letras).');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) errors.push('Informe um e-mail válido.');
  const minimum = Number.isInteger(minPasswordLength) && minPasswordLength >= 8 ? minPasswordLength : 8;
  if (String(password ?? '').length < minimum) errors.push(`A senha precisa de pelo menos ${minimum} caracteres.`);
  if (ageConfirmed !== true) errors.push('Confirme que tem 18 anos ou mais para continuar.');
  if (!consent) errors.push('Aceite os termos e a privacidade para continuar.');
  return errors;
}

export function validateLogin({ email, password, ageConfirmed }) {
  const errors = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email ?? '').trim())) errors.push('Informe um e-mail válido.');
  if (!String(password ?? '')) errors.push('Informe sua senha.');
  if (ageConfirmed !== true) errors.push('Confirme que tem 18 anos ou mais para continuar.');
  return errors;
}

const isSecureBrowserUrl = (value) => {
  try {
    const url = new URL(String(value));
    return (url.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      && !url.username && !url.password;
  } catch { return false; }
};

export function resolvePlatformAuthConfig(raw = {}) {
  const baseUrl = String(raw.baseUrl ?? '').trim();
  if (!baseUrl) return { mode: 'local', baseUrl: '' };
  let parsed;
  try { parsed = new URL(baseUrl); } catch { return { mode: 'misconfigured', baseUrl: '', reason: 'URL inválida.' }; }
  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (!isSecureBrowserUrl(baseUrl) || (!localHost && parsed.protocol !== 'https:') || parsed.search || parsed.hash || parsed.pathname !== '/') {
    return { mode: 'misconfigured', baseUrl: '', reason: 'A URL deve ser HTTPS e apontar para a raiz do serviço.' };
  }
  const termsVersion = String(raw.termsVersion ?? '').trim();
  const privacyVersion = String(raw.privacyVersion ?? '').trim();
  const termsUrl = String(raw.termsUrl ?? '').trim();
  const privacyUrl = String(raw.privacyUrl ?? '').trim();
  if (!termsVersion || !privacyVersion || termsVersion.length > 120 || privacyVersion.length > 120
      || !isSecureBrowserUrl(termsUrl) || !isSecureBrowserUrl(privacyUrl)) {
    return { mode: 'misconfigured', baseUrl: parsed.origin, reason: 'Faltam versões atuais e links oficiais de Termos/Privacidade.' };
  }
  return { mode: 'remote', baseUrl: parsed.origin, termsVersion, privacyVersion, termsUrl, privacyUrl };
}

export async function platformAuthRequest(fetchFn, config, path, { method = 'GET', body } = {}) {
  if (config?.mode !== 'remote') throw Object.assign(new Error('auth_not_configured'), { code: 'auth_not_configured' });
  const headers = { accept: 'application/json' };
  const options = { method, credentials: 'include', cache: 'no-store', headers };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    headers['x-csrf-token'] = 'same-origin';
    options.body = JSON.stringify(body);
  }
  const response = await fetchFn(new URL(path, `${config.baseUrl}/`).toString(), options);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(data?.error || 'request_failed'), {
    code: data?.error || 'request_failed', status: response.status,
  });
  return { status: response.status, data };
}

export function platformAuthErrorText(error) {
  if (error?.status === 401) return 'Credenciais inválidas ou e-mail ainda não verificado. Você pode solicitar novamente o e-mail de verificação.';
  if (error?.status === 403) return 'O serviço recusou a origem ou a proteção CSRF. Verifique a configuração do ambiente.';
  if (error?.code === 'registration_closed') return 'Cadastro remoto indisponível: versões atuais de Termos e Privacidade não estão publicadas no serviço.';
  if (error?.code === 'mail_unavailable') return 'Cadastro remoto indisponível: o envio de e-mail não está configurado.';
  if (error?.code === 'invalid_password') return 'A senha remota precisa ter de 12 a 72 caracteres.';
  if (error?.code === 'age_confirmation_required') return 'Confirme que tem 18 anos ou mais para continuar.';
  if (error?.code === 'current_acceptance_required') return 'A aceitação atual de Termos/Privacidade não foi confirmada. Atualize e leia as versões publicadas.';
  if (error?.code === 'oidc_unavailable') return 'Google OIDC ainda não está configurado no serviço.';
  return 'Serviço de identidade indisponível. Nada foi salvo como conta remota.';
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

export function bindPlatformEntry({ doc = document, storage = localStorage, sessionStorage: sessionStore = globalThis.sessionStorage, location = globalThis.location, setTimeoutFn = setTimeout, clearTimeoutFn = clearTimeout, fetchFn = globalThis.fetch, authConfig = globalThis.__KR_PLATFORM_AUTH_CONFIG__ || {} } = {}) {
  const root = doc.querySelector('#platformEntry');
  if (!root || root.dataset.bound) return null;
  root.dataset.bound = '1';
  root.dataset.openingMotion = openingPrefersPoster(doc.defaultView || globalThis) ? 'static' : 'animated';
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
  let guildSyncComplete = false;
  let guildSyncError = null;
  const apiBase = guildApiBase(location);
  const platformAuth = resolvePlatformAuthConfig(authConfig);
  let remoteAuthUser = null;
  let localLoginRequested = false;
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

  function renderPlatformAuthConfig() {
    const message = platformAuth.mode === 'local'
      ? 'Modo local-first: esta tela não usa o serviço platform-auth nem confirma uma conta remota.'
      : platformAuth.mode === 'misconfigured'
        ? `Autenticação remota bloqueada: ${platformAuth.reason} Nenhuma credencial será enviada.`
        : `Configuração de cliente presente (${platformAuth.termsVersion} / ${platformAuth.privacyVersion}); isso não comprova deploy nem disponibilidade do serviço.`;
    status('#registerAuthMode', message);
    status('#loginAuthMode', message);
    const remote = platformAuth.mode === 'remote';
    const localOnly = platformAuth.mode === 'local';
    const regConsentText = $('#regConsentText');
    if (regConsentText) regConsentText.textContent = remote
      ? 'Li e aceito as versões de Termos e Privacidade exibidas abaixo para solicitar cadastro remoto.'
      : 'Aceito os termos e a privacidade. Minha conta fica neste aparelho enquanto o serviço remoto não está configurado.';
    const loginConsentText = $('#loginConsentText');
    if (loginConsentText) loginConsentText.textContent = remote
      ? 'Para entrar com Google, li e aceito as versões de Termos e Privacidade exibidas abaixo.'
      : 'Para entrar com Google, aceito os termos e a privacidade.';
    for (const [prefix, termsId, privacyId] of [
      ['register', '#regTermsLink', '#regPrivacyLink'],
      ['login', '#loginTermsLink', '#loginPrivacyLink'],
    ]) {
      const block = $(`#${prefix}LegalLinks`);
      block?.classList.toggle('hidden', !remote);
      if (remote) {
        const terms = $(termsId); const privacy = $(privacyId);
        if (terms) { terms.href = platformAuth.termsUrl; terms.textContent = 'Termos de Uso'; }
        if (privacy) { privacy.href = platformAuth.privacyUrl; privacy.textContent = 'Política de Privacidade'; }
        status(`#${prefix === 'register' ? 'regTermsVersion' : 'loginTermsVersion'}`, `Versão ${platformAuth.termsVersion}`);
        status(`#${prefix === 'register' ? 'regPrivacyVersion' : 'loginPrivacyVersion'}`, `Versão ${platformAuth.privacyVersion}`);
      }
    }
    const regSubmit = $('#registerSubmit'); const loginSubmit = $('#loginSubmit');
    if (regSubmit) { regSubmit.disabled = platformAuth.mode === 'misconfigured'; regSubmit.textContent = remote ? 'SOLICITAR CADASTRO REMOTO' : 'CADASTRAR E ENTRAR NO QG'; }
    if (loginSubmit) { loginSubmit.disabled = platformAuth.mode === 'misconfigured'; loginSubmit.textContent = remote ? 'ENTRAR COM E-MAIL E SENHA' : 'ENTRAR NO QG'; }
    for (const id of ['#registerGoogle', '#loginGoogle']) {
      const button = $(id);
      if (!button) continue;
      button.disabled = !remote;
      button.textContent = remote ? 'CONTINUAR COM GOOGLE' : 'GOOGLE — CONFIGURAÇÃO PENDENTE';
      button.title = remote ? 'Inicia Google OIDC no serviço configurado.' : 'O Google OIDC só é ativado com URL, versões e links legais publicados no build.';
    }
    for (const id of ['#loginResendVerification', '#loginRecoverPassword']) {
      const button = $(id);
      if (button) button.disabled = !remote;
    }
    return localOnly || remote;
  }

  function renderRemoteAuthSession() {
    const box = $('#platformAuthSession');
    box?.classList.toggle('hidden', !remoteAuthUser);
    if (remoteAuthUser) status('#platformAuthSessionText', `Sessão de identidade ativa: ${remoteAuthUser.name || 'jogador'} (${remoteAuthUser.email}). Perfil de jogo ainda não vinculado.`);
  }

  async function refreshRemoteAuthSession() {
    if (platformAuth.mode !== 'remote') return;
    try {
      const result = await platformAuthRequest(fetchFn, platformAuth, '/v1/session');
      remoteAuthUser = result.data?.user || null;
    } catch (error) {
      if (error?.status !== 401) status('#loginAuthMode', platformAuthErrorText(error));
      remoteAuthUser = null;
    }
    renderRemoteAuthSession();
    if (root.dataset.step === 'freeze') renderFreeze();
  }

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
  $('#registerExistingLogin')?.addEventListener('click', () => { localLoginRequested = true; show('login'); });
  $('#registerExistingDelete')?.addEventListener('click', () => armOrDelete($('#registerExistingDelete'), '#registerStatus'));
  $('#loginExistingDelete')?.addEventListener('click', () => armOrDelete($('#loginExistingDelete'), '#loginStatus'));


  // Bandeira da guilda (cânone Lucas, 2026-12-26): escolha uma única
  // vez na criação; painel de quem tem guilda só exibe o brasão, sem
  // grade de Estandartes e sem descrição textual da bandeira.
  let guildBannerGridBuilt = false;
  const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const memberHtml = (m, suffix = '') => m
    ? `<span class="qg-guild-member"><img class="qg-guild-member-avatar" src="${escHtml(guildMemberAvatar(m))}" alt="Avatar de ${escHtml(m.name)}" loading="lazy" onerror="this.src='${GUILD_MEMBER_AVATAR}'" /><span>${escHtml(m.name)}${suffix}</span></span>`
    : '';
  function guildCreateReady() {
    return !account?.guild && String($('#guildName')?.value || '').trim().length >= 3
      && GUILD_BANNER_IDS.includes(account?.guildBannerDraft) && Boolean($('#guildImmutableConfirm')?.checked);
  }
  function renderGuildBanner() {
    const hero = $('#guildBannerHero');
    const chosen = guildBannerById(serverGuild?.banner || account?.guildBanner || account?.guildBannerDraft);
    if (hero) {
      hero.innerHTML = `<img class="qg-guild-banner" src="${guildBannerImage(chosen)}" alt="Estandarte de guerra da Guilda" loading="eager" fetchpriority="high" decoding="async" />`;
    }
    const grid = $('#guildBannerGrid');
    if (grid && !account?.guild) {
      if (!guildBannerGridBuilt && doc.createElement) {
        guildBannerGridBuilt = true;
        grid.textContent = '';
        for (const banner of GUILD_BANNERS) {
          const btn = doc.createElement('button');
          btn.type = 'button'; btn.className = 'qg-guild-banner-option';
          btn.dataset.bannerId = banner.id;
          btn.setAttribute?.('aria-label', `Bandeira ${banner.name}`);
          btn.innerHTML = `<img src="${guildBannerImage(banner)}" alt="" loading="lazy" decoding="async" />`;
          const label = doc.createElement('span'); label.textContent = banner.name;
          btn.appendChild?.(label);
          grid.appendChild?.(btn);
        }
      }
      for (const btn of root.querySelectorAll('[data-banner-id]')) {
        const active = btn.dataset.bannerId === account?.guildBannerDraft;
        btn.classList?.toggle?.('active', active);
        btn.disabled = false;
        btn.setAttribute?.('aria-pressed', active ? 'true' : 'false');
      }
    }
    const createBtn = $('#guildCreateBtn');
    if (createBtn) createBtn.disabled = !guildCreateReady();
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
    if ($('#guildCurrent')) $('#guildCurrent').textContent = account.guild ? `Guilda atual: ${account.guild}${account.guildProfile ? ` · perfil ${account.guildProfile}` : ''} · Posição na Guilda: ${serverGuild ? `${guildRoleLabel(account)} (servidor)` : 'aguardando confirmação do servidor'}` : 'Sem guilda.';
    const guildCmds = guildCommandsVisible(account);
    $('#guildCreateCard')?.classList.toggle('hidden', !guildCmds);
    $('#guildJoinCard')?.classList.toggle('hidden', !guildCmds);
    $('#guildLeaveBtn')?.classList.toggle('hidden', guildCmds);
    if ($('#guildTopOccupant')) {
      // Avatar do Alto Líder (cânone 698) quando o servidor confirma;
      // sem líder confirmado, o estado honesto de sync (689) — nunca
      // inventa ocupante.
      if (serverGuild?.leader) $('#guildTopOccupant').innerHTML = memberHtml(serverGuild.leader, ' — Alto Líder (servidor)');
      else $('#guildTopOccupant').textContent = guildTopOccupantText({
        account, serverSession, serverGuild, syncing: guildSyncing,
        syncComplete: guildSyncComplete, syncError: Boolean(guildSyncError),
      });
    }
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
          account = { ...account, guildSyncConfirmed: true }; saveAccount();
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
    if (state) {
      if (serverGuild) state.textContent = `Sincronizado com o servidor — ${serverGuild.memberCount} membro(s) real(is), pontuação ${serverGuild.score} Accur/XP.`;
      else if (guildSyncing) state.textContent = 'Consultando o servidor de guildas…';
      else if (guildSyncError) state.textContent = 'Não foi possível confirmar a guilda no servidor. Tente novamente.';
      else if (!serverSession?.token) state.textContent = 'Sem sessão do servidor: toque em Confirmar abaixo para sincronizar as Guildas — você já está logado. Nada é inventado aqui.';
      else if (guildSyncComplete) state.textContent = account?.guild
        ? 'A guilda local ainda não foi confirmada no servidor.'
        : 'Sincronizado com o servidor — você ainda não está em uma guilda.';
      else state.textContent = 'Sessão ativa — aguardando consulta ao servidor de guildas.';
    }
    const retry = $('#guildRetrySyncBtn');
    if (retry) {
      retry.classList.toggle('hidden', !serverSession?.token);
      retry.disabled = guildSyncing;
    }
    for (const el of root.querySelectorAll('[data-guild-role]')) {
      const occupant = serverGuild?.command?.[el.dataset.guildRole];
      el.innerHTML = occupant ? memberHtml(occupant, ` — ${occupant.xp} Accur/XP (servidor)`) : 'Vaga — aguardando nomeação';
    }
    const coord = $('#guildCoordination');
    if (coord) {
      const c = serverGuild?.coordination;
      const names = (list) => (list?.length ? list.map((m) => memberHtml(m)).join(' ') : 'vagas');
      coord.innerHTML = c ? `Espioes: ${names(c.espioes)} · Armeiros: ${names(c.armeiros)} · Especialistas: ${names(c.especialistas)} (computado por XP real)` : '10 vagas — computadas por XP real do servidor';
    }
    const membersEl = $('#guildMembers');
    if (membersEl) membersEl.innerHTML = serverGuild?.members?.length
      ? serverGuild.members.map((m) => memberHtml(m, ` (${escHtml(m.roleLabel)}, ${m.xp} XP)`)).join(' ')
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
    if (!serverSession?.token) {
      guildSyncComplete = false; guildSyncError = null;
      // Sync automático após a primeira confirmação (Lucas,
      // 2026-12-26): aparelho já confirmado sincroniza sozinho, sem
      // segundo CONFIRMAR e sem pular o freeze de login. Conta nunca
      // confirmada segue no fluxo manual — nada silencioso.
      if (account.guildSyncConfirmed && account.deviceKey) {
        try {
          const data = await guildApi(fetchFn, apiBase, null, 'POST', '/auth/device-confirm', {
            name: account.name, email: account.email, deviceKey: account.deviceKey,
          });
          serverSession = { token: data.token, userId: data.user.id, email: account.email, at: Date.now() };
          storage.setItem(SERVER_SESSION_KEY, JSON.stringify(serverSession));
        } catch { renderQg(); renderServerGuild(); return; }
      } else { renderQg(); renderServerGuild(); return; }
    }
    guildSyncing = true;
    guildSyncComplete = false;
    guildSyncError = null;
    renderQg(); renderServerGuild();
    try {
      let me = await guildApi(fetchFn, apiBase, serverSession.token, 'GET', '/guilds/me');
      guildSyncComplete = true;
      let migrationFailed = false;
      // Migração honesta da guilda local legada: servidor vazio + guilda
      // neste aparelho = fundar/entrar de verdade; conflito é nomeado.
      if (!me.guild && account.guild) {
        try {
          me = { ...me, guild: await migrateLegacyGuild(fetchFn, apiBase, serverSession.token, account) };
          guildSyncError = null;
          status('#guildStatus', `Guilda ${account.guild} sincronizada no servidor.`);
        } catch (error) {
          migrationFailed = true;
          guildSyncError = error;
          status('#guildStatus', `Sua guilda local ainda não sincronizou: ${guildErrorText(error)}`);
        }
      }
      serverGuild = me.guild;
      // Pendência antiga de troca é descartada, nunca aplicada:
      // nome e bandeira são imutáveis (cânone Lucas, 2026-12-26).
      // Migração que falhou preserva a guilda local (689).
      account = {
        ...(serverGuild ? accountFromServerGuild(account, serverGuild) : (migrationFailed ? account : accountFromServerGuild(account, null))),
        xp: me.user?.xp ?? account.xp, guildBannerPending: null,
      };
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
      guildSyncError = error;
      if (error?.status === 401) {
        serverSession = null; serverGuild = null; guildSyncComplete = false;
        storage.removeItem(SERVER_SESSION_KEY);
      } else if (!guildSyncComplete) serverGuild = null;
      status('#guildStatus', guildErrorText(error));
    } finally { guildSyncing = false; renderQg(); renderServerGuild(); }
  }
  function renderFreeze() {
    const hasSession = Boolean(account && session);
    const hasRemoteSession = Boolean(remoteAuthUser);
    const cont = $('#freezeContinue');
    if (cont) {
      cont.classList.toggle('hidden', !hasSession);
      if (hasSession) cont.textContent = `CONTINUAR COMO ${account.name.toUpperCase()}`;
    }
    $('#freezeCta')?.classList.toggle('hidden', Boolean(account || hasRemoteSession));
    const loginBtn = $('#freezeLogin');
    if (loginBtn) {
      loginBtn.classList.toggle('hidden', hasRemoteSession && !account);
      loginBtn.textContent = account ? (hasSession ? 'TROCAR DE CONTA' : 'ENTRAR COM CONTA DESTE APARELHO') : 'JÁ TENHO CONTA NESTE APARELHO';
    }
    renderRemoteAuthSession();
  }

  const saveSession = () => storage.setItem(PLATFORM_SESSION_KEY, JSON.stringify({ email: account.email, at: Date.now() }));

  // 1) Abertura da plataforma pulável (15 s, filme live action contínuo
  // Marechal/Embaixadora/King, Lucas 2026-12-29 — imagem estática com
  // frases reprovada) → congela sempre (freeze é o ritual). Movimento
  // reduzido/economia de dados mantém o pôster sem tocar o filme.
  // Trilha em inglês no filme; sem mensagem de som (Lucas, 2026-12-29).
  // Filme de mundo mora na entrada daquele mundo, não aqui.
  show('opening');
  try { globalThis.__krOpeningActive = true; } catch { /* best-effort */ }
  const openingFilm = $('#openingFilm');
  // Backdrop tela inteira sem preto (Lucas, 2026-12-29): mesmo filme
  // desfocado em cover atrás do quadro inteiro; mudo e sincronizado.
  const openingBackdrop = $('#openingFilmBackdrop');
  const syncOpeningBackdrop = (action) => {
    if (!openingBackdrop) return;
    try {
      openingBackdrop.muted = true;
      if (action === 'pause') openingBackdrop.pause();
      else if (action === 'restart') { openingBackdrop.currentTime = 0; openingBackdrop.play()?.catch?.(() => {}); }
      else if (action === 'play') openingBackdrop.play()?.catch?.(() => {});
    } catch { /* fundo é só preenchimento; filme principal segue */ }
  };
  openingFilm?.addEventListener?.('timeupdate', () => {
    if (!openingBackdrop || openingBackdrop.paused) return;
    const drift = Math.abs((Number(openingBackdrop.currentTime) || 0) - (Number(openingFilm.currentTime) || 0));
    if (drift > 0.35) { try { openingBackdrop.currentTime = openingFilm.currentTime; } catch { /* segue */ } }
  });
  const openingScreen = $('.opening-screen');
  let openingFinished = false;
  const finishOpening = () => {
    if (openingFinished) return;
    openingFinished = true;
    clearTimeoutFn(openingTimer);
    try { openingFilm?.pause(); } catch { /* já parado */ }
    syncOpeningBackdrop('pause');
    try { globalThis.__krOpeningActive = false; } catch { /* best-effort */ }
    show(nextStep(account, session));
    // Só depois de sair da abertura a música do lobby/QG pode entrar —
    // nunca junto do filme (Lucas, 2026-12-29).
    try { doc.defaultView?.dispatchEvent?.(new Event(OPENING_ENDED_EVENT)); } catch { /* main3d lê a flag */ }
  };
  // TV desligando + logo KR (Lucas, 2026-12-29 23:19): overlay criado
  // aqui (sem tocar index/CSS), fullscreen retrato/paisagem. A imagem
  // colapsa para uma linha branca e depois um ponto; o emblema oficial
  // surge do ponto e segura um instante antes do lobby/alistamento.
  // PULAR ABERTURA pula direto, sem TV nem logo. Movimento reduzido
  // (pôster estático) também vai direto, sem efeito.
  let openingTvOffStarted = false;
  const playOpeningTvOff = () => {
    if (openingFinished || openingTvOffStarted) return;
    openingTvOffStarted = true;
    clearTimeoutFn(openingTimer);
    if (!openingScreen || root.dataset.openingMotion === 'static' || !doc.createElement) {
      finishOpening();
      return;
    }
    try { openingFilm?.pause(); } catch { /* já parado */ }
    syncOpeningBackdrop('pause');
    const overlay = doc.createElement('div');
    overlay.className = 'opening-tv-off';
    overlay.setAttribute?.('aria-hidden', 'true');
    overlay.style.cssText = 'position:absolute;inset:0;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;z-index:5;pointer-events:none;';
    const line = doc.createElement('div');
    line.className = 'opening-tv-line';
    line.style.cssText = 'position:absolute;left:0;right:0;top:50%;height:100%;transform:translateY(-50%) scaleY(1);background:radial-gradient(ellipse at center,rgba(255,255,255,.95),rgba(180,220,255,.55) 55%,rgba(0,0,0,0) 78%);opacity:.9;';
    const logo = doc.createElement('img');
    logo.className = 'opening-kr-logo';
    logo.src = OPENING_LOGO_SRC;
    logo.alt = '';
    logo.style.cssText = 'position:relative;width:min(46vmin,340px);height:auto;border-radius:50%;opacity:0;transform:scale(.55);filter:drop-shadow(0 0 26px rgba(255,120,40,.55));';
    overlay.appendChild(line);
    overlay.appendChild(logo);
    openingScreen.appendChild(overlay);
    const animate = (el, frames, options) => {
      try { return el.animate?.(frames, options); } catch { return null; }
    };
    // Colapso CRT: tela -> linha horizontal -> ponto -> some.
    animate(line, [
      { transform: 'translateY(-50%) scaleY(1) scaleX(1)', opacity: 0.9 },
      { transform: 'translateY(-50%) scaleY(0.012) scaleX(1)', opacity: 1, offset: 0.45 },
      { transform: 'translateY(-50%) scaleY(0.012) scaleX(0.02)', opacity: 1, offset: 0.72 },
      { transform: 'translateY(-50%) scaleY(0.012) scaleX(0.02)', opacity: 0 },
    ], { duration: 780, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' });
    // Logo surge do ponto e segura antes da transição limpa.
    animate(logo, [
      { opacity: 0, transform: 'scale(.55)' },
      { opacity: 0, transform: 'scale(.55)', offset: 0.42 },
      { opacity: 1, transform: 'scale(1)', offset: 0.72 },
      { opacity: 1, transform: 'scale(1.04)' },
    ], { duration: OPENING_TV_OFF_MS, easing: 'ease-out', fill: 'forwards' });
    openingTimer = setTimeoutFn(finishOpening, OPENING_TV_OFF_MS);
  };
  const afterOpening = () => playOpeningTvOff();
  const skipOpening = () => finishOpening();
  openingFilm?.addEventListener?.('ended', () => {
    if (root.dataset.step === 'opening') playOpeningTvOff();
  });
  const armOpeningTimer = () => {
    clearTimeoutFn(openingTimer);
    openingTimer = setTimeoutFn(afterOpening, OPENING_MS);
  };
  // Som em inglês dentro do filme (Lucas, 2026-12-29). O runtime tenta
  // tocar com som; se o aparelho bloquear áudio automático sem toque,
  // o filme segue mudo sem nenhuma mensagem na tela — o primeiro toque
  // em qualquer ponto da abertura (menos PULAR) libera o som NO PONTO
  // atual, sem reiniciar a cena. Correção de veredito G100 (Lucas,
  // 2026-12-29 23:16): reiniciar do zero virava relay — primeira cena
  // sem som, depois a mesma cena retornava com som.
  // Correção 2026-12-30 17:23 (Lucas, G100): rodar mudo e desmutar no
  // ponto atual comia a primeira fala do Marechal; o som só surgia no
  // alerta da recompensa. Agora, bloqueado sem toque, o filme SEGURA
  // no quadro inicial e o primeiro toque toca do início, com som
  // desde a primeira fala, cena única sem relay/delay. O relógio de
  // 15 s só arma quando o filme realmente toca.
  let openingSoundBlocked = false;
  let openingClockArmed = false;
  const armOpeningClockOnce = () => {
    if (openingClockArmed) return;
    openingClockArmed = true;
    armOpeningTimer();
  };
  const playOpeningWithSound = () => {
    if (!openingFilm || typeof openingFilm.play !== 'function') {
      armOpeningClockOnce();
      return Promise.resolve(false);
    }
    openingFilm.muted = false;
    openingFilm.volume = 1;
    syncOpeningBackdrop('play');
    try {
      return Promise.resolve(openingFilm.play()).then(() => true).catch(() => false);
    } catch { return Promise.resolve(false); }
  };
  if (openingFilm) {
    if (root.dataset.openingMotion === 'static') {
      try { openingFilm.pause(); } catch { /* pôster fica */ }
      syncOpeningBackdrop('pause');
      armOpeningClockOnce();
    } else {
      playOpeningWithSound().then((played) => {
        if (root.dataset.step !== 'opening') return;
        if (played) { armOpeningClockOnce(); return; }
        // Bloqueado sem toque: segura no início, sem filme mudo
        // correndo e perdendo a primeira fala do Marechal.
        try { openingFilm.pause(); openingFilm.currentTime = 0; } catch { /* quadro inicial fica */ }
        syncOpeningBackdrop('pause');
        openingSoundBlocked = true;
      });
    }
  }
  // Girar o aparelho troca retrato/paisagem no mesmo ponto do filme,
  // sem reiniciar a cena nem perder o estado de som (Lucas, 2026-12-29).
  try {
    const orientationQuery = doc.defaultView?.matchMedia?.('(orientation: portrait)');
    const syncOpeningOrientation = () => {
      if (!openingFilm || root.dataset.step !== 'opening') return;
      const wanted = openingFilmSrcForOrientation(Boolean(orientationQuery?.matches));
      if (String(openingFilm.currentSrc || openingFilm.src || '').endsWith(wanted)) return;
      const at = Number(openingFilm.currentTime) || 0;
      const wasPlaying = !openingFilm.paused && root.dataset.openingMotion !== 'static';
      openingFilm.src = wanted;
      try { openingFilm.load?.(); } catch { /* fonte nova segue no play */ }
      const restore = () => { try { openingFilm.currentTime = at; } catch { /* segue do início */ } };
      openingFilm.addEventListener?.('loadedmetadata', restore, { once: true });
      if (openingBackdrop) {
        try {
          openingBackdrop.src = wanted;
          openingBackdrop.load?.();
          openingBackdrop.addEventListener?.('loadedmetadata', () => { try { openingBackdrop.currentTime = at; } catch { /* segue */ } }, { once: true });
        } catch { /* fundo segue na fonte anterior */ }
      }
      if (wasPlaying) { syncOpeningBackdrop('play'); try { openingFilm.play()?.catch?.(() => {}); } catch { /* pôster fica */ } }
    };
    orientationQuery?.addEventListener?.('change', syncOpeningOrientation);
    syncOpeningOrientation();
  } catch { /* <source media> + contain/backdrop seguem ocupando a tela */ }
  // Primeiro toque na abertura = som no aparelho, sem botão/mensagem
  // e SEM reiniciar a cena: desmuta no ponto atual, backdrop segue
  // sincronizado e o relógio de 15 s não rearma (abertura única
  // contínua, Lucas 2026-12-29 23:16). Toque em PULAR pula direto.
  openingScreen?.addEventListener('pointerdown', (event) => {
    if (!openingFilm || !openingSoundBlocked || root.dataset.step !== 'opening') return;
    if (event?.target?.closest?.('#openingSkip')) return;
    openingSoundBlocked = false;
    openingFilm.muted = false;
    openingFilm.volume = 1;
    syncOpeningBackdrop('play');
    try {
      Promise.resolve(openingFilm.play())
        .then(() => armOpeningClockOnce())
        .catch(() => { openingSoundBlocked = true; });
    } catch { openingSoundBlocked = true; }
  });
  $('#openingSkip').addEventListener('click', skipOpening);

  // 2) Congela neon → cadastro.
  $('#freezeCta').addEventListener('click', () => show('register'));
  $('#freezeContinue')?.addEventListener('click', () => {
    if (!$('#freezeAgeConfirmed')?.checked) { status('#freezeStatus', 'Confirme que tem 18 anos ou mais para entrar no jogo.'); return; }
    status('#freezeStatus', '');
    if (account && session) show('qg');
  });
  $('#freezeLogin').addEventListener('click', () => {
    // Escolha explícita permite recuperar uma conta local mesmo com auth remoto configurado.
    localLoginRequested = Boolean(account);
    if (account && session) { storage.removeItem(PLATFORM_SESSION_KEY); session = null; }
    show('login');
  });

  $('#platformAuthLogout')?.addEventListener('click', async () => {
    try {
      await platformAuthRequest(fetchFn, platformAuth, '/v1/logout', { method: 'POST', body: {} });
      remoteAuthUser = null;
      renderFreeze();
    } catch (error) {
      status('#platformAuthSessionText', platformAuthErrorText(error));
    }
  });

  async function startGoogleAuth(prefix) {
    const statusId = prefix === 'register' ? '#registerStatus' : '#loginStatus';
    if (platformAuth.mode !== 'remote') { status(statusId, 'Google OIDC não está configurado.'); return; }
    const ageId = prefix === 'register' ? '#regAgeConfirmed' : '#loginAgeConfirmed';
    const consentId = prefix === 'register' ? '#regConsent' : '#loginConsent';
    if (!$(ageId)?.checked) { status(statusId, 'Confirme que tem 18 anos ou mais para continuar com Google.'); return; }
    if (!$(consentId)?.checked) { status(statusId, 'Leia e aceite as versões atuais de Termos e Privacidade antes de continuar com Google.'); return; }
    try {
      const { data } = await platformAuthRequest(fetchFn, platformAuth, '/v1/oidc/google/start', {
        method: 'POST', body: { ageConfirmed: true, termsVersion: platformAuth.termsVersion, privacyVersion: platformAuth.privacyVersion },
      });
      const authUrl = new URL(data?.authorizationUrl || '');
      if (authUrl.protocol !== 'https:' || authUrl.hostname !== 'accounts.google.com') throw new Error('invalid_google_redirect');
      location.assign(authUrl.toString());
    } catch (error) { status(statusId, platformAuthErrorText(error)); }
  }

  async function sendLoginEmailAction(route, successText) {
    const email = String($('#loginEmail')?.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status('#loginStatus', 'Informe um e-mail válido primeiro.'); return; }
    try {
      await platformAuthRequest(fetchFn, platformAuth, route, { method: 'POST', body: { email } });
      status('#loginStatus', successText);
    } catch (error) { status('#loginStatus', platformAuthErrorText(error)); }
  }
  $('#registerGoogle')?.addEventListener('click', () => void startGoogleAuth('register'));
  $('#loginGoogle')?.addEventListener('click', () => void startGoogleAuth('login'));
  $('#loginResendVerification')?.addEventListener('click', () => void sendLoginEmailAction(
    '/v1/email/verification/request', 'Solicitação recebida. Se houver uma conta não verificada e o envio estiver ativo, as instruções serão enviadas ao e-mail informado.',
  ));
  $('#loginRecoverPassword')?.addEventListener('click', () => void sendLoginEmailAction(
    '/v1/password/recovery', 'Solicitação recebida. Se a conta puder ser recuperada e o envio estiver ativo, as instruções serão enviadas ao e-mail informado.',
  ));

  // 3) Cadastro local-first.
  $('#registerForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAllPasswords();
    const input = {
      name: $('#regName').value, email: $('#regEmail').value,
      password: $('#regPassword').value, consent: $('#regConsent').checked,
      ageConfirmed: $('#regAgeConfirmed')?.checked === true,
    };
    const errors = validateRegistration({ ...input, minPasswordLength: platformAuth.mode === 'remote' ? 12 : 8 });
    if (errors.length) { status('#registerStatus', errors[0]); return; }
    if (platformAuth.mode === 'misconfigured') { status('#registerStatus', `Autenticação remota bloqueada: ${platformAuth.reason} Nenhuma credencial foi enviada.`); return; }
    if (platformAuth.mode === 'remote') {
      try {
        await platformAuthRequest(fetchFn, platformAuth, '/v1/register', { method: 'POST', body: {
          name: input.name.trim(), email: input.email.trim().toLowerCase(), password: input.password,
          ageConfirmed: true, termsVersion: platformAuth.termsVersion, privacyVersion: platformAuth.privacyVersion,
        } });
        status('#registerStatus', 'Solicitação recebida. Se a conta puder ser criada, o serviço enviará instruções de verificação. Nenhum perfil local ou de Guilda foi vinculado.');
      } catch (error) { status('#registerStatus', platformAuthErrorText(error)); }
      $('#regPassword').value = '';
      return;
    }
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
  $('#registerToLogin').addEventListener('click', () => { localLoginRequested = false; show('login'); });

  // Login local (mesma conta do aparelho).
  $('#loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAllPasswords();
    const ageConfirmed = $('#loginAgeConfirmed')?.checked === true;
    const input = { email: $('#loginEmail').value, password: $('#loginPassword').value };
    const errors = validateLogin({ ...input, ageConfirmed });
    if (errors.length) { status('#loginStatus', errors[0]); return; }
    if (platformAuth.mode === 'misconfigured' && !localLoginRequested) { status('#loginStatus', `Autenticação remota bloqueada: ${platformAuth.reason} Nenhuma credencial foi enviada.`); return; }
    if (platformAuth.mode === 'remote' && !localLoginRequested) {
      try {
        const { data } = await platformAuthRequest(fetchFn, platformAuth, '/v1/login', { method: 'POST', body: input });
        remoteAuthUser = data?.user || { email: input.email.trim().toLowerCase(), name: 'Jogador' };
        $('#loginPassword').value = '';
        renderRemoteAuthSession();
        show('freeze');
      } catch (error) {
        status('#loginStatus', platformAuthErrorText(error));
        $('#loginPassword').value = '';
      }
      return;
    }
    localLoginRequested = false;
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
  $('#loginToRegister').addEventListener('click', () => { localLoginRequested = false; show('register'); });
  renderPlatformAuthConfig();
  void refreshRemoteAuthSession();

  // 4) QG em camadas + sair/apagar (LGPD local).
  $('#qgLogoutBtn').addEventListener('click', () => {
    storage.removeItem(PLATFORM_SESSION_KEY); session = null;
    storage.removeItem(SERVER_SESSION_KEY); serverSession = null; serverGuild = null;
    if (account) { account = { ...account, guildSyncConfirmed: false }; saveAccount(); }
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
      if (item?.img) {
        const img = doc.createElement('img');
        img.src = item.img; img.alt = item.name; img.loading = 'lazy'; img.className = 'qg-packback-slot-img';
        cell.appendChild?.(img);
      }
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
        if (item.img) {
          const img = doc.createElement('img');
          img.src = item.img; img.alt = ''; img.loading = 'lazy'; img.className = 'qg-packback-add-img';
          btn.appendChild?.(img);
        }
        const label = doc.createElement('span');
        label.textContent = `+ ${item.name}`;
        btn.appendChild?.(label);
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
    // Pilhagem de Batalha lê o estado gravado pela partida: pilhou,
    // aparece aqui e continua até o GAME OVER — sem reset no War'I.
    const lootSummary = lootPersistSummary(readJson(storage, LOOT_PERSIST_KEY));
    const cells = [
      ...WARI_ARSENAL.map((item) => ({ ...item, locked: false })),
      ...WARI_INNATE.map((item) => ({ ...item, pack: null, innate: true, locked: false })),
      ...WARI_LOCKED_SLOTS.map((item) => (item.id === 'pilhagem' && lootSummary
        ? {
          ...item, pack: null, locked: false, looted: true,
          img: 'assets/qg-wari/item-rifle.webp',
          desc: `Com você até o GAME OVER: ${lootSummary}.`,
          attrs: [['ORIGEM', 'Pilhagem de Batalha'], ['ESTADO', 'Com você até o GAME OVER']],
        }
        : { ...item, pack: null, icon: '🔒', locked: true })),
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
    const item = cells.find((cell) => cell.id === selectedItemId) || arsenalItem(selectedItemId);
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
          : (WARI_INNATE.some((innate) => innate.id === item.id)
            ? 'SEMPRE COM VOCÊ — TOQUE NA PACKBAG'
            : item.looted
              ? 'PILHAGEM COM VOCÊ ATÉ O GAME OVER'
              : 'SLOT AINDA VAZIO — PILHAGEM / FORJA');
      }
    }
    renderPackback();
  };
  $('#wariToPackBtn')?.addEventListener('click', () => {
    const item = arsenalItem(selectedItemId);
    if (!item?.pack) {
      status('#wariStatus', WARI_INNATE.some((innate) => innate.id === item?.id)
        ? `${item.name} já vai com você, sem espaço. Na partida, toque na figura dela na Packbag.`
        : 'Este slot do Arsenal ainda está vazio: pilhagem e Forja abastecem depois.');
      return;
    }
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
  $('#guildRetrySyncBtn')?.addEventListener('click', () => void refreshGuilds());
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
      account = { ...account, guildSyncConfirmed: true }; saveAccount();
      guildSyncComplete = false; guildSyncError = null;
      status('#guildSyncStatus', 'Confirmado. Sincronizando sua guilda…');
      renderServerGuild();
      await refreshGuilds();
      if (serverGuild) {
        status('#guildStatus', `Guilda ${serverGuild.name} sincronizada — sua posição: ${guildRoleLabel(account)}.`);
      }
    } catch (error) {
      guildSyncError = error;
      const text = error?.code === 'device_not_linked'
        ? GUILD_ERROR_TEXT.device_not_linked
        : 'Servidor de guildas indisponível agora. Sua guilda local está guardada; toque em Confirmar de novo quando o servidor responder.';
      status('#guildSyncStatus', text);
      status('#guildStatus', text);
      renderQg(); renderServerGuild();
    } finally {
      guildConfirming = false;
      if (btn) { btn.disabled = false; btn.textContent = label || 'CONFIRMAR'; }
    }
  });
  const guildAct = async (kind) => {
    if (!serverSession?.token) { status('#guildStatus', 'Toque em Confirmar no cartão de sincronização para conectar ao servidor de guildas.'); return; }
    if (serverGuild) { status('#guildStatus', `Você já está na guilda ${serverGuild.name}. Saia antes de fundar ou entrar em outra.`); return; }
    if (kind === 'found' && !guildCreateReady()) { status('#guildStatus', 'Escolha nome e bandeira e confirme: nome e bandeira são imutáveis após a fundação.'); return; }
    try {
      const out = kind === 'found'
        ? await guildApi(fetchFn, apiBase, serverSession.token, 'POST', '/guilds', { name: $('#guildName')?.value, profile: $('#guildProfile')?.value, banner: account.guildBannerDraft })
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
  $('#guildBannerGrid')?.addEventListener('click', (event) => {
    const btn = event.target?.closest?.('[data-banner-id]');
    if (!btn || btn.disabled) return;
    const banner = guildBannerById(btn.dataset.bannerId);
    const next = chooseGuildBanner(account, banner.id);
    if (next === account) { status('#guildStatus', 'Nome e bandeira da guilda são imutáveis após a fundação.'); return; }
    account = next; saveAccount(); renderQg();
    status('#guildStatus', `Bandeira ${banner.name} escolhida para a fundação — uma única vez, imutável depois.`);
  });
  $('#guildName')?.addEventListener('input', () => renderGuildBanner());
  $('#guildImmutableConfirm')?.addEventListener('change', () => renderGuildBanner());
  $('#guildContributionBtn')?.addEventListener('click', () => {
    const store = $('#guildStore');
    const open = store?.classList.toggle('hidden') === false;
    $('#guildContributionBtn')?.setAttribute?.('aria-expanded', open ? 'true' : 'false');
    if (open) store?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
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
