// Khaaos Run — Fase 16 (P1) — MARCOS DE MUNDO (world marks) por cenário.
//
// Até a Fase 15 trocar de mundo só mudava céu/névoa/luz/tinta do chão: os
// cenários ficavam "fora dos padrões e sem as características descritas em
// cada um dos mundos". Esta camada materializa a IDENTIDADE de cada mundo
// descrita em scenarios.js, com marcos assinatura no horizonte (anel 205–340 m,
// FORA da área jogável — zero impacto em colliders/sim):
//
//   CIGKV      — Campo de Instrução: torres de vigia, alvos de tiro, mastros;
//   Barburhen  — Setor Industrial frio: torres de resfriamento, chaminés com
//                fumaça à deriva, ponte de dutos;
//   Priadus    — Floresta da Escuridão (Fase 4a): lago herói com pontes e
//                ilhotas, templo Angkor, matadouro, flora carnívora — tudo
//                DENTRO da arena ('priadus-heroes'); o anel 205–340 m segue
//                com a lâmina d'água, o zigurate antigo, domos e mangues;
//   CKESALTH   — Deserto das Almas Esquecidas: refinaria com pumpjack,
//                resort em ruína no deserto plano, vilarejo beduíno, lagoa
//                de óleo em chamas e areia movediça — heróis DENTRO da arena
//                (grupo 'ckesalth-heroes', Fase 4b) + mesas/colunas/tocha/
//                dunas no anel 205–340 m (gramática original da Fase 16).
//                SEM montanhas e SEM mar (buildMountains retorna p/ Ckesalth;
//                nenhum anel de mar em marksCkesalth).
//   Arukheea   — Ilha dos Gritos Calados: mar + tubarões no anel (F43) e
//                vitrine fixa da ilha pirata — Prisão do Sol da Noite
//                monumental, helicóptero de fuga, fábrica de óleo de baleia,
//                Cemitério das Baleias (Fase 5).
//
// Tudo determinístico (SeededRng por seed+cenário), instanciado onde repete,
// com ANIMATORS registrados em scene.userData.worldMarks (deriva/flicker) e
// contagens expostas p/ inspeção e2e.
//
// Fase 26 — FX DOS MARCOS × MUNDOS: os marcos REAGEM à sobrevivência do
// próprio mundo (registry.applyHazard — abastecido pelo SurvivalFX a cada
// frame com { kind, boost 0..1, surfaceY }):
//   Priadus  + spore    → os sacos de esporo VIOLETA dos heróis pulsam e a
//                         lâmina d'água do anel sobe (maré de tempestade);
//   Ckesalth + smoke   → a chama da tocha ERUPCIONA (escala/emissiva ×) e os
//                         emissores reais de fagulhas/fumaça disparam; as
//                         chamas da LAGOA de óleo fazem o mesmo (Fase 4b).
//   Arukheea + tsunami  → o MAR SOBE (maré de tempestade no anel oceânico);
//   CIGKV    + acid     → beacons dos mastros estroboscopiam (alerta);
//   Barburhen + acid     → o farol da estação estroboscopia em verde-ácido
//                         e a fumaça das chaminés engrossa (Fase 3).
import * as THREE from 'three';
import { SeededRng } from '../shared/rng.js';
import { Emitter, getSharedParticles, bindParticleTicker } from './particles3d.js';
import { frustumPrism } from './prisms3d.js';
import { propagateNoCull } from './cull3d.js'; // Fase 2.1 — marcos heróis nunca são cullados (item 3)
import { linearScaleFor } from './safeZone.js'; // Fase 12 — escala do mundo

const RING_MIN = 205, RING_MAX = 340;

// ---------- Contrato de legibilidade dos marcos heróis (Fase 2.2, regra 3) ----------
// "Três marcos nomeáveis visíveis a 100 m" por mundo, sem HUD. Este registro é
// a SSOT dos marcos que cumprem a regra: cada um precisa de silhueta com
// tamanho angular >= 4° a 100 m (altura ou largura, com altura mínima de 3 m
// para não contar decal plano), sobreviver à névoa do próprio mundo a 100 m
// (transmitância FogExp2 >= 0,85) e existir igual nos tiers low/high —
// marco de identidade nunca sai nem encolhe para ganhar FPS (regra dura).
export const LANDMARK_LEGIBILITY = Object.freeze({
  distM: 100, minAngularDeg: 4, minHeightM: 3, minFogTransmittance: .85, minPerWorld: 3,
});
export const HERO_LANDMARKS = Object.freeze({
  CIGKV: Object.freeze(['cigkv-vitrine-ring', 'cigkv-vitrine-holowall', 'cigkv-watchtower']),
  Barburhen: Object.freeze(['barburhen-railway-station', 'barburhen-bandstand', 'barburhen-bunker']),
  Priadus: Object.freeze(['priadus-temple-angkor', 'priadus-hero-lake', 'priadus-ziggurat']),
  Ckesalth: Object.freeze(['ckesalth-refinery', 'ckesalth-resort', 'ckesalth-oil-lagoon']),
  Arukheea: Object.freeze(['arukheea-vitrine-prison', 'arukheea-vitrine-factory', 'arukheea-vitrine-cemetery']),
});
/** Tamanho angular (graus) de uma silhueta de `sizeM` vista a `distM`. */
export function landmarkAngularDeg(sizeM, distM = LANDMARK_LEGIBILITY.distM) {
  if (!(sizeM > 0) || !(distM > 0)) return 0;
  return Math.atan(sizeM / distM) * 180 / Math.PI;
}
/** Fração do marco que atravessa a névoa FogExp2: exp(-(densidade·dist)²). */
export function fogTransmittance(density, distM = LANDMARK_LEGIBILITY.distM) {
  const x = Math.max(0, density || 0) * Math.max(0, distM || 0);
  return Math.exp(-x * x);
}

const M = (color, opts = {}) => new THREE.MeshStandardMaterial({
  color, roughness: opts.rough ?? .85, metalness: opts.metal ?? .08,
  ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 1 } : {}),
});

// posição em anel fora da área jogável, determinística
// Fase 12: o anel de marcos escala com o mundo (× linear; CIGKV 458–760 m).
function ringSpot(rng, angleJitter = 1.4, scale = 1) {
  const a = rng.next() * Math.PI * 2 + angleJitter;
  const r = (RING_MIN + rng.next() * (RING_MAX - RING_MIN)) * scale;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

const noShadow = (m) => { m.castShadow = false; m.receiveShadow = false; return m; };

// Fase 2 — variação por instância: matiz determinística por instância
// (setColorAt) para que lotes instanciados não pareçam cópias. Usa o rng da
// cena — determinístico por seed; não altera contagens nem posições.
const _varyColor = new THREE.Color();
function varyInstanceHue(inst, i, rng, baseHex, hueJitter = 0.03, lightJitter = 0.1) {
  _varyColor.set(baseHex);
  const hsl = { h: 0, s: 0, l: 0 };
  _varyColor.getHSL(hsl);
  _varyColor.setHSL(
    (((hsl.h + (rng.next() - 0.5) * hueJitter) % 1) + 1) % 1,
    hsl.s,
    Math.min(1, Math.max(0, hsl.l + (rng.next() - 0.5) * lightJitter)),
  );
  inst.setColorAt(i, _varyColor);
}

// ---------- helpers de marcos ----------
function tower(group, mat, x, z, h = 9) {
  const legs = new THREE.Group();
  legs.name = 'cigkv-watchtower'; // marco nomeável do contrato de legibilidade
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.28, h, .28), mat);
    leg.position.set(x + lx * 1.1, h / 2, z + lz * 1.1);
    leg.rotation.z = -lx * .08; leg.rotation.x = lz * .08;
    legs.add(leg);
  }
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3, 2, 3), mat);
  cabin.position.set(x, h + 1, z);
  const roof = new THREE.Mesh(frustumPrism({ wB: 3.3, wT: .4, lB: 3.3, lT: .4, h: 1.4 }), mat);
  roof.position.set(x, h + 2.7, z);
  legs.add(cabin, roof);
  group.add(legs);
  return legs;
}

// ---------- CIGKV — Campo de Instrução ----------
function marksCigkv(group, scene, scenario, rng, hazard) {
  // Fase 12: todos os marcos do anel do CIGKV escalam ×√5 com o mundo.
  const S = linearScaleFor(scenario.id);
  const concrete = M('#8d8a80', { rough: .92 });
  const wood = M('#6e5433');
  const steel = M('#4c4f55', { metal: .6, rough: .45 });
  const counts = { watchtowers: 0, targets: 0, masts: 0, armoryRing: 0, holowall: 0, officerHouses: 0, dirtRoad: 0, mudPatches: 0, puddles: 0, vitrineRing: 0, vitrineHolowall: 0, vitrineHouses: 0, vitrineRoad: 0, vitrineMudPatches: 0, vitrinePuddles: 0, vitrineRingCross: 0, vitrineHolowallCross: 0 };
  // Fase 2 (P1) — PÁTIO DE ARMAMENTO: anel de energia CIANO (#00E5FF), a
  // assinatura do CIGKV. Anel no horizonte (r ≥ 190 m, fora da área jogável),
  // visível como marco nomeável sem HUD.
  // Fase 2.1 (item 3): o anel era um toro DEITADO no chão (rotation.x = π/2,
  // y = 1.4) — visto de perfil a partir do solo, é uma linha invisível. Agora
  // fica EM PÉ, como um portal no horizonte (centro a y = 10: base no chão,
  // topo a 20 m), de frente para o centro da arena — legível a 100 m, como
  // exige a bíblia P1.
  const armorySpot = ringSpot(rng, 1.4, S);
  const armoryMat = M('#00E5FF', { emissive: '#00E5FF', ei: 1.4, rough: .3, metal: .2 });
  const armoryRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 8, 40), armoryMat);
  armoryRing.name = 'cigkv-armory-ring';
  armoryRing.position.set(armorySpot.x, 10, armorySpot.z);
  armoryRing.rotation.y = Math.atan2(-armorySpot.x, -armorySpot.z);
  group.add(armoryRing);
  counts.armoryRing++;
  // Fase 2 (P1) — HOLOWALL: parede holográfica ciano com stats, translúcida,
  // voltada para o centro da arena. Pulsa (animador abaixo).
  const holoSpot = ringSpot(rng, 1.4, S); // Fase 12 — holowall distante escala com o mundo (era ringSpot sem escala: ficava em r 229 m, dentro da área jogável)
  const holoMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF', emissive: '#00E5FF', emissiveIntensity: .8,
    transparent: true, opacity: .55, side: THREE.DoubleSide, roughness: .3, metalness: .1, // Fase 2.1 — 0.32 era tênue demais sob FogExp2 a 200–340 m
  });
  const holowall = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), holoMat);
  holowall.name = 'cigkv-holowall';
  holowall.position.set(holoSpot.x, 3.5, holoSpot.z);
  holowall.rotation.y = Math.atan2(-holoSpot.x, -holoSpot.z);
  group.add(holowall);
  counts.holowall++;
  // Fase 2 (P1) — CASAS DOS OFICIAIS em ruína: madeira velha (#6B4A2F)
  // nos telhados, telhados inclinados — a vila militar abandonada do PDF
  // de referência (Khaaos Ville).
  // Errata P1 (p. 1, foto 1) + decisão do Lucas (opção A): as casas são
  // TÉRREAS DE CORES PASTÉIS — uma construção VERMELHA — e não um bloco
  // uniforme de concreto militar. Uma cor pastel por casa, determinística
  // por índice (sem rng): areia pálida, sálvia pálida e vermelha.
  const officerPastels = ['#D9C7A8', '#C9D4C5', '#B85C4A'];
  const officerWood = M('#6B4A2F', { rough: .95 });
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng, 1.4, S); // Fase 12 — casas distantes escalam com o mundo (anel 458–760 m no CIGKV)
    const house = new THREE.Group();
    house.name = 'cigkv-officer-house';
    const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), M(officerPastels[i], { rough: .92 }));
    body.position.set(0, 1.5, 0);
    const roof = new THREE.Mesh(frustumPrism({ wB: 5.4, wT: 1, lB: 4.4, lT: 1, h: 1.6 }), officerWood);
    roof.position.set(0, 3.8, 0);
    if (i === 2) roof.rotation.z = .12; // ruína: telhado tombado
    house.add(body, roof);
    house.position.set(s.x, 0, s.z);
    house.rotation.y = rng.next() * Math.PI;
    group.add(house);
    counts.officerHouses++;
  }
  // Errata P1 (p. 1, foto 1) + decisão do Lucas (opção A): DIA CLARO COM
  // POÇAS E LAMA — rua de terra com poças espelhadas. Faixa de terra, manchas
  // de lama e poças-espelho (metalness alto, roughness baixo, cor do céu de
  // dia claro) ao longo da rua da vila, JUNTO às Casas dos Oficiais — ou seja,
  // no ANEL dos marcos (r ≥ 190 m), como todos os marcos deste arquivo: fora
  // da área jogável, zero impacto em colliders/sim. Discos planos no chão,
  // sem collider — só visual.
  const roadSpot = ringSpot(rng, 1.4, S); // Fase 12 — rua distante escala com o mundo (anel 458–760 m no CIGKV)
  const roadAngle = Math.atan2(roadSpot.z, -roadSpot.x); // eixo longo radial
  const dirX = Math.cos(roadAngle), dirZ = -Math.sin(roadAngle);
  const latX = Math.sin(roadAngle), latZ = Math.cos(roadAngle);
  const dirtRoadMat = M('#7A5C3E', { rough: 1 });
  const dirtRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 9), dirtRoadMat);
  dirtRoad.name = 'cigkv-dirt-road';
  dirtRoad.position.set(roadSpot.x, 0.06, roadSpot.z);
  dirtRoad.rotation.y = roadAngle;
  group.add(dirtRoad);
  counts.dirtRoad++;
  const mudMat = M('#6E5138', { rough: 1 });
  const puddleMat = new THREE.MeshStandardMaterial({
    color: '#A8C8E0', roughness: .05, metalness: .85,
    transparent: true, opacity: .85,
  });
  for (let i = 0; i < 4; i++) {
    const along = -20 + i * 13 + (rng.next() - .5) * 4;
    const lat = (rng.next() - .5) * 5;
    const mud = new THREE.Mesh(new THREE.CircleGeometry(3.2 + rng.next() * 1.6, 20), mudMat);
    mud.name = 'cigkv-mud-patch';
    mud.rotation.x = -Math.PI / 2;
    mud.position.set(roadSpot.x + along * dirX + lat * latX, 0.14, roadSpot.z + along * dirZ + lat * latZ);
    group.add(mud);
    counts.mudPatches++;
  }
  for (let i = 0; i < 5; i++) {
    const along = -22 + i * 11 + (rng.next() - .5) * 4;
    const lat = (rng.next() - .5) * 5;
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.4 + rng.next() * 1.1, 20), puddleMat);
    puddle.name = 'cigkv-puddle';
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(roadSpot.x + along * dirX + lat * latX, 0.16, roadSpot.z + along * dirZ + lat * latZ);
    group.add(puddle);
    counts.puddles++;
  }
  // Fase 2.3 — VITRINE DO CIGKV (auditoria Fase 2.2, gap 1; regra P1 nº 3):
  // os marcos do anel (r 205–340 m na escala 1×) EXISTEM mas são invisíveis
  // no jogo — a 290 m do spawn, em média, com 43% de névoa e 1,2° de tamanho
  // angular (casas), só ~40% deles cai no frustum do olhar inicial. A vitrine
  // é a SEGUNDA INSTÂNCIA dos mesmos marcos, FIXA e DENTRO da área jogável,
  // no corredor livre entre a estação e o centro (spawn (0,335) → centro,
  // Fase 12): anel-portal a 76 m, holowall a ~68 m, 3 casas pastéis a ~58 m,
  // rua de terra com poças a ~59 m — todos ≤100 m do spawn, de frente para
  // ele, com névoa <4% e tamanho angular 5–15°. Os marcos do anel NÃO saem
  // (regra dura: marco nunca sai do cenário para ganhar FPS) — a vitrine
  // SOMA, não substitui. Posições RELATIVAS AO SPAWN (offsets da Fase 2.3
  // inalterados — a vitrine inteira desliza com o spawn na nova escala);
  // sem colliders, como todo marco deste arquivo; materiais reutilizados
  // (anel/holowall/pastéis/madeira/lama/poça — nenhuma textura nova, +15 meshes).
  // Folga verificada em 200 seeds: nenhuma estrutura alta (h > 6 m) invade
  // a vitrine; o corredor estação→centro é livre de estruturas.
  const VITRINE_SPAWN = { ...scenario.playerSpawn }; // SCENARIOS.CIGKV.playerSpawn — Fase 12: (0, 335)
  const faceSpawn = (x, z) => Math.atan2(VITRINE_SPAWN.x - x, VITRINE_SPAWN.z - z);
  const vitrineRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 8, 40), armoryMat);
  vitrineRing.name = 'cigkv-vitrine-ring';
  vitrineRing.position.set(-25, 10, VITRINE_SPAWN.z - 74);
  vitrineRing.rotation.y = faceSpawn(-25, VITRINE_SPAWN.z - 74);
  group.add(vitrineRing);
  counts.vitrineRing++;
  // BUG 2 — anel CRUZADO (segundo toro, 90°): o anel é planar e só mostra o
  // círculo de frente para o spawn — do pouso real do trem (o jogador cai em
  // qualquer direção ao redor do spawn, não EM CIMA dele) o anel era visto
  // de perfil em 13% das seeds (um fio de 1,1 m, invisível). Com o segundo
  // toro perpendicular, de QUALQUER direção horizontal um dos dois apresenta
  // ≥14 m de largura aparente (cos 45° × 20 m). Mesmo material/mesh, sem
  // collider — a vitrine SOMA, não substitui (regra dura Fase 2.3).
  const vitrineRingCross = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 8, 40), armoryMat);
  vitrineRingCross.name = 'cigkv-vitrine-ring-cross';
  vitrineRingCross.position.copy(vitrineRing.position);
  vitrineRingCross.rotation.y = vitrineRing.rotation.y + Math.PI / 2;
  group.add(vitrineRingCross);
  counts.vitrineRingCross++;
  const vitrineHolo = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), holoMat);
  vitrineHolo.name = 'cigkv-vitrine-holowall';
  // Hotfix spawn/altímetro — fora do corredor spawn→centro (era (-2, 86),
  // no centro exato do caminho; atravessar o plano cegava a tela).
  vitrineHolo.position.set(-16, 3.5, VITRINE_SPAWN.z - 66);
  vitrineHolo.rotation.y = faceSpawn(-16, VITRINE_SPAWN.z - 66);
  group.add(vitrineHolo);
  counts.vitrineHolowall++;
  // BUG 2 — holowall CRUZADA (segundo plano, 90°): o plano único some de
  // perfil para quem pousa a leste/oeste da vitrine; o par cruzado garante
  // uma face ciano legível de qualquer direção. Mesmo material (pulsa junto
  // com a original). Fora do corredor central (x=-16, como a original — o
  // hotfix do spawn tirou o plano do centro do caminho para não cegar a
  // tela ao atravessar).
  const vitrineHoloCross = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), holoMat);
  vitrineHoloCross.name = 'cigkv-vitrine-holowall-cross';
  vitrineHoloCross.position.copy(vitrineHolo.position);
  vitrineHoloCross.rotation.y = vitrineHolo.rotation.y + Math.PI / 2;
  group.add(vitrineHoloCross);
  counts.vitrineHolowallCross++;
  for (let i = 0; i < 3; i++) {
    const house = new THREE.Group();
    house.name = 'cigkv-vitrine-officer-house';
    const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), M(officerPastels[i], { rough: .92 }));
    body.position.set(0, 1.5, 0);
    const roof = new THREE.Mesh(frustumPrism({ wB: 5.4, wT: 1, lB: 4.4, lT: 1, h: 1.6 }), officerWood);
    roof.position.set(0, 3.8, 0);
    if (i === 2) roof.rotation.z = .12; // ruína: telhado tombado (igual ao anel)
    house.add(body, roof);
    house.position.set([-39, -25, -11][i], 0, VITRINE_SPAWN.z + [-56, -54, -56][i]);
    group.add(house);
    counts.vitrineHouses++;
  }
  const vitrineRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 9), dirtRoadMat);
  vitrineRoad.name = 'cigkv-vitrine-dirt-road';
  vitrineRoad.position.set(-25, 0.06, VITRINE_SPAWN.z - 44);
  group.add(vitrineRoad);
  counts.vitrineRoad++;
  for (let i = 0; i < 4; i++) {
    const mud = new THREE.Mesh(new THREE.CircleGeometry([3.6, 4.4, 3.2, 4.0][i], 20), mudMat);
    mud.name = 'cigkv-vitrine-mud-patch';
    mud.rotation.x = -Math.PI / 2;
    mud.position.set(-25 + [-20, -7, 6, 19][i], 0.14, VITRINE_SPAWN.z - 44 + [-2, 2.5, -1.5, 1][i]);
    group.add(mud);
    counts.vitrineMudPatches++;
  }
  for (let i = 0; i < 5; i++) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry([1.8, 2.2, 1.5, 2.4, 1.7][i], 20), puddleMat);
    puddle.name = 'cigkv-vitrine-puddle';
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(-25 + [-22, -11, 0, 11, 22][i], 0.16, VITRINE_SPAWN.z - 44 + [2, -2.5, 1.5, -1, 2.5][i]);
    group.add(puddle);
    counts.vitrinePuddles++;
  }
  // torres de vigia no anel
  for (let i = 0; i < 4; i++) {
    const s = ringSpot(rng, 1.4, S);
    tower(group, concrete, s.x, s.z, 8 + rng.next() * 3);
    counts.watchtowers++;
  }
  // raia de tiro: alvos prancha com anel emissivo (face p/ a arena)
  const targetMat = M('#d8d2c4', { rough: .9 });
  const ringMat = M('#c8ff3d', { emissive: '#c8ff3d', ei: .9 });
  for (let i = 0; i < 6; i++) {
    const s = ringSpot(rng, 1.4, S);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, 2.2, 6), wood);
    post.position.set(s.x, 1.1, s.z);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, .12), targetMat);
    board.position.set(s.x, 2.6, s.z);
    board.rotation.y = Math.atan2(-s.x, -s.z);
    const ring = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .14), ringMat);
    ring.position.copy(board.position).add(new THREE.Vector3(0, 0, 0));
    ring.rotation.copy(board.rotation);
    ring.translateZ(.02);
    group.add(post, board, ring);
    counts.targets++;
  }
  // mastros de antena com beacon
  const beaconMat = M('#ff3d52', { emissive: '#ff3d52', ei: 1.2 });
  const beacons = [];
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng, 1.4, S);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.08, .16, 11, 6), steel);
    mast.position.set(s.x, 5.5, s.z);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), beaconMat.clone());
    beacon.position.set(s.x, 11.2, s.z);
    group.add(mast, beacon);
    beacons.push(beacon);
    counts.masts++;
  }
  // Fase 2.1 (item 3) — marcos de identidade NUNCA são cullados: o grupo
  // chama-se `world-marks:cigkv` (sem prefixo `shell:`) e os meshes ficam
  // abaixo de landmarkY (18 m), logo o passe de culling a 4 Hz os escondia
  // além de 110 m — da estação, os marcos (r 205–340 m na escala 1×;
  // 458–760 m no CIGKV 5×) existiam no grafo mas eram invisíveis em jogo.
  // O culling é para props anônimos, não para a identidade do mundo.
  // Posições mantidas fora da área jogável (r ≥ 190 m na escala 1×; r ≥ 441 m no CIGKV).
  propagateNoCull(group);
  return { counts, animators: [beaconPulse(beacons, hazard), holoPulse(holoMat)] };
}

// Fase 2 (P1) — holowall PULSA: brilho ciano respirando, para o marco ser
// legível à distância sem HUD.
function holoPulse(mat) {
  return (dt, t) => {
    mat.emissiveIntensity = .7 + Math.sin(t * 1.4) * .25;
  };
}

// Fase 26 — chuva ácida (CIGKV): beacons estroboscopiam enquanto o drizzle
// está ativo (boost 1) — pulso 5× mais rápido + brilho de alerta.
function beaconPulse(beacons, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'acid' ? hazard.boost : 0;
    const speed = 2.2 + boost * 11;
    for (let i = 0; i < beacons.length; i++) {
      beacons[i].material.emissiveIntensity = .8 + Math.sin(t * speed + i * 1.3) * (.5 + boost * .5);
    }
  };
}

// ---------- Barburhen — Cidade em ruínas (Fase 3, P1.2) ----------
// Anel industrial (torres, chaminés, ponte de dutos) + MARCOS HERÓIS
// DENTRO DA ARENA (coreto, lago seco, estação, tanques, bunkers): a
// auditoria F2.2 provou que os marcos do anel 205–340 m nunca foram vistos
// ao vivo — a identidade tem que estar nas linhas de visão do gameplay.
function marksBarburhen(group, scene, scenario, rng, hazard) {
  // Paleta P1.2 (nunca como hero noutro mundo): musgo vivo #3E7A34,
  // verde-ácido #B8D94A (perigo), ferrugem #8C4A26, barro rachado #6E5138,
  // cinza-verde de chuva #5C6B66.
  const concrete = M('#9aa7ae', { rough: .9 });
  const steel = M('#5d666d', { metal: .65, rough: .42 });
  const rust = M('#8c4a26', { metal: .4, rough: .7 }); // P1.2 — ferrugem (era '#7a4a2b')
  const moss = M('#3e7a34', { rough: .95 });           // P1.2 — musgo vivo
  const mud = M('#6e5138', { rough: 1 });              // P1.2 — barro rachado
  const woodDark = M('#6b4a2f', { rough: .95 });
  const counts = { coolingTowers: 0, smokestacks: 0, pipeBridges: 0, bandstand: 0, dryLake: 0, railwayStation: 0, tanks: 0, bunkers: 0 };
  // torres de resfriamento (cintura hiperbólica aproximada em 3 segmentos)
  for (let i = 0; i < 2; i++) {
    const s = ringSpot(rng);
    const segs = [
      { r0: 7.5, r1: 5.6, h: 9, y: 4.5 },
      { r0: 5.6, r1: 4.4, h: 7, y: 12.5 },
      { r0: 4.4, r1: 5.9, h: 5, y: 18.5 },
    ];
    for (const sg of segs) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(sg.r1, sg.r0, sg.h, 18, 1, true), concrete);
      seg.position.set(s.x, sg.y, s.z);
      group.add(seg);
    }
    counts.coolingTowers++;
  }
  // chaminés com colunas de fumaça REAL (partículas pooled — Fase 17):
  // emissor contínuo por chaminé, empuxo negativo (sobe) + deriva de vento
  const emitters = [];
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng);
    const h = 22 + rng.next() * 10;
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, h, 12), concrete);
    stack.position.set(s.x, h / 2, s.z);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 1.2, 12), rust);
    band.position.set(s.x, h - 2, s.z);
    group.add(stack, band);
    const emitter = new Emitter(particles(scene), {
      origin: { x: s.x, y: h + 1, z: s.z },
      rate: 5,
      params: () => ({
        dx: (rng.next() - .5) * 1.2, dz: (rng.next() - .5) * 1.2,
        vx: 1.6 + rng.next() * 1.2, vy: 2.2 + rng.next() * 1.4, vz: (rng.next() - .5) * 1.2,
        size: 2.6 + rng.next() * 1.8, growth: 1.5, life: 5 + rng.next() * 3,
        drag: .35, gravity: -0.55, alpha: .32,
        color: [.79, .82, .85], endColor: [.62, .66, .7],
      }),
    });
    emitters.push(emitter);
    counts.smokestacks++;
  }
  // ponte de dutos entre dois suportes NO MESMO SETOR angular (o vão nunca
  // cruza a arena — o ponto médio fica no anel externo)
  const s1 = ringSpot(rng);
  const a1 = Math.atan2(s1.z, s1.x), r1 = Math.hypot(s1.x, s1.z);
  const a2 = a1 + .25 + rng.next() * .2, r2 = r1 * (.92 + rng.next() * .12);
  const s2 = { x: Math.cos(a2) * r2, z: Math.sin(a2) * r2 };
  const midX = (s1.x + s2.x) / 2, midZ = (s1.z + s2.z) / 2;
  if (Math.hypot(midX, midZ) < 190) s2.x = s1.x * .8, s2.z = s1.z * .8; // fallback no anel
  const span = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 40, 10), steel);
  span.rotation.z = Math.PI / 2;
  span.rotation.y = Math.atan2(s2.x - s1.x, s2.z - s1.z);
  span.position.set((s1.x + s2.x) / 2, 10, (s1.z + s2.z) / 2);
  span.name = 'barburhen-pipe-bridge';   // isenta do bounds test (vão entre pilares)
  group.add(span);
  for (const s of [s1, s2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10, 1.2), steel);
    leg.position.set(s.x, 5, s.z);
    group.add(leg);
  }
  counts.pipeBridges++;

  // ---------- Fase 3 (P1.2 + auditoria F2.2, gap 1) — MARCOS HERÓIS
  // DENTRO DA ARENA: o anel 205–340 m deixava a identidade invisível ao
  // vivo (F2.2 §10: nenhum marco foi visto em nenhuma captura). Coreto,
  // lago seco, estação, tanques e bunkers vivem nas linhas de visão do
  // gameplay, como os pilões de Arukheea ('anchor-pylons') — grupo nomeado
  // próprio, isento do bounds test (visual puro, sem colliders). Posições
  // FIXAS e canônicas (não espalhadas por rng): o marco tem que estar no
  // mesmo lugar toda partida, para o jogador aprender o mapa. NUNCA remover
  // um marco por FPS (regra dura Fase 3): ajustar distância de desenho,
  // detalhe e textura. Ver Docs/Fase3_Barburhen.md (posições e provas).
  const heroes = new THREE.Group();
  heroes.name = 'barburhen-heroes';
  group.add(heroes);

  // CORETO CENTRAL (P1.2 — marco nº 1): base octogonal de pedra com banda
  // de musgo, 6 colunas, 1 coluna TOMBADA (deitada no chão ao lado da base
  // + toco quebrado no lugar — o coreto do dressing só a encurta/inclina)
  // e cúpula de ferrugem. Escala herói (~9 m), no centro do Parque
  // (ringFinal — Parque Abandonado).
  const bandstand = new THREE.Group();
  bandstand.name = 'barburhen-bandstand';
  bandstand.position.set(-98, 0, 97);
  const bsBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.0, 8), M('#8a8578', { rough: .95 }));
  bsBase.position.y = 0.5;
  const bsMoss = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.85, 0.5, 8), moss);
  bsMoss.position.y = 0.85;
  bsMoss.name = 'barburhen-bandstand-moss';
  bandstand.add(bsBase, bsMoss);
  const colGeo = new THREE.CylinderGeometry(0.18, 0.24, 5.2, 6);
  const fallenAngle = (2 / 6) * Math.PI * 2; // coluna i === 2 — a tombada
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 2) {
      // toco quebrado no lugar + fuste DEITADO no chão, radial para fora
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.9, 6), woodDark);
      stump.position.set(Math.cos(a) * 3.4, 1.0 + 0.45, Math.sin(a) * 3.4);
      stump.rotation.z = 0.18;
      const fallen = new THREE.Mesh(colGeo, woodDark);
      fallen.name = 'barburhen-bandstand-fallen-column';
      fallen.rotation.z = Math.PI / 2; // deitada (eixo horizontal)
      fallen.rotation.y = a * 0.5; // tombou e rolou — não perfeitamente radial
      fallen.position.set(Math.cos(a) * 7.4, 0.24, Math.sin(a) * 7.4);
      bandstand.add(stump, fallen);
      continue;
    }
    const post = new THREE.Mesh(colGeo, woodDark);
    post.position.set(Math.cos(a) * 3.4, 1.0 + 2.6, Math.sin(a) * 3.4);
    bandstand.add(post);
  }
  const bsRoof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.6, 8), rust);
  bsRoof.position.y = 1.0 + 5.2 + 1.3;
  bsRoof.name = 'barburhen-bandstand-roof';
  const bsFinial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), M('#5c6b66', { rough: .9 }));
  bsFinial.position.y = 1.0 + 5.2 + 2.6 + 0.2;
  bandstand.add(bsRoof, bsFinial);
  // entulho da coluna caída: 2 lajes tombadas ao lado do fuste
  for (const [dx, dz, ry] of [[2.2, 1.4, 0.4], [-1.6, 2.6, 1.1]]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 1.1), M('#8a8578', { rough: .95 }));
    slab.position.set(Math.cos(fallenAngle) * 7.4 + dx, 0.12, Math.sin(fallenAngle) * 7.4 + dz);
    slab.rotation.y = ry;
    bandstand.add(slab);
  }
  heroes.add(bandstand);
  counts.bandstand++;

  // LAGO SECO (P1.2 — marco nº 2): bacia de barro rachado (#6E5138) com
  // grietas, anel de musgo na borda e tufos tomando a lama. Disco plano
  // no chão, sem collider — só visual. No Parque, a leste do coreto.
  const lake = new THREE.Group();
  lake.name = 'barburhen-dry-lake';
  lake.position.set(-68, 0, 122);
  const lakeDisc = new THREE.Mesh(new THREE.CircleGeometry(11, 28), mud);
  lakeDisc.rotation.x = -Math.PI / 2;
  lakeDisc.position.y = 0.06;
  lakeDisc.receiveShadow = true;
  lakeDisc.name = 'barburhen-dry-lake-disc';
  lake.add(lakeDisc);
  const crackMat = M('#4a3524', { rough: 1 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng.next() * 0.5;
    const len = 5 + rng.next() * 4;
    const crack = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.16), crackMat);
    crack.position.set(Math.cos(a) * len * 0.32, 0.08, Math.sin(a) * len * 0.32);
    crack.rotation.y = -a;
    lake.add(crack);
  }
  const lakeMoss = new THREE.Mesh(new THREE.TorusGeometry(10.4, 0.55, 6, 28), moss);
  lakeMoss.rotation.x = -Math.PI / 2;
  lakeMoss.position.y = 0.1;
  lakeMoss.scale.z = 0.35; // achatado — anel de musgo rente ao chão
  lake.add(lakeMoss);
  for (let i = 0; i < 4; i++) {
    const a = rng.next() * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 5), moss);
    tuft.position.set(Math.cos(a) * (8 + rng.next() * 2), 0.45, Math.sin(a) * (8 + rng.next() * 2));
    lake.add(tuft);
  }
  heroes.add(lake);
  counts.dryLake++;

  // ESTAÇÃO FERROVIÁRIA (P1.2 — marco nº 3): torre de controle ao NORTE
  // (borda da arena), plataforma, 2 linhas de trilhos paralelos, caixa
  // d'água enferrujada e farol de extração ZEX. Antes só existiam 2
  // trilhos soltos no dressing + 1 depot sem nome (auditoria F2.2).
  const station = new THREE.Group();
  station.name = 'barburhen-railway-station';
  station.position.set(0, 0, -195);
  // torre de controle: fuste + cabine + telhado de ferrugem + antena
  const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(4, 12, 4), concrete);
  towerShaft.position.set(0, 6, 0);
  const towerCabin = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 5), M('#7a7568', { rough: .9 }));
  towerCabin.position.set(0, 13.5, 0);
  const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(6.1, 1.1, 5.1), new THREE.MeshStandardMaterial({ color: '#9fc4c8', roughness: .15, metalness: .6 }));
  towerGlass.position.set(0, 13.9, 0);
  const towerRoof = new THREE.Mesh(frustumPrism({ wB: 6.6, wT: 1.2, lB: 5.6, lT: 1.2, h: 1.6 }), rust);
  towerRoof.position.set(0, 15.8, 0);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 6), steel);
  antenna.position.set(2.2, 17.2, -1.5);
  // farol de sinalização verde-ácido — ESTROBOSCOPIA com a chuva ácida
  const beaconMat = new THREE.MeshStandardMaterial({ color: '#b8d94a', emissive: '#b8d94a', emissiveIntensity: 0.8, roughness: .4 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), beaconMat);
  beacon.name = 'barburhen-station-beacon';
  beacon.position.set(2.2, 19.2, -1.5);
  station.add(towerShaft, towerCabin, towerGlass, towerRoof, antenna, beacon);
  // plataforma (leste–oeste) + edifício da estação + caixa d'água
  const platform = new THREE.Mesh(new THREE.BoxGeometry(36, 1, 6), M('#8d8578', { rough: .95 }));
  platform.position.set(0, 0.5, 7);
  const depot = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 5.5), M('#7a7568', { rough: .9 }));
  depot.position.set(-13, 3, 7);
  const depotRoof = new THREE.Mesh(frustumPrism({ wB: 10.6, wT: 3, lB: 6.1, lT: 2, h: 1.4 }), rust);
  depotRoof.position.set(-13, 5.7, 7);
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 4.5, 12), rust);
  waterTank.position.set(14, 3.25, 7);
  station.add(platform, depot, depotRoof, waterTank);
  // farol de extração ZEX — mesma luz do terminal canônico (verde #39ff88;
  // os docs dizem "luz azul", o código renderiza verde — divergência
  // registrada em Docs/Fase3_Barburhen.md)
  const zexMat = new THREE.MeshStandardMaterial({ color: '#0a1a12', emissive: '#39ff88', emissiveIntensity: 1.2, roughness: .3 });
  const zexPost = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 0.5), M('#1d2024', { metal: .7, rough: .4 }));
  zexPost.position.set(8, 2.1, 7);
  const zexLight = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.08), zexMat);
  zexLight.name = 'barburhen-station-zex';
  zexLight.position.set(8, 3.55, 7);
  station.add(zexPost, zexLight);
  // 2 linhas de trilhos paralelos (leste–oeste), à frente da plataforma
  for (const rz of [11.5, 15.5]) {
    for (const off of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(40, 0.1, 0.14), steel);
      rail.position.set(0, 0.16, rz + off);
      station.add(rail);
    }
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(40, 0.12, 2.4), M('#4a4642', { rough: 1 }));
    ballast.position.set(0, 0.06, rz);
    station.add(ballast);
  }
  // dormentes — 1 lote instanciado (12 por linha)
  const tieGeo = new THREE.BoxGeometry(0.34, 0.07, 1.7);
  const ties = new THREE.InstancedMesh(tieGeo, woodDark, 24);
  ties.name = 'barburhen-station-ties';
  const tieDummy = new THREE.Object3D();
  let ti = 0;
  for (const rz of [11.5, 15.5]) {
    for (let i = 0; i < 12; i++) {
      tieDummy.position.set(-18 + i * 3.3, 0.1, rz);
      tieDummy.rotation.set(0, 0, 0);
      tieDummy.scale.set(1, 1, 1);
      tieDummy.updateMatrix();
      ties.setMatrixAt(ti++, tieDummy.matrix);
    }
  }
  ties.instanceMatrix.needsUpdate = true;
  ties.computeBoundingSphere();
  station.add(ties);
  heroes.add(station);
  counts.railwayStation++;

  // TANQUES (P1.2 — 5, como marcos): casco de ferrugem com torre e cano,
  // musgo tomando o casco. Posições por setor no runtime web (a geografia
  // do template compartilhado não transpõe o PDF/UE literalmente — ver
  // Docs/Fase3_Barburhen.md): T1/T2 Industrial, T3 Urbano, T4 Parque,
  // T5 Estação. Visual puro, sem colliders.
  const tankSpots = [
    { x: 75, z: -135 },
    { x: 115, z: -120 },
    { x: -60, z: -135 },
    { x: -135, z: 55 },
    { x: 25, z: -185 },
  ];
  const hullGeo = new THREE.BoxGeometry(5.2, 1.6, 3.0);
  const turretGeo = new THREE.CylinderGeometry(1.1, 1.3, 0.9, 8);
  const barrelGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.4, 6);
  for (const spot of tankSpots) {
    const tank = new THREE.Group();
    tank.name = 'barburhen-tank';
    tank.position.set(spot.x, 0, spot.z);
    tank.rotation.y = rng.next() * Math.PI * 2; // cada tanque aponta para um lado
    const hull = new THREE.Mesh(hullGeo, rust);
    hull.position.y = 0.8;
    const turret = new THREE.Mesh(turretGeo, steel);
    turret.position.y = 2.0;
    const barrel = new THREE.Mesh(barrelGeo, steel);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(2.4, 2.0, 0);
    const tankMoss = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.6), moss);
    tankMoss.position.set(-0.8, 1.66, 0.4);
    tank.add(hull, turret, barrel, tankMoss);
    heroes.add(tank);
    counts.tanks++;
  }

  // BUNKERS (P1.2 — 2: 1 Industrial, 1 Urbano): caixa de concreto baixa
  // com laje, entrada escura e musgo na borda do teto. Visual puro.
  // (100,-60) foi descartado: o depot extra da estação (95,-53) deixa
  // só 0,25 m de folga — com a rotação do bunker haveria intersecção.
  for (const [bx, bz] of [[55, -90], [-125, -110]]) {
    const bunker = new THREE.Group();
    bunker.name = 'barburhen-bunker';
    bunker.position.set(bx, 0, bz);
    bunker.rotation.y = rng.next() * Math.PI;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 2.6, 5.5), concrete);
    body.position.y = 1.3;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 6.0), M('#7a7568', { rough: .95 }));
    roof.position.y = 2.85;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.0, 0.3), M('#24282c', { rough: 1 }));
    door.position.set(0, 1.0, 2.8);
    const bunkerMoss = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 0.9), moss);
    bunkerMoss.position.set(0, 3.14, 2.6);
    bunker.add(body, roof, door, bunkerMoss);
    heroes.add(bunker);
    counts.bunkers++;
  }

  // Fase 3 — chuva ácida (W1 "Água da Morte"): o farol da estação
  // ESTROBOSCOPIA em verde-ácido enquanto o drizzle vive e a fumaça das
  // chaminés engrossa (mesma gramática do beaconPulse do CIGKV). Antes o
  // cenário ignorava o hazard ("reação nula") embora o sim já emitisse
  // 'acidRain' e o SurvivalFX já empurrasse kind 'acid' aos marcos.
  const acidPulse = (dt, t) => {
    const boost = hazard?.kind === 'acid' ? hazard.boost : 0;
    const speed = 2.2 + boost * 11;
    beaconMat.emissiveIntensity = 0.8 + Math.sin(t * speed) * (0.5 + boost * 0.5);
    for (const e of emitters) e.rate = 5 * (1 + boost * 1.5);
  };

  // Fase 2.1 — marcos de identidade NUNCA são cullados (o passe a 4 Hz
  // escondia os heróis além de 110 m; aqui o coreto/lago/estação vivem
  // dentro da arena e a torre fica na borda — todos têm que ficar).
  propagateNoCull(group);
  return { counts, animators: [...emitters.map((e) => (dt, t) => e.update(dt, t)), acidPulse] };
}

// ---------- Priadus — Floresta da Escuridão (Fase 4a, P1.3) ----------
// O anel 205–340 m (lâmina d'água, zigurate, domos, mangues) é a geração
// "Arquipélago Abissal" — mantido por compatibilidade, mas NÃO é a
// identidade canônica: a P1.3 + auditoria F2.2 §3 pedem lago, templo
// Angkor, matadouro e esqueletos NA ARENA, legíveis a 100 m.
function marksPriadus(group, scene, scenario, rng, hazard) {
  const counts = { waterPlane: 0, temple: 0, coralDomes: 0, mangroves: 0, angkorTemple: 0, heroLake: 0, heroIsles: 0, heroBridges: 0, matadouro: 0, heroFlora: 0, heroSkeletons: 0, heroCroc: 0, heroVulture: 0 };
  // lâmina d'água do arquipélago — ANEL no horizonte (190→360 m): a arena
  // permanece seca (gameplay intacto) e o mundo vira ilhas cercadas d'água.
  const water = new THREE.Mesh(
    new THREE.RingGeometry(190, 360, 48),
    new THREE.MeshStandardMaterial({
      color: '#1f6470', transparent: true, opacity: .8, roughness: .12, metalness: .25,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = .3;
  water.name = 'priadus-water-ring';  // anel centrado na origem — isento do bounds test
  group.add(water);
  counts.waterPlane++;
  // zigurate antigo (3 corpos + portal emissivo)
  const stone = M('#5a6b5e', { rough: .95 });
  const s0 = ringSpot(rng);
  const ziggurat = new THREE.Group();
  ziggurat.name = 'priadus-ziggurat'; // marco nomeável do contrato de legibilidade
  ziggurat.position.set(s0.x, .3, s0.z);
  let w = 16;
  for (let tier = 0; tier < 3; tier++) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3, w), stone);
    body.position.y = 1.5 + tier * 3;
    body.rotation.y = tier * .12;
    ziggurat.add(body);
    w *= .62;
  }
  const portal = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, .5), M('#9cc7b4', { emissive: '#4fd8b0', ei: .8 }));
  portal.position.set(0, 1.6, -7.2);
  ziggurat.add(portal);
  group.add(ziggurat);
  counts.temple++;
  // domos de coral (laboratório coral): cascas esféricas + tubos
  const domeMat = M('#d98a7a', { rough: .55 });
  const tubeMat = M('#8fb6a8', { rough: .5 });
  const domeGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const tubeGeo = new THREE.CylinderGeometry(.22, .3, 1, 6);
  const domes = new THREE.InstancedMesh(domeGeo, domeMat, 5);
  const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, 10);
  domes.name = 'priadus-coral-domes';
  tubes.name = 'priadus-coral-tubes';
  const coralDummy = new THREE.Object3D();
  let tubeIndex = 0;
  for (let i = 0; i < 5; i++) {
    const s = ringSpot(rng);
    const domeRadius = 3.4 + rng.next() * 1.8;
    coralDummy.position.set(s.x, .3, s.z);
    coralDummy.rotation.set(0, 0, 0);
    coralDummy.scale.setScalar(domeRadius);
    coralDummy.updateMatrix();
    domes.setMatrixAt(i, coralDummy.matrix);
    varyInstanceHue(domes, i, rng, '#d98a7a'); // Fase 2 — cada domo com matiz própria
    for (let tIdx = 0; tIdx < 2; tIdx++) {
      const tubeHeight = 2.4 + rng.next() * 2;
      coralDummy.position.set(s.x + (rng.next() - .5) * 5, 1.4, s.z + (rng.next() - .5) * 5);
      coralDummy.rotation.set(0, 0, (rng.next() - .5) * .5);
      coralDummy.scale.set(1, tubeHeight, 1);
      coralDummy.updateMatrix();
      varyInstanceHue(tubes, tubeIndex, rng, '#8fb6a8'); // Fase 2 — tubos sem cópia
      tubes.setMatrixAt(tubeIndex++, coralDummy.matrix);
    }
    counts.coralDomes++;
  }
  domes.instanceMatrix.needsUpdate = true;
  tubes.instanceMatrix.needsUpdate = true;
  if (domes.instanceColor) domes.instanceColor.needsUpdate = true;
  if (tubes.instanceColor) tubes.instanceColor.needsUpdate = true;
  domes.computeBoundingSphere();
  tubes.computeBoundingSphere();
  group.add(domes, tubes);
  // mangues: troncos inclinados + raízes + copa escura
  const trunkMat = M('#3d4636', { rough: .95 });
  const canopyMat = M('#2c4436', { rough: .95 });
  const trunkGeo = new THREE.CylinderGeometry(.16, .34, 4.4, 6);
  const canopyGeo = new THREE.SphereGeometry(1.7, 8, 6);
  const N = 26;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, N);
  trunks.name = 'priadus-mangrove-trunks';
  canopies.name = 'priadus-mangrove-canopies';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const s = ringSpot(rng, .8);
    dummy.position.set(s.x, 2.2, s.z);
    dummy.rotation.set((rng.next() - .5) * .3, rng.next() * Math.PI, (rng.next() - .5) * .3);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    varyInstanceHue(trunks, i, rng, '#3d4636'); // Fase 2 — tronco sem cópia
    dummy.position.y = 4.6;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(.8 + rng.next() * .6);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    varyInstanceHue(canopies, i, rng, '#2c4436'); // Fase 2 — copa sem cópia
    counts.mangroves++;
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);

  // ---------- Fase 4a (P1.3 + auditoria F2.2 §3) — MARCOS HERÓIS DENTRO
  // DA ARENA: o anel 205–340 m deixava a identidade invisível ao vivo
  // (templo genérico sem nada de Angkor; lago r 5,5–7,5 m por rng; esqueleto
  // na folhagem AUSENTE; matadouro AUSENTE; névoa "alucinógena" só rótulo).
  // Mesmo padrão da Fase 3 de Barburhen: grupo nomeado próprio
  // ('priadus-heroes'), isento do bounds test como os 'anchor-pylons' de
  // Arukheea, com propagateNoCull (lição da Fase 2.1). Posições FIXAS e
  // canônicas (não por rng): o marco tem que estar no mesmo lugar toda
  // partida, para o jogador aprender o mapa. Visual puro, sem colliders.
  // NUNCA remover um marco por FPS (regra dura): ajustar distância de
  // desenho, detalhe e textura. Ver Docs/Fase4a_Priadas.md (posições e AABBs).
  const heroes = new THREE.Group();
  heroes.name = 'priadus-heroes';
  group.add(heroes);
  const sporeSacMats = []; // sacos de esporo VIOLETA — pulso alucinógeno (animador abaixo)
  // P1.3 — 5 cores dominantes: verde-pântano '#1E3A24', verde-esporo
  // '#7ED957', mangue '#4A3220', cinza-névoa '#A8B8A0', violeta '#7A4A8C'.
  const swampGreen = M('#1e3a24', { rough: .95 });
  const sporeGreen = M('#7ed957', { emissive: '#7ed957', ei: .55, rough: .6 });
  const mangroveBrown = M('#4a3220', { rough: .95 });
  const mistGrey = M('#a8b8a0', { rough: .9 });
  const templeStone = M('#7d7468', { rough: .95 }); // pedra coberta de limo
  const templeMoss = M('#4a6b3f', { rough: 1 });
  const sporeViolet = (ei = .8) => {
    const m = new THREE.MeshStandardMaterial({ color: '#7a4a8c', emissive: '#7a4a8c', emissiveIntensity: ei, roughness: .5 });
    sporeSacMats.push(m);
    return m;
  };
  const darkWater = new THREE.MeshStandardMaterial({ color: '#16302b', roughness: .08, metalness: .3, transparent: true, opacity: .92 }); // água quase preta (errata p. 22)

  // TEMPLO ANGKOR (P1.3 — marco nº 1, silhueta dominante no fim do anel):
  // pirâmide de pedra estilo Angkor — foto de BAIXO do PDF p. 26. A foto de
  // CIMA é uma mansão colonial e NUNCA é o templo (errata). 3 terraços com
  // rotação própria, portão esculpido com lintel, calçada de pedra até a
  // arena, 2 estátuas guardiãs, limo tomando a pedra, sacos de esporo
  // violeta na base e um abutre pousado no terraço. Em (100, 110) — distrito
  // do Templo Antigo, ao lado do ringFinal (100, 95) — portão voltado para o
  // centro da arena. Altura ~16 m com as torres prasat.
  const temple = new THREE.Group();
  temple.name = 'priadus-temple-angkor';
  temple.position.set(100, 0, 110);
  temple.rotation.y = Math.atan2(-100, -110); // portão (+z local) para o centro
  let tw = 14;
  for (let tier = 0; tier < 3; tier++) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(tw, 3, tw), templeStone);
    body.position.y = 1.5 + tier * 3;
    body.rotation.y = tier * .06;
    temple.add(body);
    tw *= .72;
  }
  const cap = new THREE.Mesh(frustumPrism({ wB: 4.5, wT: 1.5, lB: 4.5, lT: 1.5, h: 1.6 }), templeStone);
  cap.position.y = 9.8;
  temple.add(cap);
  // TORRES PRASAT + ESCADARIA (auditoria F2.2 gap 3 — faltavam): a silhueta
  // Angkor é o conjunto de torres em forma de lótus sobre os terraços, não um
  // cap genérico. Central mais alta sobre o cap + 4 menores nos cantos do
  // terraço superior: o templo sobe de ~10,6 m para ~16 m e passa a dominar
  // a linha do horizonte a 100 m (~9° angulares) mesmo na névoa de esporos.
  // Geometria estática de baixo custo (5 frustums + 5 cones), sem animador.
  const prasat = (x, z, baseY, w, h, name) => {
    const tower = new THREE.Group();
    tower.name = name;
    const shaft = new THREE.Mesh(frustumPrism({ wB: w, wT: w * .55, lB: w, lT: w * .55, h: h * .62 }), templeStone);
    shaft.position.y = h * .31;
    const lotus = new THREE.Mesh(new THREE.ConeGeometry(w * .42, h * .38, 8), templeMoss);
    lotus.position.y = h * .62 + h * .19;
    tower.add(shaft, lotus);
    tower.position.set(x, baseY, z);
    temple.add(tower);
  };
  prasat(0, 0, 10.6, 2.6, 5.4, 'priadus-temple-prasat-central');
  for (const [px, pz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) {
    prasat(px, pz, 9, 1.7, 3.6, 'priadus-temple-prasat');
  }
  // escadaria central do portão ao terraço superior (face +z, voltada à
  // arena): 9 degraus de pedra com limo nas bordas — a linha diagonal que
  // o olho lê como "templo" mesmo quando o detalhe some na névoa.
  const stair = new THREE.Group();
  stair.name = 'priadus-temple-stair';
  for (let i = 0; i < 9; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, .5, 1.1), i % 3 === 2 ? templeMoss : templeStone);
    step.position.set(0, .25 + i * 1.0, 7.6 - i * .82);
    stair.add(step);
  }
  temple.add(stair);
  // portão esculpido: 2 jambas + lintel + vão escuro
  for (const sx of [-1.4, 1.4]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(.6, 3.4, .8), templeStone);
    jamb.position.set(sx, 1.7, 7.1);
    temple.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, .7, .9), templeMoss);
  lintel.position.set(0, 3.6, 7.1);
  const gateDark = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), M('#141210', { rough: 1 }));
  gateDark.position.set(0, 1.5, 7.15);
  gateDark.name = 'priadus-temple-gate';
  temple.add(lintel, gateDark);
  // calçada de pedra do portão em direção à arena (5 lajes)
  for (let i = 0; i < 5; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.2, .18, 1.4), mistGrey);
    slab.position.set(0, .09, 8.5 + i * 1.5);
    slab.rotation.y = (i % 2 ? -.04 : .04);
    temple.add(slab);
  }
  // 2 estátuas guardiãs (base + corpo + cabeça)
  for (const sx of [-4.5, 4.5]) {
    const statue = new THREE.Group();
    statue.name = 'priadus-temple-statue';
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(1, .8, 1), templeStone);
    sBase.position.y = .4;
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(.9, 2.2, .9), templeStone);
    sBody.position.y = 1.9;
    const sHead = new THREE.Mesh(new THREE.BoxGeometry(.55, .6, .55), templeMoss);
    sHead.position.y = 3.3;
    statue.add(sBase, sBody, sHead);
    statue.position.set(sx, 0, 8.5);
    temple.add(statue);
  }
  // limo tomando a pedra (4 placas no terraço inferior)
  for (const [mx, mz] of [[4, 5], [-4, -5], [5, -3], [-5, 4]]) {
    const moss = new THREE.Mesh(new THREE.BoxGeometry(3, .12, 1.2), templeMoss);
    moss.position.set(mx, 3.06, mz);
    moss.rotation.y = mx * .2;
    temple.add(moss);
  }
  // sacos de esporo violeta na base do templo
  for (const [sx, sz] of [[-5.5, 6.5], [5.5, 6.5]]) {
    const sac = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), sporeViolet());
    sac.position.set(sx, .55, sz);
    sac.name = 'priadus-spore-sac';
    temple.add(sac);
  }
  // abutre pousado no terraço superior (corpo + 2 asas recolhidas)
  const perched = new THREE.Group();
  perched.name = 'priadus-hero-vulture';
  const vBody = new THREE.Mesh(new THREE.ConeGeometry(.32, .9, 6), M('#2c2620', { rough: .95 }));
  vBody.rotation.x = Math.PI / 2 - .3;
  vBody.position.y = .2;
  const vWingL = new THREE.Mesh(new THREE.PlaneGeometry(.9, .35), M('#1e1a16', { rough: 1 }));
  vWingL.position.set(-.3, .15, 0);
  vWingL.rotation.set(0, .4, .5);
  const vWingR = new THREE.Mesh(new THREE.PlaneGeometry(.9, .35), M('#1e1a16', { rough: 1 }));
  vWingR.position.set(.3, .15, 0);
  vWingR.rotation.set(0, -.4, -.5);
  perched.add(vBody, vWingL, vWingR);
  perched.position.set(2.2, 9.15, 0);
  temple.add(perched);
  heroes.add(temple);
  counts.angkorTemple++;
  counts.heroVulture++;

  // LAGO HERÓI (P1.3 — marco nº 2): espelho d'água escura r 11 m com 3
  // ilhotas, 2 pontes em deterioração e 1 jacaré tomando sol na ilhota.
  // Em (-125, -125) — canto sudoeste da Área Pantanosa (distrito 0), fora
  // das AABBs fixas do layout (folga de 2 m para a caixa (-109,-117)).
  // O lago pequeno do dressing (r 5,5–7,5 m, por rng) continua existindo;
  // este é o lago legível a 100 m que a P1 exige.
  const heroLake = new THREE.Group();
  heroLake.name = 'priadus-hero-lake';
  heroLake.position.set(-125, 0, -125);
  const heroWater = new THREE.Mesh(new THREE.CircleGeometry(11, 32), darkWater);
  heroWater.rotation.x = -Math.PI / 2;
  heroWater.position.y = .08;
  heroWater.name = 'priadus-hero-lake-disc';
  const mudRim = new THREE.Mesh(new THREE.TorusGeometry(11, .7, 6, 32), mangroveBrown);
  mudRim.rotation.x = -Math.PI / 2;
  mudRim.position.y = .06;
  mudRim.scale.z = .3; // achatado — lama rente ao chão
  heroLake.add(heroWater, mudRim);
  // 3 ilhotas com muda de mangue (monte + tronco + copa)
  for (const [ix, iz] of [[4, 2], [-5, 3], [0, -5]]) {
    const isle = new THREE.Group();
    isle.name = 'priadus-hero-isle';
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), mangroveBrown);
    mound.scale.set(1, .45, 1);
    mound.position.y = .3;
    const sapTrunk = new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, 1.6, 5), mangroveBrown);
    sapTrunk.position.y = 1.2;
    sapTrunk.rotation.z = .12;
    const sapTop = new THREE.Mesh(new THREE.SphereGeometry(.8, 7, 5), swampGreen);
    sapTop.position.y = 2.2;
    isle.add(mound, sapTrunk, sapTop);
    isle.position.set(ix, 0, iz);
    heroLake.add(isle);
    counts.heroIsles++;
  }
  // 2 pontes em deterioração: pranchas com VÃO FALTANDO + postes tortos
  for (const [bx, bz, brot] of [[-10, -2, .5], [2, 10, 1.9]]) {
    const bridge = new THREE.Group();
    bridge.name = 'priadus-hero-bridge';
    bridge.position.set(bx, 0, bz);
    bridge.rotation.y = brot;
    for (let p = 0; p < 4; p++) {
      if (p === 2) continue; // prancha FALTANDO — vão cedido no meio
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.6, .08, .5), mangroveBrown);
      plank.position.set(-2.4 + p * 1.6, .45 + (p === 3 ? -.18 : 0), 0); // última prancha afundada
      plank.rotation.z = p === 3 ? -.16 : (p === 1 ? .1 : 0);
      bridge.add(plank);
    }
    for (const px of [-2.8, 2.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.1, 5), mangroveBrown);
      post.position.set(px, .5, .3);
      post.rotation.z = px < 0 ? .22 : -.18;
      bridge.add(post);
    }
    heroLake.add(bridge);
    counts.heroBridges++;
  }
  // juncos na margem (4 tufos)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + .6;
    const reed = new THREE.Mesh(new THREE.ConeGeometry(.16, 1.4, 5), swampGreen);
    reed.position.set(Math.cos(a) * 10.4, .7, Math.sin(a) * 10.4);
    reed.rotation.z = (i % 2 ? .12 : -.1);
    heroLake.add(reed);
  }
  // jacaré tomando sol na ilhota (corpo + cauda + mandíbula + olhos emissivos)
  const basking = new THREE.Group();
  basking.name = 'priadus-hero-croc';
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, .4, .7), M('#3a4a2e', { rough: .9 }));
  cBody.position.y = .75;
  const cTail = new THREE.Mesh(new THREE.ConeGeometry(.22, 1.6, 5), M('#3a4a2e', { rough: .9 }));
  cTail.rotation.z = Math.PI / 2;
  cTail.position.set(-1.8, .7, 0);
  const cJaw = new THREE.Mesh(new THREE.BoxGeometry(.9, .15, .5), M('#2e3d24', { rough: .9 }));
  cJaw.position.set(1.4, .8, 0);
  const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), M('#ff2d1a', { emissive: '#ff2d1a', ei: 1 }));
  cEyeL.position.set(1.1, 1.0, .22);
  const cEyeR = new THREE.Mesh(new THREE.SphereGeometry(.09, 6, 5), M('#ff2d1a', { emissive: '#ff2d1a', ei: 1 }));
  cEyeR.position.set(1.1, 1.0, -.22);
  basking.add(cBody, cTail, cJaw, cEyeL, cEyeR);
  basking.position.set(4, 0, 2); // sobre a ilhota (4, 2)
  basking.rotation.y = -.6;
  heroLake.add(basking);
  heroes.add(heroLake);
  counts.heroLake++;
  counts.heroCroc++;

  // MATADOURO (P1.3 — marco nº 3, zona de extração): galpão aberto com
  // ganchos, mesas de corte, mancha escura e pilha de ossos. Em (-100, 45)
  // — borda sul da Área de Caça (distrito 2), livre das AABBs fixas.
  const slaughter = new THREE.Group();
  slaughter.name = 'priadus-matadouro';
  slaughter.position.set(-100, 0, 45);
  for (const [px, pz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, 3, 6), mangroveBrown);
    post.position.set(px, 1.5, pz);
    slaughter.add(post);
  }
  const sRoof = new THREE.Mesh(new THREE.BoxGeometry(7.5, .25, 5.5), M('#5c4a33', { rough: .95 }));
  sRoof.position.y = 3.1;
  sRoof.rotation.x = .08;
  slaughter.add(sRoof);
  for (let h = 0; h < 3; h++) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .9, 5), M('#2c2c30', { metal: .7, rough: .4 }));
    chain.position.set(-2 + h * 2, 2.5, 0);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(.25, .05, 5, 8, Math.PI), M('#2c2c30', { metal: .7, rough: .4 }));
    hook.position.set(-2 + h * 2, 2.0, 0);
    hook.rotation.z = Math.PI;
    slaughter.add(chain, hook);
  }
  for (const tx of [-1.6, 1.6]) {
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, .15, 1), M('#6b5a44', { rough: .9 }));
    top.position.set(tx, 1.0, -1.2);
    const tBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, .9, .8), templeStone);
    tBase.position.set(tx, .45, -1.2);
    slaughter.add(top, tBase);
  }
  const stain = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), M('#1a1512', { rough: 1 }));
  stain.rotation.x = -Math.PI / 2;
  stain.position.y = .05;
  slaughter.add(stain);
  for (let b = 0; b < 3; b++) {
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 5), mistGrey);
    bone.rotation.set(Math.PI / 2, 0, b * 1.1);
    bone.position.set(2.4, .12 + b * .07, 1.6);
    slaughter.add(bone);
  }
  heroes.add(slaughter);
  counts.matadouro++;

  // FLORA CARNÍVORA HERÓI (escala ~2,5× o dressing): 3 plantas-bulbo com
  // dentes + 2 armadilhas de mandíbula + 2 sacos de esporo violeta, em 2
  // moitas fixas — junto ao lago (-110,-110) e junto ao templo (88,118).
  // O dressing (carnplant/snaptrap por rng) e o CARNIVORE_PLAN da
  // vegetação continuam existindo; estes são os exemplares legíveis a 100 m.
  const floraSpots = [
    { x: -110, z: -110, pitchers: 2, traps: 1, sacs: 1 },
    { x: 88, z: 118, pitchers: 1, traps: 1, sacs: 1 },
  ];
  for (const spot of floraSpots) {
    const clump = new THREE.Group();
    clump.name = 'priadus-hero-flora';
    clump.position.set(spot.x, 0, spot.z);
    for (let i = 0; i < spot.pitchers; i++) {
      const pitcher = new THREE.Group();
      pitcher.name = 'priadus-hero-pitcher';
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, 1.2, 6), mangroveBrown);
      stalk.position.y = .6;
      const pod = new THREE.Mesh(new THREE.SphereGeometry(.65, 8, 6, 0, Math.PI * 2, 0, Math.PI * .55), sporeGreen);
      pod.position.y = 1.4;
      pod.rotation.x = Math.PI;
      pod.scale.set(1, .8, 1);
      pitcher.add(stalk, pod);
      for (let tIdx = 0; tIdx < 3; tIdx++) {
        const a = (tIdx / 3) * Math.PI * 2 + i;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(.1, .4, 4), sporeGreen);
        tooth.position.set(Math.cos(a) * .55, 1.45, Math.sin(a) * .55);
        tooth.rotation.set(Math.sin(a) * .8, 0, -Math.cos(a) * .8);
        pitcher.add(tooth);
      }
      pitcher.position.set(i * 1.8 - .9, 0, (i % 2 ? .8 : -.6));
      clump.add(pitcher);
      counts.heroFlora++;
    }
    for (let i = 0; i < spot.traps; i++) {
      const trap = new THREE.Group();
      trap.name = 'priadus-hero-snaptrap';
      const tStem = new THREE.Mesh(new THREE.CylinderGeometry(.14, .22, 1.3, 6), mangroveBrown);
      tStem.position.y = .65;
      const jawTop = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6, 0, Math.PI * 2, 0, Math.PI * .5), sporeGreen);
      jawTop.scale.set(1, .55, 1);
      jawTop.position.y = 1.55;
      jawTop.rotation.x = .5;
      const jawBot = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), sporeGreen);
      jawBot.scale.set(1, .55, 1);
      jawBot.position.y = 1.45;
      jawBot.rotation.x = -.5;
      const lure = new THREE.Mesh(new THREE.SphereGeometry(.24, 8, 6), sporeViolet());
      lure.position.y = 1.5;
      const leafA = new THREE.Mesh(new THREE.CylinderGeometry(.04, .1, 1.8, 5), swampGreen);
      leafA.position.set(.7, .2, .4);
      leafA.rotation.z = 1.1;
      const leafB = new THREE.Mesh(new THREE.CylinderGeometry(.04, .1, 1.8, 5), swampGreen);
      leafB.position.set(-.7, .2, -.4);
      leafB.rotation.z = -1.1;
      trap.add(tStem, jawTop, jawBot, lure, leafA, leafB);
      trap.position.set(1.6 - i * 1.2, 0, 1.4);
      clump.add(trap);
      counts.heroFlora++;
    }
    for (let i = 0; i < spot.sacs; i++) {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(.6, 8, 6), sporeViolet());
      sac.position.set(-1.6, .6, 1.2 + i * .4);
      sac.name = 'priadus-spore-sac';
      clump.add(sac);
      counts.heroFlora++;
    }
    heroes.add(clump);
  }

  // ESQUELETOS NA FOLHAGEM (auditoria F2.2: AUSENTE — o `skeleton: 1` do kit
  // é esqueleto de CONCRETO, não ósseo): 2 esqueletos inteiros deitados na
  // folhagem, meio-enterrados — um na margem do lago herói (-118,-112) e
  // um junto ao templo (112,118). Crânio + espinha + costelas + membros.
  for (const [sx, sz, srot] of [[-118, -112, .7], [112, 118, 2.4]]) {
    const skel = new THREE.Group();
    skel.name = 'priadus-hero-skeleton';
    skel.position.set(sx, 0, sz);
    skel.rotation.y = srot;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mistGrey);
    skull.position.set(.85, .22, .1);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.1, 5), mistGrey);
    spine.rotation.z = Math.PI / 2;
    spine.position.set(.2, .14, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .28), mistGrey);
    pelvis.position.set(-.45, .14, 0);
    skel.add(skull, spine, pelvis);
    for (const rz of [-.5, .5]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(.32, .03, 5, 10, Math.PI), mistGrey);
      rib.position.set(.35 + rz * .3, .14, 0);
      rib.rotation.y = Math.PI / 2;
      skel.add(rib);
    }
    for (const [lx, lz, lrot] of [[.7, .5, .9], [.7, -.5, -.7]]) {
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .9, 5), mistGrey);
      limb.rotation.set(Math.PI / 2, 0, lrot);
      limb.position.set(lx, .1, lz);
      skel.add(limb);
    }
    heroes.add(skel);
    counts.heroSkeletons++;
  }

  // Fase 2.1 — marcos de identidade NUNCA são cullados (o passe a 4 Hz
  // escondia os heróis além de 110 m; aqui templo/lago/matadouro vivem
  // dentro da arena — todos têm que ficar).
  propagateNoCull(group);

  // Fase 4a — névoa ALUCINÓGENA como efeito, não só rótulo: os sacos de
  // esporo violeta (#7A4A8C, P1.3) pulsam sempre e INCANDESCEM com o boost
  // do SPORE_FOG (o SurvivalFX já empurra kind 'spore' aos marcos); o grade
  // de pós-processo (uSpore, postfx3d.js) completa o efeito na tela.
  const sporePulse = (dt, t) => {
    const boost = hazard?.kind === 'spore' ? hazard.boost : 0;
    for (let i = 0; i < sporeSacMats.length; i++) {
      sporeSacMats[i].emissiveIntensity = .6 + Math.sin(t * 1.7 + i * 1.3) * .25 + boost * 1.2;
    }
  };
  return { counts, animators: [waterShimmer(water, hazard), sporePulse] };
}

// Fase 26/42 — neblina de esporos (Priadus, W2 "Emboscada Verde"): o oceano-anel
// é a ORIGEM da névoa — maré VERDE sobe +6 m com ondulação agitada; opacidade
// fecha o céu d'água tingido pelos esporos.
function waterShimmer(water, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'spore' ? hazard.boost : 0;
    water.position.y = .3 + Math.sin(t * .8) * .045 + boost * (5.5 + Math.sin(t * 1.9) * 1.2);
    if (boost > 0) water.material.opacity = Math.min(.95, .8 + boost * .15);
  };
}

// ---------- CKESALTH — Deserto das Almas Esquecidas ----------
function marksCkesalth(group, scene, scenario, rng, hazard) {
  const counts = { mesas: 0, columns: 0, flareStack: 0, dunes: 0, resort: 0, bedouinVillage: 0, refinery: 0, oilLagoon: 0, quicksand: 0 };
  const rock = M('#a4744a', { rough: .96 });
  const rockDark = M('#7d5535', { rough: .97 });
  const steel = M('#6d5a45', { metal: .5, rough: .55 });
  // ---------- Fase 4b — HERÓIS DENTRO DA ARENA (grupo 'ckesalth-heroes') ----------
  // A auditoria F2.2 (§4) provou que Ckesalth "tem deserto e fogo, mas o
  // resort é só um muro": resortwall d0×1 (3 segmentos de pedra, o 3º
  // desabado), pumpjack com ZERO ocorrências em todo o código, vilarejo
  // só como dressing (tent: 2); o setor canônico é o Vilarejo dos Beduínos
  // (o fecho do anel segue 'Vila Sombria', âncora do README — portão F44
  // R1). Os marcos do anel (mesas/colunas/tocha/
  // dunas, r 205–340 m) existiam mas eram invisíveis ao vivo — gap 1 da
  // auditoria ("o que precisa ser revisto é a regra, não só a posição").
  // Fix, no padrão da Fase 3 (Barburhen): heróis FIXOS/canônicos em
  // posições absolutas (ZERO consumo do rng compartilhado — as posições
  // do anel seguem byte-idênticas às da main), só visuais (sem
  // colisores), com propagateNoCull (Fase 2.1) e isenção no bounds test.
  // Decisões travadas aqui (ver Docs/Fase4b_Ckesalth.md §1):
  //   - MESAS: as 4 do anel ficam (P1.4 lista "mesa estratificada" como
  //     marco nº 2 e os testes as pinam); NENHUMA mesa nova — e nenhum
  //     herói tem mesa/montanha ao fundo: resort e refinaria ficam no
  //     deserto plano, com palmeiras caídas.
  //   - LAVA: a erupção saiu (scenarios.js), mas o lavapatch FICA no kit
  //     de dressing — os testes da Fase 26 pinam as fendas de lava com
  //     brasas (district-dressing.test.js) e a crosta emissiva
  //     (emissiveMap 'ff7a1e'); remover quebraria o contrato. Fenda de
  //     lava com brasa ≠ erupção vulcânica.
  //   - AREIA MOVEDIÇA: segue SÓ visual (a mecânica de afundamento é
  //     UE5, como já admite o comentário do kit) — o herói é um disco
  //     grande legível como perigo, com palmeira meio-afundada, ossos e
  //     lápides do Cemitério de Areia.
  const concreteWhite = M('#f2ead8', { rough: .95 }); // branco-osso (P1.4)
  const rust = M('#9a4a1a', { metal: .35, rough: .7 }); // ferrugem de refinaria (P1.4)
  const oilBlack = M('#1a1512', { rough: .25, metal: .15 }); // preto-óleo (P1.4)
  const poolGreen = M('#4a6b3a', { rough: .35, metal: .1 }); // piscina VERDE ESTAGNADA (errata p. 31: NÃO é lagoa de petróleo)
  const tentClothA = M('#d8c49a', { rough: .95 });
  const tentClothB = M('#b89a6a', { rough: .95 });
  const palmTrunk = M('#6b4a2f', { rough: .95 });
  const palmFrondMat = new THREE.MeshStandardMaterial({ color: '#7a6f3c', roughness: .95, side: THREE.DoubleSide });
  const boneMat = M('#e8ddc0', { rough: .9 });
  const sandDark = M('#a8875a', { rough: 1 });
  const stoneMat = M('#8a8578', { rough: .95 });
  const heroFireMat = new THREE.MeshStandardMaterial({ color: '#ff8c1a', emissive: '#ff6a00', emissiveIntensity: 1.5, roughness: .4 });
  const lagoonFlameMat = new THREE.MeshStandardMaterial({ color: '#ff8c1a', emissive: '#ff6a00', emissiveIntensity: 1.5, roughness: .4 });
  const lagoonFlameMats = [lagoonFlameMat];
  // rng PRÓPRIO dos heróis (seed fixa — os heróis são canônicos e não
  // variam por seed de partida); o rng compartilhado segue intocado.
  const hrng = new SeededRng('ckesalth:heroes');
  const heroes = new THREE.Group();
  heroes.name = 'ckesalth-heroes';
  // Palmeira CAÍDA (P1.4, elemento assinatura): tronco tombado no chão,
  // raízes arrancadas numa ponta, coroa de frondes na outra. sink=true:
  // meio-afundada na areia movediça (ponta enterrada).
  function fallenPalm(parent, x, z, rotY, sink = false) {
    const palm = new THREE.Group();
    palm.name = 'ckesalth-fallen-palm';
    palm.position.set(x, 0, z);
    palm.rotation.y = rotY;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, 6.5, 7), palmTrunk);
    trunk.rotation.z = Math.PI / 2 - (sink ? .28 : .06);
    trunk.position.y = sink ? .18 : .32;
    trunk.castShadow = true;
    const roots = new THREE.Mesh(new THREE.SphereGeometry(.95, 7, 5), palmTrunk);
    roots.scale.set(1, .7, 1);
    roots.position.set(-3.1, sink ? .2 : .45, 0);
    palm.add(trunk, roots);
    for (let i = -1; i <= 1; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .4), palmFrondMat);
      frond.position.set(3.2, .35, i * .5);
      frond.rotation.set(-1.2, 0, i * .5);
      palm.add(frond);
    }
    parent.add(palm);
    return palm;
  }
  // RESORT ABANDONADO (P1.4 marco nº 3; errata p. 31–32): prédio brutalista
  // CURVO em ruína, concreto branco manchado de ferrugem, piscina verde
  // estagnada com entulho, espreguiçadeira caída — em DESERTO PLANO, com
  // palmeiras caídas. SEM mar, SEM montanhas, SEM mesas ao fundo. Centro
  // (-70,-130), distrito do Resort Abandonado (d0, centro -95,-95).
  const resort = new THREE.Group();
  resort.name = 'ckesalth-resort';
  resort.position.set(-70, 0, -130);
  const resortMain = new THREE.Mesh(new THREE.BoxGeometry(18, 7, 6), concreteWhite);
  resortMain.position.y = 3.5;
  resortMain.name = 'ckesalth-resort-main';
  resortMain.castShadow = true;
  const stainFront = new THREE.Mesh(new THREE.BoxGeometry(18.2, 1.4, .14), rust);
  stainFront.position.set(0, 1.8, 3.06);
  const stainTop = new THREE.Mesh(new THREE.BoxGeometry(10, .14, 6.2), rust);
  stainTop.position.set(-3, 7.05, 0);
  const brokenColumn = new THREE.Mesh(new THREE.CylinderGeometry(.32, .42, 3, 8), concreteWhite);
  brokenColumn.position.set(6, 1.5, 3.6);
  brokenColumn.castShadow = true;
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(6, .5, 4), concreteWhite);
  roofSlab.position.set(-6, .25, 5.5);
  roofSlab.rotation.set(0, .4, .12);
  roofSlab.name = 'ckesalth-resort-roof-slab';
  const wing = (x, z, rotY) => {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(5, 5.5, 3), concreteWhite);
    seg.position.set(x, 2.75, z);
    seg.rotation.y = rotY;
    seg.castShadow = true;
    return seg;
  };
  const resortPool = new THREE.Mesh(new THREE.BoxGeometry(7, .4, 4), poolGreen);
  resortPool.position.set(6, .2, -6);
  resortPool.name = 'ckesalth-resort-pool';
  const poolScum = new THREE.Mesh(new THREE.BoxGeometry(5.5, .12, 3), M('#6b7a3a', { rough: .4 }));
  poolScum.position.set(6, .44, -6);
  const poolDebris = new THREE.Mesh(new THREE.BoxGeometry(1.2, .3, .8), rust);
  poolDebris.position.set(4.5, .6, -6);
  const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.8, .25, .7), M('#8a6f4d', { rough: .9 }));
  lounger.position.set(9, .35, -3);
  lounger.rotation.y = .7;
  lounger.name = 'ckesalth-resort-lounger';
  resort.add(resortMain, stainFront, stainTop, brokenColumn, roofSlab,
    wing(-8.5, 4, .45), wing(-11, 7, .9), wing(-11.5, 9.5, 1.35),
    resortPool, poolScum, poolDebris, lounger);
  fallenPalm(resort, -13, 4, .7);
  fallenPalm(resort, 13, -7, -.5);
  heroes.add(resort);
  counts.resort++;
  // VILAREJO DOS BEDUÍNOS (P1.4; PDF p. 30–31, 33–34): 3 tendas de tecido,
  // fogueira, estandarte, ossos e toco de palmeira. Centro (80,-50),
  // distrito do Vilarejo (d1, centro 95,-95) — o mesmo ponto do ringFinal.
  const village = new THREE.Group();
  village.name = 'ckesalth-bedouin-village';
  village.position.set(80, 0, -50);
  const tent = (x, z, cloth) => {
    const g = new THREE.Group();
    g.name = 'ckesalth-bedouin-tent';
    g.position.set(x, 0, z);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 4), cloth);
    cone.position.y = 1.3;
    cone.rotation.y = Math.PI / 4;
    cone.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.2, 6), steel);
    pole.position.y = 1.6;
    g.add(cone, pole);
    return g;
  };
  village.add(tent(-8, -3, tentClothA), tent(6, -5, tentClothB), tent(11, 7, tentClothA));
  const fireRing = new THREE.Mesh(new THREE.TorusGeometry(.55, .13, 6, 12), stoneMat);
  fireRing.rotation.x = Math.PI / 2;
  fireRing.position.set(0, .13, 0);
  const fireLog = new THREE.Mesh(new THREE.BoxGeometry(1, .14, .14), palmTrunk);
  fireLog.position.set(0, .2, 0);
  fireLog.rotation.y = .5;
  const villageFlame = new THREE.Mesh(new THREE.ConeGeometry(.35, 1, 6), heroFireMat);
  villageFlame.position.set(0, .8, 0);
  villageFlame.name = 'ckesalth-village-fire';
  village.add(fireRing, fireLog, villageFlame);
  const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3, 6), steel);
  bannerPole.position.set(-4, 1.5, 4);
  const bannerCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.1),
    new THREE.MeshStandardMaterial({ color: '#9a4a1a', roughness: .9, side: THREE.DoubleSide }));
  bannerCloth.position.set(-4, 2, 4);
  bannerCloth.name = 'ckesalth-bedouin-banner';
  village.add(bannerPole, bannerCloth);
  const villageRib = new THREE.Mesh(new THREE.TorusGeometry(.34, .045, 5, 10, Math.PI), boneMat);
  villageRib.position.set(10, .18, -2);
  villageRib.rotation.y = .4;
  const villageSkull = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .26), boneMat);
  villageSkull.position.set(10.65, .11, -1.8);
  villageSkull.rotation.y = .8;
  village.add(villageRib, villageSkull);
  const villageStump = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .5, 8), palmTrunk);
  villageStump.position.set(-10, .25, 6);
  village.add(villageStump);
  heroes.add(village);
  counts.bedouinVillage++;
  // REFINARIA (P1.4 marco nº 1; errata p. 35, foto 2): PUMPJACK (ausente em
  // todo o código até aqui — grep zero), flare com chama, 2 tanques e
  // oleoduto. Centro (-118,108), distrito da Refinaria (d2, centro -100,95).
  const refinery = new THREE.Group();
  refinery.name = 'ckesalth-refinery';
  refinery.position.set(-118, 0, 108);
  const pumpjack = new THREE.Group();
  pumpjack.name = 'ckesalth-pumpjack';
  pumpjack.position.set(-4, 0, -4);
  const pjBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.6), steel);
  pjBase.position.y = .25;
  const pjPost = new THREE.Mesh(new THREE.BoxGeometry(.3, 2.3, .3), steel);
  pjPost.position.y = 1.15;
  const pjLegA = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.2, .22), steel);
  pjLegA.position.set(-.9, 1.1, 0);
  pjLegA.rotation.z = .18;
  const pjLegB = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.2, .22), steel);
  pjLegB.position.set(.9, 1.1, 0);
  pjLegB.rotation.z = -.18;
  const pjBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, .35, .3), rust);
  pjBeam.position.y = 2.3;
  pjBeam.name = 'ckesalth-pumpjack-beam';
  const horsehead = new THREE.Mesh(new THREE.BoxGeometry(.55, .85, .3), rust);
  horsehead.position.set(2.05, -.35, 0);
  const counterweight = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .34), steel);
  counterweight.position.set(-1.95, .1, 0);
  pjBeam.add(horsehead, counterweight);
  pumpjack.add(pjBase, pjPost, pjLegA, pjLegB, pjBeam);
  refinery.add(pumpjack);
  const flareStack = new THREE.Mesh(new THREE.CylinderGeometry(.4, .7, 12, 8), steel);
  flareStack.position.set(10, 6, 6);
  flareStack.name = 'ckesalth-refinery-flare-stack';
  const flareFlame = new THREE.Mesh(new THREE.ConeGeometry(.8, 3, 8), heroFireMat);
  flareFlame.position.set(10, 13.5, 6);
  flareFlame.name = 'ckesalth-refinery-flare-flame';
  refinery.add(flareStack, flareFlame);
  const tank = (x, z) => {
    const g = new THREE.Group();
    g.name = 'ckesalth-refinery-tank';
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.2, 12), rust);
    body.position.y = 1.6;
    body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .25, 12), steel);
    cap.position.y = 3.3;
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1.2, 6), steel);
    vent.rotation.z = Math.PI / 2;
    vent.position.set(1.2, 3.5, 0);
    g.add(body, cap, vent);
    return g;
  };
  refinery.add(tank(-8, 6), tank(6, -8));
  const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 6, 8), rust);
  pipe1.rotation.z = Math.PI / 2;
  pipe1.position.set(0, .5, 0);
  const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 5, 8), rust);
  pipe2.rotation.set(0, .6, Math.PI / 2);
  pipe2.position.set(-2, .5, 4);
  refinery.add(pipe1, pipe2);
  heroes.add(refinery);
  counts.refinery++;
  // LAGOA DE ÓLEO EM CHAMAS (P1.4, elemento assinatura): disco de óleo negro
  // r 9 m com 3 chamas + fagulhas/fumaça reais. Centro (-46,60), entre a
  // Refinaria e o Terminal — visível do centro da arena e da refinaria.
  const lagoon = new THREE.Group();
  lagoon.name = 'ckesalth-oil-lagoon';
  lagoon.position.set(-46, 0, 60);
  const lagoonDisc = new THREE.Mesh(new THREE.CircleGeometry(9, 24), oilBlack);
  lagoonDisc.rotation.x = -Math.PI / 2;
  lagoonDisc.position.y = .12;
  lagoonDisc.name = 'ckesalth-oil-lagoon-disc';
  const lagoonRim = new THREE.Mesh(new THREE.RingGeometry(9, 10.2, 24), sandDark);
  lagoonRim.rotation.x = -Math.PI / 2;
  lagoonRim.position.y = .1;
  lagoon.add(lagoonDisc, lagoonRim);
  const lagoonFlames = [];
  // BUG 2 — chamas MAIORES (1,1×3,2 → 1,4×5,0 m): a lagoa é um disco PLANO
  // no chão — do solo, a 221 m do spawn com 28% de névoa, só as chamas a
  // denunciam, e com 3,2 m elas subtendiam 0,8° (um ponto laranja). Com 5 m
  // a lagoa lê como "óleo em chamas" da aproximação, sem tocar no disco,
  // nas posições ou no flicker (o animador escala a chama por cima).
  for (const [fx, fy, fz] of [[-3, 2.5, 1], [2.5, 2.3, -2], [.5, 2.6, 3.5]]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.4, 5, 8), lagoonFlameMat);
    flame.position.set(fx, fy, fz);
    flame.name = 'ckesalth-oil-lagoon-flame';
    lagoon.add(flame);
    lagoonFlames.push(flame);
  }
  heroes.add(lagoon);
  counts.oilLagoon++;
  const lagoonEmitters = [
    new Emitter(particles(scene), {
      origin: { x: -46, y: 2.2, z: 60 },
      rate: 3,
      params: () => ({
        dx: (hrng.next() - .5) * 4, dy: 0, dz: (hrng.next() - .5) * 4,
        vx: (hrng.next() - .5) * 1.6, vy: 2.6 + hrng.next() * 2.4, vz: (hrng.next() - .5) * 1.6,
        size: .24 + hrng.next() * .26, growth: -.03, life: .8 + hrng.next() * .7,
        drag: .12, gravity: 2, alpha: .9,
        color: [1, .68, .2], endColor: [.4, .1, .03],
      }),
    }),
    new Emitter(particles(scene), {
      origin: { x: -46, y: 2.6, z: 60 },
      rate: 1.2,
      params: () => ({
        dx: (hrng.next() - .5) * 3, dy: 0, dz: (hrng.next() - .5) * 3,
        vx: .6 + hrng.next() * .7, vy: 1.8 + hrng.next() * 1.2, vz: (hrng.next() - .5) * .7,
        size: 1.2 + hrng.next() * 1, growth: 1, life: 3 + hrng.next() * 1.8,
        drag: .4, gravity: -0.5, alpha: .28,
        color: [.32, .28, .26], endColor: [.5, .48, .46],
      }),
    }),
  ];
  // AREIA MOVEDIÇA (P1.4; PDF p. 30): disco grande legível como perigo, com
  // palmeira MEIO-AFUNDADA, ossos e as lápides do Cemitério de Areia
  // (F2.2 §4: o cemitério como lugar nomeado não existia em código).
  // Centro (95,130), distrito da Areia Movediça (d3, centro 100,95).
  // SÓ visual — a mecânica de afundamento segue UE5 (comentário do kit).
  const quicksand = new THREE.Group();
  quicksand.name = 'ckesalth-quicksand';
  quicksand.position.set(95, 0, 130);
  const qsDisc = new THREE.Mesh(new THREE.CircleGeometry(10, 24), M('#c9b078', { rough: 1 }));
  qsDisc.rotation.x = -Math.PI / 2;
  qsDisc.position.y = .12;
  qsDisc.name = 'ckesalth-quicksand-disc';
  const qsWet = new THREE.Mesh(new THREE.CircleGeometry(5.5, 20), M('#7a5c3e', { rough: .6 }));
  qsWet.rotation.x = -Math.PI / 2;
  qsWet.position.y = .16;
  qsWet.name = 'ckesalth-quicksand-wet';
  const qsRing1 = new THREE.Mesh(new THREE.RingGeometry(7, 7.4, 24), M('#8a6f4d', { rough: 1 }));
  qsRing1.rotation.x = -Math.PI / 2;
  qsRing1.position.y = .14;
  const qsRing2 = new THREE.Mesh(new THREE.RingGeometry(3, 3.4, 20), M('#8a6f4d', { rough: 1 }));
  qsRing2.rotation.x = -Math.PI / 2;
  qsRing2.position.y = .14;
  quicksand.add(qsDisc, qsWet, qsRing1, qsRing2);
  fallenPalm(quicksand, 3, -2, .4, true);
  const qsRib = new THREE.Mesh(new THREE.TorusGeometry(.34, .045, 5, 10, Math.PI), boneMat);
  qsRib.position.set(-4, .18, 3);
  qsRib.rotation.y = .4;
  const qsSkull = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .26), boneMat);
  qsSkull.position.set(-3.35, .11, 3.2);
  qsSkull.rotation.y = .8;
  quicksand.add(qsRib, qsSkull);
  const grave = (x, z, rotZ, rotY) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.4, .18), M('#b5a98a', { rough: .95 }));
    slab.position.set(x, .55, z);
    slab.rotation.set(0, rotY, rotZ);
    slab.name = 'ckesalth-sand-grave';
    return slab;
  };
  quicksand.add(grave(-6, -4, .22, 0), grave(6, 5, -.18, .5), grave(0, 7, .12, 0));
  heroes.add(quicksand);
  counts.quicksand++;
  // Fase 2.1 — marcos de identidade NUNCA são cullados (o passe a 4 Hz
  // escondia os heróis além de 110 m; aqui resort/vila/refinaria/lagoa/
  // areia vivem dentro da arena e têm que ficar).
  propagateNoCull(heroes);
  group.add(heroes);
  // mesas estratificadas (2 corpos = camadas sedimentares)
  // Os raios variam por instância no contrato procedural original. Os lotes
  // usam um cilindro unitário com raio médio por instância: a silhueta de
  // camadas permanece estável, enquanto o custo de draw calls cai sem tocar
  // na sequência do SeededRng ou nas posições do mundo.
  const mesaBaseGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const mesaTopGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const mesaBases = new THREE.InstancedMesh(mesaBaseGeo, rock, 4);
  const mesaTops = new THREE.InstancedMesh(mesaTopGeo, rockDark, 4);
  mesaBases.name = 'ckesalth-mesa-bases';
  mesaTops.name = 'ckesalth-mesa-tops';
  const mesaDummy = new THREE.Object3D();
  for (let i = 0; i < 4; i++) {
    const s = ringSpot(rng);
    const h0 = 7 + rng.next() * 5;
    const baseTopRadius = 7 + rng.next() * 3;
    const baseBottomRadius = 10 + rng.next() * 3;
    mesaDummy.position.set(s.x, h0 / 2, s.z);
    mesaDummy.rotation.set(0, 0, 0);
    mesaDummy.scale.set((baseTopRadius + baseBottomRadius) / 2, h0, (baseTopRadius + baseBottomRadius) / 2);
    mesaDummy.updateMatrix();
    mesaBases.setMatrixAt(i, mesaDummy.matrix);
    varyInstanceHue(mesaBases, i, rng, '#a4744a'); // Fase 2 — mesa sem cópia

    const topRadius = 4.4 + rng.next() * 1.5;
    mesaDummy.position.set(s.x, h0 + 2.5, s.z);
    mesaDummy.scale.set((topRadius + 6.6) / 2, 5, (topRadius + 6.6) / 2);
    mesaDummy.updateMatrix();
    mesaTops.setMatrixAt(i, mesaDummy.matrix);
    varyInstanceHue(mesaTops, i, rng, '#7d5535'); // Fase 2 — topo sem cópia
    counts.mesas++;
  }
  mesaBases.instanceMatrix.needsUpdate = true;
  mesaTops.instanceMatrix.needsUpdate = true;
  if (mesaBases.instanceColor) mesaBases.instanceColor.needsUpdate = true;
  if (mesaTops.instanceColor) mesaTops.instanceColor.needsUpdate = true;
  mesaBases.computeBoundingSphere();
  mesaTops.computeBoundingSphere();
  group.add(mesaBases, mesaTops);
  // colunas de destilação + chama de tocha (flicker)
  const flameMats = [];
  const columnGeo = new THREE.CylinderGeometry(.9, 1.1, 1, 10);
  const trayGeo = new THREE.CylinderGeometry(1.4, 1.4, 1, 10);
  const columns = new THREE.InstancedMesh(columnGeo, steel, 3);
  const trays = new THREE.InstancedMesh(trayGeo, steel, 3);
  columns.name = 'ckesalth-distillation-columns';
  trays.name = 'ckesalth-distillation-trays';
  const columnDummy = new THREE.Object3D();
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng);
    const h = 13 + rng.next() * 6;
    columnDummy.position.set(s.x, h / 2, s.z);
    columnDummy.rotation.set(0, 0, 0);
    columnDummy.scale.set(1, h, 1);
    columnDummy.updateMatrix();
    columns.setMatrixAt(i, columnDummy.matrix);
    varyInstanceHue(columns, i, rng, '#6d5a45'); // Fase 2 — coluna sem cópia
    columnDummy.position.set(s.x, h * .55, s.z);
    columnDummy.scale.set(1, .5, 1);
    columnDummy.updateMatrix();
    trays.setMatrixAt(i, columnDummy.matrix);
    varyInstanceHue(trays, i, rng, '#6d5a45'); // Fase 2 — bandeja sem cópia
    counts.columns++;
  }
  columns.instanceMatrix.needsUpdate = true;
  trays.instanceMatrix.needsUpdate = true;
  if (columns.instanceColor) columns.instanceColor.needsUpdate = true;
  if (trays.instanceColor) trays.instanceColor.needsUpdate = true;
  columns.computeBoundingSphere();
  trays.computeBoundingSphere();
  group.add(columns, trays);
  const fs = ringSpot(rng);
  const stackH = 17;
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, stackH, 8), steel);
  stack.position.set(fs.x, stackH / 2, fs.z);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(.9, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff7a1a', emissiveIntensity: 1.6, roughness: .4 }),
  );
  flame.position.set(fs.x, stackH + 1.6, fs.z);
  group.add(stack, flame);
  flameMats.push(flame.material);
  counts.flareStack++;
  // Fase 26 — tocha REAL (partículas pooled): fagulhas ascendentes + fumaça
  // de queima contínua na ponta da tocha (antes: só cone emissivo estático).
  const flareEmitters = [
    new Emitter(particles(scene), {
      origin: { x: fs.x, y: stackH + 2.2, z: fs.z },
      rate: 4,
      params: () => ({
        dx: (rng.next() - .5) * .7, dy: 0, dz: (rng.next() - .5) * .7,
        vx: (rng.next() - .5) * 2.2, vy: 3.4 + rng.next() * 3, vz: (rng.next() - .5) * 2.2,
        size: .28 + rng.next() * .3, growth: -.04, life: .9 + rng.next() * .8,
        drag: .12, gravity: 2.2, alpha: .9,
        color: [1, .68, .2], endColor: [.4, .1, .03],
      }),
    }),
    new Emitter(particles(scene), {
      origin: { x: fs.x, y: stackH + 2.6, z: fs.z },
      rate: 1.6,
      params: () => ({
        dx: (rng.next() - .5) * .5, dy: 0, dz: (rng.next() - .5) * .5,
        vx: .8 + rng.next() * .8, vy: 2 + rng.next() * 1.4, vz: (rng.next() - .5) * .8,
        size: 1.4 + rng.next() * 1.2, growth: 1.1, life: 3.2 + rng.next() * 2,
        drag: .4, gravity: -0.5, alpha: .3,
        color: [.32, .28, .26], endColor: [.5, .48, .46],
      }),
    }),
  ];
  // dunas (esferas achatadas)
  const duneGeo = new THREE.SphereGeometry(9, 12, 8);
  const duneMat = M('#d8b27a', { rough: 1 });
  const dunes = new THREE.InstancedMesh(duneGeo, duneMat, 8);
  dunes.name = 'ckesalth-dunes';
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const s = ringSpot(rng, .6);
    dummy.position.set(s.x, -4.5, s.z);
    dummy.scale.set(1 + rng.next() * .8, .55, .8 + rng.next() * .6);
    dummy.rotation.y = rng.next() * Math.PI;
    dummy.updateMatrix();
    dunes.setMatrixAt(i, dummy.matrix);
    varyInstanceHue(dunes, i, rng, '#d8b27a'); // Fase 2 — duna sem cópia
    counts.dunes++;
  }
  dunes.instanceMatrix.needsUpdate = true;
  if (dunes.instanceColor) dunes.instanceColor.needsUpdate = true;
  group.add(dunes);
  // BUG 2 — os marcos do ANEL (mesas/colunas/tocha/dunas) NÃO eram noCull:
  // só os heróis tinham propagateNoCull — o passe de culling a 4 Hz os
  // escondia como props anônimos (110 m) a partir de qualquer ponto a
  // >118 m do centro: a distância efetiva de um InstancedMesh é medida até
  // a origem do grupo (0,0,0), não até as instâncias. Do spawn (148 m do
  // centro) mesas/colunas/dunas/tocha estavam TODAS culled — só a chama da
  // tocha (y 18,6 ≥ landmarkY 18) escapava. CIGKV/Barburhen/Priadas/
  // Arukheea já chamam propagateNoCull(group); Ckesalth era o único sem.
  // Custo: 7 draw calls de marcos — nenhum marco sai do cenário (regra dura).
  propagateNoCull(group);
  return {
    counts,
    animators: [
      flameFlicker(flameMats, flame, hazard, flareEmitters),
      ...flareEmitters.map((e) => (dt, t) => e.update(dt, t)),
      lagoonFlameFlicker(lagoonFlameMats, lagoonFlames, hazard), // Fase 4b — a lagoa ingle com a fumaça tóxica, como a tocha
      pumpjackRock(pjBeam),                                      // Fase 4b — o pumpjack balança (gangorra determinística)
      ...lagoonEmitters.map((e) => (dt, t) => e.update(dt, t)),
    ],
  };
}

// Fase 4b — LAGOA DE ÓLEO × FUMAÇA TÓXICA: as 3 chamas da lagoa inglem
// com o boost de fumaça (mesma gramática da tocha da refinaria, acima) e
// recuam ao idle quando o hazard termina. Estado finito, sem alocação.
function lagoonFlameFlicker(mats, flames, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'smoke' ? hazard.boost : 0;
    const k = (1.2 + Math.sin(t * 10) * .25 + Math.sin(t * 21.3) * .1) * (1 + boost * 1.8);
    for (const m of mats) m.emissiveIntensity = k;
    for (let i = 0; i < flames.length; i++) {
      flames[i].scale.y = .9 + Math.sin(t * 8.7 + i * 2.1) * .15 + boost * 1.5;
    }
  };
}

// Fase 4b — PUMPJACK: a gangorra balança ±0.16 rad a 1.4 rad/s (analítico
// por t, determinístico, sem estado — a haste/cabeça de cavalo são filhas
// da viga e acompanham a rotação).
function pumpjackRock(beam) {
  return (dt, t) => {
    beam.rotation.z = Math.sin(t * 1.4) * .16;
  };
}

// Fase 26/42 — fumaça tóxica (CKESALTH, W3 "Assassino Silencioso"): a tocha da
// refinaria INGLE com a fumaça — chama 3× mais alta e brilhante, emissores
// reais disparam (fagulhas 4×, fumaça 3×).
function flameFlicker(mats, flame, hazard, flareEmitters = []) {
  return (dt, t) => {
    const boost = hazard?.kind === 'smoke' ? hazard.boost : 0;
    const k = (1.3 + Math.sin(t * 11) * .28 + Math.sin(t * 23.7) * .12) * (1 + boost * 2.2);
    for (const m of mats) m.emissiveIntensity = k;
    flame.scale.y = .9 + Math.sin(t * 9.3) * .16 + boost * 2;
    for (let i = 0; i < flareEmitters.length; i++) {
      flareEmitters[i].rate = (i === 0 ? 4 : 1.6) * (1 + boost * (i === 0 ? 3 : 2));
    }
  };
}

// ---------- Arukheea — Ilha dos Gritos Calados ----------
// Fase 5 (P1.5 + auditoria Fase 2.2, gaps 7–8): a "Singularidade Dimensional"
// SAIU — fragmentos flutuantes ×14, espira astral de cristal, pilões nos
// anchors do CIGKV e fendas do vazio contradiziam a ilha pirata e o próprio
// districts3d.js (T74, canon-puro). Do anel fica só o mar + tubarões (F43).
// O que entra é a VITRINE FIXA da ilha pirata, no corredor spawn→centro
// (mesmo padrão da vitrine do CIGKV da Fase 2.3): a Prisão do Sol da Noite
// como marco herói monumental no topo de um morro de pedra (visual, sem
// collider), helicóptero de fuga no heliporto da torre, fábrica de óleo de
// baleia com chaminé fumegando, Cemitério das Baleias, chalés de palha em
// ruínas e arame farpado com faíscas — todos ≤100 m do spawn, no cone de
// ±25° do olhar inicial (o salto do trem olha para o centro, safeJumpPose).
// SEM painéis solares, SEM horta, SEM turbinas eólicas (errata p. 41–42: as
// fotos da prisão mostram o proibido — aproveitar só muros, torres de vigia
// e a implantação na colina). Posições FIXAS (zero rng — o mar e os tubarões
// mantêm o stream determinístico); sem colliders, como todo marco deste
// arquivo; paleta P1.5 (pedra da prisão #5A5A58, ferrugem #6B2E1A, palha
// queimada #8A6A3A, vermelho de óleo em chamas #C22E12).
function marksArukheea(group, scene, scenario, rng, hazard) {
  const counts = { sea: 0, sharks: 0, vitrinePrison: 0, vitrineHeli: 0, vitrineFactory: 0, vitrineBarrels: 0, vitrineHuts: 0, vitrineCemetery: 0, vitrineBarbwire: 0 };
  const prisonStone = M('#5A5A58', { rough: .93, flat: true });
  const stoneDark = M('#4a4642', { rough: .95, flat: true });
  const rockDark = M('#3a3f45', { rough: .95, flat: true });
  const rust = M('#6B2E1A', { metal: .4, rough: .72 });
  const barrelRust = M('#8a3c26', { metal: .35, rough: .68 });
  const bone = M('#d8d0bc', { rough: .85, flat: true });
  const strawChar = M('#2b241c', { rough: .96, flat: true, side: THREE.DoubleSide });
  const thatch = M('#8a7444', { rough: .95, flat: true });
  const woodDark = M('#3a2f22', { rough: .96 });
  const fireMat = new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff8c1e', emissiveIntensity: 1.6, roughness: .5 });
  const flagMat = new THREE.MeshStandardMaterial({ color: '#7a2a1a', roughness: .9, side: THREE.DoubleSide });
  const padMat = M('#2e3236', { rough: .9 });

  // Vitrine fixa, relativa ao spawn (SCENARIOS.ARUKHEEA.playerSpawn).
  // Eixo spawn→centro normalizado (100,60)/116.6; lateral esquerda (-AZ, AX).
  const VITRINE_SPAWN = { x: -100, z: -60 };
  const _len = Math.hypot(100, 60);
  const AX = 100 / _len, AZ = 60 / _len, SX = -AZ, SZ = AX;
  const faceSpawn = (x, z) => Math.atan2(VITRINE_SPAWN.x - x, VITRINE_SPAWN.z - z);
  const at = (along, lateral) => ({ x: VITRINE_SPAWN.x + AX * along + SX * lateral, z: VITRINE_SPAWN.z + AZ * along + SZ * lateral });
  const vname = (n) => `arukheea-vitrine-${n}`;

  // --- PRISÃO DO SOL DA NOITE (marco herói, ~19 m no topo do morro) ---
  const prisonPos = at(62, 0);
  const prison = new THREE.Group();
  prison.name = vname('prison');
  prison.position.set(prisonPos.x, 0, prisonPos.z);
  prison.rotation.y = faceSpawn(prisonPos.x, prisonPos.z);
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(10, 13, 4.5, 10), rockDark);
  mound.position.y = 2.25; mound.name = vname('prison-mound');
  const plateau = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.7, 10), rockDark);
  plateau.position.y = 4.85; plateau.name = vname('prison-plateau');
  prison.add(mound, plateau);
  const keep = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.3, 11, 10), prisonStone);
  keep.position.y = 10.7; keep.name = vname('prison-keep');
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.6, 10), stoneDark);
  crown.position.y = 16.5; crown.name = vname('prison-crown');
  prison.add(keep, crown);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(.55, .7, .55), stoneDark);
    merlon.position.set(Math.cos(a) * 3.35, 17.15, Math.sin(a) * 3.35);
    merlon.name = vname('prison-merlon');
    prison.add(merlon);
  }
  // grades ENFERRUJADAS na face do spawn (auditoria gap 8: m.steel → ferrugem)
  for (const bx of [-1.2, 0, 1.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.22, 2.4, .12), rust);
    bar.position.set(bx, 11, 3.85);
    bar.name = vname('prison-bars');
    prison.add(bar);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.2, 5), rust);
  pole.position.y = 17.9; pole.name = vname('prison-flagpole');
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .9), flagMat);
  flag.position.set(0, 18.3, .75); flag.name = vname('prison-flag');
  prison.add(pole, flag);
  // heliporto no topo do morro, ao lado do keep + helicóptero de fuga
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.25, 16), padMat);
  pad.position.set(6.6, 5.32, 0); pad.name = vname('heli-pad');
  prison.add(pad);
  const heli = new THREE.Group();
  heli.name = vname('heli');
  heli.position.set(6.6, 5.45, 0);
  heli.rotation.y = .3;
  const heliSteel = M('#4c4f55', { metal: .6, rough: .45 });
  const heliBody = new THREE.Mesh(new THREE.SphereGeometry(.5, 9, 7), heliSteel);
  heliBody.scale.set(1, .75, 1.7); heliBody.position.y = .62;
  const heliTail = new THREE.Mesh(new THREE.CylinderGeometry(.07, .04, 1.4, 6), heliSteel);
  heliTail.rotation.x = Math.PI / 2; heliTail.position.set(0, .7, -1.15);
  const heliFin = new THREE.Mesh(new THREE.BoxGeometry(.05, .4, .18), heliSteel);
  heliFin.position.set(0, .9, -1.78);
  const heliRotor = new THREE.Mesh(new THREE.BoxGeometry(2.6, .03, .18), heliSteel);
  heliRotor.position.y = 1.22; heliRotor.name = vname('heli-rotor');
  heli.add(heliBody, heliTail, heliFin, heliRotor);
  for (const sz of [-.35, .35]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .06), heliSteel);
    skid.position.set(0, .12, sz);
    heli.add(skid);
  }
  heli.scale.setScalar(1.8);
  prison.add(heli);
  counts.vitrineHeli++;
  // torres de vigia de pedra no platô
  for (const tz of [-3.2, 3.2]) {
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, 6, 8), prisonStone);
    towerBody.position.set(-6.8, 8.2, tz); towerBody.name = vname('prison-watchtower');
    const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, .4, 8), stoneDark);
    towerTop.position.set(-6.8, 11.4, tz); towerTop.name = vname('prison-watchtower-top');
    prison.add(towerBody, towerTop);
  }
  // muros do portão, ladeando a subida (lado do spawn)
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(9, 2.4, .6), prisonStone);
    wall.position.set(s * 8.5, 1.2, 11);
    wall.rotation.y = s * -.45;
    wall.name = vname('prison-gatewall');
    prison.add(wall);
  }
  group.add(prison);
  counts.vitrinePrison++;

  // --- FÁBRICA DE ÓLEO DE BALEIA (galpão enferrujado, chaminé fumegando) ---
  const factoryPos = at(70, 18);
  const factory = new THREE.Group();
  factory.name = vname('factory');
  factory.position.set(factoryPos.x, 0, factoryPos.z);
  factory.rotation.y = faceSpawn(factoryPos.x, factoryPos.z);
  const shed = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.8, 4), rust);
  shed.position.y = 1.9; shed.name = vname('factory-shed');
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(7.9, .25, 4.4), stoneDark);
  shedRoof.position.y = 3.9; shedRoof.rotation.z = .04; shedRoof.name = vname('factory-roof');
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(.45, .6, 5.5, 8), rust);
  chimney.position.set(2.6, 6.4, -1.2); chimney.name = vname('factory-chimney');
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 2.2, 10), rust);
  tank.rotation.z = Math.PI / 2; tank.position.set(-4.6, .9, 1.8); tank.name = vname('factory-tank');
  factory.add(shed, shedRoof, chimney, tank);
  const barrelFlame = new THREE.Mesh(new THREE.ConeGeometry(.14, .42, 6), fireMat.clone());
  barrelFlame.position.y = 1.08; barrelFlame.name = vname('barrel-flame');
  for (const [bx, bz, burning] of [[4.8, 1.5, true], [5.6, .2, false], [4.9, -1.2, false]]) {
    const barrel = new THREE.Group();
    barrel.name = vname('barrel');
    barrel.position.set(bx, 0, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .88, 10), barrelRust);
    body.position.y = .44;
    barrel.add(body);
    if (burning) {
      const oil = new THREE.Mesh(new THREE.CircleGeometry(.27, 10), new THREE.MeshStandardMaterial({ color: '#0c0e10', roughness: .16, metalness: .45 }));
      oil.rotation.x = -Math.PI / 2; oil.position.y = .86;
      barrel.add(oil, barrelFlame);
    }
    factory.add(barrel);
    counts.vitrineBarrels++;
  }
  group.add(factory);
  counts.vitrineFactory++;
  // boca da chaminé em mundo (p/ o emissor de fumaça): via matrixWorld do grupo
  const mouthObj = new THREE.Object3D();
  mouthObj.position.set(2.6, 9.15, -1.2);
  factory.add(mouthObj);
  factory.updateMatrixWorld(true);
  const chimneyMouth = mouthObj.getWorldPosition(new THREE.Vector3());

  // --- CEMITÉRIO DAS BALEIAS (costelas + ossos; aves carniceiras = fauna) ---
  const cemeteryPos = at(76, -16);
  const cemetery = new THREE.Group();
  cemetery.name = vname('cemetery');
  cemetery.position.set(cemeteryPos.x, 0, cemeteryPos.z);
  cemetery.rotation.y = faceSpawn(cemeteryPos.x, cemeteryPos.z);
  cemetery.scale.setScalar(2.4);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(.9 - i * .1, .06, 5, 12, Math.PI), bone);
    rib.position.set(-.9 + i * .6, .5, 0);
    rib.rotation.y = Math.PI / 2;
    rib.name = vname('cemetery-rib');
    cemetery.add(rib);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 2.6, 6), bone);
  spine.rotation.z = Math.PI / 2; spine.position.y = .55; spine.name = vname('cemetery-spine');
  cemetery.add(spine);
  const crossA = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, .12), bone);
  crossA.position.set(1.7, .3, .8); crossA.rotation.y = .5; crossA.name = vname('cemetery-bones');
  const crossB = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .12), bone);
  crossB.position.copy(crossA.position); crossB.rotation.y = .5; crossB.name = vname('cemetery-bones');
  cemetery.add(crossA, crossB);
  group.add(cemetery);
  counts.vitrineCemetery++;

  // --- CHALÉS DE PALHA EM RUÍNAS (meio queimado + colapsado) ---
  const hut = (pos, collapsed) => {
    const g = new THREE.Group();
    g.name = vname('hut');
    g.position.set(pos.x, 0, pos.z);
    g.rotation.y = faceSpawn(pos.x, pos.z) + (collapsed ? .8 : -.4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.5, 5), woodDark);
      post.position.set(Math.cos(a) * .85, .72, Math.sin(a) * .7);
      post.rotation.set(Math.sin(a) * .08, 0, -Math.cos(a) * .08);
      g.add(post);
    }
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.05, 1.1, 8, 1, true), collapsed ? strawChar : thatch);
    wall.position.y = 1.05;
    g.add(wall);
    if (collapsed) {
      const fallen = new THREE.Mesh(frustumPrism({ wB: 1.9, wT: .3, lB: 1.7, lT: .3, h: .7 }), strawChar);
      fallen.position.set(.5, .3, .2); fallen.rotation.z = 1.2;
      const ember = new THREE.Mesh(new THREE.ConeGeometry(.18, .3, 6), fireMat.clone());
      ember.position.set(-.3, .18, -.15);
      g.add(fallen, ember);
    } else {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, .9, 8), strawChar);
      roof.position.y = 2.02; roof.rotation.z = .12;
      g.add(roof);
    }
    group.add(g);
    counts.vitrineHuts++;
  };
  hut(at(32, 12), false);
  hut(at(44, -14), true);

  // --- ARAME FARPADO em volta da prisão + cerca em curto-circuito (faíscas) ---
  const wire = new THREE.Group();
  wire.name = vname('barbwire');
  wire.position.set(prisonPos.x, 0, prisonPos.z);
  const sparkPost = new THREE.Vector3();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + .3;
    const px = Math.cos(a) * 12.8, pz = Math.sin(a) * 12.8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.055, .07, 1.15, 6), rust);
    post.position.set(px, .57, pz);
    post.rotation.z = (i % 2 ? 1 : -1) * .08;
    wire.add(post);
    if (i === 0) sparkPost.set(prisonPos.x + px, 1.15, prisonPos.z + pz);
  }
  for (const wy of [.7, 1.05]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(12.8, .03, 5, 40), rust);
    loop.rotation.x = Math.PI / 2; loop.position.y = wy;
    wire.add(loop);
  }
  group.add(wire);
  counts.vitrineBarbwire++;

  // Emissores REAIS (pool compartilhado, mesma gramática das chaminés de Barburhen):
  // fumaça da chaminé da fábrica (rate 2.6, como o districts whalefactory) e
  // faíscas da cerca em curto-circuito (rate 2.2, cor [1, .82, .3], como o barbwire do distrito).
  const chimneySmoke = new Emitter(particles(scene), {
    origin: { x: chimneyMouth.x, y: chimneyMouth.y, z: chimneyMouth.z },
    rate: 2.6,
    params: () => ({
      dx: (rng.next() - .5) * .5, dy: 0, dz: (rng.next() - .5) * .5,
      vx: .8 + rng.next() * .8, vy: 2 + rng.next() * 1.4, vz: (rng.next() - .5) * .8,
      size: 1.4 + rng.next() * 1.2, growth: 1.1, life: 3.2 + rng.next() * 2,
      drag: .4, gravity: -0.5, alpha: .3,
      color: [.32, .28, .26], endColor: [.5, .48, .46],
    }),
  });
  const barbwireSparks = new Emitter(particles(scene), {
    origin: { x: sparkPost.x, y: sparkPost.y, z: sparkPost.z },
    rate: 2.2,
    params: () => ({
      dx: (rng.next() - .5) * .2, dy: 0, dz: (rng.next() - .5) * .2,
      vx: (rng.next() - .5) * 2, vy: 1 + rng.next() * 1.5, vz: (rng.next() - .5) * 2,
      size: .14 + rng.next() * .18, growth: -.02, life: .5 + rng.next() * .5,
      drag: .1, gravity: 1.5, alpha: .95,
      color: [1, .82, .3], endColor: [.5, .2, .05],
    }),
  });

  // F43 — mar + tubarões (README W4) — veja buildArukheeaSea (mantido)
  const { sharks, sea } = buildArukheeaSea(group, counts, rng);
  // Fase 5 — marcos de identidade NUNCA são cullados (Fase 2.1, item 3):
  // a vitrine vive a 30–80 m, mas o passe de culling a 4 Hz escondia os
  // marcos do anel além de 110 m — a vitrine não pode sumir por culling.
  propagateNoCull(group);
  return {
    counts,
    animators: [
      seaSurge(sea, hazard),                  // Fase 26 — tsunami: o mar SOBE
      sharkPatrol(sharks),                     // F43 — tubarões no mar
      rotorSpin(heliRotor),                    // Fase 5 — rotor do helicóptero
      barrelFlameFlicker(barrelFlame),         // Fase 5 — barril em chamas
      (dt, t) => chimneySmoke.update(dt, t),   // Fase 5 — chaminé fumegando
      (dt, t) => barbwireSparks.update(dt, t), // Fase 5 — cerca em curto
    ],
  };
}

function buildArukheeaSea(group, counts, rng) {
  const sea = new THREE.Mesh(
    new THREE.RingGeometry(190, 360, 48),
    new THREE.MeshStandardMaterial({
      color: '#3d566e', transparent: true, opacity: .82, roughness: .14, metalness: .3,
    }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = .3;
  sea.name = 'arukheea-sea-ring'; // anel centrado na origem — isento do bounds test
  noShadow(sea);
  group.add(sea);
  counts.sea++;
  const finMat = M('#3d4a52', { rough: .35, metal: .1 });
  const sharks = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + .7;
    const r = 208 + rng.next() * 40;   // mar aberto, além da rampa do terreno
    const anchor = { x: Math.cos(a) * r, z: Math.sin(a) * r };
    const shark = new THREE.Group();
    shark.name = 'sharkfin';
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(.04, .5, 1.1, 4), finMat);
    blade.scale.set(1.4, 1, .35); blade.position.y = .4; blade.rotation.x = -.12;
    const back = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), finMat);
    back.scale.set(1.6, .3, .7);
    noShadow(blade); noShadow(back);
    shark.add(blade, back);
    shark.position.set(anchor.x, .3, anchor.z);
    group.add(shark);
    sharks.push({ g: shark, anchor, r: 2.2 + rng.next() * .6, speed: .3 + rng.next() * .2, phase: rng.next() * 6.28 });
    counts.sharks++;
  }
  return { sharks, sea };
}

function sharkPatrol(sharks) {
  return (dt, t) => {
    for (const s of sharks) {
      const a = s.phase + t * s.speed;
      s.g.position.x = s.anchor.x + Math.cos(a) * s.r;
      s.g.position.z = s.anchor.z + Math.sin(a) * s.r;
      s.g.position.y = .3 + Math.sin(t * 1.3 + s.phase) * .05; // ondulação
      s.g.rotation.y = -a;                                     // aponta na tangente do arco
    }
  };
}

// Fase 26 — TSUNAMI (Arukheea, W4): o mar do anel SOBE com o boost (mesma
// gramática da maré de Priadus — a superfície do SurvivalFX sobe até
// submergeBelowY; o anel oceânico dos marcos é o eco visual dela).
function seaSurge(sea, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'tsunami' ? hazard.boost : 0;
    sea.position.y = .3 + Math.sin(t * .8) * .045 + boost * (4 + Math.sin(t * 1.9) * 1);
    if (boost > 0) sea.material.opacity = Math.min(.95, .82 + boost * .13);
  };
}

// Fase 5 — rotor do helicóptero de fuga gira (vitrine da prisão).
function rotorSpin(rotor) {
  return (dt) => { rotor.rotation.y += dt * 9; };
}

// Fase 5 — chama do barril de óleo tremula (emissiva + escala).
function barrelFlameFlicker(flame) {
  const mat = flame.material;
  return (dt, t) => {
    mat.emissiveIntensity = 1.6 * (.85 + Math.sin(t * 11) * .2 + Math.sin(t * 23.7) * .1);
    flame.scale.y = 1 + Math.sin(t * 9.3) * .15;
  };
}

// ---------- entrypoint ----------
const BUILDERS = {
  CIGKV: marksCigkv,       // scenarios.js usa id MAIÚSCULO no mapa-base
  Barburhen: marksBarburhen,
  Priadus: marksPriadus,
  Ckesalth: marksCkesalth,
  Arukheea: marksArukheea,
};

/**
 * Sistema de partículas compartilhado da cena (1 draw call, pool fixo).
 * Recriado por cena; se buildWorldMarks rodar 2× na mesma cena, reutiliza.
 */
function particles(scene) {
  return getSharedParticles(scene);
}

/**
 * Constrói os marcos do mundo p/ o cenário e registra animadores/contagens em
 * scene.userData.worldMarks. Puro visual: anel 205–340 m, sem colisores.
 * Fase 26 — o registro expõe `applyHazard(kind, boost, surfaceY)`: o
 * SurvivalFX abastece a cada frame e os animadores REAGEM (FX dos marcos ×
 * mundos). Estado mutável compartilhado via `hazardState` (fechado nos
 * animadores de cada mundo na criação — zero lookup por frame).
 * @returns {{ id: string, counts: Record<string, number>, animators: Function[], applyHazard: Function, hazardState: object }}
 */
export function buildWorldMarks(scene, layout, scenario) {
  const builder = BUILDERS[scenario.id];
  const registry = { id: scenario.id, counts: {}, animators: [], hazardState: { kind: null, boost: 0, surfaceY: 0 } };
  registry.applyHazard = (kind, boost, surfaceY = 0) => {
    registry.hazardState.kind = kind; registry.hazardState.boost = boost; registry.hazardState.surfaceY = surfaceY;
  };
  scene.userData.worldMarks = registry;
  if (!builder) return registry;                       // cenário sem marcos definidos
  const rng = new SeededRng(`${layout.seed}:${scenario.id}:marks`);
  const group = new THREE.Group();
  group.name = `world-marks:${scenario.id}`;
  const built = builder(group, scene, scenario, rng, registry.hazardState);
  registry.counts = built.counts;
  // Fase 17 — tick do sistema de partículas SEMPRE primeiro (emissores dos
  // marcos escrevem no mesmo frame; update integra depois dos spawns).
  // Fase 26 — ticker idempotente por cena: districts roda ANTES dos marcos em
  // buildScene e pode já ter registrado o tick (nunca 2× — integrar 2×
  // aceleraria o tempo das partículas).
  const system = particles(scene);
  bindParticleTicker(scene, system, registry.animators);
  registry.animators.push(...built.animators);
  scene.add(group);
  return registry;
}
