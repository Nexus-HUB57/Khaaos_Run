// Khaaos Run — Fase 23: TERRENO COM RELEVO (elevação visual por cenário).
//
// Até a Fase 22 o solo era um PlaneGeometry plano (440×440 em y=0): do alto,
// durante a queda livre, o mapa lia como "chapa" — Free Fire tem relevo ao
// redor da área jogável (colinas, escarpas, ilhas). Aqui o terreno ganha
// elevação VISUAL fora da área jogável, com perfil por mundo:
//   CIGKV     — colinas secas crepusculares
//   Barburhen — planície baixa de barro rachado e musgo (cânone W1)
//   Priadus   — ilhas de mangue emergindo do anel de água abissal (y=.3)
//   Ckesalth  — dunas altas + mesas estratificadas claras (sem montanha/mar: cânone)
//   Arukheea  — praia de areia clara sob céu azul (Lucas 2026-12-24)
//
// CONTRATO DE GAMEPLAY (inviolável): dentro da área jogável (chebyshev ≤
// flat do mundo — 197 na escala 1×, 441 no CIGKV 5×; o clamp do sim é
// ±(size/2 − 2)) a altura é EXATAMENTE 0 — entidades, sombras de contato,
// loot, dressing e grama continuam ancorados no plano y=0. O relevo só
// existe além da borda (rampa flat→flat+14×linear, platô moderado no anel
// dos marcos — 205–220 na escala 1×, 458–492 no CIGKV — p/ não engoli-los,
// cristas cheias nos cantos do plano).
//
// DETERMINISMO: value-noise 2D com hash de inteiros — mesma entrada => mesma
// altura, em qualquer máquina, sem estado compartilhado (função PURA).
import * as THREE from 'three';
import { groundMaterial } from './textures3d.js';
import { linearScaleFor } from './safeZone.js'; // Fase 12 — escala do mundo
import { valeHeightAt, valeSurfaceHeightAt, VALE_F1_PLAN } from './valeMirantePlan.js'; // Vale F1 — altura única do CIGKV

// ---- perfis por cenário ----
const FLAT = 197;            // chebyshev na escala 1×: jogo 100% plano até aqui (clamp sim = 198)
/** Limite do plano jogável do mundo (chebyshev): 197 × linear (CIGKV = 441). */
export function flatFor(scenarioId) {
  return Math.round(FLAT * linearScaleFor(scenarioId));
}
const PROFILES = {
  CIGKV:     { amp: 4.6, freq: .052, ridge: .30, salt: 0x4b4b01 },
  Barburhen: { amp: 2.3, freq: .045, ridge: .12, salt: 0x1ba2711 },
  Priadus:   { amp: 3.4, freq: .060, ridge: .30, salt: 0x2c6d3f2 },
  Ckesalth:  { amp: 7.4, freq: .050, ridge: .55, salt: 0x3de5a13 },
  Arukheea:  { amp: 3.9, freq: .075, ridge: .40, salt: 0x4f7b2b4 },
};

// ---- otimização de cache de vértices (ecossistema Forge3D) ----
// A grade do PlaneGeometry nasce em ordem de linhas: numa malha 96×96 a
// linha seguinte está 97 vértices adiante, fora do cache pós-transform
// típico (FIFO 32 — o mesmo modelo do simulateACMR da Forge3D). Medido
// com esse simulador: ACMR ~1,01 (quase toda referência é miss). O
// Tipsify da Forge foi medido e DESCARTADO aqui: ganho de só ~1,6% a
// custo de ~178 ms de CPU no build — caro no celular fraco. Reordenar
// os QUADS em blocos 12×12 (O(n), determinístico) derruba o ACMR para
// ~0,59 (−42% de invocações de vertex shader no terreno) sem tocar em
// vértice, altura, tinta, UV ou winding: o conjunto de triângulos é
// idêntico, a identidade visual de cada mundo é bit a bit a mesma.
// Só a ORDEM de desenho muda. Pinado em terreno-cache-identidade.test.js.
export const TERRAIN_CACHE_BLOCK = 12;
export function reorderGridTrianglesForCache(indexArray, segX, segZ, block = TERRAIN_CACHE_BLOCK) {
  const quads = segX * segZ;
  if (!indexArray || indexArray.length !== quads * 6 || !(block > 0)) return indexArray;
  const out = new indexArray.constructor(indexArray.length);
  let o = 0;
  for (let by = 0; by < segZ; by += block) {
    for (let bx = 0; bx < segX; bx += block) {
      for (let y = by; y < Math.min(segZ, by + block); y++) {
        for (let x = bx; x < Math.min(segX, bx + block); x++) {
          const src = (y * segX + x) * 6;
          for (let k = 0; k < 6; k++) out[o++] = indexArray[src + k];
        }
      }
    }
  }
  return out;
}

const smooth = (t) => t * t * (3 - 2 * t);
const smoothstep = (a, b, v) => smooth(Math.max(0, Math.min(1, (v - a) / (b - a))));

// hash de inteiros → [0,1) (estável, sem Math.random)
function hash2(ix, iz, salt) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) ^ salt;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// value-noise bilinear suavizado
function vnoise(x, z, freq, salt) {
  const fx = x * freq, fz = z * freq;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = smooth(fx - ix), tz = smooth(fz - iz);
  const a = hash2(ix, iz, salt), b = hash2(ix + 1, iz, salt);
  const c = hash2(ix, iz + 1, salt), d = hash2(ix + 1, iz + 1, salt);
  return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
}

/**
 * Altura VISUAL do terreno em (x, z). Pura e determinística.
 * - chebyshev ≤ flat do mundo → 0 (contrato de gameplay: plano jogável intacto)
 * - flat→flat+14×linear      → rampa suave até ~0.2–0.5× amp (margem do mapa)
 * - anel dos marcos          → platô moderado (marcos de horizonte permanecem legíveis)
 * - cantos do plano          → cristas cheias (amp + termo ridged)
 * @returns {number} altura em metros (CIGKV jogável: −7..+7 do vale; demais ≥ 0, 3 casas)
 */
export function terrainHeightAt(x, z, scenarioId = 'CIGKV') {
  const p = PROFILES[scenarioId] ?? PROFILES.CIGKV;
  const s = linearScaleFor(scenarioId); // Fase 12: rampa/platô/cristas escalam com o mundo
  const flat = flatFor(scenarioId);
  const cheb = Math.max(Math.abs(x), Math.abs(z));
  // Vale+Mirante F1: dentro da área jogável do CIGKV a altura é o relevo
  // do vale (fundo −7 m, Hub y=0, mirante +7 m) — mesma função que a sim
  // usa p/ suporte/pouso. Fora da elipse valeHeightAt = 0 (spawn/distritos
  // intactos). Demais mundos mantêm o plano y=0 histórico.
  if (scenarioId === 'CIGKV' && cheb <= flat) {
    // superfície triangulada do patch (suporte/ancoragem = olho)
    const hv = +valeSurfaceHeightAt(x, z).toFixed(3);
    return hv === 0 ? 0 : hv; // nunca -0
  }
  if (cheb <= flat) return 0;
  const ramp = smoothstep(flat, flat + 14 * s, cheb);
  const r = Math.hypot(x, z);
  const mid = smoothstep(208 * s, 272 * s, r);          // platô → subida
  const far = smoothstep(266 * s, 312 * s, r);          // cristas nos cantos
  const n  = vnoise(x, z, p.freq, p.salt);
  const n2 = vnoise(x, z, p.freq * 2.7, p.salt ^ 0x9e37);
  const ridge = Math.pow(1 - Math.abs(2 * vnoise(x, z, p.freq * .55, p.salt ^ 0x51f7) - 1), 2);
  const h = p.amp * ramp * ((0.20 + 0.30 * n) + mid * (0.15 * n2 + 0.18 * n) + far * (0.75 + p.ridge * ridge));
  return +Math.max(0, h).toFixed(3);
}

// ---- tinta por vértice (F49: modulador de altitude sobre a bioma da TEXTURA) ----
// Antes os tints CARREGAVAM a bioma (multiplicavam a terra seca marrom comum aos
// 5 mundos). Com texturas de bioma próprias (textures3d GROUND_BIOMES) viraram
// um MODULADOR estreito ao redor de 1.0: mantém baixo úmido → cume rochoso sem
// rebaptizar a textura (barro/musgo continuam barro/musgo em ângulo raso).
const TINTS = {
  CIGKV:     { low: [.9, .85, .78],  mid: [1, 1, 1],    high: [.7, .65, .58] },   // savana: baixo úmido → alto rocha
  Barburhen: { low: [.8, .88, .72],  mid: [1, 1, 1],    high: [.82, .76, .66] }, // barro/musgo: baixo úmido esverdeado → alto barro seco (identidade 2026-12-13; antes gelo azulado)
  Priadus:   { low: [.72, .8, .7],   mid: [1, 1, 1],    high: [.82, .9, .82] },   // pântano: baixo encharcado
  Ckesalth:  { low: [1.02, .97, .9], mid: [1, 1, 1],    high: [.94, .86, .72] },  // CKESALTH REALISMO: alto = mesa estratificada clara (era basalto negro)
  Arukheea:  { low: [.94, .9, .8], mid: [1.04, 1.0, .9], high: [1.0, .96, .86] },  // praia: areia clara, baixo levemente molhado
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function terrainTint(h, x, z, scenarioId) {
  const p = TINTS[scenarioId] ?? TINTS.CIGKV;
  const amp = (PROFILES[scenarioId] ?? PROFILES.CIGKV).amp;
  const k = Math.max(0, Math.min(1, h / (amp * .85)));
  // PADRÃO CIGKV (jitter largo e suave, #604): o jitter histórico
  // (freq .18, amp .12) bandava a encosta na triangulação — marca de
  // grade no solo. Auditoria 2026-12-19: os demais mundos mantinham o
  // histórico; agora o jitter suave vale para os cinco.
  const jitter = (vnoise(x, z, .05, 0x7ea1) - .5) * .05;
  const base = k < .55 ? mix3(p.low, p.mid, k / .55) : mix3(p.mid, p.high, (k - .55) / .45);
  return [
    Math.max(0, Math.min(1.15, base[0] + jitter)),
    Math.max(0, Math.min(1.15, base[1] + jitter)),
    Math.max(0, Math.min(1.15, base[2] + jitter)),
  ];
}

// ---- identidade de ENCOSTA por mundo (frente terrenos/gráficos) ----
// A tinta por altitude dizia QUÃO ALTO; faltava dizer O QUE a encosta É.
// Cada mundo responde à inclinação com matéria própria — é a leitura que
// separa os cinco terrenos de relance, sem textura nova, sem draw novo,
// sem custo por frame (vertex color resolvido no build):
//   CIGKV     — rocha seca exposta na encosta do vale/colina
//   Barburhen — barro úmido escorrido (encosta segura umidade)
//   Priadus   — limo/alga de mangue na margem inclinada
//   Ckesalth  — estratos de mesa: faixas por altitude SÓ na encosta
//   Arukheea  — face de deslizamento de areia clara
// Plano (normal.y=1, área jogável) é identidade EXATA: multiplicador 1,
// o contrato do plano jogável não muda um bit de tinta.
export const TERRAIN_SLOPE_IDENTITY = {
  CIGKV:     { slope: [.80, .74, .66], strength: .55, strata: 0 },
  Barburhen: { slope: [.70, .76, .64], strength: .45, strata: 0 },
  Priadus:   { slope: [.60, .76, .64], strength: .60, strata: 0 },
  Ckesalth:  { slope: [.96, .86, .70], strength: .50, strata: .10 },
  Arukheea:  { slope: [1.02, .94, .80], strength: .40, strata: 0 },
};

/**
 * Aplica a identidade de encosta sobre as vertex colors já calculadas,
 * usando a normal real da malha (slope = 1 − normal.y). Pura sobre a
 * geometria: mesma entrada → mesma tinta. Retorna quantos vértices
 * inclinados foram modulados (prova/inspeção).
 */
export function applyTerrainSlopeTint(geometry, scenarioId) {
  const profile = TERRAIN_SLOPE_IDENTITY[scenarioId] ?? TERRAIN_SLOPE_IDENTITY.CIGKV;
  const normal = geometry?.attributes?.normal;
  const color = geometry?.attributes?.color;
  const position = geometry?.attributes?.position;
  if (!normal || !color || !position) return 0;
  let modulated = 0;
  for (let i = 0; i < color.count; i++) {
    const ny = Math.max(0.05, Math.min(1, normal.getY(i)));
    // inclinação real (tan do ângulo): 10°≈.18, 20°≈.36, 33°≈.65.
    // (1−ny) subestimaria encosta de terreno — 20° daria só 6%.
    const slope = Math.min(1, Math.sqrt(1 - ny * ny) / ny / 0.65);
    if (slope <= 0.001) continue; // plano: identidade exata
    // resposta suave: encosta leve quase não muda, escarpa lê matéria
    const k = smooth(slope) * profile.strength;
    // estratos (Ckesalth): faixa senoidal por altitude, só onde inclina
    const band = profile.strata
      ? 1 + profile.strata * Math.sin(position.getY(i) * 2.4) * smooth(slope)
      : 1;
    color.setXYZ(i,
      Math.max(0, Math.min(1.15, color.getX(i) * (1 + (profile.slope[0] - 1) * k) * band)),
      Math.max(0, Math.min(1.15, color.getY(i) * (1 + (profile.slope[1] - 1) * k) * band)),
      Math.max(0, Math.min(1.15, color.getZ(i) * (1 + (profile.slope[2] - 1) * k) * band)),
    );
    modulated++;
  }
  color.needsUpdate = true;
  return modulated;
}

/**
 * Malha do terreno com relevo. Substitui o plano plano do buildScene:
 * textura de BIOMA do cenário (F49 — GROUND_BIOMES 34×, roughness/relevo
 * próprios por mundo), vértices deslocados por terrainHeightAt + vertex
 * colors por altitude (modulador F49). receiveShadow preservado.
 * flag userData.terrain + userData.biome p/ inspeção e2e.
 */
export function buildTerrain(scenario, { segments = 96 } = {}) {
  // Fase 12: o plano do terreno escala com o mundo (440 × linear; CIGKV = 984).
  // Segmentos fixos em 96: o espaçamento entre vértices cresce 4,6 → 10,3 m
  // no CIGKV — relevo suave, sem custo extra de vértices (9.409).
  const groundSize = Math.round(440 * linearScaleFor(scenario.id));
  const geo = new THREE.PlaneGeometry(groundSize, groundSize, segments, segments);
  geo.rotateX(-Math.PI / 2); // plano XZ com +y para cima
  // cache de vértices: quads em blocos (ver reorderGridTrianglesForCache).
  // Antes da remoção de faces do vale — a remoção filtra, a localidade fica.
  if (geo.index) geo.setIndex(new THREE.BufferAttribute(
    reorderGridTrianglesForCache(geo.index.array, segments, segments), 1));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let h = terrainHeightAt(x, z, scenario.id);
    // Vale F1: sob o patch local a malha global (grossa) fica 0,35 m
    // abaixo do relevo fino — nunca fura a encosta/penhasco do patch.
    if (scenario.id === 'CIGKV') {
      const R = VALE_F1_PLAN.patch;
      if (x >= R.minX && x <= R.maxX && z >= R.minZ && z <= R.maxZ) h -= 0.35;
    }
    pos.setY(i, h);
    const [r, g, b] = terrainTint(h, x, z, scenario.id);
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
  }
  // Correção areia-movediça: a malha global (célula ~45 m no Low) não
  // triangula sob o patch do vale — uma face global entre o platô e o
  // fundo passava até 8,77 m ACIMA da superfície jogável e engolia o
  // jogador. Faces inteiras dentro do retângulo do patch saem; as que
  // cruzam a borda ficam (cobrem a costura, altura ~0 ali).
  if (scenario.id === 'CIGKV' && geo.index) {
    const R = VALE_F1_PLAN.patch;
    const idx = geo.index.array;
    const kept = [];
    for (let f = 0; f < idx.length; f += 3) {
      const inside = [0, 1, 2].every((k) => {
        const vx = pos.getX(idx[f + k]), vz = pos.getZ(idx[f + k]);
        return vx > R.minX && vx < R.maxX && vz > R.minZ && vz < R.maxZ;
      });
      if (!inside) kept.push(idx[f], idx[f + 1], idx[f + 2]);
    }
    geo.setIndex(kept);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const slopeVertices = applyTerrainSlopeTint(geo, scenario.id);
  // F49 — a bioma vive na TEXTURA (canvas próprio por mundo); o groundTint do
  // cenário NÃO multiplica mais o terreno (evita rebaptizar barro/areia) — ele
  // segue alimentando o IBL/envmap (world3d) e o minimapa.
  // Cidade fantasma: tile menor em Barburhen (984/72 ≈ 13,7 m vs 29 m) —
  // o detalhe próximo do canvas de barro/musgo aparece ao olhar para baixo;
  // a repetição macro é quebrada por vertex colors, cobertura de setor e
  // microgeometria instanciada. Demais mundos intactos.
  // CIGKV REALISMO: tile de ~17,6 m (984/56) em vez de 29 m — o microdetalhe
  // de terra pisada/capim seco/lama úmida aparece ao olhar para baixo no
  // desembarque; vertex colors + cobertura quebram a repetição macro.
  const mat = groundMaterial(scenario.id === 'Barburhen' ? 72 : scenario.id === 'CIGKV' ? 56 : scenario.id === 'Priadus' ? 64 : scenario.id === 'Ckesalth' ? 56 : scenario.id === 'Arukheea' ? 56 : 34, null, scenario.id); // PRIADUS/CKESALTH/ARUKHEEA REALISMO: tile próximo (29 m lia chão pintado; no 5× vira ~17,6 m como o CIGKV)
  mat.vertexColors = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  mesh.userData.terrain = true;
  mesh.userData.biome = scenario.id;
  mesh.userData.vertexCacheBlock = TERRAIN_CACHE_BLOCK;
  mesh.userData.slopeIdentity = scenario.id;
  mesh.userData.slopeVertices = slopeVertices;
  return mesh;
}

/**
 * Patch local do vale (F1): malha fina só onde o relevo jogável existe
 * (grade única 48×52, ~5,5 m/célula, em todos os tiers), vértices na
 * valeHeightAt analítica e suporte da sim na triangulação desta malha
 * (valeSurfaceHeightAt) — visual e colisão coincidem EXATAMENTE.
 * 1 draw, material/textura do terreno.
 */
export function buildValeTerrainPatch(scenario, tier = 'low', sharedMaterial = null) {
  if (scenario.id !== 'CIGKV') return null;
  const R = VALE_F1_PLAN.patch;
  const [segX, segZ] = VALE_F1_PLAN.patchSegments[tier] ?? VALE_F1_PLAN.patchSegments.low;
  const w = R.maxX - R.minX, d = R.maxZ - R.minZ;
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  if (geo.index) geo.setIndex(new THREE.BufferAttribute(
    reorderGridTrianglesForCache(geo.index.array, segX, segZ), 1));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cx = (R.minX + R.maxX) / 2, cz = (R.minZ + R.maxZ) / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    const h = valeHeightAt(x, z);
    pos.setX(i, x); pos.setZ(i, z); pos.setY(i, h + 0.02);
    // fundo úmido escuro → platô claro: modulador por altitude do vale
    const k = Math.max(0, Math.min(1, (h + 7) / 14));
    const tint = terrainTint(k * 3.9, x, z, 'CIGKV');
    colors[i * 3] = tint[0]; colors[i * 3 + 1] = tint[1]; colors[i * 3 + 2] = tint[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // UV na mesma escala métrica da malha global (repeat 56 em 984 m):
  // o tile de lama do patch casa com o do terreno ao redor.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (R.minX + uv.getX(i) * w) / 984 * 56, (R.minZ + uv.getY(i) * d) / 984 * 56);
  }
  geo.computeVertexNormals();
  const slopeVertices = applyTerrainSlopeTint(geo, 'CIGKV');
  // material COMPARTILHADO com a malha global (zero textura nova)
  const mat = sharedMaterial ?? groundMaterial(56, null, 'CIGKV');
  mat.vertexColors = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'vale-terrain-patch';
  mesh.userData.terrain = true;
  mesh.userData.valePatch = true;
  mesh.userData.slopeIdentity = 'CIGKV';
  mesh.userData.slopeVertices = slopeVertices;
  return mesh;
}
