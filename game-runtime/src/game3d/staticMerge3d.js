// Khaaos Run — fusão de geometria estática por célula (corte de draws).
//
// A cena é DRAW-CALL BOUND no celular fraco: Barburhen Low submetia 2.931
// draws na cena montada (Fase 11, seed 555), o mundo mais pesado dos cinco —
// 1.710 meshes comuns, a maioria peças estáticas pequenas de interiores e
// dressing de distrito com o MESMO material repetido célula a célula.
// Fundir o estático por (célula, material, sombras, classe de cull) corta
// submits sem remover NENHUM marco, colisor ou detalhe: mesma geometria
// (vértices assados em espaço de mundo, relativos ao centro da célula),
// mesmos materiais, mesmos tris — só menos draw calls.
//
// Por que célula e não o mapa inteiro: o passe de cull (cull3d/main3d) e o
// frustum decidem pela bounding sphere do mesh. Um mesh único do mapa
// nunca seria culled e submeteria os tris da arena inteira todo frame.
// Na célula (150 m, a mesma régua do chunking instanciado de Barburhen) a
// esfera cobre só o entorno e cull/frustum/sombra seguem decidindo por
// região, como nos chunks instanciados.
//
// Classe de cull preservada na chave e no nome do mesh fundido:
//  - casca (ancestral 'shell:') → nome 'shell:static-merge:…' (raio shellM
//    escalado com o mundo — skyline não some);
//  - detalhe de casca (userData.shellDetail) → idem + flag (raio 150 m);
//  - prop de solo → raio propM, como antes.
// Sem isso, parede fundida cairia no raio de prop (110 m) e a cidade
// sumiria do horizonte — identidade não se paga com draw.
//
// Fora da fusão (contrato): mesh nomeada (lookup/teste), instanciada,
// transparente (ordenação por objeto + vidro que estilhaça), windowId,
// ancestral noCull (marco/avatares) ou noMerge (peça animada registrada
// pelo builder — bandeira, chama, rotor, folha de porta via excludeRoots),
// material em array, geometria com atributos além de position/normal/uv/
// color (shader próprio não se assa às cegas) e peça acima de landmarkY
// (céu/marco nunca sofre cull — fundir mudaria a regra).
import * as THREE from 'three';
import { CULL } from './cull3d.js';

const MERGEABLE_ATTRS = new Set(['position', 'normal', 'uv', 'color']);

function ancestorFlag(node, flag) {
  for (let p = node; p; p = p.parent) if (p.userData?.[flag]) return true;
  return false;
}

function cullClassOf(mesh) {
  if (mesh.userData?.shellDetail) return 'shellDetail';
  for (let p = mesh.parent; p; p = p.parent) {
    if (String(p.name || '').startsWith('shell:')) return 'shell';
  }
  return 'prop';
}

/**
 * Funde meshes estáticas sem nome das raízes nomeadas, por célula espacial.
 * @param {THREE.Scene} scene cena montada (matrixWorld atualizado aqui)
 * @param {{cellSize?: number, rootNames?: string[], excludeRoots?: object[]}} opts
 *   excludeRoots: subárvores animadas fora do alcance das tags (ex.: pivôs
 *   das folhas de porta do registry de interiores).
 * @returns {{eligible:number, groups:number, merged:number, removed:number, saved:number}}
 *   merged = meshes fundidas criadas; removed = peças absorvidas;
 *   saved = removed - merged (draws cortados na cena montada).
 */
export function mergeStaticCells(scene, { cellSize = 150, rootNames = [], excludeRoots = [] } = {}) {
  const stats = { eligible: 0, groups: 0, merged: 0, removed: 0, saved: 0 };
  if (!scene || !rootNames.length) return stats;
  scene.updateMatrixWorld(true);
  const excluded = new Set(excludeRoots);
  const inExcluded = (node) => {
    for (let p = node; p; p = p.parent) if (excluded.has(p)) return true;
    return false;
  };
  const roots = scene.children.filter((c) => rootNames.includes(c.name));
  const groups = new Map();
  const wp = new THREE.Vector3();
  for (const root of roots) {
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.name || !o.geometry) return;
      if (Array.isArray(o.material) || !o.material || o.material.transparent) return;
      if (o.userData?.windowId) return;
      if (ancestorFlag(o, 'noCull') || ancestorFlag(o, 'noMerge')) return;
      if (inExcluded(o)) return;
      for (let p = o; p; p = p.parent) if (p.visible === false) return;
      const attrs = o.geometry.attributes ?? {};
      if (!attrs.position || !attrs.normal) return;
      for (const key of Object.keys(attrs)) if (!MERGEABLE_ATTRS.has(key)) return;
      o.getWorldPosition(wp);
      if (!Number.isFinite(wp.x) || !Number.isFinite(wp.z) || wp.y >= CULL.landmarkY) return;
      const cellX = Math.floor(wp.x / cellSize);
      const cellZ = Math.floor(wp.z / cellSize);
      const cls = cullClassOf(o);
      const key = [root.name, cellX, cellZ, o.material.uuid,
        o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder, cls].join('|');
      if (!groups.has(key)) {
        groups.set(key, { root: root.name, cellX, cellZ, cls, material: o.material, meshes: [] });
      }
      groups.get(key).meshes.push(o);
      stats.eligible++;
    });
  }

  // Grupo fundido SEM nome: o passe de cull lê parent.name antes do nome do
  // mesh — pai nomeado roubaria a classe 'shell:' do filho fundido.
  const holder = new THREE.Group();
  holder.userData.staticMerged = true;
  const m4 = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();

  for (const group of groups.values()) {
    const { meshes } = group;
    if (meshes.length < 2) continue;
    stats.groups++;
    const cx = (group.cellX + .5) * cellSize;
    const cz = (group.cellZ + .5) * cellSize;
    const wantColor = !!group.material.vertexColors;
    const wantUv = meshes.some((mesh) => mesh.geometry.attributes.uv);
    let total = 0;
    for (const mesh of meshes) {
      const g = mesh.geometry;
      total += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = wantUv ? new Float32Array(total * 2) : null;
    const col = wantColor ? new Float32Array(total * 3) : null;
    let off = 0;
    for (const mesh of meshes) {
      const g = mesh.geometry;
      // vértices em espaço de mundo relativos ao centro da célula: o mesh
      // fundido vive em (cx, 0, cz) e a esfera de cull/frustum é a da célula.
      m4.copy(mesh.matrixWorld);
      m4.elements[12] -= cx;
      m4.elements[14] -= cz;
      nm.getNormalMatrix(m4);
      const mirror = m4.determinant() < 0; // escala espelhada inverte o winding
      const p = g.attributes.position;
      const n = g.attributes.normal;
      const t = g.attributes.uv;
      const c = g.attributes.color;
      const count = g.index ? g.index.count : p.count;
      for (let i = 0; i < count; i++) {
        const tri = Math.floor(i / 3) * 3;
        const slot = mirror ? tri + (2 - (i % 3)) : i;
        const src = g.index ? g.index.getX(slot) : slot;
        const dst = off + i;
        v.fromBufferAttribute(p, src).applyMatrix4(m4);
        pos.set([v.x, v.y, v.z], dst * 3);
        v.fromBufferAttribute(n, src).applyMatrix3(nm).normalize();
        nor.set([v.x, v.y, v.z], dst * 3);
        if (uv) uv.set(t ? [t.getX(src), t.getY(src)] : [0, 0], dst * 2);
        if (col) col.set(c ? [c.getX(src), c.getY(src), c.getZ(src)] : [1, 1, 1], dst * 3);
      }
      off += count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const out = new THREE.Mesh(geo, group.material);
    out.position.set(cx, 0, cz);
    out.castShadow = meshes[0].castShadow;
    out.receiveShadow = meshes[0].receiveShadow;
    out.renderOrder = meshes[0].renderOrder;
    out.frustumCulled = true;
    out.name = group.cls === 'prop'
      ? `static-merge:${group.root}:${group.cellX}:${group.cellZ}`
      : `shell:static-merge:${group.cellX}:${group.cellZ}`;
    out.userData = {
      staticMerged: true,
      mergedCount: meshes.length,
      sourceRoot: group.root,
      cell: [group.cellX, group.cellZ],
      ...(group.cls === 'shellDetail' ? { shellDetail: true } : {}),
    };
    holder.add(out);
    for (const mesh of meshes) mesh.parent?.remove(mesh);
    stats.merged++;
    stats.removed += meshes.length;
  }
  if (stats.merged) scene.add(holder);
  stats.saved = stats.removed - stats.merged;
  scene.userData.staticMerge = stats;
  return stats;
}
