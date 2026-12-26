// Khaaos Run — Priadus pântano modelado (Fase 12.2, 2026-12-14).
// =============================================================================
// A escala 5× sem densificação repetiria o veredito da #515 ("não vi
// nada"): esta camada prova a SUPERFÍCIE da Floresta da Escuridão ao
// pousar — chão modelado (almofadas de musgo, montículos de lama, poças
// escuras com borda), raízes de mangue, samambaias, mudas, sacos de
// esporo violeta, esqueletos na folhagem e sólidos de terreno (tronco
// caído, pedra do templo, passarela) que o vault/mantle usa.
// Contrato: SÓ Priadus, determinístico, famílias instanciadas (1 draw
// call por família, fatiadas em células pelo chunkInstancedFields),
// placements puros testáveis, sólidos com collider derivado em
// colliders3d. Tamanho natural: reconhecimento por proximidade no
// corredor, nunca por escala exagerada (lição da #528).
import * as THREE from 'three';
import { priadusSwampPlacements } from './priadusSwampPlan.js';
export { priadusSwampPlacements, PRIADUS_SWAMP_COUNTS, SOLID_SWAMP_TYPES } from './priadusSwampPlan.js';
import { surfaceGrainTexture } from './textures3d.js';
import { buildMicroDetailMaps } from './materials3d.js';

// Fusão com cor por vértice (mesmo padrão da cidade fantasma).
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
      const jitter = .88 + ((Math.sin((vo + i) * 12.9898) * 43758.5453) % 1 + 1) % 1 * .2;
      col[(vo + i) * 3] = color.r * jitter;
      col[(vo + i) * 3 + 1] = color.g * jitter;
      col[(vo + i) * 3 + 2] = color.b * jitter;
      uv[(vo + i) * 2] = geo.attributes.position.getX(i) * .35;
      uv[(vo + i) * 2 + 1] = geo.attributes.position.getZ(i) * .35;
    }
    vo += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
const part = (geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) => {
  geo.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz)));
  return { geo, color };
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);

// Paleta P1.3: verde-pântano, mangue, cinza-névoa, violeta de esporo.
const MOSS = '#2e5230', MOSS_D = '#1e3a24', MUD = '#4a3a26', MUD_WET = '#33291c',
  BARK = '#4a3220', BARK_D = '#38261a', STONE = '#6f6a5e', STONE_MOSS = '#55684c',
  BONE = '#c9c2ae', VIOLET = '#7a4a8c', FERN = '#356b2c', FERN_L = '#4a7d3a';

function familyGeometry(kind) {
  switch (kind) {
    case 'mossPad': return mergeColored([
      part(cone(1.5, .42, 9), MOSS, { y: .18, sz: .8 }),
      part(cone(.9, .34, 8), MOSS_D, { x: .7, y: .14, z: .4 }),
      part(cone(.7, .3, 8), FERN_L, { x: -.8, y: .12, z: -.3 }),
    ]);
    case 'mudMound': return mergeColored([
      part(cone(1.3, .55, 9), MUD, { y: .24, sz: .85 }),
      part(cone(.8, .4, 8), MUD_WET, { x: .6, y: .16, z: -.4 }),
      part(sph(.32, 7, 5), MOSS_D, { x: -.7, y: .22, z: .5, sy: .55 }),
    ]);
    case 'swampPuddle': return mergeColored([
      part(cyl(1.7, 1.85, .1, 14), '#16302b', { y: .05 }),
      part(new THREE.TorusGeometry(1.72, .16, 5, 14), MUD_WET, { y: .05, rx: Math.PI / 2, sz: .45 }),
      part(cone(.3, .5, 6), FERN, { x: 1.4, y: .22, z: .8 }),
    ]);
    case 'rootCluster': return mergeColored([
      part(cyl(.14, .3, 1.5, 6), BARK, { y: .7, rz: .35 }),
      part(cyl(.12, .26, 1.3, 6), BARK_D, { x: .5, y: .6, z: .3, rz: -.4, rx: .2 }),
      part(cyl(.1, .22, 1.1, 6), BARK, { x: -.5, y: .5, z: -.2, rx: -.45 }),
      part(sph(.55, 7, 5), MOSS_D, { y: .16, sy: .5 }),
    ]);
    case 'fernTuft': return mergeColored([
      part(cone(.62, 1.05, 7), FERN, { y: .48, rz: .18 }),
      part(cone(.5, .9, 7), FERN_L, { x: .42, y: .4, z: .2, rz: -.3 }),
      part(cone(.45, .8, 7), MOSS, { x: -.4, y: .36, z: -.15, rx: .28 }),
    ]);
    case 'mangroveSapling': return mergeColored([
      part(cyl(.09, .17, 2.3, 6), BARK, { y: 1.15, rz: .08 }),
      part(cyl(.05, .1, 1.1, 5), BARK_D, { x: .35, y: 2.2, rz: -.7 }),
      part(cone(1.15, 1.7, 8), '#2c4436', { y: 2.95 }),
      part(cone(.75, 1.2, 7), FERN, { x: .75, y: 2.6, z: .3 }),
      part(cyl(.05, .12, .9, 5), BARK_D, { x: .4, y: .4, rz: .55 }),
      part(cyl(.05, .12, .9, 5), BARK_D, { x: -.4, y: .4, rz: -.55 }),
    ]);
    case 'sporeSacCluster': return mergeColored([
      part(cyl(.07, .13, .8, 6), BARK_D, { y: .4 }),
      part(sph(.42, 9, 7), VIOLET, { y: 1.05, sy: 1.15 }),
      part(cyl(.05, .1, .55, 6), BARK_D, { x: .5, y: .27, z: .25, rz: -.2 }),
      part(sph(.3, 8, 6), '#8d5fa3', { x: .58, y: .72, z: .28, sy: 1.15 }),
      part(sph(.24, 8, 6), VIOLET, { x: -.42, y: .55, z: -.2, sy: 1.1 }),
    ]);
    case 'skeletonCorpse': return mergeColored([
      part(sph(.22, 8, 6), BONE, { x: .85, y: .2, z: .1 }),
      part(cyl(.07, .07, 1.1, 5), BONE, { x: .2, y: .13, rz: Math.PI / 2 }),
      part(box(.3, .12, .28), BONE, { x: -.45, y: .13 }),
      part(new THREE.TorusGeometry(.32, .03, 5, 10, Math.PI), BONE, { x: .2, y: .13, ry: Math.PI / 2 }),
      part(new THREE.TorusGeometry(.3, .03, 5, 10, Math.PI), BONE, { x: .45, y: .13, ry: Math.PI / 2 }),
      part(cyl(.045, .045, .9, 5), BONE, { x: .7, y: .09, z: .5, rx: Math.PI / 2, rz: .9 }),
      part(cyl(.045, .045, .9, 5), BONE, { x: .7, y: .09, z: -.5, rx: Math.PI / 2, rz: -.7 }),
      part(cone(.8, .3, 8), MOSS_D, { x: -.2, y: .1, z: .45, sz: .8 }),
    ]);
    case 'fallenLog': return mergeColored([
      part(cyl(.3, .36, 3.4, 8), BARK, { y: .32, rz: Math.PI / 2 }),
      part(cyl(.3, .3, .08, 8), '#8a6f4d', { x: 1.72, y: .32, rz: Math.PI / 2 }),
      part(cyl(.07, .12, 1.1, 5), BARK_D, { x: -.8, y: .72, rz: -.6 }),
      part(sph(.6, 7, 5), MOSS, { x: .5, y: .55, z: .15, sy: .45 }),
      part(cone(.4, .6, 6), FERN, { x: 1.25, y: .3, z: -.45 }),
    ]);
    case 'templeStone': return mergeColored([
      part(box(1.5, .85, 1.15), STONE, { y: .42, ry: .12 }),
      part(box(1.1, .5, .9), STONE_MOSS, { x: .25, y: .95, ry: -.18 }),
      part(sph(.5, 7, 5), MOSS, { x: -.55, y: .82, z: .3, sy: .4 }),
      part(box(.7, .4, .6), STONE, { x: -.95, y: .2, z: -.4, ry: .5 }),
    ]);
    case 'walkwayPlank': return mergeColored([
      part(box(3.1, .14, 1.25), '#5c4a33', { y: .3 }),
      part(box(3.1, .1, .34), '#4a3a28', { y: .4, z: -.42 }),
      part(box(3.1, .1, .34), '#66543a', { y: .4, z: .42 }),
      part(cyl(.09, .12, .55, 6), BARK_D, { x: -1.35, y: .14, z: -.45 }),
      part(cyl(.09, .12, .55, 6), BARK_D, { x: 1.35, y: .14, z: .45 }),
      part(sph(.45, 7, 5), MOSS_D, { x: .8, y: .42, z: -.2, sy: .35 }),
    ]);
    default: return mergeColored([part(box(1, 1, 1), MOSS_D, { y: .5 })]);
  }
}

/**
 * Constrói a camada pântano de Priadus. Idempotente.
 * Registra scene.userData.priadusSwamp { group, placements, counts, meshes }.
 */
export function buildPriadusSwamp(scene, layout, scenario, q = {}) {
  if (scenario?.id !== 'Priadus') return null;
  if (scene.userData.priadusSwamp) return scene.userData.priadusSwamp;
  const density = q.dressingFactor ?? 1;
  const placements = priadusSwampPlacements(layout, { density });
  const group = new THREE.Group();
  group.name = 'priadus-swamp';
  const grain = surfaceGrainTexture('priadus-swamp');
  const dryMaps = buildMicroDetailMaps('swamp-dry', 0x51a7, 96);
  const wetMaps = buildMicroDetailMaps('swamp-wet', 0x51a8, 96);
  const dryMaterial = new THREE.MeshStandardMaterial({
    map: grain, vertexColors: true, roughness: .95, metalness: .02, flatShading: true,
    roughnessMap: dryMaps.roughnessMap, normalMap: dryMaps.normalMap,
    userData: { pbrPreset: 'swamp-dry', pbrStatus: 'procedural-runtime' },
  });
  const wetMaterial = new THREE.MeshStandardMaterial({
    map: grain, vertexColors: true, roughness: .78, metalness: .02, flatShading: true,
    roughnessMap: wetMaps.roughnessMap, normalMap: wetMaps.normalMap,
    userData: { pbrPreset: 'swamp-wet', pbrStatus: 'procedural-runtime' },
  });
  const puddleMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .2, metalness: .08, flatShading: true,
    normalMap: wetMaps.normalMap, roughnessMap: wetMaps.roughnessMap,
    transparent: true, opacity: .94,
    userData: { pbrPreset: 'swamp-wet-water', pbrStatus: 'procedural-runtime' },
  });
  const sporeMaterial = new THREE.MeshStandardMaterial({
    map: surfaceGrainTexture('priadus-swamp'), vertexColors: true,
    roughness: .55, metalness: .02, flatShading: true,
    emissive: '#4a2a5c', emissiveIntensity: .55,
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
    const mat = kind === 'swampPuddle' ? puddleMaterial
      : kind === 'sporeSacCluster' ? sporeMaterial
        : ['mudMound', 'rootCluster', 'fallenLog'].includes(kind) ? wetMaterial : dryMaterial;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = `priadus-swamp-${kind}`;
    list.forEach((item, i) => {
      dummy.position.set(item.x, 0, item.z);
      dummy.rotation.set(0, item.rot, 0);
      dummy.scale.setScalar(item.scale);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      const hsh = Math.sin((item.x * 12.9898 + item.z * 78.233 + i * 3.7)) * 43758.5453;
      const frac = hsh - Math.floor(hsh);
      const tone = .8 + frac * .34;
      im.setColorAt(i, new THREE.Color(tone * (1 + (frac - .5) * .1), tone, tone * (1 - (frac - .5) * .1)));
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !['swampPuddle', 'mossPad', 'mudMound', 'skeletonCorpse'].includes(kind);
    im.receiveShadow = true;
    im.userData.placements = list;
    group.add(im);
    meshes[kind] = im;
  }
  scene.add(group);
  const handle = { group, placements: placements.items, counts: placements.counts, meshes };
  scene.userData.priadusSwamp = handle;
  return handle;
}
