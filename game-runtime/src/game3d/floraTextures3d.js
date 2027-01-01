// Khaaos Run — flora 12 h, ciclo 2: textura/material da flora por mundo.
//
// Causa medida na main 3430c482 (antes): UMA textura genérica de folhagem e
// UMA de casca (128², sRGB, anisotropia fixa 2) para os cinco mundos;
// bumpMap era o MESMO objeto do map (altura = canal vermelho do albedo,
// acoplada ao tingimento) e o tronco não tinha bump. A casca ainda tinha
// costura de tile: sulcos sin(x·0,55+…) não-periódicos davam salto médio de
// borda 25,8 contra gradiente interno médio 19,3 (razão 1,34) — a repetição
// lia na emenda.
//
// Correção, sem custo no Low:
//   • identidade folha/casca por mundo (musgo Barburhen, folha larga úmida
//     Priadus, folíolo seco miúdo Ckesalth, fronde + tronco anelado de
//     palmeira Arukheea, temperada CIGKV), gerada por algoritmo próprio
//     headless (DataTexture, zero document/canvas — mesmo contrato);
//   • bump PRÓPRIO linear: textura R8 (1 byte/texel, NoColorSpace) com o
//     campo de altura alinhado ao albedo (downsample do mesmo campo);
//   • tamanho/anisotropia por preset: Low mantém copa 128²/aniso 2 e a
//     casca (padrão de baixa frequência desenhado p/ isso) cai p/ 96² —
//     financia os dois bumps com folga: conjunto Low 147.446 B com mips
//     contra 174.760 B do par genérico antigo (−15,6%, pinado em teste);
//   • tile sem costura: toda função analítica usa frequências inteiras de
//     ciclo e todo carimbo de folha envolve (wrap) — salto de borda da
//     ordem do gradiente interno, sem período visível dentro do tile
//     (multi-escala: mancha larga + folha + grão);
//   • cache de UM conjunto (mundo+preset): trocar de mundo/preset despeja
//     e descarta o conjunto anterior — memória retida é um conjunto, nunca
//     cinco. Uma cena = um cenário, então nada em uso é descartado.
import * as THREE from 'three';

export const FLORA_WORLD_IDS = Object.freeze(['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea']);

// Arquétipo de árvore (vegetation3d) → mundo dono da identidade de textura.
const ARCHETYPE_WORLD = Object.freeze({
  temperate: 'CIGKV', ghostwood: 'Barburhen', pine: 'Barburhen',
  jungle: 'Priadus', dry: 'Ckesalth', palm: 'Arukheea',
});

export function floraWorldFor(input = 'CIGKV') {
  if (ARCHETYPE_WORLD[input]) return ARCHETYPE_WORLD[input];
  const hit = FLORA_WORLD_IDS.find((w) => w.toLowerCase() === String(input ?? '').toLowerCase());
  return hit ?? 'CIGKV';
}

// Tamanho/anisotropia por preset. Anisotropia espelha quality3d
// (low 2 · medium 4 · high 8 — cruzado em teste). Só medium/high pagam
// resolução; o Low fica no teto histórico da copa e abaixo no total.
export const FLORA_TEXTURE_TIERS = Object.freeze({
  low: Object.freeze({ foliage: 128, bark: 96, bump: 64, anisotropy: 2 }),
  medium: Object.freeze({ foliage: 192, bark: 160, bump: 96, anisotropy: 4 }),
  high: Object.freeze({ foliage: 256, bark: 224, bump: 128, anisotropy: 8 }),
});

let currentTier = 'low'; // padrão seguro: headless/teste nasce no orçamento Low
export function setFloraTextureTier(name) {
  if (FLORA_TEXTURE_TIERS[name]) currentTier = name;
  return currentTier;
}
export function floraTextureTier() { return currentTier; }

// Identidade por mundo. Albedo é multiplicador perto do branco (a paleta
// continua vindo de vertex/instance colors); o que muda por mundo é a
// ESTRUTURA (escala/forma da folha, sulco/anel da casca), o viés de cor
// espacial (musgo, seco, úmido) e o material (roughness/bumpScale).
const WORLD_SPEC = Object.freeze({
  CIGKV: Object.freeze({
    seed: 0xc16c0, leafR: [3.2, 6.4], leafAspect: .55, leafCount: 900, leafDepth: .17,
    leafTint: [.96, 1, .9], blotch: .05, grain: .07, stripe: 0,
    barkMode: 'ribs', ribCycles: 11, ribAmp: .11, crack: .45, barkTint: [1.05, 1, .88], moss: 0,
    foliageRoughness: .92, barkRoughness: .96, foliageBumpScale: .55, barkBumpScale: .5,
  }),
  Barburhen: Object.freeze({
    // cidade fantasma retomada pelo musgo: folha esparsa + mancha de musgo
    // larga sobre copa e nos sulcos da casca apodrecida
    seed: 0xba12b, leafR: [2.6, 5.2], leafAspect: .6, leafCount: 620, leafDepth: .2,
    leafTint: [.94, 1, .88], leafBase: .92, blotch: .16, grain: .09, stripe: 0,
    barkMode: 'ribs', ribCycles: 9, ribAmp: .17, crack: .8, barkTint: [1.0, .97, .88], moss: .85,
    foliageRoughness: .95, barkRoughness: .98, foliageBumpScale: .5, barkBumpScale: .7,
  }),
  Priadus: Object.freeze({
    // selva úmida: folha larga (carimbo grande), casca lisa molhada c/ líquen
    seed: 0x991ad, leafR: [6, 11], leafAspect: .45, leafCount: 420, leafDepth: .22,
    leafTint: [.88, 1.02, .86], blotch: .1, grain: .05, stripe: 0,
    barkMode: 'smooth', ribCycles: 6, ribAmp: .06, crack: .08, barkTint: [.94, 1.0, .9], moss: .3,
    foliageRoughness: .78, barkRoughness: .82, foliageBumpScale: .65, barkBumpScale: .3,
  }),
  Ckesalth: Object.freeze({
    // acácia seca: folíolo miúdo e denso, casca em placas fissuradas
    seed: 0xce5a1, leafR: [1.6, 3.1], leafAspect: .7, leafCount: 2100, leafDepth: .18,
    leafTint: [1.08, 1, .78], leafBase: .88, blotch: .06, grain: .1, stripe: 0,
    barkMode: 'plates', ribCycles: 14, ribAmp: .14, crack: .65, barkTint: [1.08, 1, .82], moss: 0,
    foliageRoughness: .97, barkRoughness: .98, foliageBumpScale: .45, barkBumpScale: .65,
  }),
  Arukheea: Object.freeze({
    // palmeira: fronde em faixas diagonais + folíolo alongado; tronco ANELADO
    seed: 0xa121c, leafR: [4.5, 8], leafAspect: .26, leafCount: 700, leafDepth: .19,
    leafTint: [.92, 1, .84], blotch: .05, grain: .06, stripe: .12,
    barkMode: 'rings', ribCycles: 8, ribAmp: .18, crack: .25, barkTint: [1.04, 1, .9], moss: .12,
    foliageRoughness: .88, barkRoughness: .9, foliageBumpScale: .6, barkBumpScale: .6,
  }),
});

export function floraMaterialSpec(world = 'CIGKV') {
  const s = WORLD_SPEC[floraWorldFor(world)];
  return Object.freeze({
    foliageRoughness: s.foliageRoughness, barkRoughness: s.barkRoughness,
    foliageBumpScale: s.foliageBumpScale, barkBumpScale: s.barkBumpScale,
  });
}

// PRNG mulberry32 local (mesmo contrato determinístico de vegetation3d).
function rng(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Mancha larga periódica (Fourier de frequências inteiras): multi-escala sem
// costura e sem período curto visível dentro do tile.
function blotchField(rand, size, amp) {
  const waves = [];
  for (let i = 0; i < 7; i++) {
    const kx = Math.round((rand() * 2 - 1) * 3), ky = Math.round((rand() * 2 - 1) * 3);
    if (!kx && !ky) continue;
    waves.push({ kx, ky, phase: rand() * Math.PI * 2, a: amp / (1 + Math.abs(kx) + Math.abs(ky)) });
  }
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin((2 * Math.PI * (w.kx * x + w.ky * y)) / size + w.phase);
      out[y * size + x] = v;
    }
  }
  return out;
}

// Campo de um (mundo, tipo) no tamanho do mapa: luminância, viés de cor
// espacial (musgo/seco) e altura — albedo e bump nascem do MESMO campo,
// alinhados; o bump só é amostrado menor e em R8 linear.
function buildField(world, kind, size) {
  const spec = WORLD_SPEC[world];
  const rand = rng(spec.seed ^ (kind === 'bark' ? 0xba12c : 0xf011a));
  const lum = new Float32Array(size * size).fill(kind === 'foliage' ? (spec.leafBase ?? .97) : .92);
  const height = new Float32Array(size * size).fill(.5);
  const moss = new Float32Array(size * size);
  const blotch = blotchField(rand, size, spec.blotch);
  const scale = size / 128; // escala da folha é do MUNDO, não do preset
  if (kind === 'foliage') {
    const count = Math.round(spec.leafCount * scale * scale);
    for (let b = 0; b < count; b++) {
      const bx = rand() * size, by = rand() * size;
      const rx = (spec.leafR[0] + rand() * (spec.leafR[1] - spec.leafR[0])) * scale;
      const ry = Math.max(1, rx * spec.leafAspect * (.8 + rand() * .45));
      const ang = rand() * Math.PI, cos = Math.cos(ang), sin = Math.sin(ang);
      const depth = spec.leafDepth * (.55 + rand() * .8);
      const reach = Math.ceil(rx);
      for (let y = Math.floor(by - reach); y <= Math.ceil(by + reach); y++) {
        for (let x = Math.floor(bx - reach); x <= Math.ceil(bx + reach); x++) {
          const dx = x - bx, dy = y - by;
          const u = (dx * cos + dy * sin) / rx, v = (-dx * sin + dy * cos) / ry;
          const d2 = u * u + v * v;
          if (d2 >= 1) continue;
          const idx = (((y % size) + size) % size) * size + (((x % size) + size) % size);
          const dome = 1 - d2;
          // lâmina: centro levanta (altura), borda sombreia (folha sobre folha),
          // nervura central é sulco claro — estrutura de folha, não bolha
          height[idx] += dome * depth * 1.15;
          lum[idx] -= depth * (d2 * .5) + depth * .08;
          if (Math.abs(v) < .09) { lum[idx] += .055; height[idx] -= .035; }
        }
      }
    }
    if (spec.stripe > 0) { // fronde Arukheea: faixas diagonais de folíolos
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const s = Math.sin((2 * Math.PI * (6 * x + 10 * y)) / size) * .5 + .5;
          const idx = y * size + x;
          lum[idx] -= spec.stripe * s; height[idx] += spec.stripe * (s - .5);
        }
      }
    }
  } else {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x;
        let profile;
        if (spec.barkMode === 'rings') {
          // tronco de palmeira: anéis horizontais + fibra vertical fina
          const ring = Math.cos((2 * Math.PI * spec.ribCycles * y) / size
            + Math.sin((2 * Math.PI * 3 * x) / size) * .35) * .5 + .5;
          const fibre = Math.sin((2 * Math.PI * 28 * x) / size
            + Math.sin((2 * Math.PI * 2 * y) / size) * 2.2) * .5 + .5;
          profile = ring * .82 + fibre * .18;
        } else {
          // sulcos verticais de frequência inteira (tile sem costura) com
          // deriva periódica; 'plates' quebra em placas horizontais
          const drift = Math.sin((2 * Math.PI * (2 * y + x)) / size) * 1.15
            + Math.sin((2 * Math.PI * (5 * y + 2 * x)) / size) * .45;
          const rib = Math.sin((2 * Math.PI * spec.ribCycles * x) / size + drift) * .5 + .5;
          profile = Math.pow(rib, 1.5); // sulco estreito, crista larga: casca, não onda
          if (spec.barkMode === 'plates') {
            const plate = Math.sin((2 * Math.PI * 7 * y) / size
              + Math.sin((2 * Math.PI * 4 * x) / size) * 1.8) * .5 + .5;
            profile = rib * .68 + plate * .32;
          }
        }
        const crackLine = profile < .16 ? (0.16 - profile) * spec.crack * 2.4 : 0;
        height[idx] = .28 + profile * .62;
        lum[idx] = .86 + (profile - .5) * spec.ribAmp * 2 - crackLine;
        // musgo mora no sulco (perfil baixo), não espalhado por igual
        moss[idx] = spec.moss * Math.max(0, .45 - profile) * 2.2;
      }
    }
    // fissuras curtas que quebram a regularidade do sulco (wrap nos dois eixos)
    for (let b = 0; b < Math.round(150 * scale * scale * spec.crack); b++) {
      const bx = Math.floor(rand() * size), by = Math.floor(rand() * size);
      const len = Math.round((5 + rand() * 16) * scale);
      for (let i = 0; i < len; i++) {
        const idx = (((by + i) % size) * size) + ((bx + Math.round(Math.sin(i * .7) * 1.2)) % size + size) % size;
        lum[idx] -= .16; height[idx] -= .14;
      }
    }
    if (world === 'Priadus') { // líquen claro sobre casca lisa úmida
      for (let b = 0; b < Math.round(90 * scale * scale); b++) {
        const bx = rand() * size, by = rand() * size, r = (1.6 + rand() * 3.4) * scale;
        for (let y = Math.floor(by - r); y <= Math.ceil(by + r); y++) {
          for (let x = Math.floor(bx - r); x <= Math.ceil(bx + r); x++) {
            if (Math.hypot(x - bx, y - by) >= r) continue;
            const idx = (((y % size) + size) % size) * size + (((x % size) + size) % size);
            lum[idx] += .09; moss[idx] = Math.max(moss[idx], .35);
          }
        }
      }
    }
  }
  for (let i = 0; i < lum.length; i++) {
    lum[i] += blotch[i] + (rand() - .5) * spec.grain;
    if (kind === 'foliage') moss[i] = spec.moss * Math.max(0, blotch[i]) * 3.2;
    height[i] += blotch[i] * .35;
  }
  return { lum, height, moss, size };
}

// Cache de um conjunto (mundo+preset). Pedir outro conjunto despeja o
// anterior com dispose — memória retida limitada por construção.
const cache = new Map();
let cacheSet = '';
function evictOtherSets(setKey) {
  if (cacheSet === setKey) return;
  for (const entry of cache.values()) entry.tex?.dispose?.();
  cache.clear();
  cacheSet = setKey;
}
function fieldFor(world, kind, tier) {
  const setKey = `${world}:${tier}`;
  evictOtherSets(setKey);
  const key = `field:${kind}`;
  if (!cache.has(key)) cache.set(key, { field: buildField(world, kind, FLORA_TEXTURE_TIERS[tier][kind]) });
  return cache.get(key).field;
}

function resolveArgs(world, tier) {
  return [floraWorldFor(world), FLORA_TEXTURE_TIERS[tier] ? tier : currentTier];
}

// Mapa de cor da flora do mundo (sRGB). Assinatura histórica
// floraTexture(kind) continua válida: mundo CIGKV, preset corrente.
export function floraTexture(kind = 'foliage', world = 'CIGKV', tier = currentTier) {
  const [w, t] = resolveArgs(world, tier);
  const spec = WORLD_SPEC[w];
  const tierSpec = FLORA_TEXTURE_TIERS[t];
  const size = tierSpec[kind] ?? tierSpec.foliage;
  evictOtherSets(`${w}:${t}`);
  const key = `map:${kind}`;
  if (cache.has(key)) return cache.get(key).tex;
  const field = fieldFor(w, kind, t);
  const tint = kind === 'bark' ? spec.barkTint : spec.leafTint;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < field.lum.length; i++) {
    const v = Math.max(.3, Math.min(1.04, field.lum[i]));
    const m = Math.min(.75, field.moss[i]); // musgo puxa p/ verde sem apagar a paleta
    const o = i * 4;
    data[o] = Math.min(255, 255 * v * tint[0] * (1 - m * .38));
    data[o + 1] = Math.min(255, 255 * v * tint[1] * (1 + m * .1));
    data[o + 2] = Math.min(255, 255 * v * tint[2] * (1 - m * .3));
    data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = tierSpec.anisotropy;
  tex.needsUpdate = true;
  tex.name = `flora-${w}-${kind}-${t}`;
  cache.set(key, { tex });
  return tex;
}

// Bump PRÓPRIO linear (R8, NoColorSpace): altura do mesmo campo do albedo,
// amostrada no tamanho do preset. Nunca é o objeto do map.
export function floraBumpTexture(kind = 'foliage', world = 'CIGKV', tier = currentTier) {
  const [w, t] = resolveArgs(world, tier);
  const tierSpec = FLORA_TEXTURE_TIERS[t];
  const size = tierSpec.bump;
  evictOtherSets(`${w}:${t}`);
  const key = `bump:${kind}`;
  if (cache.has(key)) return cache.get(key).tex;
  const field = fieldFor(w, kind, t);
  const data = new Uint8Array(size * size);
  const ratio = field.size / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // média da caixa correspondente (alinhado ao albedo, sem alias de ponto)
      const x0 = Math.floor(x * ratio), x1 = Math.max(x0 + 1, Math.floor((x + 1) * ratio));
      const y0 = Math.floor(y * ratio), y1 = Math.max(y0 + 1, Math.floor((y + 1) * ratio));
      let sum = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) { sum += field.height[yy * field.size + xx]; n++; }
      }
      data[y * size + x] = Math.max(0, Math.min(255, (sum / n) * 255));
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace; // altura é dado linear, nunca sRGB
  tex.anisotropy = tierSpec.anisotropy;
  tex.needsUpdate = true;
  tex.name = `flora-${w}-${kind}-bump-${t}`;
  cache.set(key, { tex });
  return tex;
}

// Bytes de GPU do conjunto completo (mapas RGBA + bumps R8, com cadeia de
// mips exata). É a régua do orçamento por preset pinada em teste.
export function floraTextureBytes(tier = currentTier) {
  const s = FLORA_TEXTURE_TIERS[tier] ?? FLORA_TEXTURE_TIERS.low;
  const mipTexels = (size) => {
    let total = 0, cur = size;
    for (;;) { total += cur * cur; if (cur === 1) break; cur = Math.max(1, Math.floor(cur / 2)); }
    return total;
  };
  return (mipTexels(s.foliage) + mipTexels(s.bark)) * 4 + mipTexels(s.bump) * 2;
}
