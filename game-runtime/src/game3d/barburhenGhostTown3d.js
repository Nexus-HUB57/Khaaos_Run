// Khaaos Run — Barburhen cidade fantasma (2026-12-13).
// =============================================================================
// Veredito do Lucas no moto g(100) sobre a #515: "melhorou bastante, mas ainda
// faltam muitos detalhes como as referências, e a fauna e a flora — não vi
// nada. O chão não tem vida, é como um pedaço de chão pintado, sem textura,
// sem modelagem."
//
// A #515 provou a COR do bioma (barro rachado + musgo) e o inventário. Esta
// camada prova a SUPERFÍCIE que o jogador julga ao pousar:
//   • chão modelado — almofadas de musgo, montículos de barro, lábios de
//     rachadura, poças ácidas com borda, entulho e raízes em 3D instanciado;
//   • flora dominante — tufos 3D legíveis, trepadeiras nas bases/fachadas,
//     vegetação nas fendas do asfalto e nas bordas das vias;
//   • cidade fantasma — cercas e postes de madeira apodrecida, pilhas de
//     tábuas, janelas quebradas/tapadas, manchas de escorrimento/ferrugem,
//     telhados danificados com musgo, placa de shopping/farmácia, guindaste
//     industrial e caminhos em cruz do Parque (cânone PDF §2.1–2.3).
//
// Contrato: SÓ Barburhen, determinístico; cercas/postes/tábuas têm collider
// derivado dos placements (colliders3d), o resto é visual,
// por seed, famílias instanciadas/fundidas (poucos draw calls) e placements
// puros testáveis. O corredor spawn→centro é a vitrine: é onde o primeiro
// quadro acontece, então a densidade nasce ali e nos distritos — não
// espalhada uniformemente pela arena 5× (a lição da #515: contagem presente
// ≠ presença legível).
import * as THREE from 'three';
import { SeededRng } from '../shared/rng.js';
import { roadSegments } from './detail3d.js';
import { signTexture } from './textures3d.js';

// ---------------------------------------------------------- placements ----
// Famílias e contagens na densidade 1 (high). O Low (dressingFactor .7)
// mantém a vitrine e raleia o fundo — nunca apaga a identidade.
export const GHOST_TOWN_COUNTS = Object.freeze({
  mossCushion: 108,   // almofada de musgo 3D (cone achatado irregular)
  mudMound: 70,      // montículo de barro com lábio seco
  crackLip: 55,       // lábio levantado de rachadura (profundidade legível)
  acidPuddle: 34,     // poça ácida com borda de lama (chuva ácida pousada)
  debris: 40,         // entulho modelado (fragmentos de concreto/madeira)
  rootCluster: 32,    // raízes expostas retomando o solo
  fernTuft: 78,      // tufo 3D de samambaia/capim (lâminas modeladas)
  rottenFence: 20,    // cerca apodrecida (postes tortos, ripas faltando)
  leaningPole: 12,    // poste de madeira inclinado + travessa + fios caídos
  plankPile: 18,      // pilha de tábuas podres
  vineCurtain: 48,    // trepadeira/musgo na base e fachada das estruturas
  boardedWindow: 48,  // janela quebrada tapada com tábuas
  wallStain: 72,      // escorrimento de ferrugem/musgo na parede
  wallDecay: 72,      // painel de degradação: reboco caído/tijolo/rachadura      // escorrimento de ferrugem/musgo na parede
  roofDamage: 22,     // laje danificada + musgo + viga exposta no telhado
  facadeRelief: 14,   // relevo arquitetônico: cornija, moldura, peitoril, pilastra
});

const distToSeg = (px, pz, seg) => {
  const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / len2));
  return Math.hypot(px - (seg.x1 + dx * t), pz - (seg.z1 + dz * t));
};

/**
 * Placements PUROS da cidade fantasma (sem THREE): mesma seed → mesmas
 * âncoras. Cada item: { kind, x, z, rot, scale, district, corridor } onde
 * `corridor` é a distância ao longo do eixo spawn→centro (m) ou null.
 * Overlays de estrutura carregam { structureIndex, face, u, v } em vez de x/z.
 */
export function ghostTownPlacements(layout, { density = 1 } = {}) {
  const rng = new SeededRng(`${layout.seed}:Barburhen:ghost-town`);
  const d = Math.max(0, Math.min(1.25, Number(density) || 0));
  const bound = (layout.size ?? 894) / 2 - 6;
  const spawn = layout.playerSpawn ?? { x: 179, z: 280 };
  const spawnLen = Math.hypot(spawn.x, spawn.z) || 1;
  const ux = -spawn.x / spawnLen, uz = -spawn.z / spawnLen; // spawn → centro
  const vx = -uz, vz = ux;                                   // perpendicular
  const roads = roadSegments(layout);
  const colliders = layout.colliders ?? [];
  const loot = layout.lootSpots ?? [];
  const districts = layout.districts ?? [];

  const clear = (x, z, margin) => Math.abs(x) <= bound && Math.abs(z) <= bound
    && colliders.every((c) => c.yMin > .5
      || x < c.minX - margin || x > c.maxX + margin
      || z < c.minZ - margin || z > c.maxZ + margin)
    && loot.every((l) => Math.hypot(x - l.x, z - l.z) > 3.2);
  const corridorOf = (x, z) => {
    const along = (x - spawn.x) * ux + (z - spawn.z) * uz;
    const lateral = Math.abs((x - spawn.x) * vx + (z - spawn.z) * vz);
    return along >= -6 && along <= 190 && lateral <= 34 ? +along.toFixed(1) : null;
  };
  const districtOf = (x, z) => {
    let best = -1, bestD = Infinity;
    districts.slice(0, 4).forEach((dist, i) => {
      const dd = Math.hypot(x - dist.cx, z - dist.cz);
      if (dd < bestD) { bestD = dd; best = i; }
    });
    return best;
  };

  // Amostrador com viés de vitrine: 52% corredor spawn→centro (lateral
  // estreita perto do pouso, abrindo com a distância), 34% distritos,
  // 14% arena. É o inverso da dispersão uniforme que escondeu a flora.
  const sample = (margin, { roadBias = 0, minSpawn = 2.2 } = {}) => {
    for (let attempt = 0; attempt < 42; attempt++) {
      const roll = rng.next();
      let x, z;
      if (roll < .52) {
        const along = Math.pow(rng.next(), .72) * 185;      // concentra perto do pouso
        const lateral = (rng.next() + rng.next() - 1) * (10 + along * .16);
        x = spawn.x + ux * along + vx * lateral;
        z = spawn.z + uz * along + vz * lateral;
      } else if (roll < .86) {
        const dist = districts[Math.floor(rng.next() * 4) % 4] ?? { cx: 0, cz: 0, r: 120 };
        const a = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * dist.r * .96;
        x = dist.cx + Math.cos(a) * r;
        z = dist.cz + Math.sin(a) * r;
      } else {
        x = (rng.next() - .5) * bound * 2;
        z = (rng.next() - .5) * bound * 2;
      }
      if (Math.hypot(x - spawn.x, z - spawn.z) < minSpawn) continue;
      if (!clear(x, z, margin)) continue;
      if (roadBias > 0) {
        // vegetação de fenda/borda: perto da via, não no meio da pista
        const near = roads.some((seg) => {
          const dd = distToSeg(x, z, seg);
          return dd > seg.width / 2 - 1.2 && dd < seg.width / 2 + 4.5;
        });
        if (!near && rng.next() > 1 - roadBias) continue;
      }
      return { x: +x.toFixed(2), z: +z.toFixed(2) };
    }
    return null;
  };

  const items = [];
  // Vitrine determinística do primeiro quadro: âncoras fixas no corredor
  // (along/lateral a partir do spawn real) garantem chão modelado, flora,
  // madeira podre e poça legíveis ao pousar em QUALQUER seed — presença
  // sorteada foi exatamente o que falhou na #515. Contam dentro do total.
  const showcase = [
    ['mossCushion', 6, -4], ['mossCushion', 12, 5], ['mossCushion', 22, -7], ['mossCushion', 34, 8],
    ['mudMound', 9, 7], ['mudMound', 26, -10],
    ['crackLip', 15, -3], ['crackLip', 30, 4],
    ['acidPuddle', 18, 8], ['acidPuddle', 38, -6],
    ['debris', 24, 10], ['rootCluster', 28, -12],
    ['fernTuft', 5, 4], ['fernTuft', 11, -6], ['fernTuft', 20, 9], ['fernTuft', 32, -9], ['fernTuft', 45, 7],
    ['rottenFence', 42, -14], ['leaningPole', 55, 16], ['plankPile', 36, 13],
  ];
  const showcaseCounts = {};
  for (const [kind, along, lateral] of showcase) {
    let placed = null;
    for (const shift of [0, 3, -3, 6, -6, 10, -10]) {
      const x = spawn.x + ux * along + vx * (lateral + shift);
      const z = spawn.z + uz * along + vz * (lateral + shift);
      if (clear(x, z, 1.2)) { placed = { x, z }; break; }
    }
    if (!placed) continue;
    showcaseCounts[kind] = (showcaseCounts[kind] ?? 0) + 1;
    items.push({
      kind, x: +placed.x.toFixed(2), z: +placed.z.toFixed(2),
      rot: +(Math.atan2(ux, uz) + (rng.next() - .5) * .7).toFixed(3),
      scale: +(1.18 + rng.next() * .3).toFixed(2),
      district: districtOf(placed.x, placed.z),
      corridor: corridorOf(placed.x, placed.z),
      showcase: true,
    });
  }
  const pushField = (kind, margin, opts = {}) => {
    const total = Math.max(0, Math.round(GHOST_TOWN_COUNTS[kind] * d) - (showcaseCounts[kind] ?? 0));
    for (let i = 0; i < total; i++) {
      const p = sample(margin, opts);
      if (!p) continue;
      items.push({
        kind, x: p.x, z: p.z,
        rot: +(rng.next() * Math.PI * 2).toFixed(3),
        scale: +(.75 + rng.next() * .75).toFixed(2),
        district: districtOf(p.x, p.z),
        corridor: corridorOf(p.x, p.z),
      });
    }
  };

  pushField('mossCushion', .7);
  pushField('mudMound', .9);
  pushField('crackLip', .8, { roadBias: .45 });   // rachadura também no asfalto
  pushField('acidPuddle', 1.1, { roadBias: .3 });
  pushField('debris', 1.0);
  pushField('rootCluster', 1.1);
  pushField('fernTuft', .8, { roadBias: .5 });    // flora nas fendas/bordas
  pushField('rottenFence', 2.6, { minSpawn: 9 });
  pushField('leaningPole', 2.2, { minSpawn: 11 });
  pushField('plankPile', 1.8, { minSpawn: 7 });

  // ---- overlays de estrutura: envelhecimento preso à casca real ----
  // Estruturas habitáveis/ruínas ganham trepadeira na base, janela tapada,
  // escorrimento e telhado danificado. Faces laterais/traseiras e alturas
  // acima da porta: nunca cobrem placa, porta ou loot.
  const hosts = (layout.structures ?? [])
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => s.h >= 3.2 && !['crate', 'barrier', 'container', 'monolith'].includes(s.kind));
  const nearestHosts = [...hosts].sort((a, b) =>
    Math.hypot(a.s.x - spawn.x, a.s.z - spawn.z) - Math.hypot(b.s.x - spawn.x, b.s.z - spawn.z));
  const pushOverlay = (kind, pick, hostFilter = () => true) => {
    const eligible = hosts.filter(({ s }) => hostFilter(s));
    const eligibleNearest = nearestHosts.filter(({ s }) => hostFilter(s));
    const total = Math.round(GHOST_TOWN_COUNTS[kind] * d);
    for (let i = 0; i < total && eligible.length; i++) {
      if (i < 6 && eligibleNearest[i % eligibleNearest.length]) {
        // Vitrine: estruturas mais perto do spawn envelhecem em TODAS as
        // faces que o jogador encara — inclusive a frontal, deslocada do
        // centro p/ nunca cobrir porta/placa (a #518 só envelhecia
        // traseira/laterais e a fachada lia lisa no celular).
        const { s, index } = eligibleNearest[i % eligibleNearest.length];
        const face = ['front', 'left', 'front', 'right', 'back', 'front'][i % 6];
        const faceW = (face === 'front' || face === 'back') ? s.w : s.d;
        const side = i % 2 ? 1 : -1;
        const u = face === 'front'
          ? side * Math.max(2.3, faceW / 2 - 1.9)
          : (i - 2) * Math.max(1, faceW / 5);
        items.push({
          kind, structureIndex: index, face,
          u: +u.toFixed(2),
          v: +pick(s).toFixed(2),
          rot: +(rng.next() * Math.PI * 2).toFixed(3),
          scale: 1.55,
          district: districtOf(s.x, s.z),
          corridor: corridorOf(s.x, s.z),
          x: s.x, z: s.z, showcase: true,
        });
        continue;
      }
      // viés: estruturas perto do corredor/spawn envelhecem primeiro
      const sorted = eligible
        .map((h) => ({ h, score: Math.hypot(h.s.x - spawn.x, h.s.z - spawn.z) + rng.next() * 260 }))
        .sort((a, b) => a.score - b.score);
      const { s, index } = sorted[Math.floor(rng.next() * Math.min(14, sorted.length))].h;
      const face = ['front', 'back', 'left', 'right', 'front'][Math.floor(rng.next() * 5) % 5];
      const faceW = (face === 'front' || face === 'back') ? s.w : s.d;
      let u = (rng.next() - .5) * Math.max(1, faceW - 2.4);
      if (face === 'front' && Math.abs(u) < 2.3) u = (u < 0 ? -1 : 1) * (2.3 + rng.next() * Math.max(.5, faceW / 2 - 2.6));
      items.push({
        kind, structureIndex: index, face,
        u: +u.toFixed(2),
        v: +pick(s).toFixed(2),
        rot: +(rng.next() * Math.PI * 2).toFixed(3),
        scale: +(1.15 + rng.next() * .7).toFixed(2),
        district: districtOf(s.x, s.z),
        corridor: corridorOf(s.x, s.z),
        x: s.x, z: s.z,
      });
    }
  };
  pushOverlay('vineCurtain', () => .4 + rng.next() * 1.1);                 // base da parede
  pushOverlay('boardedWindow', (s) => Math.min(s.h - 1.6, 2.9 + rng.next() * Math.max(1, s.h - 4.4)));
  pushOverlay('wallStain', (s) => Math.min(s.h - .8, 1.8 + rng.next() * Math.max(1, s.h - 2.6)));
  pushOverlay('wallDecay', (s) => Math.min(s.h - 1.4, 2.2 + rng.next() * Math.max(1, s.h - 3.6)));
  pushOverlay('roofDamage', (s) => s.h, (s) => s.canonicalType !== 'sniper' && s.kind !== 'tower');
  // REALISMO 3D (2026-12-14): "estruturas quadriculadas e sem harmonia".
  // Caixa lisa com textura não lê arquitetura — falta PROFUNDIDADE:
  // cornija que projeta sombra, janela recuada com moldura e peitoril,
  // pilastras marcando ritmo. Relevo modelado nas estruturas do corredor
  // (primeiro quadro), mesma paleta da cidade fantasma.
  pushOverlay('facadeRelief', (s) => Math.min(s.h - 1.8, 3.1 + rng.next() * Math.max(.6, s.h - 5)));

  const counts = {};
  for (const item of items) counts[item.kind] = (counts[item.kind] ?? 0) + 1;
  return { items, counts };
}

// ------------------------------------------------------------- geometria ----
// Fusão com cor por vértice: cada família vira UMA geometria (1 draw call
// instanciado) sem perder a paleta (musgo/barro/madeira podre/ferrugem).
function mergeColored(parts) {
  let vCount = 0;
  const prepared = parts.map(({ geo, color }) => {
    const ng = geo.index ? geo.toNonIndexed() : geo;
    if (!ng.attributes.normal) ng.computeVertexNormals();
    vCount += ng.attributes.position.count;
    return { geo: ng, color: new THREE.Color(color) };
  });
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const col = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  let vo = 0;
  for (const { geo, color } of prepared) {
    const n = geo.attributes.position.count;
    pos.set(geo.attributes.position.array, vo * 3);
    nor.set(geo.attributes.normal.array, vo * 3);
    for (let i = 0; i < n; i++) {
      // variação por vértice: quebra a cor chapada sem textura
      const jitter = .88 + ((Math.sin((vo + i) * 12.9898) * 43758.5453) % 1 + 1) % 1 * .2;
      col[(vo + i) * 3] = color.r * jitter;
      col[(vo + i) * 3 + 1] = color.g * jitter;
      col[(vo + i) * 3 + 2] = color.b * jitter;
      // UV planar por posição: grão de superfície em escala consistente
      // (envelhecimento/flora sem cor chapada; zero triângulo novo)
      const px = geo.attributes.position.getX(i);
      const py = geo.attributes.position.getY(i);
      const pz = geo.attributes.position.getZ(i);
      uv[(vo + i) * 2] = px * .55 + pz * .3;
      uv[(vo + i) * 2 + 1] = py * .55 + pz * .22;
    }
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

const part = (geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) => {
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
    .scale(new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  geo.translate(x, y, z);
  return { geo, color };
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Cone ABERTO (sem tampa inferior): item de chão é visto de cima/lado; a
// tampa custava metade dos tris e nunca aparecia. É a técnica que financia
// a microgeometria no Low sem apagar identidade.
const cone = (r, h, seg = 7) => new THREE.ConeGeometry(r, h, seg, 1, true);
const cyl = (r0, r1, h, seg = 6) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, true);
const plane = (w, h) => new THREE.PlaneGeometry(w, h);
// Plano afunilado (mesmos 2 tris): escorrido/trepadeira com silhueta
// orgânica — retângulo sólido lia como adesivo regular na parede.
const taperedPlane = (w, h, topScale = .35, bottomScale = 1) => {
  const g = new THREE.PlaneGeometry(w, h);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / h + .5;              // 0 base → 1 topo
    pos.setX(i, pos.getX(i) * (bottomScale + (topScale - bottomScale) * t));
  }
  g.computeVertexNormals();
  return g;
};
// Tábua/poste de madeira podre: prisma de 4 lados achatado (4 tris) com
// flatShading lê como madeira lascada — caixa fechada custava 12.
const plank = (w, h, d) => {
  const g = new THREE.ConeGeometry(.5, 1, 4, 1, true);
  g.scale(w * 1.42, h, d * 1.42);
  g.rotateY(Math.PI / 4);
  return g;
};

// Geometrias-base das famílias (unidade ~1 m; escala por instância).
// Orçamento medido: família entre 15–41 tris; camada inteira ≈9–10k tris
// no Low, financiada por terreno/natureza (ver PR) — nunca por marco.
function familyGeometry(kind) {
  switch (kind) {
    case 'mossCushion': return mergeColored([
      part(cone(.66, .36, 8), '#3e7a34', { y: .14, sx: 1.3, sz: .92 }),
      part(cone(.42, .26, 7), '#4a8a3c', { x: .38, y: .1, z: .2 }),
    ]);
    case 'mudMound': return mergeColored([
      part(cone(.76, .44, 7), '#6e5138', { y: .17, sx: 1.32, sz: .95 }),
      part(cone(.44, .3, 6), '#7d5f42', { x: .34, y: .12, z: -.22 }),
      part(cone(.3, .18, 6), '#523a2a', { x: -.42, y: .07, z: .24 }),
    ]);
    case 'crackLip': return mergeColored([
      // duas placas de lama levantadas com fenda escura no meio
      part(plank(1.55, .16, .55), '#7d5f42', { z: -.32, y: .11, rx: -.36 }),
      part(plank(1.55, .16, .55), '#6e5138', { z: .32, y: .11, rx: .36 }),
      part(plane(1.48, .26), '#2e2015', { rx: -Math.PI / 2, y: .04 }),
      part(cone(.2, .17, 5), '#3e7a34', { x: .55, y: .12, z: .38 }),
    ]);
    case 'acidPuddle': return mergeColored([
      // espelho ácido esverdeado + borda de lama levantada (anel achatado)
      part(new THREE.CircleGeometry(.8, 7), '#5d7a2e', { rx: -Math.PI / 2, y: .045, sx: 1.32, sz: .92 }),
      part(new THREE.RingGeometry(.74, .98, 7), '#523a2a', { rx: -Math.PI / 2, y: .058, sx: 1.32, sz: .92 }),
      part(cone(.22, .15, 5), '#3e7a34', { x: .9, y: .06, z: .32 }),
      part(cone(.18, .13, 5), '#4a8a3c', { x: -.84, y: .05, z: -.36 }),
    ]);
    case 'debris': return mergeColored([
      part(new THREE.TetrahedronGeometry(.36), '#6b6660', { y: .17, ry: .4 }),
      part(new THREE.TetrahedronGeometry(.27), '#57534e', { x: .44, y: .13, z: .22, ry: 1.2 }),
      part(plank(.78, .1, .26), '#4e3a22', { x: -.32, y: .1, z: -.26, ry: .7, rz: .12 }),
      part(new THREE.TetrahedronGeometry(.21), '#7a7268', { x: .1, y: .32, z: -.05, ry: 2.1 }),
      part(cone(.25, .19, 6), '#3e7a34', { x: -.5, y: .07, z: .32 }),
    ]);
    case 'rootCluster': return mergeColored([
      part(cone(.13, 1.2, 4), '#4a3826', { x: .44, y: .12, rz: 1.25 }),
      part(cone(.11, 1.05, 4), '#5d4630', { x: -.42, y: .1, z: .26, rz: -1.2, ry: .8 }),
      part(cone(.1, .95, 4), '#42301f', { z: -.46, y: .1, rx: -1.22 }),
      part(cyl(.17, .25, .36, 5), '#4e3a22', { y: .16 }),
      part(cone(.31, .21, 6), '#3e7a34', { x: .22, y: .08, z: .36 }),
    ]);
    case 'fernTuft': {
      // lâminas modeladas em arco — tufo legível de perto, não textura
      const blades = [];
      const tones = ['#2f5e28', '#3e7a34', '#4a8a3c', '#5d9a44', '#356b2c', '#6aa84f', '#3e7a34'];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        blades.push(part(cone(.15, 1.08, 3), tones[i], {
          x: Math.cos(a) * .21, y: .44, z: Math.sin(a) * .21,
          rz: Math.cos(a) * .64, rx: -Math.sin(a) * .64, sz: .45,
        }));
        // ponta clara (semente/luz) — textura legível de perto e de longe
        blades.push(part(cone(.055, .3, 3), '#a8c46a', {
          x: Math.cos(a) * .48, y: .82, z: Math.sin(a) * .48,
          rz: Math.cos(a) * .8, rx: -Math.sin(a) * .8, sz: .5,
        }));
      }
      blades.push(part(cone(.38, .27, 6), '#24491f', { y: .09 }));
      blades.push(part(cone(.24, .2, 5), '#4a8a3c', { x: .18, y: .14, z: .14 }));
      return mergeColored(blades);
    }
    case 'rottenFence': return mergeColored([
      // postes tortos de alturas distintas + ripas com falha e queda
      part(plank(.15, 1.28, .15), '#4e3a22', { x: -1.5, y: .6, rz: .07 }),
      part(plank(.15, 1.04, .15), '#5d4630', { x: -.5, y: .48, rz: -.1 }),
      part(plank(.15, 1.36, .15), '#42301f', { x: .5, y: .64, rz: .05 }),
      part(plank(.15, .8, .15), '#4e3a22', { x: 1.5, y: .37, rz: -.16 }),
      part(plank(2.05, .13, .07), '#5d4630', { x: -.5, y: .94, rz: -.045 }),
      part(plank(1.05, .13, .07), '#4e3a22', { x: 1.0, y: .58, rz: .28 }),   // ripa caída
      part(plank(2.05, .13, .07), '#42301f', { x: -.5, y: .48, rz: .03 }),
      part(cone(.31, .21, 6), '#3e7a34', { x: -.9, y: .07, z: .26 }),
      part(cone(.25, .17, 6), '#4a8a3c', { x: 1.15, y: .06, z: -.22 }),
    ]);
    case 'leaningPole': return mergeColored([
      part(cyl(.09, .14, 6.4, 5), '#4e3a22', { y: 3.1, rz: .1 }),
      part(plank(1.75, .14, .14), '#42301f', { x: -.62, y: 5.85, rz: .1 }),
      part(cone(.1, .2, 4), '#8a929a', { x: -1.25, y: 6.02 }),
      part(cone(.1, .2, 4), '#8a929a', { x: -.05, y: 6.02 }),
      // fio caído em catenária grosseira (3 segmentos finos)
      part(plank(1.5, .04, .04), '#1c1a18', { x: -1.7, y: 5.55, rz: .42 }),
      part(plank(1.6, .04, .04), '#1c1a18', { x: -2.85, y: 4.95, rz: -.18 }),
      part(plank(1.3, .04, .04), '#1c1a18', { x: -3.9, y: 4.62, rz: .3 }),
      part(cone(.37, .25, 6), '#3e7a34', { y: .09, z: .32 }),
    ]);
    case 'plankPile': return mergeColored([
      part(plank(1.75, .1, .36), '#5d4630', { y: .08, ry: .12 }),
      part(plank(1.6, .1, .32), '#4e3a22', { y: .19, ry: -.2, x: .08 }),
      part(plank(1.4, .1, .34), '#6b5138', { y: .3, ry: .42, z: -.06 }),
      part(plank(1.15, .09, .28), '#42301f', { y: .4, ry: -.55, x: -.12 }),
      part(cone(.29, .19, 6), '#3e7a34', { x: .64, y: .07, z: .36 }),
    ]);
    case 'vineCurtain': {
      // cortina de trepadeira: fitas verticais + bolsões de musgo (plano XY,
      // instância orientada na face da parede)
      const parts = [];
      for (let i = 0; i < 4; i++) {
        const x = -.78 + i * .52;
        const h = 1.7 + ((i * 37) % 4) * .42;
        parts.push(part(taperedPlane(.4, h, .18, 1), i % 2 ? '#356b2c' : '#3e7a34', {
          x, y: h / 2 - .3, rz: ((i % 3) - 1) * .13,
        }));
        parts.push(part(cone(.27, .34, 5), i % 2 ? '#4a8a3c' : '#2f5e28', {
          x: x + .14, y: .3 + (i % 3) * .55, z: .1, rx: Math.PI / 2,
        }));
      }
      parts.push(part(taperedPlane(2.3, .5, .55, 1), '#2f5e28', { y: -.38, z: .03 })); // base de musgo
      return mergeColored(parts);
    }
    case 'boardedWindow': return mergeColored([
      // vão escuro quebrado + tábuas cruzadas pregadas (cidade fantasma)
      part(plane(1.5, 1.9), '#101418', { z: .01 }),
      part(plane(1.72, .3), '#3a332a', { y: 1.02, z: .015 }),   // verga rachada
      part(plane(.34, 1.1), '#6e4526', { x: -.92, y: -.5, z: .015 }), // ferrugem lateral
      part(plank(1.34, .22, .08), '#5d4630', { y: .44, z: .08, rz: .1 }),
      part(plank(1.34, .22, .08), '#4e3a22', { y: -.05, z: .09, rz: -.16 }),
      part(plank(1.3, .22, .08), '#6b5138', { y: -.52, z: .08, rz: .05 }),
      part(plank(.18, 1.54, .08), '#42301f', { x: -.6, z: .07 }),
      part(plank(.18, 1.54, .08), '#42301f', { x: .6, z: .07 }),
    ]);
    case 'wallStain': return mergeColored([
      // escorrimento GRANDE legível a 30–60 m no Low 55%: ferrugem escura
      // com núcleo quase preto + musgo no pé (a faixa fina da #518 sumia)
      part(taperedPlane(1.35, 3.5, 1, .22), '#5d3a20', { y: -.6, z: .02 }),
      part(taperedPlane(.62, 3.1, 1, .3), '#3d2716', { x: .1, y: -.8, z: .03, rz: .04 }),
      part(taperedPlane(.5, 2.4, 1, .35), '#7d4f2a', { x: .72, y: -1.05, z: .03, rz: -.05 }),
      part(taperedPlane(1.9, .62, .5, 1), '#2f5e28', { y: -2.42, z: .04 }),
      part(cone(.4, .5, 5), '#3e7a34', { x: -.7, y: -2.25, z: .14, rx: Math.PI / 2 }),
      part(cone(.3, .4, 5), '#4a8a3c', { x: .78, y: -2.3, z: .12, rx: Math.PI / 2 }),
    ]);
    case 'wallDecay': return mergeColored([
      // painel de degradação: reboco caído (claro) sobre tijolo exposto,
      // rachaduras escuras em zigue-zague, escorrimento e musgo na base —
      // contraste alto p/ ler como parede velha, não lisa, no celular.
      part(plane(3.3, 3.1), '#8a7a63', { z: .015 }),                    // reboco manchado
      part(plane(2.2, 1.7), '#7a4a34', { x: -.35, y: -.45, z: .025 }),  // tijolo exposto
      part(plane(1.5, .32), '#5d3a28', { x: -.35, y: -.1, z: .035 }),   // fiadas
      part(plane(1.5, .32), '#8a5a3c', { x: -.35, y: -.78, z: .035 }),
      part(plane(.16, 2.5), '#241a12', { x: .95, y: -.2, z: .04, rz: .16 }),  // rachadura
      part(plane(.13, 1.7), '#241a12', { x: 1.28, y: -.95, z: .04, rz: -.3 }),
      part(taperedPlane(.55, 2.2, 1, .3), '#5d3a20', { x: -1.25, y: -.55, z: .03 }),  // ferrugem afunilada
      part(taperedPlane(3.3, .55, .55, 1), '#2f5e28', { y: -1.62, z: .045 }),          // musgo na base
      part(cone(.42, .5, 5), '#3e7a34', { x: 1.15, y: -1.45, z: .14, rx: Math.PI / 2 }),
      part(cone(.32, .42, 5), '#4a8a3c', { x: -1.35, y: -1.5, z: .12, rx: Math.PI / 2 }),
    ]);
    case 'facadeRelief': return mergeColored([
      // segmento de fachada ~3,2 m com profundidade real (z p/ fora):
      // cornija projetada, vão de janela recuado escuro com moldura e
      // peitoril, pilastras laterais e faixa de embasamento — ritmo e
      // sombra de arquitetura, não caixa pintada.
      part(plank(3.3, .22, .34), '#6b6257', { y: 1.62, z: .14 }),          // cornija
      part(plank(3.3, .12, .2), '#575149', { y: 1.44, z: .08 }),           // friso
      part(plane(1.24, 1.72), '#14181c', { y: .28, z: .02 }),              // vão recuado
      part(plank(.16, 1.9, .18), '#7a7062', { x: -.72, y: .28, z: .1 }),   // moldura esq
      part(plank(.16, 1.9, .18), '#7a7062', { x: .72, y: .28, z: .1 }),    // moldura dir
      part(plank(1.66, .18, .2), '#7a7062', { y: 1.3, z: .1 }),            // verga
      part(plank(1.7, .14, .3), '#665d51', { y: -.72, z: .14 }),           // peitoril
      part(plane(.5, 1.1), '#5d3a20', { x: .3, y: -1.25, z: .03 }),        // ferrugem sob o peitoril
      part(plank(.3, 3.3, .22), '#6e6458', { x: -1.52, y: 0, z: .09 }),    // pilastra esq
      part(plank(.3, 3.3, .22), '#6e6458', { x: 1.52, y: 0, z: .09 }),     // pilastra dir
      part(plank(3.3, .34, .26), '#554e45', { y: -1.62, z: .11 }),         // embasamento
      part(cone(.3, .24, 6), '#3e7a34', { x: -1.2, y: -1.72, z: .2 }),     // musgo na base
      part(cone(.24, .2, 6), '#4a8a3c', { x: 1.05, y: -1.74, z: .18 }),
    ]);
    case 'roofDamage': return mergeColored([
      // laje inclinada/quebrada + viga exposta + musgo no telhado
      part(plank(2.7, .18, 2.0), '#5a564f', { y: .24, rz: .09, rx: -.06 }),
      part(plank(2.3, .16, .2), '#4e3a22', { y: .38, z: .58, ry: .3 }),
      part(cone(.58, .32, 7), '#3e7a34', { x: -.72, y: .38, z: -.42 }),
      part(cone(.42, .26, 6), '#4a8a3c', { x: .78, y: .36, z: .38 }),
      part(new THREE.TetrahedronGeometry(.32), '#6b6660', { x: .2, y: .36, z: -.74 }),
    ]);
    default: return mergeColored([part(box(1, 1, 1), '#888888', { y: .5 })]);
  }
}

const OVERLAY_KINDS = new Set(['vineCurtain', 'boardedWindow', 'wallStain', 'wallDecay', 'roofDamage', 'facadeRelief']);

// Posição/orientação mundial de um overlay preso à face da estrutura
// (mesma convenção das fachadas: host rotacionado por s.rot, face local).
function overlayTransform(item, s) {
  const rot = s.rot ?? 0;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  let lx = 0, lz = 0, yaw = rot;
  // mesma convenção de world3d.place/interiors3d: front = -d/2 local
  if (item.face === 'front') { lx = item.u; lz = -s.d / 2 - .09; yaw = rot + Math.PI; }
  else if (item.face === 'back') { lx = item.u; lz = s.d / 2 + .09; }
  else if (item.face === 'right') { lx = s.w / 2 + .09; lz = item.u; yaw = rot + Math.PI / 2; }
  else { lx = -s.w / 2 - .09; lz = item.u; yaw = rot - Math.PI / 2; }
  if (item.kind === 'roofDamage') {
    lx = item.u * .6; lz = (item.rot % 1 - .5) * Math.max(1, s.d - 2);
    yaw = rot + item.rot;
  }
  return {
    x: s.x + lx * cos + lz * sin,
    z: s.z - lx * sin + lz * cos,
    y: (s.yMin ?? 0) + item.v,
    yaw,
  };
}

// ------------------------------------------------- marcos de identidade ----
// Shopping saqueado + farmácia (Urbano), guindaste (Industrial), caminhos
// em cruz (Parque) e tomada do monolito/praça pelo musgo. São os detalhes
// do cânone que faltavam como leitura — sem inventar marco fora dele e sem
// remover o monolito (regra: marco nunca sai por FPS; ele é retomado).
function buildCanonDetails(scene, layout, rng) {
  const group = new THREE.Group();
  group.name = 'barburhen-canon-details';
  const structures = layout.structures ?? [];
  const urban = layout.districts?.[0] ?? { cx: -212, cz: -212 };
  const industrial = layout.districts?.[3] ?? { cx: 224, cz: 212 };
  const park = layout.districts?.[2] ?? { cx: -224, cz: 212 };

  // placas comerciais em estruturas urbanas reais (barrack/building/depot)
  const commercial = structures
    .filter((s) => ['barrack', 'building', 'depot'].includes(s.kind) && !s.canonicalType)
    .sort((a, b) => Math.hypot(a.x - urban.cx, a.z - urban.cz) - Math.hypot(b.x - urban.cx, b.z - urban.cz));
  const signs = [
    { host: commercial[0], label: 'SHOPPING SAQUEADO' },
    { host: commercial[1], label: 'FARMÁCIA' },
  ];
  const awningParts = [];
  for (const { host, label } of signs) {
    if (!host) continue;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(9, host.w * .72), 1.15),
      new THREE.MeshBasicMaterial({ map: signTexture(label), toneMapped: false }),
    );
    sign.name = `barburhen-sign-${label}`;
    const rot = host.rot ?? 0;
    const lx = 0, lz = -host.d / 2 - .16;
    sign.position.set(
      host.x + lx * Math.cos(rot) + lz * Math.sin(rot),
      Math.min(host.h - .8, 4.4),
      host.z - lx * Math.sin(rot) + lz * Math.cos(rot),
    );
    sign.rotation.y = rot + Math.PI;
    group.add(sign);
    // toldo caído/rasgado sob a placa (abandono legível de longe)
    awningParts.push(part(plank(Math.min(8, host.w * .62), .1, 1.7), '#5d4630', {
      x: sign.position.x - Math.sin(rot) * .8, y: 2.85,
      z: sign.position.z - Math.cos(rot) * .8, ry: rot, rx: -.38, rz: .07,
    }));
    awningParts.push(part(plank(2.2, .09, 1.2), '#4e3a22', {
      x: sign.position.x + Math.cos(rot) * 2.6, y: .12,
      z: sign.position.z - Math.sin(rot) * 2.6, ry: rot + .5, rz: .1,
    }));
  }
  if (awningParts.length) {
    const awnings = new THREE.Mesh(mergeColored(awningParts),
      new THREE.MeshStandardMaterial({ map: surfaceGrainTexture('barburhen-ghost'), vertexColors: true, roughness: .94, flatShading: true }));
    awnings.name = 'barburhen-fallen-awnings';
    awnings.castShadow = awnings.receiveShadow = true;
    group.add(awnings);
  }

  // guindaste industrial: silhueta de porto seco sobre o setor do spawn.
  // Posição determinística livre de collider e fora do corredor imediato.
  const craneSpots = [
    [industrial.cx - 52, industrial.cz + 18], [industrial.cx + 48, industrial.cz - 42],
    [industrial.cx - 18, industrial.cz + 58], [industrial.cx + 58, industrial.cz + 30],
  ];
  const spawnPt = layout.playerSpawn ?? { x: 179, z: 280 };
  const craneSpot = craneSpots
    .filter(([x, z]) => (layout.placementColliders ?? layout.colliders ?? []).every((c) => c.yMin > .5
      || x < c.minX - 4 || x > c.maxX + 4 || z < c.minZ - 4 || z > c.maxZ + 4))
    .sort((a, b) => Math.hypot(b[0] - spawnPt.x, b[1] - spawnPt.z)
      - Math.hypot(a[0] - spawnPt.x, a[1] - spawnPt.z))[0] ?? craneSpots[0];
  const craneParts = [
    part(box(3.4, 1.1, 3.4), '#57534e', { y: .55 }),
    part(box(.55, 17, .55), '#6e4526', { x: -1.1, y: 9.4, z: -1.1 }),
    part(box(.55, 17, .55), '#6e4526', { x: 1.1, y: 9.4, z: -1.1 }),
    part(box(.55, 17, .55), '#7d4f2a', { x: -1.1, y: 9.4, z: 1.1 }),
    part(box(.55, 17, .55), '#7d4f2a', { x: 1.1, y: 9.4, z: 1.1 }),
    part(box(3.2, .5, 3.2), '#4a3a2c', { y: 18.1 }),
    part(box(19, .55, .8), '#6e4526', { x: 6.4, y: 19.1, rz: .055 }),      // lança
    part(box(6.5, .5, .7), '#5d4630', { x: -4.6, y: 18.9, rz: -.04 }),     // contra-lança
    part(box(2.2, 2.6, 2.2), '#4a3a2c', { x: -7.4, y: 17.4 }),             // contrapeso
    part(box(.07, 9.5, .07), '#1c1a18', { x: 13.6, y: 14.4 }),             // cabo
    part(box(1.5, 1.1, 1.5), '#57534e', { x: 13.6, y: 9.3, ry: .4 }),      // carga suspensa
    part(box(2.4, 2.0, 2.4), '#3f4a44', { x: 1.9, y: 16.6 }),              // cabine
    part(cone(.7, .4, 7), '#3e7a34', { x: -1.4, y: .18, z: 1.5 }),
    part(cone(.55, .32, 6), '#4a8a3c', { x: 1.6, y: .15, z: -1.4 }),
  ];
  const crane = new THREE.Mesh(mergeColored(craneParts),
    new THREE.MeshStandardMaterial({ map: surfaceGrainTexture('barburhen-ghost'), vertexColors: true, roughness: .9, metalness: .18, flatShading: true }));
  crane.name = 'barburhen-industrial-crane';
  crane.position.set(craneSpot[0], 0, craneSpot[1]);
  crane.rotation.y = .65 + rng.next() * .3;
  crane.castShadow = crane.receiveShadow = true;
  group.add(crane);

  // caminhos em cruz do Parque: terra batida retomada pelo musgo, cruzando
  // no coreto/ringFinal — leitura de parque abandonado, não de praça nova.
  const pathParts = [
    part(box(168, .07, 5.2), '#5d4630', { x: park.cx, y: .035, z: park.cz }),
    part(box(5.2, .07, 168), '#54402c', { x: park.cx, y: .04, z: park.cz }),
    part(box(168, .09, .8), '#3e7a34', { x: park.cx, y: .05, z: park.cz - 2.9 }),
    part(box(168, .09, .8), '#356b2c', { x: park.cx, y: .05, z: park.cz + 2.9 }),
    part(box(.8, .09, 168), '#3e7a34', { x: park.cx - 2.9, y: .055, z: park.cz }),
    part(box(.8, .09, 168), '#2f5e28', { x: park.cx + 2.9, y: .055, z: park.cz }),
  ];
  const paths = new THREE.Mesh(mergeColored(pathParts),
    new THREE.MeshStandardMaterial({ map: surfaceGrainTexture('barburhen-ghost'), vertexColors: true, roughness: .98, flatShading: true }));
  paths.name = 'barburhen-park-cross-paths';
  paths.receiveShadow = true;
  group.add(paths);

  // monolito/praça tomados: anel de musgo/entulho na base + trepadeira.
  const monolith = structures.find((s) => s.kind === 'monolith');
  if (monolith) {
    const takeover = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rng.next() * .3;
      const r = 7.5 + rng.next() * 5;
      takeover.push(part(cone(.8 + rng.next() * .7, .4, 7), i % 2 ? '#3e7a34' : '#2f5e28', {
        x: monolith.x + Math.cos(a) * r, y: .16, z: monolith.z + Math.sin(a) * r,
      }));
      if (i % 3 === 0) {
        takeover.push(part(new THREE.TetrahedronGeometry(.42), '#6b6660', {
          x: monolith.x + Math.cos(a) * (r + 2.4), y: .2, z: monolith.z + Math.sin(a) * (r + 2.4), ry: a,
        }));
      }
    }
    for (let i = 0; i < 7; i++) {
      takeover.push(part(box(.34, 3.4 + (i % 3), .12), i % 2 ? '#356b2c' : '#3e7a34', {
        x: monolith.x - 3.6 + i * 1.2, y: 1.9 + (i % 3) * .5, z: monolith.z + 5.12, rz: ((i % 3) - 1) * .08,
      }));
    }
    const mesh = new THREE.Mesh(mergeColored(takeover),
      new THREE.MeshStandardMaterial({ map: surfaceGrainTexture('barburhen-ghost'), vertexColors: true, roughness: .97, flatShading: true }));
    mesh.name = 'barburhen-monolith-takeover';
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  scene.add(group);
  return group;
}

/**
 * Constrói a camada cidade-fantasma de Barburhen. Idempotente.
 * Registra scene.userData.ghostTown { group, placements, counts, meshes }.
 */
export function buildBarburhenGhostTown(scene, layout, scenario, q = {}) {
  if (scenario?.id !== 'Barburhen') return null;
  if (scene.userData.ghostTown) return scene.userData.ghostTown;
  const density = q.dressingFactor ?? 1;
  const placements = ghostTownPlacements(layout, { density });
  const rng = new SeededRng(`${layout.seed}:Barburhen:ghost-town-build`);
  const group = new THREE.Group();
  group.name = 'barburhen-ghost-town';
  const material = new THREE.MeshStandardMaterial({
    // grão procedural multiplica a cor por vértice: overlay/flora/madeira
    // ganham textura sem geometria nova (veredito: regular/liso/sem textura)
    map: surfaceGrainTexture('barburhen-ghost'), vertexColors: true,
    roughness: .95, metalness: .02, flatShading: true,
  });
  const puddleMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .28, metalness: .08, flatShading: true,
    transparent: true, opacity: .94,
  });
  const meshes = {};
  const dummy = new THREE.Object3D();
  const byKind = new Map();
  for (const item of placements.items) {
    if (!byKind.has(item.kind)) byKind.set(item.kind, []);
    byKind.get(item.kind).push(item);
  }
  for (const [kind, list] of byKind) {
    const geo = familyGeometry(kind);
    const im = new THREE.InstancedMesh(geo, kind === 'acidPuddle' ? puddleMaterial : material, list.length);
    im.name = `barburhen-ghost-${kind}`;
    list.forEach((item, i) => {
      if (OVERLAY_KINDS.has(kind)) {
        const s = layout.structures[item.structureIndex];
        const t = overlayTransform(item, s);
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.yaw, 0);
      } else {
        dummy.position.set(item.x, 0, item.z);
        dummy.rotation.set(0, item.rot, 0);
      }
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      // variação anti-cópia por instância (tom/temperatura), determinística
      // pela âncora — overlay vizinho nunca é gêmeo do outro
      const hsh = Math.sin((item.x * 12.9898 + item.z * 78.233 + i * 3.7)) * 43758.5453;
      const frac = hsh - Math.floor(hsh);
      const tone = .8 + frac * .34;
      im.setColorAt(i, new THREE.Color(tone * (1 + (frac - .5) * .12), tone, tone * (1 - (frac - .5) * .12)));
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !['acidPuddle', 'wallStain', 'wallDecay', 'boardedWindow'].includes(kind);
    im.receiveShadow = true;
    im.userData.placements = list;
    group.add(im);
    meshes[kind] = im;
  }
  scene.add(group);
  const canon = buildCanonDetails(scene, layout, rng);
  const handle = { group, canon, placements: placements.items, counts: placements.counts, meshes };
  scene.userData.ghostTown = handle;
  return handle;
}
