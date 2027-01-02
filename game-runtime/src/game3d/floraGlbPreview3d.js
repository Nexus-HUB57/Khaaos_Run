// Khaaos Run — FLORA GLB: biblioteca de árvores-herói por mundo, atrás de flag.
// =============================================================================
// Missão flora 2027-01-01 (Lucas): aprimorar a flora end to end com .glb
// nível Devs PhD, todas as árvores dos mundos. Esta fatia entrega a
// BIBLIOTECA v2 (1 espécie-herói por mundo, cadeia LOD0/1/2 num .glb só,
// gerador determinístico em tools/flora/gerar_flora_glb.py, manifesto com
// hash em public/assets/models/flora-glb-manifest.json) e a vitrine
// julgável ?floraGlb=1: os cinco trios herói+sub-bosque+solo (ciclos 2–3) +
// fileira de variantes anti-clone do herói (ciclo 4, zero download extra) em
// fileira perto do spawn, em LOD por distância, para o veredito do Lucas
// no G100 ANTES de qualquer
// troca da floresta instanciada procedural (vegetation3d segue intacta).
//
// Sem a flag nada é baixado e nada entra em cena (custo zero). Se um GLB
// falhar, o selo diz quantas espécies carregaram — nenhum substituto
// procedural é exibido como se fosse a biblioteca.
//
// Orçamentos (gate no gerador e no teste flora-glb-biblioteca): herói
// LOD0 ≤4.500 tris, LOD1 ≤1.600, LOD2 ≤550, arquivo ≤500 KB; sub-bosque
// LOD0 ≤1.800, LOD1 ≤700, LOD2 ≤260, arquivo ≤220 KB; solo LOD0 ≤1.100,
// LOD1 ≤480, LOD2 ≤200, arquivo ≤200 KB — a v1 (9–19 mil
// tris, 2,2–2,8 MB) não cabia na floresta instanciada do Low.
import * as THREE from 'three';
import { loadGltfLods } from './assets3d.js';
import { terrainHeightAt } from './terrain3d.js';

export const FLORA_GLB_FLAG = 'floraGlb';
// Troca de LOD da vitrine (m): herói de perto, silhueta no meio, massa longe.
export const FLORA_GLB_LOD_DISTANCES = Object.freeze([0, 30, 70]);
export const FLORA_GLB_BUDGET = Object.freeze({
  trisByLod: Object.freeze([4500, 1600, 550]),
  bytesPerSpecies: 500000,
});
export const FLORA_GLB_UNDERSTORY_BUDGET = Object.freeze({
  trisByLod: Object.freeze([1800, 700, 260]),
  bytesPerSpecies: 220000,
});
export const FLORA_GLB_GROUND_BUDGET = Object.freeze({
  trisByLod: Object.freeze([1100, 480, 200]),
  bytesPerSpecies: 200000,
});
// Manifesto espelhado de flora-glb-manifest.json (teste trava a sincronia:
// nome, mundo, bytes, tris e sha256 têm de bater com os arquivos versionados).
export const FLORA_GLB_SPECIES = Object.freeze([
  Object.freeze({ model: 'flora-cigkv-platano', world: 'CIGKV', species: 'Plátano de guerra', tier: 'hero' }),
  Object.freeze({ model: 'flora-barburhen-carvalho', world: 'Barburhen', species: 'Carvalho retomado pelo musgo', tier: 'hero' }),
  Object.freeze({ model: 'flora-priadus-figueira', world: 'Priadus', species: 'Figueira estranguladora', tier: 'hero' }),
  Object.freeze({ model: 'flora-ckesalth-acacia', world: 'Ckesalth', species: 'Acácia guarda-sol', tier: 'hero' }),
  Object.freeze({ model: 'flora-arukheea-palmeira', world: 'Arukheea', species: 'Palmeira costeira', tier: 'hero' }),
  // Sub-bosque (ciclo 2, nomes = proposta da biblioteca, não cânone novo):
  // camada de presença 1–2 m na identidade do arquétipo de cada mundo.
  Object.freeze({ model: 'flora-cigkv-moita', world: 'CIGKV', species: 'Moita de plátano jovem', tier: 'understory' }),
  Object.freeze({ model: 'flora-barburhen-arbusto-musgo', world: 'Barburhen', species: 'Arbusto de musgo fantasma', tier: 'understory' }),
  Object.freeze({ model: 'flora-priadus-samambaia', world: 'Priadus', species: 'Samambaia gigante', tier: 'understory' }),
  Object.freeze({ model: 'flora-ckesalth-arbusto-espinhoso', world: 'Ckesalth', species: 'Arbusto espinhoso seco', tier: 'understory' }),
  Object.freeze({ model: 'flora-arukheea-palmeira-ana', world: 'Arukheea', species: 'Palmeira-anã costeira', tier: 'understory' }),
  // Solo (ciclo 3, nomes = proposta da biblioteca, não cânone novo):
  // estrato aos pés do jogador, identidade do arquétipo de cada mundo.
  Object.freeze({ model: 'flora-cigkv-capim', world: 'CIGKV', species: 'Tufo de capim temperado', tier: 'ground' }),
  Object.freeze({ model: 'flora-barburhen-musgo-solo', world: 'Barburhen', species: 'Tapete de musgo e cogumelos', tier: 'ground' }),
  Object.freeze({ model: 'flora-priadus-folhagem-solo', world: 'Priadus', species: 'Folhagem rasteira tropical', tier: 'ground' }),
  Object.freeze({ model: 'flora-ckesalth-capim-seco', world: 'Ckesalth', species: 'Capim seco dourado', tier: 'ground' }),
  Object.freeze({ model: 'flora-arukheea-grama-duna', world: 'Arukheea', species: 'Grama de duna costeira', tier: 'ground' }),
]);

/**
 * Variante anti-clone (ciclo 4): função PURA e determinística seed →
 * { yaw, scaleXZ, scaleY, tint }. Mesma espécie repetida (floresta
 * instanciada futura) sem parecer clone, com custo de download ZERO:
 * nenhum GLB novo, manifesto inalterado — só transform + tint de
 * material clonado por instância na vitrine. Faixas sãs: escala nunca
 * deforma a espécie além do reconhecimento (XZ 0,86–1,14; Y 0,90–1,12),
 * tint sutil por canal (0,92–1,06). Hash inteiro (mulberry32) — sem
 * Math.random, mesmo seed = mesma variante em qualquer aparelho.
 */
export const FLORA_GLB_VARIANT_RANGES = Object.freeze({
  scaleXZ: Object.freeze([0.86, 1.14]),
  scaleY: Object.freeze([0.90, 1.12]),
  tint: Object.freeze([0.92, 1.06]),
});
export function floraGlbVariant(seed) {
  let s = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const inRange = ([lo, hi]) => lo + next() * (hi - lo);
  return Object.freeze({
    yaw: next() * Math.PI * 2,
    scaleXZ: inRange(FLORA_GLB_VARIANT_RANGES.scaleXZ),
    scaleY: inRange(FLORA_GLB_VARIANT_RANGES.scaleY),
    tint: Object.freeze({
      r: inRange(FLORA_GLB_VARIANT_RANGES.tint),
      g: inRange(FLORA_GLB_VARIANT_RANGES.tint),
      b: inRange(FLORA_GLB_VARIANT_RANGES.tint),
    }),
  });
}

/** Flag explícita e só ela: ?floraGlb=1 (qualquer outro valor = desligado). */
export function floraGlbFlagEnabled(search) {
  try {
    return new URLSearchParams(search ?? '').get(FLORA_GLB_FLAG) === '1';
  } catch {
    return false;
  }
}

/**
 * Fileira determinística da vitrine: 9 m à frente do spawn rumo ao centro,
 * espécies espaçadas de 8 m na perpendicular, a do mundo atual no centro.
 * Não bloqueia o desembarque (fora do eixo de chegada) e entra no primeiro
 * olhar ao girar — julgamento, não gameplay.
 */
export function floraGlbRowPoses(spawn, worldId) {
  const yaw = Math.atan2(spawn.x, spawn.z);
  const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: -fwd.z, z: fwd.x };
  const worlds = [...new Set(FLORA_GLB_SPECIES.map((e) => e.world))];
  const others = worlds.filter((w) => w !== worldId);
  const orderedWorlds = worlds.includes(worldId)
    ? [...others.slice(0, 2), worldId, ...others.slice(2)]
    : worlds;
  const poses = [];
  orderedWorlds.forEach((world, i) => {
    const lateral = (i - (orderedWorlds.length - 1) / 2) * 8;
    for (const entry of FLORA_GLB_SPECIES.filter((e) => e.world === world)) {
      // sub-bosque ao lado e 1,6 m mais perto do spawn; solo à frente
      // do trio, 3 m mais perto: os três estratos legíveis de um olhar,
      // sem esconder o herói atrás da copa baixa.
      const under = entry.tier === 'understory';
      const ground = entry.tier === 'ground';
      const lat = lateral + (under ? 2.7 : ground ? 1.35 : 0);
      const fwdDist = 9 - (under ? 1.6 : ground ? 3.0 : 0);
      poses.push(Object.freeze({
        ...entry,
        x: spawn.x + fwd.x * fwdDist + right.x * lat,
        z: spawn.z + fwd.z * fwdDist + right.z * lat,
        rotationY: yaw + i * 0.7 + (under ? 0.9 : ground ? 1.7 : 0),
      }));
    }
  });
  return poses;
}

/**
 * Fileira de variantes (ciclo 4): o herói do mundo atual repetido 6×
 * atrás da fileira principal (18 m à frente do spawn), cada instância
 * com seed próprio → yaw/escala/tint de floraGlbVariant. Mesmo modelo
 * (model idêntico nas 6 poses = zero download extra); o julgamento é
 * "parece floresta ou clone?" antes de qualquer plantio real.
 */
export const FLORA_GLB_VARIANT_COUNT = 6;
export function floraGlbVariantPoses(spawn, worldId) {
  const hero = FLORA_GLB_SPECIES.find((e) => e.tier === 'hero' && e.world === worldId)
    ?? FLORA_GLB_SPECIES[0];
  const yaw = Math.atan2(spawn.x, spawn.z);
  const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: -fwd.z, z: fwd.x };
  const poses = [];
  for (let i = 0; i < FLORA_GLB_VARIANT_COUNT; i++) {
    const lateral = (i - (FLORA_GLB_VARIANT_COUNT - 1) / 2) * 7;
    const seed = 57001 + i * 7919;
    poses.push(Object.freeze({
      ...hero,
      variant: true,
      seed,
      transform: floraGlbVariant(seed),
      x: spawn.x + fwd.x * 18 + right.x * lateral,
      z: spawn.z + fwd.z * 18 + right.z * lateral,
    }));
  }
  return poses;
}

function makeBadge(doc) {
  if (!doc?.createElement || !doc.body?.appendChild) return null;
  const el = doc.createElement('div');
  el.id = 'floraGlbPreviewBadge';
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'position:fixed', 'left:50%', 'transform:translateX(-50%)',
    'bottom:calc(env(safe-area-inset-bottom, 0px) + 12px)',
    'z-index:9999', 'pointer-events:none', 'max-width:min(92vw, 560px)',
    'padding:8px 12px', 'border-radius:10px', 'text-align:center',
    'background:rgba(10,14,18,0.82)', 'color:#f3e9d2',
    'font:600 13px/1.35 system-ui, sans-serif',
    'border:1px solid rgba(243,233,210,0.35)',
  ].join(';');
  doc.body.appendChild(el);
  return el;
}

/**
 * Monta a vitrine (assíncrona, nunca rejeita). Handle com dispose()
 * idempotente. Geometria/material/textura são do cache do loader da casa —
 * dispose NÃO os destrói. `loadLods` injetável p/ teste headless.
 */
export function createFloraGlbPreview({
  scene,
  spawn,
  worldId = 'CIGKV',
  loadLods = (name) => loadGltfLods(name),
  groundY = null,
  document: doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  const badge = makeBadge(doc);
  const setBadge = (text) => { if (badge) badge.textContent = text; };
  let disposed = false;
  let group = null;
  const clonedMaterials = [];
  const handle = {
    status: 'loading',
    group: null,
    ready: null,
    dispose() {
      if (disposed) return;
      disposed = true;
      handle.status = 'disposed';
      if (group && scene) scene.remove(group);
      // só os clones de tint das variantes são nossos; geometria/material
      // do cache do loader continuam intocados.
      for (const mat of clonedMaterials) mat.dispose?.();
      clonedMaterials.length = 0;
      group = null;
      handle.group = null;
      badge?.remove?.();
    },
  };

  if (!scene || !spawn) {
    handle.status = 'failed';
    setBadge('Flora GLB preview: sem cena/spawn — nada exibido.');
    handle.ready = Promise.resolve(handle);
    return handle;
  }

  const poses = [...floraGlbRowPoses(spawn, worldId),
    ...floraGlbVariantPoses(spawn, worldId)];
  setBadge('Flora GLB preview: carregando biblioteca (15 espécies)…');
  // Dedupe por modelo: as 6 variantes reusam a cadeia do herói já
  // carregada — nenhum download extra (custo zero do ciclo 4, provado
  // no teste contando chamadas de loadLods).
  const loadCache = new Map();
  const loadOnce = (model) => {
    if (!loadCache.has(model)) {
      loadCache.set(model, Promise.resolve().then(() => loadLods(model)).catch(() => null));
    }
    return loadCache.get(model);
  };
  handle.ready = Promise.all(poses.map((pose) => loadOnce(pose.model)))
    .then((chains) => {
      if (disposed) return handle;
      group = new THREE.Group();
      group.name = 'flora-glb-preview';
      let loaded = 0;
      let variants = 0;
      chains.forEach((chain, i) => {
        if (!Array.isArray(chain) || chain.length === 0) return;
        const pose = poses[i];
        const lod = new THREE.LOD();
        lod.name = pose.variant ? `${pose.model}-variante-${pose.seed}` : pose.model;
        // Variante: material clonado 1× por instância (tint), geometria
        // compartilhada do cache — download e memória de malha zero extra.
        let variantMaterial = null;
        if (pose.variant && chain[0]?.material?.clone) {
          variantMaterial = chain[0].material.clone();
          variantMaterial.color?.setRGB?.(
            pose.transform.tint.r, pose.transform.tint.g, pose.transform.tint.b);
          clonedMaterials.push(variantMaterial);
        }
        chain.forEach(({ geometry, material }, level) => {
          const mesh = new THREE.Mesh(geometry, variantMaterial ?? material);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          lod.addLevel(mesh, FLORA_GLB_LOD_DISTANCES[level] ?? 70);
        });
        const y = Number.isFinite(groundY)
          ? groundY
          : terrainHeightAt(pose.x, pose.z, worldId);
        lod.position.set(pose.x, y, pose.z);
        if (pose.variant) {
          lod.rotation.y = pose.transform.yaw;
          lod.scale.set(pose.transform.scaleXZ, pose.transform.scaleY, pose.transform.scaleXZ);
          variants += 1;
        } else {
          lod.rotation.y = pose.rotationY;
          loaded += 1;
        }
        lod.userData.floraGlbPreview = Object.freeze({
          world: pose.world, species: pose.species, tier: pose.tier,
          variant: pose.variant === true, seed: pose.seed ?? null,
          static: true, gameplay: false,
        });
        group.add(lod);
      });
      if (loaded === 0) {
        handle.status = 'failed';
        setBadge('Flora GLB preview: nenhum GLB carregou — nenhum substituto exibido.');
        return handle;
      }
      scene.add(group);
      handle.group = group;
      handle.status = 'ready';
      setBadge(`Flora GLB — biblioteca ciclo 4 (${loaded}/15 espécies: 5 heróis + 5 sub-bosque + 5 solo, LOD 0/1/2 + ${variants} variantes anti-clone do herói, zero download extra) · julgamento visual`);
      return handle;
    })
    .catch(() => {
      if (!disposed) {
        handle.status = 'failed';
        setBadge('Flora GLB preview: falha ao montar — nenhum substituto exibido.');
      }
      return handle;
    });
  return handle;
}
