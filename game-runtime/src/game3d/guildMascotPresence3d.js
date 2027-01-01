// Khaaos Run — Mascotes de Guilda, Fatia 1: presença N1 em Barburhen.
// ==============================================================================
// Lucas 2027-01-01: "prosseguir end to end". Presença visual dos três mascotes
// nível 1 (Pastor Alemão, Águia de Cabeça Branca, Gorila das Costas Brancas)
// no primeiro quadro jogável de Barburhen, atrás da flag ?mascots=1.
//
// HONESTIDADE DE CAMADA (sem alucinação):
// - Os GLBs da Forge (assets/mascotes-guilda, ~2k tris, sem rig) foram
//   avaliados contra as referências oficiais N1 do repo e REPROVARAM na
//   régua: anatomia facetada, patas flutuantes, presas no N1, dorso do
//   gorila como placa. Não entram como presença julgável.
// - Esta fatia constrói os três PROCEDURALMENTE no jogo (mesma gramática
//   fundida/suave da fauna canônica), corrigindo os defeitos nomeados:
//   patas apoiadas, sem presas no N1 (animal normal), dorso prateado em
//   gradiente, asas com primárias em camadas e leque de cauda branca,
//   knuckle-walk com mãos sob os braços. É presença de julgamento atrás de
//   flag desligada por padrão — NÃO é realismo oficial aprovado, NÃO liga
//   sim/guilda/AH (SSOT guildMascot3d.js segue gated), sem IA/acompanhamento.
// - Escala real (1u=1m): pastor comprimento ~1,4 m ombro ~0,65 m; gorila
//   quadrúpede ombro ~1,15 m; águia envergadura ~2,1 m em voo baixo.
// - Placement determinístico ancorado no slot real de desembarque, dentro
//   do cone retrato (|ângulo| 7–12°) e fora do eixo da mira (centro livre),
//   mesma gramática da vitrine de fauna. Sem colliders (presença visual).
import * as THREE from 'three';
import { trainRoute, platformSlotPose, seedHashOf } from '../shared/zuTrain.js';
import { terrainHeightAt } from './terrain3d.js';

export const MASCOT_PRESENCE_SPECS = [
  { id: 'pastor_alemao', label: 'Pastor Alemão', along: 15, lateral: -2.6, height: 0, targetLength: 1.4 },
  { id: 'gorila_costas_brancas', label: 'Gorila das Costas Brancas', along: 23, lateral: 4.0, height: 0, targetLength: 1.55 },
  { id: 'aguia_cabeca_branca', label: 'Águia de Cabeça Branca', along: 34, lateral: -5.5, height: 11.5, targetLength: 2.1 },
];

function insideCollider(x, z, c, margin) {
  return x > c.minX - margin && x < c.maxX + margin && z > c.minZ - margin && z < c.maxZ + margin;
}
function segmentHitsBox(x0, z0, x1, z1, c) {
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, lo, hi] of [[x0, dx, c.minX, c.maxX], [z0, dz, c.minZ, c.maxZ]]) {
    if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; }
    else {
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/** Placements puros e determinísticos a partir do slot real de desembarque. */
export function guildMascotPlacements(layout, scenarioId) {
  if (scenarioId !== 'Barburhen' || !layout?.playerSpawn) return [];
  const slot = platformSlotPose(trainRoute(layout.playerSpawn, seedHashOf(layout.seed)), 0, 0, 0);
  const len = Math.hypot(slot.x, slot.z) || 1;
  const ux = -slot.x / len, uz = -slot.z / len, vx = -uz, vz = ux;
  const at = (along, lateral) => ({
    x: +(slot.x + ux * along + vx * lateral).toFixed(2),
    z: +(slot.z + uz * along + vz * lateral).toFixed(2),
  });
  const losClear = (x, z) => !(layout.colliders ?? []).some((c) =>
    (c.yMax ?? 99) > 1.6 && segmentHitsBox(slot.x, slot.z, x, z, c));
  return MASCOT_PRESENCE_SPECS.map((spec) => {
    let placed = null;
    for (const dAlong of [0, 3, -3, 6, -5]) {
      for (const dLat of [0, 1.5, -1.5, 3, -3]) {
        const along = spec.along + dAlong, lateral = spec.lateral + dLat;
        const angle = Math.abs(Math.atan2(lateral, along));
        if (along < 8 || angle < 6 * Math.PI / 180 || angle > 12.5 * Math.PI / 180) continue;
        const p = at(along, lateral);
        if (((layout.placementColliders ?? layout.colliders) ?? [])
          .some((c) => insideCollider(p.x, p.z, c, 2.5))) continue;
        if (spec.height === 0 && !losClear(p.x, p.z)) continue;
        placed = { ...p, along, lateral };
        break;
      }
      if (placed) break;
    }
    const p = placed ?? { ...at(spec.along, spec.lateral), along: spec.along, lateral: spec.lateral };
    return {
      ...spec, x: p.x, z: p.z, along: p.along, lateral: p.lateral,
      angleDeg: +(Math.atan2(p.lateral, p.along) * 180 / Math.PI).toFixed(2),
      slot: { x: slot.x, z: slot.z },
      yaw: Math.atan2(ux, uz),
    };
  });
}

// ---------------------------------------------------------------------------
// Builders procedurais fundidos: partes elipsoidais suaves com cor por
// vértice, fundidas num mesh por grupo articulado (draw calls baixos).
// ---------------------------------------------------------------------------
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
const _c = new THREE.Color();
function part(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const g = geo.toNonIndexed ? geo.toNonIndexed() : geo;
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
    .premultiply(new THREE.Matrix4().makeTranslation(x, y, z))
    .multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  _c.set(color);
  // leve variação por vértice p/ pelagem não ler chapada
  const pos = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const v = .92 + .08 * Math.sin(pos.getX(i) * 37.7 + pos.getY(i) * 51.3 + pos.getZ(i) * 29.1);
    colors[i * 3] = _c.r * v; colors[i * 3 + 1] = _c.g * v; colors[i * 3 + 2] = _c.b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
const ell = (r, color, o) => part(new THREE.SphereGeometry(r, 14, 10), color, o);
const cone = (r, h, color, o) => part(new THREE.ConeGeometry(r, h, 10), color, o);
function limb(from, to, r0, r1, color) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a), len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, 10);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(.5);
  const g = geo.toNonIndexed();
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(quat)
    .premultiply(new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z)));
  const n = g.attributes.position.count, colors = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) { colors[i * 3] = _c.r; colors[i * 3 + 1] = _c.g; colors[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
function fused(parts) {
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let off = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, off * 3);
    nor.set(g.attributes.normal.array, off * 3);
    col.set(g.attributes.color.array, off * 3);
    off += g.attributes.position.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

// Pastor Alemão N1 — animal normal, sem presas, patas apoiadas, cauda cheia.
function buildPastor() {
  const fur = '#a87340', saddle = '#3a2a1c', belly = '#c49a68', dark = '#171310';
  const body = fused([
    ell(.30, fur, { y: .62, z: -.05, sx: .72, sy: .78, sz: 1.55 }),          // tronco
    ell(.27, fur, { y: .64, z: .30, sx: .74, sy: .86, sz: 1.0 }),            // peito profundo
    ell(.25, fur, { y: .63, z: -.38, sx: .76, sy: .82, sz: .95 }),           // anca
    ell(.29, saddle, { y: .72, z: -.02, sx: .70, sy: .62, sz: 1.5 }),        // sela preta dorsal
    ell(.24, belly, { y: .50, z: .05, sx: .66, sy: .62, sz: 1.35 }),         // ventre
    ell(.20, saddle, { y: .74, z: .42, sx: .78, sy: .9, sz: .8 }),           // juba/colar
    ell(.16, fur, { x: -.15, y: .52, z: -.40, sx: .55, sy: 1.15, sz: 1.25 }),// coxas
    ell(.16, fur, { x: .15, y: .52, z: -.40, sx: .55, sy: 1.15, sz: 1.25 }),
    ell(.13, fur, { x: -.14, y: .55, z: .34, sx: .55, sy: 1.1, sz: 1.0 }),   // ombros
    ell(.13, fur, { x: .14, y: .55, z: .34, sx: .55, sy: 1.1, sz: 1.0 }),
  ]);
  const head = new THREE.Group();
  const hp = [
    ell(.145, fur, { sx: .82, sy: .88, sz: 1.05 }),                          // crânio
    ell(.13, saddle, { y: .05, z: -.03, sx: .8, sy: .72, sz: .95 }),         // topo escuro
    ell(.095, fur, { y: -.035, z: .17, sx: .68, sy: .62, sz: 1.5 }),         // focinho proporcional
    ell(.07, belly, { y: -.085, z: .16, sx: .6, sy: .45, sz: 1.35 }),        // mandíbula
    ell(.042, '#14100d', { y: -.015, z: .315, sx: .95, sy: .8, sz: .75 }),    // nariz
  ];
  for (const s of [-1, 1]) {
    hp.push(
      cone(.062, .21, saddle, { x: s * .085, y: .19, z: -.04, rz: s * -.14, sx: .62, sz: .9 }), // orelha c/ espessura
      cone(.04, .15, '#c98a7d', { x: s * .085, y: .175, z: -.005, rz: s * -.14, sx: .5, sz: .7 }),
      ell(.026, '#d98a2b', { x: s * .078, y: .035, z: .105 }),               // olho âmbar
      ell(.014, '#0d0906', { x: s * .088, y: .037, z: .122, sx: .55, sy: 1.05, sz: .55 }),
      ell(.03, belly, { x: s * .075, y: .085, z: .1, sx: .8, sy: .45, sz: .6 }), // marca clara
    );
  }
  head.add(fused(hp));
  head.position.set(0, .86, .52);
  const legs = [];
  for (const [sx, sz, hind] of [[-1, .34, 0], [1, .34, 0], [-1, -.40, 1], [1, -.40, 1]]) {
    const leg = new THREE.Group();
    const knee = hind ? [sx * .02, -.34, .07] : [0, -.32, -.015];
    leg.add(fused([
      limb([0, 0, 0], knee, hind ? .085 : .068, .045, fur),
      limb(knee, [0, -.60, hind ? -.02 : 0], .042, .032, fur),
      ell(.052, fur, { y: -.625, z: .045, sx: .85, sy: .42, sz: 1.55 }),     // pata apoiada
      ...[-.03, 0, .03].map((dx) => cone(.011, .035, dark,
        { x: dx, y: -.635, z: .125, rx: Math.PI / 2.3 })),                  // garras curtas
    ]));
    leg.position.set(sx * .145, .65, sz);
    legs.push(leg);
  }
  const tail = new THREE.Group();
  tail.add(fused([
    ell(.082, saddle, { y: -.13, z: -.17, rx: -.62, sx: .82, sy: .95, sz: 2.6 }),
    ell(.06, dark, { y: -.27, z: -.30, rx: -.62, sx: .78, sy: .95, sz: 1.7 }),
  ]));
  tail.position.set(0, .70, -.58);
  const g = new THREE.Group();
  g.add(body, head, tail, ...legs);
  g.userData.parts = { head, tail, legs };
  return g;
}

// Gorila das Costas Brancas N1 — knuckle-walk, mãos sob os braços, dorso
// prateado em gradiente (camadas), sem presas.
function buildGorila() {
  const fur = '#45403a', dark = '#241f1b', skin = '#5a4f45', silver = '#c3c9cd', silver2 = '#8d9399';
  const body = fused([
    ell(.42, fur, { y: .82, z: .08, sx: .92, sy: .95, sz: 1.25 }),           // tronco maciço
    ell(.40, fur, { y: .88, z: .38, sx: 1.02, sy: .92, sz: .85 }),           // peito/ombros
    ell(.36, fur, { y: .78, z: -.34, sx: .9, sy: .88, sz: .9 }),             // anca
    ell(.34, silver2, { y: .98, z: -.18, sx: .88, sy: .62, sz: 1.05 }),      // gradiente prateado
    ell(.30, silver, { y: 1.02, z: -.26, sx: .82, sy: .55, sz: .92 }),
    ell(.24, silver, { y: 1.04, z: -.36, sx: .74, sy: .46, sz: .72 }),
    ell(.30, skin, { y: .72, z: .52, sx: .95, sy: .8, sz: .55 }),            // peitoral
    ell(.20, fur, { x: -.34, y: .96, z: .34, sx: .75, sy: 1.0, sz: 1.0 }),   // deltoides
    ell(.20, fur, { x: .34, y: .96, z: .34, sx: .75, sy: 1.0, sz: 1.0 }),
    ell(.19, fur, { x: -.26, y: .55, z: -.36, sx: .68, sy: 1.15, sz: 1.2 }), // coxas
    ell(.19, fur, { x: .26, y: .55, z: -.36, sx: .68, sy: 1.15, sz: 1.2 }),
  ]);
  const head = new THREE.Group();
  const hp = [
    ell(.21, fur, { sx: .88, sy: 1.02, sz: .95 }),                           // crânio c/ crista
    ell(.16, fur, { y: .14, z: -.05, sx: .62, sy: .85, sz: .9 }),            // crista sagital
    ell(.155, skin, { y: -.02, z: .12, sx: .92, sy: .88, sz: .8 }),          // face
    ell(.11, skin, { y: .075, z: .16, sx: 1.25, sy: .42, sz: .62 }),         // arco superciliar
    ell(.105, skin, { y: -.13, z: .15, sx: .95, sy: .62, sz: .95 }),         // focinho curto
    ell(.035, dark, { x: -.045, y: -.085, z: .245, sx: .8, sy: .7, sz: .6 }),// narinas
    ell(.035, dark, { x: .045, y: -.085, z: .245, sx: .8, sy: .7, sz: .6 }),
    ell(.07, dark, { y: -.185, z: .17, sx: 1.05, sy: .32, sz: .7 }),         // boca fechada
  ];
  for (const s of [-1, 1]) {
    hp.push(
      ell(.055, skin, { x: s * .185, y: .02, z: -.02, sx: .42, sy: .85, sz: .8 }), // orelha
      ell(.028, '#2a1c10', { x: s * .072, y: .015, z: .205 }),               // olho fundo
      ell(.012, '#0d0906', { x: s * .075, y: .017, z: .228, sx: .6, sy: 1, sz: .5 }),
    );
  }
  head.add(fused(hp));
  head.position.set(0, 1.04, .74);
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.add(fused([
      limb([0, 0, 0], [s * .10, -.52, .10], .135, .095, fur),                // braço longo
      limb([s * .10, -.52, .10], [s * .13, -.98, .20], .09, .07, fur),       // antebraço
      ell(.105, skin, { x: s * .13, y: -1.03, z: .23, sx: .95, sy: .52, sz: 1.25 }), // punho no chão
      ...[-.055, -.018, .018, .055].map((dx) => ell(.032, skin,
        { x: s * .13 + dx, y: -1.055, z: .335, sx: .8, sy: .55, sz: 1.15 })), // nós dos dedos
    ]));
    arm.position.set(s * .38, 1.09, .36);
    arms.push(arm);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.add(fused([
      limb([0, 0, 0], [s * .05, -.36, .10], .13, .085, fur),
      limb([s * .05, -.36, .10], [s * .03, -.66, -.02], .08, .058, fur),
      ell(.085, skin, { x: s * .03, y: -.70, z: .06, sx: .9, sy: .42, sz: 1.6 }), // pé apoiado
      ...[-.045, -.015, .015, .045].map((dx) => ell(.026, skin,
        { x: s * .03 + dx, y: -.715, z: .185, sx: .8, sy: .5, sz: 1.1 })),
    ]));
    leg.position.set(s * .27, .72, -.34);
    legs.push(leg);
  }
  const g = new THREE.Group();
  g.add(body, head, ...arms, ...legs);
  g.userData.parts = { head, arms, legs };
  return g;
}

// Águia de Cabeça Branca N1 — voo, primárias em camadas, leque branco.
function buildAguia() {
  const brown = '#6e4c2e', brown2 = '#84603c', white = '#f2efe8', yellow = '#e8a81c', dark = '#241a10';
  const body = fused([
    ell(.175, brown, { sx: .78, sy: .72, sz: 1.5 }),                         // corpo teardrop
    ell(.15, brown2, { y: -.04, z: .10, sx: .74, sy: .68, sz: 1.25 }),       // peito
    ell(.13, white, { y: .075, z: .34, sx: .82, sy: .85, sz: 1.0 }),         // pescoço branco
  ]);
  const head = new THREE.Group();
  const hp = [
    ell(.115, white, { sx: .85, sy: .9, sz: 1.05 }),
    cone(.052, .17, yellow, { y: -.025, z: .16, rx: Math.PI / 2.15, sx: .72, sy: 1, sz: 1 }), // bico
    cone(.034, .11, yellow, { y: -.085, z: .205, rx: Math.PI / 1.55, sx: .66 }),               // gancho
  ];
  for (const s of [-1, 1]) {
    hp.push(
      ell(.024, yellow, { x: s * .072, y: .03, z: .075 }),
      ell(.013, dark, { x: s * .082, y: .032, z: .09, sx: .55, sy: 1, sz: .55 }),
      ell(.045, white, { x: s * .07, y: .075, z: .05, sx: .9, sy: .42, sz: .9 }), // sobrancelha
    );
  }
  head.add(fused(hp));
  head.position.set(0, .10, .46);
  const tail = new THREE.Group();
  const tp = [];
  for (let i = -3; i <= 3; i++) {
    tp.push(ell(.075, white, {
      x: i * .052, y: -.01 - Math.abs(i) * .004, z: -.20, ry: i * .16,
      sx: .52, sy: .16, sz: 2.1,
    }));
  }
  tail.add(fused(tp));
  tail.position.set(0, .01, -.16);
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    const wp = [
      ell(.30, brown, { x: s * .30, z: .02, sx: 1.25, sy: .16, sz: .78 }),   // cobertura interna
      ell(.27, brown2, { x: s * .58, z: -.03, ry: s * -.10, sx: 1.3, sy: .14, sz: .68 }),
    ];
    for (let i = 0; i < 6; i++) {                                            // primárias em camadas
      wp.push(ell(.16, i % 2 ? brown : dark, {
        x: s * (.82 + i * .055), y: -.012 - i * .006, z: -.10 - i * .045,
        ry: s * (-.18 - i * .09), sx: 1.55, sy: .11, sz: .42,
      }));
    }
    for (let i = 0; i < 5; i++) {                                            // secundárias
      wp.push(ell(.14, brown2, {
        x: s * (.24 + i * .13), y: -.018, z: -.20 - i * .012,
        ry: s * -.06, sx: 1.25, sy: .11, sz: .5,
      }));
    }
    wing.add(fused(wp));
    wing.position.set(s * .10, .07, .08);
    wings.push(wing);
  }
  const legs = fused([-1, 1].flatMap((s) => [
    limb([s * .07, -.10, .02], [s * .085, -.24, .05], .045, .034, yellow),
    ...[-.04, 0, .04].map((dx) => cone(.016, .085, dark,
      { x: s * .085 + dx, y: -.285, z: .085, rx: Math.PI / 1.7, ry: dx * 4 })), // garras
  ]));
  const g = new THREE.Group();
  g.add(body, head, tail, legs, ...wings);
  g.userData.parts = { head, tail, wings };
  return g;
}

const BUILDERS = {
  pastor_alemao: buildPastor,
  gorila_costas_brancas: buildGorila,
  aguia_cabeca_branca: buildAguia,
};

/**
 * Presença Fatia 1: só Barburhen + flag explícita. Idempotente.
 * Registra scene.userData.guildMascots {group, placements, animators, applied}.
 */
export function buildGuildMascotPresence(scene, layout, scenario, options = {}) {
  if (options.mascotsPreview !== true || scenario?.id !== 'Barburhen') return null;
  if (scene.userData.guildMascots) return scene.userData.guildMascots;
  const placements = guildMascotPlacements(layout, scenario.id);
  const group = new THREE.Group();
  group.name = 'guild-mascots-presence';
  const animators = [];
  for (const p of placements) {
    const model = BUILDERS[p.id]();
    const groundY = terrainHeightAt(p.x, p.z, scenario.id);
    model.position.set(p.x, groundY + p.height, p.z);
    model.rotation.y = p.yaw + (p.id === 'aguia_cabeca_branca' ? .5 : -.35);
    model.name = `mascot-${p.id}-n1`;
    model.userData.mascot = { id: p.id, level: 1, officialRealism: false, preview: true };
    // sombra de contato barata p/ terrestres (mesma gramática da fauna)
    if (p.height === 0) {
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(p.targetLength * .52, 20),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(p.x, groundY + .02, p.z);
      shadow.scale.set(1, 1.5, 1);
      group.add(shadow);
    }
    group.add(model);
    const baseY = model.position.y, parts = model.userData.parts;
    animators.push((dt, t) => {
      if (p.id === 'aguia_cabeca_branca') {
        model.position.y = baseY + Math.sin(t * 1.4) * .35;
        model.rotation.z = Math.sin(t * .9) * .08;
        const flap = Math.sin(t * 3.2) * .38;
        parts.wings[0].rotation.z = flap;
        parts.wings[1].rotation.z = -flap;
        parts.tail.rotation.x = Math.sin(t * 2.1) * .06;
      } else if (p.id === 'pastor_alemao') {
        model.position.y = baseY + Math.sin(t * 2.2) * .008; // respiração
        parts.head.rotation.y = Math.sin(t * .7) * .28;
        parts.tail.rotation.y = Math.sin(t * 3.4) * .32;
      } else {
        model.position.y = baseY + Math.sin(t * 1.6) * .01;
        parts.head.rotation.y = Math.sin(t * .5) * .18;
        parts.arms[0].rotation.x = Math.sin(t * 1.6) * .03;
        parts.arms[1].rotation.x = -Math.sin(t * 1.6) * .03;
      }
    });
  }
  scene.add(group);
  const record = {
    group, placements, animators,
    applied: placements.map((p) => p.id),
    level: 1, officialRealism: false,
    note: 'Fatia 1 presença atrás de flag; GLBs Forge reprovados na régua; procedural de julgamento, sem sim/guilda.',
  };
  scene.userData.guildMascots = record;
  return record;
}
