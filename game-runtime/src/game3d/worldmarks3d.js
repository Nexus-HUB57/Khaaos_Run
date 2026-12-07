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
//   Priadus    — Arquipélago Abissal: lâmina d'água, zigurate antigo, domos de
//                coral, mangues;
//   CKESALTH   — Deserto das Almas Esquecidas: refinaria com pumpjack,
//                resort em ruína no deserto plano, vilarejo beduíno, lagoa
//                de óleo em chamas e areia movediça — heróis DENTRO da arena
//                (grupo 'ckesalth-heroes', Fase 4b) + mesas/colunas/tocha/
//                dunas no anel 205–340 m (gramática original da Fase 16).
//                SEM montanhas e SEM mar (buildMountains retorna p/ Ckesalth;
//                nenhum anel de mar em marksCkesalth).
//   Arukheea   — Singularidade Dimensional: fragmentos flutuantes à deriva,
//                espira astral, pilões nos ANCHORS da gravidade, fendas do vazio.
//
// Tudo determinístico (SeededRng por seed+cenário), instanciado onde repete,
// com ANIMATORS registrados em scene.userData.worldMarks (deriva/flicker) e
// contagens expostas p/ inspeção e2e.
//
// Fase 26 — FX DOS MARCOS × MUNDOS: os marcos REAGEM à sobrevivência do
// próprio mundo (registry.applyHazard — abastecido pelo SurvivalFX a cada
// frame com { kind, boost 0..1, surfaceY }):
//   Priadus  + tsunami  → o ANEL oceânico se agita e sobe (maré de tempestade);
//   Ckesalth + smoke   → a chama da tocha ERUPCIONA (escala/emissiva ×) e os
//                         emissores reais de fagulhas/fumaça disparam; as
//                         chamas da LAGOA de óleo fazem o mesmo (Fase 4b).
//   Arukheea + gravity  → anéis dos pilões GIRAM, cristal da espira e fendas
//                         do vazio INCANDEM;
//   CIGKV    + acid     → beacons dos mastros estroboscopiam (alerta);
//   Barburhen           → sem sobrevivência no cenário — reação nula.
import * as THREE from 'three';
import { SeededRng } from '../shared/rng.js';
import { Emitter, getSharedParticles, bindParticleTicker } from './particles3d.js';
import { frustumPrism } from './prisms3d.js';
import { propagateNoCull } from './cull3d.js'; // Fase 2.1 — marcos heróis nunca são cullados (item 3)

const RING_MIN = 205, RING_MAX = 340;

const M = (color, opts = {}) => new THREE.MeshStandardMaterial({
  color, roughness: opts.rough ?? .85, metalness: opts.metal ?? .08,
  ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 1 } : {}),
});

// posição em anel fora da área jogável, determinística
function ringSpot(rng, angleJitter = 1.4) {
  const a = rng.next() * Math.PI * 2 + angleJitter;
  const r = RING_MIN + rng.next() * (RING_MAX - RING_MIN);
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
  const concrete = M('#8d8a80', { rough: .92 });
  const wood = M('#6e5433');
  const steel = M('#4c4f55', { metal: .6, rough: .45 });
  const counts = { watchtowers: 0, targets: 0, masts: 0, armoryRing: 0, holowall: 0, officerHouses: 0, dirtRoad: 0, mudPatches: 0, puddles: 0, vitrineRing: 0, vitrineHolowall: 0, vitrineHouses: 0, vitrineRoad: 0, vitrineMudPatches: 0, vitrinePuddles: 0 };
  // Fase 2 (P1) — PÁTIO DE ARMAMENTO: anel de energia CIANO (#00E5FF), a
  // assinatura do CIGKV. Anel no horizonte (r ≥ 190 m, fora da área jogável),
  // visível como marco nomeável sem HUD.
  // Fase 2.1 (item 3): o anel era um toro DEITADO no chão (rotation.x = π/2,
  // y = 1.4) — visto de perfil a partir do solo, é uma linha invisível. Agora
  // fica EM PÉ, como um portal no horizonte (centro a y = 10: base no chão,
  // topo a 20 m), de frente para o centro da arena — legível a 100 m, como
  // exige a bíblia P1.
  const armorySpot = ringSpot(rng);
  const armoryMat = M('#00E5FF', { emissive: '#00E5FF', ei: 1.4, rough: .3, metal: .2 });
  const armoryRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 8, 40), armoryMat);
  armoryRing.name = 'cigkv-armory-ring';
  armoryRing.position.set(armorySpot.x, 10, armorySpot.z);
  armoryRing.rotation.y = Math.atan2(-armorySpot.x, -armorySpot.z);
  group.add(armoryRing);
  counts.armoryRing++;
  // Fase 2 (P1) — HOLOWALL: parede holográfica ciano com stats, translúcida,
  // voltada para o centro da arena. Pulsa (animador abaixo).
  const holoSpot = ringSpot(rng);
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
    const s = ringSpot(rng);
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
  const roadSpot = ringSpot(rng);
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
  // os marcos do anel (r 205–340 m) EXISTEM mas são invisíveis no jogo —
  // a 290 m do spawn, em média, com 43% de névoa e 1,2° de tamanho angular
  // (casas), só ~40% deles cai no frustum do olhar inicial. A vitrine é a
  // SEGUNDA INSTÂNCIA dos mesmos marcos, FIXA e DENTRO da área jogável, no
  // corredor livre entre a estação e o centro (spawn (0,150) → centro):
  // anel-portal a 76 m, holowall a 64 m, 3 casas pastéis a ~58 m, rua de
  // terra com poças a ~59 m — todos ≤100 m do spawn, de frente para ele,
  // com névoa <4% e tamanho angular 5–15°. Os marcos do anel NÃO saem
  // (regra dura: marco nunca sai do cenário para ganhar FPS) — a vitrine
  // SOMA, não substitui. Posições FIXAS (zero rng — os marcos do anel
  // mantêm as mesmas posições determinísticas de antes); sem colliders,
  // como todo marco deste arquivo; materiais reutilizados (anel/holowall/
  // pastéis/madeira/lama/poça — nenhuma textura nova, +15 meshes).
  // Folga verificada em 200 seeds: nenhuma estrutura alta (h > 6 m) invade
  // a vitrine; o corredor estação→centro é livre de estruturas.
  const VITRINE_SPAWN = { x: 0, z: 150 }; // SCENARIOS.CIGKV.playerSpawn
  const faceSpawn = (x, z) => Math.atan2(VITRINE_SPAWN.x - x, VITRINE_SPAWN.z - z);
  const vitrineRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 8, 40), armoryMat);
  vitrineRing.name = 'cigkv-vitrine-ring';
  vitrineRing.position.set(-25, 10, 76);
  vitrineRing.rotation.y = faceSpawn(-25, 76);
  group.add(vitrineRing);
  counts.vitrineRing++;
  const vitrineHolo = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), holoMat);
  vitrineHolo.name = 'cigkv-vitrine-holowall';
  vitrineHolo.position.set(-2, 3.5, 86);
  vitrineHolo.rotation.y = faceSpawn(-2, 86);
  group.add(vitrineHolo);
  counts.vitrineHolowall++;
  for (let i = 0; i < 3; i++) {
    const house = new THREE.Group();
    house.name = 'cigkv-vitrine-officer-house';
    const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 4), M(officerPastels[i], { rough: .92 }));
    body.position.set(0, 1.5, 0);
    const roof = new THREE.Mesh(frustumPrism({ wB: 5.4, wT: 1, lB: 4.4, lT: 1, h: 1.6 }), officerWood);
    roof.position.set(0, 3.8, 0);
    if (i === 2) roof.rotation.z = .12; // ruína: telhado tombado (igual ao anel)
    house.add(body, roof);
    house.position.set([-39, -25, -11][i], 0, [94, 96, 94][i]);
    group.add(house);
    counts.vitrineHouses++;
  }
  const vitrineRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 9), dirtRoadMat);
  vitrineRoad.name = 'cigkv-vitrine-dirt-road';
  vitrineRoad.position.set(-25, 0.06, 106);
  group.add(vitrineRoad);
  counts.vitrineRoad++;
  for (let i = 0; i < 4; i++) {
    const mud = new THREE.Mesh(new THREE.CircleGeometry([3.6, 4.4, 3.2, 4.0][i], 20), mudMat);
    mud.name = 'cigkv-vitrine-mud-patch';
    mud.rotation.x = -Math.PI / 2;
    mud.position.set(-25 + [-20, -7, 6, 19][i], 0.14, 106 + [-2, 2.5, -1.5, 1][i]);
    group.add(mud);
    counts.vitrineMudPatches++;
  }
  for (let i = 0; i < 5; i++) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry([1.8, 2.2, 1.5, 2.4, 1.7][i], 20), puddleMat);
    puddle.name = 'cigkv-vitrine-puddle';
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(-25 + [-22, -11, 0, 11, 22][i], 0.16, 106 + [2, -2.5, 1.5, -1, 2.5][i]);
    group.add(puddle);
    counts.vitrinePuddles++;
  }
  // torres de vigia no anel
  for (let i = 0; i < 4; i++) {
    const s = ringSpot(rng);
    tower(group, concrete, s.x, s.z, 8 + rng.next() * 3);
    counts.watchtowers++;
  }
  // raia de tiro: alvos prancha com anel emissivo (face p/ a arena)
  const targetMat = M('#d8d2c4', { rough: .9 });
  const ringMat = M('#c8ff3d', { emissive: '#c8ff3d', ei: .9 });
  for (let i = 0; i < 6; i++) {
    const s = ringSpot(rng);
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
    const s = ringSpot(rng);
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
  // além de 110 m — da estação, os marcos (r 205–340 m) existiam no grafo
  // mas eram invisíveis em jogo. O culling é para props anônimos, não para
  // a identidade do mundo. Posições mantidas em r ≥ 190 m (fora da área).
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

// ---------- Barburhen — Protótipo do Setor Industrial ----------
function marksBarburhen(group, scene, scenario, rng, hazard) { // sem sobrevivência no cenário — reação nula
  const concrete = M('#9aa7ae', { rough: .9 });
  const steel = M('#5d666d', { metal: .65, rough: .42 });
  const rust = M('#7a4a2b', { metal: .4, rough: .7 });
  const counts = { coolingTowers: 0, smokestacks: 0, pipeBridges: 0 };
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
  return { counts, animators: emitters.map((e) => (dt, t) => e.update(dt, t)) };
}

// ---------- Priadus — Arquipélago Abissal ----------
function marksPriadus(group, scene, scenario, rng, hazard) {
  const counts = { waterPlane: 0, temple: 0, coralDomes: 0, mangroves: 0 };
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
  return { counts, animators: [waterShimmer(water, hazard)] };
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
  // só como dressing (tent: 2) e ringFinal chamado 'Vila Sombria' em vez
  // de 'Vilarejo dos Beduínos'. Os marcos do anel (mesas/colunas/tocha/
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
  for (const [fx, fy, fz] of [[-3, 1.8, 1], [2.5, 1.6, -2], [.5, 2, 3.5]]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.2, 8), lagoonFlameMat);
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

// ---------- Arukheea — Singularidade Dimensional ----------
function marksArukheea(group, scene, scenario, rng, hazard) {
  const counts = { fragments: 0, spires: 0, anchorPylons: 0, rifts: 0, sea: 0, sharks: 0 };
  const rockMat = M('#42505e', { rough: .8, metal: .2 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: '#7fd8e8', emissive: '#3ba8c8', emissiveIntensity: .9, roughness: .25, metalness: .4 });
  // fragmentos flutuantes à deriva (icosaedros irregulares)
  const fragGeo = new THREE.IcosahedronGeometry(1, 0);
  const N = 14;
  const frags = new THREE.InstancedMesh(fragGeo, rockMat, N);
  const dummy = new THREE.Object3D();
  const drifters = [];
  for (let i = 0; i < N; i++) {
    const s = ringSpot(rng, 2.1);
    const y = 26 + rng.next() * 58;
    const sc = 3 + rng.next() * 7;
    dummy.position.set(s.x, y, s.z);
    dummy.scale.set(sc, sc * (.5 + rng.next() * .5), sc * (.6 + rng.next() * .5));
    dummy.rotation.set(rng.next() * Math.PI, rng.next() * Math.PI, rng.next() * Math.PI);
    dummy.updateMatrix();
    frags.setMatrixAt(i, dummy.matrix);
    drifters.push({ x: s.x, z: s.z, baseY: y, phase: rng.next() * Math.PI * 2, amp: .8 + rng.next() * 1.4 });
    counts.fragments++;
  }
  frags.instanceMatrix.needsUpdate = true;
  group.add(frags);
  // espira astral (cristal alongado) + base
  const sp = ringSpot(rng);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 26, 6), crystalMat);
  spire.position.set(sp.x, 13, sp.z);
  const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 2.2, 8), rockMat);
  spireBase.position.set(sp.x, 1.1, sp.z);
  group.add(spire, spireBase);
  counts.spires++;
  // pilões nos ANCHORS canônicos da gravidade (dados do cenário — mesma posição
  // da sim; DENTRO da arena por design, por isso o grupo próprio p/ o bounds
  // test). Fase 42 — a ANOMALIA migrou p/ o Pulso do CIGKV, mas os pilões
  // seguem como arquitetura quântica da prisão (posição canônica congelada).
  const pylonRings = [];
  const anchors = scenario.survival?.anchors ?? [
    { id: 'NEXUS', x: 0, z: 0 }, { id: 'NORTH', x: 0, z: -95 },
    { id: 'EAST', x: 95, z: 0 }, { id: 'WEST', x: -95, z: 0 },
  ];
  if (anchors.length) {
    const pylonGroup = new THREE.Group();
    pylonGroup.name = 'anchor-pylons';
    for (const a of anchors) {
      const pylon = new THREE.Group();
      pylon.position.set(a.x, 0, a.z);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.3, 7, 8), rockMat);
      pillar.position.y = 3.5;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, .16, 8, 24), crystalMat);
      ring.position.y = 8.2;
      ring.rotation.x = Math.PI / 2;
      pylon.add(pillar, ring);
      pylonGroup.add(pylon);
      pylonRings.push(ring);
      counts.anchorPylons++;
    }
    group.add(pylonGroup);
  }
  // fendas do vazio (planos emissivos verticais pulsantes) + motos de vazio
  const riftMats = [];
  const riftEmitters = [];
  for (let i = 0; i < 4; i++) {
    const s = ringSpot(rng, 3.3);
    const riftY = 14 + rng.next() * 10;
    const riftH = 10 + rng.next() * 8;
    const mat = new THREE.MeshBasicMaterial({ color: '#9be8ff', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false });
    const rift = new THREE.Mesh(new THREE.PlaneGeometry(.8, riftH), mat);
    rift.position.set(s.x, riftY, s.z);
    rift.rotation.y = rng.next() * Math.PI;
    rift.name = 'void-rift'; // Fase 26 — identificação p/ inspeção e2e (raios de luz são PlaneGeometry idêntico)
    group.add(rift);
    riftMats.push(mat);
    counts.rifts++;
    // Fase 17 — motos do vazio escapando da fenda (partículas reais)
    riftEmitters.push(new Emitter(particles(scene), {
      origin: { x: s.x, y: riftY, z: s.z },
      rate: 1.2,
      params: () => ({
        dx: (rng.next() - .5) * .8, dy: (rng.next() - .5) * riftH * .8, dz: (rng.next() - .5) * .8,
        vx: (rng.next() - .5) * .6, vy: .8 + rng.next() * 1.2, vz: (rng.next() - .5) * .6,
        size: .35 + rng.next() * .45, growth: 0, life: 4 + rng.next() * 3,
        drag: .1, gravity: -0.6, alpha: .75,
        color: [.61, .91, 1], endColor: [.24, .66, .78],
      }),
    }));
  }
  // F43 — mar + tubarões (README W4) — veja buildArukheeaSea
  const sharks = buildArukheeaSea(group, counts, rng);
  return {
    counts,
    animators: [
      fragmentDrift(frags, drifters),
      riftPulse(riftMats, hazard),
      pylonAwakening(pylonRings, crystalMat, hazard), // Fase 26 — giro + incandescência
      sharkPatrol(sharks),                            // F43 — tubarões no mar
      ...riftEmitters.map((e) => (dt, t) => e.update(dt, t)),
    ],
  };
}

// Fase 43 — MAR DE ARUKHEEA (README W4: "Ilha isolada... tubarões"): anel
// oceânico cinza-astral (mesma gramática do arquipélago de Priadus — a arena
// permanece seca, gameplay intacto) e TUBARÕES patrulhando em arco fechado —
// fauna SEM IA: caminho analítico por t, determinístico, fora da área jogável.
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
  return sharks;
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

// Fase 26 — anomalia KHAOS (Arukheea): os pilões ACORDAM — anéis giram 6×
// mais rápido e o cristal (espira + anéis, mesmo material) incandesce.
function pylonAwakening(rings, crystalMat, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'gravity' ? hazard.boost : 0;
    for (let i = 0; i < rings.length; i++) {
      rings[i].rotation.z += dt * (.5 + boost * 2.6) * (i % 2 ? -1 : 1);
    }
    crystalMat.emissiveIntensity = .9 * (1 + boost * 1.6);
  };
}

function fragmentDrift(inst, drifters) {
  const dummy = new THREE.Object3D();
  return (dt, t) => {
    for (let i = 0; i < drifters.length; i++) {
      const d = drifters[i];
      inst.getMatrixAt(i, dummy.matrix);
      dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
      dummy.position.y = d.baseY + Math.sin(t * .5 + d.phase) * d.amp;
      dummy.rotation.y += dt * .05;
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  };
}

// Fase 26 — fendas incandecem com a anomalia (opacidade ↑ com o boost)
function riftPulse(mats, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'gravity' ? hazard.boost : 0;
    for (let i = 0; i < mats.length; i++) {
      mats[i].opacity = Math.min(1, (.4 + Math.sin(t * 1.7 + i * 2.1) * .22) * (1 + boost * .8));
    }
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
