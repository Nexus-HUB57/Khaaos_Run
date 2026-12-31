// Khaaos Run — Fase 22: CENÁRIOS VIVOS (dressing por distrito, nível Free Fire).
//
// A Fase 16 materializou a identidade dos mundos em MARCOS NO HORIZONTE (anel
// 205–340 m, fora da área jogável). A Fase 22 traz essa identidade PARA DENTRO
// da arena: cada distrito de cada cenário recebe um kit de cenário coerente
// com o nome do setor (scenarios.js) — barracas e raia de treino no campo de
// instrução, bancas com toldos e neve no setor urbano frio, poças de água/
// mangues/templo antigo/corais no arquipélago abissal, dunas/terra rachada
// com lava/trilhos no deserto vertical, estilhaços flutuantes/runas/fendas do
// vazio na singularidade dimensional.
//
// Filosofia do repo (mantida bit a bit):
//  - COLISÃO (2026-12-14): itens sólidos têm collider derivado dos mesmos
//    placements (colliders3d) e são invariantes por preset; placements
//    filtrados por colliders/loot/estradas/praça e dentro da área jogável;
//  - DETERMINISMO: mesma seed+cenário => mesmos placements (SeededRng);
//  - LÓGICA PURA de placements (districtDressing, sem THREE) + builder visual
//    (buildDistrictDressing) que registra contagens e ANIMATORS em
//    scene.userData.districtDressing (mesmo contrato dos worldMarks);
//  - ZERO assets externos: geometria + texturas 100% procedurais;
//  - QUALIDADE: density vem do tier (quality3d.dressingFactor).
import * as THREE from 'three';
import { SeededRng } from '../shared/rng.js';
import { districtDressing, sectorCoverPlacements, SECTOR_COVER_MIX, CIGKV_SECTOR_COVER_MIX, cigkvSilhouetteKit, DRESSING_SCALE } from './districtsPlan.js';
export { districtDressing, sectorCoverPlacements, SECTOR_COVER_MIX, CIGKV_SECTOR_COVER_MIX, cigkvSilhouetteKit, SOLID_DRESSING_TYPES, DRESSING_SCALE } from './districtsPlan.js';
import { mergeGeoms, floraTexture, floraBumpTexture, floraMaterialSpec } from './vegetation3d.js'; // identidade: micro-dressing fundido + flora texturizada
import { frustumPrism } from './prisms3d.js';
import { Emitter, getSharedParticles, bindParticleTicker } from './particles3d.js';
import {
  mudMaterial, waterPoolMaterial, snowMaterial, lavaMaterial,
  runeMaterial, riftMaterial, awningMaterial, plankMaterial,
  duneMaterial, signTexture,
  quicksandMaterial, mistMaterial, // F43 — areia movediça (W3) + neblina alucinógena (W2)
  mossMaterial, dryLakeMaterial,   // F66 — musgo invasor (W1) + lago seco (W1)
  crackAsphaltMaterial,            // T74-opt T03 — asfalto rachado com musgo (W1)
  weatheredFamily, weatheredTint, weatheredVariantIndex, scaleBoxUVs,
  camoMaterial, surfaceGrainTexture, oilPoolMaterial,
} from './textures3d.js';
import { krFlagMaterial, krBannerMaterial } from './krLogoFlag3d.js'; // Frente A — logo oficial KR nas bandeiras do CIGKV
import { createFlame } from './flame3d.js'; // chama procedural — cone emissivo liso lia Roblox (Lucas 2026-12-29)

// Chama do dressing no lugar do cone m.fire: mesma pegada (radius/height do
// cone), material próprio por instância (o animator escreve emissiveIntensity
// por chama — o oiltank compartilhava m.fire e tremulava junto com os outros)
// e fase dessincronizada por ordem de construção (determinística por build).
function districtFlame(m, radius, height, name = '') {
  m.__flameSeq = (m.__flameSeq ?? 0) + 1;
  return createFlame({
    radius, height, name, phase: m.__flameSeq * 2.399963,
    emissive: '#ff8c1e', color: '#ffb347', intensity: 1.6,
  });
}
import { loadGltfModel, loadGltfLods, cloneModel, OSSADA_MODELS, applyForgedApache } from './assets3d.js'; // E2E Arukheea: ossadas (Forge #69) + Apache (Forge #32) atravessam

// Placements puros vivem em districtsPlan.js (SSOT sim/sala/visual).

// ============================================================================
// Builder visual (THREE) + registry + animators
// ============================================================================

// sombra de contato por tipo (área aproximada da pegada)
const SHADOW_SIZE = {
  tent: 3.4, flagmast: .8, tirerow: 3.4, bleacher: 4.6, fanunit: 2.8, // C1: sombras acompanham a reescala
  stall: 2.6, billboard: 2.4, snowpile: 1.8, machinery: 3.4,
  mangrove: 2.9, walkway: 4.6, hut: 3.4, templestep: 4.8, statue: 1.3,
  brazier: 1.0, coral: 1.4, labdome: 3.2, campfire: 1.5, refinetower: 2.8,
  minecart: 2.3, banner: 1.0, crystal: 1.6,
  // Fase 31 — diretiva dos 4 mundos (destruição/selva/deserto/ilha)
  rubble: 1.6, burntcar: 2.0, deadtree: 1.8, smokecolumn: 1.2,
  roots: 1.8, fallenlog: 2.6, sporesac: 1.0, totem: 1.2,
  palmstump: 1.0, oiltank: 2.0, pipeline: 3.0, bones: 1.8, resortwall: 2.6,
  rail: 3.4,   // F42 — trilho da estação ferroviária (W1)
  palmtree: 2.4, prisonwall: 2.8, lighthouse: 2.2, whaleribs: 5.5, shipwreck: 4.4, // E2E: carcaça/navio em escala real
  // F43 — detalhes fiéis ao README por mundo
  skeleton: 3.6, collapse: 2.8, carnplant: 1.2, snaptrap: 1.2,
  // F48 — W4 chalés/barris + CIGKV parque canônico
  strawhut: 3.0, oilbarrel: 1.0, boulder: 2.0, ancienttree: 5.0,
  // T74 — canon W3/W4/CIGKV
  fallenpalm: 3.0, burnthut: 2.2, prisonkeep: 2.6, heli: 2.4, whalefactory: 3.4, holowall: 2.8,
  // F66 — DOCX de referência
  gazebo: 3.6, brokenbench: 1.6, grasstuft: .7, officerhouse: 6.2, officerfence: 2.1,
  brokenbridge: 4.4, isle: 2.4, rotcorpse: 1.8, barbwire: 2.6,
};

const ST = (color, o = {}) => new THREE.MeshStandardMaterial({
  color, roughness: o.rough ?? .85, metalness: o.metal ?? .08,
  ...(o.emissive ? { emissive: o.emissive, emissiveIntensity: o.ei ?? 1 } : {}),
  ...(o.flat ? { flatShading: true } : {}),
  ...(o.map ? { map: o.map } : {}),
  ...(o.side ? { side: o.side } : {}),
});

// Funde meshes estáticas filhas por material (mesma geometria, menos draw
// calls) — detalhe de relevo não pode custar um submit por peça no Low.
function mergeStaticByMaterial(group) {
  const byMat = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || child.isInstancedMesh) continue;
    child.updateMatrix();
    const geo = child.geometry.clone().applyMatrix4(child.matrix);
    if (!byMat.has(child.material)) byMat.set(child.material, { geos: [], cast: false, receive: false });
    const entry = byMat.get(child.material);
    entry.geos.push(geo);
    entry.cast ||= child.castShadow;
    entry.receive ||= child.receiveShadow;
    group.remove(child);
  }
  for (const [mat, entry] of byMat) {
    const mesh = new THREE.Mesh(mergeGeoms(entry.geos), mat);
    mesh.castShadow = entry.cast;
    mesh.receiveShadow = entry.receive;
    group.add(mesh);
  }
  return group;
}

// materiais compartilhados por build (uma cena por chamada)
function sharedMaterials(scenarioId = null, q = {}) {
  // Envelhecimento (vereditos Lucas 2026-12-14): Barburhen e CIGKV — pedra/
  // concreto/entulho/ferro/lona/madeira do dressing NÃO são cor sólida
  // lisa: textura procedural semeada por família, tamanho por tier. A
  // calibração difere (seedPrefix + painted/canvas no CIGKV, sem madeira
  // apodrecida de cidade fantasma). Outros mundos mantêm o histórico.
  const ghost = scenarioId === 'Barburhen';
  const cigkv = scenarioId === 'CIGKV';
  // CKESALTH REALISMO (12.3): o deserto entra na gramática de envelhecimento
  // com identidade própria — reboco de resort desbotado, lona beduína,
  // metal de refinaria corroído pelo calor e pedra-mesa clara. Antes o W3
  // inteiro era cor sólida chapada (e a duna, material default branco).
  const ckesalth = scenarioId === 'Ckesalth';
  // ARUKHEEA REALISMO (12.4): a ilha-prisão entra na gramática com
  // identidade própria — pedra da prisão com salitre, metal de porto
  // enferrujado pelo sal, rocha costeira molhada e palha de chalé
  // desbotada. Antes o W4 inteiro era cor sólida chapada.
  const arukheea = scenarioId === 'Arukheea';
  const aged = ghost || cigkv || ckesalth || arukheea;
  const w = q.weathering ?? { size: 256, variants: 4, featureScale: 1 };
  const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
    kind, base, size: w.size, variants: w.variants, repeatX, featureScale: w.featureScale,
    seedPrefix: cigkv ? 'cigkv' : ckesalth ? 'ckesalth' : arukheea ? 'arukheea' : 'barburhen', ...extra,
  });
  // famílias canônicas compartilhadas com world/interiors; cada uso é um
  // clone tingido de uma variante (zero canvas novo por tipo de dressing)
  const ruinFam = ghost || cigkv ? fam('ruin', '#948b78', 1.8, { rough: .97 }) : null;
  const metalFam = ghost || cigkv ? fam('metal', '#b0aca6', 1.8, { rough: .66, metal: .3 }) : null;
  const concreteFam = cigkv ? fam('concrete', '#8d8a84', 1.4) : null;
  const paintedFam = cigkv ? fam('painted', '#e8e2d4', 1, { rough: .92 }) : null;
  const canvasFam = cigkv ? fam('canvas', '#8a8a72', 1.6, { rough: .96 }) : null;
  const woodFam = cigkv || ckesalth || arukheea ? fam('wood', '#e2d8c8', 1.4, { rough: .95 }) : null;
  const saltStoneFam = arukheea ? fam('saltstone', '#9a9a94', 1.4, { rough: .93 }) : null;
  const saltMetalFam = arukheea ? fam('saltmetal', '#a89c90', 1.6, { rough: .7, metal: .34 }) : null;
  const wetRockFam = arukheea ? fam('wetrock', '#6a7278', 1.8, { rough: .62 }) : null;
  const thatchFam = arukheea ? fam('thatch', '#c9b183', 1.6, { rough: .96 }) : null;
  const stuccoFam = ckesalth ? fam('stucco', '#e6d9bc', 1.2, { rough: .94 }) : null;
  const bedouinFam = ckesalth ? fam('bedouin', '#cbb490', 1.4, { rough: .97 }) : null;
  const heatFam = ckesalth ? fam('heatmetal', '#a89c8c', 1.6, { rough: .68, metal: .34 }) : null;
  const sandstoneFam = ckesalth ? fam('sandstone', '#e2d2ac', 1.3, { rough: .96 }) : null;
  const pick = (family, v, color, extra) => weatheredTint(family[v % family.length], color, extra);
  return {
    stone: ckesalth ? pick(sandstoneFam, 1, '#d9c49a')
      : arukheea ? pick(saltStoneFam, 1, '#8a8a84')
        : aged ? pick(ruinFam, 1, '#c9c2b4') : ST('#9a948a', { rough: .92, flat: true }),
    stoneDark: ckesalth ? pick(sandstoneFam, 2, '#b39468')
      : arukheea ? pick(wetRockFam, 1, '#4a4642', { rough: .66 })
        : aged ? pick(ruinFam, 2, '#8f8a80') : ST('#6f6a62', { rough: .95, flat: true }),
    // cidade fantasma: madeira de Barburhen é APODRECIDA (textura com
    // podridão/musgo/farpa), nunca cor sólida limpa
    wood: ghost ? plankMaterial(1, { rotten: true })
      : cigkv ? pick(woodFam, 0, '#8a6a48')
        : ckesalth ? pick(woodFam, 0, '#a98a5f') // madeira ressecada pelo sol
          : arukheea ? pick(woodFam, 0, '#6e5433') // madeira de naufrágio encharcada de sal
            : ST('#6e5433', { rough: .9 }),
    woodDark: ghost
      ? (() => { const m = plankMaterial(1, { rotten: true }).clone(); m.color = new THREE.Color('#9a8874'); return m; })()
      : cigkv ? pick(woodFam, 1, '#5d4630')
        : ckesalth ? pick(woodFam, 1, '#7d6242')
          : arukheea ? pick(woodFam, 1, '#4e3a22')
            : ST('#4e3a22', { rough: .92 }),
    steel: ckesalth ? pick(heatFam, 1, '#7a7468', { rough: .58, metal: .42 })
      : arukheea ? pick(saltMetalFam, 1, '#62666c', { rough: .58, metal: .42 })
        : aged ? pick(metalFam, 1, '#62666c', { rough: .55, metal: .45 }) : ST('#4c4f55', { metal: .6, rough: .45 }),
    rust: ckesalth ? pick(heatFam, 2, '#a06844', { rough: .74 })
      : arukheea ? pick(saltMetalFam, 2, '#8a4a2a', { rough: .74, metal: .3 })
        : aged ? pick(metalFam, 2, '#a06844', { rough: .72 }) : ST('#7a4a2b', { metal: .4, rough: .72 }),
    rubber: cigkv
      ? (() => { const m = ST('#232326', { rough: .98 }); m.bumpMap = surfaceGrainTexture(7); m.bumpScale = .35; return m; })()
      : ST('#1c1d20', { rough: .95 }),
    cloth: cigkv ? (() => { const m = camoMaterial(0, { repeat: 1.35 }).clone(); m.side = THREE.DoubleSide; return m; })()
      : ckesalth ? (() => { const m = pick(bedouinFam, 0, '#b8a078'); m.side = THREE.DoubleSide; return m; })()
        : ST('#5d6b4a', { rough: .95, side: THREE.DoubleSide }),
    clothCold: cigkv ? (() => { const m = pick(canvasFam, 1, '#6d7a72'); m.side = THREE.DoubleSide; return m; })()
      : ckesalth ? (() => { const m = pick(bedouinFam, 1, '#9a7a58'); m.side = THREE.DoubleSide; return m; })()
        : ST('#5a6a74', { rough: .95, side: THREE.DoubleSide }),
    clothDesert: cigkv ? (() => { const m = pick(canvasFam, 2, '#9a8a64'); m.side = THREE.DoubleSide; return m; })()
      : ckesalth ? (() => { const m = pick(bedouinFam, 2, '#c4a878'); m.side = THREE.DoubleSide; return m; })()
        : ST('#8a6f42', { rough: .95, side: THREE.DoubleSide }),
    mangroveTrunk: ST('#4e3d2c', { rough: .95 }),
    mangroveCanopy: ST('#2f5d43', { rough: .92, flat: true }),
    thatch: arukheea
      ? (() => { const m = pick(thatchFam, 0, '#8a7444'); m.side = THREE.DoubleSide; return m; })()
      : ST('#8a7444', { rough: .95, flat: true }),
    glass: new THREE.MeshStandardMaterial({
      color: '#9fd8d2', transparent: true, opacity: .28, roughness: .12, metalness: .1,
      side: THREE.DoubleSide, depthWrite: false,
    }),
    crystal: ST('#6fd4e8', { emissive: '#2e9bb8', ei: .8, flat: true, rough: .3, metal: .1 }),
    shard: ST('#8f9fd8', { emissive: '#4a5ec8', ei: .55, flat: true, rough: .35 }),
    coral: ST('#e8788a', { emissive: '#a83a52', ei: .5, rough: .7 }),
    coralAlt: ST('#7fd4c0', { emissive: '#2e8a72', ei: .5, rough: .7 }),
    fire: ST('#ffb347', { emissive: '#ff8c1e', ei: 1.6, rough: .5 }),
    templeStone: ST('#a8a091', { rough: .94, flat: true }),
    // Fase 31 — diretiva dos 4 mundos
    burnt: ST('#26221e', { rough: .95, flat: true }),          // madeira/metal carbonizados
    ash: ST('#4a4642', { rough: .98, flat: true }),            // cinza de Barburhen
    bone: ckesalth || arukheea
      ? (() => { const m = ST(ckesalth ? '#d8cbb0' : '#b3a284', { rough: ckesalth ? .92 : 1, flat: true }); m.bumpMap = surfaceGrainTexture(11); m.bumpScale = ckesalth ? .45 : .85; return m; })() // Lucas 2026-12-26: osso branqueado liso lia Roblox em Arukheea — tom envelhecido + grão forte (Ckesalth intacto)
      : ST('#d8d0bc', { rough: .85, flat: true }),           // marfim de osso (W3/W4: branqueado, com grão)
    oil: new THREE.MeshStandardMaterial({
      color: '#0c0e10', roughness: .16, metalness: .45,        // óleo negro espelhado
    }),
    swampRoot: ST('#3a3020', { rough: .96, flat: true }),      // raízes do pântano
    spore: ST('#6e7f42', { emissive: '#42541e', ei: .28, rough: .8, flat: true }), // PRIADUS REALISMO: esporo fosco, não disco neon
    palmTrunk: ckesalth || arukheea
      ? new THREE.MeshStandardMaterial({ color: ckesalth ? '#a98a5f' : '#6b5433', map: floraTexture('bark', scenarioId), bumpMap: floraBumpTexture('bark', scenarioId), bumpScale: floraMaterialSpec(scenarioId).barkBumpScale, roughness: floraMaterialSpec(scenarioId).barkRoughness, flatShading: true })
      : ST('#6b5433', { rough: .94 }),
    // W3: fronde de palmeira CAÍDA é seca/dourada, não verde vivo de praia
    palmFrond: ckesalth || arukheea
      ? new THREE.MeshStandardMaterial({ color: ckesalth ? '#9a8a54' : '#4a6b42', map: floraTexture('foliage', scenarioId), bumpMap: floraBumpTexture('foliage', scenarioId), bumpScale: floraMaterialSpec(scenarioId).foliageBumpScale, roughness: floraMaterialSpec(scenarioId).foliageRoughness, flatShading: true, side: THREE.DoubleSide })
      : ST('#3f6b35', { rough: .9, flat: true, side: THREE.DoubleSide }), // W4: verde costeiro cinzento, não verde de praia
    prisonStone: arukheea ? pick(saltStoneFam, 0, '#5e5a52')
      : ST('#5e5a52', { rough: .93, flat: true }),    // pedra da prisão (W4: salitre/escorrido/musgo de base)
    holo: new THREE.MeshBasicMaterial({
      color: '#ffd28a', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false,
    }),                                                        // luz do farol
    // F43 — materiais dos detalhes fiéis por mundo
    concrete: cigkv ? pick(concreteFam, 0, '#b8b2a4') : ghost ? pick(ruinFam, 3, '#b5aea2')
      : ckesalth ? pick(stuccoFam, 0, '#d9c8a4')
        : arukheea ? pick(saltStoneFam, 3, '#8f8a80') : ST('#8f8a80', { rough: .93, flat: true }),
    debris: ckesalth ? pick(sandstoneFam, 0, '#bfa87c')
      : arukheea ? pick(wetRockFam, 2, '#5c574f', { rough: .7 })
        : aged ? pick(ruinFam, 0, '#7a756c') : ST('#5c574f', { rough: .96, flat: true }),
    acid: ST('#5e8a44', { emissive: '#2e5216', ei: .3, rough: .7, flat: true }), // PRIADUS REALISMO: flora carnívora orgânica, não neon
    vine: ST('#3f6b2a', { rough: .92 }),                       // tentáculos rasteiros W2
    finMat: ST('#3d4a52', { rough: .35, metal: .1 }),          // pele molhada do tubarão W4
    // F48 — fidelidade canônica W4/CIGKV
    // copa/tronco do carvalho antigo com a MESMA flora texturizada das
    // árvores globais — esfera chapada era o "Roblox" do Parque Abandonado
    oakCanopy: cigkv
      ? new THREE.MeshStandardMaterial({ color: '#7d9a58', map: floraTexture('foliage', scenarioId), bumpMap: floraBumpTexture('foliage', scenarioId), bumpScale: floraMaterialSpec(scenarioId).foliageBumpScale, roughness: floraMaterialSpec(scenarioId).foliageRoughness, flatShading: true, side: THREE.DoubleSide })
      : ST('#4f7a38', { rough: .9, flat: true, side: THREE.DoubleSide }),
    oakTrunk: cigkv
      ? new THREE.MeshStandardMaterial({ color: '#8a765c', map: floraTexture('bark', scenarioId), bumpMap: floraBumpTexture('bark', scenarioId), bumpScale: floraMaterialSpec(scenarioId).barkBumpScale, roughness: floraMaterialSpec(scenarioId).barkRoughness, flatShading: true })
      : ST('#4a3a26', { rough: .95, flat: true }),
    strawFresh: arukheea
      ? (() => { const m = pick(thatchFam, 2, '#9c8448'); m.side = THREE.DoubleSide; return m; })()
      : ST('#9c8448', { rough: .95, flat: true, side: THREE.DoubleSide }), // palha intacta W4
    strawChar: arukheea
      ? (() => { const m = pick(thatchFam, 1, '#3a322a', { rough: .97 }); m.side = THREE.DoubleSide; return m; })()
      : ST('#2b241c', { rough: .96, flat: true, side: THREE.DoubleSide }),  // palha queimada W4
    barrelRust: ckesalth ? pick(heatFam, 3, '#a85a38', { rough: .74 })
      : arukheea ? pick(saltMetalFam, 3, '#a85a38', { rough: .72, metal: .3 })
        : aged ? pick(metalFam, 3, '#a85a38', { rough: .72 }) : ST('#8a3c26', { metal: .35, rough: .68 }),
    // CKESALTH REALISMO: duna com areia ondulada texturizada — m.dune não
    // existia e a duna nascia com material default BRANCO (11 meshes Low)
    dune: duneMaterial(2),
    // variantes por construção (null fora do Ckesalth): cada item escolhe a
    // sua pelo variant do placement — vizinhos não repetem mancha/ferrugem
    ckStucco: stuccoFam, ckBedouin: bedouinFam, ckHeat: heatFam, ckSandstone: sandstoneFam,
    // variantes por construção (null fora de Arukheea)
    arSaltStone: saltStoneFam, arSaltMetal: saltMetalFam, arWetRock: wetRockFam, arThatch: thatchFam,
    // LOD do fallback/contêiner/navio de Arukheea em low/medium: o
    // visual final da ossada é o GLB forjado (preload no initWorld +
    // LOD0/1) e o teto Low de 145k tris é lei — fallback denso só em
    // high, onde o orçamento comporta. Identidade/contagens iguais.
    arLean: arukheea && (q.dressingFactor ?? 1) < 1,
    // CIGKV REALISMO: famílias p/ a casa dos oficiais do dressing reusar
    // o pastel canônico com variante por construção (null fora do CIGKV)
    officerPainted: paintedFam,
    officerRoof: woodFam,
  };
}

// ---------- item builders (cada um retorna um Group com pivô no chão) ----------
// funde partes do mesmo material num mesh só (draws não explodem)
function bakeGeo(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m); return geo;
}

const BUILDERS = {
  tent(m, variant) {
    // C1 (escala humana): barraca militar 3,2×4,2 m, cumeeira a 2,4 m —
    // a anterior (2,6×3,4×1,7) ficava abaixo da cabeça do avatar (1,8 m).
    const { w, d, h } = DRESSING_SCALE.tent;
    const g = new THREE.Group();
    // topo alongado (lT 62% do comprimento): cumeeira de barraca militar,
    // não pirâmide — mesma geometria/tris do frustum
    const body = new THREE.Mesh(frustumPrism({ wB: w, wT: .35, lB: d, lT: d * .62, h }),
      variant === 0 ? m.cloth : variant === 1 ? m.clothCold : m.clothDesert);
    body.castShadow = body.receiveShadow = true;
    // ripa central
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(.08, .22, d), m.woodDark);
    ridge.position.y = h - .02;
    g.add(body, ridge);
    // CKESALTH REALISMO: cordas de sustentação + estacas — a tenda do
    // vilarejo beduíno é amarrada contra o vento do deserto, não um prisma
    if (m.ckBedouin) {
      for (const [sx, sz] of [[-2.05, -1.85], [2.05, -1.85], [-2.05, 1.85], [2.05, 1.85]]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, 1.9, 4), m.woodDark);
        rope.position.set(sx * .82, .8, sz * .92);
        rope.rotation.z = sx > 0 ? .62 : -.62;
        rope.rotation.x = sz > 0 ? -.3 : .3;
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, .4, 5), m.wood);
        stake.position.set(sx, .16, sz);
        stake.rotation.z = sx > 0 ? -.35 : .35;
        g.add(rope, stake);
      }
    }
    return g;
  },
  flagmast(m, variant) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, 4.6, 6), m.steel);
    pole.position.y = 2.3; pole.castShadow = true;
    // Frente A: bandeira = logo oficial KR (krLogoFlag3d) em vez de cor
    // chapada por variante — mesmo plano/draw, maior p/ leitura a distância
    // (1,5×0,94 m, topo a 4,55 m sob o topo do mastro). flagmast só existe
    // no kit do CIGKV (districtsPlan), os 4 setores + perímetro.
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .94), krFlagMaterial());
    flag.name = 'cigkv-kr-flag';
    flag.userData.krLogoFlag = true;
    flag.position.set(.78, 4.08, 0); // ancorada no mastro (pivô na borda p/ sway)
    flag.castShadow = false;
    g.add(pole, flag);
    g.userData.flag = flag;
    return g;
  },
  tirerow(m) {
    const g = new THREE.Group();
    // Onda 2/C2+D1: segmentos do toro 8×14 -> 6×12 e fileira fundida num
    // mesh só — pneu deitado com bump de borracha lê igual a distância de
    // jogo e devolve ~1,9k tris + 3 draws/fileira p/ financiar a
    // cobertura de setor e o kit de silhueta dentro do teto Low.
    const geo = new THREE.TorusGeometry(.36, .16, 6, 12);
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(geo, m.rubber);
      t.position.set(-1.35 + i * .9, .18, (i % 2 ? .06 : -.06));
      t.rotation.set(Math.PI / 2, 0, (i % 2 ? .12 : -.1));
      t.castShadow = t.receiveShadow = true;
      g.add(t);
    }
    return mergeStaticByMaterial(g);
  },
  bleacher(m) {
    // C1 (escala humana): 3 fileiras reais de arquibancada — espelho de
    // 0,45 m (degrau de banco), piso de 0,85 m, topo a 1,35 m e 5,4 m de
    // largura; a anterior somava 0,94 m de altura total (banco de brinquedo).
    const { w, rowD, rise, rows } = DRESSING_SCALE.bleacher;
    const g = new THREE.Group();
    for (let i = 0; i < rows; i++) {
      const stepH = rise * (i + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, stepH, rowD), m.wood);
      step.position.set(0, stepH / 2, -i * (rowD - .03));
      step.castShadow = step.receiveShadow = true;
      g.add(step);
    }
    return mergeStaticByMaterial(g); // Onda 2: 3 fileiras, 1 draw
  },
  fanunit(m) {
    // C1: exaustor industrial em escala — base r1,3, aro r1,1 a 1,4 m
    // (topo 1,52 m); antes base r1,15 com aro a 1,15 m.
    const { baseR, rimR, rimY } = DRESSING_SCALE.fanunit;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR - .1, baseR, .6, 12), m.steel);
    base.position.y = .3; base.castShadow = base.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, .08, 6, 14), m.steel); // Onda 2: aro 8×18 -> 6×14 (financia o teto Low)
    rim.position.y = rimY; rim.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .34, 8), m.rust);
    hub.position.y = rimY;
    g.add(base, rim, hub);
    const blades = new THREE.Group();
    // Onda 2: pás fundidas num mesh só dentro do rotor (gira igual, 1 draw)
    const bladeGeos = [];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.BoxGeometry(.92, .05, .3);
      geo.applyMatrix4(new THREE.Matrix4()
        .makeRotationY(-i * Math.PI / 2 + Math.PI / 4)
        .setPosition(Math.cos(i * Math.PI / 2) * .6, rimY, Math.sin(i * Math.PI / 2) * .6));
      bladeGeos.push(geo);
    }
    const bladeMesh = new THREE.Mesh(mergeGeoms(bladeGeos), m.steel);
    bladeMesh.castShadow = true;
    blades.add(bladeMesh);
    blades.userData.spin = true; // animator gira o rotor
    mergeStaticByMaterial(g); // base+aro (aço) e hub (ferrugem): 2 draws
    g.add(blades);
    g.userData.rotor = blades;
    return g;
  },
  // T74-opt T01 — DOCX W1: "Galpões, silos, containers" no Setor Industrial.
  // Benchmark CoD: silograin agroindustrial enferrujado (abside + escada de
  // manutenção) e contêineres marítimos com tinta RAL desbotada + ferrugem
  // nas soldas — silhuetas industriais inconfundíveis no desembarque.
  silo(m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 4.6, 14), m.barrelRust);
    body.position.y = 2.3; body.castShadow = body.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.barrelRust);
    cap.position.y = 4.6; cap.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.56, .045, 6, 20), m.rust);
    band.position.y = 2.2; band.rotation.x = Math.PI / 2;
    const band2 = band.clone(); band2.position.y = 3.6;
    // escada de manutenção (2 trilhos + degraus)
    const railGeo = new THREE.BoxGeometry(.05, 4.2, .05);
    for (const s of [0, 1]) {
      const rl = new THREE.Mesh(railGeo, m.steel);
      rl.position.set(1.58, 2.2, s * .3 - .15);
      g.add(rl);
    }
    for (let i = 0; i < 8; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, .34), m.steel);
      step.position.set(1.58, .5 + i * .5, 0);
      g.add(step);
    }
    g.add(body, cap, band, band2);
    g.name = 'silo';
    return g;
  },
  container(m, variant) {
    const g = new THREE.Group();
    // cores RAL desbotadas (verde industrial / terracota / cinza oxidadas)
    const ral = ['#2e5e4e', '#8a4a2e', '#6f6f62'][variant % 3];
    const box = new THREE.Mesh(new THREE.BoxGeometry(6, 2.5, 2.4), ST(ral, { rough: .92 }));
    box.position.y = 1.25; box.castShadow = box.receiveShadow = true;
    g.add(box);
    // nervuras verticais (chapa ondulada); lean Arukheea low/medium:
    // 3 nervuras + sem solda do chão financiam os 12 contêineres no
    // teto Low sem encolher a caixa nem apagar a leitura ondulada.
    const ribs = m.arLean ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
    for (const i of ribs) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.4, 2.42), m.rust);
      rib.position.set(i * (m.arLean ? 1.9 : 1.18), 1.25, 0);
      g.add(rib);
    }
    // soldas ferrugentas nas bordas
    const seam = new THREE.Mesh(new THREE.BoxGeometry(6.02, .12, 2.42), m.rust);
    seam.position.y = 2.42; g.add(seam);
    if (!m.arLean) { const seam2 = seam.clone(); seam2.position.y = .12; g.add(seam2); }
    // pilha: variant ímpar recebe segundo contêiner (leve giro, tinta diferente)
    if (variant % 2 === 1) {
      const top = box.clone();
      top.material = ST(['#8a4a2e', '#2e5e4e', '#6f6f62'][(variant + 1) % 3], { rough: .95 });
      top.position.set(.1, 3.78, .05); top.rotation.y = .06;
      g.add(top);
    }
    g.name = 'container';
    // Arukheea: funde por material na origem (nervuras/soldas rust =
    // 1 draw) — 12 contêineres novos sem explodir draws; Barburhen
    // mantém o builder histórico bit a bit (baseline dele intacto).
    return m.arSaltStone ? mergeStaticByMaterial(g) : g;
  },
  stall(m, variant) {
    const g = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(.05, .05, 2.1, 6);
    for (const [px, pz] of [[-1.1, -.7], [1.1, -.7], [-1.1, .7], [1.1, .7]]) {
      const p = new THREE.Mesh(postGeo, m.woodDark);
      p.position.set(px, 1.05, pz);
      g.add(p);
    }
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.3, .12, 1.4), m.plank);
    table.position.y = .85; table.castShadow = table.receiveShadow = true;
    const awn = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9),
      awningMaterial(['#b8452e', '#2e6b8a', '#8a6b2e'][variant % 3]));
    awn.position.set(0, 2.15, .1); awn.rotation.x = -Math.PI / 2 + .34;
    awn.castShadow = true;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(.5, .34, .5), m.wood);
    crate.position.set(.55, 1.08, .15); crate.rotation.y = .5; crate.castShadow = true;
    g.add(table, awn, crate);
    return g;
  },
  billboard(m, variant) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, 3, .16), m.steel);
      leg.position.set(s * .9, 1.5, 0); leg.castShadow = true;
      g.add(leg);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.7, .1), m.woodDark);
    panel.position.y = 3.4; panel.castShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.45),
      new THREE.MeshBasicMaterial({
        map: signTexture(), // escrita não aprovada fora: placa do emblema oficial
        toneMapped: false,
      }));
    face.position.set(0, 3.4, .07); face.name = 'kr-logo-sign'; face.userData.krLogoSign = true;
    g.add(panel, face);
    return g;
  },
  snowpile(m) {
    const g = new THREE.Group();
    const geo = new THREE.SphereGeometry(1, 10, 8);
    for (const [dx, dz, s] of [[0, 0, 1], [.7, .3, .6], [-.6, .2, .5]]) {
      const b = new THREE.Mesh(geo, m.snow);
      b.position.set(dx, .12, dz);
      b.scale.set(s, .35, s * .8);
      b.receiveShadow = true; b.castShadow = true;
      g.add(b);
    }
    return g;
  },
  machinery(m) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, 1.6), m.rust);
    base.position.y = .25; base.castShadow = base.receiveShadow = true;
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1.3, 10), m.rust);
    boiler.position.set(-.5, 1.1, 0); boiler.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.55, 10, 8), m.rust);
    dome.position.set(-.5, 1.75, 0); dome.castShadow = true;
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, 1.6, 8), m.steel);
    chim.position.set(.7, 1.6, -.3); chim.castShadow = true;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(.5, .09, 8, 16), m.steel);
    wheel.position.set(.85, .95, .35); wheel.rotation.y = Math.PI / 2;
    g.add(base, boiler, dome, chim, wheel);
    return g;
  },
  mangrove(m) {
    const g = new THREE.Group();
    const h = 3.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.16, .26, h, 7), m.mangroveTrunk);
    trunk.position.y = h / 2 + .55; trunk.castShadow = true;
    g.add(trunk);
    // raízes aéreas inclinadas (assinatura do mangue)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + .3;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, 1.5, 5), m.mangroveTrunk);
      root.position.set(Math.cos(a) * .5, .6, Math.sin(a) * .5);
      root.rotation.set(Math.sin(a) * .55, 0, -Math.cos(a) * .55);
      root.castShadow = true;
      g.add(root);
    }
    const canopy = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), m.mangroveCanopy);
    canopy.position.y = h + .9; canopy.scale.set(1.15, .8, 1.15);
    canopy.castShadow = canopy.receiveShadow = true;
    g.add(canopy);
    return g;
  },
  walkway(m) {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.5, .12, 5), m.plank);
    deck.position.y = .42; deck.castShadow = deck.receiveShadow = true;
    g.add(deck);
    for (const s of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(.16, .36, 5), m.woodDark);
      beam.position.set(s * .62, .21, 0);
      g.add(beam);
    }
    // pranchas transversais (ritmo visual)
    for (let i = 0; i < 5; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.56, .05, .34), m.woodDark);
      slat.position.set(0, .5, -2 + i * 1);
      g.add(slat);
    }
    return g;
  },
  hut(m) {
    const g = new THREE.Group();
    for (const [px, pz] of [[-.9, -.7], [.9, -.7], [-.9, .7], [.9, .7]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.4, 6), m.woodDark);
      leg.position.set(px, .7, pz); leg.castShadow = true;
      g.add(leg);
    }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.2, .14, 1.8), m.plank);
    floor.position.y = 1.44; floor.castShadow = floor.receiveShadow = true;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 1.15, 1.6), m.thatch);
    wall.position.y = 2.08; wall.castShadow = true;
    const roof = new THREE.Mesh(frustumPrism({ wB: 2.5, wT: .25, lB: 2.1, lT: .25, h: .95 }), m.thatch);
    roof.position.y = 2.66; roof.castShadow = true;
    g.add(floor, wall, roof);
    return g;
  },
  templestep(m) {
    const g = new THREE.Group();
    const specs = [[4.6, .55], [3.5, .5], [2.4, .45]];
    let y = 0;
    for (const [w, h] of specs) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * .8), m.templeStone);
      step.position.y = y + h / 2;
      step.castShadow = step.receiveShadow = true;
      g.add(step);
      y += h;
    }
    // blocos de canto do topo (altare)
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(.34, .5, .34), m.stoneDark);
      block.position.set(dx * .95, y + .25, dz * .76);
      block.castShadow = true;
      g.add(block);
    }
    return g;
  },
  statue(m) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .9), m.stoneDark);
    base.position.y = .25; base.castShadow = base.receiveShadow = true;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(.18, .24, 1.3, 8), m.templeStone);
    column.position.y = 1.15; column.castShadow = true;
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), m.templeStone);
    shoulders.position.y = 1.95; shoulders.scale.set(1.25, .7, .8); shoulders.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(.19, 8, 7), m.templeStone);
    head.position.y = 2.35; head.scale.set(.85, 1.1, .9); head.castShadow = true;
    g.add(base, column, shoulders, head);
    return g;
  },
  brazier(m) {
    const g = new THREE.Group();
    for (const [dx, dz] of [[-.3, -.3], [.3, -.3], [0, .38]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.035, .05, .8, 5), m.stoneDark);
      leg.position.set(dx, .4, dz);
      g.add(leg);
    }
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.42, .26, .3, 10), m.stoneDark);
    bowl.position.y = .95; bowl.castShadow = true;
    const flame = districtFlame(m, .22, .55);
    flame.position.y = 1.35;
    g.add(bowl, flame);
    g.userData.flame = flame;
    return g;
  },
  coral(m, variant) {
    const g = new THREE.Group();
    const mat = variant % 2 ? m.coralAlt : m.coral;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + .4;
      const h = .5 + (i % 3) * .35;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(.05, .11, h, 6), mat);
      branch.position.set(Math.cos(a) * .22, h / 2, Math.sin(a) * .22);
      branch.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3);
      branch.castShadow = true;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(.11, 7, 6), mat);
      tip.position.y = h / 2;
      branch.add(tip);
      g.add(branch);
    }
    return g;
  },
  labdome(m) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .4, 16), m.steel);
    base.position.y = .2; base.castShadow = base.receiveShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.glass);
    dome.position.y = .4;
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, .9, 8), m.coralAlt);
    emitter.position.y = 1; emitter.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, .06, 6, 20), m.steel);
    ring.position.y = .42; ring.rotation.x = Math.PI / 2;
    g.add(base, dome, emitter, ring);
    return g;
  },
  campfire(m) {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(.16, 0), m.stoneDark);
      stone.position.set(Math.cos(a) * .55, .12, Math.sin(a) * .55);
      stone.rotation.set(a, a * 2, 0);
      g.add(stone);
    }
    for (const rz of [.6, -.6]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .9, 6), m.woodDark);
      log.position.y = .12; log.rotation.set(Math.PI / 2, rz, 0);
      g.add(log);
    }
    const flame = districtFlame(m, .24, .6);
    flame.position.y = .48;
    g.add(flame);
    g.userData.flame = flame;
    return g;
  },
  dune(m, variant) {
    const g = new THREE.Group();
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m.dune);
    mound.scale.set(2.3, .42, 1.5);
    mound.position.y = .05;
    mound.receiveShadow = true; mound.castShadow = false; // rente ao chão
    g.add(mound);
    // crista de vento + montículo satélite: silhueta de duna, não meia-esfera
    const crest = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m.dune);
    crest.scale.set(1.7, .3, .62);
    crest.position.set(-.3 + variant * .3, .3, -.28);
    crest.rotation.y = .24 - variant * .18;
    crest.receiveShadow = true;
    const satellite = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), m.dune);
    satellite.scale.set(1.15, .26, .85);
    satellite.position.set(1.55 - variant * .5, .02, .95);
    satellite.receiveShadow = true;
    g.add(crest, satellite);
    return g;
  },
  refinetower(m, variant) {
    const g = new THREE.Group();
    g.name = 'refinetower';
    // CKESALTH REALISMO: coluna em metal corroído pelo calor, variante por torre
    const columnMat = m.ckHeat
      ? weatheredTint(m.ckHeat[variant % m.ckHeat.length], '#8a8074', { rough: .62, metal: .38 })
      : m.steel;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, 6.4, 10), columnMat);
    column.position.y = 3.2; column.castShadow = true;
    g.add(column);
    for (const y of [1.6, 3.2, 4.8]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 6, 14), m.rust);
      ring.position.y = y; ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    // plataforma de manutenção + escada de marinheiro (relevo industrial)
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(.78, .78, .07, 12), m.steel);
    platform.position.y = 4.84; platform.castShadow = true;
    g.add(platform);
    for (const lx of [-.16, .16]) {
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(.045, 4.8, .045), m.rust);
      railBar.position.set(lx, 2.4, .62);
      g.add(railBar);
    }
    for (let i = 0; i < 9; i++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(.34, .04, .04), m.rust);
      rung.position.set(0, .45 + i * .52, .62);
      g.add(rung);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.18, .3, .8, 8), m.rust);
    cap.position.y = 6.8; cap.castShadow = true;
    const flare = districtFlame(m, .16, .5);
    flare.position.y = 7.35;
    g.add(cap, flare);
    g.userData.flame = flare;
    return g;
  },
  minecart(m) {
    const g = new THREE.Group();
    // trilhos (2 barras + dormentes) ao longo do eixo local Z
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, 9), m.steel);
      rail.position.set(s * .5, .05, 0);
      g.add(rail);
    }
    for (let i = 0; i < 7; i++) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(1.3, .07, .22), m.woodDark);
      tie.position.set(0, .02, -3.9 + i * 1.3);
      g.add(tie);
    }
    const car = new THREE.Mesh(frustumPrism({ wB: 1.15, wT: .85, lB: 1.7, lT: 1.4, h: .62 }), m.rust);
    car.position.y = .62; car.castShadow = true;
    for (const [wx, wz] of [[-.5, -.55], [.5, -.55], [-.5, .55], [.5, .55]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .1, 8), m.rubber);
      w.position.set(wx, .3, wz); w.rotation.z = Math.PI / 2;
      g.add(w);
    }
    g.add(car);
    return g;
  },
  banner(m, variant) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 5.4, 7), m.woodDark);
    pole.position.y = 2.7; pole.castShadow = true;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.5),
      krBannerMaterial()); // regra fundamental: bandeira = logo oficial KR
    cloth.name = 'ckesalth-kr-banner'; cloth.userData.krLogoFlag = true;
    cloth.position.set(.8, 4, 0);
    cloth.castShadow = false;
    g.add(pole, cloth);
    g.userData.flag = cloth;
    return g;
  },
  crystal(m) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const h = 1 + (i % 2) * .8;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(.3, 0), m.crystal);
      c.position.set(Math.cos(a) * .3, h / 2 + .1, Math.sin(a) * .3);
      c.scale.set(.7, h * 1.6, .7);
      c.rotation.y = a;
      c.castShadow = true;
      g.add(c);
    }
    return g;
  },
  shard(m) {
    // estilhaço flutuante: base rochosa + cristal suspenso (animator faz o bob)
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0),
      ST('#4a4458', { flat: true, rough: .9 }));
    rock.scale.set(1.2, .55, 1);
    rock.position.y = .3; rock.castShadow = true;
    const float = new THREE.Mesh(new THREE.OctahedronGeometry(.34, 0), m.shard);
    float.position.y = 1.35; float.castShadow = true;
    g.add(rock, float);
    g.userData.floatMesh = float;
    return g;
  },
  quantumring(m) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .07, 8, 24), m.steel);
    ring.position.y = 1.55; ring.castShadow = true;
    const rune = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), runeMaterial('#59e6ff'));
    rune.position.y = 1.55;
    rune.rotation.y = Math.PI; // face para dentro do anel
    g.add(ring, rune);
    // pilares laterais finos
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.7, .1), m.steel);
      leg.position.set(s * 1.25, .85, 0);
      g.add(leg);
    }
    // anel + runa giram no próprio plano (stateless via animator com t)
    g.userData.spinners = [ring, rune];
    return g;
  },
  rift(m) {
    const g = new THREE.Group();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), riftMaterial());
    plane.position.y = 1.25;
    const plane2 = plane.clone();
    plane2.rotation.y = Math.PI / 2;
    g.add(plane, plane2);
    g.userData.waver = plane;
    return g;
  },

  // ---------- Fase 31 — diretiva dos 4 mundos (W1-W4) ----------
  // W1 BARBURHEN — O Mundo da Destruição: entulho, carro queimado, árvore
  // morta e coluna de fumaça (cidade que desmorona dia após dia)
  rubble(m) {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const s = .18 + (i % 3) * .12;
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), i % 2 ? m.stone : m.stoneDark);
      c.position.set(Math.sin(i * 2.4) * .5, s * .6, Math.cos(i * 1.7) * .5);
      c.rotation.set(i, i * 2, i * .5);
      c.castShadow = c.receiveShadow = true;
      g.add(c);
    }
    const rebar = new THREE.Mesh(new THREE.BoxGeometry(.04, .7, .04), m.rust);
    rebar.position.set(.3, .32, -.1); rebar.rotation.z = .4; rebar.castShadow = true;
    g.add(rebar);
    return g;
  },
  burntcar(m) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, .55, .95), m.burnt);
    body.position.y = .55; body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, .42, .85), m.burnt);
    cabin.position.set(-.1, 1.0, 0); cabin.castShadow = true;
    g.add(body, cabin);
    for (const [wx, wz] of [[-.62, .48], [.62, .48], [-.62, -.48], [.62, -.48]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .16, 10), m.rubber);
      w.rotation.x = Math.PI / 2; w.position.set(wx, .26, wz); w.castShadow = true;
      g.add(w);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .5), m.ash);
    seat.position.set(0, .84, 0); seat.rotation.z = .12;
    g.add(seat);
    return g;
  },
  deadtree(m) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, 2.6, 6), m.burnt);
    trunk.position.y = 1.3; trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(.03, .06, 1.1, 5), m.burnt);
      br.position.set(Math.sin(i * 2.1) * .35, 1.5 + i * .38, Math.cos(i * 2.1) * .35);
      br.rotation.z = Math.sin(i * 2.1) * .9; br.rotation.x = Math.cos(i * 2.1) * .9;
      br.castShadow = true;
      g.add(br);
    }
    return g;
  },
  smokecolumn(m) {
    // F33 — chaminé do caos: a voluta ESTÁTICA (cone opacity .3) saiu — a
    // fumaça agora é REAL (emissor no pool compartilhado de partículas,
    // registrado no loop de dressing abaixo). A chaminé fica como fonte.
    const g = new THREE.Group();
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(.16, .22, 1.0, 8), m.rust);
    stack.position.y = .5; stack.castShadow = true;
    g.add(stack);
    return g;
  },

  // W2 PRIADUS — A Floresta da Escuridão: raízes expostas, tronco caído,
  // saco de esporos bioluminescente e totem da caça
  roots(m) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, 1.3, 5), m.swampRoot);
      r.position.set(Math.sin(i * 1.6) * .4, .12, Math.cos(i * 1.6) * .4);
      r.rotation.set(Math.cos(i) * .9, i, Math.sin(i * .7) * .9);
      r.castShadow = true;
      g.add(r);
    }
    return g;
  },
  fallenlog(m) {
    const g = new THREE.Group();
    const log = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, 2.6, 7), m.mangroveTrunk);
    log.rotation.z = Math.PI / 2; log.rotation.y = .3; log.position.y = .26;
    log.castShadow = log.receiveShadow = true;
    const moss = new THREE.Mesh(new THREE.BoxGeometry(1.2, .08, .3), m.mangroveCanopy);
    moss.position.set(-.3, .48, 0); moss.rotation.y = .3;
    g.add(log, moss);
    return g;
  },
  sporesac(m) {
    const g = new THREE.Group();
    const sac = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), m.spore);
    sac.position.y = .32; sac.scale.set(1, 1.25, 1); sac.castShadow = true;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, .2, 5), m.swampRoot);
    stalk.position.y = .08;
    g.add(sac, stalk);
    g.userData.pulse = sac; // pulso bioluminescente no animator
    return g;
  },
  totem(m) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(.18, 2.2, .18), m.woodDark);
    post.position.y = 1.1; post.castShadow = true;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(.26, .2, .22), m.bone);
    skull.position.y = 2.0; skull.castShadow = true;
    const band = new THREE.Mesh(new THREE.BoxGeometry(.22, .08, .2), m.rust);
    band.position.y = 1.4;
    g.add(post, skull, band);
    return g;
  },

  // W3 CKESALTH — O Deserto das Almas Esquecidas: toco de palmeira, tanque
  // de óleo, oleoduto, ossos no chão e muralha do resort
  palmstump(m) {
    const g = new THREE.Group();
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(.2, .26, .5, 8), m.palmTrunk);
    stump.position.y = .25; stump.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.24, .04, 5, 10), m.woodDark);
    ring.rotation.x = Math.PI / 2; ring.position.y = .5;
    g.add(stump, ring);
    for (let i = 0; i < 2; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(.7, .16), m.palmFrond);
      frond.position.set(Math.cos(i * 2.4) * .3, .44, Math.sin(i * 2.4) * .3);
      frond.rotation.set(-.7, i * 2.4, 0);
      g.add(frond);
    }
    return g;
  },
  oiltank(m, variant) {
    const g = new THREE.Group();
    const tankMat = m.ckHeat
      ? weatheredTint(m.ckHeat[variant % m.ckHeat.length], '#9a6a44', { rough: .72 })
      : m.rust;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.1, 12), tankMat);
    tank.position.y = .55; tank.castShadow = tank.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.74, .74, .1, 12), m.steel);
    cap.position.y = 1.12; cap.castShadow = true;
    // flange inferior + válvula lateral (tanque de verdade, não lata lisa)
    const flange = new THREE.Mesh(new THREE.TorusGeometry(.71, .045, 6, 16), m.steel);
    flange.rotation.x = Math.PI / 2; flange.position.y = .16;
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .3, 7), m.steel);
    valve.rotation.z = Math.PI / 2; valve.position.set(.78, .34, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(.11, .025, 5, 10), m.rust);
    wheel.rotation.y = Math.PI / 2; wheel.position.set(.94, .34, 0);
    g.add(flange, valve, wheel);
    const flame = districtFlame(m, .16, .5, 'flame');
    flame.position.set(.3, 1.4, 0);
    g.add(tank, cap, flame);
    g.userData.flame = flame; // tremulação no animator
    return g;
  },
  pipeline(m, variant) {
    const g = new THREE.Group();
    const pipeMat = m.ckHeat
      ? weatheredTint(m.ckHeat[variant % m.ckHeat.length], '#8a6a4c', { rough: .7 })
      : m.rust;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 3.2, 8), pipeMat);
    pipe.rotation.z = Math.PI / 2; pipe.rotation.y = .5; pipe.position.y = .42;
    pipe.castShadow = true;
    g.add(pipe);
    // flanges de junção ao longo do tubo (oleoduto montado, não cano solto)
    for (const t of [-1.05, 0, 1.05]) {
      const flange = new THREE.Mesh(new THREE.TorusGeometry(.155, .035, 6, 12), m.steel);
      flange.position.set(Math.cos(.5) * t, .42, -Math.sin(.5) * t);
      flange.rotation.y = .5 + Math.PI / 2;
      g.add(flange);
    }
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.08, .42, .08), m.steel);
      leg.position.set(Math.cos(i * 2.1) * 1.1, .21, Math.sin(i * 2.1) * 1.1);
      g.add(leg);
    }
    return g;
  },
  // F42 — trilho da ESTAÇÃO FERROVIÁRIA (README W1: ZEX = estação): dois trilhos
  // de aço + dormentes de madeira — leitura imediata de ferrovia no Setor da estação.
  rail(m) {
    const g = new THREE.Group();
    for (const side of [-.72, .72]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, .09, .1), m.steel);
      bar.position.set(0, .18, side);
      bar.castShadow = true;
      g.add(bar);
    }
    for (let i = 0; i < 5; i++) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(.34, .07, 1.7), m.woodDark);
      tie.position.set(-1.2 + i * .6, .04, 0);
      tie.receiveShadow = true;
      g.add(tie);
    }
    return g;
  },
  bones(m) {
    const g = new THREE.Group();
    // Builder compartilhado com Ckesalth: fora de Arukheea a geometria
    // é a histórica bit a bit (baseline de tris do W3 intacto). Em
    // Arukheea o fallback ganha crânio esférico afilado (caixa lia
    // Roblox) e, em high, segmentos densos; em low/medium (arLean)
    // volta aos micro-segmentos — quem aparece é o GLB forjado com
    // preload, na escala-alvo, com material envelhecido.
    const ar = !!m.arSaltStone, lean = !!m.arLean;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(.34, .045, ar && !lean ? 5 : 2, ar && !lean ? 12 : 6, Math.PI), m.bone);
    rib.position.y = .18; rib.rotation.y = .4; rib.castShadow = true;
    const skull = ar
      ? new THREE.Mesh(new THREE.SphereGeometry(.17, lean ? 5 : 7, lean ? 3 : 5), m.bone)
      : new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .26), m.bone);
    if (ar) skull.scale.set(1.35, .78, .9);
    skull.position.set(.65, .11, .2); skull.rotation.y = .8; skull.castShadow = true;
    const femur = new THREE.Mesh(new THREE.CylinderGeometry(.05, ar ? .065 : .05, .8, ar && !lean ? 7 : 4, 1, true), m.bone);
    femur.rotation.z = Math.PI / 2; femur.rotation.y = -.6; femur.position.set(-.4, .06, -.25);
    g.add(rib, skull, femur);
    // segunda costela menor + fileira de vértebras semi-enterradas
    const rib2 = new THREE.Mesh(new THREE.TorusGeometry(.26, .038, ar && !lean ? 5 : 2, ar && !lean ? 11 : 6, Math.PI), m.bone);
    rib2.position.set(.3, .14, -.18); rib2.rotation.y = .9; rib2.castShadow = true;
    g.add(rib2);
    for (let i = 0; i < 4; i++) {
      const vert = new THREE.Mesh(new THREE.CylinderGeometry(.07, ar ? .085 : .07, .09, ar && !lean ? 7 : 4, 1, true), m.bone);
      vert.position.set(-.15 + i * .17, .045, .42 - i * .05);
      vert.rotation.set(.4, i * .7, .2);
      g.add(vert);
    }
    // Validate 9 testes (2026-12-25): 8 peças do mesmo material por item —
    // em Arukheea o holder noMerge da ossada forjada barrava a fusão por
    // célula e cada osso custava 8 draws. Funde na origem: 1 draw, mesma
    // geometria/tris (fallback procedural intacto até o GLB pousar).
    return mergeStaticByMaterial(g);
  },
  resortwall(m, variant) {
    const g = new THREE.Group();
    // CKESALTH REALISMO: muro do resort em reboco desbotado (variante por
    // muro), capa de pedra-mesa e entulho no pé — fim do bloco liso
    const wallMat = m.ckStucco
      ? weatheredTint(m.ckStucco[variant % m.ckStucco.length], '#e0cda6')
      : m.stone;
    for (let i = 0; i < 3; i++) {
      const h = .9 - (i === 2 ? .3 : 0);  // trecho desabado
      const seg = new THREE.Mesh(new THREE.BoxGeometry(.9, h, .24), wallMat);
      seg.position.set(i * .92, h / 2, 0);
      seg.castShadow = seg.receiveShadow = true;
      g.add(seg);
      if (i < 2) {
        const capStone = new THREE.Mesh(new THREE.BoxGeometry(.96, .09, .32), m.stoneDark);
        capStone.position.set(i * .92, h + .045, 0);
        capStone.rotation.y = (i ? -1 : 1) * .03;
        capStone.castShadow = true;
        g.add(capStone);
      }
    }
    for (let i = 0; i < 3; i++) {
      const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(.13 + i * .04, 0), m.debris);
      rubble.position.set(1.7 + i * .42, .09, .34 - i * .14);
      rubble.rotation.set(i * 1.3, i * .8, 0);
      rubble.castShadow = rubble.receiveShadow = true;
      g.add(rubble);
    }
    const palm = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, 1.4, 6), m.palmTrunk);
    palm.position.set(-1.0, .7, .3); palm.rotation.z = .18; palm.castShadow = true;
    g.add(palm);
    return g;
  },

  // W4 ARUKHEEA — A Ilha dos Gritos Calados: palmeira, muralha da prisão,
  // farol, caixas torácicas de baleia e casco de naufrágio
  palmtree(m) {
    // Palmeira de praia (Lucas 2026-12-25/26: "palmeiras artificiais/Roblox";
    // coroa rala reprovada de novo — 9 frondes viram 16 em 3 camadas,
    // folíolos maiores; teto Low 145k financiado sem tocar fronde/
    // folíolo: lanças em 5 segmentos, tronco 4 anéis, 2 cocos e
    // micro-segmentos do fallback ossada — seed padrão 147.187→<145k):
    // quer mais e realistas"; cones quadrados REPROVADOS): coroa de frondes
    // pinadas de verdade — ráquis arqueada com folíolos triangulares em V
    // dos dois lados, afilando e caindo na ponta, em 2 camadas + lanças
    // centrais. Sopa de triângulos fundida: 1 draw de coroa (DoubleSide).
    const trunkParts = [];
    let px = 0;
    // 4 anéis altos (eram 5): mesma altura/curva/topo, −10 tris/palmeira
    // financiando a coroa densa dentro do teto Low (Fase 12.4, 145k).
    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      px += t * .1;
      // anéis do tronco: raio oscila (nó/entre-nó), afila p/ o topo
      const r = .115 - t * .04 + (i % 2 ? .012 : 0);
      trunkParts.push(bakeGeo(
        // lean low/medium: tronco 4 lados (coroa intacta, 762 vértices)
        new THREE.CylinderGeometry(r * .92, r, .82, m.arLean ? 4 : 5, 1, true),
        px, .36 + i * .74, 0, 0, 0, -.13 - t * .13));
    }
    const topX = px + .14, topY = 3.18;
    const pos = [], uv = [];
    const tri = (a, b, c, u) => { pos.push(...a, ...b, ...c); uv.push(u, 0, u, 1, u + .1, .5); };
    const frond = (a, len, lift, droop, N = 7) => {
      const dirX = Math.cos(a), dirZ = Math.sin(a);
      const sideX = -dirZ, sideZ = dirX;
      let prev = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const cx = topX + dirX * t * len;
        const cz = dirZ * t * len;
        const cy = topY + Math.sin(t * Math.PI * .58) * lift - t * t * droop;
        // ráquis: faixa fina afilando ao longo da curva
        const w = .022 * (1 - t * .7);
        const l = [cx - sideX * w, cy, cz - sideZ * w];
        const r = [cx + sideX * w, cy, cz + sideZ * w];
        if (prev) tri(prev[0], prev[1], l, t); // ráquis em faixa única: metade dos tris, mesma leitura
        prev = [l, r];
        if (i < 2 || i === N) continue; // folíolos do terço externo, grandes (coroa cheia sem estourar tris)
        // folíolos: pares em V, longos no meio, curtos e caídos na ponta
        const leafLen = .66 * Math.sin(Math.PI * (.18 + t * .72)) * (len / 1.7);
        for (const sgn of [-1, 1]) {
          const ang = a + sgn * (1.05 - t * .25); // abre em V, fecha na ponta
          const tip = [
            cx + Math.cos(ang) * leafLen,
            cy + .1 - t * .34 - leafLen * .28, // folíolo nasce p/ cima e pende
            cz + Math.sin(ang) * leafLen,
          ];
          const bw = .055 * (1 - t * .5);
          tri([cx - dirX * bw, cy, cz - dirZ * bw],
              [cx + dirX * bw, cy, cz + dirZ * bw], tip, t);
        }
      }
    };
    // 16 frondes (quase 2× a coroa rala reprovada, folíolos maiores) em 3 camadas desencontradas —
    // ângulos áureos p/ nenhuma fronde repetir o azimute da vizinha.
    for (let i = 0; i < 8; i++) frond(i * 2.39996, 1.95 - (i % 3) * .12, .62, .55);
    for (let i = 0; i < 5; i++) frond(i * 2.39996 + .45, 1.6, .34, .85); // camada baixa, mais caída
    // Lanças jovens curtas em 5 segmentos (curva curta, mesma leitura):
    // −18 tris/palmeira p/ o teto Low; coroa segue 762 vértices (>750).
    for (let i = 0; i < 3; i++) frond(i * 1.7 + .8, .95, .85, .1, 5); // lanças jovens eretas
    const crownGeo = new THREE.BufferGeometry();
    crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    crownGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    crownGeo.computeVertexNormals();
    for (let i = 0; i < 2; i++) { // cocos junto ao coração da coroa (2 bastam; −16 tris/palmeira p/ o teto Low)
      trunkParts.push(bakeGeo(new THREE.OctahedronGeometry(.095, 0),
        topX + Math.cos(i * 2.6 + .4) * .15, topY - .16 - (i % 2) * .07, Math.sin(i * 2.6 + .4) * .15));
    }
    const g = new THREE.Group();
    g.name = 'palmtree';
    const trunk = new THREE.Mesh(mergeGeoms(trunkParts), m.palmTrunk);
    const crown = new THREE.Mesh(crownGeo, m.palmFrond);
    crown.name = 'palmtree-frond-leaflets';
    trunk.castShadow = crown.castShadow = true;
    g.add(trunk, crown);
    return g;
  },
  prisonwall(m, variant = 0) {
    const g = new THREE.Group();
    // variante por item: muro vizinho não repete salitre/escorrido
    const wallMat = m.arSaltStone
      ? weatheredTint(m.arSaltStone[variant % m.arSaltStone.length], '#5e5a52')
      : m.prisonStone;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, .3), wallMat);
    wall.position.y = 1.0; wall.castShadow = wall.receiveShadow = true;
    const crenel = new THREE.Mesh(new THREE.BoxGeometry(2.6, .18, .36), m.stoneDark);
    crenel.position.y = 2.06;
    const bars = new THREE.Mesh(new THREE.BoxGeometry(.7, .8, .06), m.rust); // Fase 5 (auditoria gap 8): cela enferrujada — era m.steel (#4c4f55), aço limpo
    bars.position.set(.6, .5, .18);   // cela enferrujada embutida
    g.add(wall, crenel, bars);
    return g;
  },
  lighthouse(m, variant = 0) {
    const g = new THREE.Group();
    const towerMat = m.arSaltStone
      ? weatheredTint(m.arSaltStone[(variant + 2) % m.arSaltStone.length], '#8a8a84')
      : m.stone;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(.42, .58, 3.4, 10), towerMat);
    tower.position.y = 1.7; tower.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.34, .3, .5, 8), m.holo);
    lamp.position.y = 3.62; lamp.name = 'lampGlass';
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.44, .4, 10), m.stoneDark);
    cap.position.y = 4.05; cap.castShadow = true;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.16, .5, 7.0, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffd28a', transparent: true, opacity: .12, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3.6; beam.rotation.z = .5; beam.name = 'lampBeam';
    g.add(tower, lamp, cap, beam);
    g.userData.spinners = [beam];  // farol gira (nunca desliga — diretiva)
    return g;
  },
  whaleribs(m) {
    // Cemitério de baleia (Lucas 2026-12-24: "do Roblox ... reprovado"):
    // nada de arcos torus perfeitos brancos. Carcaça de praia: espinha
    // segmentada em vértebras afilando, costelas em trechos cônicos com
    // alturas/inclinações irregulares, uma quebrada caída na areia,
    // crânio com mandíbula e ossos espalhados meio enterrados.
    const boneParts = [];
    const ribSeg = (radius, tube, arc, sink) => {
      const parts = [];
      // high: curva densa; low/medium (arLean): micro-segmentos que
      // financiam contêineres/navio no teto — GLB LOD0 é o visual.
      const SEGS = m.arLean ? 4 : 7;
      for (let i = 0; i < SEGS; i++) {
        const t0 = i / SEGS, t1 = (i + 1) / SEGS;
        const a0 = Math.PI * (1 - t0 * arc), a1 = Math.PI * (1 - t1 * arc);
        const p0 = [Math.cos(a0) * radius, Math.sin(a0) * radius - sink, 0];
        const p1 = [Math.cos(a1) * radius, Math.sin(a1) * radius - sink, 0];
        const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 1.12;
        const taper = 1 - Math.abs(t0 - .5) * .9; // grosso no meio, fino nas pontas
        const seg = new THREE.CylinderGeometry(tube * taper * .82, tube * taper, len, m.arLean ? 4 : 7, 1, true);
        seg.rotateZ(Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - Math.PI / 2);
        seg.translate((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0);
        parts.push(seg);
      }
      return mergeGeoms(parts);
    };
    const ribs = [
      { x: -1.15, r: .95, arc: .96, tilt: .1, sink: .12 },
      { x: -.55, r: 1.05, arc: 1, tilt: -.06, sink: .08 },
      { x: .05, r: 1.0, arc: .9, tilt: .16, sink: .16 },
      { x: .62, r: .82, arc: .78, tilt: -.22, sink: .22 }, // quebrada, mais baixa
      { x: 1.12, r: .6, arc: .62, tilt: .3, sink: .3 },    // resto afundando na areia
    ];
    for (const cfg of ribs) {
      boneParts.push(bakeGeo(ribSeg(cfg.r, .075, cfg.arc, cfg.sink),
        cfg.x, .42, 0, cfg.tilt, Math.PI / 2, 0));
    }
    // vértebras: discos afilando ao longo da espinha curva
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      boneParts.push(bakeGeo(
        new THREE.CylinderGeometry(.13 - t * .06, .15 - t * .06, .16, 4, 1, true),
        -1.35 + i * .42, .34 + Math.sin(t * Math.PI) * .14, (i % 2 ? .05 : -.05),
        0, 0, Math.PI / 2));
    }
    // crânio alongado + mandíbula caída ao lado
    boneParts.push(bakeGeo(new THREE.SphereGeometry(.34, 5, 3),
      -1.85, .22, .25, 0, .4, 0, 1.5, .72, .9));
    boneParts.push(bakeGeo(new THREE.BoxGeometry(.85, .09, .16),
      -1.7, .06, .72, 0, .9, .06));
    // costela caída na areia + ossos espalhados meio enterrados
    boneParts.push(bakeGeo(ribSeg(.7, .06, .8, 0), .9, .1, .85, Math.PI / 2.25, .5, 0));
    for (const [bx, bz, rot] of [[-.4, .95, .7], [.35, -0.85, 2.1], [1.5, -.4, 1.2]]) {
      boneParts.push(bakeGeo(new THREE.CylinderGeometry(.045, .06, .55, 4, 1, true),
        bx, .05, bz, Math.PI / 2, 0, rot));
    }
    const carcass = new THREE.Mesh(mergeGeoms(boneParts), m.bone); // 1 draw
    carcass.castShadow = true;
    return carcass;
  },
  shipwreck(m, variant = 0) {
    // Navio naufragado NA AREIA (Lucas 2026-12-25: "navios naufragados na
    // areia perto da fábrica" — nunca flutuando): casco adernado com a
    // quilha enterrada, berma de areia acumulada contra o casco, costelas
    // expostas onde o tabuado apodreceu, mastro quebrado e tábuas caídas.
    const g = new THREE.Group();
    g.name = 'shipwreck';
    const hullMat = m.arSaltMetal && variant % 2
      ? weatheredTint(m.arSaltMetal[variant % m.arSaltMetal.length], '#5a4632', { rough: .8, metal: .15 })
      : m.woodDark;
    const list = (variant % 2 ? 1 : -1) * (.14 + (variant % 3) * .05); // adernado p/ um bordo
    const hull = new THREE.Mesh(frustumPrism({ wB: 1.05, wT: 1.5, lB: 3.1, lT: 3.7, h: .95 }), hullMat);
    hull.position.y = -.34; hull.rotation.z = list; // quilha enterrada na areia
    hull.castShadow = hull.receiveShadow = true;
    const bow = new THREE.Mesh(frustumPrism({ wB: .2, wT: .9, lB: 1.1, lT: .7, h: .8 }), hullMat);
    bow.position.set(0, -.28, 2.15); bow.rotation.set(-.12, 0, list); bow.castShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.34, .09, 2.5), m.wood);
    deck.position.set(list * -1.2, .62, -.3); deck.rotation.z = list; deck.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, .62, .9), m.wood);
    cabin.position.set(list * -2.2, .92, -1.35); cabin.rotation.z = list * 1.4; cabin.castShadow = true;
    g.add(hull, bow, deck, cabin);
    // costelas expostas no bordo apodrecido
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(.52 - i * .05, .045, 2, m.arLean ? 5 : 6, Math.PI * .85), m.woodDark);
      rib.position.set(.62, .18, .9 - i * .55);
      rib.rotation.set(0, Math.PI / 2, list + .5);
      rib.castShadow = true;
      g.add(rib);
    }
    // mastro quebrado + verga caída sobre o convés
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.045, .07, 2.1, 6), m.wood);
    mast.position.set(0, 1.45, .55); mast.rotation.z = list + .34; mast.castShadow = true;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 5), m.woodDark);
    yard.position.set(.55, .78, .2); yard.rotation.set(.4, .3, Math.PI / 2.3);
    g.add(mast, yard);
    // tábuas soltas na areia ao redor
    for (const [bx, bz, rot] of [[1.15, 1.3, .7], [-1.2, .4, 2.2], [.9, -1.7, 1.4]]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(.24, .05, 1.15), m.wood);
      plank.position.set(bx, .04, bz); plank.rotation.y = rot; plank.receiveShadow = true;
      g.add(plank);
    }
    // berma de areia: o vento acumula contra o casco encalhado
    const berm = new THREE.Mesh(new THREE.SphereGeometry(1.9, m.arLean ? 7 : 8, m.arLean ? 3 : 4), m.dune);
    berm.scale.set(1, .16, 1.35); berm.position.y = -.06; berm.receiveShadow = true;
    berm.name = 'shipwreck-sand-berm';
    // Validate 9 testes (2026-12-25): 13 naufrágios × 14 peças estouraram o
    // orçamento de draws de Arukheea (1359 > 1280 low) porque as peças não
    // entravam na fusão por célula. Funde na origem por material (mesma
    // geometria/tris, ~3 draws por navio); a berma nomeada fica fora p/
    // a guarda de identidade seguir contando encalhe na areia.
    mergeStaticByMaterial(g);
    g.add(berm);
    return g;
  },
  // F43 — W1 BARBURHEN (README): "construções inacabadas... desabamentos"
  skeleton(m) {
    // esqueleto de concreto: 4 pilares + 2 lajes crua + vergalhão exposto no topo
    const g = new THREE.Group();
    g.name = 'skeleton';
    const colGeo = new THREE.BoxGeometry(.3, 3.2, .3);
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const col = new THREE.Mesh(colGeo, m.concrete);
      col.position.set(px, 1.6, pz); col.castShadow = true;
      g.add(col);
    }
    for (const y of [1.5, 3.05]) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.5, .18, 2.5), m.concrete);
      slab.position.y = y; slab.castShadow = slab.receiveShadow = true;
      g.add(slab);
    }
    for (let i = 0; i < 5; i++) {
      const rebar = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .7, 4), m.rust);
      rebar.position.set(-.8 + (i % 3) * .8, 3.5, i < 3 ? -.6 : .6);
      rebar.rotation.z = i % 2 ? .12 : -.1;
      g.add(rebar);
    }
    return g;
  },
  collapse(m) {
    // desabamento: laje tombada sobre pilha de entulho com vergalhão torcido
    const g = new THREE.Group();
    g.name = 'collapse';
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.4, .2, 1.6), m.concrete);
    slab.position.set(0, .55, .2); slab.rotation.set(.5, .4, .18);
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);
    const geo = new THREE.DodecahedronGeometry(.4, 0);
    for (const [dx, dz, s] of [[-.5, -.3, 1], [.4, .1, .8], [.1, .5, .6], [-.2, .1, .5]]) {
      const r = new THREE.Mesh(geo, m.debris);
      r.position.set(dx, .2 * s, dz);
      r.rotation.set(dx * 2, dz * 3, dx + dz);
      r.scale.setScalar(s); r.castShadow = true;
      g.add(r);
    }
    const rebar = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.4, 5), m.rust);
    rebar.position.set(.7, .8, -.2); rebar.rotation.set(.6, .3, -.7);
    g.add(rebar);
    return g;
  },

  // F43 — W2 PRIADUS (README): "flora carnívora" — bulbo ácido aberto com
  // dentes inclinados para dentro e tentáculos rasteiros; pulso bioluminescente
  // (a FAUNA — jacarés — segue conteúdo UE5; a FLORA é dressing estático).
  carnplant(m) {
    const g = new THREE.Group();
    g.name = 'carnplant';
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .09, .5, 6), m.swampRoot);
    stalk.position.y = .25; stalk.castShadow = true;
    const pod = new THREE.Mesh(
      new THREE.SphereGeometry(.28, 8, 6, 0, Math.PI * 2, 0, Math.PI * .55), m.acid);
    pod.position.y = .58; pod.rotation.x = Math.PI; pod.scale.set(1, .8, 1);
    pod.castShadow = true;
    g.add(stalk, pod);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(.045, .18, 4), m.acid);
      tooth.position.set(Math.cos(a) * .24, .62, Math.sin(a) * .24);
      tooth.rotation.set(Math.sin(a) * .8, 0, -Math.cos(a) * .8); // inclinados para dentro
      g.add(tooth);
    }
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(.02, .04, .7, 5), m.vine);
      t.position.set(Math.cos(i * 2.2) * .4, .1, Math.sin(i * 2.2) * .4);
      t.rotation.set(Math.cos(i * 2.2) * 1.1, 0, Math.sin(i * 2.2) * -1.1);
      t.castShadow = true;
      g.add(t);
    }
    g.userData.pulse = pod; // pulso bioluminescente no animator (F43 ativa o contrato)
    return g;
  },

  // T08 — W2 PRIADUS (DOCX: FLORA CARNÍVORA): planta-armadilha articulada —
  // roseta de 5 folhas (m.vine) + caule (m.swampRoot) + cabeça com DUAS
  // mandíbulas em bisagra real (meia esfera .22) com 7 dentes ácidos
  // inclinados para dentro cada + isca ácida bioluminescente; abre/cerra no
  // animator (mordida rápida ~.4s, abertura lenta — k³), determinístico por t
  // (stateless, sem NaN).
  snaptrap(m) {
    const g = new THREE.Group();
    g.name = 'snaptrap';
    const rosette = new THREE.Group(); rosette.name = 'rosette';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(.02, .05, .8, 5), m.vine);
      leaf.position.set(Math.cos(a) * .3, .1, Math.sin(a) * .3);
      leaf.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
      leaf.castShadow = true;
      rosette.add(leaf);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, .55, 6), m.swampRoot);
    stem.position.y = .3; stem.castShadow = true;
    const head = new THREE.Group(); head.name = 'head'; head.position.y = .72;
    const hingeA = new THREE.Group(); hingeA.name = 'jawA';
    const jawTop = new THREE.Mesh(
      new THREE.SphereGeometry(.22, 8, 6, 0, Math.PI * 2, 0, Math.PI * .5), m.acid);
    jawTop.scale.set(1, .55, 1); jawTop.castShadow = true;
    hingeA.add(jawTop);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(.035, .16, 4), m.acid);
      tooth.position.set(Math.cos(a) * .17, .05, Math.sin(a) * .17);
      tooth.rotation.set(Math.sin(a) * .85, 0, -Math.cos(a) * .85); // para dentro
      hingeA.add(tooth);
    }
    const hingeB = new THREE.Group(); hingeB.name = 'jawB';
    const jawBot = new THREE.Mesh(
      new THREE.SphereGeometry(.22, 8, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), m.acid);
    jawBot.scale.set(1, .55, 1); jawBot.castShadow = true;
    hingeB.add(jawBot);
    for (let i = 0; i < 7; i++) {
      const a = ((i + .5) / 7) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(.035, .16, 4), m.acid);
      tooth.position.set(Math.cos(a) * .17, -.05, Math.sin(a) * .17);
      tooth.rotation.set(-Math.sin(a) * .85, 0, Math.cos(a) * .85); // para dentro
      hingeB.add(tooth);
    }
    const lure = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), m.acid);
    lure.position.y = .12;
    head.add(hingeA, hingeB, lure);
    hingeA.rotation.x = .55; hingeB.rotation.x = -.55; // estado inicial: aberta
    g.add(rosette, stem, head);
    g.userData.snap = { a: hingeA, b: hingeB }; // coletor T08 (bisagras)
    g.userData.pulse = lure;                    // isca pulsa (contrato F43)
    return g;
  },

  // ════════ F48 — fidelidade canônica (README W4/CIGKV) ════════

  // CHALÉ DE PALHA (W4): "chalés de palha em ruínas ou destruídos pelo fogo".
  // variante 0=intacto (palha dourada) | 1=meio queimado | 2=colapsado (carvão)
  strawhut(m, variant) {
    const g = new THREE.Group();
    const straw = variant === 0 ? m.strawFresh : variant === 1 ? m.thatch : m.strawChar;
    const frame = m.woodDark;
    // círculo de estacas da costa pirata
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, 1.5, 4), frame);
      post.position.set(Math.cos(a) * .85, .72, Math.sin(a) * .7);
      post.rotation.set(Math.sin(a) * .08, 0, -Math.cos(a) * .08);
      post.castShadow = true;
      g.add(post);
    }
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.05, 1.1, 8, 1, true), straw);
    wall.position.y = 1.05; wall.castShadow = true;
    g.add(wall);
    if (variant === 2) {
      // colapsado: telhado caído de lado + brasas
      const fallen = new THREE.Mesh(frustumPrism({ wB: 1.9, wT: .3, lB: 1.7, lT: .3, h: .7 }), m.strawChar);
      fallen.position.set(.5, .3, .2); fallen.rotation.z = 1.2; fallen.castShadow = true;
      g.add(fallen);
      const ember = districtFlame(m, .18, .3);
      ember.position.set(-.3, .18, -.15);
      g.add(ember);
      g.userData.flame = ember;
    } else {
      // telhado cônico de palha (queimado = furo/chanfrado)
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.35, .9, 8), variant === 1 ? m.strawChar : straw);
      roof.position.y = 2.02; roof.castShadow = true;
      if (variant === 1) roof.rotation.z = .12;   // assentado/quebrado
      g.add(roof);
    }
    return g;
  },

  // BARRIL DE ÓLEO (W4 — fábrica de óleo de baleia): "barris de óleo por todos
  // os cantos e chamas". variante 0=fechado enferrujado | 1=aberto com chama | 2=tombado
  oilbarrel(m, variant) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .88, 8), m.barrelRust);
    body.position.y = .44; body.castShadow = true;
    // aros reforçando (identidade industrial)
    for (const y of [.22, .66]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.33, .025, 3, m.arLean ? 7 : 8), m.rust); // W4 tris: era (5,12)=120 tris/aro; lean financia contêineres
      ring.position.y = y; ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    g.add(body);
    if (variant === 1) {
      // barril aberto: óleo negro visível + chama real (animator flames)
      const oil = new THREE.Mesh(new THREE.CircleGeometry(.27, 8), m.oil);
      oil.rotation.x = -Math.PI / 2; oil.position.y = .86;
      g.add(oil);
      const flame = districtFlame(m, .14, .42);
      flame.position.y = 1.08;
      g.add(flame);
      g.userData.flame = flame;
    } else if (variant === 2) {
      g.rotation.z = Math.PI / 2 - .12;           // tombado vazando
      body.position.y = .3;
    }
    return g;
  },

  // ROCHA-ABRIGO (CIGKV — Parque Abandonado): "rochas que podem servir de
  // abrigo" — bloco granítico com facetas ecompanhante menor (leitura CoD).
  boulder(m, variant) {
    const g = new THREE.Group();
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + variant * .18, 0), m.stone);
    main.scale.set(1.15, .75, .95);
    main.position.y = .42; main.rotation.set(variant * .7, variant * 1.3, variant * .4);
    main.castShadow = main.receiveShadow = true;
    g.add(main);
    const side = new THREE.Mesh(new THREE.DodecahedronGeometry(.45 + variant * .08, 0), m.stone);
    side.position.set(.9, .22, .55);
    side.rotation.set(variant, variant * .5, 0);
    side.castShadow = true;
    g.add(side);
    // A3 Parque-massa: rocha fundida em 1 draw (era 2 materiais) — financia
    // as rochas extras dos agrupamentos sem gastar draw no Parque.
    return mergeStaticByMaterial(g);
  },

  // ÁRVORE ANTIGA (CIGKV — Parque Abandonado): "árvores antigas com as suas
  // copas altas e galhos bem espalhados" — tronco grosso + 3 andares de copa
  // em altura (7–9 m), silhueta de carvalho centenário.
  ancienttree(m, variant) {
    const g = new THREE.Group();
    // A3 Parque-massa: copa IRREGULAR — blobs icosaédricos deslocados por
    // vértice (hash determinístico da variante), escalas não-uniformes e
    // alturas desencontradas. A esfera lisa lia "pirulito" (auditoria
    // 2026-12-18, achado 3); o blob facetado com textura de folhagem lê
    // massa de mata antiga e ainda custa MENOS tris (detail 0 deslocado).
    const jitter = (geo, seed) => {
      const pos = geo.attributes.position;
      const seen = new Map();
      for (let i = 0; i < pos.count; i++) {
        const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
        if (!seen.has(key)) {
          const h = Math.sin(seed * 127.1 + seen.size * 311.7) * 43758.5453;
          seen.set(key, .78 + (h - Math.floor(h)) * .5);
        }
        const k = seen.get(key);
        pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * .82, pos.getZ(i) * k);
      }
      geo.computeVertexNormals();
      return geo;
    };
    // Financiamento A3 (intervenção): tampas invisíveis abertas — base no
    // chão, topo dentro da copa, pontas de galho/raiz enterradas ou na
    // folhagem. −101 tris/carvalho sem mudar silhueta (teto Low 182k).
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.3, .62, 5.6, 8, 1, true), m.oakTrunk);
    trunk.position.y = 2.8; trunk.rotation.z = (variant - 1) * .035; trunk.castShadow = true;
    g.add(trunk);
    // raízes em contraforte (árvore velha)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + variant * .5;
      const root = new THREE.Mesh(new THREE.ConeGeometry(.24, 1.5, 5, 1, true), m.oakTrunk);
      root.position.set(Math.cos(a) * .55, .32, Math.sin(a) * .55);
      root.rotation.set(Math.sin(a) * .95, 0, -Math.cos(a) * .95);
      root.castShadow = true;
      g.add(root);
    }
    // galhos primários espalhados (cânon: "galhos bem espalhados") com
    // blob de copa irregular na ponta + blobs intermediários de enchimento
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + variant * .7 + (i % 2) * .35;
      const reach = 1.9 + ((i * 37 + variant * 13) % 10) / 10 * 1.1;
      const hgt = 4.7 + ((i * 53 + variant * 7) % 10) / 10 * 1.9;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(.06, .15, reach + .7, 5, 1, true), m.oakTrunk);
      branch.position.set(Math.cos(a) * reach * .52, hgt - .55, Math.sin(a) * reach * .52);
      branch.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05);
      g.add(branch);
      const blob = new THREE.Mesh(
        jitter(new THREE.IcosahedronGeometry(1.05 + ((i * 29 + variant) % 10) / 10 * .65, 0), variant * 10 + i),
        m.oakCanopy);
      blob.position.set(Math.cos(a) * reach, hgt, Math.sin(a) * reach);
      blob.rotation.set(i * 1.3, a, i * .7);
      blob.castShadow = true;
      g.add(blob);
      if (i % 2 === 0) {
        const fill = new THREE.Mesh(
          jitter(new THREE.IcosahedronGeometry(.72 + (i % 3) * .14, 0), variant * 31 + i),
          m.oakCanopy);
        fill.position.set(Math.cos(a + .5) * reach * .55, hgt + .85, Math.sin(a + .5) * reach * .55);
        fill.rotation.set(i, i * 2.1, .4);
        fill.castShadow = true;
        g.add(fill);
      }
    }
    const top = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(1.55, 0), variant * 7 + 3), m.oakCanopy);
    top.position.set((variant - 1) * .3, 7.5, 0); top.rotation.y = variant * 1.1; top.castShadow = true;
    g.add(top);
    // Onda 2/C2+D1: árvore antiga fundida por material (tronco/copa) —
    // mesma geometria e sombras, 2 draws/árvore.
    return mergeStaticByMaterial(g);
  },

  // ════════ T74 — canon W3/W4/CIGKV (README 1:1, reconciliado da VPS) ════════

  // PALMEIRA DERRUBADA (W3): "palmeiras derrubadas" do deserto — tronco
  // tombado com anéis de casca, raízes arrancadas e coroa de frondes aberta.
  fallenpalm(m) {
    const g = new THREE.Group();
    g.name = 'fallenpalm';
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.09, .16, 3.0, 7), m.palmTrunk);
    trunk.rotation.z = Math.PI / 2 - .1;          // tombada, quase deitada
    trunk.position.set(0, .3, 0);                 // o tombaço levanta a base
    trunk.castShadow = true;
    g.add(trunk);
    // anéis de casca ao longo do tronco (leitura de palmeira morta)
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.11 + i * .012, .022, 5, 9), m.woodDark);
      ring.rotation.y = Math.PI / 2; ring.position.set(-1.2 + i * .62, .34 + Math.sin(i * 1.1) * .03, 0);
      g.add(ring);
    }
    // raízes arrancadas na base (cones sapando para trás)
    for (const [rz, rx] of [[.28, .16], [-.22, .2], [.05, -.26]]) {
      const root = new THREE.Mesh(new THREE.ConeGeometry(.07, .55, 5), m.palmTrunk);
      root.rotation.x = 1.9; root.rotation.z = rx;
      root.position.set(-1.62, .22, rz);
      root.castShadow = true;
      g.add(root);
    }
    // coroa de frondes ABERTA no chão na ponta do tronco (5 folhas caídas)
    for (let i = 0; i < 5; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .26), m.palmFrond);
      const a = (i / 5) * Math.PI * 2 + .5;
      frond.position.set(1.62 + Math.cos(a) * .45, .06 + (i % 2) * .04, Math.sin(a) * .45);
      frond.rotation.set(-Math.PI / 2 + .18, -a + Math.PI / 2, Math.cos(a) * .35);
      frond.castShadow = true;
      g.add(frond);
    }
    return g;
  },

  // CHALÉ QUEIMADO (W4): "chalés de palha em ruínas ou destruídos pelo fogo"
  // — paredes carbonizadas, telhado desabado com vigas e brasas pulsantes.
  burnthut(m) {
    const g = new THREE.Group();
    g.name = 'burnthut';
    const charred = m.woodDark;
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.0, .12), charred);
    wallL.position.set(-.75, .5, 0); wallL.rotation.z = .08; wallL.castShadow = true;
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(.12, .8, 1.4), charred);
    wallR.position.set(.72, .4, .3); wallR.rotation.z = -.12; wallR.castShadow = true;
    g.add(wallL, wallR);
    // vigas do telhado desabado (2 a jeito de colapso)
    for (const [rz, ry] of [[.35, .3], [-.15, -.5]]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, .07, .07), m.woodDark);
      beam.position.set(0, .95 + rz * .3, rz); beam.rotation.set(0, ry, .5);
      beam.castShadow = true;
      g.add(beam);
    }
    // palha residual do telhado (planos queimados no chão)
    for (let i = 0; i < 3; i++) {
      const straw = new THREE.Mesh(new THREE.PlaneGeometry(.8, .5), m.palmFrond);
      straw.position.set(-.3 + i * .45, .03 + (i % 2) * .03, .25 - i * .2);
      straw.rotation.set(-Math.PI / 2 + .15, i * 1.4, 0);
      g.add(straw);
    }
    // brasas sob a ruína (luz de fogo morto-vivo) — pulse: emissive respira
    const ember = new THREE.Mesh(new THREE.SphereGeometry(.16, 5, 4), m.fire);
    ember.scale.set(1.4, .5, 1.1); ember.position.set(.1, .06, -.1);
    ember.name = 'ember';
    g.add(ember);
    g.userData.pulse = ember;
    return g;
  },

  // TORRE DA PRISÃO (W4): a "Prisão do Sol da Noite" monumental — keep de
  // pedra com ameias, grilhões vazios e a bandeira esfarrapada do carcereiro.
  prisonkeep(m, variant = 0) {
    const g = new THREE.Group();
    g.name = 'prisonkeep';
    const bodyMat = m.arSaltStone
      ? weatheredTint(m.arSaltStone[(variant + 1) % m.arSaltStone.length], '#5e5a52')
      : m.prisonStone;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.95, 1.1, 3.4, 9), bodyMat);
    body.position.y = 1.7; body.castShadow = body.receiveShadow = true;
    g.add(body);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, .3, 9), m.stoneDark);
    crown.position.y = 3.55; g.add(crown);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const crenel = new THREE.Mesh(new THREE.BoxGeometry(.22, .3, .22), m.stoneDark);
      crenel.position.set(Math.cos(a) * 1.02, 3.85, Math.sin(a) * 1.02);
      g.add(crenel);
    }
    // grilhões na base (argolas vazias — os "gritos calados") — Fase 5 (gap 8): ferrugem, era m.steel
    for (const s of [-1, 1]) {
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(.1, .025, 3, 7), m.rust);
      shackle.name = 'prisonkeep-shackle'; // nomeada: lookup + fora da fusão estática
      shackle.rotation.x = Math.PI / 2; shackle.position.set(s * .8, .3, .6);
      g.add(shackle);
    }
    // bandeira da torre da prisão = emblema oficial (regra fundamental;
    // antes era tecido de palmeira sem logo — achado na auditoria 2026-12-20)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(.55, .8), krBannerMaterial());
    flag.name = 'arukheea-prisonkeep-kr-banner'; flag.userData.krLogoFlag = true;
    flag.position.set(0, 4.15, .25); flag.rotation.y = .4;
    g.add(flag);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .8, 5), m.steel);
    pole.position.set(0, 3.9, 0); g.add(pole);
    return g;
  },

  // HELICÓPTERO DE FUGA (W4): "quem não sobe no helicóptero torna-se 'grito
  // calado'" — marca do fim de ciclo; rotor gira no registry (spinners).
  heli(m) {
    const g = new THREE.Group();
    g.name = 'heli';
    const body = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), m.steel);
    body.scale.set(1, .75, 1.7); body.position.y = .62; body.castShadow = true;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.07, .04, 1.4, 6), m.steel);
    tail.rotation.x = Math.PI / 2; tail.position.set(0, .7, -1.15); g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.05, .4, .18), m.steel);
    fin.position.set(0, .9, -1.78); g.add(fin);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .06), m.steel);
    skid.position.y = .12; g.add(skid);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(2.6, .03, .18), m.steel);
    rotor.position.y = 1.22; rotor.name = 'rotor';
    g.add(body, tail, fin, skid, rotor);
    g.userData.rotor = rotor;
    return g;
  },

  // FÁBRICA DE ÓLEO DE BALEIA (W4): "na marina, onde ficava a velha fábrica de
  // óleo de baleia, só restava a sua estrutura velha e enferrujada" — galpão
  // em ruína com chaminé fumegando (floaters) e tanque tombado.
  whalefactory(m, variant = 0) {
    const g = new THREE.Group();
    g.name = 'whalefactory';
    const shedMat = m.arSaltMetal
      ? weatheredTint(m.arSaltMetal[variant % m.arSaltMetal.length], '#7a3a20', { rough: .74, metal: .3 })
      : m.rust;
    const shed = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.5, 1.6), shedMat);
    shed.position.y = .75; shed.castShadow = shed.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, 1.8), m.stoneDark);
    roof.position.y = 1.58; roof.rotation.z = .04; g.add(roof);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 1.5, 7), m.rust);
    chimney.position.set(1.15, 2.1, -.4); chimney.rotation.z = .08; chimney.castShadow = true;
    // F66 — a voluta ESTÁTICA saiu: a chaminé fumega de verdade (emitter de
    // partículas no buildDistrictDressing, boca em (1.28, 3.0, -.4) local).
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .9, 8), m.rust);
    tank.rotation.z = Math.PI / 2; tank.position.set(-1.8, .4, .9); tank.castShadow = true;
    g.add(shed, roof, chimney, tank);
    return g;
  },

  // PAREDE HOLOGRÁFICA (CIGKV): "paredes holográficas exibem as estatísticas
  // de cada arma" (Pátio de Armamento do README CIGKV) — painel de vidro com
  // barras de stats e base de energia.
  holowall(m) {
    const g = new THREE.Group();
    const glass = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#59e6ff'), transparent: true, opacity: .3,
      roughness: .18, metalness: .1, emissive: new THREE.Color('#2fd8f0'), emissiveIntensity: .55,
      side: THREE.DoubleSide, depthWrite: false,
    });
    // C1 (escala humana): painel de instrução 2,6×1,7 m centrado a 1,55 m
    // (topo 2,4 m, leitura acima da cabeça); antes 1,9×1,25 com topo a
    // 1,68 m — display de criança ao lado do avatar de 1,8 m.
    const { w: hw, panelH, centerY, baseR } = DRESSING_SCALE.holowall;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(hw, panelH, .05), glass);
    panel.position.y = centerY; panel.name = 'holoGlass';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(hw + .12, panelH + .12, .04), m.steel);
    frame.position.set(0, centerY, -.02);
    g.add(frame, panel);
    // barras de stats holográficas (3 linhas de leitura legível de longe)
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.25 - i * .3, .09, .01),
        new THREE.MeshBasicMaterial({ color: '#aefffb', transparent: true, opacity: .85 }));
      bar.position.set(-.18, centerY + .42 - i * .32, .04);
      g.add(bar);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR + .05, .1, 10), m.holo);
    base.position.y = .05; g.add(base);
    return g;
  },

  // ---------- F66 — DOCX de referência: coreto/bancos/grama de Barburhen,
  // casas dos oficiais do CIGKV, lago de Priadus, corpos apodrecendo e a
  // cerca em curto-circuito da Prisão de Arukheea -------------------------

  // CORETO CENTRAL (W1 Parque Abandonado — DOCX: "Coreto central"): base
  // octogonal de pedra com banda de musgo, 6 colunas (1 tombada) e cúpula.
  gazebo(m) {
    const g = new THREE.Group();
    g.name = 'gazebo';
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, .38, 8), m.stone);
    base.position.y = .19; base.castShadow = base.receiveShadow = true;
    const mossBand = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, .16, 8),
      ST('#46622e', { rough: .95, flat: true }));
    mossBand.position.y = .3;
    g.add(base, mossBand);
    const postGeo = new THREE.CylinderGeometry(.07, .09, 2.1, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const broken = i === 2;                     // coluna tombada pela floresta
      const post = new THREE.Mesh(postGeo, m.woodDark);
      const h = broken ? 1.0 : 2.1;
      post.scale.y = h / 2.1;
      post.position.set(Math.cos(a) * 1.3, .38 + h / 2, Math.sin(a) * 1.3);
      if (broken) { post.rotation.z = .8; post.position.x += .35; }
      post.castShadow = true;
      g.add(post);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.05, 8), m.woodDark);
    roof.position.y = 2.75; roof.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(.11, 6, 5), m.stoneDark);
    finial.position.y = 3.32;
    g.add(roof, finial);
    return g;
  },

  // BANCO QUEBRADO (W1 Parque — DOCX: "bancos quebrados"): assento estourado,
  // perna arrancada e musgo no encosto — mobiliário tomado pela vegetação.
  brokenbench(m) {
    const g = new THREE.Group();
    g.name = 'brokenbench';
    const seatA = new THREE.Mesh(new THREE.BoxGeometry(1.3, .07, .42), m.woodDark);
    seatA.position.set(-.3, .42, 0); seatA.rotation.z = .06; seatA.castShadow = true;
    const seatB = new THREE.Mesh(new THREE.BoxGeometry(.55, .07, .42), m.woodDark);
    seatB.position.set(.52, .3, .1); seatB.rotation.z = -.32; seatB.rotation.y = .4; // ripa estourada
    const legA = new THREE.Mesh(new THREE.BoxGeometry(.09, .42, .4), m.woodDark);
    legA.position.set(-.5, .21, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.25, .3, .06), m.woodDark);
    back.position.set(-.3, .62, -.22); back.rotation.x = .25; back.rotation.z = -.07;
    const mossSeat = new THREE.Mesh(new THREE.BoxGeometry(.7, .03, .34), ST('#3f5a28', { rough: .95, flat: true }));
    mossSeat.position.set(-.35, .47, 0);
    g.add(seatA, seatB, legA, back, mossSeat);
    return g;
  },

  // GRAMA INVASORA (W1 — DOCX: "gramas por todos os lados"): tufo fino
  // nascendo das rachaduras do concreto/asfalto (o inverso da F58: a cidade
  // urbana PERDE asfalto para a natureza, como o cânon pede).
  grasstuft(m) {
    // identidade 2026-12-13: lâminas FUNDIDAS numa geometria (1 mesh/item,
    // era 6 draw calls por tufo) — densificar sem multiplicar draw calls
    if (!_grasstuftGeo) {
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (i % 3) * .35;
        const blade = new THREE.ConeGeometry(.032, .42, 4);
        const tilt = .18 + (i % 4) * .07;
        const mtx = new THREE.Matrix4()
          .makeRotationFromEuler(new THREE.Euler(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt))
          .premultiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * .09, .17, Math.sin(a) * .09))
          .multiply(new THREE.Matrix4().makeScale(1, .7 + (i % 3) * .3, 1));
        blade.applyMatrix4(mtx);
        parts.push(blade);
      }
      _grasstuftGeo = mergeGeoms(parts);
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(_grasstuftGeo, ST('#7d9a42', { rough: .92, flat: true, emissive: '#243312', ei: .5 }))); // P1.2: fim da silhueta preta
    return g;
  },

  // CASA DOS OFICIAIS (CIGKV — DOCX: "Vila abandonada de Casas dos oficiais"):
  // casa térrea com telhado de duas águas, janelas escurecidas com ripas
  // tortas, porta entreaberta e banda de musgo na base (abandonada há anos);
  // variante 1 = telhado parcialmente colapsado.
  // C1 (escala humana): MESMAS proporções da vitrine do spawn
  // (worldmarks3d officerHouse) — corpo 5×3,1×4 m, porta 0,95×2,15 m
  // (≥2,04 m mesmo no sMin 0,95), janela 0,86×1,02 a 1,72 m, fundação e
  // soleira da vitrine. Antes: miniatura 3,2×1,9×2,4 m, porta de 1,45 m —
  // casa-de-boneca ao lado do avatar de 1,8 m. Mesmas peças/draws (fundido
  // por material), zero tris novos: só dimensões.
  officerhouse(m, variant) {
    const { w, h, d, doorW, doorH } = DRESSING_SCALE.officerhouse;
    const g = new THREE.Group();
    g.name = 'officerhouse';
    const burnt = variant === 1;
    // CIGKV REALISMO: pastel canônico (areia/sálvia/vermelha) em reboco
    // pintado envelhecido com variante — a paleta dessaturada chapada
    // anterior nem era o cânone nem tinha textura.
    const pastels = ['#D9C7A8', '#C9D4C5', '#B85C4A'];
    const wall = m.officerPainted
      ? weatheredTint(
        m.officerPainted[weatheredVariantIndex(`officerhouse:${variant}`, m.officerPainted.length)],
        burnt ? '#8a7a68' : pastels[variant % 3])
      : ST(burnt ? '#6e6254' : ['#b0a898', '#9eaa9d', '#b8a58f'][variant % 3], { rough: .92, flat: true });
    const bodyGeo = new THREE.BoxGeometry(w, h, d);
    if (m.officerPainted) scaleBoxUVs(bodyGeo, w, h, d, 6, { fullVertical: true });
    const body = new THREE.Mesh(bodyGeo, wall);
    body.position.y = h / 2; body.castShadow = body.receiveShadow = true;
    const roofMat = m.officerRoof
      ? weatheredTint(m.officerRoof[variant % m.officerRoof.length], '#7d5c3c')
      : m.woodDark;
    // telhado = prisma frustrado da vitrine (beiral 0,35, topo a roofTop
    // 4,45): fecha o frontão que as duas lajes antigas deixavam aberto e
    // ainda corta tris (12 vs 36 das lajes+cumeeira)
    const roof = new THREE.Mesh(
      frustumPrism({ wB: w + .7, wT: 1.05, lB: d + .6, lT: 1.05, h: 1.35 }), roofMat);
    roof.position.y = h; roof.castShadow = roof.receiveShadow = true;
    if (burnt) roof.rotation.z = .1;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.28, .16, 1.28), m.woodDark);
    ridge.position.y = h + 1.38; if (burnt) ridge.rotation.z = .1;
    g.add(body, roof, ridge);
    const glassMat = new THREE.MeshStandardMaterial({
      color: burnt ? '#12100c' : '#46545e', roughness: .42, metalness: .08,
    });
    for (const wx of [-1.5, 1.5]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(.86, 1.02, .1), m.woodDark);
      frame.position.set(wx, 1.72, d / 2 + .03);
      const win = new THREE.Mesh(new THREE.BoxGeometry(.68, .84, .05), glassMat);
      win.position.set(wx, 1.72, d / 2 + .09);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.02, .1, .2), m.stoneDark);
      sill.position.set(wx, 1.16, d / 2 + .08);
      g.add(frame, win, sill);
      for (const bx of [-.16, .17]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(.06, .9, .02), m.woodDark);
        bar.position.set(wx + bx, 1.72, d / 2 + .13); bar.rotation.z = (bx > 0 ? .1 : -.14);
        g.add(bar);
      }
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, .07), m.woodDark);
    door.position.set(0, doorH / 2, d / 2 + .04); door.rotation.y = .22; g.add(door);
    // soleira e pequeno alpendre: a referência lê a casa pela transição
    // rua-lama -> degrau -> porta, não só pelo volume do telhado.
    const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.5, .16, .72), m.stoneDark);
    stoop.position.set(0, .08, d / 2 + .42); stoop.castShadow = stoop.receiveShadow = true;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .42), m.stone);
    step.position.set(0, .03, d / 2 + .82); step.castShadow = step.receiveShadow = true;
    g.add(stoop, step);
    // fundação de concreto gasto (o grime/musgo de base vive na textura
    // painted) — a caixa verde chapada anterior lia como bloco de jogo.
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + .34, .44, d + .34), m.stoneDark);
    foundation.position.y = .22;
    foundation.castShadow = foundation.receiveShadow = true;
    g.add(foundation);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(.46, 1.05, .46), m.stoneDark);
    chimney.position.set(-1.55, 4.1, -.85); chimney.rotation.z = burnt ? .18 : .04;
    g.add(chimney);
    return mergeStaticByMaterial(g);
  },

  // CERCA BAIXA DA VILA (CIGKV): postes de madeira irregular e arame frouxo.
  // É somente leitura visual do perímetro; não cria collider nem bloqueia rota.
  officerfence(m, variant) {
    const g = new THREE.Group();
    g.name = 'officerfence';
    const postGeo = new THREE.CylinderGeometry(.055, .085, 1.15, 6);
    for (let i = 0; i < 4; i++) {
      const post = new THREE.Mesh(postGeo, i % 2 ? m.woodDark : m.rust);
      post.position.set(-1.35 + i * .9, .575, (i % 2) * .04);
      post.rotation.z = (i % 2 ? -.08 : .06) + variant * .015;
      post.castShadow = true;
      g.add(post);
    }
    for (const y of [.38, .78]) {
      // três vãos com o centro cedido: o arame não lê como uma barra rígida.
      for (let i = 0; i < 3; i++) {
        const wire = new THREE.Mesh(new THREE.BoxGeometry(.9, .024, .024), m.rust);
        wire.position.set(-.9 + i * .9, y - (i === 1 ? .09 : 0), .02);
        wire.rotation.z = i === 1 ? -.02 : (i === 0 ? -.06 : .06);
        g.add(wire);
      }
    }
    return mergeStaticByMaterial(g); // Onda 2: postes+arame fundidos por material
  },

  // PONTE DETERIORADA (W2 — DOCX: "pontes em deterioração" do lago): dois
  // vãos com verga cedida, pranchas faltando e guarda-corpo torto — ancorada
  // à borda do lago pelo placement canônico (perpendicular à margem).
  brokenbridge(m) {
    const g = new THREE.Group();
    g.name = 'brokenbridge';
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.09, .11, .95, 6), m.woodDark);
      post.position.set(0, .2, s * .42); post.castShadow = true;
      g.add(post);
    }
    const deckA = new THREE.Mesh(new THREE.BoxGeometry(2.2, .09, .9), m.wood);
    deckA.position.set(-1.05, .62, 0); deckA.rotation.z = .1; deckA.castShadow = true;
    const deckB = new THREE.Mesh(new THREE.BoxGeometry(2.2, .09, .9), m.wood);
    deckB.position.set(1.05, .5, 0); deckB.rotation.z = -.16; deckB.castShadow = true;
    g.add(deckA, deckB);
    for (const [px, tilt] of [[-.9, 0], [.2, .22], [1.5, -.3]]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .82), m.woodDark);
      plank.position.set(px, .66, 0); plank.rotation.z = tilt;
      g.add(plank);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, .05, .05), m.woodDark);
    rail.position.set(.3, .95, .44); rail.rotation.z = .14; rail.rotation.y = .05;
    g.add(rail);
    return g;
  },

  // ILHOTA DO LAGO (W2 — DOCX: "pequenas ilhas espalhadas"): montículo de
  // lama com mangue anão e capim, nascendo do espelho d'água.
  isle(m) {
    const g = new THREE.Group();
    g.name = 'isle';
    const mound = new THREE.Mesh(new THREE.ConeGeometry(1.1, .5, 9), ST('#5a4a32', { rough: .96, flat: true }));
    mound.position.y = .22; mound.scale.set(1, .8, .8); mound.castShadow = true;
    g.add(mound);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .08, .9, 6), m.mangroveTrunk);
    trunk.rotation.z = .18; trunk.position.set(.3, .85, 0); g.add(trunk);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(.55, .5, 7), m.mangroveCanopy);
    canopy.position.set(.42, 1.35, 0); canopy.rotation.z = .1; g.add(canopy);
    for (let i = 0; i < 4; i++) {
      const reed = new THREE.Mesh(new THREE.ConeGeometry(.03, .5, 4),
        ST('#5d7a34', { rough: .92, flat: true }));
      reed.position.set(Math.cos(i * 1.7) * .5, .5, Math.sin(i * 1.7) * .4);
      reed.rotation.z = Math.cos(i * 1.7) * .25;
      g.add(reed);
    }
    return g;
  },

  // CORPO APONDORECENDO (W1 "corpos estáticos" de lore / W2 "corpos apodrecendo
  // em meio às folhagens" / W3 "os caídos são alimento dos abutres"): torso
  // caído com crânio e braço expostos, coberto por trepadeiras — mesh
  // ESTÁTICO que não despawna (cânon de lore).
  rotcorpse(m, variant) {
    const g = new THREE.Group();
    g.name = 'rotcorpse';
    const torso = new THREE.Mesh(new THREE.SphereGeometry(.24, 8, 6),
      ST('#5a5244', { rough: .98, flat: true }));
    torso.scale.set(.75, .42, 1.5); torso.position.y = .12; torso.castShadow = true;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(.095, 7, 6), m.bone);
    skull.position.set(0, .14, .56);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(.16, .022, 5, 9, Math.PI), m.bone);
    rib.rotation.x = Math.PI / 2; rib.rotation.z = Math.PI; rib.position.set(0, .16, .1);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.04, .03, .5, 5), m.bone);
    arm.rotation.z = Math.PI / 2; arm.rotation.y = .5; arm.position.set(.3, .07, .18);
    // T74-opt T04 — DOCX W1 "static meshes espalhados, não despawnam — lore":
    // 3 POSES determinísticas por variant (0=prono / 1=de lado, braço erguido /
    // 2=caído de bruços, crânio rolado à frente) + MANCHA ESCURA sob o corpo.
    const pose = (variant ?? 0) % 3;
    if (pose === 1) {
      torso.rotation.z = .28; skull.position.set(.2, .18, .5);
      arm.rotation.y = 1.4; arm.position.set(.34, .22, .1);
    } else if (pose === 2) {
      torso.scale.set(.8, .34, 1.5); torso.rotation.x = .12;
      skull.position.set(-.08, .1, .68);
      rib.position.set(.06, .12, .12);
    }
    const stain = new THREE.Mesh(new THREE.CircleGeometry(.72, 12),
      ST('#171712', { rough: 1 }));
    stain.rotation.x = -Math.PI / 2; stain.position.y = .012;
    stain.scale.set(1.15, .8, 1); stain.receiveShadow = false;
    g.add(stain, torso, skull, rib, arm);
    for (let i = 0; i < 3; i++) {
      const vine = new THREE.Mesh(new THREE.BoxGeometry(.9, .02, .16),
        ST('#3f6b2a', { rough: .92 }));
      vine.position.set(0, .1 + i * .04, -.25 + i * .22);
      vine.rotation.y = (i - 1) * .5;
      g.add(vine);
    }
    return g;
  },

  // CERCA DE ARAME FARPADO EM CURTO (W4 Prisão — DOCX: "mais arames farpados,
  // cercas em curto circuito e faíscas"): dois postes tortos enferrujados,
  // 3 fios com farpes e ponta de energia — as FAÍSCAS são emitter real.
  barbwire(m) {
    const g = new THREE.Group();
    g.name = 'barbwire';
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.055, .07, 1.15, 5), m.rust);
      post.position.set(s * 1.05, .5, 0); post.rotation.z = s * .09; post.castShadow = true;
      g.add(post);
    }
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(.06),
      ST('#bfe6ff', { emissive: '#7fc4ff', ei: 1.4, rough: .4 })); // ponta em curto (cristal de faísca, 8 tris)
    tip.position.set(1.13, 1.12, 0); g.add(tip);
    const wireGeo = new THREE.BoxGeometry(2.15, .014, .014);
    for (const [h, sag] of [[.45, .015], [.72, .04], [1.0, .02]]) {
      const wire = new THREE.Mesh(wireGeo, m.rust);
      wire.position.set(0, h - sag, 0); wire.rotation.z = sag * .8;
      g.add(wire);
      for (let b = 0; b < 2; b++) { // W4 tris: 2 farpas/fio
        const barb = new THREE.Mesh(new THREE.OctahedronGeometry(.032), m.rust);
        barb.position.set(-.55 + b * 1.1, h - sag + .03, 0);
        g.add(barb);
      }
    }
    return g;
  },
};

// P0.2 item 2 — variação anti-cópia dos patches de solo instanciados:
// o disco elíptico era o mesmo tint e o mesmo segundo eixo em toda
// instância do tipo (lama/névoa de Priadus, óleo/areia movediça de
// Ckesalth liam como carimbo repetido). Fase áurea por índice garante
// vizinhos mensuravelmente diferentes, determinístico por seed+tipo,
// sem draw call novo e sem mudar contagem/placements.
export function patchInstanceVariation(seedKey = '', index = 0) {
  let h = 2166136261 >>> 0;
  const key = String(seedKey);
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  const base = (h >>> 0) / 4294967296;
  const i = Math.max(0, Math.floor(index) || 0);
  const phase = (base + (i + 1) * 0.6180339887498949) % 1;
  const phase2 = (base * 1.7 + (i + 1) * 0.3819660112501051) % 1;
  return Object.freeze({
    sy: .66 + phase * .68,            // segundo eixo da elipse: .66–1.34 (PRIADUS REALISMO: vizinhos distintos)
    tintScale: .86 + phase2 * .14,    // .86–1.00 sobre o material do tipo
    warmth: (phase - .5) * .06,       // ±3% quente/frio entre vizinhos
  });
}


// ============================================================================
// IDENTIDADE BARBURHEN 2026-12-13 — COBERTURA DE SOLO POR SETOR.
// O kit de distrito (92 itens 1×) não cobre uma arena 5×: entre um prop e
// outro sobrava "espaço" (veredito do Lucas). A leitura de setor nasce do
// CHÃO: discos instanciados de musgo / asfalto rachado / barro-óleo com
// mistura própria por distrito (Parque = musgo dominante; Industrial =
// asfalto quebrado + musgo; Extração = barro escuro de óleo; Urbano =
// musgo engolindo o asfalto). 1 InstancedMesh, 2 tris/disco, cor por
// instância — densifica sem draw calls e sem inventar marco fora do cânone
// (pouco concreto/asfalto: o asfalto é minoria em todos os setores).
let _coverTex = null;
let _grasstuftGeo = null;
function sectorCoverTexture() {
  if (_coverTex) return _coverTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,.92)');
  g.addColorStop(.62, 'rgba(255,255,255,.66)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  // grão orgânico: quebra a borda perfeita do disco (LCG fixo — determinístico)
  let s = 1234567;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 260; i++) {
    const a = rnd() * Math.PI * 2, rr = 18 + rnd() * 44;
    x.fillStyle = `rgba(255,255,255,${.1 + rnd() * .25})`;
    x.beginPath();
    x.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 1 + rnd() * 4, 0, 7);
    x.fill();
  }
  // cidade fantasma: grão ESCURO + fissuras dentro do disco — a cobertura
  // deixa de ser mancha lisa pintada e ganha textura de solo quebrado
  for (let i = 0; i < 340; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 58;
    x.fillStyle = `rgba(0,0,0,${.08 + rnd() * .22})`;
    x.beginPath();
    x.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, .7 + rnd() * 2.6, 0, 7);
    x.fill();
  }
  x.strokeStyle = 'rgba(0,0,0,.34)'; x.lineWidth = 1.1;
  for (let i = 0; i < 16; i++) {
    x.beginPath();
    let px = 18 + rnd() * 92, py = 18 + rnd() * 92;
    x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += (rnd() - .5) * 30; py += (rnd() - .5) * 30; x.lineTo(px, py); }
    x.stroke();
  }
  _coverTex = new THREE.CanvasTexture(c);
  return _coverTex;
}

function buildSectorCover(layout, q, scenarioId = 'Barburhen') {
  const spots = sectorCoverPlacements(layout, { density: q.dressingFactor ?? 1, scenarioId });
  if (!spots.length) return null;
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.MeshStandardMaterial({
    // CIGKV em fim de tarde dourado: opacidade menor p/ a cobertura ler
    // como desgaste do chão claro, não mancha pintada (Barburhen .74)
    map: sectorCoverTexture(), transparent: true, opacity: scenarioId === 'CIGKV' ? .62 : .74,
    depthWrite: false, roughness: .97, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const im = new THREE.InstancedMesh(geo, mat, spots.length);
  im.name = `${scenarioId.toLowerCase()}-sector-cover`;
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    dummy.position.set(p.x, .014 + (i % 7) * .0008, p.z);
    dummy.rotation.set(-Math.PI / 2, 0, p.rot);
    dummy.scale.set(p.r * p.sx, p.r, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    im.setColorAt(i, new THREE.Color(p.color));
  });
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.renderOrder = 1;
  im.receiveShadow = true;
  im.userData.spots = spots;
  return im;
}

// ============================================================================
// KIT DE SILHUETA CIGKV (Onda 2/C2): plinto + cornija + parapeto fundidos
// num mesh de concreto gasto e telhados de duas águas fundidos num mesh de
// madeira envelhecida — 2 draws no total p/ todas as estruturas grandes,
// ~780 tris. O plano puro (cigkvSilhouetteKit, districtsPlan) deriva das
// estruturas do layout; aqui só materializa. Sem collider novo: plinto é
// rodapé de tornozelo (≤0,18 m/lado) e o resto vive acima do avatar/topo.
function buildSilhouetteKit(layout, m, scenarioId = 'CIGKV') {
  const pieces = cigkvSilhouetteKit(layout);
  if (!pieces.length) return null;
  const priadus = scenarioId === 'Priadus';
  const prefix = priadus ? 'priadus' : 'cigkv';
  const group = new THREE.Group();
  group.name = `${prefix}-silhouette-kit`;
  const boxGeos = [], roofGeos = [];
  for (const piece of pieces) {
    const geo = piece.piece === 'gable'
      ? frustumPrism({ wB: piece.w, wT: piece.topW, lB: piece.d, lT: piece.topD, h: piece.h })
      : new THREE.BoxGeometry(piece.w, piece.h, piece.d);
    geo.applyMatrix4(new THREE.Matrix4()
      .makeRotationY(piece.rot)
      .setPosition(piece.x, piece.y, piece.z));
    (piece.piece === 'gable' ? roofGeos : boxGeos).push(geo);
  }
  if (boxGeos.length) {
    // Priadus Onda 2/C2: pedra do templo com limo (#6e6455) — mesma
    // gramática do Templo Antigo; CIGKV mantém o concreto gasto.
    const trimMat = priadus
      ? new THREE.MeshStandardMaterial({ color: '#6e6455', roughness: .97, metalness: 0, flatShading: true })
      : m.concrete;
    const trim = new THREE.Mesh(mergeGeoms(boxGeos), trimMat);
    trim.name = `${prefix}-silhouette-trim`; // plinto/cornija/parapeto
    trim.castShadow = trim.receiveShadow = true;
    group.add(trim);
  }
  if (roofGeos.length) {
    // Priadus: madeira podre da selva (#5c4a33); CIGKV: madeira envelhecida.
    const roofMat = priadus
      ? new THREE.MeshStandardMaterial({ color: '#5c4a33', roughness: .98, metalness: 0, flatShading: true })
      : m.officerRoof
        ? weatheredTint(m.officerRoof[0], '#96754e')
        : m.woodDark;
    const roofs = new THREE.Mesh(mergeGeoms(roofGeos), roofMat);
    roofs.name = `${prefix}-silhouette-roofs`; // telhados de duas águas
    roofs.castShadow = roofs.receiveShadow = true;
    group.add(roofs);
  }
  group.userData.pieces = pieces;
  return group;
}

// materiais de patch por tipo
function patchMaterial(type, scenario) {
  switch (type) {
    case 'waterpool': return waterPoolMaterial(scenario.id === 'Priadus' ? '#2e6b63' : '#3a7a70');
    case 'mudpatch': return mudMaterial(2);
    case 'mudlane': return mudMaterial(1, { feather: true, wet: true }); // P1.2: repeat inteiro (fim da emenda em cruz), borda orgânica, brilho úmido
    case 'snowpatch': return snowMaterial(1.6);
    case 'lavapatch': return lavaMaterial(1);
    case 'runering': return runeMaterial('#59e6ff');
    case 'voidscorch': return voidScorchMaterial();
    case 'crater': return craterMaterial();     // Fase 31 — cratera de Barburhen
    case 'oilpool': return oilPoolMaterial();   // CKESALTH REALISMO: espelho de óleo texturizado (textures3d)
    case 'quicksand': return quicksandMaterial(); // F43 — areia movediça (W3)
    case 'mist': return mistMaterial();         // F43 — neblina alucinógena (W2)
    case 'crackasphalt': return crackAsphaltMaterial(); // T74-opt T03 — asfalto rachado, musgo nas juntas (W1)
    case 'stream': return waterPoolMaterial('#3f6f62'); // F48 — riacho do Parque CIGKV
    case 'patioring': return patioRingMaterial(); // T74 — anel do Pátio de Armamento (CIGKV, energia ciano)
    case 'moss': return mossMaterial();         // F66 — musgo invasor (W1)
    case 'drylake': return dryLakeMaterial();   // F66 — lago seco do Parque (W1)
    case 'lake': return waterPoolMaterial('#2e6b63'); // F66 — espelho do lago (W2, mesma água do pântano)
    default: return mudMaterial(2);
  }
}
let _voidScorch = null;
function voidScorchMaterial() {
  if (!_voidScorch) {
    _voidScorch = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#120c22'), transparent: true, opacity: .62,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
  }
  return _voidScorch;
}
let _crater = null;
function craterMaterial() {
  if (!_crater) {
    _crater = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#1c150e'), transparent: true, opacity: .7,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
  }
  return _crater;
}
let _patioRing = null;
function patioRingMaterial() {
  if (!_patioRing) {
    _patioRing = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#59e6ff'), transparent: true, opacity: .34,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
  }
  return _patioRing;
}

/**
 * Constrói o dressing na cena. Registrado em scene.userData.districtDressing
 * com o MESMO contrato dos worldMarks: { id, counts, animators, placements }.
 * @param {THREE.Scene} scene
 * @param {object} layout — getWorldLayout(seed, scenarioId)
 * @param {object} scenario — resolveScenario(...)
 * @param {object} q — qualityTier(...)
 * @param {{ contactShadows?: (entries: Array) => void,
 *          bandContactShadows?: (entries: Array) => void }} hooks — reusa a infra da Fase 7 (F40: + bandas)
 */
// ---------- E2E Arukheea: ossadas forjadas atravessam ao cemitério ----------
// Lucas 2026-12-25 reprovou o cemitério procedural ("ossadas reais, muitas,
// vários tamanhos"); as 5 variantes da Forge (#69) entram como GLB
// ossada-* sobre os placements whaleribs/bones do distrito 2. O procedural
// é o FALLBACK: nasce visível, só some quando o GLB pousa; se o fetch
// falhar, nada muda (zero regressão, mesmo contrato do applyGltfProps).
const OSSADA_CYCLE = Object.freeze({
  // caixa torácica é a carcaça-assinatura; coluna/escápula variam o campo
  whaleribs: Object.freeze(['ossada-toracica', 'ossada-toracica', 'ossada-coluna', 'ossada-toracica', 'ossada-escapula']),
  bones: Object.freeze(['ossada-soltos', 'ossada-cranio', 'ossada-escapula', 'ossada-coluna', 'ossada-soltos']),
});
export function ossadaModelFor(type, index) {
  const cycle = OSSADA_CYCLE[type];
  if (!cycle) return null;
  return cycle[Math.abs(Math.floor(index) || 0) % cycle.length];
}
// comprimento-alvo (m) antes da escala do placement: torácica forjada tem
// 14,5 m — normaliza p/ carcaça de praia legível; placement .65–1,85 dá
// o "vários tamanhos" (4,4–12,6 m). Ossos soltos menores, com variação
// determinística por índice (bones não tem faixa de escala própria larga).
export function ossadaTargetLength(type, index) {
  if (type === 'whaleribs') return 6.8;
  const k = ((Math.abs(Math.floor(index) || 0) * 37) % 10) / 10; // 0–.9 determinístico
  return 2.6 + k * 2.2; // 2,6–4,6 m
}
export function applyOssadaGlbs(slots) {
  if (!Array.isArray(slots) || !slots.length) return Promise.resolve(0);
  let applied = 0;
  const jobs = slots.map((slot) => {
    const { type, index } = slot.userData.ossada ?? {};
    const name = ossadaModelFor(type, index);
    if (!name || !OSSADA_MODELS.includes(name)) return Promise.resolve();
    // LOD da cadeia forjada (mesmo fetch do clone): Lucas 2026-12-26
    // reprovou a leitura (\"tipo Roblox\") — carcaça-assinatura em LOD0 e
    // osso solto em LOD1. Custo medido na guarda de orçamento; preload
    // no initWorld tira o fallback da frente do jogador.
    const lodPick = type === 'whaleribs' ? 0 : 1;
    return loadGltfLods(name).then(async (lods) => {
      let clone = null;
      const lod = lods?.[Math.min(lodPick, lods.length - 1)];
      if (lod?.geometry && lod?.material) {
        clone = new THREE.Mesh(lod.geometry, lod.material);
      } else {
        clone = cloneModel(await loadGltfModel(name));
      }
      if (!clone) return; // sem GLB: fallback procedural permanece
      const box = new THREE.Box3().setFromObject(clone);
      const size = box.getSize(new THREE.Vector3());
      const len = Math.max(size.x, size.z) || 1;
      const k = ossadaTargetLength(type, index) / len;
      clone.scale.setScalar(k);
      const center = box.getCenter(new THREE.Vector3());
      clone.position.set(-center.x * k, -box.min.y * k - .05, -center.z * k); // centrada, meio enterrada
      clone.name = 'arukheea-ossada-glb';
      clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      for (const child of [...slot.children]) child.visible = false; // procedural sai só com GLB pousado
      slot.add(clone);
      slot.userData.ossada.applied = name;
      applied++;
    }).catch(() => { /* fallback fica */ });
  });
  return Promise.all(jobs).then(() => applied);
}

export function buildDistrictDressing(scene, layout, scenario, q, { contactShadows, bandContactShadows } = {}) {
  // idempotência: mesma cena não acumula 2× (padrão worldmarks)
  if (scene.userData.districtDressing) return scene.userData.districtDressing;

  const placements = districtDressing(layout, scenario, { density: q.dressingFactor ?? 1 });
  const m = sharedMaterials(scenario.id, q);
  const dressing = new THREE.Group();
  dressing.name = 'district-dressing';
  const animators = [];
  const shadows = [];

  // ---------- Fase 26 — PARTÍCULAS REAIS no miolo da arena ----------
  // Fumaça de fogueira + fagulhas, brasas nas fendas de lava, motos do vazio
  // escapando das fendas e fagulhas da torre de destilação — o mesmo pool
  // compartilhado dos marcos (1 draw call), com ticker idempotente (districts
  // roda ANTES de buildWorldMarks em buildScene: quem cria, registra o tick).
  const particleRng = new SeededRng(`${layout.seed}:${layout.scenarioId}:dressing-particles`);
  const emitterAnimators = [];
  const sharedSystem = getSharedParticles(scene);
  if (sharedSystem) {
    const emitters = [];
    const addEmitter = (origin, rate, params) => {
      if (emitters.length >= 12) return; // teto de orçamento (pior caso ~90 vivos)
      emitters.push(new Emitter(sharedSystem, { origin, rate, params }));
    };
    for (const item of placements.items) {
      if (item.type === 'campfire') {
        // fumaça de fogueira: coluna cinza fina com brisa + deriva térmica
        addEmitter({ x: item.x, y: .9 * item.s, z: item.z }, 2.4, () => ({
          dx: (particleRng.next() - .5) * .3, dy: 0, dz: (particleRng.next() - .5) * .3,
          vx: .5 + particleRng.next() * .5, vy: 1.6 + particleRng.next() * 1.1, vz: (particleRng.next() - .5) * .5,
          size: .8 + particleRng.next() * .7, growth: .9, life: 2.6 + particleRng.next() * 1.6,
          drag: .4, gravity: -0.5, alpha: .3,
          color: [.36, .33, .3], endColor: [.55, .53, .5],
        }));
        // fagulhas: curtas, quentes, sobem rápido e morrem cedo
        addEmitter({ x: item.x, y: .55 * item.s, z: item.z }, 1.3, () => ({
          dx: (particleRng.next() - .5) * .35, dy: 0, dz: (particleRng.next() - .5) * .35,
          vx: (particleRng.next() - .5) * 1.4, vy: 2.2 + particleRng.next() * 1.8, vz: (particleRng.next() - .5) * 1.4,
          size: .16 + particleRng.next() * .14, growth: -.03, life: .55 + particleRng.next() * .5,
          drag: .08, gravity: 3, alpha: .95,
          color: [1, .72, .22], endColor: [.45, .12, .04],
        }));
      } else if (item.type === 'refinetower') {
        // fagulhas da chama do flare da torre (fino, alto, contínuo)
        addEmitter({ x: item.x, y: 7.5 * item.s, z: item.z }, 1, () => ({
          dx: (particleRng.next() - .5) * .2, dy: 0, dz: (particleRng.next() - .5) * .2,
          vx: (particleRng.next() - .5) * 1.1, vy: 2.4 + particleRng.next() * 1.6, vz: (particleRng.next() - .5) * 1.1,
          size: .14 + particleRng.next() * .12, growth: -.02, life: .5 + particleRng.next() * .45,
          drag: .08, gravity: 2.4, alpha: .85,
          color: [1, .66, .2], endColor: [.4, .1, .03],
        }));
      } else if (item.type === 'rift') {
        // Fase 26 — fenda do vazio DENTRO da arena: motos de vazio à deriva
        // (mesma linguagem das fendas do horizonte da Fase 17)
        addEmitter({ x: item.x, y: 1.2 * item.s, z: item.z }, 1.2, () => ({
          dx: (particleRng.next() - .5) * .8, dy: (particleRng.next() - .5) * 1.8, dz: (particleRng.next() - .5) * .8,
          vx: (particleRng.next() - .5) * .5, vy: .7 + particleRng.next() * 1, vz: (particleRng.next() - .5) * .5,
          size: .3 + particleRng.next() * .35, growth: 0, life: 3.2 + particleRng.next() * 2.2,
          drag: .1, gravity: -0.6, alpha: .72,
          color: [.61, .91, 1], endColor: [.24, .66, .78],
        }));
      } else if (item.type === 'smokecolumn') {
        // F33 — FUMAÇA REAL na chaminé do caos (a voluta estática saiu do
        // builder): coluna cinza contínua, deriva térmica + brisa, cresce e
        // clareia ao subir — mesma gramática da fumaça de fogueira/lavapatch.
        addEmitter({ x: item.x, y: 1.05 * item.s, z: item.z }, 2.8, () => ({
          dx: (particleRng.next() - .5) * .18, dy: 0, dz: (particleRng.next() - .5) * .18,
          vx: .4 + particleRng.next() * .4, vy: 1.2 + particleRng.next() * .9, vz: (particleRng.next() - .5) * .3,
          size: .5 + particleRng.next() * .45, growth: .75, life: 2.8 + particleRng.next() * 1.8,
          drag: .4, gravity: -0.45, alpha: .32,
          color: [.23, .21, .2], endColor: [.5, .48, .46],
        }));
      } else if (item.type === 'barbwire') {
        // F66 — W4 DOCX: "cercas em curto circuito e faíscas": fagulhas
        // quentes saltam da ponta em curto (vida breve, gravidade puxa).
        addEmitter({
          x: item.x + Math.cos(item.rot) * 1.13 * item.s,
          y: 1.12 * item.s,
          z: item.z - Math.sin(item.rot) * 1.13 * item.s,
        }, 2.2, () => ({
          dx: (particleRng.next() - .5) * .12, dy: 0, dz: (particleRng.next() - .5) * .12,
          vx: (particleRng.next() - .5) * 1.6, vy: 1.4 + particleRng.next() * 1.4, vz: (particleRng.next() - .5) * 1.6,
          size: .09 + particleRng.next() * .08, growth: -.04, life: .3 + particleRng.next() * .3,
          drag: .05, gravity: 3.4, alpha: .95,
          color: [1, .82, .3], endColor: [.5, .14, .03],
        }));
      } else if (item.type === 'whalefactory') {
        // F66 — W4 DOCX: "fábrica de óleo de baleia enferrujada com chaminé
        // fumegante": coluna REAL na boca da chaminé (offset local
        // (1.28, 3.0, -.4) rotacionado pelo rot do item) — a voluta estática
        // do builder saiu (F66).
        const smokeX = item.x + (1.28 * Math.cos(item.rot) + (-.4) * Math.sin(item.rot)) * item.s;
        const smokeZ = item.z + (-1.28 * Math.sin(item.rot) + (-.4) * Math.cos(item.rot)) * item.s;
        addEmitter({ x: smokeX, y: 3.0 * item.s, z: smokeZ }, 2.6, () => ({
          dx: (particleRng.next() - .5) * .16, dy: 0, dz: (particleRng.next() - .5) * .16,
          vx: .35 + particleRng.next() * .35, vy: 1.1 + particleRng.next() * .8, vz: (particleRng.next() - .5) * .3,
          size: .4 + particleRng.next() * .4, growth: .7, life: 2.4 + particleRng.next() * 1.6,
          drag: .4, gravity: -0.4, alpha: .36,
          color: [.3, .29, .28], endColor: [.52, .5, .48],
        }));
      }
    }
    for (const p of placements.patches) {
      if (p.type === 'oilpool') {
        // F43 — lagoas de petróleo EM CHAMAS: fagulhas baixas e quentes saltam
        // do espelho de óleo (mesma gramática das brasas de lavapatch, menor).
        addEmitter({ x: p.x, y: .12, z: p.z }, .8, () => ({
          dx: (particleRng.next() - .5) * p.r * 1.1, dy: 0, dz: (particleRng.next() - .5) * p.r * 1.1,
          vx: (particleRng.next() - .5) * 1.1, vy: 1.9 + particleRng.next() * 1.6, vz: (particleRng.next() - .5) * 1.1,
          size: .14 + particleRng.next() * .16, growth: -.02, life: .6 + particleRng.next() * .55,
          drag: .08, gravity: 2.2, alpha: .9,
          color: [1, .64, .18], endColor: [.4, .09, .03],
        }));
        // fumaça fina do óleo queimando
        addEmitter({ x: p.x, y: .3, z: p.z }, .4, () => ({
          dx: (particleRng.next() - .5) * p.r * .8, dy: 0, dz: (particleRng.next() - .5) * p.r * .8,
          vx: (particleRng.next() - .5) * .4, vy: .9 + particleRng.next() * .7, vz: (particleRng.next() - .5) * .4,
          size: .5 + particleRng.next() * .5, growth: .7, life: 2.2 + particleRng.next() * 1.4,
          drag: .4, gravity: -0.4, alpha: .2,
          color: [.16, .15, .14], endColor: [.42, .4, .38],
        }));
      }
      if (p.type === 'lavapatch') {
        // Fase 26 — fendas de lava: brasas saltam da crosta + wisp de calor
        addEmitter({ x: p.x, y: .1, z: p.z }, 1.1, () => ({
          dx: (particleRng.next() - .5) * p.r * 1.4, dy: 0, dz: (particleRng.next() - .5) * p.r * 1.4,
          vx: (particleRng.next() - .5) * 1.4, vy: 2.4 + particleRng.next() * 2.2, vz: (particleRng.next() - .5) * 1.4,
          size: .22 + particleRng.next() * .26, growth: -.03, life: .8 + particleRng.next() * .7,
          drag: .1, gravity: 2.6, alpha: .88,
          color: [1, .6, .16], endColor: [.38, .08, .03],
        }));
        addEmitter({ x: p.x, y: .25, z: p.z }, .55, () => ({
          dx: (particleRng.next() - .5) * p.r, dy: 0, dz: (particleRng.next() - .5) * p.r,
          vx: (particleRng.next() - .5) * .6, vy: 1.1 + particleRng.next() * .9, vz: (particleRng.next() - .5) * .6,
          size: .9 + particleRng.next() * .8, growth: .8, life: 2.4 + particleRng.next() * 1.4,
          drag: .45, gravity: -0.4, alpha: .22,
          color: [.3, .24, .2], endColor: [.46, .42, .38],
        }));
      }
    }
    emitterAnimators.push(...emitters.map((e) => (dt, t) => e.update(dt, t)));
    // DONO do tick se districts criou o sistema; se worldmarks/outra cena
    // já registrou, nada a fazer (nunca 2× — ver bindParticleTicker).
    bindParticleTicker(scene, sharedSystem, emitterAnimators);
  }

  // ---------- animáveis (coletores usados por patches e itens) ----------
  const floaters = [];   // shards: { mesh, baseY, phase, speed }
  const flags = [];      // bandeiras: { mesh, baseRot, phase }
  const flames = [];     // fogo: { mesh, base, phase }
  const spinners = [];   // anéis quânticos / rotores: { obj, axis, speed, phase }
  const pulses = [];     // F43 — bioluminescência: { mesh, base, phase }
  const snappers = [];   // T08 — plantas-armadilha: { a, b, phase } (bisagras)
  const footstepWetZones = []; // zonas de água exatas, derivadas da mesma geometria visual

  // ---------- patches de solo ----------
  const patchGeo = new THREE.CircleGeometry(1, 18); // disco de solo (era 26 seg)
  const byType = new Map();
  for (const p of placements.patches) {
    if (!byType.has(p.type)) byType.set(p.type, []);
    byType.get(p.type).push(p);
  }
  for (const [type, list] of byType) {
    const mat = patchMaterial(type, scenario);
    const im = new THREE.InstancedMesh(patchGeo, mat, list.length);
    im.name = `patch-${type}`;                    // F66 — nome p/ auditoria de cânon
    const dummy = new THREE.Object3D();
    list.forEach((p, i) => {
      const v = patchInstanceVariation(`${layout.seed}:${scenario.id}:${type}`, i);
      if (type === 'waterpool' || type === 'stream' || type === 'lake') {
        footstepWetZones.push({ x: p.x, z: p.z, rx: p.r * p.sx, rz: p.r * v.sy, rot: p.rot, type });
      }
      dummy.position.set(p.x, .018 + i * .0009, p.z); // stagger anti z-fight
      dummy.rotation.set(-Math.PI / 2, 0, p.rot);
      dummy.scale.set(p.r * p.sx, p.r * v.sy, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      const s = v.tintScale, w = v.warmth;
      im.setColorAt(i, new THREE.Color(Math.min(1, s * (1 + w)), s, Math.min(1, s * (1 - w))));
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.renderOrder = 2;
    im.receiveShadow = false; im.castShadow = false;
    dressing.add(im);
    if (type === 'mudlane') {
      // Poças pequenas sobre o barro: uma segunda instância compartilhada
      // preserva o orçamento de draw calls e mantém a leitura de água rasa.
      const puddleGeo = new THREE.CircleGeometry(1, 18);
      const puddleMat = waterPoolMaterial('#4d6668', { feather: true }); // P1.2: margem irregular + reflexo de céu
      const puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, list.length * 2);
      puddles.name = 'patch-mudlane-puddles';
      const puddleRng = new SeededRng(`${layout.seed}:${layout.scenarioId}:mudlane-puddles`);
      const puddleDummy = new THREE.Object3D();
      let puddleIndex = 0;
      for (const p of list) {
        for (let j = 0; j < 2; j++) {
          const a = puddleRng.next() * Math.PI * 2;
          const rr = puddleRng.next() * p.r * .48;
          const puddleX = p.x + Math.cos(a) * rr;
          const puddleZ = p.z + Math.sin(a) * rr;
          const puddleRot = puddleRng.next() * Math.PI;
          const puddleRx = p.r * (.15 + puddleRng.next() * .17);
          const puddleRz = p.r * (.07 + puddleRng.next() * .15);
          puddleDummy.position.set(puddleX, .026 + puddleIndex * .0001, puddleZ);
          puddleDummy.rotation.set(-Math.PI / 2, 0, puddleRot);
          puddleDummy.scale.set(puddleRx, puddleRz, 1); // P1.2: razão de elipse variada (não sempre ~2:1)
          puddleDummy.updateMatrix();
          puddles.setMatrixAt(puddleIndex++, puddleDummy.matrix);
          footstepWetZones.push({ x: puddleX, z: puddleZ, rx: puddleRx, rz: puddleRz, rot: puddleRot, type: 'mudlane-puddle' });
        }
      }
      puddles.renderOrder = 3;
      puddles.receiveShadow = false; puddles.castShadow = false;
      dressing.add(puddles);
    }
    if (type === 'lavapatch' && mat.emissiveIntensity !== undefined) {
      const base = mat.emissiveIntensity;
      animators.push((dt, t) => { mat.emissiveIntensity = base * (0.82 + Math.sin(t * 1.35) * .3); });
    }
    if (type === 'mist') {
      // F43 — neblina alucinógena respira: opacidade sobe/desce devagar
      animators.push((dt, t) => { mat.opacity = .15 + (Math.sin(t * .55) * .5 + .5) * .17; });
    }
    if (type === 'oilpool') {
      // F43 — README W3: "lagoas de petróleo EM CHAMAS" — cada lagoa ganha
      // chamas reais (cones tremulando no animator de flames) + fagulhas no pool.
      for (const p of list) {
        const fireRng = new SeededRng(`${layout.seed}:oilfire:${p.x}:${p.z}`);
        const fire = new THREE.Group();
        fire.name = 'oilfire';
        const n = 3;
        for (let i = 0; i < n; i++) {
          const fr = .16 + fireRng.next() * .12;
          const fh = .5 + fireRng.next() * .4;
          const a = fireRng.next() * Math.PI * 2;
          const rr = fireRng.next() * p.r * .55;
          const phase = fireRng.next() * 6.28;
          const flame = createFlame({
            radius: fr, height: fh, phase,
            emissive: '#ff8c1e', color: '#ffb347', intensity: 1.6,
          });
          flame.position.set(Math.cos(a) * rr, .18, Math.sin(a) * rr);
          flame.castShadow = false;
          flame.userData.noMerge = true; // chama anima — fora da fusão estática
          fire.add(flame);
          flames.push({ mesh: flame, base: flame.material.emissiveIntensity ?? 1.6, phase });
        }
        fire.position.set(p.x, .02, p.z);
        dressing.add(fire);
      }
    }
  }

  // ---------- itens (multi-mesh, contagem pequena por tipo) ----------
  const variantRng = new SeededRng(`${layout.seed}:${layout.scenarioId}:dressing-variant`);
  // A3 Parque-massa: carvalhos e rochas do Parque instanciados por variante
  // (3 variantes × materiais do builder) — a massa nova não vira draw por
  // item nas poses do Parque; cull de nuvem sobre o setor.
  const parkInstanced = { ancienttree: [], boulder: [] };
  const ossadaSlots = []; // E2E Arukheea: placements whaleribs/bones aguardando GLB
  const apacheSlots = []; // Apache forjado: placement heli aguardando GLB
  for (const item of placements.items) {
    const build = BUILDERS[item.type];
    if (!build) continue;
    if (scenario.id === 'CIGKV' && parkInstanced[item.type]) {
      parkInstanced[item.type].push(item);
      const size = (SHADOW_SIZE[item.type] ?? 1.2) * item.s;
      if (size) shadows.push({ x: item.x, z: item.z, rot: item.rot, size });
      continue;
    }
    let g = build(m, item.a ?? Math.floor(variantRng.next() * 3));
    if (scenario.id === 'Arukheea' && (item.type === 'whaleribs' || item.type === 'bones')) {
      // slot da ossada forjada: holder noMerge p/ a fusão estática não
      // absorver o fallback antes do GLB pousar (applyOssadaGlbs troca).
      const holder = new THREE.Group();
      holder.name = 'arukheea-ossada-slot';
      holder.userData.noMerge = true;
      holder.userData.ossada = { type: item.type, index: ossadaSlots.length, applied: null };
      // fallback na MESMA escala-alvo do GLB: sem isso o procedural
      // nascia miniatura (bones ~1,3 m vs alvo 2,6–4,6 m) e lia brinquedo
      // durante o carregamento lento no G100.
      g.scale.setScalar(item.type === 'whaleribs' ? 1.7 : 2.4);
      holder.add(g);
      ossadaSlots.push(holder);
      g = holder;
    }
    if (scenario.id === 'Arukheea' && item.type === 'heli') {
      // slot do Apache forjado (Forge #32, Lucas 2026-12-26): mesmo
      // contrato das ossadas — holder noMerge, bolha procedural visível
      // como fallback até o GLB pousar (applyForgedApache troca).
      const holder = new THREE.Group();
      holder.name = 'arukheea-apache-slot';
      holder.userData.noMerge = true;
      holder.userData.apacheApplied = null;
      holder.userData.rotor = g.userData.rotor; // fallback gira até o GLB pousar
      holder.add(g);
      apacheSlots.push(holder);
      g = holder;
    }
    g.position.set(item.x, 0, item.z);
    g.rotation.y = item.rot;
    g.scale.setScalar(item.s);
    dressing.add(g);
    const size = (SHADOW_SIZE[item.type] ?? 1.2) * item.s;
    if (size) shadows.push({ x: item.x, z: item.z, rot: item.rot, size });
    // registra peças animáveis — e marca userData.noMerge: peça que o
    // animator move/escala/gira nunca entra na fusão estática por célula
    // (staticMerge3d), senão a animação mutaria um mesh já absorvido.
    const noMerge = (obj) => { if (obj?.userData) obj.userData.noMerge = true; };
    g.traverse((o) => {
      if (o.userData?.flag) { noMerge(o.userData.flag); flags.push({ mesh: o.userData.flag, baseRot: o.rotation.z, phase: variantRng.next() * 6.28 }); }
    });
    noMerge(g.userData?.flame); noMerge(g.userData?.floatMesh);
    noMerge(g.userData?.rotor); noMerge(g.userData?.waver); noMerge(g.userData?.pulse);
    for (const s of g.userData?.spinners ?? []) noMerge(s);
    noMerge(g.userData?.snap?.a); noMerge(g.userData?.snap?.b);
    if (g.userData?.flame) flames.push({ mesh: g.userData.flame, base: g.userData.flame.material.emissiveIntensity ?? 1.4, phase: variantRng.next() * 6.28 });
    if (g.userData?.floatMesh) floaters.push({ mesh: g.userData.floatMesh, baseY: g.userData.floatMesh.position.y, phase: variantRng.next() * 6.28, speed: .8 + variantRng.next() * .8 });
    if (g.userData?.rotor) spinners.push({ obj: g.userData.rotor, axis: 'y', speed: 1.1, phase: 0 });
    if (g.userData?.spinners) for (const s of g.userData.spinners) spinners.push({ obj: s, axis: 'z', speed: .38, phase: variantRng.next() * 6.28 });
    if (g.userData?.waver) floaters.push({ mesh: g.userData.waver, baseY: g.userData.waver.position.y, phase: variantRng.next() * 6.28, speed: .5, waver: true });
    if (g.userData?.pulse) {
      // F43 — bioluminescência (sporesac F22 + carnplant F43): o contrato
      // "pulso no animator" agora tem consumidor de verdade.
      const mesh = g.userData.pulse;
      pulses.push({ mesh, base: mesh.material.emissiveIntensity ?? 1, phase: variantRng.next() * 6.28 });
    }
    if (g.userData?.snap) snappers.push({ a: g.userData.snap.a, b: g.userData.snap.b, phase: variantRng.next() * 6.28 }); // T08
  }

  for (const [type, list] of Object.entries(parkInstanced)) {
    if (!list.length) continue;
    const byVariant = new Map();
    for (const item of list) {
      const v = item.a ?? Math.floor(variantRng.next() * 3);
      if (!byVariant.has(v)) byVariant.set(v, []);
      byVariant.get(v).push(item);
    }
    for (const [v, items] of byVariant) {
      const proto = BUILDERS[type](m, v);
      for (const mesh of proto.children.filter((c) => c.isMesh)) {
        const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, items.length);
        im.name = `cigkv-park-${type}-v${v}`;
        const dummy = new THREE.Object3D();
        items.forEach((item, i) => {
          dummy.position.set(item.x, 0, item.z);
          dummy.rotation.set(0, item.rot, 0);
          dummy.scale.setScalar(item.s);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        });
        im.castShadow = mesh.castShadow; im.receiveShadow = mesh.receiveShadow;
        im.userData.cullRadiusM = 90;
        im.userData.cloudCull = true;
        const park = layout.districts?.[2];
        if (park) im.boundingSphere = new THREE.Sphere(new THREE.Vector3(park.cx, 3, park.cz), 150);
        dressing.add(im);
      }
    }
  }

  // F40 — as sombras do dressing entram nas BANDAS DE DISTÂNCIA quando o
  // hook existe (alpha por instância — o disco a 200m era moiré); sem o hook
  // cai no F7 estático (retrocompatível — assinatura/contrato intocado).
  if (shadows.length) (bandContactShadows ?? contactShadows)?.(shadows);
  scene.add(dressing);
  animators.push(...emitterAnimators); // Fase 26 — partículas reais do dressing

  // ---------- animators (stateless, determinísticos por t) ----------
  if (floaters.length) {
    animators.push((dt, t) => {
      for (const f of floaters) {
        if (f.waver) f.mesh.scale.y = 1 + Math.sin(t * 2.1 + f.phase) * .06;
        else f.mesh.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * .18;
      }
    });
  }
  if (flags.length) {
    animators.push((dt, t) => {
      for (const f of flags) f.mesh.rotation.y = Math.sin(t * 1.8 + f.phase) * .22;
    });
  }
  if (flames.length) {
    animators.push((dt, t) => {
      for (const f of flames) {
        f.mesh.material.emissiveIntensity = f.base * (.78 + Math.sin(t * 8.7 + f.phase) * .22 + Math.sin(t * 3.1 + f.phase * 2) * .12);
        f.mesh.scale.y = 1 + Math.sin(t * 9.3 + f.phase) * .12;
        f.mesh.userData.flame?.update(t); // línguas do shader sobem com o flicker
      }
    });
  }
  if (spinners.length) {
    animators.push((dt, t) => {
      for (const s of spinners) s.obj.rotation[s.axis] = s.phase + t * s.speed;
    });
  }
  if (pulses.length) {
    animators.push((dt, t) => {
      for (const p of pulses) {
        p.mesh.material.emissiveIntensity = p.base * (.72 + Math.sin(t * 2.4 + p.phase) * .28);
      }
    });
  }
  if (snappers.length) {
    // T08 — mordida: k = onda 0→1, e = k³ → fechamento rápido (~.4s) e
    // abertura lenta; stateless/determinístico por t (sem acumulador, sem NaN).
    animators.push((dt, t) => {
      for (const s of snappers) {
        const k = .5 + Math.sin(t * 1.9 + s.phase) * .5;
        const e = k * k * k;
        s.a.rotation.x = .55 * (1 - e);
        s.b.rotation.x = -.55 * (1 - e);
      }
    });
  }

  // Priadus Onda 2/D1+C2 (2026-12-29): mesma família (cobertura de setor
  // com bioma da selva + kit de silhueta em pedra com limo/madeira podre),
  // lago herói R-SC-06 limpo pela exclusão radial do plano puro.
  // IDENTIDADE 2026-12-13 — cobertura de solo por setor (Barburhen);
  // Onda 2/D1 (2026-12-16) — o CIGKV 5× ganha a mesma camada com mistura
  // própria (Pátio limpo sem vegetação, Terminal ZEX sem cobertura) e o
  // kit de silhueta C2 sobre as estruturas grandes. Família nova total:
  // 3 draws (1 cobertura instanciada + 2 kit fundido), financiada pelas
  // fusões/segmentos devolvidos nos builders do dressing (draws e tris
  // líquidos negativos no tier low — medido no teste da frente).
  let sectorCoverCount = 0;
  let silhouettePieces = [];
  if (scenario.id === 'Barburhen' || scenario.id === 'CIGKV' || scenario.id === 'Priadus') {
    const cover = buildSectorCover(layout, q, scenario.id);
    if (cover) {
      dressing.add(cover);
      scene.userData.sectorCover = cover;
      scene.userData.sectorCoverCount = cover.count;
      sectorCoverCount = cover.count;
    }
  }
  if (scenario.id === 'CIGKV' || scenario.id === 'Priadus') {
    const kit = buildSilhouetteKit(layout, m, scenario.id);
    if (kit) {
      dressing.add(kit);
      silhouettePieces = kit.userData.pieces;
      scene.userData.silhouetteKit = kit;
      scene.userData.silhouetteKitCount = silhouettePieces.length;
    }
  }

  // A3 PARQUE-MASSA — rasteira do Parque Abandonado: 1 InstancedMesh de
  // arbustos baixos irregulares agrupados ao redor dos carvalhos, rochas e
  // margens do riacho (natureza retomando o enclave), com cull de nuvem a
  // 95 m — fora do Parque custa 0 draws (centro intacto) e dentro lê mata,
  // não deserto com árvores soltas. Geometria detail-0 deslocada, textura
  // de folhagem existente (0 MB novos), tint por instância.
  let parkUndergrowthCount = 0;
  if (scenario.id === 'CIGKV') {
    const park = layout.districts?.[2];
    const anchors = [
      ...placements.items.filter((i) => i.type === 'ancienttree' || i.type === 'boulder'),
      ...placements.patches.filter((i) => i.type === 'stream'),
    ];
    if (park && anchors.length) {
      const rngU = new SeededRng(`${layout.seed}:CIGKV:park-undergrowth`);
      const spots = [];
      const target = Math.round(80 * (q.dressingFactor ?? 1));
      let guard = 0;
      while (spots.length < target && guard++ < target * 30) {
        const a0 = anchors[Math.floor(rngU.next() * anchors.length)];
        const ang = rngU.next() * Math.PI * 2;
        const rr = 1.8 + rngU.next() * 8.5;
        const x = a0.x + Math.cos(ang) * rr, z = a0.z + Math.sin(ang) * rr;
        if (Math.hypot(x - park.cx, z - park.cz) > park.r + 18) continue;
        if (!(layout.placementColliders ?? layout.colliders).every((c) =>
          x < c.minX - .8 || x > c.maxX + .8 || z < c.minZ - .8 || z > c.maxZ + .8)) continue;
        if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 1.7)) continue;
        spots.push({ x, z, s: .8 + rngU.next() * 1.15, rot: rngU.next() * Math.PI * 2, tint: .72 + rngU.next() * .5 });
      }
      if (spots.length) {
        const parts = [];
        for (let i = 0; i < 2; i++) {
          // Octaedro irregular (8 tris) em vez de icosaedro (20): a
          // rasteira lê igual a distância de jogo e financia −24 tris/
          // instância da massa nova (intervenção A3, teto Low 182k).
          const blob = new THREE.OctahedronGeometry(.62 - i * .14, 0);
          const pos = blob.attributes.position;
          for (let v = 0; v < pos.count; v++) {
            const k = .82 + ((Math.sin(v * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1 * .42;
            pos.setXYZ(v, pos.getX(v) * k, pos.getY(v) * k * .62, pos.getZ(v) * k);
          }
          blob.computeVertexNormals();
          blob.translate((i - 1) * .42, .3 + (i % 2) * .12, (i % 2 ? .3 : -.22));
          parts.push(blob);
        }
        const geo = mergeGeoms(parts);
        const im = new THREE.InstancedMesh(geo, m.oakCanopy, spots.length);
        im.name = 'cigkv-park-undergrowth';
        const dummy = new THREE.Object3D();
        spots.forEach((p, i) => {
          dummy.position.set(p.x, 0, p.z);
          dummy.rotation.set(0, p.rot, 0);
          dummy.scale.set(p.s, p.s * (.8 + (i % 5) * .09), p.s);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
          im.setColorAt(i, new THREE.Color(p.tint * .92, p.tint, p.tint * .8));
        });
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = true; im.receiveShadow = true;
        im.userData.cullRadiusM = 80;
        im.userData.cloudCull = true;
        im.boundingSphere = new THREE.Sphere(new THREE.Vector3(park.cx, 1, park.cz), 118); // esfera real dos spots: fora do Parque culla (centro/spawn intactos)
        dressing.add(im);
        parkUndergrowthCount = spots.length;
        scene.userData.parkUndergrowthCount = parkUndergrowthCount;
      }
    }
  }

  // E2E Arukheea: dispara a travessia das ossadas forjadas (async; o
  // procedural segura a cena até cada GLB pousar — ou para sempre, se
  // o asset faltar). Registry expõe os slots p/ guarda/inspeção.
  if (ossadaSlots.length) applyOssadaGlbs(ossadaSlots);
  scene.userData.ossadaSlots = ossadaSlots;
  for (const slot of apacheSlots) applyForgedApache(slot);
  scene.userData.apacheSlots = apacheSlots;
  const registry = {
    ossadaSlots,
    apacheSlots,
    id: scenario.id,
    counts: placements.counts,
    animators,
    placements,
    footstepWetZones,
    group: dressing,
    sectorCoverCount,
    silhouettePieces,
    parkUndergrowthCount,
  };
  scene.userData.districtDressing = registry;
  return registry;
}
