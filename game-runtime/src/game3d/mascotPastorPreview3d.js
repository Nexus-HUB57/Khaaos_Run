// Khaaos Run — PASTOR ALEMÃO N1: presença estática julgável atrás de flag.
// =============================================================================
// Fatia mínima e honesta (2027-01-01): com ?mascotPastor=1 em Barburhen, o
// GLB real refinado do Pastor N1 (base aprovada por Lucas, pivô no chão entre
// as patas, cabeça −Z, 1u=1m) nasce parado perto do spawn, em cadeia LOD
// 0/1/2 por distância, para julgamento visual no G100. Sem a flag (ou fora de
// Barburhen) nada é baixado, nada entra em cena, custo zero.
//
// O que isto NÃO é: sem rig, sem clipe, sem acompanhamento, sem gameplay —
// a SSOT de mascotes (guildMascot3d) segue gated e intocada. Nenhum
// placeholder procedural: se o GLB falhar, o selo na tela diz que falhou e
// mostra a ficha N1 de referência (rating de painel, não dano/HP).
//
// Proveniência: base gerada no Tripo (generator declarado no GLB original),
// refinada localmente (receipt em Docs/Mascote_Pastor_N1_Preview.md). GATE DE
// LICENÇA: uso público/comercial exige confirmar os termos do plano Tripo da
// conta de origem antes de liberar fora desta preview interna — a flag é
// interna e NÃO libera uso comercial.
import * as THREE from 'three';
import { loadGltfModel, cloneModel, PASTOR_N1_MODELS } from './assets3d.js';
import { terrainHeightAt } from './terrain3d.js';
import { mascotPanelSheet } from './guildMascot3d.js';

export const PASTOR_PREVIEW_FLAG = 'mascotPastor';
export const PASTOR_PREVIEW_WORLD = 'Barburhen';
// Distâncias de troca da cadeia LOD (m): LOD0 julgável de perto, LOD1
// (silhueta IoU ≥0,99 vs LOD0) no meio, LOD2 só longe.
export const PASTOR_PREVIEW_LOD_DISTANCES = Object.freeze([0, 28, 65]);
// Orçamento da fatia: 1 mesh visível por vez (1 draw + passe de sombra),
// teto de 4.955 tris no LOD0; download total da cadeia 2.278.076 B só com flag.
export const PASTOR_PREVIEW_BUDGET = Object.freeze({
  draws: 1,
  trisByLod: Object.freeze([4955, 2600, 1300]),
  bytesByLod: Object.freeze([1637128, 431640, 209308]),
});

/** Flag explícita e só ela: ?mascotPastor=1 (qualquer outro valor = desligado). */
export function mascotPastorFlagEnabled(search) {
  try {
    return new URLSearchParams(search ?? '').get(PASTOR_PREVIEW_FLAG) === '1';
  } catch {
    return false;
  }
}

/**
 * Pose determinística da vitrine: 4,5 m à frente do spawn rumo ao centro do
 * mapa e 1,4 m à direita da linha de chegada (não bloqueia o desembarque,
 * entra no primeiro olhar), virado 3/4 para quem spawna. Yaw do jogo:
 * frente = (−sin yaw, −cos yaw); faceCenterYaw(spawn) = atan2(x, z).
 * Cabeça do GLB em −Z: rotationY abaixo aponta o focinho de volta ao spawn,
 * girado +0,6 rad para ler frente+perfil no julgamento.
 */
export function pastorPreviewPose(spawn) {
  const yaw = Math.atan2(spawn.x, spawn.z);
  const fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: -fwd.z, z: fwd.x };
  const x = spawn.x + fwd.x * 4.5 + right.x * 1.4;
  const z = spawn.z + fwd.z * 4.5 + right.z * 1.4;
  const toSpawn = { x: spawn.x - x, z: spawn.z - z };
  const len = Math.hypot(toSpawn.x, toSpawn.z) || 1;
  const rotationY = Math.atan2(-toSpawn.x / len, -toSpawn.z / len) + 0.6;
  return Object.freeze({ x, z, rotationY });
}

function fichaText() {
  const sheet = mascotPanelSheet('pastor_alemao', 1);
  return sheet
    ? `Ficha N1 (referência): ${sheet.visual} · Ataque ${sheet.attack} · Defesa ${sheet.defense} · Resistência ${sheet.resistance} · ${sheet.role}`
    : 'Ficha N1 indisponível';
}

function makeBadge(doc) {
  if (!doc?.createElement || !doc.body?.appendChild) return null;
  const el = doc.createElement('div');
  el.id = 'mascotPastorPreviewBadge';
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
 * Monta a preview (assíncrona, nunca rejeita). Devolve handle com dispose()
 * idempotente: remove grupo e selo, cancela aplicação tardia. Geometria/
 * material/textura são do cache do loader da casa (clones compartilham) —
 * dispose aqui NÃO os destrói, para não quebrar o cache nem outros clones.
 * `loadModel` injetável p/ teste headless; padrão = loader real da casa.
 */
export function createPastorPreview({
  scene,
  spawn,
  worldId = PASTOR_PREVIEW_WORLD,
  loadModel = (name) => loadGltfModel(name).then((model) => cloneModel(model)),
  groundY = null,
  document: doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  const badge = makeBadge(doc);
  const setBadge = (text) => { if (badge) badge.textContent = text; };
  let disposed = false;
  let lod = null;
  const handle = {
    status: 'loading',
    group: null,
    ready: null,
    dispose() {
      if (disposed) return;
      disposed = true;
      handle.status = 'disposed';
      if (lod && scene) scene.remove(lod);
      lod = null;
      handle.group = null;
      badge?.remove?.();
    },
  };

  if (!scene || !spawn) {
    handle.status = 'failed';
    setBadge(`Pastor N1 preview: sem cena/spawn — nada exibido. ${fichaText()}`);
    handle.ready = Promise.resolve(handle);
    return handle;
  }

  setBadge('Pastor N1 preview: carregando GLB real…');
  handle.ready = Promise.all(PASTOR_N1_MODELS.map((name) => Promise.resolve()
    .then(() => loadModel(name))
    .catch(() => null)))
    .then((models) => {
      if (disposed) return handle;
      const loaded = models.filter(Boolean);
      if (loaded.length === 0) {
        handle.status = 'failed';
        setBadge(`Pastor N1 preview: GLB não carregou — nenhum substituto exibido. ${fichaText()}`);
        return handle;
      }
      lod = new THREE.LOD();
      lod.name = 'mascot-pastor-n1-preview';
      models.forEach((model, i) => {
        if (!model) return;
        model.traverse?.((o) => {
          if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });
        lod.addLevel(model, PASTOR_PREVIEW_LOD_DISTANCES[i]);
      });
      const pose = pastorPreviewPose(spawn);
      const y = Number.isFinite(groundY) ? groundY : terrainHeightAt(pose.x, pose.z, worldId);
      lod.position.set(pose.x, y, pose.z);
      lod.rotation.y = pose.rotationY;
      lod.userData.mascotPastorPreview = Object.freeze({
        species: 'pastor_alemao', level: 1, static: true, rig: false, gameplay: false,
        lodsLoaded: loaded.length,
      });
      scene.add(lod);
      handle.group = lod;
      handle.status = 'ready';
      setBadge('Pastor Alemão N1 — preview estática (sem rig/gameplay) · julgamento visual');
      return handle;
    })
    .catch(() => {
      if (!disposed) {
        handle.status = 'failed';
        setBadge(`Pastor N1 preview: falha ao montar — nenhum substituto exibido. ${fichaText()}`);
      }
      return handle;
    });
  return handle;
}
