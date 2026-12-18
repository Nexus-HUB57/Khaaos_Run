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
import * as THREE from 'three';

const cache = new Map();
const failed = new Set();
let loaderPromise = null;

// Props gerados pelo Forge3D (asset .glb ao lado do .gltf legado).
const GLB_MODELS = new Set(['barrel', 'tank', 'hummer']);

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
          resolve(scene);
        },
        undefined,
        () => resolve(null),
      );
    } catch {
      resolve(null);
    }
  });
}

// Promise<THREE.Group | null> — nunca rejeita (pipeline à prova de asset ausente).
export function loadGltfModel(name) {
  if (cache.has(name)) return cache.get(name);
  if (failed.has(name)) return Promise.resolve(null);
  const p = getLoader().then(async (loader) => {
    for (const url of modelUrls(name)) {
      const scene = await attemptLoad(loader, url);
      if (scene) return scene;
    }
    failed.add(name);
    return null;
  }).catch(() => {
    failed.add(name);
    return null;
  });
  cache.set(name, p);
  return p;
}

// Clona um modelo carregado (Group) para instanciar em cena.
export function cloneModel(group) {
  return group ? group.clone(true) : null;
}

export function resetGltfCache() {
  cache.clear();
  failed.clear();
  loaderPromise = null;
}
