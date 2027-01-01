// Khaaos Run — Fase 31/32 — VEGETAÇÃO DE PRODUÇÃO + GRAMA COM LOD (árvores, arbustos, grama).
//
// Diretiva: "árvores realistas e arbustos, gramas — todas as modelagens 3D
// nível Devs PhD". Este módulo substitui a vegetação genérica da Fase 4
// (tronco-cilindro + 3 icosaedros) por modelagem PROCEDURAL REAL:
//   • ÁRVORES POR ARQUÉTIPO DE MUNDO — tronco afilado com raízes em cone,
//     galhos primários (com sub-galhos) e dossel em blobs deformados por
//     ruído determinístico. 5 arquétipos = identidade W1-W4:
//       temperate (CIGKV) · ghostwood (Barburhen) · jungle (Priadus)
//       dry/acácia (Ckesalth) · palmeira (Arukheea);
//   • MERGE REAL DE GEOMETRIA — tronco+raízes+galhos viram UMA BufferGeometry
//     e o dossel outra: 2 draw calls instanciadas para a floresta inteira;
//   • VENTO POR SHADER — sway no vertex shader (onBeforeCompile) com fase por
//     instância e peso pela altura do vértice: copas/tufos balançam sem custo
//     de CPU e sem tocar a simulação;
//   • ARBUSTOS EM CLUSTER — 5 blobs achatados fundidos (não mais 1 esfera);
//   • GRAMA EM TUFOS — 3 lâminas cruzadas curvadas (não mais 1 plano) com
//     sway e plantio em clumps (moitas naturais).
//
// Contrato headless (mesmo das demais fábricas 3D): só THREE, PRNG semeado,
// zero document/canvas, geometrias inspecionáveis em Node. O sway usa
// onBeforeCompile (string de shader) — inerte sem renderer.
import * as THREE from 'three';
import { priadusPbrMaterial } from './textures3d.js';

// Textura/material da flora por mundo (ciclo 2 da auditoria 12 h): identidade
// folha/casca dos cinco mundos, bump linear próprio e preset sem custar o
// Low vivem em floraTextures3d.js; aqui só o consumo nos materiais.
// Re-export mantém a assinatura histórica floraTexture(kind) dos chamadores.
import { floraTexture, floraBumpTexture, floraMaterialSpec, floraWorldFor } from './floraTextures3d.js';
export { floraTexture, floraBumpTexture, floraMaterialSpec, floraWorldFor, setFloraTextureTier } from './floraTextures3d.js';

// ---------------------------------------------------------------- utils ----
// PRNG mulberry32 — determinístico, independente do SeededRng do runtime
// (módulo auto-contido, mesmo contrato do gear3d.seededRng).
export function vegRng(seed = 1) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// hash estável [0,1) a partir de 2 inteiros — deformação de vértices sem rng
// por chamada (determinismo byte a byte nas geometrias).
function hash2(i, j = 0) {
  let h = (Math.imul(i + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(j + 0x165667b1, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f) >>> 0; h ^= h >>> 16;
  return h / 4294967296;
}

// P0.2 item 2 — variação anti-cópia por instância (Priadus/Ckesalth e
// demais mundos): lotes InstancedMesh com a mesma geometria não podem sair
// com escala/rotação/tint idênticos em sequência, senão o olho detecta a
// cópia em segundos. Sequência de fase áurea por índice: vizinhos diferem
// sempre de forma mensurável (sx ≥ .10, sy ≥ .07, tint ≥ .06), sem rng com
// estado, sem draw call novo e com determinismo total por seed.
export function instanceVariation(seed = 1, index = 0) {
  const rawBase = hash2(Number(seed) >>> 0, 7919);
  const base = ((rawBase % 1) + 1) % 1; // hash2 pode devolver negativo
  const i = Math.max(0, Math.floor(index) || 0);
  const phase = (base + (i + 1) * 0.6180339887498949) % 1;
  const phase2 = (base * 1.7 + (i + 1) * 0.3819660112501051) % 1;
  const phase3 = (base * 2.3 + (i + 1) * 0.7548776662466927) % 1;
  return Object.freeze({
    sx: .86 + phase * .28,          // .86–1.14
    sy: .90 + phase2 * .20,         // .90–1.10
    sz: .86 + phase3 * .28,         // .86–1.14
    rot: (phase2 - .5) * .7,        // ±.35 rad quando o spot não traz rotação
    tilt: (phase3 - .5) * .07,      // inclinação orgânica sutil
    tintScale: .87 + phase * .24,   // .87–1.11 sobre o tint do spot
    warmth: (phase2 - .5) * .10,    // ±5% quente/frio entre vizinhos
  });
}

// Tint do spot com jitter anti-cópia: mesma cor de paleta em sequência
// nunca renderiza igual (brilho + temperatura variam por instância).
function jitterTint(base, variation) {
  const c = new THREE.Color(base);
  const s = variation.tintScale, w = variation.warmth;
  c.r = Math.min(1, c.r * s * (1 + w));
  c.g = Math.min(1, c.g * s);
  c.b = Math.min(1, c.b * s * (1 - w));
  return c;
}

// Funde N BufferGeometry (todas com position/normal/uv) em UMA nova. Converte
// para non-indexed antes (triângulos soltos) — merge sem bookkeeping de índice.
export function mergeGeoms(geoms) {
  let vCount = 0;
  const parts = geoms.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    vCount += ng.attributes.position.count;
    return ng;
  });
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let vo = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    vo += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// Normais lisas de verdade em geometria NON-INDEXED (AUDITORIA FLORA
// 2026-12-31): computeVertexNormals() numa malha sem índice devolve normal
// de FACE — era isso que "alisava" copa/arbusto para faceta dura, o
// contrário da intenção. Aqui a normal de face é calculada e depois
// MÉDIA por posição coincidente: cópias do mesmo vértice compartilham a
// mesma normal, a massa lê contínua, e tris/draws/contagens não mudam
// (zero custo por frame, só build). Devolve a maior divergência residual
// entre cópias coincidentes (0 = soldado) p/ teste pinar o invariante.
export function smoothNormalsByPosition(geo, precision = 5) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const sums = new Map();
  const keyOf = (i) => `${p.getX(i).toFixed(precision)},${p.getY(i).toFixed(precision)},${p.getZ(i).toFixed(precision)}`;
  for (let i = 0; i < p.count; i++) {
    const k = keyOf(i);
    let a = sums.get(k);
    if (!a) { a = [0, 0, 0, 0]; sums.set(k, a); }
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); a[3]++;
  }
  for (let i = 0; i < p.count; i++) {
    const a = sums.get(keyOf(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  n.needsUpdate = true;
  return geo;
}

// Maior divergência de normal/cor entre cópias coincidentes (prova
// mensurável do defeito e da correção; 0 = superfície soldada).
export function coincidentVertexDivergence(geo, precision = 5) {
  const p = geo.attributes.position, n = geo.attributes.normal, col = geo.attributes.color;
  const seen = new Map();
  let maxNormal = 0, maxColor = 0, coincident = 0;
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(precision)},${p.getY(i).toFixed(precision)},${p.getZ(i).toFixed(precision)}`;
    const cur = [n.getX(i), n.getY(i), n.getZ(i),
      col ? col.getX(i) : 0, col ? col.getY(i) : 0, col ? col.getZ(i) : 0];
    const prev = seen.get(k);
    if (prev) {
      coincident++;
      maxNormal = Math.max(maxNormal, Math.hypot(cur[0] - prev[0], cur[1] - prev[1], cur[2] - prev[2]));
      maxColor = Math.max(maxColor, Math.hypot(cur[3] - prev[3], cur[4] - prev[4], cur[5] - prev[5]));
    } else seen.set(k, cur);
  }
  return { coincident, unique: seen.size, maxNormal, maxColor };
}

// Aplica matriz rígida (posição/rotação/escala) a uma geometria — posição E
// normal (escala uniforme mantém normals válidas sem matriz inversa).
function xform(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = null, sz = null } = {}) {
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
    .scale(new THREE.Vector3(s, sy ?? s, sz ?? s));
  geo.applyMatrix4(m);
  geo.translate(x, y, z);
  return geo;
}

// Deformação orgânica: empurra cada vértice ao longo da própria normal com
// ruído hash (amplitude proporcional ao raio). Silhueta de copa "quebrada",
// imita clusters de folhagem. flatShading ignora normals antigas.
function deformOrganic(geo, { amp = .22, seed = 0, minY = null, yFade = 1 } = {}) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  // AUDITORIA FLORA 2026-12-31: deslocar ao longo da normal da FACE rachava
  // vértices coincidentes de faces vizinhas (cada cópia ia p/ um lado) e a
  // copa lia faceta/crack tipo Roblox. Direção RADIAL a partir do centro:
  // cópias coincidentes recebem o MESMO deslocamento e continuam soldadas.
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  for (let i = 0; i < p.count; i++) {
    const vy = p.getY(i);
    if (minY != null && vy < minY) continue;
    const fade = yFade === 1 ? 1 : THREE.MathUtils.clamp(vy * yFade, .15, 1);
    // ruído ESPACIAL multi-frequência (2026-12-21, veredito Roblox): o hash
    // por ÍNDICE rachava vértices coincidentes de faces vizinhas e lia como
    // polígono quebrado; por posição, a massa deforma contínua e orgânica.
    const vx = p.getX(i), vz = p.getZ(i);
    const nse = Math.sin(vx * 3.1 + seed * .7) * Math.cos(vy * 2.7 - seed * .3)
      + .55 * Math.sin(vz * 5.3 + vx * 1.7 + seed * 1.3)
      + .3 * Math.sin((vx + vz) * 9.1 - vy * 4.2);
    const d = nse * .62 * amp * fade;
    let dx = vx - c.x, dy = vy - c.y, dz = vz - c.z;
    const dl = Math.hypot(dx, dy, dz);
    if (dl > 1e-6) { dx /= dl; dy /= dl; dz /= dl; }
    else { dx = n.getX(i); dy = n.getY(i); dz = n.getZ(i); }
    p.setXYZ(i, vx + dx * d, vy + dy * d * .6, vz + dz * d);
  }
  p.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

// Variação de superfície por vértice: quebra o aspecto de cor chapada sem
// texturas externas, mantendo a geração determinística e compatível com Node.
function addSurfaceMottle(geo, seed, surface = 'foliage') {
  // Solda as normais ANTES da cor: o volume por luz usa normal.y — com
  // normal de face, cada cópia coincidente ganhava um tom e a copa lia
  // retalho. Normal média por posição + grão espacial = cor contínua.
  smoothNormalsByPosition(geo);
  const p = geo.attributes.position, n = geo.attributes.normal;
  const box = new THREE.Box3().setFromBufferAttribute(p);
  const spanY = Math.max(.001, box.max.y - box.min.y);
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = THREE.MathUtils.clamp((y - box.min.y) / spanY, 0, 1);
    // grão ESPACIAL (não por índice): cópias coincidentes de um vértice
    // recebem a mesma cor — grão por índice pintava cada face de um tom e
    // costurava a copa em retalhos. Quantização fina preserva o grão.
    const grain = hash2(
      Math.round(x * 61) + Math.round(z * 43) * 131 + seed * 17,
      Math.round(y * 53) - Math.round(x * 29) * 71 + seed);
    let r, g, b;
    if (surface === 'bark') {
      const rib = Math.sin(Math.atan2(z, x) * 10 + y * 2.4 + seed * .013);
      const v = THREE.MathUtils.clamp(.82 + grain * .16 + rib * .045 - (1 - h) * .035, .68, 1.04);
      r = v * 1.04; g = v * .98; b = v * .88;
    } else {
      const dapple = Math.sin(x * 5.2 + z * 4.1 + y * 3.2 + seed * .17) * .06;
      // volume por luz: ventre em sombra profunda, topo aceso (2026-12-21)
      const v = THREE.MathUtils.clamp(.62 + grain * .22 + Math.max(0, n.getY(i)) * .22
        + Math.min(0, n.getY(i)) * .18 + (h - .45) * .16 + dapple, .42, 1.12);
      r = v * .95; g = v; b = v * .88;
    }
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

// ------------------------------------------------------- arquétipos ----
// Cada arquétipo descreve: altura do tronco, raio base/topo, número de
// galhos primários, blob do dossel (raio, achatamento, contagem, espalhamento
// vertical) e característica de silhueta.
export const TREE_ARCHETYPES = Object.freeze({
  // CIGKV — temperada crepuscular: copa oval densa em 2 andares
  temperate: Object.freeze({ trunkH: 3.4, rBase: .3, rTop: .13, branches: 3, blobs: 5, blobR: 1.55, squash: .82, spreadY: [2.7, 4.6], lean: .07, droop: 0 }),
  // Barburhen — pinheiro frio: porte alto, dossel cônico em camadas caídas
  // (arquétipo histórico; NÃO é mais o de Barburhen — ver ghostwood)
  pine: Object.freeze({ trunkH: 4.6, rBase: .26, rTop: .07, branches: 4, blobs: 6, blobR: 1.25, squash: .62, spreadY: [2.0, 4.9], lean: .04, droop: .55 }),
  // Barburhen cidade fantasma — árvore morta/torta retomada pelo musgo:
  // tronco inclinado, galhos nus caídos e copa esparsa achatada de musgo.
  // O pinheiro frio era herança da bioma de neve removida (cânone: árvores
  // mortas sem folhagem + floresta tomando a cidade, nunca pinhal frio).
  ghostwood: Object.freeze({ trunkH: 4.1, rBase: .34, rTop: .09, branches: 5, blobs: 3, blobR: 1.35, squash: .5, spreadY: [2.5, 4.3], lean: .17, droop: .38, wide: 1.18 }),
  // Priadus — selva: tronco robusto, dossel alto e largo com raízes aéreas
  // PRIADUS REALISMO (veredito Roblox): a jungle antiga tinha 5,8 m de
  // altura — árvore de jardim, não selva. Porte de floresta tropical:
  // tronco de 7,6 m com sapopemas, dossel largo entre 5,4–9,4 m.
  jungle: Object.freeze({ trunkH: 7.6, rBase: .52, rTop: .2, branches: 5, blobs: 6, blobR: 2.7, squash: .68, spreadY: [5.4, 9.4], lean: .07, droop: .24, wide: 1.25 }),
  // Ckesalth — acácia seca: tronco retorcido, copa achatada e larga em
  // guarda-sol. CKESALTH REALISMO: porte adulto (antes 2,8 m lia arbusto
  // de jardim no deserto); copa esparsa e seca, sombra é o marco.
  dry: Object.freeze({ trunkH: 3.4, rBase: .34, rTop: .15, branches: 4, blobs: 4, blobR: 1.75, squash: .4, spreadY: [2.7, 4.1], lean: .16, droop: .06, wide: 1.62 }),
  // Arukheea — palmeira canônica (worldFaunaFlora: flora 'palmtree';
  // veredito Lucas 2026-12-24: "deveria ter palmeiras e não árvores do
  // Roblox"): tronco curvo anelado, coroa de frondes arqueadas e cocos —
  // nunca copa-blob. Geometria própria em buildPalmGeometries.
  palm: Object.freeze({ trunkH: 5.6, rBase: .24, rTop: .13, branches: 0, blobs: 0, blobR: 1.9, squash: .32, spreadY: [5.2, 6.1], lean: .34, droop: .8, wide: 1.9 }),
});

export function treeArchetypeFor(scenarioId = 'CIGKV') {
  return {
    CIGKV: 'temperate', Barburhen: 'ghostwood', Priadus: 'jungle',
    Ckesalth: 'dry', Arukheea: 'palm',
  }[scenarioId] ?? 'temperate';
}


// Palmeira de Arukheea (PURO, determinístico): tronco curvo em segmentos
// com raio alternado (anéis de palmeira), coroa de frondes em 2 trechos
// arqueados (base sobe, ponta cai) achatadas como lâmina, cocos no coração
// da coroa. Mesmos 2 draws instanciados e MENOS tris que a antiga copa-blob
// 'astral' (576 detail 1 / 248 detail 0) — budget sem re-pin. Spots e
// colliders do naturePlan intactos: só a silhueta muda.
export function buildPalmGeometries({ seed = 1, detail = 1 } = {}) {
  const A = TREE_ARCHETYPES.palm;
  const rng = vegRng(seed);
  const barkParts = [];
  const SEG = detail === 0 ? 4 : 6;
  const radial = detail === 0 ? 5 : 6;
  let px = 0, pz = 0, topX = 0, topZ = 0;
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG, t1 = (i + 1) / SEG;
    const h = (A.trunkH / SEG) * 1.08;
    const ring = i % 2 === 0 ? 1.07 : .94; // anéis do tronco
    const r0 = THREE.MathUtils.lerp(A.rBase, A.rTop, t0) * ring;
    const r1 = THREE.MathUtils.lerp(A.rBase, A.rTop, t1) / ring;
    const seg = new THREE.CylinderGeometry(r1, r0, h, radial);
    const drift = A.lean * t0 * t0;
    xform(seg, { x: px + drift * .55, y: A.trunkH * t0 + h / 2, z: pz, rz: -drift * .42 });
    px += drift * .55; pz += drift * .2;
    topX = px; topZ = pz;
    barkParts.push(seg);
  }
  if (detail !== 0) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rng() * .8;
      const len = .5 + rng() * .3;
      const root = new THREE.ConeGeometry(A.rBase * .55, len, 5);
      xform(root, {
        x: Math.cos(a) * len * .45, y: len * .22, z: Math.sin(a) * len * .45,
        rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25,
      });
      barkParts.push(root);
    }
  }
  const crownY = A.trunkH + .12;
  const canopyParts = [];
  // coração da coroa
  const heart = new THREE.IcosahedronGeometry(.3, 0);
  deformOrganic(heart, { amp: .14, seed: seed + 3 });
  xform(heart, { x: topX, y: crownY, z: topZ, sy: .8 });
  canopyParts.push(heart);
  // cocos sob a coroa (só detail 1)
  if (detail !== 0) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng();
      const nut = new THREE.IcosahedronGeometry(.14, 0);
      xform(nut, { x: topX + Math.cos(a) * .26, y: crownY - .3, z: topZ + Math.sin(a) * .26, sy: 1.15 });
      canopyParts.push(nut);
    }
  }
  // frondes: cone achatado em 2 trechos — base arqueada pra cima, ponta
  // caindo; largura de lâmina (sz fino) lê palmeira de qualquer ângulo.
  const fronds = detail === 0 ? 7 : 10;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rng() * .55;
    const len = 1.9 + rng() * .7;
    const lift = .5 + rng() * .35;          // ângulo da base (rad acima do horizonte)
    const baseLen = len * .55, tipLen = len * .55;
    const dirX = Math.cos(a), dirZ = Math.sin(a);
    const base = new THREE.ConeGeometry(.21, baseLen, 4, 1);
    // cone aponta +Y: gira p/ apontar p/ fora e pra cima, achata a lâmina
    xform(base, {
      x: topX + dirX * Math.cos(lift) * baseLen * .5,
      y: crownY + Math.sin(lift) * baseLen * .5,
      z: topZ + dirZ * Math.cos(lift) * baseLen * .5,
      rz: dirX * (Math.PI / 2 - lift), rx: -dirZ * (Math.PI / 2 - lift),
      sz: .32,
    });
    canopyParts.push(base);
    const jointX = topX + dirX * Math.cos(lift) * baseLen;
    const jointY = crownY + Math.sin(lift) * baseLen;
    const jointZ = topZ + dirZ * Math.cos(lift) * baseLen;
    const droop = .55 + rng() * .5;         // ponta cai abaixo do horizonte
    const tip = new THREE.ConeGeometry(.13, tipLen, 4, 1);
    xform(tip, {
      x: jointX + dirX * Math.cos(droop) * tipLen * .5,
      y: jointY - Math.sin(droop) * tipLen * .5,
      z: jointZ + dirZ * Math.cos(droop) * tipLen * .5,
      rz: dirX * (Math.PI / 2 + droop), rx: -dirZ * (Math.PI / 2 + droop),
      sz: .3,
    });
    canopyParts.push(tip);
  }
  const trunk = addSurfaceMottle(mergeGeoms(barkParts), seed, 'bark');
  const canopy = addSurfaceMottle(mergeGeoms(canopyParts), seed + 101, 'foliage');
  return { trunk, canopy, height: crownY + .9 };
}

// Geometrias da árvore (PURO, determinístico por seed):
//   trunk  — tronco afilado + 4 raízes em cone + galhos primários (com cotões)
//   canopy — blobs deformados nas pontas dos galhos + andar superior
//   height — altura aproximada (para sombras de contato e LOD)
// `detail` (identidade Barburhen 2026-12-13): 1 = herói (blob 80 tris);
// 0 = campo denso de LOD (blob 20 tris) — a MESMA silhueta de arquétipo a
// ~1/4 dos tris, p/ densificar a arena 5× sem estourar o teto do Low
// (identidade não se apaga p/ FPS; resolve-se com técnica).
export function buildTreeGeometries({ archetype = 'temperate', seed = 1, detail = 1 } = {}) {
  if (archetype === 'palm') return buildPalmGeometries({ seed, detail });
  const A = TREE_ARCHETYPES[archetype] ?? TREE_ARCHETYPES.temperate;
  const rng = vegRng(seed);
  const barkParts = [];

  // tronco afilado (segmentos de altura p/ leve curva do lean);
  // detail 0 (campo denso): tronco é o custo dominante — 2 segmentos,
  // 5 lados, 2 raízes, galhos de 4 lados (silhueta igual de longe)
  const SEG = detail === 0 ? 2 : 4;
  const radial = detail === 0 ? 5 : 6;
  let px = 0, pz = 0;
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG, t1 = (i + 1) / SEG;
    const h = (A.trunkH / SEG) * 1.06;             // overlap evita fresta
    const r0 = THREE.MathUtils.lerp(A.rBase, A.rTop, t0);
    const r1 = THREE.MathUtils.lerp(A.rBase, A.rTop, t1);
    const seg = new THREE.CylinderGeometry(r1, r0, h, radial);
    const drift = A.lean * t0;
    xform(seg, { x: px + drift * .6, y: A.trunkH * t0 + h / 2, z: pz, rz: -drift * .35 });
    px += drift * .6; pz += drift * .22;
    barkParts.push(seg);
  }
  // raízes em cone sapando a base (direções com jitter determinístico)
  for (let i = 0; i < (detail === 0 ? 2 : 4); i++) {
    const a = (i / 4) * Math.PI * 2 + rng() * .8;
    const len = .55 + rng() * .35;
    const root = new THREE.ConeGeometry(A.rBase * .55, len, 5);
    xform(root, {
      x: Math.cos(a) * len * .45, y: len * .22, z: Math.sin(a) * len * .45,
      rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25,
    });
    barkParts.push(root);
  }
  // galhos primários saindo a 55-70% da altura + sub-galho (cotão)
  const canopyParts = [];
  const bY0 = A.trunkH * .55;
  for (let b = 0; b < A.branches; b++) {
    const a = (b / A.branches) * Math.PI * 2 + rng() * 1.2;
    const t = .55 + rng() * .3;
    const bLen = A.blobR * (.8 + rng() * .5);
    const bY = bY0 + rng() * (A.trunkH * .35);
    const tilt = A.droop > 0 ? 1.15 + A.droop : .95 + rng() * .3;   // pinheiro deixa cair
    const branch = new THREE.CylinderGeometry(.05, .09, bLen, detail === 0 ? 4 : 5);
    xform(branch, {
      x: Math.cos(a) * bLen * .5, y: bY - bLen * Math.cos(tilt) * .32, z: Math.sin(a) * bLen * .5,
      rz: Math.cos(a) * tilt, rx: -Math.sin(a) * tilt,
    });
    barkParts.push(branch);
    // blob da ponta do galho (dossel inferior)
    // blob de ponta é pequeno: detail 0 sempre (20 vs 80 tris) — financia
    // a densificação sem tocar na silhueta do dossel principal
    const tip = new THREE.IcosahedronGeometry(A.blobR * .62, 0);
    deformOrganic(tip, { amp: .2, seed: seed + b * 7 });
    xform(tip, {
      x: Math.cos(a) * bLen * .92, y: bY - bLen * Math.cos(tilt) * .52 + .12, z: Math.sin(a) * bLen * .92,
      s: 1, sy: A.squash, sz: 1,
    });
    canopyParts.push(tip);
  }
  // dossel principal: blobs sobrepostos subindo em espiral até o topo
  const wide = A.wide ?? 1;
  for (let k = 0; k < A.blobs; k++) {
    const t = k / Math.max(1, A.blobs - 1);
    const y = THREE.MathUtils.lerp(A.spreadY[0], A.spreadY[1], t);
    const shrink = .62 + .38 * Math.sin(Math.PI * Math.min(1, t * .85 + .12));
    const blob = new THREE.IcosahedronGeometry(A.blobR * shrink, detail);
    deformOrganic(blob, { amp: .26, seed: seed + 31 + k * 13 });
    xform(blob, {
      x: (rng() - .5) * 1.1 * wide, y, z: (rng() - .5) * 1.1 * wide,
      s: wide, sy: A.squash, sz: wide,
    });
    canopyParts.push(blob);
  }
  const trunk = addSurfaceMottle(mergeGeoms(barkParts), seed, 'bark');
  const canopy = addSurfaceMottle(mergeGeoms(canopyParts), seed + 101, 'foliage');
  return { trunk, canopy, height: A.trunkH + A.blobR * A.squash };
}

// ---------------------------------------------------------- arbusto ----
// Cluster de 5 blobs achatados fundidos (massa orgânica com "bolsões"),
// raio total ~.95 — substitui a esfera única da Fase 4.
export function buildBushGeometry({ seed = 1, detail = 1 } = {}) {
  const rng = vegRng(seed);
  const parts = [];
  // 2026-12-21 (veredito Roblox): 5 blobs achatados (sy .55) liam como
  // losangos verdes no chão. Cluster de 9 massas menores e ALTAS (sy ~.9),
  // blob detail 0 liso: silhueta redonda de arbusto por 180 tris (era 400).
  const blobs = detail === 0 ? 6 : 9;
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + rng() * 1.1;
    const r = i === 0 ? 0 : .3 + rng() * .34;
    const rad = .34 + rng() * .22;
    const blob = new THREE.IcosahedronGeometry(rad, 0);
    deformOrganic(blob, { amp: .16, seed: seed + i * 5 });
    xform(blob, {
      x: Math.cos(a) * r, y: .3 + rng() * .18 + (i === 0 ? .1 : 0), z: Math.sin(a) * r,
      sy: .8 + rng() * .25, sz: .85 + rng() * .3,
    });
    parts.push(blob);
  }
  const geo = addSurfaceMottle(mergeGeoms(parts), seed + 55, 'foliage');
  smoothNormalsByPosition(geo); // massa lisa de verdade (média por posição), nunca faceta
  return geo;
}

// ---------------------------------------------------- tufo de grama ----
// 3 lâminas cruzadas (60°) com curvatura nas pontas — lê como moita de
// perto e como massa de longe; UV preserva a textura de lâmina (alphaTest).
export function grassTuftGeometry({ seed = 1, planes = 3 } = {}) {
  const rng = vegRng(seed);
  const parts = [];
  for (let i = 0; i < planes; i++) {
    const g = new THREE.PlaneGeometry(.5 + rng() * .22, .68 + rng() * .3, 1, 2); // 12 tris/tufo (era 18)
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const vy = p.getY(v);                          // -h/2..h/2 → 0..1
      const t = (vy / .9 + .5);
      p.setX(v, p.getX(v) + (hash2(v, seed + i) - .5) * .06 + t * t * .12); // curva
      p.setY(v, vy * (.8 + hash2(v + 97, seed + i) * .4));
    }
    xform(g, { rz: (rng() - .5) * .1, ry: (i / planes) * Math.PI + rng() * .5, y: .38 });
    parts.push(g);
  }
  return mergeGeoms(parts);
}

// ------------------------------------------------------ vento/shader ----
// Injeta sway senoidal no vertex shader. Peso = altura do vértice (topo
// balança, base firme); fase por instância via coluna de translação da
// instanceMatrix — cada árvore/tufo oscila fora de fase (sem efeito "metrônomo").
export function patchSway(material, { strength = .05, freq = 1.5, yScale = .22 } = {}) {
  const st = Math.max(0, strength), fr = Math.max(.1, freq), ys = Math.max(.01, yScale);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSwayTime = { value: 0 };
    shader.uniforms.uSwayStrength = { value: st };
    shader.uniforms.uSwayFreq = { value: fr };
    shader.uniforms.uSwayYScale = { value: ys };
    shader.vertexShader = [
      'uniform float uSwayTime; uniform float uSwayStrength;',
      'uniform float uSwayFreq; uniform float uSwayYScale;',
      shader.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'float swayW = clamp(transformed.y * uSwayYScale, 0.0, 1.0);',
        'float swayPh = 0.0;',
        '#ifdef USE_INSTANCING',
        '  swayPh = instanceMatrix[3].x * 0.53 + instanceMatrix[3].z * 0.71;',
        '#endif',
        'transformed.x += sin(uSwayTime * uSwayFreq + swayPh) * uSwayStrength * swayW;',
        'transformed.z += cos(uSwayTime * uSwayFreq * 0.83 + swayPh * 1.17) * uSwayStrength * swayW * 0.72;',
      ].join('\n')),
    ].join('\n');
    material.userData.swayShader = shader;
  };
  material.customProgramCacheKey = () => `sway:${st}:${fr}:${ys}`;
  return material;
}

// Tick do vento — main3d chama 1×/frame com o relógio global. Inerte quando
// os shaders ainda não compilaram (headless/primeiro frame) e quando a cena
// não registra materiais de sway.
export function tickVegetationWind(scene, t) {
  const mats = scene?.userData?.swayMats;
  if (!mats) return;
  for (const m of mats) {
    const u = m?.userData?.swayShader?.uniforms;
    if (u?.uSwayTime) u.uSwayTime.value = t;
  }
}

// ------------------------------------------------------ campos prontos ----
// Fábrica de campo de árvores: recebe spots {x,z,s,rot,tilt} já validados
// pelo chamador (colliders/distritos) e devolve o PAR InstancedMesh
// (tronco+raízes+galhos | dossel) com tint por instância e vento ativo.
export function buildTreeField({ archetype = 'temperate', seed = 1, spots = [], swayStrength = .045, detail = 1, smoothCanopy = true, world = archetype } = {}) {
  const { trunk, canopy } = buildTreeGeometries({ archetype, seed, detail });
  // PRIADUS REALISMO: flatShading em blob de 20 faces lê quadriculado
  // (lição #528). Com smoothCanopy, normals recalculadas da geometria
  // deformada e material liso — massa de folhagem, não polígono.
  if (smoothCanopy) smoothNormalsByPosition(canopy);
  const matSpec = floraMaterialSpec(world);
  const trunkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.22, 1.2, 1.16), map: floraTexture('bark', world), bumpMap: floraBumpTexture('bark', world), bumpScale: matSpec.barkBumpScale, roughness: matSpec.barkRoughness, metalness: 0, vertexColors: true });
  const canopyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.18, 1.18, 1.14), map: floraTexture('foliage', world), bumpMap: floraBumpTexture('foliage', world), bumpScale: matSpec.foliageBumpScale, roughness: matSpec.foliageRoughness, metalness: 0, flatShading: !smoothCanopy, vertexColors: true });
  patchSway(canopyMat, { strength: swayStrength, freq: 1.45, yScale: .2 });
  const trunks = new THREE.InstancedMesh(trunk, trunkMat, Math.max(1, spots.length));
  const canopies = new THREE.InstancedMesh(canopy, canopyMat, Math.max(1, spots.length));
  trunks.castShadow = trunks.receiveShadow = true;
  canopies.castShadow = canopies.receiveShadow = true;
  const dummy = new THREE.Object3D();
  spots.forEach((sp, i) => {
    const s = sp.s ?? 1;
    const v = instanceVariation(seed, i);
    dummy.position.set(sp.x, sp.y ?? 0, sp.z);
    // eixos explícitos do chamador são respeitados; o que falta, a variação
    // anti-cópia preenche (nunca escala/rotação/tint idênticos em sequência)
    dummy.rotation.set((sp.tiltX ?? v.tilt), sp.rot ?? v.rot, sp.tilt ?? -v.tilt);
    dummy.scale.set(s * (sp.sx ?? v.sx), s * (sp.sy ?? v.sy), s * (sp.sz ?? v.sz));
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);
    if (sp.trunkTint) trunks.setColorAt(i, jitterTint(sp.trunkTint, v));
    if (sp.tint) canopies.setColorAt(i, jitterTint(sp.tint, v));
  });
  trunks.count = canopies.count = spots.length;
  if (trunks.instanceColor) trunks.instanceColor.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere?.(); canopies.computeBoundingSphere?.();
  return { trunks, canopies };
}

// Campo de arbustos (1 InstancedMesh, tint por instância).
export function buildBushField({ seed = 1, spots = [], swayStrength = .06, detail = 1, smooth = true, world = 'CIGKV' } = {}) {
  const geo = buildBushGeometry({ seed, detail });
  if (smooth) smoothNormalsByPosition(geo);
  const matSpec = floraMaterialSpec(world);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.18, 1.18, 1.14), map: floraTexture('foliage', world), bumpMap: floraBumpTexture('foliage', world), bumpScale: matSpec.foliageBumpScale, roughness: matSpec.foliageRoughness, metalness: 0, flatShading: !smooth, vertexColors: true });
  patchSway(mat, { strength: swayStrength, freq: 1.8, yScale: .8 });
  const bushes = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length));
  bushes.castShadow = bushes.receiveShadow = true;
  const dummy = new THREE.Object3D();
  spots.forEach((sp, i) => {
    const s = sp.s ?? 1;
    const v = instanceVariation(seed + 17, i);
    dummy.position.set(sp.x, sp.y ?? 0, sp.z);
    // anti-cópia: escala anisotrópica + inclinação + tint por instância —
    // o cluster único de 5 blobs nunca se repete igual ao vizinho
    dummy.rotation.set(v.tilt, (sp.rot ?? 0) + v.rot * .5, -v.tilt);
    dummy.scale.set(sp.sx ?? s * v.sx, sp.sy ?? s * v.sy, sp.sz ?? s * v.sz);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, jitterTint(sp.tint ?? '#f2f2f2', v));
  });
  bushes.count = spots.length;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  bushes.computeBoundingSphere?.();
  return bushes;
}

// F45 — elementos naturais do chão: malhas de detalhe geradas uma vez e
// instanciadas por família para manter o custo de draw calls previsível.
function buildFallenLogGeometry(seed) {
  const trunk = new THREE.CylinderGeometry(.15, .22, 2.25, 7, 1); // Frente C: segmento de altura invisível financia o campo de treinamento
  xform(trunk, { rz: Math.PI / 2 }); // eixo longitudinal no chão (X)
  const branchA = new THREE.CylinderGeometry(.035, .075, .62, 5, 1);
  xform(branchA, { x: -.42, y: .18, z: .02, rz: .78 });
  const branchB = new THREE.CylinderGeometry(.03, .065, .48, 5, 1);
  xform(branchB, { x: .38, y: .13, z: -.03, rz: -.9 });
  return addSurfaceMottle(mergeGeoms([trunk, branchA, branchB]), seed, 'bark');
}

function buildStumpGeometry(seed) {
  // Frente C: anéis de crescimento de 15 cm com menos segmentos —
  // invisível além de 2 m, financia o campo de treinamento no teto Low
  const body = new THREE.CylinderGeometry(.22, .34, .58, 7, 1);
  xform(body, { y: .29 });
  const top = new THREE.CircleGeometry(.22, 7);
  xform(top, { rx: -Math.PI / 2, y: .58 });
  // Frente B trincheiras (2026-12-17) — financiamento de tris do Low:
  // anéis de crescimento de 9 mm custavam 108 tris/toco (torus 3×10 +
  // 3×8) × ~65 instâncias no CIGKV low; segmentos menores mantêm o
  // detalhe de perto e liberam ~4,4k tris p/ a família nova caber no
  // teto de 182k da seed apertada (555), sem tocar contagens/posições.
  const ringA = new THREE.TorusGeometry(.15, .009, 2, 6);
  xform(ringA, { rx: -Math.PI / 2, y: .585 });
  const ringB = new THREE.TorusGeometry(.08, .006, 2, 5);
  xform(ringB, { rx: -Math.PI / 2, y: .586 });
  return addSurfaceMottle(mergeGeoms([body, top, ringA, ringB]), seed, 'bark');
}

function buildFernGeometry(seed) {
  const rng = vegRng(seed), blades = [];
  for (let i = 0; i < 7; i++) {
    const h = .62 + rng() * .38;
    const blade = new THREE.PlaneGeometry(.22 + rng() * .08, h, 1, 4);
    const p = blade.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const t = THREE.MathUtils.clamp((p.getY(v) + h / 2) / h, 0, 1);
      p.setX(v, p.getX(v) * (1 - .72 * t));
      p.setZ(v, Math.sin(t * Math.PI / 2) * .12);
    }
    blade.translate(0, h / 2, 0);
    xform(blade, { ry: (i / 7) * Math.PI * 2 + (rng() - .5) * .25 });
    blades.push(blade);
  }
  const geo = mergeGeoms(blades);
  smoothNormalsByPosition(geo);
  return addSurfaceMottle(geo, seed, 'foliage');
}

export function buildNaturalDressingField({ placements = [], seed = 1, world = 'CIGKV' } = {}) {
  const group = new THREE.Group();
  group.name = 'naturalGroundDressing';
  const definitions = {
    stone: {
      geometry: () => {
        const geo = new THREE.IcosahedronGeometry(.52, 0);
        deformOrganic(geo, { amp: .12, seed });
        return addSurfaceMottle(geo, seed + 1, 'bark');
      }, roughness: .97, shadow: true, offset: .20,
    },
    fallenLog: { geometry: () => buildFallenLogGeometry(seed + 2), roughness: .96, shadow: true, offset: .17 },
    stump: { geometry: () => buildStumpGeometry(seed + 3), roughness: .95, shadow: true, offset: 0 },
    fern: { geometry: () => buildFernGeometry(seed + 4), roughness: .9, shadow: false, offset: 0 },
  };
  const meshes = [];
  const dummy = new THREE.Object3D();
  for (const [type, spec] of Object.entries(definitions)) {
    const list = placements.filter((p) => p.type === type);
    if (!list.length) continue;
    const kind = type === 'fern' ? 'foliage' : 'bark';
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(1.16, 1.16, 1.13), roughness: spec.roughness, metalness: 0,
      map: floraTexture(kind, world), bumpMap: floraBumpTexture(kind, world),
      bumpScale: kind === 'foliage' ? floraMaterialSpec(world).foliageBumpScale : floraMaterialSpec(world).barkBumpScale,
      vertexColors: true, flatShading: type !== 'fern',
      side: type === 'fern' ? THREE.DoubleSide : THREE.FrontSide,
    });
    const mesh = new THREE.InstancedMesh(spec.geometry(), material, list.length);
    mesh.name = `groundDressing:${type}`;
    mesh.castShadow = spec.shadow;
    mesh.receiveShadow = spec.shadow;
    list.forEach((p, i) => {
      const s = p.scale ?? 1;
      const v = instanceVariation(seed + type.length * 131, i);
      dummy.position.set(p.x, (p.y ?? 0) + spec.offset * s, p.z);
      dummy.rotation.set(type === 'fallenLog' ? (p.tilt ?? 0) : v.tilt, (p.rot ?? 0) + v.rot * .5, type === 'fallenLog' ? (p.tilt ?? 0) : -v.tilt);
      // anti-cópia: pedra/tronco/toco/samambaia da mesma família ganham
      // proporção e tint próprios — zero draw call novo, mesma contagem
      dummy.scale.set(s * v.sx, s * v.sy, s * v.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, jitterTint(p.tint ?? '#f2f2f2', v));
    });
    mesh.count = list.length;
    mesh.computeBoundingSphere?.();
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    meshes.push(mesh);
  }
  return { group, meshes, counts: Object.fromEntries(meshes.map((m) => [m.name.split(':')[1], m.count])) };
}

// ------------------------------------------- grama com LOD de distância ----
// Fase 32 — a grama é o ativo mais CARO do cenário (milhares de tufos com
// alpha-test e overdraw) e não precisa de detalhe longe. O campo é dividido
// em CHUNKS (células da grade) e cada chunk assume 1 de 4 tiers pela
// distância da CÂMERA ao centro do chunk:
//   full     (< nearDist)     — todos os tufos do chunk;
//   sparse   (< midDist)      — fração sparseKeep dos tufos (ceil), ordem de
//                               plantio estável — o "desbaste" não tremula ao andar;
//   impostor (< impostorDist) — Fase 34 — 1 só QUAD cruzado por chunk (no
//                               campo global de impostores): lê como mancha
//                               de capim no horizonte por ~2 triângulos;
//   hidden   (>= impostorDist)— chunk invisível (custo de render 0).
// Custo por frame: 1 hipotenusa por chunk (dezenas) + troca de visible/count
// (tufos) + empacotamento de matrizes só da FAIXA de impostores visível
// (poucas células). Sem reescrita de matrizes dos tufos, sem duplicação de
// geometria; chunks ocultos não geram draw call.

// Divide spots em células da grade (PURO e determinístico — ordenado por
// chave da célula). Cada chunk carrega o CENTRO médio dos membros, usado no
// teste de distância do LOD.
export function grassChunkify(spots, { chunkSize = 25 } = {}) {
  const cs = Math.max(4, chunkSize);
  const map = new Map();
  spots.forEach((sp, i) => {
    const kx = Math.floor(sp.x / cs), kz = Math.floor(sp.z / cs);
    const key = `${kx}:${kz}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  });
  const chunks = [];
  for (const [key, indices] of map) {
    const [kx, kz] = key.split(':').map(Number);
    let sx = 0, sz = 0;
    for (const i of indices) { sx += spots[i].x; sz += spots[i].z; }
    chunks.push({ kx, kz, x: sx / indices.length, z: sz / indices.length, indices });
  }
  chunks.sort((a, b) => (a.kx - b.kx) || (a.kz - b.kz));
  return chunks;
}

// Tier do chunk pela distância (PURO): 'full' | 'sparse' | 'impostor' | 'hidden'.
// Fase 34 — impostorDist <= midDist desliga a faixa (comportamento F32: hidden
// já em midDist) — retrocompatível com chamadas antigas.
export function grassChunkTier(dist, { nearDist = 28, midDist = 58, impostorDist = 110 } = {}) {
  if (dist < nearDist) return 'full';
  if (dist < midDist) return 'sparse';
  if (impostorDist > midDist && dist < impostorDist) return 'impostor';
  return 'hidden';
}

// Fase 34 — geometria do impostor: 2 quads cruzados (X) que leem como moita
// ao longe — silhueta dupla evita o "flipse" de plano único com a câmera.
// Sem textura (cor chapada por instância), sem alpha-test — custo mínimo.
export function grassImpostorGeometry({ height = 1.15, width = 3.2 } = {}) {
  const h = Math.max(.3, height), w = Math.max(.5, width);
  const a = new THREE.PlaneGeometry(w, h);
  a.translate(0, h / 2, 0);
  const b = new THREE.PlaneGeometry(w, h);
  b.translate(0, h / 2, 0);
  xform(b, { ry: Math.PI / 2 });
  return mergeGeoms([a, b]);
}

// Fase 37 — FADE SUAVE na entrada/saída da banda de impostores (PURO).
// A F34 acendia o impostor em degrau (alpha fixo .55 na entrada em midDist e
// corte seco na saída em impostorDist). Aqui a opacidade POR INSTÂNCIA faz a
// transição: rampa smoothstep subindo em [midDist, midDist+zone] e descendo
// em [impostorDist-zone, impostorDist] — a mancha "nasce" do desbaste e
// "morre" dissolvendo no bake outdoor (F36), sem pop visível em nenhum bordo.
//   zone = min(fadeZone, (impostorDist - midDist) / 2) — as duas rampas nunca
//   se sobrepõem (sempre existe plateau no meio da banda).
// Banda desligada (impostorDist <= midDist, retrocompat F32): 0 em qualquer
// distância — nenhum impostor nasce.
export function grassImpostorFade(dist, { midDist = 58, impostorDist = 110, fadeZone = 14, preRoll = 0 } = {}) {
  if (!(impostorDist > midDist)) return 0;                    // banda desligada
  const zone = Math.max(.5, Math.min(fadeZone, (impostorDist - midDist) / 2));
  // F38 — pre-roll: a rampa de ENTRADA começa ANTES de midDist (cross-fade
  // com o desbaste do tier sparse — a mancha cresce sob os tufos que raleiam).
  // Opt-in (default 0 = contrato F37 intocado) e CAPADO pela própria zone —
  // o fadeIn nunca alcança o tier full nem invade a rampa de saída.
  const pre = Math.max(0, Math.min(preRoll ?? 0, zone));
  const enter = midDist - pre;
  if (!(dist >= enter) || !(dist <= impostorDist)) return 0; // fora da banda
  const fadeIn = smoothStep(enter, enter + zone, dist);
  const fadeOut = 1 - smoothStep(impostorDist - zone, impostorDist, dist);
  return fadeIn * fadeOut;                                    // 0..1
}

// F38 — DESBASTE GRADUAL do tier sparse (PURO): a F32 raleava em DEGRAU
// (count saltava de fullCount p/ ceil(fullCount×sparseKeep) na entrada e
// morria seco em midDist). Aqui o count É o fade:
//   entrada [nearDist, nearDist+entryZone] — fullCount → plateau (smoothstep);
//   plateau (meio da banda) — MESMO contrato F32: max(1, ceil(n×sparseKeep));
//   saída [midDist−exitZone, midDist] — plateau → 0 (raléia até sumir).
// As zonas são capadas a 45% da banda cada (sempre resta plateau ≥ 10%);
// banda degenerada (midDist ≤ nearDist) vira degrau puro retrocompatível.
// A ordem de plantio é estável — reduzir count nunca troca QUAIS tufos
// aparecem (mesmo contrato anti-tremedeira da F32).
export function grassSparseCount(dist, {
  fullCount = 0, nearDist = 28, midDist = 58, sparseKeep = .4,
  entryZone = 10, exitZone = 12,
} = {}) {
  const n = Math.max(0, fullCount | 0);
  if (n === 0) return 0;
  if (dist < nearDist) return n;                              // tier full
  if (dist >= midDist) return 0;                              // impostor/hidden
  const plateau = Math.max(1, Math.ceil(n * Math.max(0, Math.min(1, sparseKeep))));
  const span = midDist - nearDist;
  const ez = Math.max(0, Math.min(entryZone ?? 0, span * .45));
  const xz = Math.max(0, Math.min(exitZone ?? 0, span * .45));
  const thinIn = smoothStep(nearDist, nearDist + ez, dist);   // 0 → 1 (raleia)
  const thinOut = 1 - smoothStep(midDist - xz, midDist, dist); // 1 → 0 (morre)
  const base = n - (n - plateau) * thinIn;                    // full → plateau
  return Math.round(base * thinOut);                          // plateau → 0
}

// F38 — entradas de SOMBRA DE CONTATO para os ARBUSTOS (PURO): árvores,
// pedras e o mato rasteiro de Barburhen já ancoravam no chão via
// buildContactShadows (F7) — os arbustos em cluster (F31) ficaram fora.
// 1 entrada por arbusto: disco de tamanho proporcional à escala plantada
// (diâmetro do cluster ~2.1m × s), sem rotação (disco radial). Determinístico.
export function bushShadowEntries(bushSpots = [], { sizeFactor = 2.1 } = {}) {
  const f = Math.max(0, sizeFactor);
  return bushSpots.map((sp) => ({ x: sp.x, z: sp.z, rot: 0, size: f * (sp.s ?? 1) }));
}

// F39 — BANDA DE DISTÂNCIA da sombra de contato do SCRUB (PURO). Os discos
// do mato rasteiro (F7, ~1.05m) ancoravam o scrub à custa de RUÍDO longe:
// discos escuros minúsculos viram moiré/sujeira no horizonte e pagam overdraw
// sem ganho de leitura. Aqui o alpha POR INSTÂNCIA segue bandas — o mesmo
// vocabulário do capim (F32/F37/F38):
//   cheio   (dist ≤ nearDist) — âncora plena (silhueta grudada no chão);
//   raleio  (nearDist→farDist) — smoothstep descendo até 0 (some ANTES do
//             fog comer a vegetação — nunca some DEPOIS, sem sombra fantasma);
//   fora    (dist ≥ farDist) — 0 (nem empacota: alpha 0 não custa draw).
// Banda degenerada (farDist ≤ nearDist) vira degrau retrocompatível (1|0) —
// mesmo guard da F38 (largura 0 = degrau, sem NaN). dist suja → 0 (sombra
// nunca nasce de lixo numérico).
export function scrubShadowBand(dist, { nearDist = 30, farDist = 90 } = {}) {
  const near = Math.max(0, nearDist);
  const far = Math.max(near, farDist);
  if (!(dist >= 0)) return 0;                     // NaN/negativo → sem sombra
  if (dist <= near) return 1;                     // cheio (banda degenerada: near=0 → nunca)
  if (dist >= far) return 0;                      // fora da banda
  if (!(far > near)) return dist < near ? 1 : 0;  // degrau (far ≤ near)
  return 1 - smoothStep(near, far, dist);         // raleio suave
}

// Fase 37 — ALPHA POR INSTÂNCIA via onBeforeCompile (mesmo contrato do
// patchSway: string de shader, INERTE sem renderer — headless nunca compila).
// A InstancedMesh ganha um InstancedBufferAttribute 'instanceAlpha' (itemSize
// 1) e o material multiplica diffuseColor.a por ele no fragmento — transição
// de opacidade por chunk SEM duplicar materiais nem recompilar por instância.
export function patchInstanceAlpha(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', ['#include <common>', 'attribute float instanceAlpha;', 'varying float vInstAlpha;'].join('\n'))
      .replace('#include <begin_vertex>', ['#include <begin_vertex>', 'vInstAlpha = instanceAlpha;'].join('\n'));
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', ['#include <common>', 'varying float vInstAlpha;'].join('\n'))
      .replace('#include <color_fragment>', ['#include <color_fragment>', 'diffuseColor.a *= vInstAlpha;'].join('\n'));
    material.userData.instanceAlphaShader = shader;
  };
  material.customProgramCacheKey = () => 'inst-alpha';
  return material;
}

// Fase 37 — SOMBRAS DE CONTATO FALSAS sob os impostores: disco RADIAL com
// gradiente de alpha por VÉRTICE (centro escuro → borda transparente, itemSize
// 4 — three r125+ detecta RGBA). Nada de textura/canvas (contrato headless):
// o gradiente vive na geometria, o material só multiplica. Deitada no chão
// (rotação -90° em X), a instância ancora no MESMO relevo dos tufos (ch.y —
// média das alturas de plantio) com lift fino anti-z-fight.
export function grassShadowGeometry({ segments = 14 } = {}) {
  const seg = Math.max(6, segments | 0);
  const geo = new THREE.CircleGeometry(1, seg);
  xform(geo, { rx: -Math.PI / 2 });               // deita no plano XZ
  const pos = geo.attributes.position;
  const n = pos.count;
  const colors = new Float32Array(n * 4);          // RGBA por vértice
  for (let i = 0; i < n; i++) {
    // centro (0,0) → alpha cheio; borda r=1 → alpha 0 (smoothstep sem banda)
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    const a = 1 - smoothStep(0, 1, r);
    colors[i * 4] = 0; colors[i * 4 + 1] = 0; colors[i * 4 + 2] = 0;
    colors[i * 4 + 3] = a;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return geo;
}

// ---------------------------------- F36 — OUTDOOR IMPOSTOR (tier hidden) ----
// Evolução do tier `hidden` (≥ impostorDist): o chunk continua INVISÍVEL
// (custo de render 0 — contrato F32/F34 intocado), mas a identidade do capim
// é COZIDA nas vertex colors do terreno UMA vez no build. O horizonte lê
// "campo" pela cor do próprio chão: 0 draw calls extras, 0 matrizes por
// frame, 0 update no loop — o impostor outdoor é literalmente grátis.
// `grassOutdoorBake` é PURA: 1 contribuição por chunk (centro + família de
// tint pelo MESMO módulo POSITIVO dos impostores — kx/kz negativos seguros).
export function grassOutdoorBake(chunks = [], tintFamilies = ['#5a6b33']) {
  const cols = tintFamilies.map((c) => new THREE.Color(c));
  return chunks.map((ch) => {
    const c = cols[((ch.kx + ch.kz) % cols.length + cols.length) % cols.length];
    return { x: ch.x, z: ch.z, r: c.r, g: c.g, b: c.b };
  });
}

// Aplica o bake nas vertex colors do terreno (MUTA o atributo color uma vez):
// cada contribuição pinta um disco suave de raio `radius` — plateau no centro
// e queda smoothstep na borda (sem "bola" e sem banda). Fora do raio: byte a
// byte intacto. Custo ONE-SHOT no build (O(verts do disco) por chunk); sem
// terreno (headless sem buildScene) é no-op seguro.
export function applyOutdoorTint(terrainMesh, bake = [], { radius = 25, strength = .3 } = {}) {
  const geo = terrainMesh?.geometry;
  const color = geo?.attributes?.color;
  if (!geo || !color) return null;
  const R = Math.max(1, radius);
  const st = Math.max(0, Math.min(1, strength));
  const pos = geo.attributes.position;
  let touched = 0;
  for (const b of bake) {
    // janela grosseira por chunk antes do teste radial (evita varrer 9k verts
    // por contribuição — o disco cabe numa bbox de lado 2R)
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i);
      const dx = vx - b.x, dz = vz - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2);
      // kernel: 1 no núcleo (d < R/3), smoothstep até 0 na borda
      const k = d < R / 3 ? 1 : 1 - smoothStep(R / 3, R, d);
      const a = st * k;
      if (a <= 0) continue;
      color.setXYZ(i,
        color.getX(i) + (b.r - color.getX(i)) * a,
        color.getY(i) + (b.g - color.getY(i)) * a,
        color.getZ(i) + (b.b - color.getZ(i)) * a);
      touched++;
    }
  }
  color.needsUpdate = true;
  return { touched, radius: R, strength: st };
}

function smoothStep(a, b, v) {
  if (!(b > a)) return v >= b ? 1 : 0;   // F38 — banda de largura 0 = degrau (sem NaN)
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Campo de grama com LOD: 1 InstancedMesh por chunk (tinta por instância,
// vento por shader nos materiais das famílias de tint) + Fase 34: UM campo
// GLOBAL de impostores (1 InstancedMesh, 1 instância por chunk) para a faixa
// intermediária-distante — update empacota as matrizes dos chunks visíveis
// nessa faixa (matrizes ESCREVIDAS só ali; os tufos nunca são reescritos).
// Retorna { group, chunks, mats, impostors, update(camX, camZ) } — update é
// idempotente (mesma câmera → mesmo estado). Contrato headless: funciona em
// Node (InstancedMesh sem renderer), update é determinístico.
export function buildGrassFieldLOD({
  spots = [], seed = 1, texture = null, tintFamilies = ['#5a6b33'], alphaTest = .42,
  chunkSize = 25, nearDist = 28, midDist = 58, sparseKeep = .4, sway = null,
  impostorDist = 110, impostorHeight = 1.15, impostorWidth = 3.2, impostorOpacity = .55,
  // Fase 37 — fade de entrada/saída da banda + sombra de contato ancorada
  impostorFadeZone = 14, impostorShadow = true, impostorShadowOpacity = .5,
  impostorShadowRadius = 1.9, impostorShadowLift = .05,
  // Fase 38 — desbaste GRADUAL do sparse + cross-fade (pre-roll) do impostor
  sparseEntryZone = 10, sparseExitZone = 12, impostorPreRoll = 0,
  // Ciclo presença Fase 1 (atrás de flag; default = baseline DoubleSide):
  side = 'double', alphaToCoverage = false, tuftScale = 1, tuftPlanes = 3,
} = {}) {
  const cells = grassChunkify(spots, { chunkSize });
  const group = new THREE.Group();
  group.name = 'grassLOD';
  const tintCols = tintFamilies.map((c) => new THREE.Color(c));
  const geo = grassTuftGeometry({ seed, planes: tuftPlanes });
  const mats = tintFamilies.map(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: texture ? texture.clone() : null, alphaTest,
      side: side === 'front' ? THREE.FrontSide : THREE.DoubleSide,
      alphaToCoverage: !!alphaToCoverage, roughness: 1, color: '#ffffff',
      emissive: new THREE.Color('#243312'), emissiveIntensity: .45, // P1.2: tufo lê verde, não silhueta preta
    });
    if (mat.map) mat.map.needsUpdate = true;
    if (sway) patchSway(mat, sway);
    return mat;
  });
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const chunks = [];
  cells.forEach((cell, ci) => {
    const mesh = new THREE.InstancedMesh(geo, mats[ci % mats.length], Math.max(1, cell.indices.length));
    mesh.castShadow = false; mesh.receiveShadow = true;
    let sy = 0;
    cell.indices.forEach((si, li) => {
      const sp = spots[si];
      sy += sp.y ?? 0;
      dummy.position.set(sp.x, sp.y ?? 0, sp.z);
      dummy.rotation.set(0, sp.rot ?? 0, 0);
      const s = (sp.s ?? 1) * tuftScale;
      dummy.scale.set(s, s * (sp.sy ?? 1), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(li, dummy.matrix);
      // variação de tint por tufo (mezcla as famílias de cor do mundo)
      col.copy(tintCols[(si + ci) % tintCols.length]);
      const j = sp.tintJitter ?? .5;
      col.offsetHSL((j - .5) * .015, 0, (j - .5) * .1);
      mesh.setColorAt(li, col);
    });
    mesh.count = cell.indices.length;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere?.();
    mesh.visible = false;                       // update() acende o tier certo
    group.add(mesh);
    // Fase 34 — chunk carrega kx/kz (fase do tint/impostor) e a ALTURA MÉDIA
    // dos membros (impostor acompanha o relevo sem re-testar o terreno).
    chunks.push({ kx: cell.kx, kz: cell.kz, mesh, fullCount: cell.indices.length, x: cell.x, z: cell.z, y: sy / cell.indices.length });
  });

  // Fase 34 — campo GLOBAL de impostores: 1 InstancedMesh com capacidade de
  // 1 instância por chunk; update() empacota na frente as matrizes dos chunks
  // na faixa impostor (escrita O(faixa), tipicamente dezenas) e define count.
  // Cor por instância herda a família de tint do chunk — mancha coerente com
  // o capim próximo. F37: opacidade POR INSTÂNCIA (fade suave nas duas bordas
  // da banda) + sombras de contato falsas ancoradas no relevo (abaixo).
  const impGeo = grassImpostorGeometry({ height: impostorHeight, width: impostorWidth });
  const impMat = new THREE.MeshStandardMaterial({
    color: '#ffffff', roughness: 1, metalness: 0, flatShading: true, emissive: new THREE.Color('#243312'), emissiveIntensity: .4,
    transparent: true, opacity: Math.max(.08, Math.min(1, impostorOpacity)),
    depthWrite: true, side: THREE.DoubleSide,
  });
  if (sway) patchSway(impMat, { ...sway, strength: (sway.strength ?? .07) * .5, yScale: .5 });
  patchInstanceAlpha(impMat);                   // F37 — fade por instância
  // F37 — alpha por instância (1 slot por chunk; update() escreve o fade da
  // banda — smoothstep nas duas bordas; slots fora da faixa ficam em 0)
  const impAlpha = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, chunks.length)), 1);
  impAlpha.setUsage(THREE.DynamicDrawUsage);
  impGeo.setAttribute('instanceAlpha', impAlpha);
  const impostors = new THREE.InstancedMesh(impGeo, impMat, Math.max(1, chunks.length));
  impostors.name = 'grassImpostors';
  impostors.castShadow = false; impostors.receiveShadow = true;
  impostors.count = 0;                          // update() acende a faixa
  impostors.visible = false;
  group.add(impostors);
  const impColor = new THREE.Color();
  const impDummy = new THREE.Object3D();

  // F37 — campo de SOMBRAS DE CONTATO: 1 InstancedMesh espelho dos impostores
  // (1 disco por chunk na banda), mesma varredura de update — a sombra nasce,
  // acompanha e morre COM a mancha (mesmo alpha por instância). Ancoragem no
  // relevo: a instância usa o MESMO ch.y dos tufos do chunk (média das alturas
  // de plantio — o terreno sob o capim) com lift fino anti-z-fight. Material
  // transparente sem depthWrite (só escurece), polygonOffset empurra contra
  // o terreno; zero custo quando a banda está vazia.
  const shMat = new THREE.MeshBasicMaterial({
    color: '#000000', vertexColors: true, transparent: true,
    opacity: Math.max(.05, Math.min(1, impostorShadowOpacity)),
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  patchInstanceAlpha(shMat);                    // mesma dança de fade da mancha
  const shGeo = grassShadowGeometry();
  const shAlpha = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, chunks.length)), 1);
  shAlpha.setUsage(THREE.DynamicDrawUsage);
  shGeo.setAttribute('instanceAlpha', shAlpha);
  const impostorShadows = new THREE.InstancedMesh(shGeo, shMat, Math.max(1, chunks.length));
  impostorShadows.name = 'grassImpostorShadows';
  impostorShadows.castShadow = false; impostorShadows.receiveShadow = false;
  impostorShadows.renderOrder = 1;              // depois do terreno, antes do impostor
  impostorShadows.count = 0;
  impostorShadows.visible = false;
  group.add(impostorShadows);
  const shDummy = new THREE.Object3D();
  const useShadow = !!impostorShadow && impostorDist > midDist;

  return {
    group, chunks, mats, impostors, impostorMats: [impMat], nearDist, midDist, sparseKeep, impostorDist,
    // F37 — fade da banda + sombras de contato (espeixo do campo de impostores)
    impostorFadeZone, impostorShadows, impostorShadowMats: [shMat],
    impostorShadowRadius, impostorShadowLift,
    // F38 — desbaste gradual do sparse + pre-roll do cross-fade (inspeção/teste)
    sparseEntryZone, sparseExitZone, impostorPreRoll,
    update(camX = 0, camZ = 0) {
      let imp = 0;
      const hasImpostor = impostorDist > midDist;
      // F38 — empacotamento do impostor EXTRAÍDO: o cross-fade acende a mancha
      // também na SAÍDA do sparse (pre-roll), não só no tier impostor
      const packImpostor = (ch, fade) => {
        impDummy.position.set(ch.x, ch.y ?? 0, ch.z);
        impDummy.rotation.set(0, (ch.kx * 7 + ch.kz * 13) % 6, 0);
        impDummy.scale.setScalar(1);
        impDummy.updateMatrix();
        impostors.setMatrixAt(imp, impDummy.matrix);
        impAlpha.setX(imp, fade);               // F37/F38 — opacidade por distância
        // sombra de contato: mesmo ancoramento no relevo (ch.y + lift),
        // disco de raio fixo cobrindo a base do quad cruzado
        if (useShadow) {
          shDummy.position.set(ch.x, (ch.y ?? 0) + impostorShadowLift, ch.z);
          shDummy.rotation.set(0, 0, 0);        // disco é radial — sem rotação
          shDummy.scale.setScalar(impostorShadowRadius);
          shDummy.updateMatrix();
          impostorShadows.setMatrixAt(imp, shDummy.matrix);
          shAlpha.setX(imp, fade);              // sombra acompanha o fade
        }
        // tint médio das famílias (mesma rotação determinística dos tufos);
        // módulo positivo — kx/kz podem ser NEGATIVOS (chunks a oeste/norte)
        impColor.copy(tintCols[((ch.kx + ch.kz) % tintCols.length + tintCols.length) % tintCols.length]);
        impostors.setColorAt(imp, impColor);
        imp++;
      };
      for (const ch of chunks) {
        const d = Math.hypot(ch.x - camX, ch.z - camZ);
        const tier = grassChunkTier(d, { nearDist, midDist, impostorDist });
        if (tier === 'hidden') { ch.mesh.visible = false; continue; }
        // F37/F38 — fade SUAVE (alpha 0 nas bordas → nem empacota: custo de
        // draw 0). Com preRoll > 0 a rampa de entrada começa DENTRO do
        // desbaste sparse — a mancha cresce sob os tufos que raleiam.
        const fade = hasImpostor
          ? grassImpostorFade(d, { midDist, impostorDist, fadeZone: impostorFadeZone, preRoll: impostorPreRoll })
          : 0;
        if (tier === 'impostor') {
          ch.mesh.visible = false;
          if (fade > 0.002) packImpostor(ch, fade);
          continue;
        }
        // F38 — full | sparse: desbaste GRADUAL (o count É o fade — entrada
        // rampa full→plateau, plateau = contrato F32, saída raleia até 0).
        // count 0 → mesh invisível (custo de draw 0, como o tier hidden).
        const count = tier === 'full'
          ? ch.fullCount
          : grassSparseCount(d, {
              fullCount: ch.fullCount, nearDist, midDist, sparseKeep,
              entryZone: sparseEntryZone, exitZone: sparseExitZone,
            });
        ch.mesh.visible = count > 0;
        ch.mesh.count = count;
        if (fade > 0.002) packImpostor(ch, fade);   // cross-fade na saída do sparse
      }
      impostors.count = imp;
      impostors.visible = imp > 0;
      if (impostors.instanceColor) impostors.instanceColor.needsUpdate = true;
      impostors.computeBoundingSphere?.();
      impostorShadows.count = useShadow ? imp : 0;   // F37 — espelho da banda
      impostorShadows.visible = useShadow && imp > 0;
      impAlpha.needsUpdate = true;                   // alphas escritos neste frame
      shAlpha.needsUpdate = true;
      impostorShadows.computeBoundingSphere?.();
      return this;
    },
  };
}


// =============================================================================
// CICLO PRESENÇA — Fase 0 sonda/baseline + Fase 1 variantes de overdraw
// (plano Docs/Flora_Presenca_Ciclo.md, Lucas 2027-01-01). Nada aqui muda o
// jogável por default: variante só entra atrás de flag explícita do
// chamador (buildScene options.floraVariant) e a sonda só CONTA presença.
// Baseline sem método não é baseline: presença = instâncias dentro do
// cone de visada (frustum horizontal) e do raio de cull, por camada e
// tier de distância; overdraw = proxy analítico rotulado (área de plano
// alpha submetida), nunca FPS/frametime de GPU — isso é rota no G100.
// =============================================================================
export const FLORA_PRESENCE_TIERS = Object.freeze([
  Object.freeze({ id: 'near', maxDist: 28 }),
  Object.freeze({ id: 'sparse', maxDist: 58 }),
  Object.freeze({ id: 'impostor', maxDist: 110 }),
]);
export const FLORA_OVERDRAW_VARIANTS = Object.freeze({
  // a) FrontSide: planos cruzados sempre têm plano de frente; DoubleSide
  //    submete fragmento de costas à toa.
  frontside: Object.freeze({ id: 'frontside', side: 'front', alphaTest: .42, alphaToCoverage: false, sparseKeep: .4, midDist: 58, tuftScale: 1, sideFactor: .5 }),
  // b) alphaToCoverage + alphaTest reduzido (exige MSAA; fallback prova no G100).
  coverage: Object.freeze({ id: 'coverage', side: 'double', alphaTest: .18, alphaToCoverage: true, sparseKeep: .4, midDist: 58, tuftScale: 1, sideFactor: 1 }),
  // c) Count dinâmico mais agressivo no sparse (CPU, estende grassSparseCount).
  sparse: Object.freeze({ id: 'sparse', side: 'double', alphaTest: .42, alphaToCoverage: false, sparseKeep: .25, midDist: 58, tuftScale: 1, sideFactor: 1 }),
  // d) Faixa alpha encurtada: impostor opaco mais cedo (overdraw -> massa).
  impostor: Object.freeze({ id: 'impostor', side: 'double', alphaTest: .42, alphaToCoverage: false, sparseKeep: .4, midDist: 46, tuftScale: 1, sideFactor: 1 }),
  // e) Tufo maior e mais cheio, menos instâncias submetidas no sparse.
  tuft: Object.freeze({ id: 'tuft', side: 'double', alphaTest: .42, alphaToCoverage: false, sparseKeep: .3, midDist: 58, tuftScale: 1.3, tuftPlanes: 2, sideFactor: 1 }),
});
export function floraOverdrawVariant(id) {
  return FLORA_OVERDRAW_VARIANTS[id] ?? null;
}
// Rota fixa Fase 0: desembarque -> centro, amostras a cada stepM.
export function floraPresenceRoute(spawn = { x: 0, z: 0 }, { stepM = 25, maxM = 200 } = {}) {
  const len = Math.hypot(spawn.x, spawn.z) || 1;
  const dirX = -spawn.x / len, dirZ = -spawn.z / len;
  const points = [];
  for (let along = 0; along <= maxM; along += stepM) {
    points.push({ x: spawn.x + dirX * along, z: spawn.z + dirZ * along, along, dirX, dirZ });
  }
  return points;
}
// Conta presença num ponto de câmera: cone horizontal fovDeg em torno da
// direção, raio de cull 110 m, tiers near/sparse/impostor por camada.
export function floraPresenceAt(layers = {}, cam = {}) {
  const fovDeg = cam.fovDeg ?? 70;
  const cosHalf = Math.cos((fovDeg / 2) * Math.PI / 180);
  const dirX = cam.dirX ?? 0, dirZ = cam.dirZ ?? -1;
  const out = {};
  for (const [layer, spots] of Object.entries(layers)) {
    const counts = { near: 0, sparse: 0, impostor: 0, total: 0 };
    for (const sp of spots ?? []) {
      const dx = sp.x - (cam.x ?? 0), dz = sp.z - (cam.z ?? 0);
      const dist = Math.hypot(dx, dz);
      if (dist > 110) continue;
      if (dist > 2 && (dx * dirX + dz * dirZ) / dist < cosHalf) continue;
      const tier = dist < 28 ? 'near' : dist < 58 ? 'sparse' : 'impostor';
      counts[tier]++; counts.total++;
    }
    out[layer] = counts;
  }
  return out;
}
// Proxy analítico de overdraw alpha da grama (índice, baseline DoubleSide
// = referência): instâncias efetivamente submetidas por tier (sparse já
// desbastado por sparseKeep) x área de plano do tufo x fator de lado.
// NÃO é frametime: serve p/ ordenar variantes antes da rota no G100.
export function floraOverdrawProxy(grassByTier = {}, variantId = null) {
  const v = floraOverdrawVariant(variantId);
  const sparseKeep = v?.sparseKeep ?? .4;
  const sideFactor = v?.sideFactor ?? 1;
  const tuftArea = (v?.tuftPlanes ?? 3) * .55 * .8 * (v?.tuftScale ?? 1) ** 2; // planos cruzados
  const submitted = (grassByTier.near ?? 0)
    + (grassByTier.sparse ?? 0) * (sparseKeep / .4)
    + (grassByTier.impostor ?? 0) * .12; // impostor: 1 quad/chunk, massa barata
  return Math.round(submitted * tuftArea * sideFactor * 10) / 10;
}

// =============================================================================
// FLORA CARNÍVORA (Priadus — "flora carnívora" do README / Floresta da Escuridão)
// =============================================================================
// Plantas carnivoras procedurais (pitcher + snap-trap) para a Área Pantanosa /
// Bosque. Headless-safe, determinístico, ZERO colliders / gameplay.
// Colocado via buildCarnivorousFlora e integrado em world3d após o tree field.

const CARNIVORE_PLAN = Object.freeze({
  Priadus: Object.freeze({
    pitcher: { count: 7, districts: [0, 1], roam: 28 },
    snapTrap: { count: 5, districts: [0, 2], roam: 22 },
  }),
  // leve presença em outros mundos de natureza (opcional)
  Ckesalth: Object.freeze({
    pitcher: { count: 0, districts: [], roam: 0 },
    snapTrap: { count: 0, districts: [], roam: 0 },
  }),
});

function buildPitcherPlant(rng) {
  const g = new THREE.Group();
  const stemM = new THREE.MeshStandardMaterial({ color: '#2d5a3a', roughness: .9 });
  const potM = priadusPbrMaterial('pitcher-leaf');
  const lipM = new THREE.MeshStandardMaterial({ color: '#6b2a3a', roughness: .7 });
  const cavityM = new THREE.MeshStandardMaterial({ color: '#101a13', roughness: .98, side: THREE.DoubleSide });
  // caule
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.04, .07, 1.1, 6), stemM);
  stem.position.y = .55;
  stem.castShadow = false; stem.receiveShadow = false;
  g.add(stem);
  // jarro (cilindro afilado + boca)
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, .7, 8, 1, true), potM);
  pot.name = 'priadus-pitcher-body';
  pot.position.y = 1.25;
  pot.rotation.y = Math.PI; // a emenda U=0/1 fica no verso do jarro
  pot.castShadow = false; pot.receiveShadow = false;
  g.add(pot);
  // Parede interna e fundo dão profundidade real à boca aberta do jarro,
  // sem adicionar colisores ou alterar o footprint do prop.
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(.16, .23, .58, 12, 1, true), cavityM);
  inner.name = 'priadus-pitcher-interior';
  inner.position.y = 1.25;
  inner.castShadow = false; inner.receiveShadow = false;
  g.add(inner);
  const basin = new THREE.Mesh(new THREE.CircleGeometry(.155, 12), cavityM);
  basin.name = 'priadus-pitcher-basin';
  basin.rotation.x = -Math.PI / 2;
  basin.position.y = .96;
  basin.castShadow = false; basin.receiveShadow = false;
  g.add(basin);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.2, .04, 6, 12), lipM);
  lip.position.y = 1.6;
  lip.rotation.x = Math.PI / 2;
  lip.castShadow = false; lip.receiveShadow = false;
  g.add(lip);
  // tampa inclinada
  const lid = new THREE.Mesh(new THREE.SphereGeometry(.16, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), lipM);
  lid.position.set(.08, 1.72, 0);
  lid.rotation.z = -.6;
  lid.castShadow = false;
  g.add(lid);
  g.userData.lid = lid;
  g.scale.setScalar(.85 + rng() * .45);
  return g;
}

function buildSnapTrap(rng) {
  const g = new THREE.Group();
  const leafM = new THREE.MeshStandardMaterial({ color: '#3a6b3a', roughness: .88 });
  const jawM = priadusPbrMaterial('pitcher-leaf', { roughness: .8, normalScale: .3 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.03, .05, .55, 5), leafM);
  stem.position.y = .28;
  stem.castShadow = false;
  g.add(stem);
  // duas mandíbulas (hemi-esferas achatadas)
  const jawGeo = new THREE.SphereGeometry(.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const jawL = new THREE.Mesh(jawGeo, jawM);
  const jawR = new THREE.Mesh(jawGeo, jawM);
  jawL.position.set(-.08, .62, 0); jawL.rotation.z = .35; jawL.scale.set(1, .55, 1.1);
  jawR.position.set(.08, .62, 0); jawR.rotation.z = -.35; jawR.rotation.y = Math.PI; jawR.scale.set(1, .55, 1.1);
  jawL.castShadow = false; jawR.castShadow = false;
  g.add(jawL, jawR);
  g.userData.jaws = [jawL, jawR];
  g.scale.setScalar(.75 + rng() * .5);
  return g;
}

/**
 * Placements puros de flora carnívora (Priadus). Mesma semântica de faunaPlacements.
 */
export function carnivorePlacements(layout, scenarioId, { density = 1 } = {}) {
  const plan = CARNIVORE_PLAN[scenarioId];
  if (!plan) return { items: [], counts: {} };
  const rng = vegRng(hashStr(`${layout.seed}:${layout.scenarioId}:carniflora`));
  const districts = layout.districts ?? [];
  const items = [];
  const counts = {};

  const place = (kind, cfg) => {
    const n = Math.max(0, Math.round((cfg.count || 0) * density));
    if (!n || !cfg.districts?.length) return;
    for (let i = 0; i < n; i++) {
      const dIdx = cfg.districts[Math.floor(rng() * cfg.districts.length)];
      const d = districts[dIdx] ?? { cx: 0, cz: 0 };
      let x = d.cx, z = d.cz;
      for (let t = 0; t < 8; t++) {
        const a = rng() * Math.PI * 2;
        const r = Math.sqrt(rng()) * (cfg.roam || 20);
        const cx = d.cx + Math.cos(a) * r;
        const cz = d.cz + Math.sin(a) * r;
        if (Math.hypot(cx, cz) < 45) continue;
        x = cx; z = cz; break;
      }
      items.push({ kind, x, z, district: dIdx });
    }
    counts[kind] = (counts[kind] ?? 0) + n;
  };

  place('pitcher', plan.pitcher || {});
  place('snapTrap', plan.snapTrap || {});
  return { items, counts };
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Constrói flora carnívora e registra em scene.userData.carniflora.
 * Só ativa de forma significativa em Priadus.
 */
export function buildCarnivorousFlora(scene, layout, scenario, q = {}) {
  if (scene.userData.carniflora) return scene.userData.carniflora;
  const density = q.dressingFactor ?? 1;
  const plan = carnivorePlacements(layout, scenario.id, { density });
  if (!plan.items.length) {
    const empty = { group: null, animators: [], counts: {}, placements: [] };
    scene.userData.carniflora = empty;
    return empty;
  }
  const rng = vegRng(hashStr(`${layout.seed}:${layout.scenarioId}:carniflora-build`));
  const group = new THREE.Group();
  group.name = 'carniflora';
  const animators = [];

  for (const item of plan.items) {
    if (item.kind === 'pitcher') {
      const plant = buildPitcherPlant(rng);
      plant.position.set(item.x, 0, item.z);
      group.add(plant);
      const phase = rng() * Math.PI * 2;
      animators.push((dt, t) => {
        if (plant.userData.lid) {
          plant.userData.lid.rotation.z = -.55 + Math.sin(t * .7 + phase) * .08;
        }
      });
    } else if (item.kind === 'snapTrap') {
      const plant = buildSnapTrap(rng);
      plant.position.set(item.x, 0, item.z);
      group.add(plant);
      const phase = rng() * Math.PI * 2;
      let open = 1;
      animators.push((dt, t) => {
        // ciclo de abertura/fechamento lento
        const cycle = (Math.sin(t * .45 + phase) + 1) * .5;
        open = .35 + cycle * .65;
        const jaws = plant.userData.jaws || [];
        if (jaws[0]) jaws[0].rotation.z = .15 + open * .4;
        if (jaws[1]) jaws[1].rotation.z = -.15 - open * .4;
      });
    }
  }

  scene.add(group);
  const handle = { group, animators, counts: plan.counts, placements: plan.items };
  scene.userData.carniflora = handle;
  return handle;
}
