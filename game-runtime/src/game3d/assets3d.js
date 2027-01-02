// Khaaos Run — Fase 7: carregador de assets GLTF reais (props do mundo).
// Busca /assets/models/<nome>.gltf (respeitando a base do deploy), memoiza a
// promessa e devolve null em qualquer falha — o chamador mantém o fallback
// procedural (zero regressão visual se o asset faltar).
//
// Forge3D (motor exclusivo do KR, repo KR_In-Gamers-3D): props forjados
// entram como .glb binário com textura embutida e cadeia LOD. Para esses
// nomes o loader tenta o .glb primeiro e cai para o .gltf legado se ele
// faltar/falhar; o fallback procedural continua sendo a última rede.
// (Higgins abaixo: cena só com o grupo LOD0 e LOD1–3 fora da cena —
// extração dedicada de casco+rampa p/ instanciar a frota.)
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
let higginsCache = null;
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
// Apache de guerra de Arukheea (Forge PR #32; Lucas 2026-12-26 autorizou
// a travessia após reprovar o helicóptero-bolha no G100): GLB hero
// 411.740 B / LOD0 3.454 tris, bbox 14,07 × 4,35 × 16,56 m, frente +Z,
// pivô nas rodas (y=0). Nome curto apache — sem .gltf legado, o fallback
// é o helicóptero procedural dos dois slots de Arukheea.
export const APACHE_MODEL = 'apache';
// Comprimento total normalizado no slot (m): rotor Ø~7,1 m e altura
// ~2,2 m — aeronave de guerra legível ao lado do jogador e cabendo no
// heliporto da Prisão do Sol da Noite sem engolir o keep.
export const APACHE_TARGET_LENGTH = 8.4;
// Higgins de Arukheea — PRIMEIRO artefato cruzando a Ponte SERE
// Forge3D→jogo (Lucas autorizou a frente em 2026-12-29). Asset
// SM_LanchaDesembarque_Arukheea, nome oficial EVA RUGEBALEPOKABIMIPA
// (índice 36), GLB 534.908 B, SHA-256
// b4c636bcf539df50ba9208ae571c410f0b793fbd18022872fe4b1b66ec7bca86.
// LOD tris 2066/1430/1250/454, 1 material, textura 512² embutida, dims
// medidas 3,56 × 2,46 × 11,05 m, proa em −Z, pivô do casco na base
// (y=0), linha d'água y=0,45, rampa em nó separado com pivô
// [0, 0.18, −5.32] e animação rampa_abre_15s_protocolo (98°).
// A cena do GLB contém só o grupo LOD0 (filhos Casco/Rampa); os grupos
// LOD1–3 vivem no documento fora da cena. O Higgins NÃO usa
// loadGltfModel/cloneModel porque a frota é instanciada e a rampa é
// articulada: loadHigginsLod0 extrai as geometrias Casco+Rampa do
// LOD0 e o chamador (landingRide3d) monta 2 InstancedMesh × 10;
// LOD1–3 nunca renderizam.
// Nome curto higgins — sem .gltf legado, o fallback é a frota
// procedural do LandingRide, nunca um substituto inventado.
export const HIGGINS_MODEL = 'higgins';
export const HIGGINS_EVA_NAME = 'RUGEBALEPOKABIMIPA';
export const HIGGINS_SHA256 =
  'b4c636bcf539df50ba9208ae571c410f0b793fbd18022872fe4b1b66ec7bca86';
// Abertura máxima autorada da rampa do asset (extras.abertura_max_graus
// e quaternion final da animação): 98°. A SSOT pede 110°
// (ZU_LANDING.RAMP_DOWN_RAD=1.92) para a rampa procedural; no Higgins
// 110° enterraria a ponta (contas no landingRide3d) — o visual limita
// em 98° sem tocar no relógio/protocolo da SSOT.
export const HIGGINS_RAMP_MAX_RAD = 98 * Math.PI / 180;
// Pastor Alemão N1 (mascote de guilda, cânone Lucas 2026-12-31): GLB real
// refinado da base aprovada por Lucas (pivô no chão entre as patas, cabeça
// −Z, 1u=1m, node base_shepherd), cadeia LOD0/1/2 em arquivos separados.
// SÓ é baixado atrás da flag interna ?mascotPastor=1 em Barburhen
// (mascotPastorPreview3d) — presença estática julgável, sem rig/gameplay.
// Tris 4.955/2.600/1.300, bytes 1.637.128/431.640/209.308, SHA-256
// 62c03732…3bb18f / 22c1e9d1…0e412c / 2086ff32…ef7fc (receipt em
// Docs/Mascote_Pastor_N1_Preview.md). Proveniência: base gerada no Tripo —
// GATE DE LICENÇA antes de uso público/comercial; a flag interna não
// libera comercial.
export const PASTOR_N1_MODELS = Object.freeze([
  'mascot-pastor-n1-lod0', 'mascot-pastor-n1-lod1', 'mascot-pastor-n1-lod2',
]);
// Flora GLB (biblioteca v2, missão 2027-01-01): 1 árvore-herói por mundo,
// cadeia LOD0/1/2 num .glb só (nodes *_LOD<n>). SÓ é baixada atrás da flag
// ?floraGlb=1 (floraGlbPreview3d) até o veredito do Lucas liberar a troca
// da floresta instanciada. Receipt: Docs/Flora_GLB_Biblioteca.md.
export const FLORA_GLB_MODELS = Object.freeze([
  'flora-cigkv-platano', 'flora-barburhen-carvalho', 'flora-priadus-figueira',
  'flora-ckesalth-acacia', 'flora-arukheea-palmeira',
]);
const GLB_MODELS = new Set(['barrel', 'tank', 'hummer', ...OSSADA_MODELS, ...PASTOR_N1_MODELS, ...FLORA_GLB_MODELS, APACHE_MODEL, HIGGINS_MODEL]);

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

// Extrai SÓ o LOD0 do Higgins (casco + rampa) do documento parseado.
// O documento traz grupos *_LOD0..3 com filhos *_Casco_LOD<n> e
// *_Rampa_LOD<n> (cena só com LOD0); aqui casamos os filhos do LOD0 e
// materializamos as meshes via parser.getDependency (geometria/
// material/textura reusados do mesmo fetch). Qualquer desvio do
// contrato medido — node ausente/duplicado, casco com transform, rampa
// sem pivô de translação ou com rotação/escala, material múltiplo ou
// divergente entre casco e rampa — devolve null honesto e o chamador
// mantém a frota procedural (zero regressão, nenhum LOD errado em cena).
// Devolve geometrias no frame do GLB (proa −Z, base y=0); a conversão
// de frame/assentamento é do chamador (landingRide3d).
export async function extractHigginsLod0(gltf) {
  const parser = gltf?.parser;
  const doc = parser?.json;
  if (!parser || !Array.isArray(doc?.meshes) || !Array.isArray(doc?.nodes)) return null;
  let hullNode = null;
  let rampNode = null;
  for (const node of doc.nodes) {
    if (/_Casco_LOD0$/.test(node?.name ?? '')) {
      if (hullNode) return null; // duplicado: contrato quebrado
      hullNode = node;
    } else if (/_Rampa_LOD0$/.test(node?.name ?? '')) {
      if (rampNode) return null;
      rampNode = node;
    }
  }
  if (!hullNode || !rampNode) return null;
  if (!Number.isInteger(hullNode.mesh) || !Number.isInteger(rampNode.mesh)) return null;
  // Casco nasce na origem do asset (pivô base y=0): transform aqui
  // invalidaria o assentamento do chamador.
  if (hullNode.translation || hullNode.rotation || hullNode.scale || hullNode.matrix) return null;
  // Rampa é nó articulado: só a translação do pivô, nada de rotação/
  // escala embutida (o ângulo vem da SSOT, limitado a 98°).
  if (rampNode.rotation || rampNode.scale || rampNode.matrix) return null;
  const pivot = rampNode.translation;
  if (!Array.isArray(pivot) || pivot.length !== 3 || !pivot.every(Number.isFinite)) return null;
  // Material único e o MESMO nos dois (1 material no GLB medido).
  const hullMat = doc.meshes[hullNode.mesh]?.primitives?.[0]?.material;
  const rampMat = doc.meshes[rampNode.mesh]?.primitives?.[0]?.material;
  if (!Number.isInteger(hullMat) || hullMat !== rampMat) return null;
  if (doc.meshes[hullNode.mesh].primitives.length !== 1
    || doc.meshes[rampNode.mesh].primitives.length !== 1) return null;
  const primOf = async (meshIndex) => {
    const mesh = await parser.getDependency('mesh', meshIndex);
    const prim = mesh?.isMesh ? mesh
      : mesh?.children?.length === 1 && mesh.children[0].isMesh ? mesh.children[0]
        : null;
    return prim?.geometry && prim.material && !Array.isArray(prim.material) ? prim : null;
  };
  const hull = await primOf(hullNode.mesh);
  const ramp = await primOf(rampNode.mesh);
  if (!hull || !ramp || hull.material !== ramp.material) return null;
  return {
    hull: { geometry: hull.geometry, material: hull.material },
    ramp: { geometry: ramp.geometry, material: ramp.material },
    rampPivot: [pivot[0], pivot[1], pivot[2]], // frame GLB: [0, 0.18, −5.32]
    waterlineY: 0.45, // extras.linha_dagua_y do asset medido
    rampMaxRad: HIGGINS_RAMP_MAX_RAD,
  };
}

// Promise<{ hull, ramp, rampPivot, waterlineY, rampMaxRad } | null> —
// LOD0 do Higgins ou null (asset ausente/falha/contrato quebrado).
// Mesmo fetch/parse compartilhado do loader (loadEntry), memoizado.
export function loadHigginsLod0() {
  if (higginsCache) return higginsCache;
  higginsCache = loadEntry(HIGGINS_MODEL)
    .then((entry) => (entry ? extractHigginsLod0(entry.gltf) : null))
    .catch(() => null);
  return higginsCache;
}

// Clona um modelo carregado (Group) para instanciar em cena.
export function cloneModel(group) {
  return group ? group.clone(true) : null;
}

// Travessia do Apache forjado a um slot de Arukheea (vitrine da prisão ou
// dressing do distrito): o helicóptero procedural nasce visível como
// fallback e só some quando o GLB pousa; se o fetch falhar, nada muda
// (mesmo contrato do applyOssadaGlbs). O rotor do GLB é malha única
// fundida (sem node girável) — aeronave pousada, motor desligado; o giro
// do rotor procedural morre junto com o fallback. Resolve 1 se aplicou.
export function applyForgedApache(slot) {
  if (!slot || slot.userData.apacheApplied) return Promise.resolve(0);
  return loadGltfModel(APACHE_MODEL).then((model) => {
    const clone = cloneModel(model);
    if (!clone) return 0; // sem GLB: fallback procedural permanece
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const len = Math.max(size.x, size.z) || 1;
    const k = APACHE_TARGET_LENGTH / len;
    clone.scale.setScalar(k);
    const center = box.getCenter(new THREE.Vector3());
    clone.position.set(-center.x * k, -box.min.y * k, -center.z * k); // centrado, rodas no chão do slot
    clone.name = 'arukheea-apache-glb';
    clone.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    for (const child of [...slot.children]) child.visible = false; // bolha sai só com o Apache pousado
    slot.add(clone);
    slot.userData.apacheApplied = APACHE_MODEL;
    return 1;
  }).catch(() => 0);
}

// Preload das ossadas de Arukheea: dispara os 5 fetches/parse no
// initWorld, antes do buildScene — quando o dressing monta os slots, o
// cache compartilhado já está quente e o fallback procedural não fica
// minutos em cena no G100 (Lucas 2026-12-26: \"ossadas tipo Roblox\").
export function preloadOssadaGlbs() {
  return Promise.all(OSSADA_MODELS.map((name) => loadGltfLods(name))).then(() => true).catch(() => false);
}

export function resetGltfCache() {
  cache.clear();
  entryCache.clear();
  lodCache.clear();
  higginsCache = null;
  failed.clear();
  loaderPromise = null;
}
