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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SeededRng } from '../shared/rng.js';
import {
  weatheredFamily, weatheredTint, weatheredVariantIndex, scaleBoxUVs, ghostWallMaterial,
  surfaceGrainTexture,
  mudMaterial, puddleMaterial, dirtRoadMaterial, crateTexture,
  camoMaterial, crackedGlassMaterial,
  signageAtlasTexture, holoStatsTexture, signTexture,
  priadusPbrMaterial,
} from './textures3d.js';
import { CIGKV_ARMORY_HUB_PLAN } from './layout3d.js'; // F1 — plano puro do Hub/sinalização (pack-02: sem ciclo)
import { Emitter, getSharedParticles, bindParticleTicker } from './particles3d.js';
import { ambientTideY } from './hazards3d.js'; // Passo 3 — maré ambiente de Arukheea
import { frustumPrism } from './prisms3d.js';
import { propagateNoCull } from './cull3d.js'; // Fase 2.1 — marcos heróis nunca são cullados (item 3)
import { linearScaleFor } from './safeZone.js'; // Fase 12 — escala do mundo
import { CIGKV_OFFICER_VILLAGE_PLAN, cigkvVillagePoint } from './officerVillagePlan.js'; // F5 — rua da vila dos oficiais (plano puro, mesmo pack)
import { buildCigkvTrenches } from './trenches3d.js'; // Frente B — trincheiras do CIGKV (builder próprio, mesmo pack)
import { krBannerMaterial, krFlagMaterial } from './krLogoFlag3d.js'; // Frente A — logo oficial KR no estandarte da vitrine
import { applyForgedApache } from './assets3d.js'; // Apache forjado (Forge #32) substitui a bolha do heliporto
import { createFlame } from './flame3d.js'; // chama procedural — cone emissivo liso lia Roblox (Lucas 2026-12-29)
import { CIGKV_TRAINING_GROUND_PLAN, trainingTargets } from './trainingGroundPlan.js'; // Frente C — campo de treinamento do Proving Grounds (plano puro, mesmo pack)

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
function tower(group, mats, x, z, h = 9) {
  const legs = new THREE.Group();
  legs.name = 'cigkv-watchtower'; // marco nomeável do contrato de legibilidade
  const concrete = mats?.concrete ?? mats;
  const steel = mats?.steel ?? mats;
  const roofMat = mats?.roof ?? mats;
  const glass = mats?.glass ?? mats;
  const parts = new Map();
  const add = (mat, geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo);
  };
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    add(steel, new THREE.BoxGeometry(.28, h, .28), lx * 1.1, h / 2, lz * 1.1, lz * .08, 0, -lx * .08);
  }
  // contraventamento em X nas 4 faces + plataforma: silhueta de torre real
  for (const face of [0, 1, 2, 3]) {
    const a = face * Math.PI / 2;
    const fx = Math.sin(a) * 1.1, fz = Math.cos(a) * 1.1;
    for (const dir of [-1, 1]) {
      // plano cruzado (F5, financiamento de tris): mesma silhueta a
      // distância de marco, 4 tris em vez de 12 por contraventamento
      add(steel, new THREE.PlaneGeometry(.11, h * .72),
        fx, h * .42, fz, Math.cos(a) * dir * .24, a, -Math.sin(a) * dir * .24);
      add(steel, new THREE.PlaneGeometry(.11, h * .72),
        fx, h * .42, fz, Math.cos(a) * dir * .24, a + Math.PI, -Math.sin(a) * dir * .24);
    }
  }
  add(concrete, new THREE.BoxGeometry(3.5, .28, 3.5), 0, h + .05, 0);
  const cabinGeo = new THREE.BoxGeometry(3, 2, 3);
  scaleBoxUVs(cabinGeo, 3, 2, 3, 6, { fullVertical: true });
  add(concrete, cabinGeo, 0, h + 1.18, 0);
  // faixa de vidro da cabine (4 faces) + moldura inferior
  for (const [px, pz, ry] of [[0, 1.52, 0], [0, -1.52, Math.PI], [1.52, 0, Math.PI / 2], [-1.52, 0, -Math.PI / 2]]) {
    add(glass, new THREE.PlaneGeometry(2.35, .78), px, h + 1.52, pz, 0, ry, 0);
    add(steel, new THREE.BoxGeometry(2.5, .1, .08), px, h + 1.08, pz, 0, ry, 0);
  }
  add(roofMat, frustumPrism({ wB: 3.5, wT: .45, lB: 3.5, lT: .45, h: 1.4 }), 0, h + 2.18, 0); // base do prisma no topo da cabine
  for (const [mat, geos] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    legs.add(mesh);
    for (const g of geos) g.dispose();
  }
  legs.position.set(x, 0, z);
  group.add(legs);
  return legs;
}

// ---------- CIGKV — Campo de Instrução ----------
function marksCigkv(group, scene, scenario, rng, hazard, dressingFactor = 1, quality = {}) {
  // Fase 12: todos os marcos do anel do CIGKV escalam ×√5 com o mundo.
  const S = linearScaleFor(scenario.id);
  // CIGKV REALISMO (veredito Lucas: "meio Roblox"): os marcos do primeiro
  // quadro eram o único builder sem a gramática weathered/PBR de Barburhen
  // — cor sólida em caixa. Agora famílias semeadas por tier (painted p/
  // casas pastel, concrete/metal/canvas/wood p/ militar), variantes por
  // construção e detalhe fundido por material (relevo sem explodir draw
  // calls). Posições/tamanhos/contagens do #510 intactos.
  const w = quality.weathering ?? { size: 256, variants: 4, featureScale: 1 };
  const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
    kind, base, size: w.size, variants: w.variants, repeatX,
    featureScale: w.featureScale, seedPrefix: 'cigkv', ...extra,
  });
  const paintedFam = fam('painted', '#e8e2d4', 1, { rough: .92 });
  const concreteFam = fam('concrete', '#8d8a84', 1);
  const metalFam = fam('metal', '#b0aca6', 1.8, { rough: .66, metal: .3 });
  const canvasFam = fam('canvas', '#8a8a72', 1.6, { rough: .96 });
  const woodFam = fam('wood', '#e2d8c8', 1.4, { rough: .95 });
  const concrete = weatheredTint(concreteFam[0], '#b8b2a4');
  const wood = weatheredTint(woodFam[0], '#8a6a48');
  const steel = weatheredTint(metalFam[1], '#62666c', { rough: .58, metal: .42 });
  const glassDay = (() => {
    const m = crackedGlassMaterial().clone();
    m.color = new THREE.Color('#a9c2ce'); m.roughness = .34; m.metalness = .06;
    m.envMapIntensity = .9;
    return m;
  })();
  const officerPastels = ['#D9C7A8', '#C9D4C5', '#B85C4A'];
  const houseMats = officerPastels.map((color) =>
    paintedFam.map((m) => weatheredTint(m, color)));
  const roofMats = woodFam.map((m) => weatheredTint(m, '#7d5c3c'));
  const foundationMat = weatheredTint(concreteFam[2], '#8f8a80');
  const trimMat = weatheredTint(woodFam[1 % woodFam.length], '#5d4630');
  const doorMat = weatheredTint(metalFam[0], '#4a5548', { rough: .74, metal: .24 });
  const chimneyMat = weatheredTint(concreteFam[3 % concreteFam.length], '#9a6a54');
  // detalhe fundido por material: relevo de verdade, ~5 meshes por casa
  const mergedParts = (host, parts) => {
    for (const [mat, geos] of parts) {
      if (!geos.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      host.add(mesh);
      for (const g of geos) g.dispose();
    }
  };
  const partAdder = (parts) => (mat, geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(m);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(geo);
  };
  const officerHouse = (colorIdx, variantSeed, { ruin = false, detail = true } = {}) => {
    const house = new THREE.Group();
    const variant = weatheredVariantIndex(`house:${variantSeed}`, paintedFam.length);
    const parts = new Map();
    const add = partAdder(parts);
    const bodyGeo = new THREE.BoxGeometry(5, 3, 4);
    scaleBoxUVs(bodyGeo, 5, 3, 4, 6, { fullVertical: true });
    add(houseMats[colorIdx][variant], bodyGeo, 0, 1.5, 0);
    // fundação + soleira: a casa assenta na lama, não flutua sobre ela
    add(foundationMat, new THREE.BoxGeometry(5.34, .44, 4.34), 0, .22, 0);
    add(foundationMat, new THREE.BoxGeometry(1.5, .16, .72), 0, .08, 2.42);
    add(foundationMat, new THREE.BoxGeometry(1.8, .1, .42), 0, .03, 2.82);
    // telhado de madeira velha + cumeeira + beirais
    const roofGeo = frustumPrism({ wB: 5.5, wT: 1.05, lB: 4.5, lT: 1.05, h: 1.6 });
    add(roofMats[variant % roofMats.length], roofGeo, 0, 3.0, 0, 0, 0, ruin ? .1 : 0); // base no topo do corpo (frustumPrism: base y=0)
    add(trimMat, new THREE.BoxGeometry(1.28, .16, 1.28), 0, 4.66, 0, 0, 0, ruin ? .1 : 0);
    // beirais como planos cruzados (F5: financiamento de tris da rua da
    // vila — mesma linha de sombra, 4 tris em vez de 12 por beiral)
    add(trimMat, new THREE.PlaneGeometry(5.56, .18), 0, 3.04, 2.2);
    add(trimMat, new THREE.PlaneGeometry(5.56, .18), 0, 3.04, 2.2, 0, Math.PI);
    add(trimMat, new THREE.PlaneGeometry(5.56, .18), 0, 3.04, -2.2);
    add(trimMat, new THREE.PlaneGeometry(5.56, .18), 0, 3.04, -2.2, 0, Math.PI);
    if (detail) {
      add(trimMat, new THREE.BoxGeometry(.18, .13, 4.56), 2.7, 3.04, 0);
      add(trimMat, new THREE.BoxGeometry(.18, .13, 4.56), -2.7, 3.04, 0);
    }
    // janelas frontais com caixilho, vidro de dia, peitoril e veneziana
    for (const wx of [-1.5, 1.5]) {
      add(trimMat, new THREE.BoxGeometry(.86, 1.02, .1), wx, 1.72, 2.03);
      add(glassDay, new THREE.PlaneGeometry(.68, .84), wx, 1.72, 2.09); // F5: vidro plano
      if (detail) add(trimMat, new THREE.BoxGeometry(.07, .84, .06), wx, 1.72, 2.12);
      add(foundationMat, new THREE.BoxGeometry(1.02, .1, .2), wx, 1.16, 2.08);
      if (detail) {
        add(trimMat, new THREE.BoxGeometry(.34, .98, .05), wx - .64, 1.72, 2.04, 0, .1, ruin ? .08 : .02);
        add(trimMat, new THREE.BoxGeometry(.34, .98, .05), wx + .64, 1.72, 2.04, 0, -.1, ruin ? -.14 : -.02);
      }
    }
    // janela lateral + porta militar com moldura e maçaneta
    add(trimMat, new THREE.BoxGeometry(.1, .92, .8), 2.53, 1.72, -.7);
    add(glassDay, new THREE.PlaneGeometry(.62, .74), 2.59, 1.72, -.7, 0, Math.PI / 2); // F5: vidro plano
    add(trimMat, new THREE.BoxGeometry(1.08, 2.22, .12), 0, 1.11, 2.03);
    add(trimMat, new THREE.PlaneGeometry(.9, 2.06), 0, 1.03, 2.1, 0, ruin ? .16 : 0, 0); // F5: porta plana
    add(trimMat, new THREE.BoxGeometry(.09, .09, .09), .32, 1.02, 2.17);
    // chaminé de tijolo gasto (tombada na ruína)
    add(chimneyMat, new THREE.BoxGeometry(.46, 1.05, .46), -1.55, 4.35, -.85, 0, 0, ruin ? .14 : .03);
    add(foundationMat, new THREE.BoxGeometry(.6, .14, .6), -1.55, 4.92, -.85, 0, 0, ruin ? .14 : .03);
    mergedParts(house, parts);
    return house;
  };
  // lama/poças instanciadas com elipse/rotação variadas (1 draw call cada)
  const mudSpots = [], puddleSpots = [];
  const addGroundDiscs = () => {
    const dummy = new THREE.Object3D();
    const build = (spots, mat, name) => {
      if (!spots.length) return;
      const im = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8), mat, spots.length); // F5: 8 seg financia tris, silhueta igual
      im.name = name;
      spots.forEach((sp, i) => {
        dummy.position.set(sp.x, sp.y, sp.z);
        dummy.rotation.set(-Math.PI / 2, 0, sp.rot);
        dummy.scale.set(sp.rx, sp.rz, 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.receiveShadow = true;
      im.renderOrder = 1;
      group.add(im);
    };
    build(mudSpots, mudMaterial(2), 'cigkv-mud-patch');
    build(puddleSpots, puddleMaterial(), 'cigkv-puddle');
  };
  const counts = { watchtowers: 0, targets: 0, masts: 0, armoryRing: 0, holowall: 0, officerHouses: 0, dirtRoad: 0, mudPatches: 0, puddles: 0, vitrineRing: 0, vitrineHolowall: 0, vitrineHouses: 0, vitrineRoad: 0, vitrineMudPatches: 0, vitrinePuddles: 0, vitrineRingCross: 0, vitrineHolowallCross: 0, commandTower: 0, commandTowerHolo: 0, commandTowerRing: 0, foregroundRoad: 0, foregroundHouses: 0, foregroundTents: 0, foregroundMasts: 0, foregroundBarriers: 0, foregroundCrates: 0, foregroundMudPatches: 0, foregroundPuddles: 0, armoryHub: 0, hubHoloPanels: 0, hubSign: 0, khaaosVilleArch: 0, sectorSigns: 0, perimeterSigns: 0, trainingGround: 0, trainingTargets: 0, trainingLanes: 0 };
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
  const armoryRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 6, 32), armoryMat);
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
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng, 1.4, S); // Fase 12 — casas distantes escalam com o mundo (anel 458–760 m no CIGKV)
    const house = officerHouse(i, `ring:${i}`, { ruin: i === 2, detail: dressingFactor > .7 });
    house.name = 'cigkv-officer-house';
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
  const dirtRoadMat = dirtRoadMaterial([1, 6]);
  const dirtRoadMatH = (() => { // rua horizontal: sulcos ao longo do eixo X
    const m = dirtRoadMaterial([6, 1]).clone();
    for (const key of ['map', 'normalMap']) {
      m[key] = m[key].clone();
      m[key].center.set(.5, .5);
      m[key].rotation = Math.PI / 2;
      m[key].needsUpdate = true;
    }
    return m;
  })();
  const dirtRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 9), dirtRoadMatH);
  dirtRoad.name = 'cigkv-dirt-road';
  dirtRoad.position.set(roadSpot.x, 0.06, roadSpot.z);
  dirtRoad.rotation.y = roadAngle;
  group.add(dirtRoad);
  counts.dirtRoad++;
  for (let i = 0; i < 4; i++) {
    const along = -20 + i * 13 + (rng.next() - .5) * 4;
    const lat = (rng.next() - .5) * 5;
    const r = 3.2 + rng.next() * 1.6;
    mudSpots.push({
      x: roadSpot.x + along * dirX + lat * latX, y: .14,
      z: roadSpot.z + along * dirZ + lat * latZ,
      rx: r, rz: r * (.62 + rng.next() * .3), rot: rng.next() * Math.PI,
    });
    counts.mudPatches++;
  }
  for (let i = 0; i < 5; i++) {
    const along = -22 + i * 11 + (rng.next() - .5) * 4;
    const lat = (rng.next() - .5) * 5;
    const r = 1.4 + rng.next() * 1.1;
    puddleSpots.push({
      x: roadSpot.x + along * dirX + lat * latX, y: .16,
      z: roadSpot.z + along * dirZ + lat * latZ,
      rx: r, rz: r * (.58 + rng.next() * .3), rot: rng.next() * Math.PI,
    });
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
  const vitrineRing = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 6, 32), armoryMat);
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
  const vitrineRingCross = new THREE.Mesh(new THREE.TorusGeometry(10, .55, 6, 32), armoryMat);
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
    const house = officerHouse(i, `vitrine:${i}`, { ruin: i === 2, detail: dressingFactor > .7 });
    house.name = 'cigkv-vitrine-officer-house';
    house.position.set([-39, -25, -11][i], 0, VITRINE_SPAWN.z + [-56, -54, -56][i]);
    house.rotation.y = faceSpawn(house.position.x, house.position.z);
    group.add(house);
    counts.vitrineHouses++;
  }
  const vitrineRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.12, 9), dirtRoadMatH);
  vitrineRoad.name = 'cigkv-vitrine-dirt-road';
  vitrineRoad.position.set(-25, 0.06, VITRINE_SPAWN.z - 44);
  group.add(vitrineRoad);
  counts.vitrineRoad++;
  for (let i = 0; i < 4; i++) {
    const r = [3.6, 4.4, 3.2, 4.0][i];
    mudSpots.push({
      x: -25 + [-20, -7, 6, 19][i], y: .14,
      z: VITRINE_SPAWN.z - 44 + [-2, 2.5, -1.5, 1][i],
      rx: r, rz: r * [.68, .6, .74, .64][i], rot: i * .83,
    });
    counts.vitrineMudPatches++;
  }
  for (let i = 0; i < 5; i++) {
    const r = [1.8, 2.2, 1.5, 2.4, 1.7][i];
    puddleSpots.push({
      x: -25 + [-22, -11, 0, 11, 22][i], y: .16,
      z: VITRINE_SPAWN.z - 44 + [2, -2.5, 1.5, -1, 2.5][i],
      rx: r, rz: r * [.62, .7, .58, .66, .6][i], rot: i * 1.17,
    });
    counts.vitrinePuddles++;
  }
  // TORRE DE COMANDO HOLOGRÁFICA (Central Core, POI tier-3 canônico do
  // CIGKV) — correção do gate visual (2026-12-13): a posição anterior
  // (x=+20, 55 m à frente do spawn canônico) passava no frustum do spawn,
  // mas do SLOT REAL de desembarque ficava a 45,0 m e 20,8° fora do eixo,
  // fina demais para ser reconhecida em retrato. A torre agora fica a
  // 50 m à frente e só +8 m laterais do corredor spawn→centro: do slot
  // padrão (4,6, 322,3) são ~37,5 m e ~5° fora do eixo. A massa também
  // cresce com a MESMA gramática própria (pernas mais abertas/grossas,
  // núcleo central, colares, cabine/telhado/holo/anel mais largos), sem
  // asset externo e sem remover nenhum marco. O critério executável é
  // cigkv-primeiro-quadro.test.js: slot + TPS + retrato + raycast com
  // estação Zu e trem em dwell (frustum ≠ visibilidade).
  const CMD = { x: 8, z: VITRINE_SPAWN.z - 50 };
  const cmdTower = new THREE.Group();
  cmdTower.name = 'cigkv-vitrine-command-tower';
  const cmdH = 12;
  {
    // CIGKV REALISMO: mesma massa/posição do #510, superfície e relevo de
    // torre real — concreto/metal envelhecidos, contraventamento, escada,
    // plataforma, cabine com faixa de vidro e porta. Detalhe fundido por
    // material (menos meshes que a versão chapada).
    const parts = new Map();
    const add = partAdder(parts);
    const cabinMat = weatheredTint(paintedFam[1 % paintedFam.length], '#cfc4ae');
    const roofMat = weatheredTint(metalFam[3 % metalFam.length], '#5d666d', { rough: .68, metal: .34 });
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      add(concrete, new THREE.BoxGeometry(.48, cmdH, .48), lx * 2.3, cmdH / 2, lz * 2.3, lz * .08, 0, -lx * .08);
      add(foundationMat, new THREE.BoxGeometry(1.05, .5, 1.05), lx * 2.42, .25, lz * 2.42);
    }
    const coreGeo = new THREE.BoxGeometry(2.4, cmdH, 2.4);
    scaleBoxUVs(coreGeo, 2.4, cmdH, 2.4);
    add(steel, coreGeo, 0, cmdH / 2, 0);
    // contraventamento entre pernas (X nas 4 faces, 2 andares)
    for (const face of [0, 1, 2, 3]) {
      const a = face * Math.PI / 2;
      const fx = Math.sin(a) * 2.3, fz = Math.cos(a) * 2.3;
      for (const cy of [3.1, 7.6]) {
        for (const dir of [-1, 1]) {
          add(steel, new THREE.BoxGeometry(.13, 5.4, .13), fx, cy, fz,
            Math.cos(a) * dir * .62, a, -Math.sin(a) * dir * .62);
        }
      }
    }
    for (const collarY of [4, 8.5]) {
      const collarGeo = new THREE.BoxGeometry(4.6, .5, 4.6);
      scaleBoxUVs(collarGeo, 4.6, .5, 4.6, 6, { fullVertical: true });
      add(concrete, collarGeo, 0, collarY, 0);
    }
    // escada de manutenção no núcleo (trilhos + degraus fundidos)
    add(steel, new THREE.BoxGeometry(.07, 10.6, .07), -.42, 5.6, 1.28);
    add(steel, new THREE.BoxGeometry(.07, 10.6, .07), .42, 5.6, 1.28);
    for (let i = 0; i < 16; i++) {
      add(steel, new THREE.BoxGeometry(.84, .055, .055), 0, .8 + i * .62, 1.28);
    }
    // plataforma + guarda-corpo sob a cabine
    add(concrete, new THREE.BoxGeometry(6.1, .3, 6.1), 0, cmdH - .12, 0);
    for (const [px, pz, ry] of [[0, 2.98, 0], [0, -2.98, 0], [2.98, 0, Math.PI / 2], [-2.98, 0, Math.PI / 2]]) {
      add(steel, new THREE.BoxGeometry(6.0, .07, .07), px, cmdH + .78, pz, 0, ry, 0);
      add(steel, new THREE.BoxGeometry(6.0, .06, .06), px, cmdH + .42, pz, 0, ry, 0);
    }
    const cabinGeo = new THREE.BoxGeometry(6.8, 3.2, 6.8);
    scaleBoxUVs(cabinGeo, 6.8, 3.2, 6.8, 6, { fullVertical: true });
    add(cabinMat, cabinGeo, 0, cmdH + 1.6, 0);
    // faixa de vidro + montantes nas 4 faces, porta e respiros
    for (const [px, pz, ry] of [[0, 3.42, 0], [0, -3.42, Math.PI], [3.42, 0, Math.PI / 2], [-3.42, 0, -Math.PI / 2]]) {
      add(glassDay, new THREE.BoxGeometry(5.5, 1.05, .06), px, cmdH + 2.18, pz, 0, ry, 0);
      add(steel, new THREE.BoxGeometry(5.7, .12, .09), px, cmdH + 1.6, pz, 0, ry, 0);
      for (const mx of [-1.85, 0, 1.85]) {
        const ox = Math.cos(ry) * mx, oz = -Math.sin(ry) * mx;
        add(steel, new THREE.BoxGeometry(.09, 1.05, .08), px + ox, cmdH + 2.18, pz + oz, 0, ry, 0);
      }
    }
    add(doorMat, new THREE.BoxGeometry(1.0, 2.15, .08), -2.2, cmdH + 1.08, 3.43);
    for (const vx of [1.7, 2.35]) {
      add(steel, new THREE.BoxGeometry(.5, .62, .08), vx, cmdH + .72, 3.43);
    }
    add(roofMat, frustumPrism({ wB: 7.4, wT: .7, lB: 7.4, lT: .7, h: 1.8 }), 0, cmdH + 3.2, 0); // base no topo da cabine
    add(steel, new THREE.CylinderGeometry(.07, .1, 2.1, 7), 1.9, cmdH + 5.2, -1.9);
    mergedParts(cmdTower, parts);
  }
  // coroa holográfica cruzada (2 planos a 90° — o yaw do grupo já aponta
  // para o spawn, então os planos usam 0°/90° LOCAIS, sem duplicar o yaw)
  for (let i = 0; i < 2; i++) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.6), holoMat);
    pane.name = 'cigkv-vitrine-command-tower-holo';
    pane.position.y = cmdH + 4.1;
    pane.rotation.y = (i * Math.PI) / 2;
    cmdTower.add(pane);
    counts.commandTowerHolo++;
  }
  // anel emissivo da coroa (horizontal, acima do telhado, cinto do holo)
  const cmdRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, .28, 6, 24), armoryMat);
  cmdRing.name = 'cigkv-vitrine-command-tower-ring';
  cmdRing.position.y = cmdH + 5.2;
  cmdRing.rotation.x = Math.PI / 2;
  cmdTower.add(cmdRing);
  counts.commandTowerRing++;
  cmdTower.position.set(CMD.x, 0, CMD.z);
  cmdTower.rotation.y = faceSpawn(CMD.x, CMD.z);
  group.add(cmdTower);
  counts.commandTower++;
  // PRIMEIRO PLANO DO DESEMBARQUE — o dressing de distrito não coloca
  // NENHUM item no corredor do slot (medido: 0 itens em x[-25,25] ×
  // z[280,335]), então o primeiro quadro era campo marrom vazio mesmo com
  // a vitrine ao fundo. Este conjunto FIXO flanqueia o corredor
  // slot→Torre sem bloquear centro/topo do POI: rua de terra, casas de
  // oficiais (identidade em todos os tiers) e detalhe militar
  // preset-scaled por dressingFactor (Low 0,7 / Medium 0,9 / High 1).
  // Mesma gramática/materiais do mundo; sem colliders, como todo marco
  // deste arquivo, e sem asset externo.
  const scaledCount = (n) => Math.max(0, Math.min(n, Math.round(n * dressingFactor)));
  const foregroundRoad = new THREE.Mesh(new THREE.BoxGeometry(7, .12, 42), dirtRoadMat);
  foregroundRoad.name = 'cigkv-foreground-dirt-road';
  foregroundRoad.position.set(5, .06, VITRINE_SPAWN.z - 31);
  group.add(foregroundRoad);
  counts.foregroundRoad++;
  for (const [i, hx, hz] of [[0, -14, VITRINE_SPAWN.z - 29], [2, 20, VITRINE_SPAWN.z - 32]]) {
    const house = officerHouse(i, `foreground:${i}`, { ruin: i === 2 });
    house.name = 'cigkv-foreground-officer-house';
    house.position.set(hx, 0, hz);
    house.rotation.y = faceSpawn(hx, hz);
    group.add(house);
    counts.foregroundHouses++;
  }
  const tentCanvas = weatheredTint(canvasFam[0], '#6d7355');
  const tentRoofMat = camoMaterial(0, { repeat: 1.35 });
  const tentSpots = [[-9, VITRINE_SPAWN.z - 18], [17, VITRINE_SPAWN.z - 21]];
  for (const [ti, [tx, tz]] of tentSpots.entries()) { // sólido invariante por preset (colisão)
    const tent = new THREE.Group();
    tent.name = 'cigkv-foreground-tent';
    const parts = new Map();
    const add = partAdder(parts);
    const bodyGeo = new THREE.BoxGeometry(4.2, 1.7, 3.2);
    scaleBoxUVs(bodyGeo, 4.2, 1.7, 3.2, 6, { fullVertical: true });
    add(ti === 0 ? tentCanvas : weatheredTint(canvasFam[1 % canvasFam.length], '#7a7d5e'), bodyGeo, 0, .85, 0);
    add(tentRoofMat, frustumPrism({ wB: 4.6, wT: .8, lB: 3.6, lT: .8, h: 1.3 }), 0, 1.7, 0); // base no topo do corpo da tenda
    // aba de entrada entreaberta, cumeeira, mastros e estais com estacas
    add(tentCanvas, new THREE.BoxGeometry(1.15, 1.45, .05), -.28, .78, 1.66, 0, .34, 0);
    add(tentCanvas, new THREE.BoxGeometry(1.15, 1.45, .05), .42, .78, 1.63, 0, -.08, 0);
    add(trimMat, new THREE.BoxGeometry(.12, .14, 3.75), 0, 3.04, 0);
    for (const [px, pz] of [[-2.05, -1.55], [2.05, -1.55], [-2.05, 1.55], [2.05, 1.55]]) {
      add(trimMat, new THREE.CylinderGeometry(.045, .06, 2.15, 6), px, 1.02, pz);
      add(steel, new THREE.BoxGeometry(.035, 1.55, .035), px * 1.22, .72, pz * 1.22, pz > 0 ? .62 : -.62, 0, px > 0 ? -.62 : .62);
      add(steel, new THREE.CylinderGeometry(.035, .02, .42, 5), px * 1.42, .18, pz * 1.42, pz > 0 ? .3 : -.3, 0, px > 0 ? -.3 : .3);
    }
    mergedParts(tent, parts);
    tent.position.set(tx, 0, tz);
    tent.rotation.y = faceSpawn(tx, tz);
    group.add(tent);
    counts.foregroundTents++;
  }
  // Props do primeiro plano instanciados: mesmo sólido/posição/contagem,
  // 5 draw calls em vez de 20 — o orçamento financia o relevo das casas.
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, spots, name, place) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    im.name = name;
    spots.forEach((sp, i) => {
      place(sp, i);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
    return im;
  };
  const mastSpots = [[-6, VITRINE_SPAWN.z - 37], [15, VITRINE_SPAWN.z - 39], [-17, VITRINE_SPAWN.z - 43], [24, VITRINE_SPAWN.z - 45]];
  instanced(new THREE.CylinderGeometry(.09, .13, 7, 6), steel, mastSpots, 'cigkv-foreground-flagmast',
    ([mx, mz]) => { dummy.position.set(mx, 3.5, mz); dummy.rotation.set(0, faceSpawn(mx, mz), 0); dummy.scale.setScalar(1); });
  // Frente A: estandarte da vitrine = logo oficial KR (krLogoFlag3d,
  // formato vertical) em vez do glifo ciano genérico — mesmo plano
  // instanciado/draw, tecido opaco p/ leitura no primeiro quadro.
  const bannerMesh = instanced(new THREE.PlaneGeometry(1.7, 2.4), krBannerMaterial(), mastSpots, 'cigkv-foreground-banner',
    ([mx, mz]) => {
      const yaw = faceSpawn(mx, mz);
      dummy.position.set(mx + Math.cos(yaw) * .9, 5.6, mz - Math.sin(yaw) * .9);
      dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(1);
    });
  bannerMesh.userData.krLogoFlag = true;
  counts.foregroundMasts = mastSpots.length;
  const amberMat = weatheredTint(metalFam[0], '#c07a2e', { rough: .8, metal: .05 });
  const barrierSpots = [[-5, VITRINE_SPAWN.z - 23], [14, VITRINE_SPAWN.z - 25], [-7, VITRINE_SPAWN.z - 33], [16, VITRINE_SPAWN.z - 35], [-4, VITRINE_SPAWN.z - 41], [13, VITRINE_SPAWN.z - 43]];
  const barrierGeo = new THREE.BoxGeometry(3.2, 1, .8);
  scaleBoxUVs(barrierGeo, 3.2, 1, .8, 6, { fullVertical: true });
  instanced(barrierGeo, concrete, barrierSpots, 'cigkv-foreground-barrier',
    ([bx, bz]) => { dummy.position.set(bx, .5, bz); dummy.rotation.set(0, bx < 5 ? .16 : -.16, 0); dummy.scale.setScalar(1); });
  instanced(new THREE.BoxGeometry(3.25, .18, .84), amberMat, barrierSpots, 'cigkv-foreground-barrier-stripe',
    ([bx, bz]) => { dummy.position.set(bx, .82, bz); dummy.rotation.set(0, bx < 5 ? .16 : -.16, 0); dummy.scale.setScalar(1); });
  counts.foregroundBarriers = barrierSpots.length;
  const crateSpots = [[-10, VITRINE_SPAWN.z - 24], [13, VITRINE_SPAWN.z - 28], [-12, VITRINE_SPAWN.z - 35], [18, VITRINE_SPAWN.z - 38], [-2, VITRINE_SPAWN.z - 45], [12, VITRINE_SPAWN.z - 46]];
  const crateTex = crateTexture();
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, bumpMap: crateTex, bumpScale: .5, roughness: .88 });
  instanced(new THREE.BoxGeometry(1.4, 1.4, 1.4), crateMat, crateSpots, 'cigkv-foreground-crate',
    ([cx, cz]) => { dummy.position.set(cx, .7, cz); dummy.rotation.set(0, cx < 5 ? .28 : -.22, 0); dummy.scale.setScalar(1); });
  counts.foregroundCrates = crateSpots.length;
  const foregroundMudSpots = [[1, VITRINE_SPAWN.z - 20, 3.4], [8, VITRINE_SPAWN.z - 29, 4.0], [2, VITRINE_SPAWN.z - 38, 3.2], [9, VITRINE_SPAWN.z - 46, 3.8]];
  for (const [i, [mx, mz, r]] of foregroundMudSpots.slice(0, scaledCount(foregroundMudSpots.length)).entries()) {
    mudSpots.push({ x: mx, y: .14, z: mz, rx: r, rz: r * [.66, .72, .6, .7][i], rot: i * .97 });
    counts.foregroundMudPatches++;
  }
  const foregroundPuddleSpots = [[7, VITRINE_SPAWN.z - 17, 1.7], [2, VITRINE_SPAWN.z - 26, 2.1], [8, VITRINE_SPAWN.z - 34, 1.5], [3, VITRINE_SPAWN.z - 42, 2.3], [7, VITRINE_SPAWN.z - 48, 1.6], [1, VITRINE_SPAWN.z - 31, 1.4]];
  for (const [i, [px, pz, r]] of foregroundPuddleSpots.slice(0, scaledCount(foregroundPuddleSpots.length)).entries()) {
    puddleSpots.push({ x: px, y: .16, z: pz, rx: r, rz: r * [.64, .7, .6, .68, .62, .66][i], rot: i * 1.31 });
    counts.foregroundPuddles++;
  }
  addGroundDiscs();
  // torres de vigia no anel
  for (let i = 0; i < 4; i++) {
    const s = ringSpot(rng, 1.4, S);
    tower(group, { concrete, steel, roof: roofMats[i % roofMats.length], glass: glassDay }, s.x, s.z, 8 + rng.next() * 3);
    counts.watchtowers++;
  }
  // raia de tiro: alvos prancha com anel emissivo (face p/ a arena)
  const targetMat = weatheredTint(paintedFam[2 % paintedFam.length], '#d8d2c4');
  const ringMat = M('#c8ff3d', { emissive: '#c8ff3d', ei: .9 });
  const targetSpots = Array.from({ length: 6 }, () => ringSpot(rng, 1.4, S));
  instanced(new THREE.CylinderGeometry(.1, .12, 2.2, 5), wood, targetSpots, 'cigkv-target-post',
    (sp) => { dummy.position.set(sp.x, 1.1, sp.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); });
  instanced(new THREE.PlaneGeometry(1.7, 1.7), targetMat, targetSpots, 'cigkv-target-board',
    (sp) => { dummy.position.set(sp.x, 2.6, sp.z); dummy.rotation.set(0, Math.atan2(-sp.x, -sp.z), 0); dummy.scale.setScalar(1); });
  instanced(new THREE.PlaneGeometry(.9, .9), ringMat, targetSpots, 'cigkv-target-ring',
    (sp) => {
      const yaw = Math.atan2(-sp.x, -sp.z);
      dummy.position.set(sp.x + Math.sin(yaw) * .02, 2.6, sp.z + Math.cos(yaw) * .02);
      dummy.rotation.set(0, yaw, 0); dummy.scale.setScalar(1);
    });
  counts.targets = targetSpots.length;
  // mastros de antena com beacon
  const beaconMat = M('#ff3d52', { emissive: '#ff3d52', ei: 1.2 });
  const beacons = [];
  for (let i = 0; i < 3; i++) {
    const s = ringSpot(rng, 1.4, S);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.08, .16, 11, 5), steel);
    mast.position.set(s.x, 5.5, s.z);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 5), beaconMat.clone());
    beacon.position.set(s.x, 11.2, s.z);
    group.add(mast, beacon);
    beacons.push(beacon);
    counts.masts++;
  }
  // ARMORY HUB CIRCULAR + HOLO-STATS + LETREIROS NOMEADOS (cânone RTF,
  // frente F1 2026-12-17 — gap G2): o Hub vira LUGAR sinalizado dentro do
  // layout atual (sem re-layout macro ⅛/⅜/½, decisão posterior de Lucas):
  // plataforma circular neutra ao redor do monolito ZEX, anel elevado
  // ciano, 8 holowalls com estatísticas das armas voltadas p/ fora e p/
  // dentro, letreiro "THE ARMORY HUB", arco "KHAAOS VILLE — Military
  // Training Complex" no corredor estação→centro, placas dos 4 setores e
  // 8 marcos nomeados nos acessos do PERÍMETRO (identidade na borda, não
  // só no centro). Família inteira = 4 draws (sólido fundido, letreiros
  // fundidos c/ atlas, painéis instanciados, anel ciano fundido), zero
  // PointLight novo, holo ciano como acento sob a luz dourada (#556).
  // Nomes *-vitrine-*: exceção nomeada do teste de marcos fora da área
  // jogável — Hub/arco/placas vivem NA arena por design (identidade
  // legível), como a vitrine do spawn; os marcos do anel não saem.
  // Sem colliders novos (marco visual, padrão deste arquivo): postes do
  // arco/placas são atravessáveis — collider é dependência declarada no
  // PR p/ a frente dona de colliders3d.js, não toque fora do escopo.
  let hubPanelMat = null;
  {
    const plan = CIGKV_ARMORY_HUB_PLAN;
    const solidGeos = [], signGeos = [], cyanGeos = [];
    const pushGeo = (list, geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      geo.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)));
      list.push(geo);
    };
    const signRows = [
      { title: plan.arch.sign, sub: plan.arch.signSub },
      { title: plan.hub.sign, sub: plan.hub.signSub },
      ...plan.sectorSigns.map((s) => ({ title: s.sign })),
      { title: plan.perimeterSigns[0].sign },
    ];
    const rowOf = (title) => signRows.findIndex((r) => r.title === title);
    // plano de letreiro com UV na linha do atlas; par frente/verso p/ o
    // texto nunca ler espelhado de nenhum dos lados
    const signPlane = (title, w, h, x, y, z, yaw, off = .07) => {
      const row = rowOf(title), n = signRows.length;
      for (const flip of [0, Math.PI]) {
        const geo = new THREE.PlaneGeometry(w, h);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          uv.setY(i, 1 - (row + 1 - uv.getY(i)) / n);
        }
        const a = yaw + flip;
        pushGeo(signGeos, geo,
          x + Math.sin(a) * off, y, z + Math.cos(a) * off, 0, a, 0);
      }
    };
    const faceCenter = (x, z) => Math.atan2(-x, -z);
    // REDESENHO DO ARCO (veredito Lucas 2026-12-18: "muito artificial"):
    // a causa era gramática, não tamanho — caixa de concreto com UV 0–1
    // esticado por face (sem meterUV), pilar sem base/capitel, letreiro
    // como plano flutuando sob a viga e pé sem assentamento no chão.
    // Correção dentro da MESMA família fundida (4 draws, zero textura
    // nova — margem low de 0,07 MB): meterUV em toda caixa sólida,
    // vertex-color por peça (aço/faixa de advertência/grime no pé sobre
    // o mesmo mapa weathered) e estrutura com sustentação legível.
    const tintGeo = (geo, hex) => {
      const c = new THREE.Color(hex);
      const n = geo.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return geo;
    };
    const solidBox = (w, h, d, tint, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      scaleBoxUVs(geo, w, h, d, 6, { fullVertical: h < 6 }); // detalhe em metros (B2)
      pushGeo(solidGeos, tintGeo(geo, tint), px, py, pz, rx, ry, rz);
    };
    // --- Hub: plataforma circular + bases dos painéis + suportes do letreiro
    pushGeo(solidGeos, tintGeo(new THREE.CylinderGeometry(plan.hub.platformR, plan.hub.platformR + .6, .22, 40), '#ffffff'),
      plan.hub.x, .11, plan.hub.z);
    for (let i = 0; i < plan.hub.panelCount; i++) {
      const a = (i / plan.hub.panelCount) * Math.PI * 2 + Math.PI / plan.hub.panelCount;
      const px = plan.hub.x + Math.cos(a) * plan.hub.panelR;
      const pz = plan.hub.z + Math.sin(a) * plan.hub.panelR;
      solidBox(2.2, .5, .8, '#ffffff', px, .35, pz, 0, -a + Math.PI / 2, 0);
    }
    for (const sx of [-6, 6]) {
      solidBox(.28, 2.6, .28, '#ffffff',
        sx, plan.hub.elevatedRingY + 1.1, plan.hub.elevatedRingR - .4);
    }
    signPlane(plan.hub.sign, 16, 2.4, 0, plan.hub.elevatedRingY + 2.4, plan.hub.elevatedRingR, 0);
    counts.hubSign = 1;
    // anel ciano de piso + anel elevado segmentado (leitura da vista de
    // solo canônica: plataforma circular + anel flutuante + holo ciano)
    pushGeo(cyanGeos, new THREE.RingGeometry(plan.hub.ringR - .8, plan.hub.ringR + .8, 40),
      plan.hub.x, .24, plan.hub.z, -Math.PI / 2, 0, 0);
    pushGeo(cyanGeos, new THREE.TorusGeometry(plan.hub.elevatedRingR, .3, 5, 40),
      plan.hub.x, plan.hub.elevatedRingY, plan.hub.z, Math.PI / 2, 0, 0);
    counts.armoryHub = 1;
    // --- Arco KHAAOS VILLE no corredor estação→centro (redesenho
    // 2026-12-18): pórtico industrial assentado — laje de fundação com
    // meio-fio pintado gasto, pilares com plinto/base com faixa de
    // advertência/fuste com cantoneiras e cintas de aço/capitel em
    // degraus, contraventos, viga com flange/capa/rebites, letreiro em
    // painel de aço emoldurado e pendurado por tirantes (não flutua).
    // Mesmo vão/altura/eixo do plano; tudo fundido no draw sólido.
    {
      const ax = plan.arch.x, az = plan.arch.z, hs = plan.arch.halfSpan;
      // tints claros de propósito: multiplicam mapa+cor do concreto e a
      // face sul vive em contraluz dourada — aço escuro viraria silhueta
      const STEEL = '#939ca6', STEEL_D = '#5f666f', GRIME = '#8a7c66',
        AMBER = '#e8a33c', DARK = '#45413b';
      // fundação: duas lajes em degrau assentam o pórtico no chão
      solidBox(hs * 2 + 5.4, .14, 5.4, '#8a7f6d', ax, .07, az);
      solidBox(hs * 2 + 2.6, .12, 3.8, '#978a76', ax, .19, az);
      // meio-fio pintado (alternado gasto) nas bordas da laje
      for (let i = 0; i < 12; i++) {
        const x = ax - (hs + 1.65) + i * ((hs * 2 + 3.3) / 11);
        for (const sz of [-1, 1]) {
          solidBox(1.72, .07, .3, i % 2 ? DARK : AMBER, x, .17, az + sz * 2.52);
        }
      }
      for (const sx of [-hs, hs]) {
        const px = ax + sx;
        // plinto em degraus + parafusos de ancoragem nos cantos
        solidBox(2.9, .55, 2.9, '#7d7466', px, .52, az);
        solidBox(2.25, .42, 2.25, '#8d8474', px, 1.0, az);
        for (const bx of [-1.14, 1.14]) for (const bz of [-1.14, 1.14]) {
          solidBox(.15, .2, .15, STEEL_D, px + bx, .88, az + bz, 0, Math.PI / 4, 0);
        }
        // base com grime + faixa de advertência frente/verso
        solidBox(1.7, 1.2, 1.7, GRIME, px, 1.81, az);
        for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) {
          solidBox(.4, .36, .05, i % 2 ? DARK : AMBER,
            px - .63 + i * .42, 1.62, az + sz * .87);
        }
        // fuste com cantoneiras de aço (aresta lê em contraluz) e cintas
        solidBox(1.22, 4.55, 1.22, '#ffffff', px, 4.68, az);
        for (const cx of [-.59, .59]) for (const cz of [-.59, .59]) {
          solidBox(.15, 4.55, .15, STEEL, px + cx, 4.68, az + cz);
        }
        for (const cy of [3.05, 6.25]) solidBox(1.4, .24, 1.4, STEEL, px, cy, az);
        // contraventos plinto→fuste (frente/verso, eixo do corredor)
        for (const sz of [-1, 1]) {
          solidBox(.3, 3.3, .3, '#a39a89', px, 2.15, az + sz * 1.06, -sz * .3, 0, 0);
        }
        // capitel em degraus + chapa de apoio da viga
        solidBox(1.72, .46, 1.72, '#c9c2b2', px, 7.18, az);
        solidBox(2.08, .42, 2.08, '#b3ab9a', px, 7.62, az);
        solidBox(1.55, .17, 1.55, STEEL_D, px, 7.91, az);
        // mão-francesa pilar→viga (sustentação legível da esquina)
        solidBox(.32, 3.5, .32, STEEL,
          px - Math.sign(sx) * 1.55, 6.95, az, 0, 0, Math.sign(sx) * .86);
      }
      // viga: flange inferior de aço, alma de concreto, capa com beiral,
      // chapas de extremidade e fileira de rebites frente/verso
      solidBox(hs * 2 + 2.6, .2, 1.56, STEEL, ax, 8.09, az);
      solidBox(hs * 2 + 2.6, 1.24, 1.34, '#ffffff', ax, 8.81, az);
      solidBox(hs * 2 + 3.3, .3, 1.78, '#8d8474', ax, 9.58, az);
      for (const sx of [-1, 1]) {
        solidBox(.2, 1.44, 1.56, STEEL_D, ax + sx * (hs + 1.38), 8.81, az);
      }
      for (let i = 0; i < 9; i++) for (const sz of [-1, 1]) {
        solidBox(.13, .13, .07, STEEL_D, ax - 8.6 + i * 2.15, 8.32, az + sz * .7);
      }
      // linha ciano sob a flange (identidade do Hub, acento sob o dourado)
      pushGeo(cyanGeos, new THREE.BoxGeometry(hs * 2 + 2.6, .15, 1.6),
        ax, 7.92, az);
      // letreiro em painel de aço emoldurado, pendurado por tirantes e
      // com as extremidades embutidas nos pilares — placa montada, não
      // plano flutuante; vão livre sob o painel ≈ 4,4 m
      solidBox(17.9, 2.78, .18, STEEL_D, ax, 5.92, az);
      solidBox(18.7, .24, .3, STEEL, ax, 7.42, az);
      solidBox(18.7, .24, .3, STEEL, ax, 4.42, az);
      for (const tx of [-6.5, -2.2, 2.2, 6.5]) {
        solidBox(.17, .62, .09, STEEL_D, ax + tx, 7.72, az);
      }
      for (const bx of [-8.2, 0, 8.2]) for (const by of [4.62, 7.22]) {
        for (const sz of [-1, 1]) {
          solidBox(.12, .12, .06, '#22262b', ax + bx, by, az + sz * .11);
        }
      }
      signPlane(plan.arch.sign, 17, 2.5, ax, 5.92, az, 0, .12);
    }
    counts.khaaosVilleArch = 1;
    // --- Placas de setor + acessos do perímetro (poste + travessa fundidos)
    const postSign = (s, w, h, y) => {
      const yaw = faceCenter(s.x, s.z);
      const bx = s.x - Math.sin(yaw) * .3, bz = s.z - Math.cos(yaw) * .3; // poste atrás da placa
      solidBox(.32, y + h / 2, .32, '#ffffff', bx, (y + h / 2) / 2, bz);
      solidBox(w * .7, .24, .24, '#ffffff', bx, y + h / 2 - .1, bz, 0, yaw, 0);
      signPlane(s.sign, w, h, s.x, y, s.z, yaw);
    };
    for (const s of plan.sectorSigns) postSign(s, 11, 1.9, 3.9);
    counts.sectorSigns = plan.sectorSigns.length;
    for (const s of plan.perimeterSigns) postSign(s, 10, 1.8, 4.4);
    counts.perimeterSigns = plan.perimeterSigns.length;
    // --- 4 draws da família
    const solidMat = concrete.clone();
    solidMat.vertexColors = true; // tint por peça sobre o mapa weathered
    const solid = new THREE.Mesh(mergeGeometries(solidGeos, false), solidMat);
    solid.name = 'cigkv-armory-hub-vitrine-solid';
    solid.castShadow = true; solid.receiveShadow = true;
    const signage = new THREE.Mesh(mergeGeometries(signGeos, false),
      new THREE.MeshStandardMaterial({
        // atlas menor (360×64/linha, integração A+B+C 2026-12-18): não estoura o teto
        // de texturas do low (48 MB, gate B2) — placa legível a 13 m
        map: signageAtlasTexture(signRows, { width: 360, rowH: 64 }),
        emissive: '#ffffff', emissiveMap: signageAtlasTexture(signRows, { width: 360, rowH: 64 }),
        emissiveIntensity: .68, roughness: .6, metalness: .15,
      }));
    signage.name = 'cigkv-armory-hub-vitrine-signage';
    const cyan = new THREE.Mesh(mergeGeometries(cyanGeos, false), armoryMat);
    cyan.name = 'cigkv-armory-hub-vitrine-cyan-ring';
    for (const geos of [solidGeos, signGeos, cyanGeos]) for (const g of geos) g.dispose();
    // holowalls de estatísticas: 8 painéis × frente/verso, 1 InstancedMesh
    const panelMat = new THREE.MeshStandardMaterial({
      map: holoStatsTexture(), emissive: '#ffffff', emissiveMap: holoStatsTexture(),
      emissiveIntensity: .9, transparent: true, opacity: .94,
      roughness: .3, metalness: .1,
    });
    const panels = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(plan.hub.panelW, plan.hub.panelH), panelMat, plan.hub.panelCount * 2);
    panels.name = 'cigkv-armory-hub-vitrine-holo-panels';
    {
      const dummy = new THREE.Object3D();
      let idx = 0;
      for (let i = 0; i < plan.hub.panelCount; i++) {
        const a = (i / plan.hub.panelCount) * Math.PI * 2 + Math.PI / plan.hub.panelCount;
        const px = plan.hub.x + Math.cos(a) * plan.hub.panelR;
        const pz = plan.hub.z + Math.sin(a) * plan.hub.panelR;
        for (const flip of [0, Math.PI]) {
          const yaw = Math.atan2(px - plan.hub.x, pz - plan.hub.z) + flip;
          dummy.position.set(px + Math.sin(yaw) * .07, plan.hub.panelY, pz + Math.cos(yaw) * .07);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          panels.setMatrixAt(idx++, dummy.matrix);
        }
      }
      panels.instanceMatrix.needsUpdate = true;
    }
    counts.hubHoloPanels = plan.hub.panelCount;
    group.add(solid, signage, cyan, panels);
    hubPanelMat = panelMat; // pulsa com o holowall (animador abaixo)
  }
  // Fase 2.1 (item 3) — marcos de identidade NUNCA são cullados: o grupo
  // chama-se `world-marks:cigkv` (sem prefixo `shell:`) e os meshes ficam
  // abaixo de landmarkY (18 m), logo o passe de culling a 4 Hz os escondia
  // além de 110 m — da estação, os marcos (r 205–340 m na escala 1×;
  // 458–760 m no CIGKV 5×) existiam no grafo mas eram invisíveis em jogo.
  // O culling é para props anônimos, não para a identidade do mundo.
  // Posições mantidas fora da área jogável (r ≥ 190 m na escala 1×; r ≥ 441 m no CIGKV).
  propagateNoCull(group);
  // F5 — RUA DA VILA DOS OFICIAIS (cânone RTF, gap G6): cercas remendadas
  // contínuas dos quintais + torre de vigia de sucata + portão da rua,
  // fundidos por material em 3 draws (madeira / metal enferrujado / lona-
  // telhado). As casas e a lama com poças vivem no placement dirigido do
  // districtsPlan (mesmo plano puro); aqui só o que o kit não tinha.
  // DIFERENTE dos marcos acima, a família nasce DEPOIS do propagateNoCull:
  // ela fica DENTRO da arena e é cullável como prop (110 m) — é assim que
  // o centro/spawn não pagam nenhum draw pela vila (margem do low é de
  // poucos draws; família financiada pelo rearranjo do scatter).
  // Sem PointLight novo; colliders da torre/portão em colliders3d (cercas
  // sem collider, como a officerfence do kit). Perímetro: a rua corre até
  // ~(392,392) rumo ao canto SE — identidade também na borda do setor.
  {
    const plan = CIGKV_OFFICER_VILLAGE_PLAN;
    const at = (t, side) => cigkvVillagePoint(plan, t, side);
    const yaw = Math.atan2(plan.dir.x, plan.dir.z); // eixo da rua no frame local
    const rustMat = weatheredTint(metalFam[2 % metalFam.length], '#8a5a3c', { rough: .82, metal: .18 });
    const scrapCanvas = weatheredTint(canvasFam[1 % canvasFam.length], '#7a6a4e', { rough: .96 });
    const parts = new Map();
    const add = partAdder(parts);
    // peça no frame da rua: (t ao longo, side perp., y) + rotação local
    const addAt = (mat, geo, t, side, y, rx = 0, ry = 0, rz = 0) => {
      const p = at(t, side);
      add(mat, geo, p.x, y, p.z, rx, yaw + ry, rz);
    };
    // cercas de quintal: linhas contínuas nos dois lados com vão no portão
    // de cada casa (t da casa ±3,4 no seu lado); postes tortos a cada 3 m,
    // dois trilhos por trecho e chapas de sucata remendadas alternando
    // ferrugem/lona — a cerca da referência é remendo, não grade nova.
    for (const sideSign of [1, -1]) {
      const side = sideSign * plan.fenceOffset;
      const gaps = plan.houses.filter((h) => Math.sign(h.side) === sideSign)
        .map((h) => [h.t - 3.4, h.t + 3.4]);
      const inGap = (t) => gaps.some(([a, b]) => t > a && t < b);
      // trechos contínuos entre vãos (t 2..142)
      const runs = [];
      let runStart = 2;
      for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
        if (a > runStart) runs.push([runStart, a]);
        runStart = Math.max(runStart, b);
      }
      if (runStart < 142) runs.push([runStart, 142]);
      for (const [a, b] of runs) {
        const len = b - a;
        if (len < 1.2) continue;
        for (const ry of [.42, .86]) {
          // trilho = plano vertical cruzado (4 tris; caixa custava 12)
          addAt(trimMat, new THREE.PlaneGeometry(len, .07), (a + b) / 2, side, ry, 0, Math.PI / 2);
          addAt(trimMat, new THREE.PlaneGeometry(len, .07), (a + b) / 2, side, ry, 0, -Math.PI / 2);
        }
        // chapas remendadas a cada ~9 m dentro do trecho
        for (let t = a + 4.5; t < b - 1.4; t += 9) {
          const k = Math.round(t / 9) + (sideSign > 0 ? 0 : 1);
          addAt(k % 2 ? rustMat : scrapCanvas,
            new THREE.PlaneGeometry(2.6, .78), t, side, .52, 0, Math.PI / 2, (k % 3 - 1) * .05);
          addAt(k % 2 ? rustMat : scrapCanvas,
            new THREE.PlaneGeometry(2.6, .78), t, side, .52, 0, -Math.PI / 2, (k % 3 - 1) * .05);
        }
      }
      for (let t = 2; t <= 142; t += 4.5) {
        if (inGap(t)) continue;
        const tilt = ((Math.round(t * 7) % 5) - 2) * .035;
        const postMat = Math.round(t / 4.5) % 3 === 0 ? rustMat : trimMat;
        // poste = planos cruzados (4 tris; caixa custava 12) — a 4,5 m de
        // passo a cerca remendada mantém o ritmo sem estourar o teto Low
        addAt(postMat, new THREE.PlaneGeometry(.15, 1.18), t, side, .59, tilt, 0, -tilt);
        addAt(postMat, new THREE.PlaneGeometry(.15, 1.18), t, side, .59, tilt, Math.PI / 2, -tilt);
      }
    }
    // portão de entrada (t=0): dois postes remendados + verga torta
    for (const s of [1, -1]) {
      addAt(trimMat, new THREE.BoxGeometry(.22, plan.gate.height, .22),
        plan.gate.t, s * plan.gate.halfSpan, plan.gate.height / 2, 0, 0, s * .03);
      addAt(rustMat, new THREE.BoxGeometry(.3, .5, .06),
        plan.gate.t, s * plan.gate.halfSpan, plan.gate.height - .55);
    }
    addAt(trimMat, new THREE.BoxGeometry(.14, .16, plan.gate.halfSpan * 2 + .8),
      plan.gate.t, 0, plan.gate.height + .12, 0, Math.PI / 2, .02);
    // torre de vigia de sucata (fim da rua, lado SW): pernas de madeira/
    // metal com contraventamento, plataforma com guarda-corpo remendado,
    // telhado de lona/chapa torto, escada para a rua e caixa d'água
    // lateral — a torre das referências, não a watchtower genérica do anel.
    const tw = plan.tower;
    const legOff = tw.footprint / 2 - .25;
    for (const lt of [-legOff, legOff]) for (const ls of [-legOff, legOff]) {
      addAt(trimMat, new THREE.BoxGeometry(.24, tw.platformY, .24),
        tw.t + lt, tw.side + ls, tw.platformY / 2, ls > 0 ? .04 : -.04, 0, lt > 0 ? -.04 : .04);
    }
    // contraventamento em X nas faces da rua e lateral (2 níveis)
    for (const yBase of [.4, 2.7]) {
      for (const ls of [-legOff, legOff]) {
        addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .5, .1),
          tw.t, tw.side + ls, yBase + 1.05, 0, Math.PI / 2, .62);
        addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .5, .1),
          tw.t, tw.side + ls, yBase + 1.05, 0, -Math.PI / 2, .62);
        addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .5, .1),
          tw.t, tw.side + ls, yBase + 1.05, 0, Math.PI / 2, -.62);
        addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .5, .1),
          tw.t, tw.side + ls, yBase + 1.05, 0, -Math.PI / 2, -.62);
      }
    }
    // plataforma + guarda-corpo (vão na face da escada, side+)
    addAt(trimMat, new THREE.BoxGeometry(tw.footprint + .7, .18, tw.footprint + .7),
      tw.t, tw.side, tw.platformY + .09);
    const railOff = (tw.footprint + .7) / 2 - .06;
    for (const [rt, rs, along] of [[0, -railOff, true], [-railOff, 0, false], [railOff, 0, false]]) {
      addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .7, .08),
        tw.t + rt, tw.side + rs, tw.platformY + 1.02, 0, along ? 0 : Math.PI / 2);
      addAt(rustMat, new THREE.PlaneGeometry(tw.footprint + .7, .08),
        tw.t + rt, tw.side + rs, tw.platformY + 1.02, 0, along ? Math.PI : -Math.PI / 2);
      addAt(scrapCanvas, new THREE.PlaneGeometry(tw.footprint + .7, .5),
        tw.t + rt, tw.side + rs, tw.platformY + .55, 0, along ? 0 : Math.PI / 2);
      addAt(scrapCanvas, new THREE.PlaneGeometry(tw.footprint + .7, .5),
        tw.t + rt, tw.side + rs, tw.platformY + .55, 0, along ? Math.PI : -Math.PI / 2);
    }
    for (const pt of [-railOff, railOff]) for (const ps of [-railOff, railOff]) {
      addAt(trimMat, new THREE.BoxGeometry(.12, 2.5, .12),
        tw.t + pt, tw.side + ps, tw.platformY + 1.25);
    }
    // telhado de sucata: duas chapas inclinadas desencontradas
    addAt(rustMat, new THREE.BoxGeometry(tw.footprint + .7, .07, 2.6),
      tw.t, tw.side - 1.05, tw.platformY + 2.8, .42);
    addAt(scrapCanvas, new THREE.BoxGeometry(tw.footprint + .5, .06, 2.4),
      tw.t + .25, tw.side + 1.1, tw.platformY + 2.72, -.38, 0, .04);
    // escada de madeira da rua (side+) até a plataforma: degraus + longarinas
    // 14 degraus (espelho 0,39 m): com 9 o espelho 0,63 m passava do
    // STEP_UP e a plataforma era inalcançável andando (acesso 2026-12-20)
    const stairSteps = 14;
    for (let i = 0; i < stairSteps; i++) {
      const f = i / (stairSteps - 1);
      addAt(trimMat, new THREE.PlaneGeometry(.46, 1.15),
        tw.t, tw.side + railOff + 2.6 * (1 - f), .35 + f * (tw.platformY - .2), -Math.PI / 2);
    }
    for (const st of [-.62, .62]) {
      addAt(trimMat, new THREE.PlaneGeometry(6.1, .16),
        tw.t + st, tw.side + railOff + 1.3, tw.platformY / 2 + .1, 0, 0, 1.06);
      addAt(trimMat, new THREE.PlaneGeometry(6.1, .16),
        tw.t + st, tw.side + railOff + 1.3, tw.platformY / 2 + .1, 0, Math.PI, 1.06);
    }
    // caixa d'água lateral sobre cavalete (assinatura do assentamento)
    const tankT = tw.t + 4.6, tankSide = tw.side - 1.2;
    for (const lt of [-.8, .8]) for (const ls of [-.8, .8]) {
      addAt(trimMat, new THREE.BoxGeometry(.16, 2.6, .16), tankT + lt, tankSide + ls, 1.3);
    }
    addAt(rustMat, new THREE.CylinderGeometry(1.05, 1.05, 1.5, 8), tankT, tankSide, 3.35);
    addAt(scrapCanvas, new THREE.CylinderGeometry(.25, 1.12, .55, 8), tankT, tankSide, 4.35);
    const family = new THREE.Group();
    family.name = 'cigkv-village-street';
    mergedParts(family, parts);
    // meshes centrados no meio da rua com geometria relativa (não na
    // origem): posição mundial honesta p/ cull/teste de marcos e esfera
    // de bounding local à vila
    const center = at(72, 0);
    for (const mesh of family.children) {
      mesh.geometry.translate(-center.x, 0, -center.z);
      mesh.geometry.boundingSphere = null;
      mesh.position.set(center.x, 0, center.z);
    }
    family.traverse((o) => { o.userData.villageStreet = true; });
    group.add(family);
    // poças espelhadas na via (referência nº 1 do cânone: lama refletindo
    // o céu) — 1 draw instanciado com o puddleMaterial da vitrine, discos
    // alongados no eixo da rua sobre a lama do placement dirigido
    {
      const spots = [];
      for (let i = 0; i < 12; i++) {
        const t = 8 + i * 12.2;
        const side = ((i * 37) % 5 - 2) * 1.15;
        spots.push({ t, side, rx: 1.5 + (i % 3) * .45, rz: 2.3 + (i % 4) * .5, rot: (i % 5) * .31 });
      }
      const im = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 10), puddleMaterial(), spots.length);
      im.name = 'cigkv-village-puddles';
      const dummy = new THREE.Object3D();
      spots.forEach((sp, i) => {
        const p = at(sp.t, sp.side);
        dummy.position.set(p.x - center.x, .045 + i * .0006, p.z - center.z);
        dummy.rotation.set(-Math.PI / 2, 0, -Math.PI / 4 + sp.rot);
        dummy.scale.set(sp.rx, sp.rz, 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.position.set(center.x, 0, center.z);
      im.receiveShadow = true;
      im.renderOrder = 3;
      im.userData.villageStreet = true;
      group.add(im);
    }
  }
  // Frente B (2026-12-17) — TRINCHEIRAS do CIGKV: builder próprio
  // (trenches3d.js + plano puro trenchPlan.js), chamado aqui depois do
  // propagateNoCull como a rua da vila — família dentro da arena,
  // cullável por linha (3 draws/linha, raio 80 m), colliders em
  // colliders3d a partir do mesmo plano. Sem PointLight novo.
  Object.assign(counts, buildCigkvTrenches(group));
  // CAMPO DE TREINAMENTO DO PROVING GROUNDS (cânone RTF, frente C
  // 2026-12-17): estações completas no canto NE do distrito 1 — entrada
  // nomeada, briefing, linha de tiro 25/50/75/100 m com backstop,
  // percurso de movimento/obstáculos e cerca perimetral com filete holo
  // ciano (plano puro em trainingGroundPlan.js, mesma SSOT dos
  // colliders). Família = 4 draws fundidos (concreto / lona-oliva /
  // aço-ferrugem com vertex color + atlas de sinalização ciano), nasce
  // DEPOIS do propagateNoCull: cullável como prop (centro/spawn não
  // pagam), zero PointLight novo. Alvo/cobertura/plataforma são
  // interativos de verdade via colliders/floors da sim (bala para na
  // prancha, deck/trave/escada/rampa pisáveis); alvo que cai/pontua e
  // cronômetro ficam mapeados p/ sistema futuro (ver plano).
  {
    const plan = CIGKV_TRAINING_GROUND_PLAN;
    const concMat = weatheredTint(concreteFam[1 % concreteFam.length], '#b3aa98');
    concMat.vertexColors = true;
    const canvasMat = weatheredTint(canvasFam[0], '#8a8a68', { rough: .96 });
    canvasMat.vertexColors = true;
    const steelMat = weatheredTint(metalFam[1 % metalFam.length], '#7d8288', { rough: .6, metal: .38 });
    steelMat.vertexColors = true;
    const parts = new Map();
    const _c = new THREE.Color();
    // normaliza p/ merge: non-indexed + uv + vertex color em toda peça
    const prep = (geo, tint) => {
      let g = geo.index ? geo.toNonIndexed() : geo;
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      _c.set(tint);
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < g.attributes.position.count; i++) col.set([_c.r, _c.g, _c.b], i * 3);
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    };
    const add = (mat, geo, tint, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      const g = prep(geo, tint);
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)));
      if (!parts.has(mat)) parts.set(mat, []);
      parts.get(mat).push(g);
    };
    const box = (mat, tint, w, h, d, x, y, z, ry = 0) =>
      add(mat, new THREE.BoxGeometry(w, h, d), tint, x, y, z, 0, ry, 0);
    const plane = (mat, tint, w, h, x, y, z, rx = 0, ry = 0, rz = 0) =>
      add(mat, new THREE.PlaneGeometry(w, h), tint, x, y, z, rx, ry, rz);
    const ground = (mat, tint, w, d, x, z, y = .04) =>
      plane(mat, tint, w, d, x, y, z, -Math.PI / 2);
    // filetes/faixas holo ciano: vão p/ o draw do atlas (UV no bloco
    // ciano da placa) — emissivo de verdade sem draw nem luz novos
    const cyanGeos = [];
    const cyanPlane = (w, h, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)));
      cyanGeos.push(g);
    };
    const cyanGround = (w, d, x, z, y = .055) => cyanPlane(w, d, x, y, z, -Math.PI / 2);
    // --- solo das estações: faixas de terra batida (leitura de lugar) ---
    for (const lane of plan.lanes) {
      ground(concMat, '#9a8a6c', 112, 9.6, plan.firingLineX + 52, lane.z, .035);
    }
    ground(concMat, '#94835f', 118, 34, 335, -224, .03); // faixa do percurso
    ground(concMat, '#8d7c5a', 17, 19, 263, -230, .032); // pátio do briefing
    ground(concMat, '#8d7c5a', 12, 13, 258, -252, .032); // átrio da entrada
    // --- bermas de contenção (terra/concreto gasto) ---
    for (const b of plan.berms) {
      add(concMat, frustumPrism({
        wB: b.w, wT: Math.max(1.2, b.w * .42), lB: b.d, lT: Math.max(1.2, b.d - 5), h: b.h,
      }), b.id === 'backstop' ? '#a08b62' : '#97835f', b.x, 0, b.z);
      // filete ciano no topo do backstop (assinatura holo do CIGKV)
      if (b.id === 'backstop') {
        cyanPlane( b.d - 6, .22, b.x - b.w * .21 - .06, b.h - .25, b.z, 0, -Math.PI / 2);
      }
    }
    // --- divisórias entre raias + parapeito de sacos de areia ---
    for (const dv of plan.laneDividers) {
      box(canvasMat, '#7c7a52', dv.w, dv.h, dv.d, dv.x, dv.h / 2, dv.z);
      plane(canvasMat, '#8a875c', dv.w, dv.d * .7, dv.x, dv.h + .12, dv.z, -Math.PI / 2);
      plane(canvasMat, '#8a875c', dv.w, .14, dv.x, dv.h + .07, dv.z + dv.d * .35);
      plane(canvasMat, '#8a875c', dv.w, .14, dv.x, dv.h + .07, dv.z - dv.d * .35, 0, Math.PI);
    }
    for (const p of plan.parapet) {
      box(canvasMat, '#7c7a52', p.w, p.h, p.d, p.x, p.h / 2, p.z);
      plane(canvasMat, '#8a875c', p.w * .75, p.d, p.x, p.h + .14, p.z, -Math.PI / 2);
      plane(canvasMat, '#8a875c', p.d, .16, p.x + p.w * .38, p.h + .08, p.z, 0, Math.PI / 2);
      plane(canvasMat, '#8a875c', p.d, .16, p.x - p.w * .38, p.h + .08, p.z, 0, -Math.PI / 2);
    }
    // --- bancadas de tiro + linha de tiro holo no solo ---
    for (const lane of plan.lanes) {
      box(steelMat, '#5d6167', 1.7, .12, 1.5, plan.firingLineX + .4, .92, lane.z);
      for (const dz of [-.62, .62]) {
        box(steelMat, '#4c5054', .14, .92, .14, plan.firingLineX + .4, .46, lane.z + dz);
      }
      // bordas ciano da raia (solo) + faixa de distância no alvo
      for (const dz of [-4.8, 4.8]) {
        cyanGround( 104, .16, plan.firingLineX + 52, lane.z + dz, .055);
      }
    }
    cyanGround( .3, 48, plan.firingLineX, -272, .06); // linha de tiro
    // --- alvos-prancha nas distâncias marcadas ---
    const targets = trainingTargets(plan);
    for (const t of targets) {
      box(steelMat, '#4c5054', .16, plan.targetPlate.postH + .6, .16, t.x, (plan.targetPlate.postH + .6) / 2, t.z);
      box(steelMat, '#3f444a', .14, plan.targetPlate.h, plan.targetPlate.w, t.x, plan.targetPlate.centerY, t.z);
      // moldura ciano da prancha (face p/ a linha de tiro)
      cyanPlane( plan.targetPlate.w + .12, .09, t.x - .09, plan.targetPlate.centerY + plan.targetPlate.h / 2 + .02, t.z, 0, -Math.PI / 2);
      cyanPlane( plan.targetPlate.w + .12, .09, t.x - .09, plan.targetPlate.centerY - plan.targetPlate.h / 2 - .02, t.z, 0, -Math.PI / 2);
    }
    // --- briefing: deck, cobertura, bancos, plataforma do instrutor ---
    const bf = plan.briefing;
    box(concMat, '#a79c86', bf.deck.w, bf.deck.h, bf.deck.d, bf.deck.x, bf.deck.h / 2, bf.deck.z);
    box(concMat, '#b3aa98', bf.instructorDeck.w, bf.instructorDeck.h, bf.instructorDeck.d,
      bf.instructorDeck.x, bf.instructorDeck.h / 2, bf.instructorDeck.z);
    for (const [px, pz] of [[-7, -8], [7, -8], [-7, 8], [7, 8], [-7, 0], [7, 0]]) {
      plane(steelMat, '#4c5054', .2, bf.canopy.y, bf.canopy.x + px, bf.canopy.y / 2, bf.canopy.z + pz);
      plane(steelMat, '#4c5054', .2, bf.canopy.y, bf.canopy.x + px, bf.canopy.y / 2, bf.canopy.z + pz, 0, Math.PI / 2);
    }
    // cobertura leve de lona (duas águas rasas inclinadas p/ fora)
    add(canvasMat, new THREE.BoxGeometry(bf.canopy.w / 2 + .7, .09, bf.canopy.d), '#6d7355',
      bf.canopy.x - bf.canopy.w / 4, bf.canopy.y + .3, bf.canopy.z, 0, 0, .12);
    add(canvasMat, new THREE.BoxGeometry(bf.canopy.w / 2 + .7, .09, bf.canopy.d), '#77754f',
      bf.canopy.x + bf.canopy.w / 4, bf.canopy.y + .3, bf.canopy.z, 0, 0, -.12);
    for (const b of bf.benches) {
      box(canvasMat, '#8a6a48', b.w, .1, b.d, b.x, bf.deck.h + b.h, b.z);
      for (const dx of [-3.2, 0, 3.2]) {
        plane(steelMat, '#4c5054', .42, b.h, b.x + dx, bf.deck.h + b.h / 2, b.z, 0, Math.PI / 2);
        plane(steelMat, '#4c5054', .42, b.h, b.x + dx, bf.deck.h + b.h / 2, b.z, 0, -Math.PI / 2);
      }
    }
    // postes do quadro holo do briefing
    for (const dz of [-4.2, 4.2]) {
      plane(steelMat, '#4c5054', .22, 4.4, bf.board.x, 2.2, bf.board.z + dz);
      plane(steelMat, '#4c5054', .22, 4.4, bf.board.x, 2.2, bf.board.z + dz, 0, Math.PI / 2);
    }
    // --- percurso: muros, coberturas, jerseys, trave, rastejo, pneus ---
    const cs = plan.course;
    for (const w of [...cs.vaultWalls, ...cs.coverWalls]) {
      box(concMat, '#a79c86', w.w, w.h, w.d, w.x, w.h / 2, w.z);
      plane(concMat, '#8f8672', w.w === .45 ? .62 : w.w, w.d === .45 ? .62 : w.d, w.x, w.h + .1, w.z, -Math.PI / 2);
    }
    for (const j of cs.jerseys) {
      box(concMat, '#b3aa98', 3.2, 1, .8, j.x, .5, j.z, j.rot);
      box(canvasMat, '#c07a2e', 3.25, .18, .84, j.x, .82, j.z, j.rot); // faixa amber
    }
    // trave de equilíbrio + postes
    box(steelMat, '#5d6167', cs.beam.w, .12, cs.beam.d, cs.beam.x, cs.beam.topY - .06, cs.beam.z);
    for (const dx of [-6.4, -2.2, 2.2, 6.4]) {
      plane(steelMat, '#4c5054', .3, cs.beam.topY - .12, cs.beam.x + dx, (cs.beam.topY - .12) / 2, cs.beam.z, 0, Math.PI / 2);
      plane(steelMat, '#4c5054', .3, cs.beam.topY - .12, cs.beam.x + dx, (cs.beam.topY - .12) / 2, cs.beam.z, 0, -Math.PI / 2);
    }
    // pórtico de rastejo: barra baixa + laterais (passa agachado/deitado)
    for (const dz of [-cs.crawl.d / 2, cs.crawl.d / 2]) {
      box(steelMat, '#4c5054', cs.crawl.w, .12, .12, cs.crawl.x, cs.crawl.barY, cs.crawl.z + dz);
      for (const dx of [-cs.crawl.w / 2, 0, cs.crawl.w / 2]) {
        box(steelMat, '#4c5054', .12, cs.crawl.barY, .12, cs.crawl.x + dx, cs.crawl.barY / 2, cs.crawl.z + dz);
      }
    }
    for (let i = 0; i < 6; i++) { // travessas do pórtico
      box(steelMat, '#5d6167', .1, .08, cs.crawl.d, cs.crawl.x - cs.crawl.w / 2 + i * (cs.crawl.w / 5), cs.crawl.barY + .05, cs.crawl.z);
    }
    // pilhas de pneus (cilindros baixos, gramática tirerow do kit)
    for (const st of cs.tireStacks) {
      for (let i = 0; i < st.n; i++) {
        add(steelMat, new THREE.CylinderGeometry(.52, .52, .34, 7), '#2e3134',
          st.x + (i % 2) * .08, .17 + i * .35, st.z, 0, i * .5, 0);
      }
      add(steelMat, new THREE.CylinderGeometry(.52, .52, .34, 7), '#34383c',
        st.x + 1.05, .17, st.z + .3, 0, .3, 0);
    }
    // --- plataforma elevada: deck, pernas, escada, rampa, guarda-corpo ---
    const pf = cs.platform;
    box(concMat, '#a79c86', pf.w, .24, pf.d, pf.x, pf.deckY - .12, pf.z);
    for (const dx of [-pf.w / 2 + .4, pf.w / 2 - .4]) for (const dz of [-pf.d / 2 + .4, pf.d / 2 - .4]) {
      plane(steelMat, '#4c5054', .28, pf.deckY, pf.x + dx, pf.deckY / 2, pf.z + dz);
        plane(steelMat, '#4c5054', .28, pf.deckY, pf.x + dx, pf.deckY / 2, pf.z + dz, 0, Math.PI / 2);
    }
    // contraventamento nas faces sul/norte (planos cruzados)
    for (const dz of [-pf.d / 2 + .4, pf.d / 2 - .4]) {
      plane(steelMat, '#5d6167', pf.w - .6, .12, pf.x, pf.deckY / 2, pf.z + dz, 0, 0, .24);
      plane(steelMat, '#5d6167', pf.w - .6, .12, pf.x, pf.deckY / 2, pf.z + dz, 0, Math.PI, .24);
      plane(steelMat, '#5d6167', pf.w - .6, .12, pf.x, pf.deckY / 2, pf.z + dz, 0, 0, -.24);
      plane(steelMat, '#5d6167', pf.w - .6, .12, pf.x, pf.deckY / 2, pf.z + dz, 0, Math.PI, -.24);
    }
    // guarda-corpo (vão oeste=escada, leste=rampa)
    for (const dz of [-pf.d / 2 + .12, pf.d / 2 - .12]) {
      cyanPlane( pf.w, .09, pf.x, pf.deckY + .95, pf.z + dz);
      plane(steelMat, '#5d6167', pf.w, .07, pf.x, pf.deckY + .5, pf.z + dz);
      plane(steelMat, '#5d6167', pf.w, .07, pf.x, pf.deckY + .5, pf.z + dz, 0, Math.PI);
    }
    // escada oeste (degraus) e rampa leste (plano inclinado + laterais)
    // ACESSO (2026-12-20): escada sobe ATÉ a borda oeste do deck e a rampa
    // desce DA borda leste (antes invertidas/desconectadas — par com o
    // collider em colliders3d, mesma fórmula)
    for (let i = 0; i < pf.steps; i++) {
      const f = (i + 1) / pf.steps;
      plane(steelMat, '#5d6167', .62, 2.2, pf.stairX + f * 3.4 - .34, f * pf.deckY, pf.z, -Math.PI / 2);
      plane(steelMat, '#4c5054', 2.2, .34, pf.stairX + f * 3.4 - .65, f * pf.deckY - .17, pf.z, 0, -Math.PI / 2);
    }
    plane(concMat, '#a79c86', 5.6, 2.4, pf.x + pf.w / 2 + 2.8, pf.deckY / 2, pf.z, -Math.PI / 2, 0, -.43);
    plane(concMat, '#a79c86', 5.6, 2.4, pf.x + pf.w / 2 + 2.8, pf.deckY / 2 - .04, pf.z, Math.PI / 2, 0, .43);
    // --- caixas de munição ---
    for (const c of plan.crates) {
      box(canvasMat, '#6d7355', c.s, c.s, c.s, c.x, c.s / 2, c.z, .12);
      box(canvasMat, '#7c7a52', c.s * .82, c.s * .7, c.s * .82, c.x + .1, c.s + c.s * .35, c.z - .06, -.18);
    }
    // --- cerca perimetral: postes cruzados + trilhos + filete ciano ---
    for (const seg of plan.fence) {
      const alongX = seg.w > seg.d;
      const len = Math.max(seg.w, seg.d);
      const yaw = alongX ? 0 : Math.PI / 2;
      for (const [ry, tint] of [[.55, '#5d6167'], [1.25, '#5d6167']]) {
        plane(steelMat, tint, len, .07, seg.x, ry, seg.z, 0, yaw);
        plane(steelMat, tint, len, .07, seg.x, ry, seg.z, 0, yaw + Math.PI);
      }
      cyanPlane( len, .1, seg.x, seg.h - .06, seg.z, 0, yaw);
      cyanPlane( len, .1, seg.x, seg.h - .06, seg.z, 0, yaw + Math.PI);
      const n = Math.floor(len / 12);
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (i / Math.max(1, n)) * len;
        const px = alongX ? seg.x + t : seg.x;
        const pz = alongX ? seg.z : seg.z + t;
        plane(steelMat, '#4c5054', .16, seg.h, px, seg.h / 2, pz, 0, yaw);
        plane(steelMat, '#4c5054', .16, seg.h, px, seg.h / 2, pz, 0, yaw + Math.PI / 2);
      }
    }
    // --- pórticos de entrada/início/fim + postes das placas ---
    const gate = plan.entrance;
    for (const dz of [-gate.halfSpan, gate.halfSpan]) {
      box(steelMat, '#4c5054', .34, gate.height, .34, gate.x, gate.height / 2, gate.z + dz);
      box(concMat, '#a79c86', 1.1, .5, 1.1, gate.x, .25, gate.z + dz);
    }
    box(steelMat, '#5d6167', .3, .34, gate.halfSpan * 2 + .6, gate.x, gate.height - .1, gate.z);
    for (const s of plan.signs) {
      if (s.id === 'gate' || s.id === 'briefing') continue; // postes próprios acima
      for (const off of [-s.w / 2 + .4, s.w / 2 - .4]) {
        const px = s.x + Math.cos(s.yaw) * off, pz = s.z - Math.sin(s.yaw) * off;
        plane(steelMat, '#4c5054', .18, s.y + s.h / 2, px, (s.y + s.h / 2) / 2, pz, 0, s.yaw);
        plane(steelMat, '#4c5054', .18, s.y + s.h / 2, px, (s.y + s.h / 2) / 2, pz, 0, s.yaw + Math.PI / 2);
      }
    }
    // placas de distância na berma norte, alinhadas ao alvo de cada raia
    for (const lane of plan.lanes) {
      plane(steelMat, '#4c5054', .18, 2.6, plan.firingLineX + lane.dist, 1.3, -296.6);
      plane(steelMat, '#4c5054', .18, 2.6, plan.firingLineX + lane.dist, 1.3, -296.6, 0, Math.PI / 2);
    }
    const family = new THREE.Group();
    family.name = 'cigkv-training-ground';
    for (const [mat, geos] of parts) {
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.trainingGround = true;
      family.add(mesh);
      for (const g of geos) g.dispose();
    }
    // 4º draw: atlas de sinalização (placas nomeadas + distâncias +
    // faces dos alvos) — texto nunca espelhado (par frente/verso)
    const signRows = [
      ...plan.signs.map((s) => ({ title: s.title, sub: s.sub })),
      ...plan.lanes.map((l) => ({ title: l.label, sub: `RAIA ${l.id}` })),
      { title: 'ALVO', sub: 'PROVING GROUNDS' },
    ];
    const signGeos = [];
    const signPlane = (title, w, h, x, y, z, yaw, both = true) => {
      const row = signRows.findIndex((r) => r.title === title);
      for (const flip of both ? [0, Math.PI] : [0]) {
        const geo = new THREE.PlaneGeometry(w, h);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          uv.setY(i, 1 - (row + 1 - uv.getY(i)) / signRows.length);
        }
        const a = yaw + flip;
        const g = geo.index ? geo.toNonIndexed() : geo;
        g.applyMatrix4(new THREE.Matrix4().compose(
          new THREE.Vector3(x + Math.sin(a) * .07, y, z + Math.cos(a) * .07),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)),
          new THREE.Vector3(1, 1, 1)));
        signGeos.push(g);
      }
    };
    for (const s of plan.signs) signPlane(s.title, s.w, s.h, s.x, s.y, s.z, s.yaw);
    for (const lane of plan.lanes) {
      signPlane(lane.label, 2.6, 1.05, plan.firingLineX + lane.dist, 2.9, -296.6, Math.PI);
    }
    for (const t of targets) {
      signPlane('ALVO', plan.targetPlate.w - .08, plan.targetPlate.h - .1,
        t.x - .1, plan.targetPlate.centerY, t.z, -Math.PI / 2, false);
    }
    for (const g of cyanGeos) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, .045, 1 - 8 / (64 * signRows.length));
      signGeos.push(g);
    }
    const signage = new THREE.Mesh(mergeGeometries(signGeos, false),
      new THREE.MeshStandardMaterial({
        // atlas menor (360×64/linha, integração A+B+C 2026-12-18): não estoura o teto
        // de texturas do low (48 MB, gate B2) — placa legível a 13 m
        map: signageAtlasTexture(signRows, { width: 360, rowH: 64 }),
        emissive: '#ffffff', emissiveMap: signageAtlasTexture(signRows, { width: 360, rowH: 64 }),
        emissiveIntensity: .55, roughness: .6, metalness: .15,
      }));
    signage.name = 'cigkv-training-ground-signage';
    signage.userData.trainingGround = true;
    for (const g of signGeos) g.dispose();
    family.add(signage);
    // geometria relativa ao centro do campo: esfera de cull honesta
    for (const mesh of family.children) {
      mesh.geometry.translate(-plan.center.x, 0, -plan.center.z);
      mesh.geometry.boundingSphere = null;
      mesh.position.set(plan.center.x, 0, plan.center.z);
    }
    counts.trainingGround = 1;
    counts.trainingTargets = targets.length;
    counts.trainingLanes = plan.lanes.length;
    group.add(family);
  }
  return { counts, animators: [beaconPulse(beacons, hazard), holoPulse(holoMat), ...(hubPanelMat ? [holoPulse(hubPanelMat)] : [])] };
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
function marksBarburhen(group, scene, scenario, rng, hazard, dressingFactor = 1) {
  const S = linearScaleFor(scenario.id); // Fase 12.1 — marcos escalam com o mundo (×√5)
  // Paleta P1.2 (nunca como hero noutro mundo): musgo vivo #3E7A34,
  // verde-ácido #B8D94A (perigo), ferrugem #8C4A26, barro rachado #6E5138,
  // cinza-verde de chuva #5C6B66.
  const concrete = M('#9aa7ae', { rough: .9 });
  const steel = M('#5d666d', { metal: .65, rough: .42 });
  const rust = M('#8c4a26', { metal: .4, rough: .7 }); // P1.2 — ferrugem (era '#7a4a2b')
  const moss = M('#3e7a34', { rough: .95 });           // P1.2 — musgo vivo
  const mud = M('#6e5138', { rough: 1 });              // P1.2 — barro rachado
  const woodDark = M('#6b4a2f', { rough: .95 });
  const counts = { coolingTowers: 0, smokestacks: 0, pipeBridges: 0, bandstand: 0, dryLake: 0, railwayStation: 0, tanks: 0, bunkers: 0, vitrineStation: 0, vitrineBandstand: 0, vitrineDryLake: 0, vitrineBenches: 0, vitrineTank: 0, vitrineBunker: 0, vitrineSkeleton: 0, vitrineBurntCar: 0, vitrineCorpses: 0, vitrineDeadTrees: 0, vitrineMoss: 0, vitrineGrass: 0, vitrineCracks: 0, vitrineRubble: 0 };
  // Casca oca habitável (auditoria de acesso 2026-12-20): paredes com vão
  // de porta REAL na face local +z — mesma geometria dos colliders SSOT
  // (colliders3d bunkerAt/stationDepotAt). Interior escuro legível.
  const hollowWalls = (parent, { w, d, h, yBase = 0, mat, doorW = 1.8, doorH = 2.0 }) => {
    const t = 0.4, seg = (w - doorW) / 2;
    const geos = [];
    const wall = (bw, bh, bd, x, y, z) => geos.push(new THREE.BoxGeometry(bw, bh, bd).translate(x, yBase + y, z));
    wall(w, h, t, 0, h / 2, -d / 2 + t / 2);
    wall(t, h, d, -w / 2 + t / 2, h / 2, 0);
    wall(t, h, d, w / 2 - t / 2, h / 2, 0);
    wall(seg, h, t, -doorW / 2 - seg / 2, h / 2, d / 2 - t / 2);
    wall(seg, h, t, doorW / 2 + seg / 2, h / 2, d / 2 - t / 2);
    wall(doorW, h - doorH, t, 0, doorH + (h - doorH) / 2, d / 2 - t / 2);
    const shell = new THREE.Mesh(mergeGeometries(geos), mat); shell.castShadow = true; shell.receiveShadow = true; parent.add(shell);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 0.08, d - 0.4), M('#3a3f3a', { rough: 1 }));
    floor.position.set(0, yBase + 0.04, 0); parent.add(floor);
  };
  const stepBoxes = (parent, list, mat) => {
    const geos = list.map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z));
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.name = 'barburhen-access-step';
    m.castShadow = true; m.receiveShadow = true; parent.add(m);
  };
  // torres de resfriamento (cintura hiperbólica aproximada em 3 segmentos)
  for (let i = 0; i < 2; i++) {
    const s = ringSpot(rng, 1.4, S);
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
    const s = ringSpot(rng, 1.4, S);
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
  const s1 = ringSpot(rng, 1.4, S);
  const a1 = Math.atan2(s1.z, s1.x), r1 = Math.hypot(s1.x, s1.z);
  const a2 = a1 + .25 + rng.next() * .2, r2 = r1 * (.92 + rng.next() * .12);
  const s2 = { x: Math.cos(a2) * r2, z: Math.sin(a2) * r2 };
  const midX = (s1.x + s2.x) / 2, midZ = (s1.z + s2.z) / 2;
  if (Math.hypot(midX, midZ) < 190 * S) s2.x = s1.x * .8, s2.z = s1.z * .8; // fallback no anel
  const spanLen = Math.hypot(s2.x - s1.x, s2.z - s1.z);
  const span = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, spanLen, 10), steel);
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
  bandstand.position.set(-98 * S, 0, 97 * S); // Fase 12.1 — centro do Parque ampliado
  const bsBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.0, 8), M('#8a8578', { rough: .95 }));
  bsBase.position.y = 0.5;
  const bsMoss = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.85, 0.5, 8), moss);
  bsMoss.position.y = 0.85;
  bsMoss.name = 'barburhen-bandstand-moss';
  bandstand.add(bsBase, bsMoss);
  { // degraus de entrada andando (collider SSOT bandstandAt, face do spawn)
    const rot = Math.atan2(scenario.playerSpawn.x - (-98 * S), scenario.playerSpawn.z - 97 * S);
    const steps = new THREE.Group(); steps.rotation.y = rot; bandstand.add(steps);
    stepBoxes(steps, [[0, 0.17, 5.35, 2.2, 0.34, 0.9], [0, 0.335, 4.8, 2.2, 0.67, 0.9]], M('#8a8578', { rough: .95 }));
  }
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
  lake.position.set(-68 * S, 0, 122 * S);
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
  station.position.set(0, 0, -195 * S); // Fase 12.1 — borda norte da arena 894 m
  // torre de controle: fuste + cabine + telhado de ferrugem + antena
  const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(4, 12, 4), concrete);
  towerShaft.position.set(0, 6, 0);
  const towerCabin = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 5), M('#7a7568', { rough: .9 }));
  towerCabin.position.set(0, 13.5, 0);
  const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(6.1, 1.1, 5.1), new THREE.MeshStandardMaterial({ color: '#9fc4c8', roughness: .15, metalness: .6 }));
  towerGlass.position.set(0, 13.9, 0);
  const towerRoof = new THREE.Mesh(frustumPrism({ wB: 6.6, wT: 1.2, lB: 5.6, lT: 1.2, h: 1.6 }), rust);
  towerRoof.position.set(0, 15.0, 0); // base no topo da cabine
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
  const depot = new THREE.Group(); depot.position.set(-13, 0, 7);
  hollowWalls(depot, { w: 10, d: 5.5, h: 4, yBase: 1, mat: M('#7a7568', { rough: .9 }), doorH: 2.2 });
  stepBoxes(station, [-13, 10].flatMap((sx) => [[sx, 0.17, 11.15, 3, 0.34, 0.9], [sx, 0.335, 10.45, 3, 0.67, 0.9]]),
    M('#8d8578', { rough: .95 }));
  const depotRoof = new THREE.Mesh(frustumPrism({ wB: 10.6, wT: 3, lB: 6.1, lT: 2, h: 1.4 }), rust);
  depotRoof.position.set(-13, 5.0, 7); // base no topo do depósito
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
  // Fase 12.1 — distribuição canônica (§6.2): 2 Industrial, 1 Urbano,
  // 1 Parque, 1 Estação, nas posições do layout ampliado.
  const tankSpots = [
    { x: 286, z: 286 },   // T1 Industrial (SE)
    { x: 150, z: 150 },   // T2 Industrial (aproximação NW do distrito)
    { x: -60 * S, z: -135 * S }, // T3 Urbano
    { x: -135 * S, z: 55 * S },  // T4 Parque
    { x: 25 * S, z: -185 * S },  // T5 Estação
  ];
  const hullGeo = new THREE.BoxGeometry(5.2, 1.6, 3.0);
  const turretGeo = new THREE.CylinderGeometry(1.1, 1.3, 0.9, 8);
  const barrelGeo = new THREE.CylinderGeometry(0.09, 0.12, 3.4, 6);
  tankSpots.forEach((spot, tankIndex) => {
    const tank = new THREE.Group();
    tank.name = 'barburhen-tank';
    tank.position.set(spot.x, 0, spot.z);
    rng.next(); tank.rotation.y = [0.65, 2.25, 1.15, 5.35, 3.75][tankIndex]; // rotação fixa: collider SSOT = visual (colisão)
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
  });

  // BUNKERS (P1.2 — 2: 1 Industrial, 1 Urbano): caixa de concreto baixa
  // com laje, entrada escura e musgo na borda do teto. Visual puro.
  // (100,-60) foi descartado: o depot extra da estação (95,-53) deixa
  // só 0,25 m de folga — com a rotação do bunker haveria intersecção.
  [[316, 252, 0.45], [-125 * S, -110 * S, 2.35]].forEach(([bx, bz, brot]) => { // Fase 12.1 — 1 Industrial, 1 Urbano; rot fixa p/ collider
    const bunker = new THREE.Group();
    bunker.name = 'barburhen-bunker';
    bunker.position.set(bx, 0, bz);
    rng.next(); bunker.rotation.y = brot; // consome rng histórico; visual = collider SSOT
    hollowWalls(bunker, { w: 8.6, d: 6.0, h: 2.6, mat: concrete });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 6.0), M('#7a7568', { rough: .95 }));
    roof.position.y = 2.85;
    const bunkerMoss = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 0.9), moss);
    bunkerMoss.position.set(0, 3.14, 2.6);
    bunker.add(roof, bunkerMoss);
    heroes.add(bunker);
    counts.bunkers++;
  });

  // ---------- Fase B (gráficos dos mundos, 2026-12-13) — VITRINE +
  // POI VISITÁVEL DE BARBURHEN no corredor spawn→centro.
  // Os heróis da Fase 3 vivem dentro da arena, mas longe do olhar inicial:
  // do spawn (80,125) olhando p/ o centro, o coreto (-98,97) está a 180 m
  // fora do eixo, o lago (-68,122) a 148 m de perfil e a estação (0,-195)
  // a 330 m — a assinatura DOCX ("a floresta tomando a cidade, musgo e
  // gramas por todos os lados"; Parque com coreto/lago seco/bancos
  // quebrados; corpos que não despawnam) não aparece no primeiro quadro.
  // Como a vitrine do CIGKV (Fase 2.3), esta é a SEGUNDA INSTÂNCIA das
  // estruturas-assinatura, FIXA e canônica (sem rng — mesmo lugar em toda
  // seed), ≤100 m do spawn, no frustum inicial, sem colliders novos; os
  // heróis originais NÃO saem (a vitrine SOMA). Em camadas de profundidade
  // no corredor: parque (coreto/lago/bancos/corpos) em primeiro plano à
  // esquerda, ESTAÇÃO FERROVIÁRIA visitável (POI canônico) no meio,
  // construção inacabada à direita e tanque+bunker ao fundo no eixo.
  // POI/vitrine existem IGUAIS em low/medium/high (regra dura de marco);
  // só a camada de detalhe (musgo/grama/asfalto rachado/entulho) escala
  // pelo dressingFactor do tier (0,7/0,9/1 — mesma fórmula do dressing:
  // round(n × factor)). Só gramática/materiais já existentes (heróis
  // acima + builders do kit Barburhen em districts3d.js); peças repetidas
  // em InstancedMesh p/ o Low seguir leve. Folga: oeste do corredor é
  // livre das estruturas fixas (galpão/silos/containers do distrito 3
  // ficam a leste, x ≥ 54); props espalhados por rng podem encostar em
  // seeds raras, como já acontece com os heróis da Fase 3.
  const vitrine = new THREE.Group();
  vitrine.name = 'barburhen-vitrine';
  heroes.add(vitrine);
  const SPAWN = { ...scenario.playerSpawn }; // Fase 12.1: (179,280)
  const faceSpawn = (x, z) => Math.atan2(SPAWN.x - x, SPAWN.z - z);
  // corredor spawn→centro: along = metros a partir do spawn, side =
  // deslocamento perpendicular (+ leste/armazém, − oeste/parque)
  const corridorLen = Math.hypot(SPAWN.x, SPAWN.z);
  const cu = { x: -SPAWN.x / corridorLen, z: -SPAWN.z / corridorLen };
  const cp = { x: -cu.z, z: cu.x };
  const at = (along, side) => ({ x: SPAWN.x + cu.x * along + cp.x * side, z: SPAWN.z + cu.z * along + cp.z * side });
  // Fase 12.1 — peças da vitrine desenhadas em coordenadas absolutas do
  // spawn 1× (80,125) são convertidas para o corredor do spawn ampliado,
  // preservando distância/ângulo relativos (≤100 m, frustum inicial).
  const rel = (x, z) => {
    const dx = x - 80, dz = z - 125;
    return at(dx * cu.x + dz * cu.z, dx * cp.x + dz * cp.z);
  };
  // lote instanciado a partir de matrizes (peças repetidas = 1 draw call)
  const dummy = new THREE.Object3D();
  const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };
  const instanced = (name, geo, mat, matrices, parent = vitrine) => {
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    im.name = name;
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    parent.add(im);
    return im;
  };
  const bone = M('#d8d2c4', { rough: .95 });
  const burnt = M('#24211e', { rough: 1 });
  const stone = M('#8a8578', { rough: .95 });

  // POI CANÔNICO VISITÁVEL — ESTAÇÃO FERROVIÁRIA de Barburhen em escala de
  // lugar (plataforma + cobertura + depot + torre de controle + caixa
  // d'água + 2 linhas de trilhos), a ~56 m do spawn, de frente para ele.
  // O farol verde-ácido é a leitura próxima do farol do anel/herói norte
  // (estroboscopia junto no acidPulse); o ZEX da plataforma repete a luz
  // do terminal canônico. Musgo/trepadeiras tomam plataforma e depot.
  const stationPos = at(62, -4); // Fase 10 (#583): slot real TPS, builder+colisor juntos
  const vStation = new THREE.Group();
  vStation.name = 'barburhen-vitrine-station';
  vStation.position.set(stationPos.x, 0, stationPos.z);
  vStation.rotation.y = faceSpawn(stationPos.x, stationPos.z);
  const vPlatform = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 6), M('#8d8578', { rough: .95 }));
  vPlatform.position.set(0, 0.5, 5);
  const vPlatformMoss = new THREE.Mesh(new THREE.BoxGeometry(30, 0.35, 0.7), moss);
  vPlatformMoss.position.set(0, 0.85, 7.8); // musgo tomando a borda da plataforma
  vStation.add(vPlatform, vPlatformMoss);
  // cobertura da plataforma: 6 postes + telhado inclinado de ferrugem
  instanced('barburhen-vitrine-station-canopy-posts',
    new THREE.CylinderGeometry(0.09, 0.11, 3.4, 6), steel,
    [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5].map((x) => mat4(x, 2.7, 7.2)), vStation);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 4.6), rust);
  canopy.name = 'barburhen-vitrine-station-canopy';
  canopy.position.set(0, 4.55, 5.6);
  canopy.rotation.x = 0.16; // caído para a frente — cobertura cedendo
  const canopyMoss = new THREE.Mesh(new THREE.BoxGeometry(9, 0.1, 2.2), moss);
  canopyMoss.position.set(-7, 4.72, 5.2);
  canopyMoss.rotation.x = 0.16;
  vStation.add(canopy, canopyMoss);
  // depot (edifício da estação) com telhado, vão escuro e banda de musgo
  const vDepot = new THREE.Group(); vDepot.position.set(-8, 0, 0.5);
  hollowWalls(vDepot, { w: 11, d: 5, h: 4.1, mat: M('#7a7568', { rough: .9 }), doorH: 2.2 });
  const vDepotRoof = new THREE.Mesh(frustumPrism({ wB: 11.6, wT: 3, lB: 5.6, lT: 2, h: 1.5 }), rust);
  vDepotRoof.position.set(-8, 4.0, 0.5); // base no topo do depósito
  // musgo na base sem selar o vão da porta (dois trechos laterais)
  for (const mx of [-11.2, -4.8]) {
    const vDepotMoss = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 0.3), moss);
    vDepotMoss.position.set(mx, 0.4, 3.05);
    vStation.add(vDepotMoss);
  }
  vStation.add(vDepot, vDepotRoof);
  stepBoxes(vStation, [-8, 12].flatMap((sx) => [[sx, 0.17, 9.15, 3, 0.34, 0.9], [sx, 0.335, 8.45, 3, 0.67, 0.9]]),
    M('#8d8578', { rough: .95 }));
  // torre de controle (leitura próxima da torre norte): fuste + cabine +
  // vidro + telhado + antena + farol verde-ácido
  const vShaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.5, 3.4), concrete);
  vShaft.position.set(10.5, 4.75, -1);
  const vCabin = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 4.4), M('#7a7568', { rough: .9 }));
  vCabin.position.set(10.5, 10.8, -1);
  const vGlass = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1, 4.5),
    new THREE.MeshStandardMaterial({ color: '#9fc4c8', roughness: .15, metalness: .6 }));
  vGlass.position.set(10.5, 11.2, -1);
  const vTowerRoof = new THREE.Mesh(frustumPrism({ wB: 5.6, wT: 1, lB: 5, lT: 1, h: 1.4 }), rust);
  vTowerRoof.position.set(10.5, 12.1, -1); // base no topo da cabine
  const vAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 3.2, 6), steel);
  vAntenna.position.set(12.2, 14.6, -2.2);
  const vitrineBeaconMat = new THREE.MeshStandardMaterial({ color: '#b8d94a', emissive: '#b8d94a', emissiveIntensity: 0.8, roughness: .4 });
  const vBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), vitrineBeaconMat);
  vBeacon.name = 'barburhen-vitrine-station-beacon';
  vBeacon.position.set(12.2, 16.4, -2.2);
  // trepadeiras de musgo subindo o fuste (a floresta tomando a estação)
  instanced('barburhen-vitrine-station-vines',
    new THREE.BoxGeometry(0.5, 6.5, 0.12), moss,
    [mat4(9.2, 3.2, 0.75, 0, 0, 0.08), mat4(11.9, 2.6, 0.75, 0, 0, -0.06), mat4(10.5, 2.2, 0.78, 0, 0, 0.03)], vStation);
  vStation.add(vShaft, vCabin, vGlass, vTowerRoof, vAntenna, vBeacon);
  // caixa d'água enferrujada sobre pernas, na ponta leste da plataforma
  const vTank = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 3.8, 12), rust);
  vTank.position.set(14.8, 4.6, 4.5);
  instanced('barburhen-vitrine-station-tank-legs',
    new THREE.BoxGeometry(0.22, 2.8, 0.22), steel,
    [[13.6, 3.4], [16, 3.4], [13.6, 5.6], [16, 5.6]].map(([x, z]) => mat4(x, 1.4, z)), vStation);
  vStation.add(vTank);
  // farol de extração ZEX na plataforma (mesma luz do terminal canônico)
  const vZexPost = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.2, 0.5), M('#1d2024', { metal: .7, rough: .4 }));
  vZexPost.position.set(-1, 2.1, 6.5);
  const vZexLight = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.08),
    new THREE.MeshStandardMaterial({ color: '#0a1a12', emissive: '#39ff88', emissiveIntensity: 1.2, roughness: .3 }));
  vZexLight.name = 'barburhen-vitrine-station-zex';
  vZexLight.position.set(-1, 3.55, 6.5);
  vStation.add(vZexPost, vZexLight);
  // 2 linhas de trilhos paralelos à frente da plataforma + lastro + dormentes
  for (const rz of [10.5, 14.5]) {
    for (const off of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(32, 0.1, 0.14), steel);
      rail.position.set(0, 0.16, rz + off);
      vStation.add(rail);
    }
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(32, 0.12, 2.4), M('#4a4642', { rough: 1 }));
    ballast.position.set(0, 0.06, rz);
    vStation.add(ballast);
  }
  const tieMatrices = [];
  for (const rz of [10.5, 14.5]) {
    for (let i = 0; i < 11; i++) tieMatrices.push(mat4(-15 + i * 3, 0.1, rz));
  }
  instanced('barburhen-vitrine-station-ties', new THREE.BoxGeometry(0.34, 0.07, 1.7), woodDark, tieMatrices, vStation);
  vitrine.add(vStation);
  counts.vitrineStation++;

  // PARQUE EM PRIMEIRO PLANO (assinatura DOCX): coreto (2ª instância do
  // herói, mesma gramática), lago seco, 3 bancos quebrados e corpos —
  // legíveis a ~35–45 m do spawn, à esquerda do corredor.
  const bandstandPos = at(36, -16); // (47,103)
  const vBandstand = new THREE.Group();
  vBandstand.name = 'barburhen-vitrine-bandstand';
  vBandstand.position.set(bandstandPos.x, 0, bandstandPos.z);
  vBandstand.rotation.y = faceSpawn(bandstandPos.x, bandstandPos.z);
  const vbBase = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 0.9, 8), stone);
  vbBase.position.y = 0.45;
  const vbMoss = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.15, 0.45, 8), moss);
  vbMoss.position.y = 0.75;
  vbMoss.name = 'barburhen-vitrine-bandstand-moss';
  vBandstand.add(vbBase, vbMoss);
  stepBoxes(vBandstand, [[0, 0.15, 4.7, 2.2, 0.31, 0.9], [0, 0.3, 4.15, 2.2, 0.6, 0.9]], stone);
  const vbColGeo = new THREE.CylinderGeometry(0.16, 0.21, 4.4, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    if (i === 2) { // coluna tombada, como no herói do Parque
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.8, 6), woodDark);
      stump.position.set(Math.cos(a) * 2.9, 1.3, Math.sin(a) * 2.9);
      stump.rotation.z = 0.18;
      const fallen = new THREE.Mesh(vbColGeo, woodDark);
      fallen.name = 'barburhen-vitrine-bandstand-fallen-column';
      fallen.rotation.z = Math.PI / 2;
      fallen.rotation.y = a * 0.5;
      fallen.position.set(Math.cos(a) * 6.3, 0.21, Math.sin(a) * 6.3);
      vBandstand.add(stump, fallen);
      continue;
    }
    const post = new THREE.Mesh(vbColGeo, woodDark);
    post.position.set(Math.cos(a) * 2.9, 0.9 + 2.2, Math.sin(a) * 2.9);
    vBandstand.add(post);
  }
  const vbRoof = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.3, 8), rust);
  vbRoof.position.y = 0.9 + 4.4 + 1.15;
  vbRoof.name = 'barburhen-vitrine-bandstand-roof';
  const vbFinial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 5), M('#5c6b66', { rough: .9 }));
  vbFinial.position.y = 0.9 + 4.4 + 2.3 + 0.15;
  vBandstand.add(vbRoof, vbFinial);
  vitrine.add(vBandstand);
  counts.vitrineBandstand++;

  // lago seco da vitrine: bacia de barro rachado com grietas e anel de musgo
  const lakePos = rel(34, 108);
  const vLake = new THREE.Group();
  vLake.name = 'barburhen-vitrine-dry-lake';
  vLake.position.set(lakePos.x, 0, lakePos.z);
  const vLakeDisc = new THREE.Mesh(new THREE.CircleGeometry(7.5, 24), mud);
  vLakeDisc.rotation.x = -Math.PI / 2;
  vLakeDisc.position.y = 0.06;
  vLakeDisc.receiveShadow = true;
  vLakeDisc.name = 'barburhen-vitrine-dry-lake-disc';
  vLake.add(vLakeDisc);
  const crackMatrices = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const len = 3.5 + (i % 3) * 1.1;
    crackMatrices.push(mat4(Math.cos(a) * len * 0.32, 0.08, Math.sin(a) * len * 0.32, -a));
  }
  instanced('barburhen-vitrine-dry-lake-cracks', new THREE.BoxGeometry(4.6, 0.02, 0.16), M('#4a3524', { rough: 1 }), crackMatrices, vLake);
  const vLakeMoss = new THREE.Mesh(new THREE.TorusGeometry(7.1, 0.5, 6, 24), moss);
  vLakeMoss.rotation.x = -Math.PI / 2;
  vLakeMoss.position.y = 0.1;
  vLakeMoss.scale.z = 0.35;
  vLake.add(vLakeMoss);
  instanced('barburhen-vitrine-dry-lake-tufts', new THREE.ConeGeometry(0.5, 0.9, 5), moss,
    [0.6, 2.2, 3.9, 5.4].map((a) => mat4(Math.cos(a) * 6.4, 0.45, Math.sin(a) * 6.4)), vLake);
  vitrine.add(vLake);
  counts.vitrineDryLake++;

  // bancos quebrados (gramática do builder brokenbench, escala de leitura):
  // assento estourado, ripa caída, encosto torto e musgo no assento.
  // Peças instanciadas por tipo (3 bancos = 5 draw calls).
  const benchSpots = [
    { ...rel(41.5, 99.5), ry: 0.7 }, { ...rel(39, 111), ry: -0.5 }, { ...rel(52, 108), ry: 2.4 },
  ];
  const benchParts = [
    { geo: new THREE.BoxGeometry(2.1, 0.11, 0.68), mat: woodDark, m: mat4(-0.48, 0.68, 0, 0, 0, 0.06) },
    { geo: new THREE.BoxGeometry(0.9, 0.11, 0.68), mat: woodDark, m: mat4(0.84, 0.48, 0.16, 0.4, 0, -0.32) },
    { geo: new THREE.BoxGeometry(0.14, 0.68, 0.64), mat: woodDark, m: mat4(-0.8, 0.34, 0) },
    { geo: new THREE.BoxGeometry(2, 0.48, 0.1), mat: woodDark, m: mat4(-0.48, 1, -0.36, 0, 0.25, -0.07) },
    { geo: new THREE.BoxGeometry(1.1, 0.05, 0.55), mat: moss, m: mat4(-0.56, 0.76, 0) },
  ];
  benchParts.forEach((part, pi) => {
    instanced(`barburhen-vitrine-bench-part-${pi}`, part.geo, part.mat,
      benchSpots.map((b) => mat4(b.x, 0, b.z, b.ry).multiply(part.m)));
  });
  counts.vitrineBenches += benchSpots.length;

  // corpos que não despawnam (gramática rotcorpse, lore DOCX): torso caído,
  // crânio, costela, braço, mancha escura e trepadeiras — instanciados.
  const corpseSpots = [
    { ...rel(44, 98.5), ry: 0.9 }, { ...rel(37.5, 103.5), ry: -1.8 }, { ...rel(52, 82), ry: 2.6 },
  ];
  const corpseParts = [
    { geo: new THREE.CircleGeometry(1.05, 12), mat: M('#171712', { rough: 1 }), m: mat4(0, 0.03, 0, 0, -Math.PI / 2, 0) },
    { geo: new THREE.SphereGeometry(0.36, 8, 6), mat: M('#5a5244', { rough: .98 }), m: mat4(0, 0.18, 0) },
    { geo: new THREE.SphereGeometry(0.14, 7, 6), mat: bone, m: mat4(0, 0.2, 0.85) },
    { geo: new THREE.TorusGeometry(0.24, 0.033, 5, 9, Math.PI), mat: bone, m: mat4(0, 0.24, 0.15, 0, Math.PI / 2, Math.PI) },
    { geo: new THREE.CylinderGeometry(0.06, 0.045, 0.75, 5), mat: bone, m: mat4(0.45, 0.1, 0.27, 0.5, 0, Math.PI / 2) },
    { geo: new THREE.BoxGeometry(1.35, 0.03, 0.24), mat: moss, m: mat4(0, 0.22, -0.1, 0.4) },
  ];
  corpseParts.forEach((part, pi) => {
    const im = instanced(`barburhen-vitrine-corpse-part-${pi}`, part.geo, part.mat,
      corpseSpots.map((c) => mat4(c.x, 0, c.z, c.ry).multiply(part.m)));
    if (pi === 1) im.name = 'barburhen-vitrine-corpses'; // torso = marcador do grupo
  });
  counts.vitrineCorpses += corpseSpots.length;

  // construção inacabada (gramática skeleton, escala de lugar) à direita do
  // corredor: 4 pilares + 2 lajes cruas + vergalhão + musgo tomando a laje.
  const skeletonPos = rel(52, 58);
  const vSkeleton = new THREE.Group();
  vSkeleton.name = 'barburhen-vitrine-skeleton';
  vSkeleton.position.set(skeletonPos.x, 0, skeletonPos.z);
  vSkeleton.rotation.y = faceSpawn(skeletonPos.x, skeletonPos.z) + 0.3;
  instanced('barburhen-vitrine-skeleton-pillars', new THREE.BoxGeometry(0.55, 7, 0.55), concrete,
    [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].map(([x, z]) => mat4(x, 3.5, z)), vSkeleton);
  for (const y of [3.4, 6.9]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 6), concrete);
    slab.position.y = y;
    vSkeleton.add(slab);
  }
  const slabMoss = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, 1.1), moss);
  slabMoss.position.set(0, 7.15, 2.5);
  vSkeleton.add(slabMoss);
  instanced('barburhen-vitrine-skeleton-rebar', new THREE.CylinderGeometry(0.035, 0.035, 1.5, 4), rust,
    [[-1.8, -1.2], [0, -1.2], [1.8, -1.2], [-0.9, 1.2], [0.9, 1.2]].map(([x, z], i) => mat4(x, 7.8, z, 0, 0, i % 2 ? 0.12 : -0.1)), vSkeleton);
  vitrine.add(vSkeleton);
  counts.vitrineSkeleton++;

  // carro queimado (gramática burntcar) na margem do corredor, musgo no teto
  const carPos = rel(66, 90);
  const vCar = new THREE.Group();
  vCar.name = 'barburhen-vitrine-burnt-car';
  vCar.position.set(carPos.x, 0, carPos.z);
  vCar.rotation.y = 0.85;
  const carBody = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.05, 1.85), burnt);
  carBody.position.y = 1.05;
  const carCabin = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.82, 1.65), burnt);
  carCabin.position.set(-0.2, 1.92, 0);
  const carMoss = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.2), moss);
  carMoss.position.set(-0.3, 2.38, 0.15);
  vCar.add(carBody, carCabin, carMoss);
  instanced('barburhen-vitrine-burnt-car-wheels', new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10), burnt,
    [[-1.2, 0.93], [1.2, 0.93], [-1.2, -0.93], [1.2, -0.93]].map(([x, z]) => mat4(x, 0.5, z, 0, Math.PI / 2, 0)), vCar);
  vitrine.add(vCar);
  counts.vitrineBurntCar++;

  // tanque + bunker da vitrine ao fundo do corredor (2ª instância dos
  // heróis, nomes próprios — as posições pinadas dos originais não mudam)
  const vTankGroup = new THREE.Group();
  vTankGroup.name = 'barburhen-vitrine-tank';
  const tankPos = at(78, 6); // (43,56)
  vTankGroup.position.set(tankPos.x, 0, tankPos.z);
  vTankGroup.rotation.y = faceSpawn(tankPos.x, tankPos.z) + 0.6;
  const vHull = new THREE.Mesh(hullGeo, rust);
  vHull.position.y = 0.8;
  const vTurret = new THREE.Mesh(turretGeo, steel);
  vTurret.position.y = 2;
  const vBarrel = new THREE.Mesh(barrelGeo, steel);
  vBarrel.rotation.z = Math.PI / 2;
  vBarrel.position.set(2.4, 2, 0);
  const vTankMoss = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.6), moss);
  vTankMoss.position.set(-0.8, 1.66, 0.4);
  vTankGroup.add(vHull, vTurret, vBarrel, vTankMoss);
  vitrine.add(vTankGroup);
  counts.vitrineTank++;

  const vBunker = new THREE.Group();
  vBunker.name = 'barburhen-vitrine-bunker';
  const bunkerPos = at(92, -16); // (17,56)
  vBunker.position.set(bunkerPos.x, 0, bunkerPos.z);
  vBunker.rotation.y = faceSpawn(bunkerPos.x, bunkerPos.z);
  hollowWalls(vBunker, { w: 8.6, d: 6.0, h: 2.6, mat: concrete });
  const vbRoofSlab = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 6), M('#7a7568', { rough: .95 }));
  vbRoofSlab.position.y = 2.85;
  const vbBunkerMoss = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.14, 0.9), moss);
  vbBunkerMoss.position.set(0, 3.14, 2.6);
  vBunker.add(vbRoofSlab, vbBunkerMoss);
  vitrine.add(vBunker);
  counts.vitrineBunker++;

  // árvores mortas da vitrine (gramática deadtree) — a floresta tomando a
  // cidade também é esqueleto de árvore sobre o parque e a estação
  const deadTreeSpots = [{ ...rel(30, 98), ry: 0.4 }, { ...rel(58, 72), ry: 2.1 }];
  instanced('barburhen-vitrine-dead-tree-trunks', new THREE.CylinderGeometry(0.16, 0.3, 4.8, 6), burnt,
    deadTreeSpots.map((t) => mat4(t.x, 2.4, t.z, t.ry, 0, 0.06)));
  const branchMatrices = [];
  for (const t of deadTreeSpots) {
    for (let i = 0; i < 3; i++) {
      branchMatrices.push(mat4(t.x, 0, t.z, t.ry)
        .multiply(mat4(Math.sin(i * 2.1) * 0.7, 2.9 + i * 0.75, Math.cos(i * 2.1) * 0.7, 0, Math.cos(i * 2.1) * 0.9, Math.sin(i * 2.1) * 0.9)));
    }
  }
  instanced('barburhen-vitrine-dead-tree-branches', new THREE.CylinderGeometry(0.05, 0.11, 2.1, 5), burnt, branchMatrices);
  counts.vitrineDeadTrees += deadTreeSpots.length;

  // DETALHE EXPLÍCITO POSICIONADO (escala por preset via dressingFactor):
  // musgo e grama tomando as ruínas onde o jogador olha — manchas de musgo,
  // tufos de grama invasora, asfalto rachado com musgo nas juntas
  // (crackasphalt) e entulho (rubble), em pontos fixos ao redor do parque,
  // da estação, dos trilhos e das margens do corredor. Instanciados: o
  // tier muda a CONTAGEM de instâncias, não o nº de draw calls.
  const scaled = (n) => Math.round(n * dressingFactor);
  const relSpots = (spots) => spots.map(([x, z]) => { const q = rel(x, z); return [q.x, q.z]; }); // Fase 12.1
  const mossSpots = relSpots([
    [45, 106], [50, 99], [36, 100], [31, 104], [42, 112], [55, 104], [48, 92],
    [44, 80], [34, 82], [28, 90], [58, 64], [63, 93], [69, 87], [40, 66],
  ]);
  counts.vitrineMoss = scaled(mossSpots.length);
  instanced('barburhen-vitrine-moss-patches', new THREE.CylinderGeometry(1.7, 1.9, 0.14, 9), moss,
    mossSpots.slice(0, counts.vitrineMoss).map(([x, z], i) => mat4(x, 0.07, z, i * 0.7, 0, 0, 0.8 + (i % 3) * 0.25)));
  const grassSpots = [];
  for (const [gx, gz] of [[46, 100], [43, 107], [38, 98], [33, 111], [51, 111], [56, 97],
    [47, 85], [41, 78], [35, 88], [60, 68], [64, 94], [45, 62]]) {
    for (let i = 0; i < 3; i++) grassSpots.push([gx + Math.sin(i * 2.4) * 0.9, gz + Math.cos(i * 1.9) * 0.9]);
  }
  grassSpots.splice(0, grassSpots.length, ...relSpots(grassSpots)); // Fase 12.1
  counts.vitrineGrass = scaled(grassSpots.length);
  instanced('barburhen-vitrine-grass-tufts', new THREE.ConeGeometry(0.34, 0.85, 5), M('#5d7a34', { rough: .92 }),
    grassSpots.slice(0, counts.vitrineGrass).map(([x, z], i) => mat4(x, 0.4, z, i * 1.3, 0, (i % 3 - 1) * 0.14, 0.85 + (i % 4) * 0.18)));
  const crackSpots = relSpots([[58, 102], [54, 94], [49, 88], [44, 74], [62, 82], [38, 70]]);
  counts.vitrineCracks = scaled(crackSpots.length);
  instanced('barburhen-vitrine-crack-asphalt', new THREE.BoxGeometry(4.2, 0.09, 3), M('#3c3a36', { rough: 1 }),
    crackSpots.slice(0, counts.vitrineCracks).map(([x, z], i) => mat4(x, 0.05, z, i * 0.55)));
  const rubbleSpots = [];
  for (const [rx, rz] of [[53, 95], [30, 86], [57, 61], [47, 58], [24, 62]]) {
    for (let i = 0; i < 3; i++) rubbleSpots.push([rx + Math.sin(i * 2.4) * 0.8, rz + Math.cos(i * 1.7) * 0.8]);
  }
  rubbleSpots.splice(0, rubbleSpots.length, ...relSpots(rubbleSpots)); // Fase 12.1
  counts.vitrineRubble = scaled(rubbleSpots.length);
  instanced('barburhen-vitrine-rubble', new THREE.DodecahedronGeometry(0.42, 0), stone,
    rubbleSpots.slice(0, counts.vitrineRubble).map(([x, z], i) => mat4(x, 0.26, z, i * 1.1, i * 0.7, 0, 0.7 + (i % 3) * 0.35)));

  // Fase 3 — chuva ácida (W1 "Água da Morte"): o farol da estação
  // ESTROBOSCOPIA em verde-ácido enquanto o drizzle vive e a fumaça das
  // chaminés engrossa (mesma gramática do beaconPulse do CIGKV). Antes o
  // cenário ignorava o hazard ("reação nula") embora o sim já emitisse
  // 'acidRain' e o SurvivalFX já empurrasse kind 'acid' aos marcos.
  // Fase B: o farol da estação da vitrine estroboscopia junto — a leitura
  // próxima do mesmo sinal.
  const acidPulse = (dt, t) => {
    const boost = hazard?.kind === 'acid' ? hazard.boost : 0;
    const speed = 2.2 + boost * 11;
    const intensity = 0.8 + Math.sin(t * speed) * (0.5 + boost * 0.5);
    beaconMat.emissiveIntensity = intensity;
    vitrineBeaconMat.emissiveIntensity = intensity;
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
  // Fase 12.2 — Priadus 5× em área: posições dos marcos ×√5 (geometria e
  // tamanhos intactos, padrão 12.1); a vitrine do corredor é relativa ao
  // spawn e desliza sozinha com os offsets preservados.
  const S = linearScaleFor(scenario.id);
  const counts = { waterPlane: 0, temple: 0, coralDomes: 0, mangroves: 0, angkorTemple: 0, heroLake: 0, heroIsles: 0, heroBridges: 0, matadouro: 0, heroFlora: 0, heroSkeletons: 0, heroCroc: 0, heroVulture: 0, vitrineTemple: 0, vitrineStatues: 0, vitrineBraziers: 0, vitrineLake: 0, vitrineIsles: 0, vitrineBridges: 0, vitrineCoralDomes: 0, vitrineMangroves: 0, vitrineFlora: 0 }; // Fase B: vitrine+POI do Templo Antigo no corredor do spawn
  // lâmina d'água do arquipélago — ANEL no horizonte (190→360 m): a arena
  // permanece seca (gameplay intacto) e o mundo vira ilhas cercadas d'água.
  const water = new THREE.Mesh(
    new THREE.RingGeometry(190 * S, 360 * S, 48),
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
  const s0 = ringSpot(rng, 1.4, S);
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
  const portal = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, .5), M('#8a76a0', { emissive: '#5a3a6e', ei: .35 })); // portal violeta de esporos (12.2)
  portal.position.set(0, 1.6, -7.2);
  ziggurat.add(portal);
  group.add(ziggurat);
  counts.temple++;
  // domos de coral (laboratório coral): cascas esféricas + tubos
  const domeMat = M('#6b7263', { rough: .95 }); // Fase 12.2: domo de pedra com limo, não coral rosa
  const tubeMat = M('#5c6b52', { rough: .9 }); // juncos de pedra/mangue
  const domeGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const tubeGeo = new THREE.CylinderGeometry(.22, .3, 1, 6);
  const domes = new THREE.InstancedMesh(domeGeo, domeMat, 5);
  const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, 10);
  domes.name = 'priadus-coral-domes';
  tubes.name = 'priadus-coral-tubes';
  const coralDummy = new THREE.Object3D();
  let tubeIndex = 0;
  for (let i = 0; i < 5; i++) {
    const s = ringSpot(rng, 1.4, S);
    const domeRadius = 3.4 + rng.next() * 1.8;
    coralDummy.position.set(s.x, .3, s.z);
    coralDummy.rotation.set(0, 0, 0);
    coralDummy.scale.setScalar(domeRadius);
    coralDummy.updateMatrix();
    domes.setMatrixAt(i, coralDummy.matrix);
    varyInstanceHue(domes, i, rng, '#6b7263'); // cada domo com matiz própria
    for (let tIdx = 0; tIdx < 2; tIdx++) {
      const tubeHeight = 2.4 + rng.next() * 2;
      coralDummy.position.set(s.x + (rng.next() - .5) * 5, 1.4, s.z + (rng.next() - .5) * 5);
      coralDummy.rotation.set(0, 0, (rng.next() - .5) * .5);
      coralDummy.scale.set(1, tubeHeight, 1);
      coralDummy.updateMatrix();
      varyInstanceHue(tubes, tubeIndex, rng, '#5c6b52'); // tubos sem cópia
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
    const s = ringSpot(rng, .8, S);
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
  const sporeGreen = M('#5e8a44', { emissive: '#3a5c22', ei: .25, rough: .7 }); // PRIADUS REALISMO: sem neon
  const carnivoreSkin = priadusPbrMaterial('pitcher-leaf');
  const crocodileSkin = priadusPbrMaterial('crocodile-scales');
  const mangroveBrown = M('#4a3220', { rough: .95 });
  const mistGrey = M('#a8b8a0', { rough: .9 });
  const templeStone = ghostWallMaterial('#6e6455'); // PRIADUS REALISMO: pedra texturizada com limo/rachadura (caixa bege lisa lia castelo de brinquedo)
  const templeMoss = M('#3d5a34', { rough: 1 });
  const sporeViolet = (ei = .35) => { // PRIADUS REALISMO: violeta contido, não esfera neon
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
  temple.position.set(100 * S, 0, 110 * S);
  temple.rotation.y = Math.atan2(-100, -110); // direção ao centro invariante à escala // portão (+z local) para o centro
  let tw = 14;
  for (let tier = 0; tier < 3; tier++) {
    const tierGeo = new THREE.BoxGeometry(tw, 3, tw);
    scaleBoxUVs(tierGeo, tw, 3, tw, 6, { fullVertical: true }); // pedra em escala real
    const body = new THREE.Mesh(tierGeo, templeStone);
    body.position.y = 1.5 + tier * 3;
    body.rotation.y = tier * .06;
    temple.add(body);
    tw *= .72;
  }
  const cap = new THREE.Mesh(frustumPrism({ wB: 4.5, wT: 1.5, lB: 4.5, lT: 1.5, h: 1.6 }), templeStone);
  cap.position.y = 9.0; // base no topo do 3º terraço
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
    shaft.position.y = 0; // base do prisma na base do grupo (cone em h·0,62)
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
  heroLake.position.set(-125 * S, 0, -125 * S);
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
  // jacaré tomando sol na ilhota (corpo orgânico + escamas + olhos âmbar/pupilas)
  const basking = new THREE.Group();
  basking.name = 'priadus-hero-croc';
  const cBodyGeo = new THREE.SphereGeometry(.5, 12, 8);
  cBodyGeo.rotateZ(Math.PI / 2);
  const cBody = new THREE.Mesh(cBodyGeo, crocodileSkin);
  cBody.scale.set(2.2, .4, .7);
  cBody.position.y = .75;
  const cTail = new THREE.Mesh(new THREE.ConeGeometry(.22, 1.6, 7), crocodileSkin);
  cTail.rotation.z = Math.PI / 2;
  cTail.position.set(-1.8, .7, 0);
  const cJawGeo = new THREE.SphereGeometry(.5, 10, 7);
  cJawGeo.rotateZ(Math.PI / 2);
  const cJaw = new THREE.Mesh(cJawGeo, crocodileSkin);
  cJaw.scale.set(.9, .15, .5);
  cJaw.position.set(1.4, .8, 0);
  const cEyeL = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), M('#b08a45', { rough: .25 }));
  cEyeL.position.set(1.1, 1.0, .22);
  const cEyeR = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), M('#b08a45', { rough: .25 }));
  cEyeR.position.set(1.1, 1.0, -.22);
  const cPupilL = new THREE.Mesh(new THREE.SphereGeometry(.025, 6, 4), M('#17130d', { rough: .18 }));
  const cPupilR = cPupilL.clone();
  cPupilL.position.set(1.16, 1.0, .22);
  cPupilR.position.set(1.16, 1.0, -.22);
  basking.add(cBody, cTail, cJaw, cEyeL, cEyeR, cPupilL, cPupilR);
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
  slaughter.position.set(-100 * S, 0, 45 * S);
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
    { x: -110 * S, z: -110 * S, pitchers: 2, traps: 1, sacs: 1 },
    { x: 88 * S, z: 118 * S, pitchers: 1, traps: 1, sacs: 1 },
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
      const pod = new THREE.Mesh(new THREE.SphereGeometry(.65, 8, 6, 0, Math.PI * 2, 0, Math.PI * .55), carnivoreSkin);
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
      const jawTop = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6, 0, Math.PI * 2, 0, Math.PI * .5), carnivoreSkin);
      jawTop.scale.set(1, .55, 1);
      jawTop.position.y = 1.55;
      jawTop.rotation.x = .5;
      const jawBot = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), carnivoreSkin);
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
  for (const [sx, sz, srot] of [[-118 * S, -112 * S, .7], [112 * S, 118 * S, 2.4]]) {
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


  // ---------- Fase B (gráficos dos mundos, 2026-12-13) — VITRINE DE
  // PRIADUS + POI VISITÁVEL DO TEMPLO ANTIGO ----------
  // Os heróis da Fase 4a vivem dentro da arena, mas longe do pouso: templo
  // Angkor a ~181 m do spawn (-80,125) e lago herói a ~254 m — fora do
  // primeiro quadro e da névoa de esporos. Padrão Fase 2.3 (vitrine do
  // CIGKV) + Fase 5 (Arukheea): segunda instância das estruturas-assinatura
  // no corredor spawn→centro, ≤100 m do spawn, no frustum inicial (olhar
  // para o centro), posições FIXAS (zero rng — o stream do anel não muda),
  // sem colliders novos, legível igual em low e high (marco nunca sai nem
  // encolhe por preset). O anel e os heróis seguem intactos: a vitrine
  // SOMA, não substitui. A neblina de esporos visível (hazard) é da
  // frente Fase A — aqui só a geometria-assinatura posicionada.
  const vitrineFlames = [];
  {
    const spawn = scenario.playerSpawn ?? { x: -179, z: 280 }; // Fase 12.2 spawn 5×
    const axisLen = Math.hypot(-spawn.x, -spawn.z) || 1;
    const AX = -spawn.x / axisLen, AZ = -spawn.z / axisLen; // spawn→centro
    const SX = -AZ, SZ = AX;                                // lateral
    const at = (along, lateral) => ({
      x: spawn.x + AX * along + SX * lateral,
      z: spawn.z + AZ * along + SZ * lateral,
    });
    const faceSpawn = (x, z) => Math.atan2(spawn.x - x, spawn.z - z);
    const vname = (n) => `priadus-vitrine-${n}`;

    // --- POI: TEMPLO ANTIGO visitável (along 60, lateral +15 → ~61,8 m do
    // spawn, 14° do eixo do olhar inicial). Lugar composto da gramática do
    // templo Angkor (terraços, prasat, escadaria, portão, estátuas) em
    // escala de lugar: base 13 m, ~14,2 m de altura com a prasat central,
    // calçada de pedra vindo em direção ao spawn, braseiros acesos,
    // limo/raízes tomando a pedra e sacos de esporo violeta no portão
    // (pulsam no sporePulse existente). Portão (+z local) para o spawn.
    const templePos = at(62, 2); // Fase 10 (#583): slot real TPS, builder+colisor juntos
    const poi = new THREE.Group();
    poi.name = vname('templo-antigo');
    poi.position.set(templePos.x, 0, templePos.z);
    poi.rotation.y = faceSpawn(templePos.x, templePos.z);
    let poiW = 13;
    for (let tier = 0; tier < 3; tier++) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(poiW, 2.6, poiW), templeStone);
      body.position.y = 1.3 + tier * 2.6;
      body.rotation.y = tier * .05;
      body.name = vname('templo-terraco');
      poi.add(body);
      poiW *= .74;
    }
    const poiCap = new THREE.Mesh(frustumPrism({ wB: 4.2, wT: 1.4, lB: 4.2, lT: 1.4, h: 1.6 }), templeStone);
    poiCap.position.y = 7.8; // base no topo do 3º terraço
    poiCap.name = vname('templo-capitel');
    poi.add(poiCap);
    const poiPrasat = (x, z, baseY, w, h, name) => {
      const tower = new THREE.Group();
      tower.name = name;
      const shaft = new THREE.Mesh(frustumPrism({ wB: w, wT: w * .55, lB: w, lT: w * .55, h: h * .62 }), templeStone);
      shaft.position.y = 0; // base do prisma na base do grupo (cone em h·0,62)
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(w * .42, h * .38, 8), templeMoss);
      lotus.position.y = h * .62 + h * .19;
      tower.add(shaft, lotus);
      tower.position.set(x, baseY, z);
      poi.add(tower);
    };
    poiPrasat(0, 0, 9.4, 2.4, 4.8, vname('templo-prasat-central'));
    for (const [px, pz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
      poiPrasat(px, pz, 7.8, 1.5, 3.2, vname('templo-prasat'));
    }
    // escadaria do portão ao terraço superior (face do spawn)
    const poiStair = new THREE.Group();
    poiStair.name = vname('templo-escadaria');
    for (let i = 0; i < 8; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3, .55, 1.1), i % 3 === 2 ? templeMoss : templeStone);
      step.position.set(0, .28 + i * .95, 7.2 - i * .8);
      poiStair.add(step);
    }
    poi.add(poiStair);
    // portão esculpido: jambas + lintel de limo + vão escuro
    for (const sx of [-1.5, 1.5]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(.65, 3.6, .85), templeStone);
      jamb.position.set(sx, 1.8, 6.6);
      jamb.name = vname('templo-portao-jamba');
      poi.add(jamb);
    }
    const poiLintel = new THREE.Mesh(new THREE.BoxGeometry(3.9, .75, .95), templeMoss);
    poiLintel.position.set(0, 3.85, 6.6);
    poiLintel.name = vname('templo-portao-lintel');
    const poiGateDark = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), M('#141210', { rough: 1 }));
    poiGateDark.position.set(0, 1.6, 6.68);
    poiGateDark.name = vname('templo-portao');
    poi.add(poiLintel, poiGateDark);
    // calçada de pedra do portão em direção ao spawn (6 lajes + limo)
    for (let i = 0; i < 6; i++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, .18, 1.6), i % 2 ? mistGrey : templeStone);
      slab.position.set((i % 2 ? .18 : -.18), .09, 8.4 + i * 1.7);
      slab.rotation.y = (i % 2 ? -.05 : .05);
      slab.name = vname('templo-calcada');
      poi.add(slab);
    }
    // 2 estátuas guardiãs ladeando a calçada
    for (const sx of [-4.6, 4.6]) {
      const statue = new THREE.Group();
      statue.name = vname('templo-estatua');
      const sBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, .8, 1.1), templeStone);
      sBase.position.y = .4;
      const sBody = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.4, .95), templeStone);
      sBody.position.y = 2.0;
      const sHead = new THREE.Mesh(new THREE.BoxGeometry(.6, .65, .6), templeMoss);
      sHead.position.y = 3.5;
      statue.add(sBase, sBody, sHead);
      statue.position.set(sx, 0, 8.6);
      poi.add(statue);
      counts.vitrineStatues++;
    }
    // 2 braseiros acesos na entrada (chama cintila no animator abaixo)
    for (const [bi, sx] of [-3.2, 3.2].entries()) {
      const brazier = new THREE.Group();
      brazier.name = vname('templo-braseiro');
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 1.1, 6), templeStone);
      post.position.y = .55;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.55, .34, .4, 10), M('#3a342c', { rough: .95 }));
      bowl.position.y = 1.3;
      const flame = createFlame({
        radius: .3, height: .8, name: vname('templo-braseiro-chama'),
        phase: bi * 2.4, emissive: '#ff8c1e', color: '#ffb347', intensity: 1.6,
      });
      flame.position.y = 1.85;
      brazier.add(post, bowl, flame);
      brazier.position.set(sx, 0, 10.4);
      poi.add(brazier);
      vitrineFlames.push(flame);
      counts.vitrineBraziers++;
    }
    // limo tomando os terraços + raízes na base + coluna tombada
    for (const [mx, my, mz] of [[3.8, 2.66, 4.6], [-4.2, 2.66, -3.8], [2.6, 5.26, -2.8], [-2.8, 5.26, 3.2]]) {
      const moss = new THREE.Mesh(new THREE.BoxGeometry(2.8, .12, 1.1), templeMoss);
      moss.position.set(mx, my, mz);
      moss.rotation.y = mx * .18;
      moss.name = vname('templo-limo');
      poi.add(moss);
    }
    for (const [rx, rz, rrot] of [[-6.2, 5.4, .7], [6.2, 4.8, -.6], [-5.8, -5.6, 2.4], [6.0, -5.2, -2.2]]) {
      const root = new THREE.Mesh(new THREE.CylinderGeometry(.09, .17, 3.4, 5), mangroveBrown);
      root.position.set(rx, .5, rz);
      root.rotation.set(Math.sin(rrot) * .95, 0, -Math.cos(rrot) * .95);
      root.name = vname('templo-raiz');
      poi.add(root);
    }
    const fallenColumn = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 3.6, 8), templeStone);
    fallenColumn.rotation.z = Math.PI / 2;
    fallenColumn.rotation.y = .5;
    fallenColumn.position.set(-7.6, .42, 9.2);
    fallenColumn.name = vname('templo-coluna-tombada');
    const fallenCapital = new THREE.Mesh(new THREE.BoxGeometry(1, .7, 1), templeMoss);
    fallenCapital.position.set(-5.6, .35, 10.6);
    fallenCapital.rotation.y = .8;
    fallenCapital.name = vname('templo-capitel-tombado');
    poi.add(fallenColumn, fallenCapital);
    // sacos de esporo violeta flanqueando o portão (pulso alucinógeno)
    for (const sx of [-2.6, 2.6]) {
      const sac = new THREE.Mesh(new THREE.SphereGeometry(.6, 8, 6), sporeViolet());
      sac.position.set(sx, .6, 7.4);
      sac.name = vname('templo-esporo');
      poi.add(sac);
    }
    heroes.add(poi);
    counts.vitrineTemple++;

    // --- VITRINE DO LAGO (along 38, lateral -24 → ~44,9 m do spawn, 32°
    // do eixo): espelho d'água escura r 8 m com 3 ilhotas, 2 pontes em
    // deterioração, juncos, domos de coral (5, cardinalidade DOCX) e
    // mangue (6 troncos+copas instanciados) na margem — a assinatura
    // completa do DOCX onde o jogador olha, sem duplicar o hazard.
    const lakePos = at(38, -24);
    const vLake = new THREE.Group();
    vLake.name = vname('lago');
    vLake.position.set(lakePos.x, 0, lakePos.z);
    vLake.rotation.y = faceSpawn(lakePos.x, lakePos.z);
    const vWater = new THREE.Mesh(new THREE.CircleGeometry(8, 32), darkWater);
    vWater.rotation.x = -Math.PI / 2;
    vWater.position.y = .08;
    vWater.name = vname('lago-espelho');
    const vShallow = new THREE.Mesh(
      new THREE.CircleGeometry(5.4, 28),
      new THREE.MeshStandardMaterial({ color: '#2e6b63', roughness: .1, metalness: .25, transparent: true, opacity: .55 }),
    );
    vShallow.rotation.x = -Math.PI / 2;
    vShallow.position.y = .11;
    vShallow.name = vname('lago-raso');
    const vRim = new THREE.Mesh(new THREE.TorusGeometry(8, .65, 6, 36), mangroveBrown);
    vRim.rotation.x = -Math.PI / 2;
    vRim.position.y = .06;
    vRim.scale.z = .3;
    vRim.name = vname('lago-margem-lama');
    vLake.add(vWater, vShallow, vRim);
    for (const [ix, iz] of [[3, 1.6], [-3.8, 2.4], [0, -3.8]]) {
      const isle = new THREE.Group();
      isle.name = vname('lago-ilhota');
      const mound = new THREE.Mesh(new THREE.SphereGeometry(1.35, 8, 6), mangroveBrown);
      mound.scale.set(1, .45, 1);
      mound.position.y = .28;
      const sapTrunk = new THREE.Mesh(new THREE.CylinderGeometry(.08, .14, 1.5, 5), mangroveBrown);
      sapTrunk.position.y = 1.1;
      sapTrunk.rotation.z = .14;
      const sapTop = new THREE.Mesh(new THREE.SphereGeometry(.72, 7, 5), swampGreen);
      sapTop.position.y = 2.0;
      isle.add(mound, sapTrunk, sapTop);
      isle.position.set(ix, 0, iz);
      vLake.add(isle);
      counts.vitrineIsles++;
    }
    for (const [bx, bz, brot] of [[-7.4, -1.6, .5], [1.6, 7.4, 1.9]]) {
      const bridge = new THREE.Group();
      bridge.name = vname('lago-ponte');
      bridge.position.set(bx, 0, bz);
      bridge.rotation.y = brot;
      for (let p = 0; p < 4; p++) {
        if (p === 2) continue; // prancha FALTANDO — vão cedido (deterioração DOCX)
        const plank = new THREE.Mesh(new THREE.BoxGeometry(1.6, .08, .5), mangroveBrown);
        plank.position.set(-2.4 + p * 1.6, .45 + (p === 3 ? -.18 : 0), 0);
        plank.rotation.z = p === 3 ? -.16 : (p === 1 ? .1 : 0);
        bridge.add(plank);
      }
      for (const px of [-2.8, 2.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.1, 5), mangroveBrown);
        post.position.set(px, .5, .3);
        post.rotation.z = px < 0 ? .22 : -.18;
        bridge.add(post);
      }
      vLake.add(bridge);
      counts.vitrineBridges++;
    }
    // juncos na margem (lote instanciado, 8 tufos)
    const reeds = new THREE.InstancedMesh(new THREE.ConeGeometry(.16, 1.5, 5), swampGreen, 8);
    reeds.name = vname('lago-juncos');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + .45;
      dummy.position.set(Math.cos(a) * 7.7, .75, Math.sin(a) * 7.7);
      dummy.rotation.set(0, 0, i % 2 ? .13 : -.11);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    }
    reeds.instanceMatrix.needsUpdate = true;
    reeds.computeBoundingSphere();
    vLake.add(reeds);
    // domos de coral da vitrine (5 = cardinalidade DOCX; tubos ×10)
    const vDomes = new THREE.InstancedMesh(domeGeo, domeMat, 5);
    const vTubes = new THREE.InstancedMesh(tubeGeo, tubeMat, 10);
    vDomes.name = vname('coral-domes');
    vTubes.name = vname('coral-tubes');
    let vTube = 0;
    const domeSpots = [[9.6, 3.4, 2.6], [8.8, -4.6, 2.1], [-9.4, 4.2, 2.9], [-8.6, -5.2, 1.9], [3.2, 9.8, 2.3]];
    for (let i = 0; i < domeSpots.length; i++) {
      const [dx, dz, dr] = domeSpots[i];
      coralDummy.position.set(dx, .1, dz);
      coralDummy.rotation.set(0, 0, 0);
      coralDummy.scale.setScalar(dr);
      coralDummy.updateMatrix();
      vDomes.setMatrixAt(i, coralDummy.matrix);
      for (let tIdx = 0; tIdx < 2; tIdx++) {
        coralDummy.position.set(dx + (tIdx ? 1.6 : -1.4), 1.1, dz + (tIdx ? -.9 : 1.1));
        coralDummy.rotation.set(0, 0, tIdx ? -.24 : .2);
        coralDummy.scale.set(1, 2.2 + tIdx * .7, 1);
        coralDummy.updateMatrix();
        vTubes.setMatrixAt(vTube++, coralDummy.matrix);
      }
      counts.vitrineCoralDomes++;
    }
    vDomes.instanceMatrix.needsUpdate = true;
    vTubes.instanceMatrix.needsUpdate = true;
    vDomes.computeBoundingSphere();
    vTubes.computeBoundingSphere();
    vLake.add(vDomes, vTubes);
    // mangue da vitrine (6 troncos inclinados + 6 copas, instanciados)
    const vTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 6);
    const vCanopies = new THREE.InstancedMesh(canopyGeo, canopyMat, 6);
    vTrunks.name = vname('mangrove-trunks');
    vCanopies.name = vname('mangrove-canopies');
    const mangroveSpots = [[-10.4, -1.8], [-9.8, 7.6], [10.2, 7.2], [6.4, -9.6], [-5.6, -9.8], [11, -2.6]];
    for (let i = 0; i < mangroveSpots.length; i++) {
      const [mx, mz] = mangroveSpots[i];
      dummy.position.set(mx, 2.2, mz);
      dummy.rotation.set((i % 3 - 1) * .14, i * 1.05, (i % 2 ? .16 : -.13));
      dummy.scale.setScalar(1.12);
      dummy.updateMatrix();
      vTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 4.9;
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1.05 + (i % 3) * .14);
      dummy.updateMatrix();
      vCanopies.setMatrixAt(i, dummy.matrix);
      counts.vitrineMangroves++;
    }
    vTrunks.instanceMatrix.needsUpdate = true;
    vCanopies.instanceMatrix.needsUpdate = true;
    vTrunks.computeBoundingSphere();
    vCanopies.computeBoundingSphere();
    vLake.add(vTrunks, vCanopies);
    heroes.add(vLake);
    counts.vitrineLake++;

    // --- FLORA CARNÍVORA EXPLÍCITA no corredor (primeiro plano do olhar):
    // 3 plantas-bulbo com dentes + 2 armadilhas de mandíbula com isca
    // violeta, posicionadas entre o spawn e o templo/lago.
    const pitcherAt = (along, lateral, s) => {
      const p = at(along, lateral);
      const pitcher = new THREE.Group();
      pitcher.name = vname('flora-carnivora');
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.13, .22, 1.5, 6), mangroveBrown);
      stalk.position.y = .75;
      const pod = new THREE.Mesh(new THREE.SphereGeometry(.72, 8, 6, 0, Math.PI * 2, 0, Math.PI * .55), carnivoreSkin);
      pod.position.y = 1.75;
      pod.rotation.x = Math.PI;
      pod.scale.set(1, .8, 1);
      pitcher.add(stalk, pod);
      for (let tIdx = 0; tIdx < 3; tIdx++) {
        const a = (tIdx / 3) * Math.PI * 2 + along;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(.11, .46, 4), sporeGreen);
        tooth.position.set(Math.cos(a) * .6, 1.82, Math.sin(a) * .6);
        tooth.rotation.set(Math.sin(a) * .8, 0, -Math.cos(a) * .8);
        pitcher.add(tooth);
      }
      pitcher.position.set(p.x, 0, p.z);
      pitcher.scale.setScalar(s);
      heroes.add(pitcher);
      counts.vitrineFlora++;
    };
    const trapAt = (along, lateral, s) => {
      const p = at(along, lateral);
      const trap = new THREE.Group();
      trap.name = vname('flora-armadilha');
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.15, .24, 1.5, 6), mangroveBrown);
      stem.position.y = .75;
      const jawTop = new THREE.Mesh(new THREE.SphereGeometry(.56, 8, 6, 0, Math.PI * 2, 0, Math.PI * .5), carnivoreSkin);
      jawTop.scale.set(1, .55, 1);
      jawTop.position.y = 1.78;
      jawTop.rotation.x = .5;
      const jawBot = new THREE.Mesh(new THREE.SphereGeometry(.56, 8, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), carnivoreSkin);
      jawBot.scale.set(1, .55, 1);
      jawBot.position.y = 1.66;
      jawBot.rotation.x = -.5;
      const lure = new THREE.Mesh(new THREE.SphereGeometry(.27, 8, 6), sporeViolet());
      lure.position.y = 1.72;
      trap.add(stem, jawTop, jawBot, lure);
      for (const sgn of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.CylinderGeometry(.045, .11, 2, 5), swampGreen);
        leaf.position.set(sgn * .8, .22, sgn * .45);
        leaf.rotation.z = sgn * 1.1;
        trap.add(leaf);
      }
      trap.position.set(p.x, 0, p.z);
      trap.scale.setScalar(s);
      heroes.add(trap);
      counts.vitrineFlora++;
    };
    pitcherAt(30, -9, 1.25);
    pitcherAt(44, 4, 1.45);
    pitcherAt(52, 22, 1.15);
    trapAt(36, 10, 1.3);
    trapAt(48, -14, 1.2);
  }
  // chamas dos braseiros do POI cintilam (determinístico por t, sem NaN)
  const vitrineFlameFlicker = (dt, t) => {
    for (let i = 0; i < vitrineFlames.length; i++) {
      const f = vitrineFlames[i];
      const k = 1 + Math.sin(t * 9 + i * 2.4) * .14 + Math.sin(t * 23 + i) * .06;
      f.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
      f.material.emissiveIntensity = 1.45 + Math.sin(t * 11 + i * 1.7) * .3;
      f.userData.flame.update(t);
    }
  };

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
  return { counts, animators: [waterShimmer(water, hazard), sporePulse, vitrineFlameFlicker] };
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
  // Fase 12.3 — Ckesalth 5× em área: posições dos heróis ×√5 (geometria e
  // tamanhos intactos, padrão 12.2); a vitrine é relativa ao spawn (corredor
  // spawn→centro, ver abaixo) e os marcos do anel escalam via ringSpot(S).
  const S = linearScaleFor(scenario.id);
  const counts = { mesas: 0, columns: 0, flareStack: 0, dunes: 0, resort: 0, bedouinVillage: 0, refinery: 0, oilLagoon: 0, quicksand: 0, vitrineRefinery: 0, vitrineColumns: 0, vitrineTanks: 0, vitrinePipelines: 0, vitrineChimney: 0, vitrineOilLagoon: 0, vitrineFallenPalms: 0, vitrineDunes: 0 };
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
  const boneMat = M('#e8ddc0', { rough: .9 });
  const sandDark = M('#a8875a', { rough: 1 });
  const stoneMat = M('#8a8578', { rough: .95 });
  // Chamas procedurais (flame3d): material próprio por chama; o flicker da
  // lagoa escreve emissiveIntensity em TODOS os materiais coletados aqui
  // (antes era 1 material compartilhado — mesmo efeito, sem acoplamento).
  const lagoonFlameMats = [];
  const heroFlames = []; // fogueira do vilarejo + flare: só uTime/flicker
  // rng PRÓPRIO dos heróis (seed fixa — os heróis são canônicos e não
  // variam por seed de partida); o rng compartilhado segue intocado.
  const hrng = new SeededRng('ckesalth:heroes');
  const heroes = new THREE.Group();
  heroes.name = 'ckesalth-heroes';
  // Cartela RGBA pinada sobre quad: cada fronde mantém 2 triângulos, mas a
  // alfa procedural recorta a ráquis e os folíolos, sem elevar baseline/tris.
  let palmFrondTexture;
  function getPalmFrondTexture() {
    if (palmFrondTexture) return palmFrondTexture;
    const width = 128, height = 64;
    const data = new Uint8Array(width * height * 4);
    const inTriangle = (u, v, a, b, c) => {
      const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
      const p = [u, v], d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / (width - 1), v = y / (height - 1);
        const t = THREE.MathUtils.clamp((u - .04) / .92, 0, 1);
        const center = .5 + Math.sin(t * Math.PI) * .008;
        let alpha = u > .04 && u < .96 && Math.abs(v - center) < .022;
        let rib = alpha;
        for (let i = 0; i < 13 && !alpha; i++) {
          const node = .085 + i * .069;
          if (u < node - .14 || u > node + .035) continue;
          const q = (node - .085) / .828;
          const span = .045 + .40 * Math.sin(q * Math.PI) ** .72;
          for (const side of [-1, 1]) {
            if (inTriangle(u, v,
              [node, .5], [node - .12, .5 + side * span],
              [node + .025, .5 + side * span * .78])) {
              alpha = true;
              break;
            }
          }
        }
        const i = (y * width + x) * 4;
        const grain = .82 + (((x * 17 + y * 31) % 19) / 100);
        data[i] = Math.round(255 * grain);
        data[i + 1] = Math.round(255 * (rib ? 1 : grain * .95));
        data[i + 2] = Math.round(255 * (rib ? .78 : grain * .82));
        data[i + 3] = alpha ? 255 : 0;
      }
    }
    palmFrondTexture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    palmFrondTexture.colorSpace = THREE.SRGBColorSpace;
    palmFrondTexture.magFilter = THREE.LinearFilter;
    palmFrondTexture.minFilter = THREE.LinearMipmapLinearFilter;
    palmFrondTexture.generateMipmaps = true;
    palmFrondTexture.needsUpdate = true;
    return palmFrondTexture;
  }
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: '#7a6f3c', map: getPalmFrondTexture(), roughness: .95,
    side: THREE.DoubleSide, transparent: true, alphaTest: .35, depthWrite: true,
  });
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
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .9), palmFrondMat);
      frond.position.set(3.2, .22, i * .5);
      frond.rotation.set(-1.2, 0, i * .5);
      frond.castShadow = true;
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
  resort.position.set(-70 * S, 0, -130 * S); // Fase 12.3: (-70,-130) ×√5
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
  village.position.set(80 * S, 0, -50 * S); // Fase 12.3: (80,-50) ×√5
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
  const villageFlame = createFlame({
    radius: .35, height: 1, name: 'ckesalth-village-fire', phase: .7,
    emissive: '#ff6a00', color: '#ff8c1a', intensity: 1.5,
  });
  villageFlame.position.set(0, .8, 0);
  heroFlames.push(villageFlame);
  village.add(fireRing, fireLog, villageFlame);
  const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3, 6), steel);
  bannerPole.position.set(-4, 1.5, 4);
  const bannerCloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.1), krBannerMaterial());
  bannerCloth.userData.krLogoFlag = true;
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
  // Fase 12.3: (-118,108) ×√5 com deslocamento mínimo de colisão (-9 m em x):
  // na posição ×√5 exata o tanque local (6,-8) nascia dentro da caixa fixa
  // do distrito da Refinaria (centro do distrito ×√5 + offset intacto
  // (-34,24) → caixa em (-258,236)); -9 m livra o tanque e o AABB do herói.
  refinery.position.set(-118 * S - 9, 0, 108 * S);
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
  const flareFlame = createFlame({
    radius: .8, height: 3, name: 'ckesalth-refinery-flare-flame', phase: 2.1,
    emissive: '#ff6a00', color: '#ff8c1a', intensity: 1.5,
  });
  flareFlame.position.set(10, 13.5, 6);
  heroFlames.push(flareFlame);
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
  lagoon.position.set(-46 * S, 0, 60 * S); // Fase 12.3: (-46,60) ×√5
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
  for (const [fi, [fx, fy, fz]] of [[-3, 2.5, 1], [2.5, 2.3, -2], [.5, 2.6, 3.5]].entries()) {
    const flame = createFlame({
      radius: 1.4, height: 5, name: 'ckesalth-oil-lagoon-flame', phase: fi * 2.4,
      emissive: '#ff6a00', color: '#ff8c1a', intensity: 1.5,
    });
    flame.position.set(fx, fy, fz);
    lagoon.add(flame);
    lagoonFlames.push(flame);
    lagoonFlameMats.push(flame.material);
  }
  heroes.add(lagoon);
  counts.oilLagoon++;
  const lagoonEmitters = [
    new Emitter(particles(scene), {
      origin: { x: -46 * S, y: 2.2, z: 60 * S }, // Fase 12.3: emissor acompanha a lagoa 5×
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
      origin: { x: -46 * S, y: 2.6, z: 60 * S }, // Fase 12.3: emissor acompanha a lagoa 5×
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
  quicksand.position.set(95 * S, 0, 130 * S); // Fase 12.3: (95,130) ×√5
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
  // ---------- Gráficos dos mundos Fase B (2026-12-13) — VITRINE + POI ----------
  // A Refinaria herói fica longe do spawn: fora do primeiro quadro, a
  // identidade-assinatura de W3 não chegava aos olhos do jogador (auditoria
  // de mundos §3 W3). No padrão da Fase 2.3 (CIGKV), uma segunda instância
  // da Refinaria como COMPLEXO/LUGAR entra no corredor spawn→centro.
  // Fase 12.3 (primeiro quadro do SLOT REAL, padrão cigkv-primeiro-quadro):
  // a vitrine é RELATIVA AO SPAWN no corredor spawn→centro — along 77 m
  // (o along 1× era 76,9 m: offset longitudinal preservado, ~77 m do spawn
  // 5× (280,-179) → centro ≈ (215,-138)) e lateral 0. Por que lateral 0 e
  // não o offset 1× integral (along 76,9 / lateral -21,9 → (227,-119)):
  // medido do slot real do comboio na seed padrão CIGKV-3D-01
  // (caminhão 0, assento 0 ≈ (274,7,-196,0), yaw p/ o centro), o offset
  // integral põe o centro da vitrine a 22,5° fora do eixo (>15° do
  // critério) — o slot nasce 17,2 m para o lado oposto do corredor e soma
  // com o flanco da vitrine. O deslocamento lateral mínimo p/ ≤15° seria
  // lateral ≈ -4,7; lateral 0 dá margem p/ TPS/bbox (medido em teste:
  // centro ≤15° do slot e da câmera TPS, retrato 9:16, sem oclusão — o
  // hangar do distrito do Vilarejo, escalado p/ (212,-212), fica fora da
  // linha slot→vitrine; nenhum marco removido).
  // Composição só com a gramática/materiais existentes dos heróis acima
  // (colunas de destilação com bandejas, tanques com banda/escada, oleodutos
  // sobre cavaletes, pumpjack animado, chaminé com chama+fumaça reais,
  // lagoa de óleo em chamas com volume, palmeiras caídas, dunas baixas,
  // ossos e estandartes do Cemitério de Areia). ZERO collider novo, ZERO
  // consumo do rng compartilhado (posições fixas — o anel segue idêntico).
  // A refinaria original escala com o mundo (Fase 12.3) e a âncora da
  // coluna de fumaça ambiente (Fase A/hazards) acompanha o centro 5× +
  // offset local — a vitrine SOMA, não substitui. Skyline canônico preservado (R-SC-01): nenhuma
  // montanha, nenhum mar, nenhuma mesa nova (as 4 mesas estratificadas do
  // anel ficam — decisão Fase 4b pinada em teste); o fundo da vitrine é
  // deserto plano com palmeiras caídas, como manda o DOCX do resort.
  const vitrine = new THREE.Group();
  vitrine.name = 'ckesalth-vitrine-refinery';
  // Fase 12.3: posição no corredor spawn→centro (along 77, lateral 0) —
  // mesma gramática at(along, side) da vitrine de Priadus/colliders3d.
  const vSpawn = scenario.playerSpawn;
  const vLen = Math.hypot(vSpawn.x, vSpawn.z) || 1;
  const vU = { x: -vSpawn.x / vLen, z: -vSpawn.z / vLen };
  const vPos = { x: vSpawn.x + vU.x * 77, z: vSpawn.z + vU.z * 77 };
  vitrine.position.set(vPos.x, 0, vPos.z);
  // de frente para o spawn (padrão faceSpawn da vitrine CIGKV)
  vitrine.rotation.y = Math.atan2(vSpawn.x - vPos.x, vSpawn.z - vPos.z);
  // laje do complexo: concreto manchado de óleo sobre a areia
  const pad = new THREE.Mesh(new THREE.BoxGeometry(27, .3, 17), M('#9c8a72', { rough: .95 }));
  pad.position.y = .15;
  pad.name = 'ckesalth-vitrine-pad';
  pad.receiveShadow = true;
  vitrine.add(pad);
  for (const [sx, sz, sr] of [[-6, 5.5, 2.6], [4, -1, 3.2], [9.5, 6, 1.8]]) {
    const stain = new THREE.Mesh(new THREE.CircleGeometry(sr, 18), oilBlack);
    stain.rotation.x = -Math.PI / 2;
    stain.position.set(sx, .32, sz);
    stain.name = 'ckesalth-vitrine-oil-stain';
    vitrine.add(stain);
  }
  // 3 colunas de destilação em escala de lugar (a assinatura vertical de W3):
  // corpo + bandejas estratificadas + cap + tubo lateral + escada de acesso
  const vitrineColumn = (x, z, h, r) => {
    const g = new THREE.Group();
    g.name = 'ckesalth-vitrine-column';
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * .82, r, h, 14), steel);
    body.position.y = h / 2;
    body.castShadow = true;
    g.add(body);
    for (let y = 3; y < h - 1; y += 3.2) {
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, .28, 14), rust);
      tray.position.y = y;
      tray.name = 'ckesalth-vitrine-column-tray';
      g.add(tray);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * .34, r * .8, 1.6, 12), rust);
    cap.position.y = h + .8;
    cap.castShadow = true;
    const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, h * .8, 8), rust);
    sidePipe.position.set(r * 1.25, h * .42, 0);
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(.5, h * .92, .08), steel);
    ladder.position.set(0, h * .46, r * 1.12);
    g.add(cap, sidePipe, ladder);
    vitrine.add(g);
    counts.vitrineColumns++;
    return g;
  };
  vitrineColumn(-9, -4, 15, 1.15);
  vitrineColumn(-4.5, -5.5, 18, 1.3);
  vitrineColumn(0, -4, 12.5, 1.0);
  // passarela entre as colunas (catwalk com guarda-corpo) — leitura de planta
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(10.5, .18, 1.1), steel);
  catwalk.position.set(-4.5, 9.2, -3.2);
  catwalk.name = 'ckesalth-vitrine-catwalk';
  const catwalkRail = new THREE.Mesh(new THREE.BoxGeometry(10.5, .07, .07), rust);
  catwalkRail.position.set(-4.5, 10.2, -2.75);
  vitrine.add(catwalk, catwalkRail);
  // chaminé fumegante do complexo: chama real + coluna de fumaça (emissor F33)
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(.55, .9, 19, 12), steel);
  chimney.position.set(7.5, 9.5, -5);
  chimney.name = 'ckesalth-vitrine-chimney';
  chimney.castShadow = true;
  vitrine.add(chimney);
  for (const by of [4.5, 9.5, 14.5]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(.86 - by * .012, .07, 6, 16), rust);
    band.rotation.x = Math.PI / 2;
    band.position.set(7.5, by, -5);
    band.name = 'ckesalth-vitrine-chimney-band';
    vitrine.add(band);
  }
  const chimneyFlame = createFlame({
    radius: .95, height: 3.4, name: 'ckesalth-vitrine-chimney-flame', phase: 4.2,
    emissive: '#ff6a00', color: '#ff8c1a', intensity: 1.5,
  });
  chimneyFlame.position.set(7.5, 20.6, -5);
  vitrine.add(chimneyFlame);
  lagoonFlames.push(chimneyFlame); // ingle com a fumaça tóxica, como a tocha/lagoa
  lagoonFlameMats.push(chimneyFlame.material);
  counts.vitrineChimney++;
  // 3 tanques de óleo com banda, tampa, respiro e escada
  const vitrineTank = (x, z, r, h) => {
    const g = new THREE.Group();
    g.name = 'ckesalth-vitrine-tank';
    g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), rust);
    body.position.y = h / 2;
    body.castShadow = body.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, .3, 16), steel);
    cap.position.y = h + .15;
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.01, .06, 6, 20), steel);
    band.rotation.x = Math.PI / 2;
    band.position.y = h * .55;
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1.4, 8), steel);
    vent.rotation.z = Math.PI / 2;
    vent.position.set(r * .7, h + .55, 0);
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(.55, h, .08), steel);
    ladder.position.set(0, h / 2, r * 1.06);
    g.add(body, cap, band, vent, ladder);
    vitrine.add(g);
    counts.vitrineTanks++;
    return g;
  };
  vitrineTank(-8, 3, 2.4, 4);
  vitrineTank(-2.5, 4.5, 2, 3.4);
  vitrineTank(3, 3, 2.7, 4.6);
  // oleodutos: rack elevado ligando colunas→tanques→chaminé, sobre cavaletes
  const vitrinePipe = (x, y, z, len, rotY) => {
    const g = new THREE.Group();
    g.name = 'ckesalth-vitrine-pipeline';
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, len, 10), rust);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = y;
    pipe.castShadow = true;
    g.add(pipe);
    for (const lx of [-len / 2 + .8, 0, len / 2 - .8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.14, y, .14), steel);
      leg.position.set(lx, y / 2, 0);
      g.add(leg);
    }
    const valve = new THREE.Mesh(new THREE.TorusGeometry(.34, .06, 6, 12), steel);
    valve.position.set(len / 4, y + .3, 0);
    g.add(valve);
    vitrine.add(g);
    counts.vitrinePipelines++;
    return g;
  };
  vitrinePipe(-4.5, 2.6, .5, 15, 0);          // rack principal (colunas → tanques)
  vitrinePipe(4.5, 3.4, -1, 9, Math.PI / 2);  // subida para a chaminé
  vitrinePipe(-8, 1.4, -.5, 7, Math.PI / 2);  // coluna → tanque oeste
  vitrinePipe(1, 1.2, 6.8, 13, 0);            // linha baixa da frente dos tanques
  // pumpjack em escala de lugar (a gangorra anima — pumpjackRock)
  const vitrinePump = new THREE.Group();
  vitrinePump.name = 'ckesalth-vitrine-pumpjack';
  vitrinePump.position.set(9.5, 0, 4);
  vitrinePump.scale.setScalar(1.5);
  const vpBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.6), steel);
  vpBase.position.y = .25;
  const vpPost = new THREE.Mesh(new THREE.BoxGeometry(.3, 2.3, .3), steel);
  vpPost.position.y = 1.15;
  const vpBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, .35, .3), rust);
  vpBeam.position.y = 2.3;
  vpBeam.name = 'ckesalth-vitrine-pumpjack-beam';
  const vpHead = new THREE.Mesh(new THREE.BoxGeometry(.55, .85, .3), rust);
  vpHead.position.set(2.05, -.35, 0);
  const vpWeight = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .34), steel);
  vpWeight.position.set(-1.95, .1, 0);
  vpBeam.add(vpHead, vpWeight);
  vitrinePump.add(vpBase, vpPost, vpBeam);
  vitrine.add(vitrinePump);
  // lagoa de petróleo em chamas no primeiro plano, com leitura de VOLUME:
  // espelho negro elevado + borda carbonizada + chamas altas (não é patch)
  const vitrineLagoon = new THREE.Group();
  vitrineLagoon.name = 'ckesalth-vitrine-oil-lagoon';
  vitrineLagoon.position.set(-4, 0, 12);
  const vDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, .5, 24), oilBlack);
  vDisc.position.y = .25;
  vDisc.name = 'ckesalth-vitrine-oil-lagoon-disc';
  const vRim = new THREE.Mesh(new THREE.TorusGeometry(4.8, .42, 8, 24), sandDark);
  vRim.rotation.x = Math.PI / 2;
  vRim.position.y = .3;
  vitrineLagoon.add(vDisc, vRim);
  for (const [fi, [fx, fz, fh]] of [[-1.6, .6, 3.4], [1.4, -1, 2.8], [.2, 1.8, 3.8]].entries()) {
    const flame = createFlame({
      radius: 1.05, height: fh, name: 'ckesalth-vitrine-oil-lagoon-flame', phase: 1.3 + fi * 2.4,
      emissive: '#ff6a00', color: '#ff8c1a', intensity: 1.5,
    });
    flame.position.set(fx, .5 + fh / 2, fz);
    vitrineLagoon.add(flame);
    lagoonFlames.push(flame);
    lagoonFlameMats.push(flame.material);
  }
  vitrine.add(vitrineLagoon);
  counts.vitrineOilLagoon++;
  // assinatura do deserto plano no entorno imediato: palmeiras CAÍDAS,
  // dunas baixas, ossos e estandartes (Cemitério de Areia onde o jogador olha)
  for (const [px, pz, prot] of [[-13.5, 8, .8], [12.5, 9.5, -.6], [-12, -8.5, 2.2]]) {
    const palm = fallenPalm(vitrine, px, pz, prot);
    palm.name = 'ckesalth-vitrine-fallen-palm';
    palm.traverse((o) => { if (o.name === 'ckesalth-fallen-palm') o.name = 'ckesalth-vitrine-fallen-palm'; });
    counts.vitrineFallenPalms++;
  }
  for (const [dx, dz, ds] of [[13.5, -7, 1.15], [-14.5, -3, .95], [11, 13, .8]]) {
    const dune = new THREE.Mesh(new THREE.SphereGeometry(4.2, 14, 9), M('#d8b27a', { rough: 1 }));
    dune.scale.set(ds * 1.5, .34, ds);
    dune.position.set(dx, -.5, dz);
    dune.name = 'ckesalth-vitrine-dune';
    dune.receiveShadow = true;
    vitrine.add(dune);
    counts.vitrineDunes++;
  }
  for (const [bx, bz] of [[6, 11.5], [8.2, 12.8]]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(.5, .06, 5, 12, Math.PI), boneMat);
    rib.position.set(bx, .22, bz);
    rib.rotation.y = .5;
    rib.name = 'ckesalth-vitrine-bones';
    const skull = new THREE.Mesh(new THREE.BoxGeometry(.42, .3, .36), boneMat);
    skull.position.set(bx + .9, .15, bz + .3);
    skull.rotation.y = .8;
    skull.name = 'ckesalth-vitrine-bones';
    vitrine.add(rib, skull);
  }
  for (const [bx, bz] of [[-12.5, 11], [12.8, 1.5]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 5.6, 7), steel);
    pole.position.set(bx, 2.8, bz);
    pole.name = 'ckesalth-vitrine-banner-pole';
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.7), krBannerMaterial());
    cloth.userData.krLogoFlag = true;
    cloth.position.set(bx + .85, 4.1, bz);
    cloth.name = 'ckesalth-vitrine-banner';
    vitrine.add(pole, cloth);
  }
  heroes.add(vitrine);
  counts.vitrineRefinery++;
  // fumaça REAL da chaminé da vitrine + fagulhas da lagoa (pool F33, taxas
  // modestas e fixas como as da tocha/lagoa heróis — marco igual em low/high;
  // a coluna ambiente da Fase A segue ancorada na tocha original, intocada)
  vitrine.updateMatrixWorld(true);
  const chimneyTop = new THREE.Vector3();
  chimney.getWorldPosition(chimneyTop);
  const lagoonPos = new THREE.Vector3();
  vitrineLagoon.getWorldPosition(lagoonPos);
  const vitrineEmitters = [
    new Emitter(particles(scene), {
      origin: { x: chimneyTop.x, y: 20.2, z: chimneyTop.z },
      rate: 1.8,
      params: () => ({
        dx: (hrng.next() - .5) * .6, dy: 0, dz: (hrng.next() - .5) * .6,
        vx: .7 + hrng.next() * .8, vy: 2.2 + hrng.next() * 1.4, vz: (hrng.next() - .5) * .8,
        size: 1.5 + hrng.next() * 1.2, growth: 1.1, life: 3.4 + hrng.next() * 2,
        drag: .4, gravity: -0.5, alpha: .3,
        color: [.3, .26, .24], endColor: [.52, .5, .48],
      }),
    }),
    new Emitter(particles(scene), {
      origin: { x: lagoonPos.x, y: 1.4, z: lagoonPos.z },
      rate: 2.4,
      params: () => ({
        dx: (hrng.next() - .5) * 5, dy: 0, dz: (hrng.next() - .5) * 5,
        vx: (hrng.next() - .5) * 1.4, vy: 2.4 + hrng.next() * 2, vz: (hrng.next() - .5) * 1.4,
        size: .2 + hrng.next() * .22, growth: -.03, life: .7 + hrng.next() * .6,
        drag: .12, gravity: 2, alpha: .9,
        color: [1, .68, .2], endColor: [.4, .1, .03],
      }),
    }),
  ];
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
    const s = ringSpot(rng, 1.4, S); // Fase 12.3: anel de marcos ×√5 (r 458–760 m)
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
    const s = ringSpot(rng, 1.4, S); // Fase 12.3: anel de marcos ×√5 (r 458–760 m)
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
  const fs = ringSpot(rng, 1.4, S); // Fase 12.3: tocha do anel ×√5
  const stackH = 17;
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, stackH, 8), steel);
  stack.position.set(fs.x, stackH / 2, fs.z);
  const flame = createFlame({
    radius: .9, height: 3.4, phase: 5.1,
    emissive: '#ff7a1a', color: '#ffb347', intensity: 1.6,
  });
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
    const s = ringSpot(rng, .6, S); // Fase 12.3: dunas do anel ×√5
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
      (dt, t) => { for (const f of heroFlames) f.userData.flame.update(t); }, // fogueira/flare: línguas vivas
      pumpjackRock(pjBeam),                                      // Fase 4b — o pumpjack balança (gangorra determinística)
      pumpjackRock(vpBeam),                                      // Fase B — pumpjack da vitrine/POI balança igual
      ...lagoonEmitters.map((e) => (dt, t) => e.update(dt, t)),
      ...vitrineEmitters.map((e) => (dt, t) => e.update(dt, t)),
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
      flames[i].userData.flame.update(t);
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
    flame.userData.flame.update(t);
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
function marksArukheea(group, scene, scenario, rng, hazard, dressingFactor = 1, quality = {}) {
  // Gráficos W4 (2026-12-13): a vitrine da Fase 5 vira LUGAR — complexo da
  // Prisão do Sol da Noite com alas de celas, portão de grades, escadaria,
  // holofotes de busca (a "luz perpétua" do nome, LOCAL: emissiva + feixe,
  // sem tocar o perfil global "porto cinza" pinado na Fase 5), fábrica com
  // tubulação/pórtico/arco de costela, cemitério com segunda carcaça e
  // detalhe de primeiro plano no corredor do spawn (costelas + cerca em
  // curto com faíscas). Contagens novas = contrato explícito (pins da
  // Fase 5 e do barburhen-fase3 atualizados acrescentando as chaves).
  const counts = { sea: 0, sharks: 0, vitrinePrison: 0, vitrineHeli: 0, vitrineFactory: 0, vitrineBarrels: 0, vitrineHuts: 0, vitrineCemetery: 0, vitrineBarbwire: 0, vitrineCellWings: 0, vitrineGate: 0, vitrineSearchlights: 0, vitrineForegroundRibs: 0 };
  // ARUKHEEA REALISMO (Fase 12.4): a vitrine era 137 meshes e ZERO
  // texturas — cor sólida chapada era o "Roblox" da ilha. Gramática
  // própria da ilha-prisão (kinds salinos de textures3d, variantes por
  // tier do quality.weathering, PBR/normal derivado): pedra da prisão com
  // salitre/escorrido/musgo de base, rocha costeira molhada no morro,
  // metal de porto enferrujado pelo sal, palha de chalé desbotada e osso
  // com grão. Paleta P1.5 preservada nos tints; geometria/contagens
  // intactas (zero mesh novo). SEM painéis solares/jardim/geradores
  // (errata) e luz perpétua só nos holofotes locais da prisão.
  const wq = quality?.weathering ?? { size: 256, variants: 4, featureScale: 1 };
  const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
    kind, base, size: wq.size, variants: wq.variants, repeatX,
    featureScale: wq.featureScale, seedPrefix: 'arukheea', ...extra,
  });
  const saltStoneFam = fam('saltstone', '#9a9a94', 1.4, { rough: .93 });
  const saltMetalFam = fam('saltmetal', '#a89c90', 1.6, { rough: .7, metal: .34 });
  const wetRockFam = fam('wetrock', '#6a7278', 1.8, { rough: .62 }); // molhado: rough baixo, brilho de maré
  const thatchFam = fam('thatch', '#c9b183', 1.6, { rough: .96 });
  const woodFam = fam('wood', '#d8cbb8', 1.4, { rough: .95 });
  const pick = (family, v, color, extra) => weatheredTint(family[v % family.length], color, extra);
  const prisonStone = pick(saltStoneFam, 0, '#5A5A58');
  const prisonStoneAlt = pick(saltStoneFam, 1, '#63625c'); // ala/torre vizinha não repete mancha
  const stoneDark = pick(saltStoneFam, 2, '#4a4642');
  const rockDark = pick(wetRockFam, 0, '#687078', { rough: .72 });
  const rust = pick(saltMetalFam, 0, '#6B2E1A', { rough: .72, metal: .34 });
  const rustAlt = pick(saltMetalFam, 1, '#7a3a20', { rough: .74, metal: .3 });
  const barrelRust = pick(saltMetalFam, 2, '#8a3c26', { rough: .68, metal: .32 });
  const bone = (() => { const m = M('#a99a7d', { rough: .98, flat: false }); m.bumpMap = surfaceGrainTexture(17); m.bumpScale = .9; return m; })(); // osso gasto de praia, nao branco liso (Lucas 2026-12-24)
  const strawChar = (() => { const m = pick(thatchFam, 1, '#3a322a', { rough: .97 }); m.side = THREE.DoubleSide; return m; })();
  const thatch = (() => { const m = pick(thatchFam, 0, '#8a7444'); m.side = THREE.DoubleSide; return m; })();
  const woodDark = pick(woodFam, 0, '#3a2f22');
  const padMat = pick(saltStoneFam, 3, '#2e3236', { rough: .88 }); // heliporto: concreto salgado
  const darkInset = M('#1e2124', { rough: .95 }); // vão escuro de cela/janela
  const lampMat = new THREE.MeshStandardMaterial({ color: '#ffe9b0', emissive: '#ffd98a', emissiveIntensity: 2.2, roughness: .4 }); // Sol da Noite: holofote sempre aceso
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide });
  const oilDark = new THREE.MeshStandardMaterial({ color: '#0c0e10', roughness: .16, metalness: .45 });
  // lote instanciado de detalhe repetido (grades, degraus, espirais): 1 mesh
  const inst = (geo, mat, transforms, name, parent) => {
    const im = new THREE.InstancedMesh(geo, mat, transforms.length);
    im.name = name;
    const d = new THREE.Object3D();
    transforms.forEach((t, i) => {
      d.position.set(t.p[0], t.p[1], t.p[2]);
      d.rotation.set(t.r?.[0] ?? 0, t.r?.[1] ?? 0, t.r?.[2] ?? 0);
      d.scale.set(t.s?.[0] ?? 1, t.s?.[1] ?? 1, t.s?.[2] ?? 1);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    parent.add(im);
    return im;
  };
  const searchlights = []; // grupos que varrem o pátio (animator abaixo)

  // Vitrine fixa, relativa ao spawn (SCENARIOS.ARUKHEEA.playerSpawn) —
  // Fase 12.4: âncora DERIVADA do spawn 5× (-224,-134), sem coordenada
  // absoluta 1× (o hardcoded (-100,-60) deixaria a vitrine 144 m atrás do
  // desembarque). Eixo spawn→centro normalizado; lateral (-AZ, AX).
  const VITRINE_SPAWN = { ...scenario.playerSpawn };
  const _len = Math.hypot(VITRINE_SPAWN.x, VITRINE_SPAWN.z) || 1;
  const AX = -VITRINE_SPAWN.x / _len, AZ = -VITRINE_SPAWN.z / _len, SX = -AZ, SZ = AX;
  const faceSpawn = (x, z) => Math.atan2(VITRINE_SPAWN.x - x, VITRINE_SPAWN.z - z);
  const at = (along, lateral) => ({ x: VITRINE_SPAWN.x + AX * along + SX * lateral, z: VITRINE_SPAWN.z + AZ * along + SZ * lateral });
  const vname = (n) => `arukheea-vitrine-${n}`;

  // --- PRISÃO DO SOL DA NOITE (marco herói, ~19 m no topo do morro) ---
  // Fase 12.4 (primeiro quadro do SLOT REAL do comboio): along 62 → 55 —
  // medido no 1×, o centro da prisão ficava a 76 m do slot (caminhão
  // 0/lugar 0); along 55 põe o centro a ~69 m do slot no 5× (≤~70 m),
  // ≤15° do eixo, sem mover fábrica/cemitério/chalés do corredor.
  const prisonPos = at(55, 0);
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
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .9), krFlagMaterial()); flag.userData.krLogoFlag = true; // regra fundamental: bandeira = logo KR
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
  // Slot do Apache forjado (Forge #32; Lucas 2026-12-26 reprovou a bolha
  // no G100 e autorizou a travessia): fallback procedural visível dentro
  // do slot noMerge até o GLB pousar; sem GLB, nada muda.
  const heliSlot = new THREE.Group();
  heliSlot.name = 'arukheea-apache-slot';
  heliSlot.userData.noMerge = true;
  heliSlot.userData.apacheApplied = null;
  const heliFallback = new THREE.Group();
  heliFallback.name = vname('heli-fallback');
  heliSlot.add(heliFallback);
  heli.add(heliSlot);
  const heliSteel = pick(saltMetalFam, 3, '#4c4f55', { rough: .52, metal: .5 });
  const heliBody = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), heliSteel);
  heliBody.scale.set(1, .75, 1.7); heliBody.position.y = .62;
  const heliTail = new THREE.Mesh(new THREE.CylinderGeometry(.07, .04, 1.4, 6), heliSteel);
  heliTail.rotation.x = Math.PI / 2; heliTail.position.set(0, .7, -1.15);
  const heliFin = new THREE.Mesh(new THREE.BoxGeometry(.05, .4, .18), heliSteel);
  heliFin.position.set(0, .9, -1.78);
  const heliRotor = new THREE.Mesh(new THREE.BoxGeometry(2.6, .03, .18), heliSteel);
  heliRotor.position.y = 1.22; heliRotor.name = vname('heli-rotor');
  heliFallback.add(heliBody, heliTail, heliFin, heliRotor);
  for (const sz of [-.35, .35]) {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .06), heliSteel);
    skid.position.set(0, .12, sz);
    heliFallback.add(skid);
  }
  heliFallback.scale.setScalar(1.8); // escala histórica só do fallback; o GLB normaliza no slot
  prison.add(heli);
  applyForgedApache(heliSlot);
  counts.vitrineHeli++;
  // torres de vigia de pedra no platô
  for (const tz of [-3.2, 3.2]) {
    const towerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, 6, 8), tz < 0 ? prisonStone : prisonStoneAlt);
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
  // --- COMPLEXO DA PRISÃO (Gráficos W4): de torreão solto a LUGAR ---
  // Alas de celas ladeando o morro, embutidas na encosta e ligadas aos
  // muros do portão: 2 fileiras de celas gradeadas por ala, porta escura
  // e grilhões na fachada (os "gritos calados" presos à parede).
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.name = vname('prison-cellwing');
    wing.position.set(s * 11.5, 0, 5.5);
    wing.rotation.y = s * -.38;
    const wingBody = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 3.6), s < 0 ? prisonStone : prisonStoneAlt);
    wingBody.position.y = 2.5; wingBody.name = vname('prison-cellwing-body');
    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(9.5, .35, 4.1), stoneDark);
    wingRoof.position.y = 5.18; wingRoof.name = vname('prison-cellwing-roof');
    wing.add(wingBody, wingRoof);
    const winT = [], barT = [];
    for (const wy of [2.0, 3.8]) {
      for (const wx of [-3.2, -1.6, 0, 1.6, 3.2]) {
        if (wy === 2.0 && wx === 0) continue; // porta no lugar da cela central
        winT.push({ p: [wx, wy, 1.82] });
        for (const bx of [-.22, .22]) barT.push({ p: [wx + bx, wy, 1.88] });
      }
    }
    inst(new THREE.PlaneGeometry(.7, 1.1), darkInset, winT, vname('prison-cellwing-windows'), wing);
    inst(new THREE.BoxGeometry(.07, 1.1, .05), rust, barT, vname('prison-cellwing-bars'), wing);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, .1), darkInset);
    door.position.set(0, 1.1, 1.82); door.name = vname('prison-cellwing-door');
    wing.add(door);
    inst(new THREE.TorusGeometry(.14, .03, 3, 7), rust,
      [-2.4, -0.8, 0.8, 2.4].map((x) => ({ p: [x, 1.15, 1.86] })),
      vname('prison-cellwing-shackles'), wing);
    prison.add(wing);
    counts.vitrineCellWings++;
  }
  // Portão de grades entre os muros: pilares, verga, placa enferrujada e
  // grade de duas folhas — uma fechada, outra escancarada (a fuga passou
  // por aqui; o corredor do jogador fica livre, sem atravessar grade).
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(.9, 4.6, .9), prisonStone);
    pillar.position.set(s * 2.6, 2.3, 13.8); pillar.name = vname('prison-gate-pillar');
    prison.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, .8, 1), stoneDark);
  lintel.position.set(0, 4.9, 13.8); lintel.name = vname('prison-gate-lintel');
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, .7, .08),
    new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false, side: THREE.DoubleSide }));
  sign.userData.krLogoSign = true; // regra fundamental: placa = logo oficial KR
  sign.position.set(0, 4.15, 14.35); sign.rotation.z = .05; sign.name = vname('prison-gate-sign');
  prison.add(lintel, sign);
  const gateBars = [];
  for (let i = 0; i < 5; i++) gateBars.push({ p: [-2.05 + i * .48, 1.8, 13.8] }); // folha fechada
  for (let i = 0; i < 5; i++) { // folha aberta, girada 70° na dobradiça (x=2.15)
    const t = .25 + i * .48, a = 1.22;
    gateBars.push({ p: [2.15 - Math.cos(a) * t, 1.8, 13.8 + Math.sin(a) * t] });
  }
  inst(new THREE.BoxGeometry(.09, 3.6, .09), rust, gateBars, vname('prison-gate-bars'), prison);
  const gateCross = new THREE.Mesh(new THREE.BoxGeometry(2.3, .12, .12), rust);
  gateCross.position.set(-1.1, 3.2, 13.8); gateCross.name = vname('prison-gate-crossbar');
  prison.add(gateCross);
  inst(new THREE.TorusGeometry(.13, .03, 3, 7), rust,
    [-2.6, 2.6].flatMap((x) => [1.4, 2.1, 2.8].map((y) => ({ p: [x, y, 14.3] }))),
    vname('prison-gate-shackles'), prison);
  counts.vitrineGate++;
  // Escadaria de pedra abraçando a encosta do morro (portão → platô):
  // degraus sobre a superfície do cone do morro, leitura de subida visitável.
  const stepT = [];
  for (let i = 0; i < 9; i++) {
    const y = .3 + i * .55;
    stepT.push({ p: [0, y, 13.1 - .667 * y] });
  }
  inst(new THREE.BoxGeometry(2.4, .28, .95), stoneDark, stepT, vname('prison-steps'), prison);
  // Espirais de arame farpado sobre os muros do portão.
  const coilT = [];
  for (const s of [-1, 1]) {
    const th = s * -.45;
    for (const t of [-2.6, 0, 2.6]) {
      coilT.push({ p: [s * 8.5 + Math.cos(th) * t, 2.75, 11 - Math.sin(th) * t], r: [0, th + Math.PI / 2, 0] });
    }
  }
  inst(new THREE.TorusGeometry(.42, .045, 3, 8), rust, coilT, vname('prison-barbcoil'), prison);
  // SOL DA NOITE — holofotes de busca nas torres de vigia, sempre acesos,
  // varrendo o pátio (animator): a luz perpétua do nome da prisão como
  // assinatura LOCAL. O perfil global segue o porto cinza da Fase 5
  // (decisão documentada: sem THREE.Light novo, custo zero no Low —
  // lente emissiva + feixe translúcido, gramática do farol do distrito).
  for (const tz of [-3.2, 3.2]) {
    const head = new THREE.Group();
    head.name = vname('prison-searchlight');
    head.position.set(-6.8, 12.0, tz);
    const tilt = new THREE.Group();
    tilt.rotation.x = -.9; // feixe desce em direção ao pátio/spawn
    const housing = new THREE.Mesh(new THREE.BoxGeometry(.7, .55, .7), rust);
    housing.name = vname('prison-searchlight-housing');
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .12, 8), lampMat);
    lens.rotation.x = Math.PI / 2; lens.position.z = .38; lens.name = vname('prison-searchlight-lens');
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, 2.6, 16, 6, 1, true), beamMat);
    beam.position.y = -8; beam.name = vname('prison-searchlight-beam');
    tilt.add(housing, lens, beam);
    head.add(tilt);
    prison.add(head);
    searchlights.push({ head, phase: tz > 0 ? 0 : 2.1 });
    counts.vitrineSearchlights++;
  }
  // Refletores fixos na face do keep, sobre as grades: nunca apagam.
  for (const fx of [-2.2, 2.2]) {
    const flood = new THREE.Mesh(new THREE.BoxGeometry(.55, .38, .18), lampMat);
    flood.position.set(fx, 13.8, 3.55); flood.name = vname('prison-floodlamp');
    prison.add(flood);
  }
  group.add(prison);
  counts.vitrinePrison++;

  // --- FÁBRICA DE ÓLEO DE BALEIA (galpão enferrujado, chaminé fumegando) ---
  // Fase 10 (resíduo Arukheea): at(70,18) lia a 17,5° do eixo do slot real
  // do comboio (acima da marca de 15° do primeiro quadro). at(74,13)
  // traz a fábrica p/ dentro da marca mantendo a separação da prisão
  // (centros ~23 m, como antes) e a mesma geometria — builder e colisor
  // juntos (colliders3d.js), nenhum marco removido.
  const factoryPos = at(74, 13);
  const factory = new THREE.Group();
  factory.name = vname('factory');
  factory.position.set(factoryPos.x, 0, factoryPos.z);
  factory.rotation.y = faceSpawn(factoryPos.x, factoryPos.z);
  const shed = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.8, 4), rustAlt); // galpão: variante própria do metal salgado
  shed.position.y = 1.9; shed.name = vname('factory-shed');
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(7.9, .25, 4.4), stoneDark);
  shedRoof.position.y = 3.9; shedRoof.rotation.z = .04; shedRoof.name = vname('factory-roof');
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(.45, .6, 5.5, 8), rust);
  chimney.position.set(2.6, 6.4, -1.2); chimney.name = vname('factory-chimney');
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 2.2, 10), rust);
  tank.rotation.z = Math.PI / 2; tank.position.set(-4.6, .9, 1.8); tank.name = vname('factory-tank');
  factory.add(shed, shedRoof, chimney, tank);
  const barrelFlame = createFlame({
    radius: .14, height: .42, name: vname('barrel-flame'), phase: 3.3,
    emissive: '#ff8c1e', color: '#ffb347', intensity: 1.6,
  });
  barrelFlame.position.y = 1.08;
  for (const [bx, bz, burning] of [[4.8, 1.5, true], [5.6, .2, false], [4.9, -1.2, false]]) {
    const barrel = new THREE.Group();
    barrel.name = vname('barrel');
    barrel.position.set(bx, 0, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .88, 8), barrelRust);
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
  // Costela de baleia de verdade (Lucas 2026-12-24: "Cemitério de baleia
  // do Roblox ... reprovado"): trechos cônicos afilando ao longo do arco,
  // arco incompleto/irregular — nunca torus perfeito branco.
  // Financiamento (2026-12-27, checks #719): arco de 11 segmentos e
  // material gasto/suave são o visual; caps internos e radial 9 eram
  // tris invisíveis que estouravam o teto Low (149.235 > 145.000).
  // Cilindro aberto radial 5 (precedente districts3d whaleribs):
  // 110 tris/costela, tetos Fase 11/12.4 intactos, sem mesh novo.
  const whaleRib = (radius, tube, arc = 1, sink = .1) => {
    const parts = [];
    const SEGS = 11;
    for (let i = 0; i < SEGS; i++) {
      const t0 = i / SEGS, t1 = (i + 1) / SEGS;
      const a0 = Math.PI * (1 - t0 * arc), a1 = Math.PI * (1 - t1 * arc);
      const p0 = [Math.cos(a0) * radius, Math.sin(a0) * radius - sink];
      const p1 = [Math.cos(a1) * radius, Math.sin(a1) * radius - sink];
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 1.12;
      const taper = 1 - Math.abs(t0 - .5) * .9;
      const seg = new THREE.CylinderGeometry(tube * taper * .82, tube * taper, len, 5, 1, true);
      seg.rotateZ(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - Math.PI / 2);
      seg.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0);
      parts.push(seg);
    }
    const rib = new THREE.Mesh(mergeGeometries(parts), bone); // 1 draw por costela
    rib.castShadow = true;
    return rib;
  };
  const whaleSpine = (len, r) => {
    const parts = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const vert = new THREE.CylinderGeometry(r * (1 - t * .45), r * 1.15 * (1 - t * .45), len / n * .82, 6, 1, true);
      vert.rotateZ(Math.PI / 2);
      vert.translate(-len / 2 + (i + .5) * (len / n), Math.sin(t * Math.PI) * .12, (i % 2 ? .04 : -.04));
      parts.push(vert);
    }
    const spine = new THREE.Mesh(mergeGeometries(parts), bone);
    spine.castShadow = true;
    return spine;
  };

  // --- FÁBRICA COMO LUGAR (Gráficos W4): telhado corrugado, janelas
  // quebradas, tubulação shed↔tanque, pórtico do porto com gancho,
  // arco de costela de baleia na entrada e poça de óleo negro. ---
  inst(new THREE.BoxGeometry(7.9, .09, .18), rust,
    [-1.8, -1.2, -.6, 0, .6, 1.2, 1.8].map((z) => ({ p: [0, 4.06, z], r: [0, 0, .04] })),
    vname('factory-roof-ridges'), factory);
  inst(new THREE.PlaneGeometry(.8, 1.0), darkInset,
    [-2.7, -.9, .9, 2.7].map((x, i) => ({ p: [x, 2.4, 2.02], r: [0, 0, i === 2 ? .14 : 0] })),
    vname('factory-windows'), factory);
  const pipeH = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 5, 6), rust);
  pipeH.rotation.z = Math.PI / 2; pipeH.position.set(-3.4, 2.6, 1.2); pipeH.name = vname('factory-pipe');
  const pipeV = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 3.4, 6), rust);
  pipeV.position.set(3.6, 1.7, -1.2); pipeV.name = vname('factory-pipe-stack');
  const tank2 = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.8, 8), rust);
  tank2.rotation.z = Math.PI / 2; tank2.position.set(-4.2, .7, -1.6); tank2.name = vname('factory-tank2');
  factory.add(pipeH, pipeV, tank2);
  for (const gx of [-6.4, -2.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(.25, 5, .25), woodDark);
    post.position.set(gx, 2.5, 1.8); post.name = vname('factory-gantry-post');
    factory.add(post);
  }
  const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(4, .25, .25), woodDark);
  gantryBeam.position.set(-4.6, 5.05, 1.8); gantryBeam.name = vname('factory-gantry-beam');
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.6, 4), rust);
  chain.position.set(-4.6, 4.2, 1.8); chain.name = vname('factory-gantry-chain');
  const hook = new THREE.Mesh(new THREE.TorusGeometry(.18, .04, 3, 7), rust);
  hook.position.set(-4.6, 3.3, 1.8); hook.name = vname('factory-gantry-hook');
  factory.add(gantryBeam, chain, hook);
  const ribArch = whaleRib(1.6, .11, .94, .18);
  ribArch.position.set(0, .1, 2.6); ribArch.rotation.x = .08; ribArch.name = vname('factory-ribarch');
  const oilPuddle = new THREE.Mesh(new THREE.CircleGeometry(1.8, 10), oilDark);
  oilPuddle.rotation.x = -Math.PI / 2; oilPuddle.position.set(3.4, .03, 3.2); oilPuddle.name = vname('factory-oilpuddle');
  factory.add(ribArch, oilPuddle);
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
  const ribCfgs = [
    { x: -.9, r: .92, arc: .96, tilt: .1, sink: .12 },
    { x: -.3, r: 1.02, arc: 1, tilt: -.06, sink: .08 },
    { x: .3, r: .96, arc: .88, tilt: .18, sink: .18 },
    { x: .9, r: .74, arc: .7, tilt: -.28, sink: .26 }, // quebrada, afundando
  ];
  for (const cfg of ribCfgs) {
    const rib = whaleRib(cfg.r, .075, cfg.arc, cfg.sink);
    rib.position.set(cfg.x, .42, 0);
    rib.rotation.y = Math.PI / 2;
    rib.rotation.x = cfg.tilt;
    rib.name = vname('cemetery-rib');
    cemetery.add(rib);
  }
  const spine = whaleSpine(2.6, .13);
  spine.position.y = .42; spine.name = vname('cemetery-spine');
  cemetery.add(spine);
  const crossA = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, .12), bone);
  crossA.position.set(1.7, .3, .8); crossA.rotation.y = .5; crossA.name = vname('cemetery-bones');
  const crossB = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .12), bone);
  crossB.position.copy(crossA.position); crossB.rotation.y = .5; crossB.name = vname('cemetery-bones');
  cemetery.add(crossA, crossB);
  // --- CEMITÉRIO DENSO (Gráficos W4): segunda carcaça menor, fileira de
  // vértebras, crânio de baleia e mastro-cruz dos pescadores perdidos. ---
  const rib2Cfgs = [
    { x: 2.3, r: .58, arc: .95, tilt: .12, sink: .1 },
    { x: 2.72, r: .52, arc: .85, tilt: -.15, sink: .16 },
    { x: 3.14, r: .42, arc: .66, tilt: .32, sink: .24 },
  ];
  for (const cfg of rib2Cfgs) {
    const rib2 = whaleRib(cfg.r, .055, cfg.arc, cfg.sink);
    rib2.position.set(cfg.x, .3, -1.2);
    rib2.rotation.y = Math.PI / 2;
    rib2.rotation.x = cfg.tilt;
    rib2.name = vname('cemetery-rib2');
    cemetery.add(rib2);
  }
  const spine2 = whaleSpine(1.7, .1);
  spine2.position.set(2.72, .3, -1.2); spine2.name = vname('cemetery-spine2');
  cemetery.add(spine2);
  inst(new THREE.BoxGeometry(.22, .18, .22), bone,
    [0, 1, 2, 3, 4, 5].map((i) => ({ p: [-1.8 + i * .5, .12, 1.4], r: [0, i * .7, 0] })),
    vname('cemetery-vertebrae'), cemetery);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.32, 10, 7), bone);
  skull.scale.set(1.5, .72, .9); skull.position.set(-2.2, .22, 1.1); skull.rotation.y = .4; skull.name = vname('cemetery-skull');
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(.4, .12, .5), bone);
  jaw.position.set(-2.2, .07, 1.45); jaw.rotation.y = .3; jaw.name = vname('cemetery-jaw');
  cemetery.add(skull, jaw);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 2.2, 5), woodDark);
  mast.position.set(2.8, 1.1, 1.3); mast.rotation.z = .12; mast.name = vname('cemetery-mast');
  const mastCross = new THREE.Mesh(new THREE.BoxGeometry(.9, .08, .08), woodDark);
  mastCross.position.set(2.67, 1.72, 1.3); mastCross.rotation.z = .12; mastCross.name = vname('cemetery-mast-cross');
  cemetery.add(mast, mastCross);
  group.add(cemetery);
  counts.vitrineCemetery++;

  // --- CHALÉS DE PALHA EM RUÍNAS (meio queimado + colapsado) ---
  const hutEmbers = []; // brasas do chalé colapsado (shader avança no animator)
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
      const ember = createFlame({
        radius: .18, height: .3, phase: 1.9,
        emissive: '#ff8c1e', color: '#ffb347', intensity: 1.6,
      });
      ember.position.set(-.3, .18, -.15);
      g.add(fallen, ember);
      hutEmbers.push(ember);
    } else {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, .9, 8), strawChar);
      roof.position.y = 2.02; roof.rotation.z = .12;
      g.add(roof);
    }
    // Gráficos W4: cerca quebrada e ossos na porta do chalé queimado.
    inst(new THREE.BoxGeometry(.09, .8, .09), woodDark,
      [-1.3, -.65, .65, 1.3].map((x, i) => ({ p: [x, .4, 1.35], r: [0, 0, (i % 2 ? 1 : -1) * .14] })),
      vname('hut-fence'), g);
    const hutRib = new THREE.Mesh(new THREE.TorusGeometry(.34, .045, 3, 8, Math.PI), bone);
    hutRib.position.set(1.15, .16, .75); hutRib.rotation.y = .5; hutRib.name = vname('hut-bones');
    g.add(hutRib);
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
    const loop = new THREE.Mesh(new THREE.TorusGeometry(12.8, .03, 4, 32), rust); // W4 tris: era (5,40)=400 tris/volta
    loop.rotation.x = Math.PI / 2; loop.position.y = wy;
    wire.add(loop);
  }
  // Placas de aviso enferrujadas nos postes da cerca em curto (Gráficos W4).
  const plateT = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + .3;
    plateT.push({ p: [Math.cos(a) * 12.8, .85, Math.sin(a) * 12.8], r: [0, Math.atan2(Math.cos(a), Math.sin(a)), .06] });
  }
  inst(new THREE.BoxGeometry(.5, .35, .05), rust, plateT, vname('barbwire-plate'), wire);
  group.add(wire);
  counts.vitrineBarbwire++;

  // --- PRIMEIRO PLANO DO SPAWN (Gráficos W4): o que o jogador vê ao
  // pousar, antes da prisão — carcaça de baleia a ~23 m e cerca em
  // curto-circuito a ~28 m, ambos no cone do olhar inicial (≤25°),
  // com emitter de faíscas próprio na ponta da cerca. ---
  const fgRibsPos = at(22, -8);
  const fgRibs = new THREE.Group();
  fgRibs.name = vname('cemetery-foreground');
  fgRibs.position.set(fgRibsPos.x, 0, fgRibsPos.z);
  fgRibs.rotation.y = faceSpawn(fgRibsPos.x, fgRibsPos.z) + .5;
  fgRibs.scale.setScalar(1.7);
  for (const cfg of ribCfgs) {
    const rib = whaleRib(cfg.r, .075, cfg.arc, cfg.sink);
    rib.position.set(cfg.x, .42, 0);
    rib.rotation.y = Math.PI / 2;
    rib.rotation.x = cfg.tilt;
    rib.name = vname('cemetery-foreground-rib');
    fgRibs.add(rib);
  }
  const fgSpine = whaleSpine(2.6, .13);
  fgSpine.position.y = .42; fgSpine.name = vname('cemetery-foreground-spine');
  const fgSkull = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 7), bone);
  fgSkull.scale.set(1, .8, 1.25); fgSkull.position.set(1.85, .24, .3); fgSkull.name = vname('cemetery-foreground-skull');
  fgRibs.add(fgSpine, fgSkull);
  // Sem berma-mesh nova: vitrine segue 137 meshes (pin Fase 5/W4) e o
  // chão de areia clara já é a berma visual sob a carcaça.
  group.add(fgRibs);
  counts.vitrineForegroundRibs++;
  const fgWirePos = at(26, 10);
  const fgWire = new THREE.Group();
  fgWire.name = vname('barbwire-foreground');
  fgWire.position.set(fgWirePos.x, 0, fgWirePos.z);
  fgWire.rotation.y = faceSpawn(fgWirePos.x, fgWirePos.z) + 1.25; // linha da cerca atravessando a vista
  for (const px of [-3.3, -1.1, 1.1, 3.3]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.055, .07, 1.15, 5), rust);
    post.position.set(px, .57, 0); post.rotation.z = (px > 0 ? 1 : -1) * .08;
    post.name = vname('barbwire-foreground-post');
    fgWire.add(post);
  }
  for (const wy of [.45, .72, 1.0]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(6.8, .014, .014), rust);
    w.position.y = wy; w.name = vname('barbwire-foreground-wire');
    fgWire.add(w);
  }
  inst(new THREE.OctahedronGeometry(.045), rust,
    [-2.6, -1.7, -.8, .1, 1.0, 1.9, 2.8].flatMap((x) => [.72, 1.0].map((y) => ({ p: [x, y + .03, 0] }))),
    vname('barbwire-foreground-barbs'), fgWire);
  const fgTip = new THREE.Mesh(new THREE.OctahedronGeometry(.07),
    new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#7fc4ff', emissiveIntensity: 1.6, roughness: .4 }));
  fgTip.position.set(3.42, 1.12, 0); fgTip.name = vname('barbwire-foreground-tip');
  fgWire.add(fgTip);
  group.add(fgWire);
  counts.vitrineBarbwire++;
  fgWire.updateMatrixWorld(true);
  const fgSparkPos = fgTip.getWorldPosition(new THREE.Vector3());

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
  // Gráficos W4 — mesma receita de faísca na cerca de primeiro plano do
  // spawn (o curto-circuito legível já no primeiro quadro).
  const fgSparks = new Emitter(particles(scene), {
    origin: { x: fgSparkPos.x, y: fgSparkPos.y, z: fgSparkPos.z },
    rate: 2.2,
    params: () => ({
      dx: (rng.next() - .5) * .12, dy: 0, dz: (rng.next() - .5) * .12,
      vx: (rng.next() - .5) * 1.6, vy: 1.4 + rng.next() * 1.4, vz: (rng.next() - .5) * 1.6,
      size: .09 + rng.next() * .08, growth: -.04, life: .3 + rng.next() * .3,
      drag: .05, gravity: 3.4, alpha: .95,
      color: [1, .82, .3], endColor: [.5, .14, .03],
    }),
  });

  // F43 — mar + tubarões (README W4) — veja buildArukheeaSea (mantido)
  const { sharks, sea } = buildArukheeaSea(group, counts, rng, linearScaleFor(scenario.id));
  // Fase 5 — marcos de identidade NUNCA são cullados (Fase 2.1, item 3):
  // a vitrine vive a 30–80 m, mas o passe de culling a 4 Hz escondia os
  // marcos do anel além de 110 m — a vitrine não pode sumir por culling.
  propagateNoCull(group);
  return {
    counts,
    animators: [
      seaSurge(sea, hazard),                  // Fase 26 — tsunami: o mar SOBE
      sharkPatrol(sharks),                     // F43 — tubarões no mar
      rotorSpin(heliRotor, heliSlot),          // Fase 5 — rotor do fallback (morre quando o Apache pousa)
      barrelFlameFlicker(barrelFlame),         // Fase 5 — barril em chamas
      (dt, t) => { for (const e of hutEmbers) e.userData.flame.update(t); }, // brasa do chalé
      (dt, t) => chimneySmoke.update(dt, t),   // Fase 5 — chaminé fumegando
      (dt, t) => barbwireSparks.update(dt, t), // Fase 5 — cerca em curto
      (dt, t) => fgSparks.update(dt, t),       // Gráficos W4 — faíscas no primeiro plano
      // Gráficos W4 — holofotes do Sol da Noite varrem o pátio sem apagar
      (dt, t) => { for (const s of searchlights) s.head.rotation.y = Math.sin(t * .35 + s.phase) * .45; },
    ],
  };
}

function buildArukheeaSea(group, counts, rng, S = 1) {
  // Fase 12.4: anel do mar escala com o mundo (190–360 → 425–805 m, fora
  // do anel inicial de 380 m; padrão do anel de Priadus). Sem escalar, o
  // mar nascia DENTRO da arena 5× e os tubarões patrulhavam terra firme.
  const sea = new THREE.Mesh(
    new THREE.RingGeometry(190 * S, 360 * S, 48),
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
    const r = (208 + rng.next() * 40) * S;   // mar aberto 5×, além da rampa do terreno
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
// Passo 3 — MARÉ AMBIENTE: o mar respira SEMPRE (ciclo determinístico de
// 150 s, +2,4 m — ambientTideY), mesmo sem tsunami; o evento soma a
// tempestade por cima do nível da maré. Em t=0 a maré vale 0 (a base lida
// pelos testes da Fase 5 não se desloca).
function seaSurge(sea, hazard) {
  return (dt, t) => {
    const boost = hazard?.kind === 'tsunami' ? hazard.boost : 0;
    sea.position.y = .3 + Math.sin(t * .8) * .045 + ambientTideY(t) + boost * (4 + Math.sin(t * 1.9) * 1);
    if (boost > 0) sea.material.opacity = Math.min(.95, .82 + boost * .13);
  };
}

// Fase 5 — rotor do helicóptero de fuga gira (vitrine da prisão).
function rotorSpin(rotor, slot = null) {
  // Apache pousado = aeronave estacionada (rotor do GLB é malha fundida):
  // o giro era do fallback procedural e para junto com ele.
  return (dt) => { if (!slot?.userData.apacheApplied) rotor.rotation.y += dt * 9; };
}

// Fase 5 — chama do barril de óleo tremula (emissiva + escala).
function barrelFlameFlicker(flame) {
  const mat = flame.material;
  return (dt, t) => {
    mat.emissiveIntensity = 1.6 * (.85 + Math.sin(t * 11) * .2 + Math.sin(t * 23.7) * .1);
    flame.scale.y = 1 + Math.sin(t * 9.3) * .15;
    flame.userData.flame.update(t);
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
export function buildWorldMarks(scene, layout, scenario, dressingFactorOrQuality = 1) {
  // compat: número = dressingFactor histórico; objeto = tier de qualidade
  // inteiro (CIGKV REALISMO usa q.weathering nos marcos do 1º quadro).
  const quality = typeof dressingFactorOrQuality === 'object' && dressingFactorOrQuality
    ? dressingFactorOrQuality : {};
  const dressingFactor = typeof dressingFactorOrQuality === 'number'
    ? dressingFactorOrQuality : (quality.dressingFactor ?? 1);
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
  // dressingFactor (tier): marcos/vitrine são iguais em todo tier (regra
  // dura); só a camada de detalhe posicionado escala (Fase B Barburhen).
  const built = builder(group, scene, scenario, rng, registry.hazardState, dressingFactor, quality);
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
