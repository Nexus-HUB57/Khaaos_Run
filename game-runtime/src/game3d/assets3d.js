// Khaaos Run — Fase 7: carregador de assets GLTF reais (props do mundo).
// Busca /assets/models/<nome>.gltf (respeitando a base do deploy), memoiza a
// promessa e devolve null em qualquer falha — o chamador mantém o fallback
// procedural (zero regressão visual se o asset faltar).
//
// Forge3D (motor descentralizado exclusivo KR, repo KR_In-Gamers-3D): props
// forjados entram como .glb binário com textura embutida e cadeia LOD — só o
// LOD0 está na cena do arquivo. Para esses nomes o loader tenta o .glb
// primeiro e cai para o .gltf legado se ele faltar/falhar; o fallback
// procedural continua sendo a última rede.
//
// LOD por distância (barril): loadGltfLods expõe as meshes LOD0..LOD3 que
// vivem FORA da cena do .glb (nodes nomeados *_LOD<n>) para o campo
// instanciado (barrelLod3d) — mesma geometria/material do arquivo, zero
// asset novo. Sem cadeia LOD nomeada (ex.: .gltf legado) devolve null e o
// chamador mantém o caminho de clone histórico.
import * as THREE from 'three';

const cache = new Map();
const entryCache = new Map();
const lodCache = new Map();
const failed = new Set();
let loaderPromise = null;

// Props gerados pelo Forge3D (asset .glb ao lado do .gltf legado).
// Ossadas de Arukheea (Forge PR #69, Lucas 2026-12-25: "ossadas reais,
// muitas, vários tamanhos"): 5 variantes forjadas atravessam ao jogo com
// nome curto ossada-* — sem .gltf legado, o fallback é o procedural do
// dressing (whaleribs/bones), nunca um substituto inventado.
export const OSSADA_MODELS = Object.freeze([
  'ossada-toracica', 'ossada-cranio', 'ossada-coluna',
  'ossada-escapula', 'ossada-soltos',
]);
const GLB_MODELS = new Set(['barrel', 'tank', 'hummer', ...OSSADA_MODELS]);

function modelUrls(name) {
  const base = `${baseUrl()}assets/models/${name}`;
  return GLB_MODELS.has(name) ? [`${base}.glb`, `${base}.gltf`] : [`${base}.gltf`];
}

function getLoader() {
  if (loaderPromise) return loaderPromise;
  const pending = import('three/examples/jsm/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => new GLTFLoader());
  const memoized = pending.catch((error) => {
    if (loaderPromise === memoized) loaderPromise = null;
    throw error;
  });
  loaderPromise = memoized;
  return memoized;
}

function baseUrl() {
  try {
    // Vite injeta BASE_URL em build/dev; fallback: raiz relativa
    return (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  } catch {
    return '/';
  }
}

export function gltfAvailable(name) { return !failed.has(name) || cache.has(name); }

function attemptLoad(loader, url) {
  return new Promise((resolve) => {
    try {
      loader.load(
        url,
        (gltf) => {
          const scene = gltf.scene || gltf.scenes?.[0];
          if (!scene) { resolve(null); return; }
          scene.traverse((o) => {
            if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
          });
          resolve({ scene, gltf });
        },
        undefined,
        () => resolve(null),
      );
    } catch {
      resolve(null);
    }
  });
}

// Entrada compartilhada { scene, gltf } — loadGltfModel e loadGltfLods
// dividem o MESMO fetch/parse (nunca baixa o .glb duas vezes).
function loadEntry(name) {
  if (entryCache.has(name)) return entryCache.get(name);
  if (failed.has(name)) return Promise.resolve(null);
  const p = getLoader().then(async (loader) => {
    for (const url of modelUrls(name)) {
      const entry = await attemptLoad(loader, url);
      if (entry) return entry;
    }
    failed.add(name);
    return null;
  }).catch(() => {
    failed.add(name);
    return null;
  });
  entryCache.set(name, p);
  return p;
}

// Promise<THREE.Group | null> — nunca rejeita (pipeline à prova de asset ausente).
export function loadGltfModel(name) {
  if (cache.has(name)) return cache.get(name);
  const p = loadEntry(name).then((entry) => entry?.scene ?? null);
  cache.set(name, p);
  return p;
}

// Extrai a cadeia LOD nomeada (*_LOD0..*_LOD<n>) do documento parseado.
// As meshes LOD1+ não estão na cena do .glb: o parser as materializa sob
// demanda (getDependency), reusando geometria/material/textura já
// carregados. Node com transform não-identidade invalida a extração (a
// pose do placement é do chamador) — devolve null p/ o clone histórico.
export async function extractGltfLods(gltf) {
  const parser = gltf?.parser;
  const doc = parser?.json;
  if (!parser || !Array.isArray(doc?.meshes) || !Array.isArray(doc?.nodes)) return null;
  const byLod = new Map();
  for (const node of doc.nodes) {
    const match = /_LOD(\d+)$/.exec(node?.name ?? '');
    if (!match || !Number.isInteger(node.mesh)) continue;
    if (node.translation || node.rotation || node.scale || node.matrix) return null;
    byLod.set(Number(match[1]), node.mesh);
  }
  if (byLod.size < 2 || !byLod.has(0)) return null;
  const lods = [];
  for (const lod of [...byLod.keys()].sort((a, b) => a - b)) {
    if (lod !== lods.length) return null; // cadeia com buraco não é cadeia
    const mesh = await parser.getDependency('mesh', byLod.get(lod));
    const prim = mesh?.isMesh ? mesh
      : mesh?.children?.length === 1 && mesh.children[0].isMesh ? mesh.children[0]
        : null;
    if (!prim?.geometry || !prim.material || Array.isArray(prim.material)) return null;
    lods.push({ lod, geometry: prim.geometry, material: prim.material });
  }
  return lods;
}

// Promise<Array<{ lod, geometry, material }> | null> — cadeia LOD do asset
// forjado ordenada LOD0..LOD<n>, ou null (asset legado/ausente/sem cadeia).
export function loadGltfLods(name) {
  if (lodCache.has(name)) return lodCache.get(name);
  const p = loadEntry(name)
    .then((entry) => (entry ? extractGltfLods(entry.gltf) : null))
    .catch(() => null);
  lodCache.set(name, p);
  return p;
}

// Clona um modelo carregado (Group) para instanciar em cena.
export function cloneModel(group) {
  return group ? group.clone(true) : null;
}

export function resetGltfCache() {
  cache.clear();
  entryCache.clear();
  lodCache.clear();
  failed.clear();
  loaderPromise = null;
}
