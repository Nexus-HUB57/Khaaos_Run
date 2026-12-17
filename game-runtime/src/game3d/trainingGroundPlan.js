// Khaaos Run — PLANO PURO do campo de treinamento do CIGKV (sem THREE).
// Módulo próprio no game-pack-02 (como officerVillagePlan): worldmarks3d
// (visual fundido, pack-02), districtsPlan/layout3d/naturePlan/detail3d
// (reserva de corredor, sem scatter dentro do campo) e colliders3d
// (colliders/floors derivados) consomem a MESMA SSOT de coordenadas —
// paridade visual↔collider por construção, sem cópia de números.
/**
 * CAMPO DE TREINAMENTO DO CIGKV — Proving Grounds (cânone RTF, frente C
 * 2026-12-17; Proving Grounds = ⅜ do perímetro, "Setor de Testes").
 * O distrito 1 era hangar + barreiras + kit scatter (tirerow/bleacher/
 * tent/flagmast): leitura de "campo aberto", sem estações. Este plano
 * povoa o canto NE do Proving Grounds (perímetro, refino de Lucas:
 * identidade também na borda — backstop a 45 m do bound 441) com um
 * campo de instrução completo e integrado ao mundo, na gramática
 * cyber-militar do cânone (concreto bruto × holo ciano sob a luz
 * dourada #556; imagens = parâmetro de qualidade, não cópia literal):
 *
 *  1. ENTRADA nomeada a oeste (arco "CAMPO DE TREINAMENTO /
 *     PROVING GROUNDS · CIGKV"), vinda do hangar/torre do distrito;
 *  2. BRIEFING/INSTRUÇÃO: deck, quadro holo ciano, bancos em fileira,
 *     cobertura leve e plataforma do instrutor;
 *  3. LINHA DE TIRO: 4 raias com alvos-prancha a 25/50/75/100 m
 *     marcados (faixas holo no solo + placas de distância), bancadas
 *     de apoio, parapeito de sacos de areia, divisórias baixas entre
 *     raias e berma de contenção (backstop) a leste;
 *  4. PERCURSO DE MOVIMENTO/OBSTÁCULOS: muros de transposição,
 *     coberturas em L (jersey + concreto), trave de equilíbrio pisável,
 *     pilhas de pneus, pórtico de rastejo e plataforma elevada com
 *     escada/rampa pisáveis (posto de tiro elevado sobre as raias);
 *  5. PERÍMETRO cercado com filete holo ciano, vãos de entrada/saída
 *     (oeste, sul e norte — nunca armadilha de rota).
 *
 * Interativo de verdade (sistemas que o jogo já suporta): colliders
 * sólidos em tudo que tem corpo (avatar/bots/balas — bala para no alvo
 * e na cobertura pelo passe de projéteis da sim), floors pisáveis
 * (deck, trave, plataforma, escada, rampa, bancos) e cobertura real
 * contra LOS. Visual: sinalização holo, faixas de distância, filetes
 * ciano. NÃO existe (mapeado p/ depois): alvo que cai/pontua, cronômetro
 * do percurso, instrutor NPC, destrutibilidade — sistema novo de sim,
 * fora do orçamento desta frente.
 *
 * Eixo alinhado aos eixos do mundo (tiro p/ leste, +x): AABBs exatos,
 * sem grade de aproximação. Coordenadas no mundo 5× (spawn (0,335),
 * bound ±441; Proving Grounds centro (212,-212) r139; ZEX-04 (160,-262),
 * ZEX-05 (262,-160), ZEX-06 (212,-96) — nenhum dentro do retângulo).
 */
export const CIGKV_TRAINING_GROUND_PLAN = Object.freeze({
  // retângulo reservado (scatter/natureza/props não nascem dentro)
  rect: Object.freeze({ minX: 252, maxX: 398, minZ: -302, maxZ: -202 }),
  center: Object.freeze({ x: 325, z: -252 }),
  entrance: Object.freeze({ x: 252, z: -252, halfSpan: 6, height: 5.2 }),
  // --- linha de tiro: 4 raias, alvos a distâncias marcadas ---
  firingLineX: 276,
  lanes: Object.freeze([
    Object.freeze({ id: 'A', z: -290, dist: 25, label: '25M' }),
    Object.freeze({ id: 'B', z: -278, dist: 50, label: '50M' }),
    Object.freeze({ id: 'C', z: -266, dist: 75, label: '75M' }),
    Object.freeze({ id: 'D', z: -254, dist: 100, label: '100M' }),
  ]),
  // 2 pranchas por raia na distância marcada (offset ±2,6 m do eixo)
  targetPlate: Object.freeze({ w: 1.25, h: 1.7, centerY: 1.45, postH: .75 }),
  // divisórias baixas entre raias (segmentos com vãos de travessia)
  laneDividers: Object.freeze([-284, -272, -260].flatMap((z) => [
    Object.freeze({ x: 306, z, w: 44, d: .8, h: .55 }),
    Object.freeze({ x: 362, z, w: 40, d: .8, h: .55 }),
  ])),
  // bermas: backstop leste + laterais norte/sul das raias
  berms: Object.freeze([
    Object.freeze({ id: 'backstop', x: 391, z: -272, w: 10, d: 56, h: 4.6 }),
    Object.freeze({ id: 'north', x: 336, z: -299.5, w: 120, d: 5, h: 2.3 }),
    Object.freeze({ id: 'south', x: 336, z: -245.5, w: 120, d: 5, h: 1.5 }),
  ]),
  // parapeito de sacos de areia na linha de tiro (vão por raia p/ bancada)
  parapet: Object.freeze([-296, -284, -272, -260, -248].map((z) =>
    Object.freeze({ x: 274.6, z, w: .9, d: 5.2, h: .95 }))),
  // --- briefing / instrução ---
  briefing: Object.freeze({
    deck: Object.freeze({ x: 263, z: -230, w: 15, d: 17, h: .35 }),
    board: Object.freeze({ x: 257.5, z: -230, w: 9, h: 3.2, centerY: 2.5 }),
    canopy: Object.freeze({ x: 263, z: -230, w: 15.5, d: 17.5, y: 4.1 }),
    instructorDeck: Object.freeze({ x: 259.5, z: -230, w: 3.4, d: 6, h: .75 }),
    benches: Object.freeze([-236.5, -233.5, -226.5, -223.5].map((z) =>
      Object.freeze({ x: 265.5, z, w: 7.5, d: .55, h: .55 }))),
  }),
  // --- percurso de movimento / obstáculos (faixa sul) ---
  course: Object.freeze({
    startX: 282, finishX: 388, z: -224,
    // muros de transposição (vault) atravessando a faixa
    vaultWalls: Object.freeze([
      Object.freeze({ x: 296, z: -230, w: .45, d: 13, h: 1.1 }),
      Object.freeze({ x: 326, z: -218, w: .45, d: 13, h: 1.1 }),
      Object.freeze({ x: 356, z: -230, w: .45, d: 13, h: 1.25 }),
    ]),
    // coberturas em L (concreto 1,6 m) + jerseys amber
    coverWalls: Object.freeze([
      Object.freeze({ x: 306, z: -214, w: 7, d: .45, h: 1.6 }),
      Object.freeze({ x: 309.3, z: -217.3, w: .45, d: 7, h: 1.6 }),
      Object.freeze({ x: 336, z: -234, w: 7, d: .45, h: 1.6 }),
      Object.freeze({ x: 332.7, z: -230.7, w: .45, d: 7, h: 1.6 }),
      Object.freeze({ x: 366, z: -214, w: 7, d: .45, h: 1.6 }),
      Object.freeze({ x: 369.3, z: -217.3, w: .45, d: 7, h: 1.6 }),
    ]),
    jerseys: Object.freeze([
      Object.freeze({ x: 288, z: -216, rot: 0 }),
      Object.freeze({ x: 316, z: -232, rot: Math.PI / 2 }),
      Object.freeze({ x: 344, z: -214, rot: 0 }),
      Object.freeze({ x: 376, z: -232, rot: Math.PI / 2 }),
      Object.freeze({ x: 384, z: -216, rot: 0 }),
    ]),
    // trave de equilíbrio pisável
    beam: Object.freeze({ x: 308, z: -224, w: 14, d: .38, topY: .62 }),
    // pórtico de rastejo (barra baixa; passa agachado/deitado)
    crawl: Object.freeze({ x: 338, z: -224, w: 9, d: 4.6, barY: .78 }),
    // pilhas de pneus (cobertura baixa)
    tireStacks: Object.freeze([
      Object.freeze({ x: 300, z: -238.5, n: 3 }),
      Object.freeze({ x: 320, z: -209.5, n: 2 }),
      Object.freeze({ x: 350, z: -238.5, n: 3 }),
      Object.freeze({ x: 380, z: -209.5, n: 2 }),
    ]),
    // plataforma elevada (posto de tiro) com escada oeste e rampa leste
    platform: Object.freeze({
      x: 368, z: -230, w: 11, d: 9, deckY: 2.6,
      stairX: 359.5, rampX: 377.5, steps: 7,
    }),
  }),
  // caixas de munição / apoio (linha de tiro + briefing + percurso)
  crates: Object.freeze([
    [272.8, -292.5], [272.8, -280.5], [272.8, -268.5], [272.8, -256.5],
    [258.5, -240.5], [258.5, -219.5], [284, -209.5], [390, -238.5],
  ].map(([x, z]) => Object.freeze({ x, z, s: 1.15 }))),
  // cerca perimetral: segmentos com vãos (oeste=entrada, sul, norte)
  fence: Object.freeze([
    // oeste (x=252): vão da entrada z -258..-246
    Object.freeze({ x: 252, z: -280, w: .18, d: 44, h: 1.9 }),
    Object.freeze({ x: 252, z: -224, w: .18, d: 44, h: 1.9 }),
    // leste (x=398, atrás do backstop)
    Object.freeze({ x: 398, z: -252, w: .18, d: 100, h: 1.9 }),
    // norte (z=-302): vão em x 326..338
    Object.freeze({ x: 289, z: -302, w: 74, d: .18, h: 1.9 }),
    Object.freeze({ x: 368, z: -302, w: 60, d: .18, h: 1.9 }),
    // sul (z=-202): vão em x 326..338
    Object.freeze({ x: 289, z: -202, w: 74, d: .18, h: 1.9 }),
    Object.freeze({ x: 368, z: -202, w: 60, d: .18, h: 1.9 }),
  ]),
  signs: Object.freeze([
    Object.freeze({ id: 'gate', title: 'CAMPO DE TREINAMENTO', sub: 'PROVING GROUNDS · CIGKV', x: 252, z: -252, y: 4.3, w: 13, h: 1.9, yaw: -Math.PI / 2 }),
    Object.freeze({ id: 'range', title: 'LINHA DE TIRO', sub: '25M · 50M · 75M · 100M', x: 270, z: -272, y: 3.4, w: 8.5, h: 1.35, yaw: -Math.PI / 2 }),
    Object.freeze({ id: 'briefing', title: 'BRIEFING', sub: 'INSTRUÇÃO ZHEERS', x: 257.5, z: -230, y: 2.5, w: 9, h: 3.2, yaw: Math.PI / 2 }),
    Object.freeze({ id: 'course', title: 'PERCURSO DE MOVIMENTO', sub: 'OBSTÁCULOS · COBERTURA', x: 282, z: -224, y: 3.2, w: 9.5, h: 1.4, yaw: -Math.PI / 2 }),
    Object.freeze({ id: 'start', title: 'INÍCIO', x: 282, z: -224, y: 1.15, w: 3.4, h: .8, yaw: -Math.PI / 2 }),
    Object.freeze({ id: 'finish', title: 'FIM', x: 388, z: -224, y: 1.15, w: 3.4, h: .8, yaw: Math.PI / 2 }),
  ]),
});

/** Ponto dentro do retângulo reservado do campo (+ margem)? */
export function inTrainingGround(x, z, margin = 0) {
  const r = CIGKV_TRAINING_GROUND_PLAN.rect;
  return x > r.minX - margin && x < r.maxX + margin
    && z > r.minZ - margin && z < r.maxZ + margin;
}

/** Alvos derivados das raias: { lane, dist, x, z } (2 pranchas/raia). */
export function trainingTargets(plan = CIGKV_TRAINING_GROUND_PLAN) {
  const out = [];
  for (const lane of plan.lanes) {
    for (const off of [-2.6, 2.6]) {
      out.push({ lane: lane.id, dist: lane.dist, x: plan.firingLineX + lane.dist, z: lane.z + off });
    }
  }
  return out;
}
