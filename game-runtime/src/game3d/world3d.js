// Khaaos Run — Construção do mundo 3D (Khaoos Ville // CIGKV)
// Céu de crepúsculo vulcânico (paleta Mystic Chaos), luz direcional com sombras,
// terreno, estruturas do layout procedural, parede do anel, grama instanciada.
// Fase 4 — realismo PBR: normal maps procedurais, environment map, vegetação.
// Fase 6 — cenário nível "próximo do FreeFire": estradas com faixas e calçadas,
// fachadas detalhadas (portas/janelas/ACs/tubos/placas), props instanciados,
// copas com cor por instância e cordilheira de fundo. Zero assets externos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SeededRng } from '../shared/rng.js';
import { getWorldLayout } from './sim3d.js';
import { resolveScenario } from './scenarios.js';
import { linearScaleFor, arenaRingStartFor, arenaRingFloorFor } from './safeZone.js'; // Fase 12 — escala do mundo (névoa, sombras)
import { roadSegments, propPlacements, facadeDetails, trafficPlacements, naturalDressingPlacements, hasCanonicalRoads } from './detail3d.js';
import { buildTrafficVehicles } from './vehicles3d.js';
import { buildWorldMarks } from './worldmarks3d.js';
import { buildAmbientHazards } from './hazards3d.js'; // Passo 3 — hazards ambientes visíveis por mundo
import { buildDistrictDressing } from './districts3d.js'; // Fase 22 — cenários vivos
import { naturePlacements, natureCounts, floraCoverSpots } from './naturePlan.js'; // plano puro (colliders de tronco/pedra)
import { buildFauna } from './fauna3d.js'; // Task 65 — fauna canônica por mundo (dedo-duro/jacarés/tubarões)
import { buildGuildMascotPresence } from './guildMascotPresence3d.js'; // Mascotes Fatia 1 (flag ?mascots=1)
import { buildBarburhenGhostTown } from './barburhenGhostTown3d.js'; // cidade fantasma: chão modelado/flora/madeira podre
import { buildPriadusSwamp } from './priadusSwamp3d.js'; // Fase 12.2: pântano modelado de Priadus
import { buildInteriors, buildShellHost, mergeStaticMeshes } from './interiors3d.js'; // Fase 23 — interiores reais
import { buildTerrain, buildValeTerrainPatch, terrainHeightAt } from './terrain3d.js'; // Fase 23 — relevo do terreno
import { buildValeMirante } from './valeMirante3d.js'; // Vale+Mirante F1 — estrutura do alto
import { chunkPolicyFor } from './cull3d.js'; // Missão CIGKV E1 — política de chunking por mundo
import { mergeStaticCells } from './staticMerge3d.js'; // corte de draws — fusão estática por célula
import { buildLightShafts } from './lightshafts3d.js'; // Fase 24 — raios de luz pelas janelas
import { qualityTier, shadowFrustumFor } from './quality3d.js';
import { loadGltfModel, loadGltfLods, cloneModel } from './assets3d.js';
import { buildBarrelLodField, BARREL_LOD_BANDS } from './barrelLod3d.js'; // Forge3D barril: instancing + LOD por distância
import { NIGHT, nightSceneState } from './skyPhase.js';
import {
  concreteMaterial, metalMaterial, groundMaterial, asphaltMaterial,
  windowsTexture, crateTexture, grassBladeTexture, cloudTexture,
  roadMaterial, sidewalkMaterial, crosswalkTexture, barrelMaterial, wornPlazaMaterial,
  sandbagMaterial, palletMaterial, signTexture, canonicalSignTexture, mountainTexture, contactShadowTexture,
  biomeSurfaceProfile, weatheredFamily, weatheredTint, weatheredVariantIndex, scaleBoxUVs,
  trafficConeMaterial, surfaceGrainTexture,
} from './textures3d.js';
import { createLootMesh } from './entities3d.js';
// Fase 31 — vegetação de produção: árvores por arquétipo de mundo, arbustos
// em cluster, tufos de grama curvados e vento por shader (vegetation3d).
import {
  treeArchetypeFor, buildTreeField, buildBushField, buildNaturalDressingField,
  buildGrassFieldLOD, patchSway, tickVegetationWind,   // Fase 32 — grama com LOD
  grassOutdoorBake, applyOutdoorTint,                  // F36 — impostor outdoor (bake no terreno)
  bushShadowEntries,                                   // F38 — sombra de contato dos arbustos
  scrubShadowBand, patchInstanceAlpha,                 // F39 — banda de distância da sombra do scrub
  buildCarnivorousFlora,                               // Flora carnívora (Priadus)
  floraPresenceRoute, floraPresenceAt, floraOverdrawProxy, floraOverdrawVariant, // Ciclo presença Fase 0/1
} from './vegetation3d.js';
export { tickVegetationWind }; // re-export p/ o main3d (tick único do vento)
export { setTextureAnisotropy } from './textures3d.js'; // configurada após carregar o runtime de mundo
export { setFloraTextureTier } from './floraTextures3d.js'; // preset da flora (tamanho/aniso) idem

// ---------- F41 — PERFIS DE LUZ POR CENÁRIO (reconfiguração de parâmetros) ----------
// Antes: TODOS os cenários não-Barburhen recebiam a MESMA régua de luz quente
// (ternário inline) — céu de deserto iluminado igual a céu de noite gélida.
// Agora cada cenário tem um perfil físico-motivado: temperatura do sol, balanço
// hemisférico, fills frios/quentes, exposição ACES e intensidade do IBL — e o
// nightBase (skyPhase) captura o perfil automaticamente, então o anoitecer
// continua interpolando a partir do ponto de partida do próprio mundo.
// shadowNormalBias entra no lugar do "bias negativo puro": mata acne nas
// cápsulas curvas dos personagens sem peter-panning nas bases.
const BASELINE_CIGKV = Object.freeze({ // crepúsculo violeta (baseline histórica preservada)
  sunColor: '#ffc98f', sunIntensity: 2.35,
  hemiSky: '#8f74b4', hemiGround: '#4a3d2e', hemiIntensity: 1.18,
  fillColor: '#6a5aa0', fillIntensity: 0.72,
  backColor: '#a8885e', backIntensity: 0.55,
  exposure: 1.24, envIntensity: .45,
  shadowBias: -0.00028, shadowNormalBias: .018,
});
// Missão CIGKV Onda 1/A1 (decisão do Lucas, 2026-12-16): FIM DE TARDE
// DOURADO — supersede o dia claro da errata P1 (poças/lama seguem no chão).
// Auditoria mediu luz chapada: sol 2,6 contra hemisfério 1,25 + fill 0,6 +
// back 0,5 + IBL 0,5 → razão iluminado/sombra (orçamento de irradiância)
// (2,6+2,85)/2,85 ≈ 1,91:1, sombra só ~metade do iluminado (dia real: 3–4×).
// Rebalanceamento custo zero/negativo: sol quente e BAIXO (sunDir em
// scenarios.js, elevação ~22°) sobe p/ 3,7 e os fills caem — hemisfério
// azul-frio 0,70 (sombra azul complementar ao dourado), fill frio 0,25,
// back quente 0,30 (rim de contraluz: piso de legibilidade do operativo
// contra o sol, não iluminação de cena), IBL 0,35. Soma ambiente = 1,60 →
// razão (3,7+1,60)/1,60 ≈ 3,31:1 (shadowContrastRatio, pinado em teste).
// O piso foi calibrado na captura low em contraluz: com ambiente 1,44 a
// face em sombra lia quase preta — legibilidade competitiva manda.
// Exposição 1,26→1,22: segura o highlight do sol forte no ACES sem apagar
// o piso de sombra (fill+back+hemi+IBL = 1,60 × 1,22) e mantém a ordem de
// exposição entre mundos (Priadus 1,16 < CIGKV < Ckesalth 1,28).
// normalBias .018→.024: sol rasante gera acne no chão em ângulo de
// pastoreio; o deslocamento extra (~6 mm) não descola sombra de prop.
const GOLDEN_HOUR_CIGKV = Object.freeze({
  sunColor: '#ffb066', sunIntensity: 3.7,
  hemiSky: '#7d94b8', hemiGround: '#6e5638', hemiIntensity: 0.7,
  fillColor: '#8fa8c8', fillIntensity: 0.25,
  backColor: '#ffc38a', backIntensity: 0.3,
  exposure: 1.22, envIntensity: .35,
  shadowBias: -0.00028, shadowNormalBias: .024,
});
export const LIGHTING_PROFILES = Object.freeze({
  CIGKV: GOLDEN_HOUR_CIGKV, // fim de tarde dourado (Lucas, 2026-12-16; poças/lama da errata P1 seguem)
  default: BASELINE_CIGKV,   // desconhecidos herdam a baseline violeta
  Barburhen: Object.freeze({ // Fase 3 (P1.2) — fim de manhã nublada, sol
    // difuso FRIO, exposição levemente subexposta ("a luz é fria e doente;
    // o musgo é a única coisa viva"). Substitui o "golden hour urbano"
    // (sol âmbar '#f0c7a2', exposição 1.18) — que contradizia a bíblia e
    // fazia Barburhen ler como fim de tarde quente (auditoria F2.2).
    sunColor: '#e6ede8', sunIntensity: 1.8,
    hemiSky: '#9fb3a8', hemiGround: '#5c6b66', hemiIntensity: 1.05,
    fillColor: '#7d938a', fillIntensity: 0.55,
    backColor: '#8a9a90', backIntensity: 0.4,
    exposure: 1.08, envIntensity: .45,
    shadowBias: -0.00022, shadowNormalBias: .022,
  }),
  Priadus: Object.freeze({ // dossel fechado com contraste medido — sol frio e baixo, feixes rasantes
    // Fase 4a — PISO DE LUZ EM 1ª PESSOA preservado: hemiGround '#3e4a38'
    // (rebatida de musgo, NUNCA '#2c3138' quase preto) e exposição 1.16
    // (o mundo continua o mais escuro: 1.16 < CIGKV 1.22 < Ckesalth 1.28).
    // PRIADUS REALISMO: luz difusa de dossel fechado — sol pálido filtrado,
    // céu cinza-esverdeado da névoa, rebatida de musgo escuro.
    //
    // Missão Priadus A1 (2026-12-28, referência de qualidade CIGKV Onda 1/A1):
    // a auditoria mediu a razão iluminado/sombra de TODOS os mundos e Priadus
    // era o mais CHAPADO do jogo — sol 2,0 contra ambiente 2,82 (hemi 1,25 +
    // fill 0,7 + back 0,45 + IBL 0,42) ≈ 1,71:1, pior que o 1,91:1 que o
    // próprio CIGKV tinha antes do rebalanceamento (Onda 1/A1). O quadro lia
    // "selva escura pintada de cinza": sem separação luz/sombra, sem feixe,
    // sem direção — a mesma cobrança do Lucas que motivou a A1 do CIGKV.
    // Rebalanceamento CUSTO ZERO (nenhuma luz nova, nenhum passe): o sol de
    // dossel sobe 2,0→3,4 (feixes rasantes de 16° atravessam a copa — sunDir
    // canônico em scenarios.js, o 4º mundo com direção própria) e o ambiente
    // cai 2,82→2,03 (hemi 1,25→0,85, fill 0,7→0,45, back 0,45→0,35, IBL
    // 0,42→0,38) → razão (3,4+2,03)/2,03 ≈ 2,67:1 (shadowContrastRatio,
    // pinado em test/priadus-luz-dossel.test.js). Um dossel é mais suave que
    // o fim de tarde aberto do CIGKV (3,31:1) e muito acima do chapado.
    // Piso de legibilidade em contraluz: ambiente 2,03 × exposição 1,16 =
    // 2,36 > piso do CIGKV A1 (1,60×1,22=1,95) — a sombra nunca vira preto
    // (lição Fase 4a preservada bit a bit).
    // normalBias .02→.024: sol rasante gera acne no chão em ângulo de
    // pastoreio (mesma receita da A1; ~6 mm não descola sombra de prop).
    sunColor: '#d9e4c8', sunIntensity: 3.4,
    hemiSky: '#8b9a8a', hemiGround: '#3e4a38', hemiIntensity: 0.85,
    fillColor: '#5a6e5e', fillIntensity: 0.45,
    backColor: '#8a7a5e', backIntensity: 0.35,
    exposure: 1.16, envIntensity: .38,
    shadowBias: -0.00022, shadowNormalBias: .024,
  }),
  Ckesalth: Object.freeze({ // P1.4: meio-dia claro — sol branco, rebatida areia quente, sem banho laranja de entardecer
    sunColor: '#fff8ed', sunIntensity: 2.45,
    hemiSky: '#d9ded9', hemiGround: '#82765e', hemiIntensity: 1.12,
    fillColor: '#bca47d', fillIntensity: 0.48,
    backColor: '#e5d5b5', backIntensity: 0.42,
    exposure: 1.28, envIntensity: .5,
    shadowBias: -0.00022, shadowNormalBias: .02,
  }),
  Arukheea: Object.freeze({ // Lucas 2026-12-24: PRAIA de céu azul e areia clara (supersede o porto cinza da Fase 5) — sol alto branco-azulado, hemisfério de céu azul, rebatida de areia clara
    sunColor: '#fff3e0', sunIntensity: 2.6,
    hemiSky: '#8fc3e8', hemiGround: '#d8c49a', hemiIntensity: 1.15,
    fillColor: '#a8c8e0', fillIntensity: .55,
    backColor: '#e8d8b0', backIntensity: .5,
    exposure: 1.22, envIntensity: .5,
    shadowBias: -0.00022, shadowNormalBias: .02,
  }),
});

// Perfil puro e determinístico: cenário conhecido → perfil próprio;
// desconhecido/alias futuro → baseline violeta (nunca explode).
export function lightingProfile(scenarioId = '') {
  return LIGHTING_PROFILES[scenarioId] ?? LIGHTING_PROFILES.default;
}

// Razão iluminado/sombra do orçamento de irradiância do perfil: a face
// iluminada recebe sol + toda a luz ambiente (hemisfério+fill+back+IBL);
// a face em sombra recebe só o ambiente. É o teto físico do contraste de
// sombra antes do ACES (que comprime) — a auditoria CIGKV mediu ~1,91:1
// (chapado); o alvo de fim de tarde é ≥3:1 sem zerar o piso de legibilidade.
export function shadowContrastRatio(lp) {
  const ambient = lp.hemiIntensity + lp.fillIntensity + lp.backIntensity + lp.envIntensity;
  return (lp.sunIntensity + ambient) / ambient;
}

// ---------- ATMOSFERA CANÔNICA POR MUNDO (realismo PhD) ----------
// Auditoria P0 item 1: "mesma névoa, mesma luz, mesma LUT nos 5 mundos".
// Os perfis de luz (F41) diferenciaram sol/hemisfério/exposição, mas o CÉU
// seguia com halo/disco solares laranja fixos no shader, nuvens rosa-crepúsculo
// ('#d8b8a8') em todos os mundos, estrelas visíveis de dia e a MESMA
// densidade de névoa (0,0026) para selva de esporos, deserto de fumaça tóxica
// e porto encoberto. Este perfil fecha a assinatura atmosférica de cada
// mundo a partir do cânone (P1 + errata), custo zero de frame (uniforms):
//   CIGKV     fim de tarde dourado (Lucas 2026-12-16): halo quente do sol baixo, nuvem dourada,
//             ZERO estrela de dia;
//   Barburhen chuva ácida: halo verde-doente abafado, nuvem verde-cinza,
//             névoa mais densa do jogo (0,0036, pinado Fase 3);
//   Priadus   neblina de esporos: halo frio violeta-azulado, névoa densa
//             (0,0034) MAS com piso de visibilidade — a 100 m o FogExp2
//             cobre ~11%, nunca a tela preta do fog antigo;
//   Ckesalth  meio-dia deserto: disco solar branco, halo discreto, nuvem fina
//             de poeira e névoa quente clara (0,0029); fogo mantém o laranja;
//   Arukheea  praia de céu azul (Lucas 2026-12-24): halo de sol de dia,
//             nuvem cinza fechada e opaca, névoa marinha 0,0031 — sem o
//             pôr-do-sol laranja que contradizia a referência.
export const ATMOSPHERE_PROFILES = Object.freeze({
  CIGKV: Object.freeze({
    // Fim de tarde dourado (Onda 1/A1): névoa quente mais presente —
    // base 0,0026→0,0038 (efetiva 0,0038/√5 ≈ 0,00170 no 5×: ~11% a
    // 200 m, ~34% na borda de 380 m) p/ perspectiva aérea dissolver o
    // horizonte em vez do corte duro de maquete; combate a 30 m segue
    // limpo (~0,3%). Halo/disco quentes do sol baixo, nuvem tingida de
    // dourado e menos opaca, zero estrela (é fim de tarde, não noite).
    fogDensity: 0.0038, sunHaloColor: '#ffb066', sunHaloStrength: 1.15,
    sunDiscColor: '#ffe3b0', sunDiscStrength: 3.4,
    cloudColor: '#f7d9b8', cloudOpacity: .62, starVisibility: 0,
  }),
  Barburhen: Object.freeze({
    fogDensity: 0.0036, sunHaloColor: '#aebfae', sunHaloStrength: .35,
    sunDiscColor: '#e8f0e6', sunDiscStrength: 1.2,
    cloudColor: '#9aa79c', cloudOpacity: .9, starVisibility: 0,
  }),
  Priadus: Object.freeze({
    fogDensity: 0.0052, sunHaloColor: '#8fa3cc', sunHaloStrength: .5, // PRIADUS REALISMO: névoa com profundidade no 5×
    // Priadus A1: disco sobe 1,6→2,0 — coerente com o sol de dossel 3,4
    // (o disco pálido atravessa a copa junto com os feixes; segue longe do
    // âmbar máximo de Ckesalth 3,2 e do dourado do CIGKV 3,4).
    sunDiscColor: '#dfe8ff', sunDiscStrength: 2.0,
    cloudColor: '#5d6f63', cloudOpacity: .92, starVisibility: .35,
  }),
  Ckesalth: Object.freeze({
    fogDensity: 0.0029, sunHaloColor: '#fff0d2', sunHaloStrength: .78,
    sunDiscColor: '#fff9e8', sunDiscStrength: 2.6,
    cloudColor: '#f1e7d2', cloudOpacity: .55, starVisibility: 0,
  }),
  Arukheea: Object.freeze({ // praia azul (Lucas 2026-12-24): halo de sol de dia, nuvem branca fina, névoa marinha leve
    fogDensity: 0.0022, sunHaloColor: '#ffe9c4', sunHaloStrength: .9,
    sunDiscColor: '#fff6e0', sunDiscStrength: 2.6,
    cloudColor: '#ffffff', cloudOpacity: .5, starVisibility: 0,
  }),
  // Desconhecidos: baseline histórica do shader (halo laranja de crepúsculo).
  default: Object.freeze({
    fogDensity: 0.0026, sunHaloColor: '#ff9e4d', sunHaloStrength: 1.35,
    sunDiscColor: '#ffd999', sunDiscStrength: 3.2,
    cloudColor: '#d8b8a8', cloudOpacity: .85, starVisibility: .5,
  }),
});

export function atmosphereProfile(scenarioId = '') {
  return ATMOSPHERE_PROFILES[scenarioId] ?? ATMOSPHERE_PROFILES.default;
}

// ---------- céu ----------
function createSky(scenario) {
  const geo = new THREE.SphereGeometry(900, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(scenario.sky.top) },
      mid: { value: new THREE.Color(scenario.sky.mid) },
      horizon: { value: new THREE.Color(scenario.sky.horizon) },
      // O sunDir vem do cenário (CIGKV: sol baixo dourado de fim de
      // tarde); mundos sem sunDir mantêm o padrão histórico (-.55, .18, -.82).
      sunDir: { value: new THREE.Vector3(scenario.sunDir?.x ?? -.55, scenario.sunDir?.y ?? .18, scenario.sunDir?.z ?? -.82).normalize() },
      // FIX "mundo vermelho" (parte 3 — causa raiz): abaixo do horizonte o domo
      // era 100% `horizon` (laranja vivo). No paraquedas (135 m), o chão só
      // cobre 440×440 m — todo o "vazio" fora dele mostrava o interior do domo
      // LARANJA: o mapa inteiro ficava vermelho do alto. O shader agora decai
      // para o fogColor abaixo do horizonte (leitura de solo distante na névoa,
      // como em qualquer BR). Uniform sincronizado no applyNightness.
      fogColor: { value: new THREE.Color(scenario.fogColor) },
      // Atmosfera canônica por mundo: halo/disco/estrelas do perfil do
      // cenário (antes: laranja fixo + estrela de dia em todos os mundos).
      sunHalo: { value: new THREE.Color(atmosphereProfile(scenario.id).sunHaloColor) },
      sunHaloStrength: { value: atmosphereProfile(scenario.id).sunHaloStrength },
      sunDisc: { value: new THREE.Color(atmosphereProfile(scenario.id).sunDiscColor) },
      sunDiscStrength: { value: atmosphereProfile(scenario.id).sunDiscStrength },
      starVisibility: { value: atmosphereProfile(scenario.id).starVisibility },
      // Fase 8 — céu dinâmico: cada pulso do Ring aprofunda a noite
      night: { value: 0 },
      nTop: { value: new THREE.Color(NIGHT.skyTop) },
      nMid: { value: new THREE.Color(NIGHT.skyMid) },
      nHorizon: { value: new THREE.Color(NIGHT.skyHorizon) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top, mid, horizon, sunDir, fogColor, sunHalo, sunDisc;
      uniform float sunHaloStrength, sunDiscStrength, starVisibility;
      uniform float night;
      uniform vec3 nTop, nMid, nHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.05, 1.0);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        col = mix(col, top, smoothstep(0.25, 0.85, h));
        // Fase 8 — mistura para a paleta noturna por banda (horizonte→meio→zênite)
        vec3 ncol = mix(nHorizon, nMid, smoothstep(0.0, 0.28, h));
        ncol = mix(ncol, nTop, smoothstep(0.25, 0.85, h));
        col = mix(col, ncol, night);
        // FIX "mundo vermelho": abaixo do horizonte decai p/ o fog do cenário
        // (escuro, dessaturado) — o "vazio" fora do chão lê como solo na névoa.
        float under = smoothstep(0.0, -0.22, vDir.y);
        vec3 below = fogColor * mix(.9, .25, night);
        col = mix(col, below, under);
        float sun = max(dot(normalize(vDir), sunDir), 0.0);
        col += sunHalo * pow(sun, 22.0) * sunHaloStrength * (1.0 - night * 0.88);   // halo do mundo, cede à noite
        col += sunDisc * pow(sun, 380.0) * sunDiscStrength * (1.0 - night * 0.86);   // disco do mundo vira "lua"
        // estrelas — ganham peso com a noite
        vec3 sd = normalize(vDir) * 220.0;
        float star = step(0.9985, fract(sin(dot(floor(sd), vec3(12.9898, 78.233, 45.164))) * 43758.5453));
        col += vec3(.9) * star * smoothstep(0.35, 0.9, h) * mix(starVisibility, 1.7, night);
        gl_FragColor = vec4(col, 1.0);
        // Onda 1/A1 — céu no MESMO pipeline de cor do resto da cena: sem
        // estes chunks o ShaderMaterial ignorava ACES/exposição e a
        // conversão sRGB, então o céu mudava de cor entre tiers (low
        // direto vs medium/high com composer+OutputPass). Com os chunks,
        // no render direto eles aplicam ACES+sRGB; dentro do composer
        // viram no-op (render target) e quem aplica é o OutputPass —
        // céu idêntico nos três tiers, custo zero.
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------- parede do anel (zona segura) — Fase 61: VISUAL DO CENÁRIO ----------
// FIX visual (regressão "mundo vermelho"): o ShaderMaterial da parede NÃO
// participa do FogExp2 da cena — no Ring de 800 m a parede ficava visível a
// 800 m como uma cortina vermelha nítida dominando o céu durante a QUEDA
// LIVRE. O shader agora replica o FogExp2 do renderer (mesma fórmula
// 1-exp(-(d·density)²)): a parede some na névoa quando distante e volta a
// aparecer quando o Ring encolhe. uniforms de fog são sincronizados a cada
// frame no updateRing (acompanham applyNightness).
//
// Task 64 — SAFE ZONE TEMÁTICA POR CENÁRIO (fim do "círculo de linhas
// amarelas" genérico; supersede o estilo F61 mantido abaixo como metadado):
// a parede materializa o HAZARD CANÔNICO de cada mundo
// (README "Ontologia dos Mundos" / WORLDS_CANONICAL_SUMMARY):
//   CIGKV     — ARAME FARPADO : cerco de concertina metálica no chão
//               (veredito Lucas 2026-12-30: campo ciano lia "risquinhos
//               azuis dançando no ar", Roblox/amador — fora)
//   Barburhen — CHUVA ÁCIDA   : cortina de azedume VERDE com veios caindo
//               (W1 "Água da Morte")
//   Priadus   — NÉVOA DE ESPOROS: murmúrio verde-escuro orgânico à deriva
//               (W2 "Emboscada Verde")
//   Ckesalth  — FUMAÇA TÓXICA : parede escura densa turvando (W3 "Assassino
//               Silencioso")
//   Arukheea  — TSUNAMI       : lâmina d'água TEAL com cristas subindo e
//               espuma na borda superior (W4 "Tsunami")
export const RING_WALL_THEMES = Object.freeze({
  CIGKV: Object.freeze({ mode: 'barbed', a: '#9aa1a8', b: '#2c3034', glow: '#e8eef2', fall: 0, bands: 0, density: 1 }), // aço galvanizado, sem animação
  Barburhen: Object.freeze({ mode: 'rain', a: '#79c93c', b: '#1e3c10', glow: '#b6ff5e', fall: 2.2, bands: 9, density: .6 }),
  Priadus: Object.freeze({ mode: 'fog', a: '#5a7a20', b: '#141f0c', glow: '#87b04a', fall: .12, bands: 2, density: .72 }),
  Ckesalth: Object.freeze({ mode: 'smoke', a: '#4a443a', b: '#100d09', glow: '#8a7a58', fall: -.55, bands: 4, density: .8 }),
  Arukheea: Object.freeze({ mode: 'wave', a: '#2f93a8', b: '#06222e', glow: '#c8f6ff', fall: .9, bands: 5, density: .95 }), // E2E: tsunami denso/inegável
});

export function ringWallTheme(scenarioId) {
  return RING_WALL_THEMES[scenarioId] ?? RING_WALL_THEMES.CIGKV;
}

// Safe Zone cercada pelo Tsunami (Lucas 2026-12-24: "a Safe Zone cercada
// pelo Tsunami ... com ondas cada vez mais próximas ... cada vez
// maiores"): a parede-onda de Arukheea CRESCE conforme o anel fecha —
// altura, densidade e espuma sobem com o progresso raio inicial→piso.
// Outros mundos: escala 1 (parede como sempre). Puro/testável.
export function tsunamiSurge(scenarioId, radius) {
  if (scenarioId !== 'Arukheea') return Object.freeze({ progress: 0, heightScale: 1, densityScale: 1, foamScale: 1 });
  const start = arenaRingStartFor('Arukheea');
  const floor = arenaRingFloorFor('Arukheea');
  const progress = Math.max(0, Math.min(1, (start - (Number(radius) || start)) / Math.max(1, start - floor)));
  const eased = progress * progress * (3 - 2 * progress);
  return Object.freeze({
    progress,
    heightScale: 1 + eased * 1.9,    // onda final ~2,9× a inicial (E2E: parede de água, não véu)
    densityScale: 1 + eased * 1.1,   // água mais densa/opaca ao fechar
    foamScale: 1 + eased * 2.2,      // crista de espuma cada vez maior
  });
}

// Fase 61 — paleta/estilo por mundo (metadado de leitura; o shader roda no
// tema canônico do Task 64). Mantido para compatibilidade de consumo.
export const RING_WALL_STYLES = Object.freeze({
  CIGKV: Object.freeze({ color: '#9aa1a8', color2: '#2c3034', opacity: .96, grid: 0, streak: 0, crest: 0, bands: 0, flow: 0 }), // concertina de aço, estática
  Barburhen: Object.freeze({ color: '#8aff3d', color2: '#3f6212', opacity: .8, grid: .25, streak: 1, crest: 0, bands: .2, flow: 1.15 }),
  Priadus: Object.freeze({ color: '#4d7c2a', color2: '#1a2e12', opacity: .85, grid: 0, streak: 0, crest: 0, bands: .5, flow: .1 }),
  Ckesalth: Object.freeze({ color: '#4a4238', color2: '#b45309', opacity: .9, grid: 0, streak: 0, crest: 0, bands: .62, flow: .14 }),
  Arukheea: Object.freeze({ color: '#2a9d9f', color2: '#a5f3fc', opacity: .95, grid: 0, streak: 0, crest: 1, bands: .28, flow: .3 }), // E2E: opacidade de parede d'água
});
export function ringWallStyle(scenarioId) {
  const key = String(scenarioId ?? 'CIGKV');
  return RING_WALL_STYLES[key] ?? RING_WALL_STYLES.CIGKV;
}

export function createRingWall(scenarioId = 'CIGKV') {
  const theme = ringWallTheme(scenarioId);
  const st = ringWallStyle(scenarioId); // metadado F61 exposto em userData
  const group = new THREE.Group();
  const barbed = theme.mode === 'barbed';
  const wallHeight = barbed ? 2.6 : 34; // cerca real no chão, não cortina no céu
  const mk = (radius, opacity, colorKey) => {
    const geo = new THREE.CylinderGeometry(radius, radius, wallHeight, barbed ? 192 : 96, 1, true);
    const mat = new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false,
      uniforms: {
        time: { value: 0 },
        colorA: { value: new THREE.Color(theme.a) },
        colorB: { value: new THREE.Color(theme.b) },
        glow: { value: new THREE.Color(theme.glow) },
        fall: { value: theme.fall },
        bands: { value: theme.bands },
        mode: { value: { energy: 0, rain: 1, fog: 2, smoke: 3, wave: 4, barbed: 5 }[theme.mode] ?? 0 },
        ringRadius: { value: 400 }, wallHeight: { value: wallHeight },
        density: { value: theme.density * (colorKey === 'glow' ? .55 : 1) },
        surge: { value: 0 },
        opacity: { value: opacity },
        fogColor: { value: new THREE.Color('#57382f') }, fogDensity: { value: 0.0035 },
      },
      vertexShader: `
        uniform float time; uniform int mode; uniform float surge;
        varying vec2 vUv; varying vec3 vPos; varying float vDepth;
        void main() { vUv = uv; vPos = position;
          vec3 p = position;
          if (mode == 4) {
            // TSUNAMI: a crista avança p/ dentro (raio local 1 = anel) e
            // ondula ao longo do perímetro — silhueta de onda quebrando,
            // nunca cilindro liso. Amplitude em fração do raio do anel.
            float crestBand = smoothstep(.5, 1.0, uv.y);
            float swell = .5 + .5 * sin(uv.x * 150.8 + time * 2.1 + sin(uv.x * 37.7 - time * .9) * 1.6);
            float push = crestBand * (.004 + swell * .01) * (1.0 + surge * 1.6);
            p.xz *= 1.0 - push;
            p.y += crestBand * swell * (1.2 + surge * 2.4); // crista sobe irregular
          }
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition; }`,
      fragmentShader: `
        uniform float time; uniform float fall; uniform float bands; uniform int mode;
        uniform vec3 colorA; uniform vec3 colorB; uniform vec3 glow;
        uniform float density; uniform float opacity; uniform float surge;
        uniform vec3 fogColor; uniform float fogDensity; uniform float ringRadius; uniform float wallHeight;
        varying vec2 vUv; varying vec3 vPos; varying float vDepth;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float edgeTop = smoothstep(1.0, .82, vUv.y);
          float edgeBottom = smoothstep(0.0, .14, vUv.y);
          float edge = edgeTop * edgeBottom;
          float body = 0.0;   // padrão do hazard corrente
          float crest = 0.0;  // brilho de borda (espuma/onda/varredura)
          float shadowM = 0.0; float steel = 0.0; // concertina: sombra no chão + tom do aço
          if (mode == 5) edge = 1.0; // cerca não desvanece nas bordas
          if (mode == 1) {
            // CHUVA ÁCIDA: veios FINOS caindo (veredito Lucas 2026-12-21:
            // "quadrados verdes" — colunas de 220 com step + bandas fract
            // desenhavam retângulos sólidos no céu perto da borda).
            // Veio em METROS de arco (raio real via modelMatrix): largura
            // ~0,35 m com perfil suave, cabeça/cauda macias, sem aresta dura.
            float ringR = 400.0; // modelMatrix não existe no fragment (quebrava o shader inteiro = parede invisível)
            float arc = vUv.x * 6.28318 * max(ringR, 1.0);
            float colW = .35;
            float col = floor(arc / colW);
            float sp = hash(vec2(col, 7.0));
            float inCol = fract(arc / colW);
            float vein = smoothstep(.0, .38, inCol) * smoothstep(1.0, .62, inCol);
            float fallPos = fract(vUv.y * 9.0 - time * fall * .55 - sp * 7.0);
            float streak = smoothstep(.0, .22, fallPos) * smoothstep(.78, .38, fallPos);
            float alive = smoothstep(.38, .62, sp);
            body = vein * streak * alive * .34;
            float col2 = floor(arc / .13);
            float sp2 = hash(vec2(col2, 19.0));
            float inCol2 = fract(arc / .13);
            float vein2 = smoothstep(.0, .4, inCol2) * smoothstep(1.0, .6, inCol2);
            float fall2 = fract(vUv.y * 15.0 - time * fall * .9 - sp2 * 11.0);
            body += vein2 * smoothstep(.0, .18, fall2) * smoothstep(.62, .3, fall2)
              * smoothstep(.55, .8, sp2) * .16;
          } else if (mode == 2) {
            // NÉVOA DE ESPOROS: manchas orgânicas à deriva (duas camadas dessintonizadas)
            float m1 = sin(vUv.x * 18.0 + time * fall * 2.0) * sin(vUv.y * 9.0 - time * .5);
            float m2 = sin(vUv.x * 31.0 - time * fall * 3.1) * sin(vUv.y * 14.0 + time * .7);
            body = smoothstep(.1, .9, .5 + .5 * m1) * .5 + smoothstep(.3, .95, .5 + .5 * m2) * .3;
          } else if (mode == 3) {
            // FUMAÇA TÓXICA: rolagem densa e abafada (camadas em contracorrente)
            float s1 = smoothstep(.2, .8, .5 + .5 * sin(vUv.y * 7.0 - time * fall * 1.4 + sin(vUv.x * 12.0) * .8));
            float s2 = smoothstep(.3, .9, .5 + .5 * sin(vUv.x * 9.0 + time * fall + sin(vUv.y * 5.0) * 1.1));
            body = max(s1, s2) * .75;
          } else if (mode == 4) {
            // TSUNAMI (Lucas 2026-12-24): ondas cada vez mais próximas e
            // maiores ao fechar — surge (0→1) aperta as bandas, sobe a
            // crista de espuma e engrossa o corpo d'água.
            float waveFreq = bands * (.35 + surge * .55);
            float w = fract(vUv.y * waveFreq + time * fall * (.25 + surge * .45) + sin(vUv.x * 14.0 + time * .8) * .06);
            // E2E (Lucas: tsunami VISÍVEL fechando a Safe Zone): corpo de
            // água SÓLIDO na metade baixa — parede, não véu translúcido —
            // com bandas de correnteza subindo por cima.
            float column = 1.0 - smoothstep(.42 + surge * .3, .97, vUv.y);
            body = max(column * (.82 + surge * .18),
                       smoothstep(.08, .92, 1.0 - abs(w * 2.0 - 1.0)) * (.6 + surge * .4));
            // espuma escorrendo pela face da onda (estrias verticais vivas)
            float foamRun = smoothstep(.55, .95, .5 + .5 * sin(vUv.x * 260.0 + sin(vUv.y * 22.0 - time * 2.6) * 2.2))
              * smoothstep(.15, .75, vUv.y) * (.25 + surge * .45);
            crest += foamRun;
            float crestY = .82 + surge * .12 + sin(vUv.x * 24.0 + time * (1.6 + surge)) * (.02 + surge * .035);
            crest += smoothstep(.055 + surge * .06, .0, abs(vUv.y - crestY)) * (0.75 + .25 * sin(vUv.x * 40.0 - time * 3.0)) * (1.25 + surge * 2.0);
            crest += smoothstep(.035, .0, abs(vUv.y - (crestY - .16 - surge * .08))) * (.35 + surge * .8); // segunda crista
            crest += smoothstep(.025, .0, abs(vUv.y - (crestY - .34 - surge * .1))) * surge * .55; // terceira ao fechar
          } else if (mode == 5) {
            // CONCERTINA CIGKV (Lucas 2026-12-30): espiral de aço com farpas
            // sobre postes, no chão, estática — nada de linha azul dançando.
            // Tudo em METROS de arco (ringRadius real via uniform do main):
            // poste a cada 3 m, espirais de ~0,9 m, farpas nas interseções.
            float arc = vUv.x * 6.28318 * max(ringRadius, 1.0);
            float yM = vUv.y * wallHeight;
            // postes de aço escuro (perfil em T lê pela sombra lateral)
            float postCell = fract(arc / 3.0);
            float postD = abs(postCell - .5) * 3.0;
            float post = smoothstep(.075, .045, postD) * smoothstep(2.62, 2.5, yM);
            float postShade = smoothstep(.075, .0, postD - .03) * step(0.0, postCell - .5);
            // braço inclinado do topo (cerca militar: arame pende p/ fora)
            float arm = smoothstep(.05, .02, abs(yM - (2.28 + .3 * smoothstep(.12, .0, postD)))) * smoothstep(.16, .05, postD);
            // espirais concertina: 4 voltas empilhadas, festão senoidal em arco
            float coil = 0.0; float coilShade = 0.0;
            for (int i = 0; i < 4; i++) {
              float rowY = .42 + float(i) * .58;
              float festoon = rowY + .26 * sin(arc * 6.9813 + float(i) * 1.7);
              float d = abs(yM - festoon);
              coil = max(coil, smoothstep(.035, .012, d));
              coilShade = max(coilShade, smoothstep(.035, .0, d) * (.5 + .5 * cos(arc * 6.9813 + float(i) * 1.7)));
            }
            // fios diagonais cruzados entre voltas (losango da concertina)
            float diag1 = abs(fract((arc + yM * 1.35) / .58) - .5) * .58;
            float diag2 = abs(fract((arc - yM * 1.35) / .58) - .5) * .58;
            float diag = max(smoothstep(.022, .008, diag1), smoothstep(.022, .008, diag2))
              * smoothstep(.18, .4, yM) * smoothstep(2.45, 2.25, yM);
            // farpas: cruzinhas claras nas interseções da malha
            vec2 barbCell = vec2(fract(arc / .29) - .5, fract(yM / .29) - .5) * .29;
            float barb = smoothstep(.05, .015, min(abs(barbCell.x + barbCell.y), abs(barbCell.x - barbCell.y)))
              * smoothstep(.09, .03, length(barbCell)) * smoothstep(.25, .45, yM) * smoothstep(2.4, 2.2, yM);
            // fio liso de amarração no topo e na base
            float tie = max(smoothstep(.02, .008, abs(yM - 2.42)), smoothstep(.02, .008, abs(yM - .22)));
            body = max(max(post, arm), max(max(coil, diag * .85), max(barb, tie)));
            steel = clamp(coilShade * .8 + diag * .35 + barb * .9 - postShade * .7 - post * .25, 0.0, 1.0);
            crest = barb * .55 + coilShade * coil * .3; // brilho do aço, parado
            // sombra de contato: faixa escura no pé + sombra projetada dos postes
            shadowM = smoothstep(.3, .02, yM) * .8
              + smoothstep(.16, .02, abs(postD - .22 - yM * .12)) * smoothstep(.5, .05, yM) * .5;
          } else {
            // PULSO KHAAOS: campo de energia com varredura vertical e grade sutil
            float scan = smoothstep(.04, .0, abs(fract(vUv.y * 2.0 - time * fall) - .5) - .02);
            float grid = step(.975, fract(vUv.x * 70.0)) + step(.96, fract(vUv.y * 18.0 - time * .18));
            body = scan * .5 + grid * .12;
          }
          float a = (0.16 + body * density * 1.25) * edge * opacity + crest * .8 * edge;
          if (mode == 5) {
            // vazado de verdade: só fio/poste/farpa têm alpha — mira e vista
            // atravessam os vãos; sombra só no pé da cerca.
            a = max(body * .97, shadowM * .32) * opacity;
            if (a < .02) discard;
          }
          if (mode == 4) {
            // parede d'água inegável: piso de alpha alto em toda a coluna,
            // crista praticamente opaca de espuma branca-azulada
            a = max(a, (.62 + surge * .3) * edge * opacity);
            a = clamp(a + crest * .55 * edge, 0.0, 1.0);
          }
          float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
          if (mode == 4) fogFactor *= .45; // tsunami se anuncia de longe (sem o véu vermelho do fix F61)
          vec3 col = mix(mix(colorB, colorA, body), fogColor, clamp(fogFactor, 0.0, 1.0));
          if (mode == 5) col = mix(mix(colorB, colorA, steel), fogColor, clamp(fogFactor, 0.0, 1.0));
          col += glow * crest * (1.0 - fogFactor);
          gl_FragColor = vec4(col, a * (1.0 - clamp(fogFactor, 0.0, 1.0)));
        }`,
    });
    return new THREE.Mesh(geo, mat);
  };
  const wave = theme.mode === 'wave';
  const inner = mk(1, wave ? .96 : barbed ? .97 : .7, 'inner'); // E2E: tsunami quase opaco
  if (barbed) {
    group.add(inner); // cerca é uma só: sem halo duplicando o fio
    group.userData.uniforms = [inner.material.uniforms];
    group.userData.groundFence = true; // main pousa a cerca no chão (y=altura/2)
    group.userData.fenceHeight = wallHeight;
  } else {
    const outer = mk(1.004, wave ? .55 : .3, 'glow');
    group.add(inner, outer);
    group.userData.uniforms = [inner.material.uniforms, outer.material.uniforms];
  }
  group.userData.ringWallTheme = theme;
  group.userData.style = st; // F61 — metadado de estilo (leitura/debug)
  group.userData.scenarioId = String(scenarioId);
  return group;
}

// ---------- Fase 8/16 — tráfego urbano estático (carros/vans no padrão do jogo) ----------
// Fase 16 (P0): a silhueta dos veículos foi reconstruída em vehicles3d.js
// (casco + capô + greenhouse em prisma + rodas cilíndricas + luzes); as
// placements continuam EXATAMENTE as mesmas (posições/yaw/cor — zero gameplay).
function buildTraffic(scene, layout, q) {
  const traffic = trafficPlacements(layout, { density: q.trafficFactor ?? 1 });
  if (!traffic.length) return;
  scene.userData.trafficPlacements = traffic; // registro p/ inspeção e2e
  scene.userData.trafficStats = buildTrafficVehicles(scene, traffic);
  // sombras de contato sob os veículos (blobs retangulares aproximados)
  buildContactShadows(scene, traffic.map((t) => ({
    x: t.x, z: t.z, rot: t.rot, size: t.type === 'van' ? 3.4 : 2.8,
  })));
}

// ---------- Fase 58 — material da praça central fiel ao cânon do mundo ----------
// Urbanos (CIGKV/Barburhen): asfalto — a praça é o coração viário da cidade.
// Natureza (Priadus/Ckesalth/Arukheea): clareira com a textura de solo F49 do
// próprio bioma (musgo·pântano / areia de refinaria / rocha costeira) — nenhuma
// mancha de asfalto onde o README não descreve cidade. O material carrega
// userData.surfaceTag para inspeção e2e/testes ('asphalt-plaza'|'biome-ground').
export function centralPlazaMaterial(scenarioId) {
  if (hasCanonicalRoads(scenarioId)) {
    // CIGKV REALISMO: praça de campo militar gasto (rachadura/lama) — o
    // asfalto limpo lia como disco de maquete em dia claro. B1: material
    // próprio SEM pintura de faixa (antes: clone da textura da estrada em
    // repeat 7×7 = grade de faixas no disco). A1 (auditoria 2026-12-18,
    // pose 02): repeat 7 no Ø68 m = tile de 9,7 m e remendo de até 2,6 m
    // lia ladrilho gigante borrado sob a câmera; repeat 12 → tile 5,7 m,
    // texel/m 45,2 (gate 25–50) + quebra macro no material.
    const m = scenarioId === 'CIGKV'
      ? wornPlazaMaterial(12)
      : asphaltMaterial(8, scenarioId);
    if (scenarioId === 'CIGKV') {
      m.roughness = biomeSurfaceProfile(scenarioId).asphalt;
      m.envMapIntensity = biomeSurfaceProfile(scenarioId).env;
    }
    m.userData.surfaceTag = 'asphalt-plaza';
    return m;
  }
  // T71 — o groundTint OFICIAL do cenário (README W1–W4) agora chega ao chão
  // (antes: só pintava o círculo do env-map; chão ficava sem identidade)
  const tint = resolveScenario(scenarioId).groundTint;
  const m = groundMaterial(6, tint === '#ffffff' ? null : tint, scenarioId);
  m.userData.surfaceTag = 'biome-ground';
  return m;
}

// ---------- Fase 6 — viação: estradas com faixas, calçadas e pedestres ----------
// Fase 58 — a rede asfaltada é CANÔNICA apenas nos mundos urbanos (CIGKV
// "Khaaos Ville" e W1 Barburhen). Nos mundos de natureza (Priadus/Ckesalth/
// Arukheea) roadSegments já devolve [] — este builder não emite nada.
function buildRoads(scene, layout, scenarioId = 'CIGKV') {
  const segments = roadSegments(layout);
  if (!segments.length) return; // Fase 58 — mundos de natureza: sem vias
  const degraded = scenarioId === 'Barburhen'; // cidade fantasma: via velha
  const worn = scenarioId === 'CIGKV'; // campo militar gasto, dia claro
  const road = roadMaterial({ degraded, worn });
  const surface = biomeSurfaceProfile(scenarioId);
  road.roughness = surface.asphalt;
  road.envMapIntensity = surface.env;
  const walk = sidewalkMaterial({ degraded, worn });
  walk.roughness = Math.min(1, surface.concrete + .06);
  walk.envMapIntensity = surface.env;
  const group = new THREE.Group();
  group.name = 'road-network';
  const batches = { road: [], sidewalk: [], crosswalk: [] };
  const transform = new THREE.Object3D();
  // B1 (Missão CIGKV) — UV MÉTRICO, geometria exata do segmento. Antes o
  // plano era escalado (scale.y = len/12) achando que repetia a textura:
  // o UV ficava 0..1 e a pista final media len²/12 (segmento de 235 m →
  // 4.602 m de asfalto atravessando o mapa, traço central de 539 m,
  // texel longitudinal 0,02–0,22/m). Agora a repetição mora no UV:
  //  · pista: u 0..1 na largura (bordas/centro no lugar), v = len/9
  //    (tile de 9 m → texel/m 34,1×28,4 na radial, 40,2×28,4 no anel);
  //  · calçada: u 0..0,5 (meio canvas = 2 lajes de 1,3 m nos 2,6 m),
  //    v = len/5,2 (laje quadrada de 1,3 m → texel/m 49,2×49,2);
  //  · faixa de pedestre: u 0..2, v 0..0,5 (texel/m 37,1×26,7).
  // Gate da auditoria: texel/m 25–50 nos dois eixos, todos os kinds —
  // pinado em test/cigkv-uv-vias.test.js. Zero draws/texturas novos.
  const appendPlane = (batch, width, height, x, y, z, angle, uvU = 1, uvV = 1) => {
    // Vale F1: via do CIGKV drapeada no relevo (segmentos ~8 m, vértice
    // assenta em terrainHeightAt — a radial desce ao vale sem ponte).
    const drape = scenarioId === 'CIGKV';
    const geometry = new THREE.PlaneGeometry(width, height);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uvU, uv.getY(i) * uvV);
    transform.position.set(x, y, z);
    transform.rotation.set(-Math.PI / 2, 0, -angle);
    transform.scale.set(1, 1, 1);
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    if (drape) {
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, terrainHeightAt(pos.getX(i), pos.getZ(i), scenarioId) + y);
      }
      geometry.computeVertexNormals();
    }
    batch.push(geometry);
  };
  for (const seg of segments) {
    const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    if (len < 2) continue;
    const ang = Math.atan2(dx, dz); // rotação em Y para o plano alongado em Z
    // Vale F1: no CIGKV o segmento vira sub-quads de ~8 m drapeados no
    // relevo (UV proporcional — texel/m idêntico); demais mundos, 1 quad.
    const subs = scenarioId === 'CIGKV' ? Math.max(1, Math.ceil(len / 8)) : 1;
    const nx = -dz / len, nz = dx / len;
    for (let i = 0; i < subs; i++) {
      const f = (i + .5) / subs, subLen = len / subs;
      const cx = seg.x1 + dx * f, cz = seg.z1 + dz * f;
      appendPlane(batches.road, seg.width, subLen, cx, .045, cz, ang, 1, subLen / 9);
      for (const s of [1, -1]) {
        appendPlane(batches.sidewalk, 2.6, subLen,
          cx + nx * (seg.width / 2 + 1.3) * s, .03,
          cz + nz * (seg.width / 2 + 1.3) * s, ang, .5, subLen / 5.2);
      }
    }
    // faixa de pedestre no início da radial (saída da praça)
    if (seg.kind === 'radial') {
      appendPlane(batches.crosswalk, seg.width * .92, 2.4,
        seg.x1 + dx / len * 3.4, .075, seg.z1 + dz / len * 3.4, ang, 2, .5);
    }
  }
  const addMergedMesh = (batch, material, name, receiveShadow = false) => {
    if (!batch.length) return;
    const geometry = mergeGeometries(batch, false);
    for (const part of batch) part.dispose();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
  };
  addMergedMesh(batches.road, road, 'road-surface', true);
  addMergedMesh(batches.sidewalk, walk, 'road-sidewalks', true);
  if (batches.crosswalk.length) {
    addMergedMesh(batches.crosswalk,
      new THREE.MeshBasicMaterial({ map: crosswalkTexture(), transparent: true, depthWrite: false, opacity: degraded ? .42 : worn ? .62 : 1 }),
      'road-crosswalks');
  }
  scene.add(group);
}

// ---------- Fase 6 — fachadas detalhadas (decoro SEM colliders) ----------
// Fase 23 — estruturas com casca (interiors3d) têm porta REAL: a porta pintada
// da fachada é pulada; ruínas (paredes quebradas) também não recebem janelas.
// Sinalização canônica (auditoria Barburhen E2E 2026-12-20): só o
// inventário do cânone ganha nome na placa — sempre com o emblema oficial
// (canonicalSignTexture). Escrita não aprovada segue substituída pelo
// emblema (regra fundamental Lucas 2026-12-19, correção #626).
const CANONICAL_FACADE_SIGN = { hospital: 'HOSPITAL', police: 'DELEGACIA' };
const _winMatsByKind = new Map();
function windowBandMaterials(scenarioId = 'CIGKV', anchorKey = '') {
  const broken = scenarioId === 'Barburhen'; // cidade fantasma: sem janela acesa
  const abandoned = scenarioId === 'CIGKV'; // vila militar abandonada, dia claro
  const desert = scenarioId === 'Ckesalth'; // CKESALTH REALISMO: meio-dia, sol branco
  const harbor = scenarioId === 'Arukheea'; // ARUKHEEA REALISMO: porto cinza, sem janela acesa (luz perpétua é local à prisão)
  const variant = (broken || abandoned || desert || harbor) ? weatheredVariantIndex(`facade:${anchorKey}`, 4) : 0;
  const key = broken ? `broken:${variant}` : abandoned ? `abandoned:${variant}` : desert ? `desert:${variant}` : harbor ? `harbor:${variant}` : 'lit';
  if (_winMatsByKind.has(key)) return _winMatsByKind.get(key);
  const base = windowsTexture({
    broken, mode: abandoned ? 'abandoned' : desert ? 'desert' : harbor ? 'harbor' : null,
    seed: `${scenarioId.toLowerCase()}:facade:${variant}`,
  });
  const mats = [0.6, 1.4, 2.6].map((rep) => {
    const map = base.clone(); map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(rep, 1);
    // Sem emissive em dia claro/abandono/meio-dia: janela acesa era xadrez.
    if (broken || abandoned || desert || harbor) return new THREE.MeshStandardMaterial({ map, roughness: abandoned ? .68 : desert ? .88 : harbor ? .74 : .92, metalness: abandoned ? .08 : harbor ? .06 : 0 });
    const em = map.clone(); em.needsUpdate = true; em.repeat.set(rep, 1);
    return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffd28a', emissiveIntensity: .5, roughness: .8 });
  });
  _winMatsByKind.set(key, mats);
  return mats;
}
function buildFacades(scene, layout, shellSet = null, scenarioId = 'CIGKV') {
  const concreteDark = concreteMaterial(1.2);
  concreteDark.color = new THREE.Color('#56534e');
  let doorM = new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: .7, metalness: .3 });
  let acM = metalMaterial('#9aa0a6');
  let pipeM = metalMaterial('#5d6266');
  let tankM = metalMaterial('#8a929a');
  let frameM = new THREE.MeshStandardMaterial({ color: '#3a3d42', roughness: .6, metalness: .4 });
  if (scenarioId === 'CIGKV') {
    // CIGKV REALISMO: o relevo da fachada também envelhece — porta de
    // metal pintado descascado, AC/tanque com ferrugem de fixação e
    // moldura com grão, em vez de caixas lisas coladas na parede.
    const metalFam = weatheredFamily({
      kind: 'metal', base: '#b0aca6', size: 256, variants: 4, repeatX: 1.4,
      featureScale: 1, rough: .66, metal: .3, seedPrefix: 'cigkv',
    });
    doorM = weatheredTint(metalFam[0], '#4a5548', { rough: .74, metal: .24 });
    acM = weatheredTint(metalFam[1], '#9aa0a6', { rough: .7, metal: .28 });
    pipeM = weatheredTint(metalFam[2], '#6a7076', { rough: .62, metal: .4 });
    tankM = weatheredTint(metalFam[3], '#8a929a', { rough: .68, metal: .32 });
    frameM = weatheredTint(metalFam[1], '#454a4e', { rough: .72, metal: .3 });
  }
  if (scenarioId === 'Ckesalth') {
    // CKESALTH REALISMO: relevo da fachada em metal corroído pelo calor e
    // porta de reboco/madeira ressecada — nada de caixa lisa colada no muro
    const heatFam = weatheredFamily({
      kind: 'heatmetal', base: '#a89c8c', size: 256, variants: 4, repeatX: 1.4,
      featureScale: 1, rough: .68, metal: .34, seedPrefix: 'ckesalth',
    });
    doorM = weatheredTint(heatFam[0], '#6b5540', { rough: .8, metal: .2 });
    acM = weatheredTint(heatFam[1], '#a89c8c', { rough: .72, metal: .3 });
    pipeM = weatheredTint(heatFam[2], '#7a6a54', { rough: .66, metal: .38 });
    tankM = weatheredTint(heatFam[3], '#9a8a72', { rough: .7, metal: .34 });
    frameM = weatheredTint(heatFam[1], '#5c5042', { rough: .74, metal: .3 });
  }
  if (scenarioId === 'Arukheea') {
    // ARUKHEEA REALISMO: relevo da fachada em metal enferrujado pelo sal
    // e porta de madeira encharcada — nada de caixa lisa colada no muro
    const saltMetalFam = weatheredFamily({
      kind: 'saltmetal', base: '#a89c90', size: 256, variants: 4, repeatX: 1.4,
      featureScale: 1, rough: .7, metal: .34, seedPrefix: 'arukheea',
    });
    const woodFam = weatheredFamily({
      kind: 'wood', base: '#e2d8c8', size: 256, variants: 4, repeatX: 1.4,
      featureScale: 1, rough: .95, seedPrefix: 'arukheea',
    });
    doorM = weatheredTint(woodFam[0], '#4e3a22', { rough: .92, metal: 0 });
    acM = weatheredTint(saltMetalFam[1], '#8a929a', { rough: .7, metal: .3 });
    pipeM = weatheredTint(saltMetalFam[2], '#6a5a4a', { rough: .72, metal: .32 });
    tankM = weatheredTint(saltMetalFam[3], '#7d6a54', { rough: .74, metal: .3 });
    frameM = weatheredTint(saltMetalFam[1], '#454a4e', { rough: .74, metal: .3 });
  }
  const rng = new SeededRng(`${layout.seed}:facades`);
  const facades = new THREE.Group();
  for (const s of layout.structures) {
    const details = facadeDetails(s, { doorFace: shellSet?.get?.(s)?.door?.face ?? null });
    if (!details.length) continue;
    const shelled = shellSet?.has(s) ?? false;
    const host = new THREE.Group();
    host.position.set(s.x, s.yMin, s.z); // y local 0 = chão; v é altura do chão
    host.rotation.y = s.rot ?? 0;
    for (const d of details) {
      // Fase 23 + A3: ruína de paredes quebradas não sustenta AC/letreiro no
      // topo cheio — flutuavam sobre o vazio (auditoria 2026-12-18)
      if (shelled && (d.kind === 'door' || (s.kind === 'ruin' && d.kind !== 'pipe'))) continue;
      const y = d.v + d.h / 2;
      let m = null;
      if (d.kind === 'door') {
        m = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, .18), doorM);
        place(m, d.face, d.u, y - .02, s, .1);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(d.w + .3, d.h + .2, .1), frameM);
        place(frame, d.face, d.u, y - .02, s, .06);
      } else if (d.kind === 'windows') {
        const bucket = d.w < 8 ? 0 : d.w < 18 ? 1 : 2;
        m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.h), windowBandMaterials(scenarioId, `${s.kind}:${s.x}:${s.z}`)[bucket]);
        place(m, d.face, d.u, y, s, .08);
      } else if (d.kind === 'sign') {
        const canonLabel = CANONICAL_FACADE_SIGN[s.canonicalType];
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(canonLabel ? d.w * 1.45 : d.w, d.h),
          new THREE.MeshBasicMaterial({
            map: canonLabel ? canonicalSignTexture(canonLabel) : signTexture(),
            toneMapped: false,
          }));
        m.name = canonLabel ? `barburhen-sign-${canonLabel}` : 'kr-emblema-sign';
        m.userData.krLogoSign = true; // placa carrega o emblema oficial
        place(m, d.face, d.u, y, s, .12);
      } else if (d.kind === 'ac') {
        m = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, d.d), acM);
        m.position.set(d.u, s.h + d.h / 2, d.v);
        m.castShadow = true;
        // grade frontal
        const grill = new THREE.Mesh(new THREE.BoxGeometry(d.w * .8, d.h * .5, .05), frameM);
        grill.position.z = d.d / 2;
        m.add(grill);
      } else if (d.kind === 'tank') {
        m = new THREE.Mesh(new THREE.CylinderGeometry(d.w / 2, d.w / 2, d.h, 10), tankM);
        m.position.set(d.u, s.h + d.h / 2, d.v);
        m.castShadow = true;
        const lid = new THREE.Mesh(new THREE.ConeGeometry(d.w * .62, .4, 10), tankM);
        lid.position.y = d.h / 2 + .2;
        m.add(lid);
      } else if (d.kind === 'pipe') {
        m = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, d.h, 6), pipeM);
        place(m, 'left', d.u, d.h / 2, s, .2);
        m.castShadow = false;
      }
      if (m) host.add(m);
    }
    facades.add(host);
  }
  // Performance (veredito 2026-12-14): fachada era 1 mesh por detalhe
  // (porta/moldura/janela/AC/tanque/cano × 79 estruturas ≈ 143 submits no
  // spawn). Funde por material — mesma geometria, ~10 draw calls.
  mergeStaticMeshes(facades);
  scene.add(facades);
}
// posiciona um decore na face indicada (espaço LOCAL da estrutura)
function place(mesh, face, u, y, s, off) {
  switch (face) {
    case 'front': mesh.position.set(u, y, -s.d / 2 - off); mesh.rotation.y = Math.PI; break;
    case 'back': mesh.position.set(u, y, s.d / 2 + off); break;
    case 'left': mesh.position.set(-s.w / 2 - off, y, u); mesh.rotation.y = -Math.PI / 2; break;
    case 'right': mesh.position.set(s.w / 2 + off, y, u); mesh.rotation.y = Math.PI / 2; break;
    default: mesh.position.set(u, y, 0);
  }
  mesh.castShadow = false; mesh.receiveShadow = false;
}

// ---------- Fase 7 — sombras de contato (blob) sob props/árvores/pedras ----------
// Um único InstancedMesh de planos com gradiente radial ancora cada objeto no
// chão — custo de 1 draw call, sem depender da resolução do shadow map.
// Fase 22 — exportada para o dressing dos distritos reusar a MESMA infra.
const CONTACT_SHADOW_SIZES = {
  lamp: 1.7, barrel: 1.05, tire: 1.0, sandbag: 1.7, pallet: 1.8,
  barrierprop: 2.9, crate: 1.25, cone: 0.62, rubble: 1.15, rubbleSlab: 1.35,
  tank: 8.5, hummer: 6.0,
};
export function buildContactShadows(scene, entries) {
  if (!entries.length) return null;
  const tex = contactShadowTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, opacity: 1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const im = new THREE.InstancedMesh(geo, mat, entries.length);
  const dummy = new THREE.Object3D();
  entries.forEach((e, i) => {
    dummy.position.set(e.x, (e.y ?? 0) + 0.012 + (i % 24) * 0.00015, e.z); // segue relevo; stagger limitado a 3,5mm
    dummy.rotation.set(-Math.PI / 2, 0, e.rot ?? 0);
    dummy.scale.set(e.sizeX ?? e.size ?? 1, e.sizeZ ?? e.size ?? 1, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.renderOrder = 1;
  im.receiveShadow = false;
  im.castShadow = false;
  scene.add(im);
  return im;   // F38 — retorno p/ o chamador registrar/inspecionar (testes)
}

// ---------- F39 — sombras de contato em BANDAS DE DISTÂNCIA (scrub) ----------
// Os discos do mato rasteiro de Barburhen (F7) eram ESTÁTICOS: opacidade cheia
// a 200 m virava moiré escuro no horizonte. Aqui o MESMO disco radial ganha
// alpha POR INSTÂNCIA dirigido por scrubShadowBand (vegetation3d — cheio
// perto, raleio smoothstep, zero longe): main3d chama update(camX, camZ)
// 1×/frame (O(scrub), tipicamente 150 hipotenusa + 150 floats — nada).
// Mesma textura/material do F7 (consistência visual), material transparente
// sem depthWrite + polygonOffset contra o terreno; y ancora no RELEVO (entry.y
// com lift embutido — no plano jogável o terreno é 0, na margem acompanha).
export function buildBandContactShadows(scene, entries, {
  opacity = .55, nearDist = 30, farDist = 90,
} = {}) {
  if (!entries.length) return null;
  const tex = contactShadowTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, opacity: Math.max(.05, Math.min(1, opacity)),
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  patchInstanceAlpha(mat);                       // F39 — alpha por instância (F37)
  const geo = new THREE.PlaneGeometry(1, 1);
  const alpha = new THREE.InstancedBufferAttribute(new Float32Array(entries.length), 1);
  alpha.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('instanceAlpha', alpha);
  const im = new THREE.InstancedMesh(geo, mat, entries.length);
  const dummy = new THREE.Object3D();
  entries.forEach((e, i) => {
    dummy.position.set(e.x, e.y ?? (0.012 + i * 0.0006), e.z);
    dummy.rotation.set(-Math.PI / 2, 0, e.rot ?? 0);
    dummy.scale.setScalar(e.size ?? 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.renderOrder = 1;
  im.receiveShadow = false;
  im.castShadow = false;
  im.count = entries.length;
  im.visible = false;                            // update() acende com a banda
  im.computeBoundingSphere?.();
  scene.add(im);
  return {
    mesh: im, entries, alpha, nearDist, farDist,
    update(camX = 0, camZ = 0) {
      let lit = 0;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const a = scrubShadowBand(Math.hypot(e.x - camX, e.z - camZ), { nearDist, farDist });
        alpha.setX(i, a);
        if (a > 0.002) lit++;
      }
      alpha.needsUpdate = true;
      im.visible = lit > 0;                      // banda vazia → 0 draw calls
      return this;
    },
  };
}

// ---------- Fase 6 — props instanciados (postes, barris, pneus, sacos, paletes) ----------
function buildProps(scene, layout, q) {
  const isBarburhen = layout.scenarioId === 'Barburhen';
  const isCigkv = layout.scenarioId === 'CIGKV';
  // CIGKV REALISMO: props militares envelhecidos (mesma gramática de
  // Barburhen, calibração de campo em dia claro) — poste/barreira/entulho
  // deixam de ser cor sólida; cone e pneu ganham desgaste e grão.
  const cigkvMetalFam = isCigkv ? weatheredFamily({
    kind: 'metal', base: '#b0aca6', size: q.weathering?.size ?? 256,
    variants: q.weathering?.variants ?? 4, repeatX: 1.4,
    featureScale: q.weathering?.featureScale ?? 1, rough: .66, metal: .3,
    seedPrefix: 'cigkv',
  }) : null;
  const cigkvConcreteFam = isCigkv ? weatheredFamily({
    kind: 'concrete', base: '#8d8a84', size: q.weathering?.size ?? 256,
    variants: q.weathering?.variants ?? 4, repeatX: 1,
    featureScale: q.weathering?.featureScale ?? 1, seedPrefix: 'cigkv',
  }) : null;
  const props = propPlacements(layout, { density: q.propsFactor * (isBarburhen ? 1.22 : 1) });
  if (!props.length) return;
  // Fase 7 — sombras de contato sob TODOS os props
  buildContactShadows(scene, props.map((p) => ({
    x: p.x, z: p.z, rot: 0, size: (CONTACT_SHADOW_SIZES[p.type] ?? 1.2) * (p.s ?? 1),
  })));
  // Fase 7 — registro para o upgrade GLTF pós-load (applyGltfProps)
  scene.userData.propPlacements = props;
  const dummy = new THREE.Object3D();
  const byType = (t) => props.filter(p => p.type === t);
  const propInstances = {}; // Fase 7 — registro p/ substituição por GLTF
  const inst = (geo, mat, list, fill, { cast = true, receive = true, type = null } = {}) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    let i = 0;
    for (const p of list) { fill(p); dummy.updateMatrix(); im.setMatrixAt(i++, dummy.matrix); }
    im.count = i;
    im.castShadow = cast; im.receiveShadow = receive;
    scene.add(im);
    if (type) (propInstances[type] ??= []).push(im); // família multi-parte (tanque/Hummer)
    return im;
  };

  // postes de luz: mastro + braço + cabeça emissiva
  const lamps = byType('lamp');
  const poleM = isCigkv ? weatheredTint(cigkvMetalFam[2], '#4c5157', { rough: .68, metal: .36 }) : metalMaterial('#3c4046');
  inst(new THREE.CylinderGeometry(.07, .1, 5.2, 6), poleM, lamps, (p) => {
    dummy.position.set(p.x, 2.6, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(p.s);
  }, { cast: false, type: 'lamp-pole' });
  inst(new THREE.BoxGeometry(1.1, .1, .16), poleM, lamps, (p) => {
    dummy.position.set(p.x + Math.sin(p.rot) * .5, 5.1, p.z + Math.cos(p.rot) * .5);
    dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { cast: false });
  // dia claro canônico: luminária apagada/suja, não farol aceso ao meio-dia
  const headM = isCigkv
    ? new THREE.MeshStandardMaterial({ color: '#cfc4a4', emissive: '#ffdf9e', emissiveIntensity: .04, roughness: .58, metalness: .05 })
    : new THREE.MeshStandardMaterial({ color: '#ffe9b8', emissive: '#ffdf9e', emissiveIntensity: 1.1, roughness: .4 });
  inst(new THREE.BoxGeometry(.5, .12, .3), headM, lamps, (p) => {
    dummy.position.set(p.x + Math.sin(p.rot) * 1, 5.02, p.z + Math.cos(p.rot) * 1);
    dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { cast: false, receive: false });

  // barris (cilindro com anéis da textura) — substituído por GLTF real pós-load
  inst(new THREE.CylinderGeometry(.34, .34, .95, 10), barrelMaterial('#4a5545'), byType('barrel'), (p) => {
    dummy.position.set(p.x, .48 * p.s, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'barrel' });
  // alguns barris deitados
  inst(new THREE.CylinderGeometry(.34, .34, .95, 10), barrelMaterial('#5d5148'), byType('barrel').filter((_, i) => i % 4 === 3), (p) => {
    dummy.position.set(p.x, .34, p.z); dummy.rotation.set(Math.PI / 2, p.rot, 0); dummy.scale.setScalar(p.s);
  });
  // pneus (torus)
  const tireM = new THREE.MeshStandardMaterial({ color: '#232326', roughness: .98 });
  if (isCigkv) { tireM.bumpMap = surfaceGrainTexture(7); tireM.bumpScale = .35; }
  inst(new THREE.TorusGeometry(.36, .15, 8, 14), tireM, byType('tire'), (p) => {
    dummy.position.set(p.x, .16, p.z); dummy.rotation.set(Math.PI / 2, 0, p.rot); dummy.scale.setScalar(p.s);
  });
  // sacos de areia: pilha de 3 (2 embaixo + 1 em cima)
  const bags = byType('sandbag');
  const bagGeo = new THREE.BoxGeometry(.75, .3, .42);
  const bagM = sandbagMaterial();
  inst(bagGeo, bagM, bags, (p) => {
    dummy.position.set(p.x, .15, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  });
  inst(bagGeo, bagM, bags, (p) => {
    dummy.position.set(p.x + Math.sin(p.rot + 1.7) * .4, .15, p.z + Math.cos(p.rot + 1.7) * .4);
    dummy.rotation.set(0, p.rot + .3, 0); dummy.scale.setScalar(p.s);
  });
  inst(bagGeo, bagM, bags, (p) => {
    dummy.position.set(p.x, .45, p.z); dummy.rotation.set(0, p.rot + .8, 0); dummy.scale.setScalar(p.s);
  });
  // paletes
  inst(new THREE.BoxGeometry(1.25, .14, 1.05), palletMaterial(), byType('pallet'), (p) => {
    dummy.position.set(p.x, .07, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  });
  // barricadas de concreto (jersey barrier com listras) — GLTF real pós-load
  const barM = isCigkv
    ? weatheredTint(cigkvConcreteFam[1], '#b8b2a4')
    : (() => { const m = concreteMaterial(1); m.color = new THREE.Color('#9a958b'); return m; })();
  const barrierGeo = new THREE.BoxGeometry(2.2, .95, .55);
  if (isCigkv) scaleBoxUVs(barrierGeo, 2.2, .95, .55, 6, { fullVertical: true });
  inst(barrierGeo, barM, byType('barrierprop'), (p) => {
    dummy.position.set(p.x, .48, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'barrierprop' });
  if (isCigkv) {
    // faixa âmbar gasta em relevo (1 InstancedMesh p/ todas as barreiras)
    const stripeM = weatheredTint(cigkvMetalFam[0], '#c07a2e', { rough: .8, metal: .05 });
    inst(new THREE.BoxGeometry(2.24, .17, .59), stripeM, byType('barrierprop'), (p) => {
      dummy.position.set(p.x, .78, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
    });
  }
  // caixotes de suprimento (fallback procedural — GLTF substitui pós-load)
  const crateTex = crateTexture();
  const crateM = new THREE.MeshStandardMaterial({ map: crateTex, roughness: .88 });
  if (isCigkv) { crateM.bumpMap = crateTex; crateM.bumpScale = .5; }
  inst(new THREE.BoxGeometry(.9, .9, .9), crateM, byType('crate'), (p) => {
    dummy.position.set(p.x, .45 * p.s, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'crate' });
  // cones de trânsito (fallback procedural — GLTF substitui pós-load)
  const coneM = isCigkv ? trafficConeMaterial()
    : new THREE.MeshStandardMaterial({ color: '#e65214', roughness: .7 });
  inst(new THREE.ConeGeometry(.22, .7, 10), coneM, byType('cone'), (p) => {
    dummy.position.set(p.x, .35 * p.s, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'cone' });
  // Barburhen — detritos de concreto e chapa, instanciados para manter custo baixo.
  const rubbleM = isCigkv
    ? weatheredTint(cigkvConcreteFam[3], '#8f8a80')
    : (() => { const m = concreteMaterial(1.4); m.color = new THREE.Color('#777875'); return m; })();
  inst(new THREE.DodecahedronGeometry(.42, 0), rubbleM, byType('rubble'), (p) => {
    dummy.position.set(p.x, .2 * p.s, p.z);
    dummy.rotation.set(p.rot * .7, p.rot, p.rot * .35);
    dummy.scale.set(p.s, p.s * (.55 + (p.x * p.x + p.z * p.z) % .35), p.s * .72);
  }, { type: 'rubble' });
  const slabM = isCigkv ? weatheredTint(cigkvMetalFam[3], '#646a70', { rough: .7, metal: .34 }) : metalMaterial('#50565a');
  inst(new THREE.BoxGeometry(.9, .16, .42), slabM, byType('rubbleSlab'), (p) => {
    dummy.position.set(p.x, .1 * p.s, p.z);
    dummy.rotation.set((p.rot % .25) - .12, p.rot, (p.rot % .18) - .09);
    dummy.scale.setScalar(p.s);
  }, { type: 'rubbleSlab' });
  // tipos com asset GLTF real (aplicados depois por applyGltfProps)
  // Forge3D tanque/Hummer (CIGKV): fallback procedural fundido por
  // veículo (1 draw tanque, 2 Hummer) na mesma pose/escala do GLB —
  // applyGltfProps remove a família e põe o clone forjado (1 draw por
  // veículo). Sem GLB, nada some; fundido p/ não estourar o teto de
  // draws do centro (gate trincheiras ≤450).
  const tankM = isCigkv ? weatheredTint(cigkvMetalFam[1], '#4a5545', { rough: .82, metal: .18 }) : metalMaterial('#4a5545');
  const tankGeo = mergeGeometries([
    new THREE.BoxGeometry(3.42, 1.1, 7.7).translate(0, .78, 0),
    new THREE.BoxGeometry(.7, .9, 7.7).translate(-1.35, .45, 0),
    new THREE.BoxGeometry(.7, .9, 7.7).translate(1.35, .45, 0),
    new THREE.BoxGeometry(2.2, .85, 3.2).translate(0, 1.72, .2),
    new THREE.BoxGeometry(.18, .18, 4.6).translate(0, 1.95, 4.1),
  ]);
  inst(tankGeo, tankM, byType('tank'), (p) => {
    dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'tank' });
  const hummerM = isCigkv ? weatheredTint(cigkvMetalFam[3], '#5a5a48', { rough: .85, metal: .12 }) : metalMaterial('#5a5a48');
  const hummerGeo = mergeGeometries([
    new THREE.BoxGeometry(2.41, .95, 5.16).translate(0, .72, 0),
    new THREE.BoxGeometry(2.2, .85, 2.6).translate(0, 1.45, -.5),
  ]);
  inst(hummerGeo, hummerM, byType('hummer'), (p) => {
    dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'hummer' });
  const wheelM = new THREE.MeshStandardMaterial({ color: '#232326', roughness: .98 });
  const wheelGeo = mergeGeometries([-1.05, 1.05].flatMap((lx) => [-1.65, 1.65].map((lz) =>
    new THREE.CylinderGeometry(.42, .42, .3, 10).rotateZ(Math.PI / 2).translate(lx, .42, lz))));
  inst(wheelGeo, wheelM, byType('hummer'), (p) => {
    dummy.position.set(p.x, 0, p.z); dummy.rotation.set(0, p.rot, 0); dummy.scale.setScalar(p.s);
  }, { type: 'hummer' });
  scene.userData.gltfPropTypes = ['barrel', 'crate', 'cone', 'barrierprop', 'tank', 'hummer'];
  scene.userData.propInstances = propInstances;
}

// Fase 7 — troca os props procedurais por modelos GLTF REAIS assim que carregam.
// Se o fetch falhar (asset ausente/rede), o procedural PERMANECE — zero regressão.
//
// Forge3D barril: em vez de 1 clone por placement (CIGKV 26 draws sempre em
// LOD0), o barril forjado entra como campo instanciado por banda LOD
// (barrelLod3d — ≤4 draws, tris por distância, LOD0 idêntico de perto).
// main3d rebucketta via scene.userData.barrelLOD.update(camX, camZ).
// Sem a cadeia LOD completa do .glb (ex.: só o .gltf legado carregou), cai
// no caminho de clone histórico — visual nunca pior que o de hoje. Os
// barris procedurais DEITADOS (subset i%4==3, não registrado em
// propInstances) permanecem como sempre permaneceram.
export function applyGltfProps(scene) {
  const placements = scene.userData.propPlacements;
  const types = scene.userData.gltfPropTypes;
  const meshes = scene.userData.propInstances;
  if (!placements || !types || !meshes) return;
  const map = { barrel: 'barrel', crate: 'crate', cone: 'cone', barrierprop: 'barrier', tank: 'tank', hummer: 'hummer' };
  const clonePath = (type, asset) => loadGltfModel(asset).then((model) => {
    if (!model) return;
    const list = placements.filter((p) => p.type === type);
    for (const old of [].concat(meshes[type] ?? [])) scene.remove(old);
    const group = new THREE.Group();
    for (const p of list) {
      const clone = cloneModel(model);
      if (!clone) continue;
      clone.position.set(p.x, 0, p.z);
      clone.rotation.y = p.rot ?? 0;
      clone.scale.setScalar(p.s ?? 1);
      group.add(clone);
    }
    scene.add(group);
  });
  for (const type of types) {
    const asset = map[type];
    if (!asset) continue;
    if (type === 'barrel') {
      loadGltfLods(asset).then((lods) => {
        const list = placements.filter((p) => p.type === type);
        const field = lods?.length >= BARREL_LOD_BANDS.length
          ? buildBarrelLodField(lods, list)
          : null;
        if (!field) { clonePath(type, asset); return; }
        for (const old of [].concat(meshes[type] ?? [])) scene.remove(old);
        scene.add(field.group);
        scene.userData.barrelLOD = field;
      });
      continue;
    }
    clonePath(type, asset);
  }
}

// ---------- Fase 6 — cordilheira de fundo ----------
function buildMountains(scene, scenario) {
  // F66 — W3 Ckesalth (DOCX de referência: "sem as montanhas e o mar ao fundo,
  // APENAS deserto e palmeiras caídas"): o horizonte do deserto é duna+céu,
  // sem cordilheira de fundo (os outros mundos mantêm a marca de skyline).
  if (scenario.id === 'Ckesalth' || scenario.id === 'Arukheea') return; // ilha-prisão: horizonte é mar, sem cordilheira preta
  const tint = '#' + new THREE.Color(scenario.sky.horizon).multiplyScalar(.5).getHexString();
  // Onda 1/A1 — cordilheira DENTRO da névoa (era fog:false): a 560 m o
  // FogExp2 cobre ~60% no CIGKV dourado e dissolve a silhueta na
  // perspectiva aérea, em vez do cartão recortado de cenário de teatro.
  const mat = new THREE.MeshBasicMaterial({
    map: mountainTexture(tint), transparent: true, depthWrite: false, fog: true,
  });
  const R = 560, W = 760, H = 190;
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    m.name = 'skyline-mountain';                 // F66 — nome p/ auditoria de cânon
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    m.position.set(Math.sin(a) * R, H * .32, Math.cos(a) * R);
    m.rotation.y = a + Math.PI; // voltada para o centro
    scene.add(m);
  }
}

// ---------- Fase 22 — paletas de vegetação POR CENÁRIO ----------
// A copa e a grama acompanham a identidade do mundo (antes: sempre oliva
// crepuscular do CIGKV, mesmo no deserto de lava ou no arquipélago).
const GRASS_TINTS = {
  CIGKV: ['#93a860', '#7d9550'],                                   // CIGKV REALISMO: capim seco legível em dia claro (pálido lavava)
  Barburhen: ['#8aa864', '#7a9a52'],                               // Fase 3 (P1.2) — capim de musgo (era "capim gélido")
  Priadus: ['#4d6e42', '#3e5e38'],                                 // PRIADUS REALISMO: capim de selva fundo (pastel lia Roblox)
  Ckesalth: ['#a8894a', '#96783c'],                                // CKESALTH REALISMO: capim seco dourado FUNDO (pálido sumia na areia clara)
  Arukheea: ['#7d9a5c', '#6b8a4e'],                                // capim costeiro da ilha das palmeiras (Lucas 2026-12-24)
};

// ---------- Fase 31 — natureza: árvores/arquétipo, arbustos, pedras, nuvens ----
// Vegetação de produção (vegetation3d): tronco com raízes e galhos, dossel
// em blobs deformados, vento por shader e tint por instância. 2 draw calls
// instanciadas para a floresta inteira (antes: tronco-cilindro + 3 icosaedros).
function buildNature(scene, layout, rng, q, scenario = null) {
  const free = (x, z, m = 4) => (layout.placementColliders ?? layout.colliders).every(c => x < c.minX - m || x > c.maxX + m || z < c.minZ - m || z > c.maxZ + m);
  const districtClear = (x, z, pad = 8) => layout.districts.every(d => Math.hypot(x - d.cx, z - d.cz) > d.r + pad);
  // Cidade fantasma: amostragem com viés de vitrine (corredor spawn→centro
  // + distritos). A dispersão uniforme pela arena 5× foi o que escondeu a
  // flora na #515 — mesma contagem, presença onde o jogador pousa/caminha.
  const focusPoint = (span) => {
    const spawn = layout.playerSpawn ?? { x: 0, z: 0 };
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const ux = -spawn.x / len, uz = -spawn.z / len, vx = -uz, vz = ux;
    if (rng.next() < .58) {
      const along = Math.pow(rng.next(), .75) * 200;
      const lateral = (rng.next() + rng.next() - 1) * (12 + along * .18);
      return [spawn.x + ux * along + vx * lateral, spawn.z + uz * along + vz * lateral];
    }
    const dist = layout.districts[Math.floor(rng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 120 };
    const a = rng.next() * Math.PI * 2, r = Math.sqrt(rng.next()) * dist.r * .95;
    return [dist.cx + Math.cos(a) * r, dist.cz + Math.sin(a) * r];
  };

  // ---- árvores (arquétipo por mundo — identidade W1-W4) ----
  // T71 — densidade pela IDENTIDADE do mundo: Priadus é "A Floresta da
  // Escuridão" (64 × 1 = savana era risível). InstancedMesh mantém o custo
  // em 2 draw calls independentemente do número de árvores (contrato T70).
  // Fase 12.1 — natureza acompanha o VÃO do mundo (antes presa no quadrado
  // 1× de ±196 m do centro). Contagem: árvores (~850 tris) e arbustos
  // (~400 tris) ficam 1× espalhados pela arena — ×área estourava o teto
  // de tris do Low (305k vs 152k medidos) e o FPS do celular; scrub e
  // pedras, baratos em tris, multiplicam pela área.
  const areaScale = linearScaleFor(scenario?.id) ** 2;
  const span = (layout.size ?? 400) - 8;
  const counts = natureCounts(scenario, q);
  const plan = naturePlacements(layout, scenario);
  const shadowSpots = []; // Fase 7 — sombras de contato da natureza
  const seedBase = `${scenario?.id ?? 'CIGKV'}`.split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const archetype = treeArchetypeFor(scenario?.id ?? 'CIGKV');
  const treeSpots = plan.treeSpots.slice(0, counts.trees)
    .map((p) => ({ ...p, y: terrainHeightAt(p.x, p.z, scenario?.id) }));
  for (const p of treeSpots) shadowSpots.push({ x: p.x, y: p.y, z: p.z, sizeX: 3.1 * p.s, sizeZ: 2.35 * p.s });
  const priadus = scenario?.id === 'Priadus';
  // PRIADUS REALISMO: campo principal em LOD suave (324 vs 776 tris/árvore)
  // financia a mata densa do corredor/distritos sem estourar o Low — as
  // árvores do campo vivem entre distritos, longe do olho; quem está perto
  // do pouso é a mata densa + sub-bosque.
  const field = buildTreeField({ archetype, seed: seedBase + 1, spots: treeSpots, detail: priadus ? 0 : 1, smoothCanopy: true });
  scene.add(field.trunks, field.canopies);
  scene.userData.treeSpotCount = treeSpots.length;
  // Ciclo presença Fase 0: spots por camada p/ sonda (só contagem, sem render)
  scene.userData.floraLayerSpots = { trees: treeSpots, bushes: [], dense: [], understory: [] };
  // flora funcional: mesmos pontos de cobertura que a sim usa (prefixo Low)
  scene.userData.floraCoverSpots = floraCoverSpots(layout, scenario);

  // ---- arbustos (clusters de 5 blobs — Fase 31; tint por instância) ----
  // IDENTIDADE Barburhen 2026-12-13: arbusto é musgo tomando a cidade —
  // ×2,2 em contagem com blob detail 0 (~100 tris vs ~400) e plantio
  // TAMBÉM dentro dos distritos (antes districtClear deixava o primeiro
  // quadro no Industrial sem vegetação baixa nenhuma).
  const barburhen = scenario?.id === 'Barburhen';
  const bushSpots = plan.bushSpots.slice(0, counts.bushes).map((p) => ({
    x: p.x, y: terrainHeightAt(p.x, p.z, scenario?.id), z: p.z, s: p.s, rot: p.rot,
    tint: p.tintRaw != null
      ? '#' + new THREE.Color(p.tintRaw).multiplyScalar(.78).getHexString()
      : '#45542c',
  }));
  scene.userData.floraLayerSpots.bushes = bushSpots;
  const bushes = buildBushField({ seed: seedBase + 2, spots: bushSpots, detail: barburhen || priadus ? 0 : 1, smooth: true, world: scenario?.id ?? 'CIGKV' });
  scene.add(bushes);
  // sem avoidSpots: o placement precisa ser o MESMO que a sim usa p/
  // derivar colliders de pedra/tronco (SSOT) — pedra sob copa é aceitável.
  const groundDressingSpots = naturalDressingPlacements(layout, {
    seed: `${scenario?.id ?? 'CIGKV'}:ground`, density: q.rockFactor,
  }).map((p) => ({ ...p, y: terrainHeightAt(p.x, p.z, scenario?.id) }));
  const groundDressing = buildNaturalDressingField({ placements: groundDressingSpots, seed: seedBase + 3, world: scenario?.id ?? 'CIGKV' });
  scene.add(groundDressing.group);
  scene.userData.groundDressingSpots = groundDressingSpots;
  scene.userData.groundDressingMeshes = groundDressing.meshes;
  scene.userData.groundDressingCounts = groundDressing.counts;
  shadowSpots.push(...groundDressingSpots.filter((p) => p.type !== 'fern').map((p) => {
    const length = (p.type === 'fallenLog' ? 2.5 : 1.55) * p.scale;
    const width = (p.type === 'fallenLog' ? .82 : 1.2) * p.scale;
    return { x: p.x, y: p.y, z: p.z, rot: p.rot, sizeX: length, sizeZ: width };
  }));
  scene.userData.swayMats = [
    field.canopies.material, bushes.material,
  ];
  // Fase 38 — ARBUSTOS entram no registry de sombras de contato (F7): antes
  // só árvores/pedras/scrub ancoravam no chão — o cluster de blobs "flutuava"
  // sobre o solo liso. 1 disco por arbusto (bushShadowEntries, PURO), mesmo
  // InstancedMesh/estagger das demais sombras de natureza.
  const bushShadows = bushShadowEntries(bushSpots).map((p) => ({
    ...p, y: terrainHeightAt(p.x, p.z, scenario?.id), sizeX: p.size * 1.1, sizeZ: p.size * .85,
  }));
  shadowSpots.push(...bushShadows);
  scene.userData.bushShadowSpots = bushShadows;   // inspeção/teste (padrão propPlacements)

  // IDENTIDADE Barburhen 2026-12-13 — FLORESTA TOMANDO A CIDADE: campo
  // denso de pinheiros LOD (blob detail 0, ~180 tris/árvore vs ~950 do
  // herói) plantado DENTRO e fora dos distritos. A 12.1 deixou árvores em
  // contagem 1× fora dos distritos pelo teto de tris; com LOD a arena 5×
  // ganha massa verde sem estourar o Low (medido no probe da frente).
  if (barburhen || priadus) {
    const denseSpots = plan.denseSpots.slice(0, counts.dense)
      .map((p) => ({ ...p, y: terrainHeightAt(p.x, p.z, scenario.id) }));
    for (const p of denseSpots) shadowSpots.push({ x: p.x, y: p.y, z: p.z, sizeX: 3.1 * p.s, sizeZ: 2.35 * p.s });
    const dense = buildTreeField({ archetype, seed: seedBase + 11, spots: denseSpots, detail: 0, smoothCanopy: true });
    dense.trunks.name = priadus ? 'priadus-forest-trunks' : 'barburhen-dense-trunks';
    dense.canopies.name = priadus ? 'priadus-forest-canopies' : 'barburhen-dense-canopies';
    scene.add(dense.trunks, dense.canopies);
    (scene.userData.swayMats ??= []).push(dense.canopies.material);
    scene.userData.denseTreeCount = denseSpots.length;
    scene.userData.floraLayerSpots.dense = denseSpots;
  }

  // PRIADUS REALISMO — sub-bosque: arbustos grandes/samambaias no corredor
  // e nos distritos (camada do meio entre chão e dossel).
  if (priadus && plan.understorySpots?.length) {
    const underSpots = plan.understorySpots.slice(0, counts.understory).map((p) => ({
      x: p.x, y: terrainHeightAt(p.x, p.z, scenario.id), z: p.z, s: p.s, rot: p.rot,
      tint: '#' + new THREE.Color(p.tintRaw).multiplyScalar(.72).getHexString(),
    }));
    const under = buildBushField({ seed: seedBase + 21, spots: underSpots, detail: 0, smooth: true, world: scenario?.id ?? 'CIGKV' });
    under.name = 'priadus-understory';
    scene.add(under);
    (scene.userData.swayMats ??= []).push(under.material);
    scene.userData.understoryCount = underSpots.length;
    scene.userData.floraLayerSpots.understory = underSpots;
    for (const p of underSpots) shadowSpots.push({ x: p.x, y: p.y, z: p.z, sizeX: 2.2 * p.s, sizeZ: 1.8 * p.s });
  }

  // Barburhen — mato de musgo crescendo entre concreto e pátios.
  // Planos cruzados com vento por shader mantêm a silhueta orgânica.
  if (scenario?.id === 'Barburhen' || priadus) {
    const SCRUB = Math.round((priadus ? 190 : 228) * q.treeFactor * areaScale); // cidade fantasma/selva: menos, maiores e no corredor
    const scrubGeo = new THREE.PlaneGeometry(.9, 1.35);
    const scrubTex = grassBladeTexture();
    const scrubMats = (priadus ? ['#3f6034', '#33522c'] : ['#5d7a34', '#4a6b2f']).map((color) => { // Fase 3 (P1.2) — mato de musgo vivo; Priadus: sub-bosque fundo
      const m = new THREE.MeshStandardMaterial({
        map: scrubTex.clone(), alphaTest: .42, side: THREE.DoubleSide, roughness: 1, color,
      });
      patchSway(m, { strength: .055, freq: 2.0, yScale: .75 }); // Fase 31 — mato vivo
      (scene.userData.swayMats ??= []).push(m);
      return m;
    });
    const scrubDummy = new THREE.Object3D();
    const scrubMeshes = scrubMats.map((mat) => new THREE.InstancedMesh(scrubGeo, mat, SCRUB));
    // F39 — sombras do scrub saem do lote ESTÁTICO (shadowSpots) e ganham o
    // próprio campo em BANDAS DE DISTÂNCIA: cheio perto, raleio suave, zero
    // no horizonte (o disco a 200 m era moiré — agora morre antes do fog).
    const scrubShadowSpots = [];
    // sombra duplicada não: scrub não nasce sobre spot já ancorado no lote
    // estático (árvore/arbusto/clutter) — o disco dele vive na banda F39.
    const staticShadowKeys = new Set(shadowSpots.map((p) => `${p.x.toFixed(2)}|${p.z.toFixed(2)}`));
    let si = 0, guard = 0;
    while (si < SCRUB && guard++ < SCRUB * 14) {
      const [x, z] = si < SCRUB * .62
        ? focusPoint(span)
        : [(rng.next() - .5) * span, (rng.next() - .5) * span];
      // identidade: mato DENTRO dos distritos também (musgo na cidade);
      // só a fração externa respeita o districtClear histórico
      if (!free(x, z, 1.8)) continue;
      if (staticShadowKeys.has(`${x.toFixed(2)}|${z.toFixed(2)}`)) continue;
      if (si % 20 >= 11 && !districtClear(x, z, 4)) continue;
      const s = .78 + rng.next() * .85;
      scrubShadowSpots.push({
        x, z, rot: 0, size: 1.05 * s,
        // ancoragem no RELEVO (contrato F37 do capim): lift 12mm embutido —
        // no plano jogável o terreno é 0; na margem o disco acompanha.
        y: terrainHeightAt(x, z, scenario.id) + .012,
      });
      scrubDummy.position.set(x, .68 * s, z);
      scrubDummy.scale.set(s, s, s);
      scrubDummy.rotation.set(0, rng.next() * Math.PI * 2, (rng.next() - .5) * .12);
      scrubDummy.updateMatrix(); scrubMeshes[0].setMatrixAt(si, scrubDummy.matrix);
      scrubDummy.rotation.y += Math.PI / 2;
      scrubDummy.updateMatrix(); scrubMeshes[1].setMatrixAt(si, scrubDummy.matrix);
      si++;
    }
    scrubMeshes.forEach((mesh) => { mesh.count = si; mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); });
    if (q.contactShadows && scrubShadowSpots.length) {
      // F39 — banda canônica 30→90m: dentro do full do capim (28m) a âncora
      // é plena; o raleio termina a 90m, ANTES do fim da banda de impostores
      // (110m) — a sombra nunca sobrevive à vegetação que ela ancora.
      scene.userData.scrubBandShadows = buildBandContactShadows(scene, scrubShadowSpots, {
        opacity: .55, nearDist: 30, farDist: 90,
      });
      scene.userData.scrubShadowEntries = scrubShadowSpots.length;   // inspeção/teste
    }
  }

  // ---- pedras ----
  const ROCKS = counts.rocks;
  const rockGeo = new THREE.DodecahedronGeometry(.9, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#7d766c', roughness: .92, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCKS);
  rocks.castShadow = rocks.receiveShadow = true;
  const rockDummy = new THREE.Object3D();
  let ri = 0;
  for (const p of plan.rockSpots.slice(0, ROCKS)) {
    const groundY = terrainHeightAt(p.x, p.z, scenario?.id);
    shadowSpots.push({ x: p.x, y: groundY, z: p.z, sizeX: 1.5 * p.rs, sizeZ: 1.25 * p.rs });
    rockDummy.position.set(p.x, groundY + .9 * p.rockYScale, p.z);
    rockDummy.scale.set(p.rs, p.rockYScale, p.scaleZ);
    rockDummy.rotation.set(p.rotX, p.rotY, p.rotZ);
    rockDummy.updateMatrix();
    rocks.setMatrixAt(ri++, rockDummy.matrix);
  }
  rocks.count = ri;
  scene.add(rocks);

  // Fase 7 — sombras de contato sob árvores/pedras/scrub; F38 — + arbustos
  // (ancoragem no relevo do chão: y=0 na zona plana do jogo, stagger anti-z-fight)
  if (q.contactShadows && shadowSpots.length) {
    const natureShadows = buildContactShadows(scene, shadowSpots);
    scene.userData.natureContactShadows = natureShadows;        // F38 — inspeção/teste
    scene.userData.natureShadowEntries = shadowSpots.length;    // F38 — registro do total
  }

  // ---- nuvens de crepúsculo ----
  const cloudTex = cloudTexture();
  // Nuvem com a cor do clima canônico do mundo (antes: rosa-crepúsculo
  // '#d8b8a8' igual na selva, no deserto e no porto cinza).
  const atmo = atmosphereProfile(scenario?.id);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex, transparent: true, depthWrite: false, opacity: atmo.cloudOpacity,
    color: atmo.cloudColor,
  });
  const cloudGroup = new THREE.Group();
  for (let i = 0; i < q.cloudCount; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(90 + rng.next() * 110, 34 + rng.next() * 40), cloudMat);
    const a = rng.next() * Math.PI * 2, r = 160 + rng.next() * 380;
    c.position.set(Math.cos(a) * r, 120 + rng.next() * 90, Math.sin(a) * r);
    c.rotation.x = -Math.PI / 2;
    c.rotation.z = rng.next() * Math.PI;
    cloudGroup.add(c);
  }
  cloudGroup.userData.drift = true;
  scene.userData.clouds = cloudGroup;
  scene.add(cloudGroup);
}

// Fase 12 — densidade da névoa POR MUNDO: escala com 1/linear para manter a
// MESMA legibilidade na borda do mapa maior (0,0026 → 0,00116 no CIGKV;
// Barburhen mantém 0,0036/linear). Sem isso, o mapa 5× maior ficaria com a
// borda ilegível (a névoa a 380 m seria 3,4× mais densa que a 170 m).
export function fogDensityFor(scenarioId) {
  // Densidade-base do perfil atmosférico do mundo (CIGKV 0,0026 e
  // Barburhen 0,0036 pinados desde a Fase 12/3; Priadus/Ckesalth/Arukheea
  // ganham a assinatura própria — esporos, poeira e névoa marinha).
  return atmosphereProfile(scenarioId).fogDensity / linearScaleFor(scenarioId);
}

// ---------- mundo completo ----------

// Offset do sol em relação ao alvo (jogador): direção CANÔNICA do cenário
// (sunDir × 300 — direção canônica de cada mundo); mundos
// sem sunDir mantêm a posição histórica. O main3d preserva este offset ao
// acompanhar o jogador — antes ele sobrescrevia todos os mundos com o
// mesmo sol baixo (-160,160,-240), contradizendo o céu e o cânone.
export function sunOffsetFor(scenarioId = 'CIGKV') {
  const scenario = resolveScenario(scenarioId);
  if (scenario.sunDir) return { x: scenario.sunDir.x * 300, y: scenario.sunDir.y * 300, z: scenario.sunDir.z * 300 };
  return { x: -160, y: 60, z: -240 };
}

// Âncora do volume de sombra com SNAP de texel: sem snap, o volume desliza
// continuamente com o jogador e as bordas de sombra "nadam" (shimmer).
// Arredondar a âncora à grade do texel mantém cada texel preso ao mundo;
// o deslocamento máximo é meio texel (<6 cm), invisível no gameplay.
export function shadowAnchorFor(x, z, quality = 'high') {
  const { texel } = shadowFrustumFor(quality);
  return { x: Math.round(x / texel) * texel, z: Math.round(z / texel) * texel, texel };
}

// Aplica o frustum do tier à câmera de sombra do sol (build + troca de tier).
export function applyShadowFrustum(sun, quality = 'high') {
  const f = shadowFrustumFor(quality);
  sun.shadow.mapSize.set(f.mapSize, f.mapSize);
  sun.shadow.camera.left = -f.radius; sun.shadow.camera.right = f.radius;
  sun.shadow.camera.top = f.radius; sun.shadow.camera.bottom = -f.radius;
  sun.shadow.camera.near = f.near; sun.shadow.camera.far = f.far;
  sun.shadow.camera.updateProjectionMatrix();
  return f;
}


// CIDADE FANTASMA — causa nº 1 do "não vi nada" (auditoria 2026-12-13):
// campos InstancedMesh vivem na origem com geometria pequena; o passe de
// culling mede a distância até a origem e escondia o campo INTEIRO a
// >110 m do centro — spawn e fecho de Barburhen ficam a ~330 m. A #515
// densificou o invisível. Correção por técnica: dividir campos grandes
// em células com posição real; cull/frustum voltam a decidir por célula
// e só o entorno submete. Tris idênticos, identidade visível.
// Missão CIGKV E1 (2026-12-16): generalizado p/ todos os mundos via
// chunkPolicyFor (cull3d) — CIGKV/Ckesalth/Arukheea em células de 100 m
// com esfera da nuvem (cloudCull: o passe mede até a instância mais
// próxima, não até o centro da célula — sem isso instância a 40 m some
// porque o centro da célula está a 115 m). Campos DINÂMICOS ficam fora:
// visible=false no build (sombras em banda/impostores de grama, cujo
// update() por frame escreve no mesh original) e geometria com
// instanceAlpha (alpha por instância remapearia errado por célula).
// Limiar 12 (era 24): campo de 20 árvores × 400 tris espalhado por 856 m
// era o mesmo bug em miniatura — invisível no spawn, 8k tris no centro.
export function chunkInstancedFields(scene, cellSize = 100, { cullRadiusM = null, cloudCull = false } = {}) {
  scene.updateMatrixWorld(true);
  const targets = [];
  scene.traverse((o) => {
    if (!o.isInstancedMesh || o.count < 12 || !o.parent || o.visible === false) return;
    if (o.geometry?.attributes?.instanceAlpha) return; // dinâmico por instância
    for (let a = o; a; a = a.parent) if (a.userData?.noCull) return; // marcos/avatares intactos
    const pe = o.parent.matrixWorld.elements;
    const parentIdentity = Math.abs(pe[12]) < .01 && Math.abs(pe[13]) < .01 && Math.abs(pe[14]) < .01
      && Math.abs(pe[0] - 1) < .01 && Math.abs(pe[5] - 1) < .01 && Math.abs(pe[10] - 1) < .01;
    if (!parentIdentity) return;
    const arr = o.instanceMatrix.array;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < o.count; i++) {
      const x = arr[i * 16 + 12], z = arr[i * 16 + 14];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    if (Math.max(maxX - minX, maxZ - minZ) < cellSize * 1.1) return;
    targets.push(o);
  });
  let created = 0;
  for (const mesh of targets) {
    const arr = mesh.instanceMatrix.array;
    const cells = new Map();
    for (let i = 0; i < mesh.count; i++) {
      const x = arr[i * 16 + 12], z = arr[i * 16 + 14];
      const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(i);
    }
    if (cells.size < 2) continue;
    const parent = mesh.parent;
    for (const [key, indices] of cells) {
      const [gx, gz] = key.split(',').map(Number);
      const cx = (gx + .5) * cellSize, cz = (gz + .5) * cellSize;
      const chunk = new THREE.InstancedMesh(mesh.geometry, mesh.material, indices.length);
      chunk.name = mesh.name;
      chunk.position.set(cx, 0, cz);
      chunk.castShadow = mesh.castShadow;
      chunk.receiveShadow = mesh.receiveShadow;
      chunk.renderOrder = mesh.renderOrder;
      chunk.visible = mesh.visible;
      chunk.userData = {
        ...mesh.userData, instancedChunk: true, cell: key, cellSize,
        ...(cloudCull ? { cloudCull: true } : {}),
        ...(cullRadiusM ? { cullRadiusM } : {}),
      };
      const out = chunk.instanceMatrix.array;
      indices.forEach((src, dst) => {
        out.set(arr.subarray(src * 16, src * 16 + 16), dst * 16);
        out[dst * 16 + 12] -= cx;
        out[dst * 16 + 14] -= cz;
      });
      chunk.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        chunk.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(indices.length * 3), 3);
        const src = mesh.instanceColor.array;
        indices.forEach((sIdx, dIdx) => chunk.instanceColor.array.set(src.subarray(sIdx * 3, sIdx * 3 + 3), dIdx * 3));
        chunk.instanceColor.needsUpdate = true;
      }
      // E1 — esfera EXATA da nuvem de instâncias da célula: o renderer
      // (frustum da câmera E do shadow map) e o passe de cull (cloudCull)
      // decidem por ela. Antes frustumCulled=false submetia toda célula
      // visível atrás da câmera e no shadow map. +0,5 m de folga p/ sway.
      chunk.computeBoundingSphere();
      if (chunk.boundingSphere) chunk.boundingSphere.radius += .5;
      chunk.frustumCulled = true;
      parent.add(chunk);
      created++;
    }
    parent.remove(mesh);
  }
  return created;
}

// F2 cânone CIGKV (2026-12-17) — terminais ZEX INSTANCIADOS.
// Antes: 1 grupo por terminal (base+pilar+tela = 3 draws cada) — com os
// 15 terminais canônicos do CIGKV seriam 45 draws; Barburhen já pagava
// esses 45. Agora são 3 famílias instanciadas (corpo base+pilar fundido
// com vertex colors, tela, anel holo no chão) = 3 draws para QUALQUER
// contagem (CIGKV 9→3 draws mesmo subindo de 3 p/ 15 terminais; tris
// 108→870, pagos pelos faróis octaédricos — envelope low intacto).
// O grupo é noCull: objetivo/marco nunca some pelo passe de cull nem é
// fatiado pelo chunking (3 draws sempre submetidos, frustum pela esfera
// da nuvem). Zero PointLight: a leitura é emissivo, como no cânone
// (terminal físico + tela holo "XP / EXTRACTION ZONE").
// Cor da tecnologia: no CIGKV a tela/anel são CIANO holográfico — a cor
// canônica do RTF e o contraste frio contra a luz dourada do #556 (antes
// verde #39ff88, fora da paleta do mundo); os demais mundos mantêm o
// verde histórico até as suas frentes de identidade. A tela de cada
// terminal encara o centro do mapa (quem vem do interior lê a tela); o
// central mantém a face p/ o sul (abordagem do desembarque).
export function buildTerminalField(terminals, scenarioId = 'CIGKV') {
  const holo = scenarioId === 'CIGKV' ? '#22d3ee' : '#39ff88';
  // corpo fundido: base + pilar num só draw (vertex colors preservam os
  // dois tons de metal do terminal histórico)
  const coloredBox = (w, h, d, hex, y) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.translate(0, y, 0);
    const c = new THREE.Color(hex);
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  };
  const bodyGeo = mergeGeometries([
    coloredBox(1.1, .5, 1.1, '#2a2d33', .25),
    coloredBox(.5, 1.5, .5, '#1d2024', 1.2),
  ]);
  const parts = [
    { name: 'zex-body', geo: bodyGeo,
      mat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .65, roughness: .45 }),
      local: new THREE.Vector3(0, 0, 0), rotX: 0, shadow: true },
    // tela = plano emissivo (2 tris, DoubleSide): a caixa histórica custava
    // 12 tris/terminal sem leitura extra a distância de interação
    { name: 'zex-screen', geo: new THREE.PlaneGeometry(.56, .7),
      mat: new THREE.MeshStandardMaterial({ color: '#0a1a12', emissive: holo, emissiveIntensity: 1.2, roughness: .3, side: THREE.DoubleSide }),
      local: new THREE.Vector3(0, 1.55, .26), rotX: -.25, shadow: false },
    { name: 'zex-holoring', geo: new THREE.RingGeometry(.82, 1.02, 16),
      mat: new THREE.MeshBasicMaterial({ color: holo, transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide }),
      local: new THREE.Vector3(0, .04, 0), rotX: -Math.PI / 2, shadow: false },
  ];
  const group = new THREE.Group();
  group.name = 'zexTerminals';
  group.userData.noCull = true; // marco/objetivo: fora do cull e do chunking
  const m = new THREE.Matrix4(), yawM = new THREE.Matrix4(), partM = new THREE.Matrix4();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (const part of parts) {
    const mesh = new THREE.InstancedMesh(part.geo, part.mat, terminals.length);
    mesh.name = part.name;
    mesh.castShadow = part.shadow;
    mesh.receiveShadow = part.shadow;
    terminals.forEach((t, i) => {
      const yaw = t.nearMonolith ? 0 : Math.atan2(-t.x, -t.z); // tela p/ o centro
      yawM.makeRotationY(yaw).setPosition(t.x, 0, t.z);
      q.setFromEuler(e.set(part.rotX, 0, 0));
      partM.compose(part.local, q, one);
      mesh.setMatrixAt(i, m.multiplyMatrices(yawM, partM));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  group.userData.terminalCount = terminals.length;
  group.userData.holoColor = holo;
  return group;
}

export function buildScene(seed, scenarioId = 'CIGKV', renderer = null, quality = 'high', options = {}) {
  const scenario = resolveScenario(scenarioId);
  const q = qualityTier(quality);
  const layout = getWorldLayout(seed, scenario.id);
  const scene = new THREE.Scene();
  // FIX "mundo vermelho" (parte 2): density 0.0035 deixava o solo a 200-400 m
  // com 39-86% do fogColor quente durante a QUEDA LIVRE — o mapa inteiro
  // ficava vermelho do alto. 0.0026 mantém a leitura de profundidade no chão
  // (30 m ≈ 0.6%) e devolve a visibilidade do mapa no paraquedas.
  // Fase 12: a densidade vem de fogDensityFor (1/linear — mesma legibilidade na borda maior).
  scene.fog = new THREE.FogExp2(new THREE.Color(scenario.fogColor), fogDensityFor(scenario.id));
  scene.userData.scenarioId = scenario.id;
  scene.userData.mapLabel = scenario.mapLabel;

  scene.add(createSky(scenario));

  // F41 — perfil de luz POR CENÁRIO (lightingProfile): sol/hemisfério/fills
  // calibrados pelo mood de cada mundo; a baseline CIGKV fica preservada no
  // seu perfil (Barburhen trocou o golden hour F7 pelo nublado frio da Fase 3).
  // Exposição e IBL vão no userData p/ o main3d (ACES) e o nightBase capturar.
  const lp = lightingProfile(scenario.id);
  scene.userData.lighting = lp;
  scene.userData.atmosphere = atmosphereProfile(scenario.id);
  const sun = new THREE.DirectionalLight(lp.sunColor, lp.sunIntensity);
  // A direcional acompanha o sunDir canônico do cenário (CIGKV: sol
  // baixo dourado); mundos sem sunDir mantêm a posição histórica.
  const sunOff = sunOffsetFor(scenario.id);
  sun.position.set(sunOff.x, sunOff.y, sunOff.z);
  sun.castShadow = true;
  // Volume de sombra POR TIER centrado na ação (o sol acompanha o jogador):
  // ±60/80/100 m em vez da arena inteira (±150/±335 m) — texel até ~5× mais
  // denso no CIGKV high (0,33 → 0,098 m) sem custo extra de GPU.
  scene.userData.shadowFrustum = applyShadowFrustum(sun, quality);
  // F41 — normalBias mata acne nas cápsulas curvas dos personagens; o bias
  // negativo cai pela metade (peter-panning menor nas bases dos props).
  sun.shadow.bias = lp.shadowBias;
  sun.shadow.normalBias = lp.shadowNormalBias;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(lp.hemiSky, lp.hemiGround, lp.hemiIntensity);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(lp.fillColor, lp.fillIntensity);
  fill.position.set(140, 80, 180);
  scene.add(fill);
  const back = new THREE.DirectionalLight(lp.backColor, lp.backIntensity);
  back.position.set(60, 50, 240);
  scene.add(back);

  // ---- terreno (Fase 23: relevo por elevação FORA da área jogável; plano
  // jogável permanece y=0 exato — entidades/sombras/loot intactos) ----
  // IDENTIDADE 2026-12-13 — segmentos do terreno por tier: o relevo vive
  // FORA da área jogável (plano exato dentro); low 96→64 segmentos libera
  // ~10k tris p/ densificar Barburhen sem apagar marco (regra dura).
  // Cidade fantasma: o relevo vive FORA da área jogável (plano exato
  // dentro), então Barburhen financia a microgeometria do primeiro quadro
  // com segmentos de horizonte (low 64→44, medium 96→64) — técnica, nunca
  // remoção de marco. High mantém 96.
  // Correção main 2026-12-18: soma #582+#584+#585 estourou o teto Low
  // do CIGKV em 1.009 tris (183.009 c/ GLBs). Financia por técnica, no
  // precedente de Barburhen: segmentos de horizonte do CIGKV low 64→58
  // (−1.464 tris; relevo só fora da área jogável, plano y=0 intacto).
  // Vale F1 — financiamento declarado (VALE_F1_PLAN.financing): o patch
  // fino do vale + estrutura são pagos com segmentos de horizonte do
  // CIGKV (Medium/High 96→84; Low 58→34 na F1 e 34→22 na correção
  // areia-movediça, que sobe o patch p/ 48×52 em todos os tiers),
  // nunca removendo marco. Medido seed 555 no teste da frente.
  const terrainSegments = scenario.id === 'Barburhen'
    ? (q.grassFactor <= .35 ? 44 : q.grassFactor < 1 ? 64 : 96)
    : scenario.id === 'CIGKV'
      ? (q.grassFactor <= .35 ? 22 : 84)
      : (q.grassFactor <= .35 ? 64 : 96);
  const ground = buildTerrain(scenario, { segments: terrainSegments });
  scene.add(ground);
  if (scenario.id === 'CIGKV') {
    const patch = buildValeTerrainPatch(scenario, quality, ground.material);
    if (patch) scene.add(patch);
    const vale = buildValeMirante(scenario);
    if (vale) scene.add(vale);
  }

  // praça central — Fase 58: asfalto APENAS nos mundos urbanos (cânon README);
  // mundos de natureza recebem a clareira do PRÓPRIO bioma (textura F49),
  // eliminando a última mancha urbana no meio da selva/deserto/ilha.
  // Geometria intacta (r=34): terminal ZEX, avoidance de dressing e contratos
  // espaciais continuam idênticos — apenas o MATERIAL é fiel ao mundo.
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(34, 40),
    centralPlazaMaterial(scenario.id)
  );
  plaza.name = 'central-plaza';
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = .02;
  plaza.receiveShadow = true;
  scene.add(plaza);

  // Fase 6 — viação (estradas/calçadas/faixas) por cima do terreno
  buildRoads(scene, layout, scenario.id);

  // ---- estruturas ----
  const surface = biomeSurfaceProfile(scenario.id);
  // Cidade fantasma (vereditos 2026-12-14, união #521+#522): a parede de
  // Barburhen é a família weathered (abaixo) com UV em metros reais
  // (userData.ghostWall + scaleBoxUVs) — concreto genérico aqui é só o
  // baseline dos outros mundos, sobrescrito em Barburhen.
  const concrete = concreteMaterial(2.2);
  const concrete2 = concreteMaterial(1.4);
  const metalRust = metalMaterial('#7a4a2b');
  const metalBlue = metalMaterial('#31556b');
  const metalGreen = metalMaterial('#3d5a3a');
  const metalGray = metalMaterial('#4c4f55');
  for (const m of [concrete, concrete2]) { m.roughness = surface.concrete; m.envMapIntensity = surface.env; }
  for (const m of [metalRust, metalBlue, metalGreen, metalGray]) {
    m.roughness = surface.metal; m.metalness = surface.metalness; m.envMapIntensity = surface.env;
  }
  const winTex = windowsTexture({ broken: scenario.id === 'Barburhen' });
  const crateTex = crateTexture();

  const mats = {
    barrack: concrete,
    hangar: concrete2,
    warehouse: metalGray,
    tower: concrete,
    ruin: (() => { const m = concrete2.clone(); m.color = new THREE.Color('#b0a89a'); m.roughness = .95; return m; })(),
    depot: metalRust,
    wall: concrete,
    barrier: concrete2,
    crate: new THREE.MeshStandardMaterial({ map: crateTex, roughness: .85 }),
    container: null,
    silo: metalGray,
    pavilion: metalGreen,
    monolith: (() => { const m = metalBlue.clone(); m.roughness = .4; m.metalness = .6; m.emissive = new THREE.Color('#1a2e3a'); m.emissiveIntensity = .5; return m; })(),
    building: scenario.id === 'Barburhen'
      ? new THREE.MeshStandardMaterial({ map: winTex, roughness: .92 }) // fantasma: nada aceso
      : scenario.id === 'CIGKV'
        ? new THREE.MeshStandardMaterial({ map: windowsTexture({ mode: 'abandoned', seed: 'cigkv:building:0' }), roughness: .72, metalness: .05 })
        : new THREE.MeshStandardMaterial({ map: winTex, roughness: .8, emissive: '#ffd28a', emissiveMap: winTex, emissiveIntensity: .55 }),
  };
  const containerMats = [metalRust, metalBlue, metalGreen, metalGray];

  // ---- envelhecimento das construções (vereditos Lucas 2026-12-14) ----
  // Barburhen (cidade fantasma) e CIGKV (vila militar abandonada em dia
  // claro): cada família ganha N variantes semeadas (N/tamanho por tier) e
  // cada estrutura escolhe a sua por hash da âncora — vizinhas não repetem
  // mancha/rachadura/musgo. Zero geometria nova: só textura. A calibração
  // difere por mundo (seedPrefix + kind painted no CIGKV): importar a
  // identidade fantasma pastel seria trocar um erro por outro.
  let containerWeathered = null;
  if (scenario.id === 'CIGKV') {
    const w = q.weathering ?? { size: 256, variants: 4, featureScale: 1 };
    const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
      kind, base, size: w.size, variants: w.variants, repeatX,
      featureScale: w.featureScale, seedPrefix: 'cigkv', ...extra,
    });
    const tinted = (family, color, extra) => family.map((m) => weatheredTint(m, color, extra));
    const concreteFam = fam('concrete', '#8d8a84', 1);
    const paintedFam = fam('painted', '#e8e2d4', 1, { rough: .92 });
    const ruinFam = fam('ruin', '#948b78', 1, { rough: .97 });
    const metalFam = fam('metal', '#b0aca6', 1.8, { rough: .66, metal: .3 });
    const canvasFam = fam('canvas', '#8a8a72', 1.6, { rough: .96 });
    // UV em metros reais (meterUV) nas estruturas; volume baixo usa o arco
    // vertical inteiro do perfil (fullVertical no loop de estruturas).
    mats.barrack = tinted(paintedFam, '#d8c9a8');       // quartel reboco areia gasto
    mats.hangar = tinted(concreteFam, '#b3aca0');
    mats.tower = mats.wall = concreteFam;
    mats.barrier = tinted(concreteFam, '#c2bcb0');
    mats.ruin = ruinFam;
    mats.warehouse = mats.silo = tinted(metalFam, '#6a7076', { rough: .62 });
    mats.depot = tinted(metalFam, '#a06844', { rough: .7 });
    mats.pavilion = tinted(canvasFam, '#7a8464', { rough: .96, metal: 0 });
    for (const entry of [mats.barrack, mats.hangar, mats.tower, mats.barrier, mats.ruin]) {
      for (const m of entry) m.userData.meterUV = true;
    }
    mats.building = Array.from({ length: w.variants }, (_, v) => {
      const map = windowsTexture({ mode: 'abandoned', seed: `cigkv:building:${v}` });
      map.repeat.set(2, 1);
      return new THREE.MeshStandardMaterial({ map, roughness: .72, metalness: .05 });
    });
    containerWeathered = ['#a06844', '#466a84', '#527a52', '#5c6066']
      .map((color) => tinted(metalFam, color));
    scene.userData.weathering = { world: 'CIGKV', size: w.size, variants: w.variants, featureScale: w.featureScale };
  }
  if (scenario.id === 'Barburhen') {
    const w = q.weathering ?? { size: 256, variants: 4, featureScale: 1 };
    const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
      kind, base, size: w.size, variants: w.variants, repeatX, featureScale: w.featureScale, ...extra,
    });
    const tinted = (family, color, extra) => family.map((m) => weatheredTint(m, color, extra));
    const concreteFam = fam('concrete', '#8d8a84', 1) // repeat 1: escala vem do UV em metros (contrato #521);
    const ruinFam = fam('ruin', '#948b78', 1, { rough: .97 });
    const metalFam = fam('metal', '#b0aca6', 1.8, { rough: .66, metal: .3 });
    // contrato #521: parede fantasma = UV em metros reais (scaleBoxUVs
    // nos boxes/caps), marcado nas famílias e nos clones tingidos.
    mats.barrack = mats.tower = mats.wall = concreteFam;
    mats.hangar = mats.barrier = tinted(concreteFam, '#b3aca0');
    for (const m of [...concreteFam, ...ruinFam, ...mats.hangar]) m.userData.ghostWall = true;
    mats.ruin = ruinFam;
    mats.warehouse = mats.silo = tinted(metalFam, '#6a7076', { rough: .62 });
    mats.depot = tinted(metalFam, '#a06844', { rough: .7 });
    mats.pavilion = tinted(metalFam, '#5c6e54', { rough: .72, metal: .22 });
    mats.building = Array.from({ length: w.variants }, (_, v) => {
      const map = windowsTexture({ broken: true, seed: `barburhen:building:${v}` });
      map.repeat.set(2, 1);
      return new THREE.MeshStandardMaterial({ map, roughness: .94 });
    });
    containerWeathered = ['#a06844', '#466a84', '#527a52', '#5c6066']
      .map((color) => tinted(metalFam, color));
    scene.userData.weathering = { world: 'Barburhen', size: w.size, variants: w.variants, featureScale: w.featureScale };
  }
  if (scenario.id === 'Ckesalth') {
    // CKESALTH REALISMO (Fase 12.3): mesma gramática de Barburhen/CIGKV com
    // identidade do deserto — resort em reboco desbotado pelo sol, pedra-mesa
    // clara, refinaria em metal corroído pelo calor, lona beduína e fachada
    // SEM janela acesa ao meio-dia (o emissive histórico era o xadrez do W3).
    const w = q.weathering ?? { size: 256, variants: 4, featureScale: 1 };
    const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
      kind, base, size: w.size, variants: w.variants, repeatX,
      featureScale: w.featureScale, seedPrefix: 'ckesalth', ...extra,
    });
    const tinted = (family, color, extra) => family.map((m) => weatheredTint(m, color, extra));
    const stuccoFam = fam('stucco', '#e6d9bc', 1, { rough: .94 });
    const sandstoneFam = fam('sandstone', '#e2d2ac', 1, { rough: .96 });
    const heatFam = fam('heatmetal', '#a89c8c', 1.8, { rough: .68, metal: .34 });
    const bedouinFam = fam('bedouin', '#cbb490', 1.4, { rough: .97 });
    mats.barrack = tinted(stuccoFam, '#e3d2ac');        // resort/vila em reboco gasto
    mats.hangar = tinted(stuccoFam, '#cdbb96');
    mats.tower = mats.wall = sandstoneFam;              // pedra-mesa estratificada clara
    mats.barrier = tinted(sandstoneFam, '#d3be92');
    mats.ruin = tinted(sandstoneFam, '#bfa87c', { rough: .97 });
    mats.warehouse = mats.silo = tinted(heatFam, '#7a7468', { rough: .62, metal: .4 });
    mats.depot = tinted(heatFam, '#a06844', { rough: .72 });
    mats.pavilion = tinted(bedouinFam, '#b8a078', { rough: .97, metal: 0 });
    for (const entry of [mats.barrack, mats.hangar, mats.tower, mats.barrier, mats.ruin]) {
      for (const m of entry) m.userData.meterUV = true;
    }
    mats.building = Array.from({ length: w.variants }, (_, v) => {
      const map = windowsTexture({ mode: 'desert', seed: `ckesalth:building:${v}` });
      map.repeat.set(2, 1);
      return new THREE.MeshStandardMaterial({ map, roughness: .9, metalness: .02 });
    });
    containerWeathered = ['#a06844', '#6b6252', '#7d6a4a', '#5c564c']
      .map((color) => tinted(heatFam, color));
    scene.userData.weathering = { world: 'Ckesalth', size: w.size, variants: w.variants, featureScale: w.featureScale };
  }
  if (scenario.id === 'Arukheea') {
    // ARUKHEEA REALISMO (Fase 12.4): mesma gramática de Barburhen/CIGKV/
    // Ckesalth com identidade da ilha-prisão — pedra/concreto com salitre
    // e musgo de base, metal de porto enferrujado pelo sal, rocha
    // costeira molhada nas ruínas e fachada de porto SEM janela acesa
    // (a luz perpétua do Sol da Noite é local aos holofotes da prisão;
    // o emissive histórico era o xadrez do W4). UV em metros (meterUV).
    const w = q.weathering ?? { size: 256, variants: 4, featureScale: 1 };
    const fam = (kind, base, repeatX, extra = {}) => weatheredFamily({
      kind, base, size: w.size, variants: w.variants, repeatX,
      featureScale: w.featureScale, seedPrefix: 'arukheea', ...extra,
    });
    const tinted = (family, color, extra) => family.map((m) => weatheredTint(m, color, extra));
    const saltStoneFam = fam('saltstone', '#9a9a94', 1, { rough: .93 });
    const wetRockFam = fam('wetrock', '#6a7278', 1, { rough: .62 });
    const saltMetalFam = fam('saltmetal', '#a89c90', 1.8, { rough: .7, metal: .34 });
    const thatchFam = fam('thatch', '#c9b183', 1.4, { rough: .96 });
    mats.barrack = tinted(saltStoneFam, '#7d7d76');       // quartel da prisão em pedra salgada
    mats.hangar = tinted(saltStoneFam, '#6e726e');
    mats.tower = mats.wall = saltStoneFam;                 // torre/muro da prisão
    mats.barrier = tinted(saltStoneFam, '#8a8a84');
    mats.ruin = tinted(wetRockFam, '#5c6468', { rough: .68 }); // ruína de rocha costeira molhada
    mats.warehouse = mats.silo = tinted(saltMetalFam, '#6a7076', { rough: .66, metal: .36 });
    mats.depot = tinted(saltMetalFam, '#8a5a3a', { rough: .74, metal: .3 });
    mats.pavilion = tinted(thatchFam, '#8a7444', { rough: .96, metal: 0 });
    for (const entry of [mats.barrack, mats.hangar, mats.tower, mats.barrier, mats.ruin]) {
      for (const m of entry) m.userData.meterUV = true;
    }
    mats.building = Array.from({ length: w.variants }, (_, v) => {
      const map = windowsTexture({ mode: 'harbor', seed: `arukheea:building:${v}` });
      map.repeat.set(2, 1);
      return new THREE.MeshStandardMaterial({ map, roughness: .76, metalness: .06 });
    });
    containerWeathered = ['#8a5a3a', '#46606e', '#4e6656', '#5c6066']
      .map((color) => tinted(saltMetalFam, color));
    scene.userData.weathering = { world: 'Arukheea', size: w.size, variants: w.variants, featureScale: w.featureScale };
  }
  // material (possivelmente família de variantes) resolvido por construção
  const matFor = (s, entry) => Array.isArray(entry)
    ? entry[weatheredVariantIndex(`${seed}:${s.kind}:${s.x}:${s.z}`, entry.length)]
    : entry;

  // Fase 6 — envmap coerente com o céu do cenário (antes: RoomEnvironment genérico)
  if (renderer) {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.add(createSky(scenario));
      const envGround = new THREE.Mesh(new THREE.CircleGeometry(80, 24),
        new THREE.MeshBasicMaterial({ color: scenario.groundTint === '#ffffff' ? '#4a4030' : scenario.groundTint }));
      envGround.rotation.x = -Math.PI / 2; envGround.position.y = -4;
      envScene.add(envGround);
      scene.environment = pmrem.fromScene(envScene, .04).texture;
      scene.environmentIntensity = lp.envIntensity; // F41 — IBL por cenário (antes .45 fixo)
      pmrem.dispose();
    } catch { /* fallback: materiais seguem sem envmap */ }
  }

  // Fase 4/6/7 — natureza, cordilheira e props (com tier de qualidade)
  buildNature(scene, layout, new SeededRng(`${seed}:nature`), q, scenario);
  buildMountains(scene, scenario);
  buildProps(scene, layout, q);
  // Fase 22 — cenários vivos: kits por distrito DENTRO da arena (zero colliders)
  // F40 — as sombras do dressing entram nas BANDAS DE DISTÂNCIA (buildBandContactShadows,
  // F39): mesma textura F7, alpha por instância — o disco a 200m era moiré.
  // Lista acumulada em scene.userData.dressingBandShadows (main3d chama
  // update() 1×/frame por handle); ancoragem no relevo (terreno + 12mm).
  buildDistrictDressing(scene, layout, scenario, q, {
    contactShadows: (entries) => buildContactShadows(scene, entries),
    bandContactShadows: (entries) => {
      const band = buildBandContactShadows(
        scene,
        entries.map((e) => ({ ...e, y: terrainHeightAt(e.x, e.z, scenario.id) + .012 })),
        { opacity: .5, nearDist: 30, farDist: 90 },
      );
      if (band) {
        (scene.userData.dressingBandShadows ??= []).push(band);
        scene.userData.dressingShadowEntries = (scene.userData.dressingShadowEntries ?? 0) + entries.length;
      }
      return band;
    },
  });
  // Barburhen cidade fantasma: chão modelado, flora dominante, madeira
  // apodrecida e envelhecimento das estruturas (só Barburhen, só visual).
  buildBarburhenGhostTown(scene, layout, scenario, q);
  buildPriadusSwamp(scene, layout, scenario, q); // Fase 12.2 (só Priadus)
  // Task 65 — fauna canônica por mundo: ratos/gaivotas/gafanhotos/mosquitos
  // (dedo-duro do README), jacarés (Priadus), tubarões + esqueletos de baleia
  // (Arukheea), moscas (Barburhen), escorpiões (Ckesalth), caranguejos (Arukheea).
  // ZERO colliders — fauna é ambiente; animators em scene.userData.fauna
  // (main3d tick 1×/frame + setAgitation pela zona).
  buildFauna(scene, layout, scenario, q);
  // Mascotes de Guilda Fatia 1: presença N1 Barburhen atrás de flag
  // (options.mascotsPreview via ?mascots=1); sem flag = cena intacta.
  buildGuildMascotPresence(scene, layout, scenario, options);
  // Flora carnívora (Priadus — README "flora carnívora"): pitcher + snap-trap
  // na Área Pantanosa / Bosque. Animators em scene.userData.carniflora.
  buildCarnivorousFlora(scene, layout, scenario, q);
  // Fase 8/16 — tráfego urbano estático (silhueta automotiva real)
  buildTraffic(scene, layout, q);
  // Fase 16 (P1) — marcos de mundo: identidade visual de cada cenário no horizonte
  buildWorldMarks(scene, layout, scenario, q); // q inteiro: marcos CIGKV usam weathering do tier
  // Passo 3 (auditoria de mundos) — hazards AMBIENTES visíveis por mundo
  // (chuva ácida, névoa de esporos, fumaça tóxica, maré) — gramática F33,
  // escalados por preset; animators em scene.userData.ambientHazards
  // (main3d ticka 1×/frame, na mesma cadência dos marcos).
  buildAmbientHazards(scene, layout, scenario, quality);

  // Fase 23 — interiores reais: cascas com porta/mobília substituem a caixa
  // sólida das estruturas-habitação (colliders do layout intactos)
  const interiors = buildInteriors(scene, layout, scenario, q);

  // Performance (veredito 2026-12-14): caixas/caps/antenas das estruturas
  // nascem num grupo próprio e são fundidas por material no fim do loop —
  // mesma geometria, dezenas de submits a menos. Beacons ficam fora
  // (material pulsa por frame no main3d).
  const structGroup = new THREE.Group();
  structGroup.name = 'structures';
  for (const s of layout.structures) {
    const shellSpec = interiors.shells.get(s);
    if (shellSpec) {
      // Fase 23 — casca habitável no lugar da caixa (mesma transform; o sim
      // continua tratando a estrutura como sólida, exatamente como antes)
      const host = buildShellHost(s, shellSpec, interiors.mats);
      interiors.group.add(host);
      // Fase 25 — folha de porta registrada p/ o animator (abrir/fechar/quebrar)
      if (host.userData.doorHandle) interiors.doors.set(host.userData.doorHandle.id, host.userData.doorHandle);
      // Fase 26 — painéis de vidro registrados p/ o visual de estilhaço
      for (const gp of host.userData.glassPanels ?? []) if (gp.id) interiors.glass.set(gp.id, gp.mesh);
    } else {
      const mat = s.kind === 'container'
        ? (containerWeathered
          ? containerWeathered[s.variant % 4][weatheredVariantIndex(`${seed}:container:${s.x}:${s.z}`, containerWeathered[0].length)]
          : containerMats[s.variant % 4])
        : matFor(s, mats[s.kind] ?? mats.wall);
      const geo = new THREE.BoxGeometry(s.w, s.h, s.d);
      if (mat?.userData?.ghostWall) scaleBoxUVs(geo, s.w, s.h, s.d);
      else if (mat?.userData?.meterUV) scaleBoxUVs(geo, s.w, s.h, s.d, 6, { fullVertical: s.h < 6 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(s.x, s.yMin + s.h / 2, s.z);
      mesh.rotation.y = s.rot ?? 0;
      mesh.castShadow = true; mesh.receiveShadow = true;
      structGroup.add(mesh);
    }
    if (s.h >= 6 && s.kind !== 'monolith' && !shellSpec) { // Fase 23 — cascas têm teto próprio
      const capMat = matFor(s, mats.wall);
      const capGeo = new THREE.BoxGeometry(s.w * 1.04, .5, s.d * 1.04);
      if (capMat?.userData?.ghostWall) scaleBoxUVs(capGeo, s.w * 1.04, .5, s.d * 1.04);
      else if (capMat?.userData?.meterUV) scaleBoxUVs(capGeo, s.w * 1.04, .5, s.d * 1.04, 6, { fullVertical: true });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(s.x, s.yMin + s.h + .25, s.z);
      cap.rotation.y = s.rot ?? 0; // tampa acompanha a pegada girada (colisão 2026-12-14)
      cap.castShadow = true; cap.receiveShadow = true;
      structGroup.add(cap);
    }
    // torre de sniper: telhado é espaço de gameplay (parapeto) — sem antena
    // A3: ruína não ganha antena/farol no topo — paredes quebradas não
    // sustentam mastro (flutuava sobre a laje colapsada no Parque)
    if (s.h >= 8 && s.canonicalType !== 'sniper' && s.kind !== 'ruin') {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 4.5, 6), matFor(s, mats.silo));
      ant.position.set(s.x + s.w * .3, s.yMin + s.h + 2.2, s.z + s.d * .3);
      structGroup.add(ant);
      // F2 orçamento: farol de 0,18 m no topo da torre não precisa de
      // esfera 8×8 (112 tris); octaedro (8 tris) lê igual a distância e
      // paga os tris dos 15 terminais ZEX dentro do envelope low (182k).
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(.2),
        new THREE.MeshBasicMaterial({ color: '#ff3d52' }));
      beacon.position.set(s.x + s.w * .3, s.yMin + s.h + 4.5, s.z + s.d * .3);
      beacon.name = 'beacon';
      scene.add(beacon);
      scene.userData.beacons = scene.userData.beacons || [];
      scene.userData.beacons.push(beacon);
    }
  }

  mergeStaticMeshes(structGroup);
  scene.add(structGroup);

  // Fase 6 — fachadas detalhadas por cima das estruturas (depois dos meshes base)
  // Fase 23 — shells recebem o Set p/ pular porta pintada (agora é vão real)
  buildFacades(scene, layout, interiors.shells, scenario.id);

  // Fase 24 — raios de luz pelas janelas (poça no piso, respiração suave;
  // 2 draw calls, gate por tier via q.lightFactor)
  buildLightShafts(scene, layout, scenario, interiors, q);

  // ---- grama em TUFOS com LOD de distância (Fase 31/32): 3 lâminas curvadas
  // por tufo, plantio em clumps (moitas) e vento por shader — mata de
  // produção. Fase 32: o campo é dividido em CHUNKS de 25m com 3 tiers pela
  // distância da câmera — full (<28m), sparse (28-58m, fração .4) e hidden
  // (>=58m, render 0). O plantio gera spots; buildGrassFieldLOD monta tudo.
  const bladeTex = grassBladeTexture();
  // IDENTIDADE Barburhen 2026-12-13: o campo de grama era fixo em ±200 m
  // (vão 1×) — o spawn do Industrial (179,280) nascia FORA da grama e a
  // arena 5× lia vazia. Barburhen planta no vão do mundo com contagem
  // ×1,83 (o LOD por chunk protege o frame: full <28 m, hidden ≥110 m).
  // Fase 12.2 + CIGKV REALISMO (#532): o vão da grama acompanha o tamanho
  // do mundo em qualquer mundo 5× (Priadus spawn z=280 e CIGKV z=335
  // nasceriam fora do vão fixo de 400 m — desembarque sobre terra lisa).
  // Intervenção #533 (2026-12-15): a resolução do merge com a main pós-#532
  // manteve "Barburhen||Priadus" e apagou o CIGKV das condições da grama sem
  // quebrar sintaxe (contrato perdido, lição da #522) — os três mundos 5×
  // plantam no vão do mundo, cada um com sua contagem provada.
  // Fauna/Flora IA: TODOS os mundos são 5× (Fase 12 completa) — Ckesalth e
  // Arukheea ficaram no vão fixo de 400 m e o desembarque nascia fora do
  // capim. Mesmo vão do mundo, mesma contagem (LOD por chunk protege).
  const grassSpan = (layout.size ?? 400) - 16;
  const GRASS = Math.max(240, Math.round((scenario.id === 'Barburhen' ? 2750 : scenario.id === 'Priadus' ? 2600 : scenario.id === 'CIGKV' ? 1950 : 2300) * q.grassFactor));
  const seedRng = { s: 12345, next() { this.s = (this.s * 1103515245 + 12345) & 0x7fffffff; return this.s / 0x7fffffff; } };
  const grassSpots = []; // {x,z,y,rot,s,sy,tintJitter} — clumps de 6-14 tufos
  let placed = 0, clumps = 0;
  // Cidade fantasma: vitrine determinística de grama ao redor do pouso e no
  // corredor (atrás e à frente do spawn) — chunk sorteado deixava o primeiro
  // quadro sem capim legível. Conta dentro do GRASS, não soma tris.
  if (layout.playerSpawn) {
    const spawn = layout.playerSpawn;
    const len = Math.hypot(spawn.x, spawn.z) || 1;
    const ux = -spawn.x / len, uz = -spawn.z / len, vx = -uz, vz = ux;
    for (let i = 0; i < 28 && placed < GRASS; i++) {
      const along = -18 + i * 3.6;
      // CIGKV: lateral fora da rua de terra central (x≈5) e do eixo da
      // Torre — capim flanqueia o corredor sem invadir o raycast do POI.
      const lateral = scenario.id === 'CIGKV'
        ? (i % 2 ? 1 : -1) * (10 + (i % 5) * 5)
        : (i % 2 ? 1 : -1) * (8 + (i % 5) * 5);
      const cx = spawn.x + ux * along + vx * lateral;
      const cz = spawn.z + uz * along + vz * lateral;
      for (let k = 0; k < 7 && placed < GRASS; k++) {
        const a = seedRng.next() * Math.PI * 2;
        const rad = seedRng.next() * 2.6;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if ((layout.placementColliders ?? layout.colliders).some((c) => x > c.minX - 1 && x < c.maxX + 1 && z > c.minZ - 1 && z < c.maxZ + 1)) continue;
        const vr = seedRng.next();
        grassSpots.push({
          x, z, y: .04 + terrainHeightAt(x, z, scenario.id),
          rot: seedRng.next() * Math.PI,
          s: scenario.id === 'CIGKV' ? .92 + vr * .58 : 1.1 + vr * .72,
          sy: scenario.id === 'CIGKV' ? .98 + vr * .38 : 1.15 + vr * .43,
          tintJitter: vr,
        });
        placed++;
      }
    }
  }
  while (placed < GRASS && clumps++ < GRASS * 2) {
    let cx = (seedRng.next() - .5) * grassSpan, cz = (seedRng.next() - .5) * grassSpan;
    // identidade: quase metade dos clumps nasce nos distritos (musgo/grama
    // tomando a cidade onde o jogador está, não só no vazio entre setores)
    if (seedRng.next() < (scenario.id === 'CIGKV' ? .58 : .68)) {
      const a = seedRng.next() * Math.PI * 2;
      const r = Math.sqrt(seedRng.next());
      if (seedRng.next() < .75) {
        // corredor do desembarque: faixa spawn→centro (não disco) — grama
        // legível no primeiro quadro e no caminho que o jogador faz
        const spawn = layout.playerSpawn;
        const len = Math.hypot(spawn.x, spawn.z) || 1;
        const ux = -spawn.x / len, uz = -spawn.z / len, vx = -uz, vz = ux;
        // CIGKV: corredor segue até perto do centro (70% no trecho do
        // desembarque, 30% no restante da rota) — viés só nos primeiros
        // 150 m deixava o miolo da arena sem chunk de grama.
        const along = scenario.id === 'CIGKV'
          ? (seedRng.next() < .7
            ? Math.pow(seedRng.next(), .72) * 150
            : 150 + seedRng.next() * 145)
          : Math.pow(seedRng.next(), .72) * 150;
        const lateral = (seedRng.next() + seedRng.next() - 1) * (9 + along * .15);
        cx = spawn.x + ux * along + vx * lateral;
        cz = spawn.z + uz * along + vz * lateral;
      } else {
        const d = layout.districts[Math.floor(seedRng.next() * 4) % 4];
        cx = d.cx + Math.cos(a) * r * d.r;
        cz = d.cz + Math.sin(a) * r * d.r;
      }
    }
    const inField = seedRng.next() < .82;
    const n = 6 + Math.floor(seedRng.next() * 9);
    for (let k = 0; k < n && placed < GRASS; k++) {
      const rad = seedRng.next() * (inField ? 2.6 : 7.5);
      const a = seedRng.next() * Math.PI * 2;
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      let ok = true;
      for (const c of (layout.placementColliders ?? layout.colliders)) {
        if (x > c.minX - 1 && x < c.maxX + 1 && z > c.minZ - 1 && z < c.maxZ + 1) { ok = false; break; }
      }
      if (!ok) continue;
      const rot = seedRng.next() * Math.PI;
      const vr = seedRng.next();
      const s = scenario.id === 'Barburhen' ? 1.02 + vr * .8
        : scenario.id === 'CIGKV' ? .86 + vr * .62 : .7 + vr * .75;
      // Fase 23 — grama acompanha o relevo (só muda além da área jogável)
      grassSpots.push({
        x, z, y: .04 + terrainHeightAt(x, z, scenario.id),
        rot, s, sy: scenario.id === 'Barburhen' ? 1.08 + vr * .5
          : scenario.id === 'CIGKV' ? .94 + vr * .42 : .85 + vr * .4, tintJitter: vr,
      });
      placed++;
    }
  }
  // CIGKV VIVO (veredito G100 2026-12-18 noite: "flora em algumas
  // partes"): o plantio vivia no corredor do desembarque — vale/mirante
  // e setores nasciam pelados. Reserva DENTRO da mesma contagem GRASS
  // (zero triângulo novo, teto Low intacto): moitas secas maiores nas
  // rotas Sul/Leste do vale, no anel do mirante e nos quatro setores,
  // ancoradas no relevo (terrainHeightAt lê a superfície do vale).
  if (scenario.id === 'CIGKV') {
    // RNG próprio + substituição dos tufos do FIM do plantio aleatório:
    // consumir o seedRng compartilhado deslocava todo o dressing
    // seguinte e estourava draws no centro por efeito colateral.
    const vivoRng = new SeededRng(`${seed}:cigkv-vivo-flora`);
    let replaceIdx = grassSpots.length - 1;
    // Centros consolidados (moita maior, menos centros): centro novo em
    // chunk novo custa draw no centro do mapa — a primeira versão da
    // reserva estourou o teto de 450 draws (470). Mesma presença,
    // menos chunks.
    const vivoCenters = [
      [-13, -38, 27],                                   // rota Sul flanqueada
      [65, -75, 26],                                    // rota Leste flanqueada
      [-24, -88, 27],                                   // anel do mirante (encosta)
    ];
    for (const [qx, qz] of [[220, -220], [-220, -220], [220, 220], [-220, 220]]) {
      vivoCenters.push([qx, qz, 32]);
    }
    for (const [cx, cz, tufts] of vivoCenters) {
      for (let k = 0; k < tufts; k++) {
        const a = vivoRng.next() * Math.PI * 2;
        const rad = vivoRng.next() * 4.6;
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        if ((layout.placementColliders ?? layout.colliders).some((c) => x > c.minX - 1 && x < c.maxX + 1 && z > c.minZ - 1 && z < c.maxZ + 1)) continue;
        const vr = vivoRng.next();
        if (replaceIdx < 0) break;
        grassSpots[replaceIdx--] = {
          x, z, y: .04 + terrainHeightAt(x, z, scenario.id),
          rot: vivoRng.next() * Math.PI,
          s: 1.08 + vr * .55, sy: 1.12 + vr * .42, tintJitter: vr,
        };
      }
    }
    scene.userData.grassVivoCenters = vivoCenters.length;
  }
  const grassTints = GRASS_TINTS[scenario.id] ?? GRASS_TINTS.CIGKV;
  const floraVariant = floraOverdrawVariant(options.floraVariant);
  const grassLOD = buildGrassFieldLOD({
    spots: grassSpots, seed: 77, texture: bladeTex, tintFamilies: grassTints,
    chunkSize: 25, nearDist: 28, midDist: floraVariant?.midDist ?? 58, sparseKeep: floraVariant?.sparseKeep ?? .4,
    // Fase 34 — faixa de IMPOSTORES entre sparse e hidden: cada chunk a 58-110m
    // vira 1 quad cruzado (mancha de capim no horizonte por ~2 triângulos);
    // além de 110m render 0. Fase 37 — FADE SUAVE por instância nas duas
    // bordas da banda (nasce do desbaste em 58m, dissolve no bake outdoor em
    // 110m) + SOMBRA DE CONTATO FALSA ancorada no relevo (disco radial na
    // média dos tufos do chunk, lift anti-z-fight). Leitura contínua:
    // tufos → desbaste → mancha com sombra → campo eterno até o fog.
    impostorDist: 110, impostorHeight: 1.15, impostorWidth: 3.2, impostorOpacity: .55,
    impostorFadeZone: 14, impostorShadowOpacity: .5, impostorShadowRadius: 1.9,
    // Fase 38 — desbaste GRADUAL do sparse (zonas canônicas 10/12) + pre-roll
    // de 9m do impostor: a mancha nasce DENTRO da saída do desbaste (49→58m)
    // e chega a ~70% de alpha quando os últimos tufos somem — cross-fade sem
    // buraco de densidade na fronteira 58m.
    sparseEntryZone: 10, sparseExitZone: 12, impostorPreRoll: 9,
    // Ciclo presença Fase 1: variante de overdraw só atrás de flag
    // explícita (options.floraVariant); sem flag = baseline intacto.
    side: floraVariant?.side ?? 'double',
    alphaTest: floraVariant?.alphaTest ?? .42,
    alphaToCoverage: floraVariant?.alphaToCoverage ?? false,
    tuftScale: floraVariant?.tuftScale ?? 1,
    tuftPlanes: floraVariant?.tuftPlanes ?? 3,
    // vento na grama: amplitude maior, frequência alta — capim vivo ao vento
    sway: { strength: .07, freq: 2.1, yScale: 1.1 },
  });
  scene.add(grassLOD.group);
  scene.userData.grassSpots = grassSpots; // inspeção/medição (presença no corredor)
  (scene.userData.swayMats ??= []).push(...grassLOD.mats, ...grassLOD.impostorMats); // Fase 34 — impostor balança
  scene.userData.grassLOD = grassLOD; // main3d chama update(camX, camZ) 1×/frame
  // Ciclo presença Fase 0 — sonda baseline: presença contada no 1º quadro
  // (spawn, sem girar câmera) e ao longo da rota fixa desembarque->centro,
  // retrato (55°) e paisagem (75°), por camada/tier + proxy de overdraw.
  // Só contagem em userData: nenhum custo de render, nenhum FPS prometido.
  {
    const layers = { ...(scene.userData.floraLayerSpots ?? {}), grass: grassSpots };
    const route = floraPresenceRoute(layout.playerSpawn ?? { x: 0, z: 0 });
    const first = route[0];
    const probe = (fovDeg) => route.map((pt) => ({
      along: pt.along, ...floraPresenceAt(layers, { ...pt, fovDeg }),
    }));
    const firstFrame = {
      portrait: floraPresenceAt(layers, { ...first, fovDeg: 55 }),
      landscape: floraPresenceAt(layers, { ...first, fovDeg: 75 }),
    };
    scene.userData.floraPresence = {
      variant: floraOverdrawVariant(options.floraVariant)?.id ?? 'baseline',
      firstFrame,
      route: { portrait: probe(55), landscape: probe(75) },
      overdrawProxy: floraOverdrawProxy(firstFrame.landscape.grass, options.floraVariant),
      overdrawProxyBaseline: floraOverdrawProxy(firstFrame.landscape.grass, null),
    };
  }

  // F36 — OUTDOOR IMPOSTOR: além da faixa de impostores (≥110m) o chunk segue
  // INVISÍVEL (render 0), mas a identidade do capim é cozida nas vertex colors
  // do terreno UMA vez aqui — o horizonte lê "campo" com custo ZERO por frame
  // (0 draw calls, 0 matrizes; o chão em si é o impostor).
  const terrainMesh = scene.getObjectByName('terrain');
  const outdoorBake = grassOutdoorBake(grassLOD.chunks, grassTints);
  // Fase 12 — o raio do bake escala com o mundo (25 × linear; 56 m no CIGKV):
  // a grade do terreno fica mais esparsa (10,3 m entre vértices) e o raio fixo
  // de 25 m não pintava nenhum vértice com identidade de capim (0 vértices
  // G > R); o raio escalado restaura a cobertura por chunk do bake original.
  const bakeRadius = Math.round(25 * linearScaleFor(scenario.id));
  if (terrainMesh) applyOutdoorTint(terrainMesh, outdoorBake, { radius: bakeRadius, strength: .3 });
  scene.userData.grassOutdoorBake = { chunks: outdoorBake.length, radius: bakeRadius, strength: .3 };

  // ---- loot visual ----
  const lootGroup = new THREE.Group();
  scene.userData.lootMeshes = new Map();
  scene.add(lootGroup);

  // ---- terminais ZEX (F2: 3 famílias instanciadas, ver buildTerminalField) ----
  const terminalField = buildTerminalField(layout.terminals, scenario.id);
  scene.add(terminalField);
  scene.userData.terminalMeshes = terminalField.children;
  scene.userData.terminalField = terminalField;

  scene.userData.layout = layout;
  scene.userData.sectors = layout.sectors;
  scene.userData.quality = quality;
  // Fase 8 — base do ciclo dia/noite dirigido pelos pulsos do Ring
  const skyMesh = scene.children.find((c) => c.isMesh && c.material?.uniforms?.night);
  scene.userData.nightBase = {
    sky: { ...scenario.sky },
    fogColor: scenario.fogColor,
    // F41 — anoitecer captura o PERFIL do cenário como base (antes: ternário
    // fixo — todo mundo não-Barburhen escurecia a partir da mesma régua quente)
    sunColor: lp.sunColor,
    sunIntensity: lp.sunIntensity,
    hemiIntensity: lp.hemiIntensity,
    fillIntensity: lp.fillIntensity,
    backIntensity: lp.backIntensity,
    buildingMat: mats.building ?? null,
    buildingEmissive: 0.55,
  };
  scene.userData.nightUniforms = skyMesh?.material.uniforms ?? null;
  scene.userData.nightLights = { sun, hemi, fill, back };
  scene.userData.nightT = -1; // força 1ª aplicação
  // cidade fantasma + Fase 12.2 + Missão CIGKV E1: campos instanciados em
  // células p/ o cull enxergar o spawn (ver chunkInstancedFields e
  // chunkPolicyFor) — todos os mundos; CIGKV era o pior caso (96/4.363
  // instâncias visíveis no spawn low) justamente por ficar de fora.
  // Corte de draws (Fase 11): funde o estático sem nome de interiores +
  // dressing de distrito por célula de 150 m/material/classe de cull —
  // mesma geometria e tris, menos submits; folha de porta (anima) e vidro
  // (estilhaça) ficam fora, peça animada do distrito carrega
  // userData.noMerge. Nasceu em Barburhen (2.931→2.349 draws Low) e em
  // 2026-12-19 ganhou os outros quatro mundos, cada um com a sua medição
  // seed 555 Low: CIGKV 1.798→1.697, Priadus 1.659→1.341,
  // Ckesalth 1.626→1.089, Arukheea 1.669→1.216 — tris idênticos,
  // budgets de draws apertados na mesma régua (+~5% sobre o novo medido).
  {
    const doorPivots = [...(scene.userData.interiors?.doors?.values() ?? [])]
      .map((door) => door.pivot).filter(Boolean);
    mergeStaticCells(scene, {
      cellSize: 150,
      rootNames: ['interiors', 'district-dressing'],
      excludeRoots: doorPivots,
    });
  }
  const chunkPolicy = chunkPolicyFor(scenario.id);
  if (chunkPolicy) {
    scene.userData.instancedChunks = chunkInstancedFields(scene, chunkPolicy.cellSize, chunkPolicy);
    scene.userData.chunkPolicy = chunkPolicy;
  }
  return { scene, layout, sun, materials: mats, quality: q };
}

// Fase 8 — aplica o nightness t ∈ [0,1] na cena (céu, fog, luzes, janelas).
// Idempotente e barato: re-aplica apenas quando t muda de fato (> 0,001).
export function applyNightness(scene, t) {
  const base = scene.userData?.nightBase;
  if (!base) return;
  const k = Math.max(0, Math.min(1, Number(t) || 0));
  if (Math.abs((scene.userData.nightT ?? -1) - k) < 0.001) return;
  scene.userData.nightT = k;
  const st = nightSceneState(base, k);
  const u = scene.userData.nightUniforms;
  if (u) {
    u.night.value = k;
    u.top.value.set(st.skyTop);
    u.mid.value.set(st.skyMid);
    u.horizon.value.set(st.skyHorizon);
  }
  if (scene.fog) scene.fog.color.set(st.fog);
  // FIX "mundo vermelho": o domo usa o fogColor abaixo do horizonte — acompanha
  // a cor do fog em cada pulso (noite → 'below' fica bem escuro no shader).
  if (u?.fogColor) u.fogColor.value.set(st.fog);
  const { sun, hemi, fill, back } = scene.userData.nightLights ?? {};
  sun?.color.set(st.sunColor); if (sun) sun.intensity = st.sunIntensity;
  if (hemi) hemi.intensity = st.hemiIntensity;
  if (fill) fill.intensity = st.fillIntensity;
  if (back) back.intensity = st.backIntensity;
  // janelas dos prédios brilham mais quando escurece
  if (base.buildingMat) base.buildingMat.emissiveIntensity = base.buildingEmissive + k * 0.5;
}
