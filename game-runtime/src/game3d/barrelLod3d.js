// Khaaos Run — Forge3D barril enferrujado: instancing + LOD por distância.
//
// Antes (#564): applyGltfProps clonava o Group do GLB por placement —
// CIGKV 26 barris = 26 draws × 1.592 tris (LOD0 sempre), Barburhen 14 =
// 14 draws. O gate da Fase 11 mede buildScene (procedural instanciado,
// 1 draw) e NÃO via esse custo pós-load: no Low do CIGKV a pior câmera
// submetia 9 draws/14.328 tris só de barril e o total passava do teto
// de 182k tris da Fase 11 sem nenhum gate reprovar.
//
// Agora: 1 InstancedMesh por banda LOD do próprio GLB forjado
// (LOD0 1.592 / LOD1 1.135 / LOD2 458 / LOD3 148 tris, mesmo material
// e mesma textura 512² — visual de perto IDÊNTICO, é a mesma geometria
// LOD0 na mesma pose/escala de cada placement). main3d chama
// update(camX, camZ) 1×/frame (mesmo padrão do grassLOD); o rebucket
// só reescreve matrizes quando alguma banda muda (câmera parada = zero
// upload). Colisão não mora aqui: collider sólido vem dos placements
// (colliders3d), invariante por preset e intocado por esta troca.
//
// Bandas (distância câmera→placement):
//   LOD0 ≤ 34 m — o cluster hero do pouso CIGKV (21–25 m do spawn,
//     ~25–30 m da câmera TPS) nasce e fica em LOD0: primeiro quadro
//     idêntico ao de hoje.
//   LOD1 ≤ 64 m, LOD2 ≤ 92 m, LOD3 ≤ 110 m.
//   Some a >110 m e reaparece só a ≤102 m — MESMA histerese do cull de
//   prop (CULL.propM 110 − folga 8 m do cullDecide; sinal corrigido na
//   auditoria flora 2026-12-31: na banda 102–110 m o estado persiste,
//   sem flicker a cada passe). Histerese de ±3 m nas fronteiras contra
//   flicker de troca de LOD com a câmera oscilando na fronteira.
import * as THREE from 'three';

export const BARREL_LOD_BANDS = Object.freeze([
  Object.freeze({ lod: 0, maxDist: 34 }),
  Object.freeze({ lod: 1, maxDist: 64 }),
  Object.freeze({ lod: 2, maxDist: 92 }),
  Object.freeze({ lod: 3, maxDist: 110 }),
]);
export const BARREL_LOD_REENTER_M = 102; // 110 − folga do cull (8 m): escondido reabre só aqui
export const BARREL_LOD_HYSTERESIS_M = 3;

/** Banda LOD para uma distância, com histerese sobre a banda anterior.
 * Retorna -1 quando o barril está além do raio de cull de prop.
 * prevBand: banda atual do placement (-1 = escondido, null = sem estado). */
export function barrelLodBand(dist, prevBand = null) {
  const d = Number(dist);
  if (!Number.isFinite(d)) return 0; // defensivo: nunca some por NaN
  const last = BARREL_LOD_BANDS.length - 1;
  if (prevBand === -1) {
    if (d > BARREL_LOD_REENTER_M) return -1; // escondido: reabre só ≤102 m
  } else if (d > BARREL_LOD_BANDS[last].maxDist) {
    return -1; // visível/sem estado: esconde >110 m (raio canônico)
  }
  let band = last;
  for (let i = 0; i <= last; i++) {
    if (d <= BARREL_LOD_BANDS[i].maxDist) { band = i; break; }
  }
  // Histerese: só troca de banda cruzando a fronteira por ±3 m.
  if (Number.isInteger(prevBand) && prevBand >= 0 && prevBand !== band) {
    if (band > prevBand && d <= BARREL_LOD_BANDS[prevBand].maxDist + BARREL_LOD_HYSTERESIS_M) {
      return prevBand;
    }
    if (band < prevBand && d > BARREL_LOD_BANDS[band].maxDist - BARREL_LOD_HYSTERESIS_M) {
      return prevBand;
    }
  }
  return band;
}

/** Monta o campo instanciado de barris a partir das LODs do GLB.
 * lods: [{ geometry, material }] ordenado LOD0..LOD3 (assets3d
 * loadGltfLods). placements: [{ x, z, rot, s }] (detail3d).
 * Nasce com TODOS em LOD0 — idêntico ao clone de hoje até o primeiro
 * update() com a câmera real rebucketar. Retorna handle
 * { group, meshes, update(camX, camZ), stats() } ou null sem LODs. */
export function buildBarrelLodField(lods, placements) {
  if (!Array.isArray(lods) || lods.length < 2 || !placements?.length) return null;
  const bands = BARREL_LOD_BANDS.slice(0, lods.length);
  const group = new THREE.Group();
  group.name = 'forge3d-barrel-lod';
  // Fora do passe de cull por mesh: quem decide visibilidade por
  // placement é update() (mesmo raio/histerese do cull de prop). Sem
  // isto o passe media a esfera da geometria na origem e escondia o
  // campo inteiro longe do centro (bug E1 dos campos instanciados).
  group.userData.noCull = true;
  const meshes = bands.map((band, i) => {
    const im = new THREE.InstancedMesh(lods[i].geometry, lods[i].material, placements.length);
    im.name = `forge3d-barrel-lod${band.lod}`;
    im.castShadow = true;    // mesmo shadow dos clones (assets3d traverse)
    im.receiveShadow = true;
    im.frustumCulled = false; // instâncias espalhadas; ≤4 draws, banda vazia some
    im.userData.noCull = true;
    im.count = 0;
    im.visible = false;
    group.add(im);
    return im;
  });
  const dummy = new THREE.Object3D();
  const state = placements.map(() => 0); // nasce LOD0 (visual de hoje)
  let lastCam = null;

  function writeBuckets() {
    const counts = meshes.map(() => 0);
    placements.forEach((p, i) => {
      const b = state[i];
      if (b < 0) return;
      dummy.position.set(p.x, 0, p.z);
      dummy.rotation.set(0, p.rot ?? 0, 0);
      dummy.scale.setScalar(p.s ?? 1);
      dummy.updateMatrix();
      meshes[b].setMatrixAt(counts[b]++, dummy.matrix);
    });
    meshes.forEach((im, i) => {
      im.count = counts[i];
      im.visible = counts[i] > 0; // banda vazia = 0 draws
      im.instanceMatrix.needsUpdate = true;
    });
    return counts;
  }
  writeBuckets();

  return {
    group,
    meshes,
    placements,
    /** Rebucket por distância da câmera. Retorna true se algo mudou. */
    update(camX = 0, camZ = 0) {
      if (lastCam && Math.hypot(camX - lastCam[0], camZ - lastCam[1]) < 0.5) return false;
      lastCam = [camX, camZ];
      let changed = false;
      placements.forEach((p, i) => {
        const next = barrelLodBand(Math.hypot(p.x - camX, p.z - camZ), state[i]);
        if (next !== state[i]) { state[i] = next; changed = true; }
      });
      if (changed) writeBuckets();
      return changed;
    },
    /** Contagem por banda + draws/tris submetidos no estado atual. */
    stats() {
      const counts = meshes.map((im) => im.count);
      const tris = meshes.reduce((sum, im, i) => {
        const geo = lods[i].geometry;
        const per = geo.index
          ? Math.floor(geo.index.count / 3)
          : Math.floor(geo.attributes.position.count / 3);
        return sum + per * counts[i];
      }, 0);
      return {
        counts,
        draws: counts.filter((c) => c > 0).length,
        triangles: tris,
        visible: counts.reduce((a, b) => a + b, 0),
      };
    },
  };
}
