// Khaaos Run — FLORA GLB: plantio nas partidas (Lucas aprovou a vitrine
// ?floraGlb=1 e designou o plantio, 2027-01-02).
// =============================================================================
// Planta SÓ o trio do mundo atual (herói + sub-bosque + solo da biblioteca
// aprovada) no corredor desembarque→centro e nos distritos — presença onde
// o jogador anda, medida contra o baseline da Fase 0 (#774: CIGKV 35+20,
// Ckesalth 28+20, Arukheea 88+20 sem camada densa/sub-bosque no Low).
//
// Orçamento Low (celular fraco é o juiz, nunca sacrificado):
// - Download: só 3 GLBs do mundo (601–751 KB), nunca a biblioteca inteira.
// - Draw calls: InstancedMesh por tier×LOD = no máximo 9, qualquer contagem.
// - Tris submetidos: partição por distância (LOD0 <30 m, LOD1 <70 m,
//   LOD2 além, cull >118 m na banda de histerese #765) recalculada quando
//   a câmera anda >8 m — floraPlantTrisAt mede o submetido em qualquer
//   ponto e o teste trava o teto no spawn Low.
// - Contagem por preset; escape hatch ?floraPlant=0 p/ A/B do veredito.
// Determinístico por seed+mundo (mesma partida = mesmo plantio em qualquer
// aparelho, online e offline). Sem collider novo: tronco GLB é presença
// visual nesta fatia, não bloqueia mira nem movimento (regra do ciclo).
import * as THREE from 'three';
import { loadGltfLods } from './assets3d.js';
import { terrainHeightAt } from './terrain3d.js';
import {
  FLORA_GLB_SPECIES, FLORA_GLB_LOD_DISTANCES, floraGlbVariant,
} from './floraGlbPreview3d.js';

export const FLORA_PLANT_COUNTS = Object.freeze({
  low: Object.freeze({ hero: 10, understory: 20, ground: 28 }),
  medium: Object.freeze({ hero: 16, understory: 32, ground: 44 }),
  high: Object.freeze({ hero: 24, understory: 48, ground: 64 }),
});
// Cull do plantio: além da banda de histerese do cull da casa (110–118 m)
// nada é submetido — presença se compra com LOD, não com horizonte.
export const FLORA_PLANT_CULL_M = 118;
// Tris por espécie×LOD espelhados do manifesto (teste trava a sincronia).
export const FLORA_PLANT_TRIS = Object.freeze({
  'flora-cigkv-platano': [3652, 1436, 482],
  'flora-barburhen-carvalho': [3648, 1260, 468],
  'flora-priadus-figueira': [3984, 1346, 530],
  'flora-ckesalth-acacia': [3368, 1264, 444],
  'flora-arukheea-palmeira': [3396, 1384, 508],
  'flora-cigkv-moita': [1448, 692, 192],
  'flora-barburhen-arbusto-musgo': [1094, 582, 186],
  'flora-priadus-samambaia': [1314, 488, 250],
  'flora-ckesalth-arbusto-espinhoso': [1020, 628, 144],
  'flora-arukheea-palmeira-ana': [1626, 588, 252],
  'flora-cigkv-capim': [988, 440, 176],
  'flora-barburhen-musgo-solo': [1020, 462, 192],
  'flora-priadus-folhagem-solo': [1040, 348, 86],
  'flora-ckesalth-capim-seco': [1048, 358, 140],
  'flora-arukheea-grama-duna': [1068, 476, 190],
});

/** Plantio é o padrão aprovado; ?floraPlant=0 desliga p/ A/B do veredito. */
export function floraPlantEnabled(search) {
  try {
    return new URLSearchParams(search ?? '').get('floraPlant') !== '0';
  } catch {
    return true;
  }
}

function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Poses determinísticas do plantio: corredor desembarque→centro (62%,
 * viés de presença do 1º quadro, fora do eixo de chegada) + distritos
 * (38%). Rejeita collider de estrutura e vizinho perto demais; se o
 * layout apertar, planta menos e o handle reporta o real — nunca força
 * dentro de parede nem inventa contagem.
 */
export function floraPlantPoses({
  seed = 1, worldId = 'CIGKV', spawn = { x: 0, z: 335 },
  quality = 'low', districts = [], colliders = [],
} = {}) {
  const counts = FLORA_PLANT_COUNTS[quality] ?? FLORA_PLANT_COUNTS.low;
  const trio = FLORA_GLB_SPECIES.filter((e) => e.world === worldId);
  const species = trio.length === 3 ? trio
    : FLORA_GLB_SPECIES.filter((e) => e.world === 'CIGKV');
  const rng = rngFrom(hashSeed(`${seed}:floraPlant:${worldId}`));
  const len = Math.hypot(spawn.x, spawn.z) || 1;
  const ux = -spawn.x / len, uz = -spawn.z / len;
  const vx = -uz, vz = ux;
  const spacing = { hero: 9, understory: 4.5, ground: 3 };
  const margin = { hero: 3, understory: 1.8, ground: 1 };
  const poses = [];
  for (const entry of species) {
    const want = counts[entry.tier] ?? 0;
    let placed = 0;
    for (let attempt = 0; attempt < want * 40 && placed < want; attempt++) {
      let x, z;
      if (rng() < 0.62 || districts.length === 0) {
        const along = 12 + Math.pow(rng(), 0.8) * 200;
        const side = rng() < 0.5 ? -1 : 1;
        const lateral = side * (6 + rng() * (10 + along * 0.16));
        x = spawn.x + ux * along + vx * lateral;
        z = spawn.z + uz * along + vz * lateral;
      } else {
        const d = districts[Math.floor(rng() * districts.length) % districts.length];
        const a = rng() * Math.PI * 2;
        const r = (0.35 + rng() * 0.55) * (d.r ?? 60);
        x = (d.cx ?? 0) + Math.cos(a) * r;
        z = (d.cz ?? 0) + Math.sin(a) * r;
      }
      const m = margin[entry.tier];
      if (colliders.some((c) => x > c.minX - m && x < c.maxX + m
        && z > c.minZ - m && z < c.maxZ + m)) continue;
      if (poses.some((p) => p.tier === entry.tier
        && Math.hypot(x - p.x, z - p.z) < spacing[entry.tier])) continue;
      const poseSeed = hashSeed(`${seed}:${entry.model}:${placed}`);
      poses.push(Object.freeze({
        ...entry, x, z, seed: poseSeed, transform: floraGlbVariant(poseSeed),
      }));
      placed += 1;
    }
  }
  return poses;
}

/** LOD submetido a uma distância (null = cull, nada submetido). */
export function floraPlantLodAt(distM) {
  if (!Number.isFinite(distM) || distM > FLORA_PLANT_CULL_M) return null;
  if (distM < FLORA_GLB_LOD_DISTANCES[1]) return 0;
  if (distM < FLORA_GLB_LOD_DISTANCES[2]) return 1;
  return 2;
}

/**
 * Tris submetidos pelo plantio visto de um ponto — a medida que compra
 * presença sem frame: soma por instância do LOD da distância dela.
 */
export function floraPlantTrisAt(poses = [], cam = { x: 0, z: 0 }) {
  let tris = 0;
  const byTier = { hero: 0, understory: 0, ground: 0 };
  const byLod = [0, 0, 0];
  for (const pose of poses) {
    const lod = floraPlantLodAt(Math.hypot(pose.x - cam.x, pose.z - cam.z));
    if (lod === null) continue;
    const t = FLORA_PLANT_TRIS[pose.model]?.[lod] ?? 0;
    tris += t;
    byTier[pose.tier] = (byTier[pose.tier] ?? 0) + t;
    byLod[lod] += t;
  }
  return Object.freeze({ tris, byTier: Object.freeze(byTier), byLod: Object.freeze(byLod) });
}

/**
 * Monta o plantio (assíncrono, nunca rejeita). update(camPos) reparte as
 * instâncias por LOD quando a câmera anda >8 m. Falha de GLB = tier
 * ausente e status honesto, nenhum substituto procedural.
 */
export function createFloraGlbPlanting({
  scene, seed = 1, worldId = 'CIGKV', spawn = { x: 0, z: 335 },
  quality = 'low', districts = [], colliders = [],
  loadLods = (name) => loadGltfLods(name), groundY = null,
} = {}) {
  let disposed = false;
  let group = null;
  let tiers = []; // { poses, meshes: [InstancedMesh LOD0/1/2] }
  let lastCam = null;
  const poses = floraPlantPoses({ seed, worldId, spawn, quality, districts, colliders });
  const handle = {
    status: 'loading', group: null, ready: null, poses,
    stats: Object.freeze({
      planted: poses.length,
      byTier: Object.freeze({
        hero: poses.filter((p) => p.tier === 'hero').length,
        understory: poses.filter((p) => p.tier === 'understory').length,
        ground: poses.filter((p) => p.tier === 'ground').length,
      }),
      trisAtSpawn: floraPlantTrisAt(poses, spawn).tris,
    }),
    update(cam) {
      if (disposed || !cam || tiers.length === 0) return;
      if (lastCam && Math.hypot(cam.x - lastCam.x, cam.z - lastCam.z) < 8) return;
      lastCam = { x: cam.x, z: cam.z };
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      for (const tier of tiers) {
        const buckets = [[], [], []];
        for (const pose of tier.poses) {
          const lod = floraPlantLodAt(Math.hypot(pose.x - cam.x, pose.z - cam.z));
          if (lod !== null) buckets[lod].push(pose);
        }
        tier.meshes.forEach((mesh, lod) => {
          const bucket = buckets[lod];
          bucket.forEach((pose, i) => {
            const y = Number.isFinite(groundY)
              ? groundY : terrainHeightAt(pose.x, pose.z, worldId);
            dummy.position.set(pose.x, y, pose.z);
            dummy.rotation.set(0, pose.transform.yaw, 0);
            dummy.scale.set(
              pose.transform.scaleXZ, pose.transform.scaleY, pose.transform.scaleXZ);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            mesh.setColorAt(i, color.setRGB(
              pose.transform.tint.r, pose.transform.tint.g, pose.transform.tint.b));
          });
          mesh.count = bucket.length;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        });
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      handle.status = 'disposed';
      if (group && scene) scene.remove(group);
      group = null;
      tiers = [];
      handle.group = null;
    },
  };
  if (!scene || poses.length === 0) {
    handle.status = 'failed';
    handle.ready = Promise.resolve(handle);
    return handle;
  }
  const models = [...new Set(poses.map((p) => p.model))];
  handle.ready = Promise.all(models.map((m) => Promise.resolve()
    .then(() => loadLods(m)).catch(() => null)))
    .then((chains) => {
      if (disposed) return handle;
      const chainByModel = new Map(models.map((m, i) => [m, chains[i]]));
      group = new THREE.Group();
      group.name = 'flora-glb-planting';
      for (const model of models) {
        const chain = chainByModel.get(model);
        if (!Array.isArray(chain) || chain.length === 0) continue;
        const tierPoses = poses.filter((p) => p.model === model);
        const meshes = chain.slice(0, 3).map(({ geometry, material }, lod) => {
          const mesh = new THREE.InstancedMesh(geometry, material, tierPoses.length);
          mesh.name = `${model}-plantio-lod${lod}`;
          mesh.castShadow = lod < 2;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false; // partição por distância é o cull
          mesh.count = 0;
          group.add(mesh);
          return mesh;
        });
        tiers.push({ poses: tierPoses, meshes });
      }
      if (tiers.length === 0) {
        handle.status = 'failed';
        return handle;
      }
      scene.add(group);
      handle.group = group;
      handle.status = tiers.length === models.length ? 'ready' : 'partial';
      handle.update(spawn);
      return handle;
    })
    .catch(() => {
      if (!disposed) handle.status = 'failed';
      return handle;
    });
  return handle;
}
