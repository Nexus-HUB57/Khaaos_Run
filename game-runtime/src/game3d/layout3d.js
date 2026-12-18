// Khaaos Run — Layout procedural determinístico do mundo 3D (CIGKV // Khaoos Ville)
// Gera distritos, estruturas, colliders AABB, pontos de loot/spawn e terminais ZEX.
// Mesma seed => mesmo mundo (sim e renderizador compartilham esta função).
import { SeededRng } from '../shared/rng.js';
import { resolveScenario } from './scenarios.js';
import { linearScaleFor } from './safeZone.js'; // Fase 12 — escala do mundo
import { inTrainingGround } from './trainingGroundPlan.js'; // Frente C — campo de treinamento reservado

/**
 * ARMORY HUB + SINALIZAÇÃO NOMEADA do CIGKV (cânone RTF, frente F1
 * 2026-12-17 — gap G2 da auditoria do cânone): plano PURO (sem THREE) do
 * lugar que o cânone pede e o layout atual não tinha — plataforma circular
 * neutra com holowalls de estatísticas e loadout livre, arco de entrada
 * "KHAAOS VILLE", letreiro do Hub, placas de setor e marcos de acesso no
 * PERÍMETRO (identidade também na borda do mundo, não só no centro).
 * SEM re-layout macro ⅛/⅜/½ (decisão posterior de Lucas): o Hub
 * ressignifica a praça central/Terminal ZEX existente, sem mover setores,
 * spawns ou colliders. Consumido por worldmarks3d.js (visual fundido/
 * instanciado, família ≤4 draws) e pelo teste cigkv-armory-hub.
 * Vive em layout3d.js (game-pack-02, mesmo pack do worldmarks3d):
 * em districtsPlan.js (game-pack-01) o import fechava ciclo de packs
 * 02→01→02 e derrubava o Validate da #569 (guarda build-chunks).
 * Coordenadas no mundo 5× atual (spawn (0,335), perímetro jogável r≈441).
 */
export const CIGKV_ARMORY_HUB_PLAN = Object.freeze({
  hub: Object.freeze({
    x: 0, z: 0, platformR: 28, ringR: 26.5, elevatedRingR: 24, elevatedRingY: 9,
    panelCount: 8, panelR: 19, panelW: 6, panelH: 3.4, panelY: 2.6,
    sign: 'THE ARMORY HUB', signSub: 'PÁTIO DE ARMAMENTO · LOADOUT LIVRE',
  }),
  arch: Object.freeze({
    x: 0, z: 240, halfSpan: 9, height: 9,
    sign: 'KHAAOS VILLE', signSub: 'MILITARY TRAINING COMPLEX',
  }),
  // placas na aproximação de cada distrito (0,7× centro do distrito),
  // voltadas para o centro — o jogador lê o nome antes de entrar no setor
  sectorSigns: Object.freeze([
    Object.freeze({ x: -148, z: -148, sign: 'PÁTIO DE ARMAMENTO' }),
    Object.freeze({ x: 148, z: -148, sign: 'PROVING GROUNDS' }),
    Object.freeze({ x: -157, z: 148, sign: 'PARQUE ABANDONADO' }),
    Object.freeze({ x: 157, z: 148, sign: 'URBANO DENSO' }),
  ]),
  // acessos do perímetro: 8 marcos nomeados a r=425 (dentro do bound 441),
  // voltados para o centro — a borda do mundo também se apresenta pelo nome
  perimeterSigns: Object.freeze(Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return Object.freeze({
      x: Math.round(Math.cos(a) * 425), z: Math.round(Math.sin(a) * 425),
      sign: 'CIGKV · KHAAOS VILLE',
    });
  })),
});


// Cada estrutura: { x, z, w, d, h, rot, kind, variant }
// Collider AABB alinhado aos eixos (rotação 0°/90° apenas — garante colisão barata).
export function buildWorldLayout(seed, scenarioId = 'CIGKV') {
  const scenario = resolveScenario(scenarioId);
  const rng = new SeededRng(scenario.id === 'CIGKV' ? `${seed}:world` : `${seed}:${scenario.id}:world`);
  const structures = [];
  const colliders = [];
  const districtKinds = ['armory', 'proving', 'park', 'industrial', 'terminal'];
  // Fase 12 — distritos escalam com o mundo: centros e raios × linear
  // (CIGKV: ±95 → ±212, r 62/66 → 139/148, praça r 40 → 89). As estruturas
  // DENTRO de cada distrito mantêm offsets e tamanhos — o cluster continua
  // denso; o espaço novo fica ENTRE distritos (campo aberto, vias, ruínas).
  const S = linearScaleFor(scenario.id);
  const sc = (v) => Math.round(v * S);
  const districts = scenario.sectorNames.map((name, i) => ({
    name: name.toUpperCase(),
    cx: sc([-95, 95, -100, 100, 0][i]),
    cz: sc([-95, -95, 95, 95, 0][i]),
    kind: districtKinds[i],
    r: sc([62, 62, 66, 66, 40][i]),
  }));
  if (scenario.id === 'Barburhen') {
    // Fase 12.1 — o rótulo do distrito acompanha a GEOGRAFIA do template:
    // o distrito NE (1) recebe os extras da estação ferroviária de extração
    // (plataforma/depot ao norte) e o distrito SE (3) é o template
    // industrial (galpões, silos, containers) onde o trem desembarca.
    // Os nomes canônicos de sectorNames não mudam — só qual distrito físico
    // carrega cada nome, para HUD/loot/inventário lerem o setor certo.
    districts[1].name = 'ZONA DE EXTRAÇÃO';
    districts[3].name = 'SETOR INDUSTRIAL';
  }

  const addBox = (x, z, w, d, h, kind, variant = 0, yMin = 0, noBlock = false, forcedRot = null) => {
    const rolledRot = rng.next() < 0.5 ? 0 : Math.PI / 2; // consome sempre: placements seguintes não deslocam
    const s = { x, z, w, d, h, yMin, kind, variant, rot: forcedRot ?? rolledRot };
    structures.push(s);
    // COLISÃO (2026-12-14): o visual gira o host (rotation.y = s.rot), então
    // com rot 90° a pegada no mundo troca w↔d. O collider antigo ignorava a
    // rotação: o avatar atravessava a parte visível e batia no vazio ao lado
    // (parede 14×3, container 12×5, barreira 6×3 — "fantasma" do veredito).
    const fw = s.rot ? d : w, fd = s.rot ? w : d;
    if (!noBlock) colliders.push({ minX: x - fw / 2, maxX: x + fw / 2, minZ: z - fd / 2, maxZ: z + fd / 2, yMin, yMax: yMin + h, kind });
    return s;
  };

  // ---- PÁTIO DE ARMAMENTO: quartel com muros, plataforma de tiro, torres ----
  {
    const { cx, cz } = districts[0];
    addBox(cx, cz, 26, 14, 7.5, 'barrack', 0);
    addBox(cx - 30, cz + 18, 10, 10, 9, 'tower', 0);
    addBox(cx + 30, cz - 16, 12, 8, 4.5, 'depot', 1);
    addBox(cx + 8, cz + 26, 8, 8, 2.2, 'crate', 0);
    addBox(cx - 14, cz - 22, 6, 6, 1.6, 'crate', 1);
    addBox(cx + 22, cz + 10, 14, 3, 3, 'wall', 0);
    addBox(cx - 4, cz - 34, 3, 16, 2.6, 'wall', 1);
  }
  // ---- PROVING GROUNDS: arena de treino, coberturas e rampas de concreto ----
  {
    const { cx, cz } = districts[1];
    addBox(cx, cz, 34, 22, 6, 'hangar', 0);
    addBox(cx - 26, cz + 20, 7, 7, 2.4, 'barrier', 0);
    addBox(cx + 18, cz + 26, 7, 7, 2.4, 'barrier', 1);
    addBox(cx + 28, cz - 8, 9, 9, 8.5, 'tower', 1);
    addBox(cx - 8, cz - 30, 10, 5, 3, 'depot', 2);
    addBox(cx + 6, cz + 12, 5, 5, 1.8, 'crate', 2);
    addBox(cx - 20, cz - 18, 5, 5, 1.8, 'crate', 0);
  }
  // ---- PARQUE ABANDONADO: ruínas, edifício torto, quiosques e muros baixos ----
  {
    const { cx, cz } = districts[2];
    addBox(cx - 20, cz - 20, 18, 16, 12, 'ruin', 0);
    addBox(cx + 24, cz + 6, 14, 12, 8, 'ruin', 1);
    addBox(cx + 2, cz + 30, 8, 8, 3.4, 'pavilion', 0);
    addBox(cx - 34, cz + 24, 6, 6, 1.8, 'crate', 1);
    addBox(cx + 14, cz - 28, 12, 3, 2.2, 'wall', 2);
    addBox(cx - 6, cz - 6, 4, 4, 2.6, 'crate', 0);
    addBox(cx + 36, cz - 20, 6, 10, 5, 'depot', 0);
  }
  // ---- SETOR INDUSTRIAL: galpões, contêineres empilhados, silos e chaminés ----
  {
    const { cx, cz } = districts[3];
    addBox(cx - 24, cz - 18, 30, 18, 9, 'warehouse', 0);
    addBox(cx + 26, cz + 14, 22, 14, 7, 'warehouse', 1);
    for (let i = 0; i < 6; i++) {
      const x = cx + rng.int(-40, 40), z = cz + rng.int(-38, 40);
      if (Math.hypot(x - cx, z - cz) < 12) continue;
      addBox(x, z, 12, 5, 5.2, 'container', rng.int(0, 3));
      if (rng.next() < 0.4) addBox(x + rng.int(-2, 2), z + rng.int(-2, 2), 12, 5, 5.2, 'container', rng.int(0, 3), 5.2); // segundo andar
    }
    addBox(cx - 40, cz + 34, 7, 7, 13, 'silo', 0);
    addBox(cx + 40, cz - 32, 7, 7, 13, 'silo', 1);
    addBox(cx + 6, cz - 34, 5, 5, 1.8, 'crate', 3);
  }
  // ---- TERMINAL ZEX: praça central com o monolito e barricadas ----
  {
    const { cx, cz } = districts[4];
    addBox(cx, cz, 10, 10, 16, 'monolith', 0); // torre ZEX — landmark central
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.4;
      addBox(cx + Math.cos(a) * 20, cz + Math.sin(a) * 20, 6, 3, 2, 'barrier', i % 2);
    }
    addBox(cx - 14, cz + 12, 5, 5, 1.6, 'crate', 1);
    addBox(cx + 15, cz - 12, 5, 5, 1.6, 'crate', 0);
  }
  if (scenario.id === 'Barburhen') {
    const urban = districts[0];
    addBox(urban.cx + 20, urban.cz + 30, 14, 12, 13, 'building', 0);
    addBox(urban.cx - 31, urban.cz + 30, 12, 11, 9, 'building', 1);
    const station = districts[1];
    addBox(station.cx - 32, station.cz + 38, 36, 3, 1.2, 'barrier', 0);
    addBox(station.cx + 32, station.cz + 38, 36, 3, 1.2, 'barrier', 1);
    addBox(station.cx, station.cz + 42, 18, 8, 3.2, 'depot', 2);
    const industrial = districts[3];
    addBox(industrial.cx - 38, industrial.cz - 34, 8, 8, 16, 'silo', 2);
    addBox(industrial.cx + 34, industrial.cz + 35, 22, 5, 2, 'barrier', 3);

    // ---- Fase 12.1 — INVENTÁRIO CANÔNICO de Barburhen embutido no layout
    // ampliado (Docs/Fase12_Escala_5x.md §6.2): 2 hospitais, 3 delegacias e
    // 10 postos de sniper como estruturas REAIS (collider + interior/loot
    // pelo pipeline existente: hospital/delegacia = 'building' habitável,
    // posto de sniper = 'tower' sólida com fachada de janelas), identificadas
    // por canonicalType/canonicalId/sector para teste e leitura no mapa.
    // Distribuição canônica: Industrial 3 snipers + 1 delegacia; Urbano
    // 4 snipers + 1 hospital + 2 delegacias; Parque 1 sniper + 1 hospital;
    // Estação (norte) 2 snipers. Posições FIXAS nos anéis externos dos
    // distritos ampliados (offsets ≥ 60 m do centro — densificam a área 5×
    // sem encostar no cluster 1× nem no corredor spawn→centro).
    const canonical = (x, z, w, d, h, kind, canonicalType, canonicalId, sector) => {
      const s = addBox(x, z, w, d, h, kind, 0, 0, false, 0); // rot forçada ANTES do collider: AABB = visual
      s.canonicalType = canonicalType;
      s.canonicalId = canonicalId;
      s.sector = sector;
      return s;
    };
    // hospitais (Urbano + Parque)
    canonical(-212, -300, 18, 13, 9, 'building', 'hospital', 'H1', 'Urbano');
    canonical(-320, 268, 18, 13, 9, 'building', 'hospital', 'H2', 'Parque');
    // delegacias (Industrial + 2 Urbano)
    canonical(322, 196, 15, 11, 7.5, 'building', 'police', 'D1', 'Industrial');
    canonical(-300, -164, 15, 11, 7.5, 'building', 'police', 'D2', 'Urbano');
    canonical(-124, -212, 15, 11, 7.5, 'building', 'police', 'D3', 'Urbano');
    // postos de sniper (3 Industrial, 4 Urbano, 1 Parque, 2 Estação)
    canonical(140, 262, 7, 7, 11, 'tower', 'sniper', 'SN1', 'Industrial');
    canonical(308, 158, 7, 7, 11, 'tower', 'sniper', 'SN2', 'Industrial');
    canonical(252, 318, 7, 7, 11, 'tower', 'sniper', 'SN3', 'Industrial');
    canonical(-296, -252, 7, 7, 11, 'tower', 'sniper', 'SN4', 'Urbano');
    canonical(-136, -276, 7, 7, 11, 'tower', 'sniper', 'SN5', 'Urbano');
    canonical(-276, -128, 7, 7, 11, 'tower', 'sniper', 'SN6', 'Urbano');
    canonical(-128, -152, 7, 7, 11, 'tower', 'sniper', 'SN7', 'Urbano');
    canonical(-128, 128, 7, 7, 11, 'tower', 'sniper', 'SN8', 'Parque');
    canonical(-72, -392, 7, 7, 11, 'tower', 'sniper', 'SN9', 'Estação');
    canonical(72, -392, 7, 7, 11, 'tower', 'sniper', 'SN10', 'Estação');
  }
  // ---- F2 cânone CIGKV (2026-12-17): 15 terminais ZEX ----
  // O RTF canônico (Docs/KhaaosRun-MundosCIGKV.rtf) trava 15 terminais ZEX
  // "espalhados pelo perímetro"; o runtime tinha 3 (centro/oeste/leste).
  // Distribuição por setor + perímetro (refino de Lucas: povoar também as
  // bordas do mundo, não só centro/distritos): Centro 1 (ao lado do
  // monolito, posição histórica), Pátio 2, Proving 3, Parque 3, Urbano 2
  // e Perímetro cardinal 4 (N/O/L/S) = 15. Doze dos quinze ficam na banda
  // do perímetro (r ≥ 282 m, dentro do anel inicial de 380 m): cada
  // quadrante ganha dois terminais de borda em r ≈ 307 m e os cardeais
  // fecham os eixos — o jogador encontra a identidade ZEX (holo ciano)
  // também na borda, e a extração vira decisão de rota pelo perímetro,
  // não só corrida ao centro. Os três interiores (centro, sul do Proving,
  // norte do Parque) mantêm extração viável quando o Ring fecha.
  // Posições fixas fora de vias (radiais/anel de detail3d: folga ≥ 17 m),
  // fora da zona de containers sorteados do Urbano e do corredor
  // spawn→centro (o terminal sul fica a 74 m do desembarque, fora do
  // primeiro quadro); o scatter abaixo desvia deles em qualquer seed.
  const cigkvTerminals = [
    { x: 18, z: 0, label: 'ZEX-01 // CENTRO', sector: 'Centro', ring: 'centro', nearMonolith: true },
    { x: -160, z: -262, label: 'ZEX-02 // PÁTIO', sector: 'Pátio de Armamento', ring: 'perimetro' },
    { x: -262, z: -160, label: 'ZEX-03 // PÁTIO', sector: 'Pátio de Armamento', ring: 'perimetro' },
    { x: 160, z: -262, label: 'ZEX-04 // PROVING', sector: 'Proving Grounds', ring: 'perimetro' },
    { x: 262, z: -160, label: 'ZEX-05 // PROVING', sector: 'Proving Grounds', ring: 'perimetro' },
    { x: 212, z: -96, label: 'ZEX-06 // PROVING', sector: 'Proving Grounds', ring: 'distrito' },
    { x: -262, z: 160, label: 'ZEX-07 // PARQUE', sector: 'Parque Abandonado', ring: 'perimetro' },
    { x: -160, z: 262, label: 'ZEX-08 // PARQUE', sector: 'Parque Abandonado', ring: 'perimetro' },
    { x: -224, z: 96, label: 'ZEX-09 // PARQUE', sector: 'Parque Abandonado', ring: 'distrito' },
    { x: 262, z: 160, label: 'ZEX-10 // URBANO', sector: 'Urbano Denso', ring: 'perimetro' },
    { x: 160, z: 262, label: 'ZEX-11 // URBANO', sector: 'Urbano Denso', ring: 'perimetro' },
    { x: 0, z: -330, label: 'ZEX-12 // PERÍMETRO NORTE', sector: 'Perímetro', ring: 'perimetro' },
    { x: -291, z: -67, label: 'ZEX-13 // PERÍMETRO OESTE', sector: 'Perímetro', ring: 'perimetro' },
    { x: 268, z: 89, label: 'ZEX-14 // PERÍMETRO LESTE', sector: 'Perímetro', ring: 'perimetro' },
    { x: 72, z: 322, label: 'ZEX-15 // PERÍMETRO SUL', sector: 'Perímetro', ring: 'perimetro' },
  ];

  // ---- espalha ruínas/props de ligação entre distritos ----
  for (let i = 0; i < 14; i++) {
    const a = rng.next() * Math.PI * 2, r = sc(30) + rng.next() * sc(130);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const kind = rng.pick(['crate', 'barrier', 'wall', 'ruin', 'pavilion']);
    const dims = { crate: [5, 5, 1.8], barrier: [7, 7, 2.4], wall: [12, 3, 2.6], ruin: [10, 8, 5], pavilion: [8, 8, 3.2] }[kind];
    if (Math.hypot(x, z) < sc(26)) continue; // não bloqueia o terminal central
    // F2 — prop de ligação nunca nasce sobre um terminal ZEX do CIGKV
    // (interação a <3,4 m; folga de 9 m cobre a maior pegada do scatter).
    if (scenario.id === 'CIGKV' && cigkvTerminals.some((t) => Math.hypot(x - t.x, z - t.z) < 9)) continue;
    // Frente C — prop de ligação nunca nasce dentro do campo de
    // treinamento do Proving Grounds (estações dirigidas, qualquer seed).
    if (scenario.id === 'CIGKV' && inTrainingGround(x, z, 6)) continue;
    addBox(x, z, dims[0], dims[1], dims[2], kind, rng.int(0, 3));
  }

  // ---- terminais ZEX ----
  // O terminal central fica AO LADO do monolito (10×10 no centro): dentro do colisor
  // o jogador seria empurrado além do alcance de interação (bug de extração).
  // Fase 12.1 — Barburhen tem os 15 terminais canônicos funcionais (§6.2:
  // Industrial ZEX 1–4, Urbano 5–8, Parque 9–12, Estação 13–15), todos
  // fora de colliders e dentro da arena ampliada. F2 (2026-12-17) — o
  // CIGKV ganha os seus 15 canônicos (lista acima); os demais mundos
  // seguem com os 3 genéricos até as suas fases de escala.
  const terminals = scenario.id === 'Barburhen' ? [
    { x: 224, z: 150, label: 'ZEX-01 // INDUSTRIAL', sector: 'Industrial' },
    { x: 300, z: 224, label: 'ZEX-02 // INDUSTRIAL', sector: 'Industrial' },
    { x: 224, z: 306, label: 'ZEX-03 // INDUSTRIAL', sector: 'Industrial' },
    { x: 148, z: 212, label: 'ZEX-04 // INDUSTRIAL', sector: 'Industrial' },
    { x: -212, z: -140, label: 'ZEX-05 // URBANO', sector: 'Urbano' },
    { x: -292, z: -212, label: 'ZEX-06 // URBANO', sector: 'Urbano' },
    { x: -212, z: -284, label: 'ZEX-07 // URBANO', sector: 'Urbano' },
    { x: -140, z: -188, label: 'ZEX-08 // URBANO', sector: 'Urbano' },
    { x: -224, z: 128, label: 'ZEX-09 // PARQUE', sector: 'Parque' },
    { x: -312, z: 212, label: 'ZEX-10 // PARQUE', sector: 'Parque' },
    { x: -224, z: 300, label: 'ZEX-11 // PARQUE', sector: 'Parque' },
    { x: -140, z: 252, label: 'ZEX-12 // PARQUE', sector: 'Parque' },
    { x: -36, z: -408, label: 'ZEX-13 // ESTAÇÃO', sector: 'Estação' },
    { x: 0, z: -396, label: 'ZEX-14 // ESTAÇÃO', sector: 'Estação' },
    { x: 36, z: -408, label: 'ZEX-15 // ESTAÇÃO', sector: 'Estação' },
  ] : scenario.id === 'CIGKV' ? cigkvTerminals : [
    { x: sc(8), z: 0, label: 'ZEX // CENTRO', nearMonolith: true },
    { x: sc(-130), z: sc(-30), label: 'ZEX // OESTE' },
    { x: sc(120), z: sc(40), label: 'ZEX // LESTE' },
  ];

  // ---- Fase 12.1 — 8 spawn points canônicos de Barburhen, SÓ no Setor
  // Industrial (§6.2). S1 é o desembarque do trem (playerSpawn); os demais
  // espalham os humanos da sala online pelo distrito ampliado, fora da zona
  // de containers sorteados por seed (x 178–270, z 172–255) e de colliders.
  const spawnPoints = scenario.id === 'Barburhen' ? [
    { id: 'S1', x: scenario.playerSpawn.x, z: scenario.playerSpawn.z, sector: 'Industrial' },
    { id: 'S2', x: 150, z: 318, sector: 'Industrial' },
    { id: 'S3', x: 214, z: 322, sector: 'Industrial' },
    { id: 'S4', x: 252, z: 292, sector: 'Industrial' },
    { id: 'S5', x: 286, z: 238, sector: 'Industrial' },
    { id: 'S6', x: 292, z: 182, sector: 'Industrial' },
    { id: 'S7', x: 206, z: 158, sector: 'Industrial' },
    { id: 'S8', x: 158, z: 196, sector: 'Industrial' },
  ] : [];

  // ---- pontos de spawn de bots (anel ao redor do centro, fora da vista do jogador) ----
  const botSpawns = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2, r = sc(60) + (i % 4) * sc(28);
    botSpawns.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  // Reteste 09-12 — o anel de spawn dos bots (raio 60–144 m do centro) caía
  // EM CIMA do spawn do jogador no portal (Barburhen: bot mais próximo a
  // 28–37 m; o jogador andava para o centro e entrava no meio do enxame, com
  // nocaute em 36–43 s). Nenhum bot nasce a menos de 60 m do spawn do
  // jogador: o ponto é girado +30° ao redor do centro (mesmo raio — segue
  // dentro do anel) até a distância mínima, sem consumir rng (layout
  // determinístico por mundo, paridade sim ↔ sala).
  {
    const ps = scenario.playerSpawn;
    for (const spot of botSpawns) {
      let guard = 0;
      while (Math.hypot(spot.x - ps.x, spot.z - ps.z) < 60 && guard++ < 12) {
        const a = Math.atan2(spot.z, spot.x) + Math.PI / 6;
        const r = Math.hypot(spot.x, spot.z);
        spot.x = Math.cos(a) * r;
        spot.z = Math.sin(a) * r;
      }
    }
  }

  // ---- pontos de loot: ao lado de estruturas, livres de colisão ----
  const lootSpots = [];
  const lootZoneFor = (x, z) => {
    const closest = districts.reduce((best, district) => {
      const d = Math.hypot(x - district.cx, z - district.cz);
      return d < best.distance ? { district, distance: d } : best;
    }, { district: districts[0], distance: Infinity }).district;
    const zoneByKind = { armory: 'armory', proving: 'extraction', park: 'park', industrial: 'industrial', terminal: 'extraction' };
    return { sectorId: closest.kind, sectorName: closest.name, lootZone: zoneByKind[closest.kind] };
  };
  const free = (x, z, m = 3) => colliders.every(c => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  for (const s of structures) {
    if (s.kind === 'monolith' || s.h < 1.5) continue;
    const spots = [[s.x + s.w / 2 + 3, s.z], [s.x - s.w / 2 - 3, s.z], [s.x, s.z + s.d / 2 + 3], [s.x, s.z - s.d / 2 - 3]];
    for (const [x, z] of spots) {
      if (Math.abs(x) < sc(195) && Math.abs(z) < sc(195) && free(x, z)) lootSpots.push({ x, z, ...lootZoneFor(x, z) });
      if (lootSpots.length >= 40) break;
    }
    if (lootSpots.length >= 40) break;
  }
  // garantia: completa com pontos aleatórios livres
  let guard = 0;
  while (lootSpots.length < 30 && guard++ < 400) {
    const x = (rng.next() - 0.5) * sc(360), z = (rng.next() - 0.5) * sc(360);
    if (free(x, z, 2)) lootSpots.push({ x, z, ...lootZoneFor(x, z) });
  }

  return {
    seed, scenarioId: scenario.id, size: sc(400), structures, colliders, districts, sectors: districts,
    terminals, botSpawns, lootSpots, spawnPoints, playerSpawn: { ...scenario.playerSpawn },
    quantumAnchors: (scenario.survival?.anchors ?? []).map((anchor) => ({ ...anchor, radius: scenario.survival.anchorRadius })),
  };
}
