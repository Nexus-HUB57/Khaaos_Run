// Khaaos Run — Vale + Mirante do CIGKV, F1 (estrutura mínima).
//
// O relevo jogável vive em valeMirantePlan.valeHeightAt (altura única:
// patch de terreno em terrain3d + suporte da sim). Aqui entra só a
// estrutura que o desenho pede no alto: parapeito baixo de sacos no
// arco Norte/Oeste (cobertura parcial e exposta, entradas Sul/Leste
// abertas) e mastro + placa-bandeira com o logo oficial do KR no topo
// (+15 m, face sul p/ o spawn). Colliders derivados do MESMO plano em
// colliders3d (hero:valeParapet/valeFlagPole/valeFlag) — visual e
// colisão por construção, sem parede invisível.
//
// Orçamento (financiamento declarado em VALE_F1_PLAN.financing):
// família fundida = 2 draws (parapeito+mastro cor por vértice,
// placa KR), ≤800 tris, 0 PointLight, textura só a da bandeira
// oficial já existente (256×160 compartilhada).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VALE_MIRANTE_PLAN as P, VALE_F1_PLAN as F, valeParapetSegments } from './valeMirantePlan.js';
import { krFlagMaterial } from './krLogoFlag3d.js';

function box(w, h, d, x, y, z, rotY = 0, color = '#ffffff') {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4()
    .makeRotationY(rotY)
    .setPosition(x, y, z);
  g.applyMatrix4(m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export function buildValeMirante(scenario) {
  if (scenario.id !== 'CIGKV') return null;
  const group = new THREE.Group();
  group.name = 'vale-mirante';

  // Parapeito de sacos: 2 fiadas fundidas por segmento do plano puro.
  const bagGeos = [];
  for (const seg of valeParapetSegments()) {
    const baseY = P.mirante.y;
    bagGeos.push(box(seg.len, F.parapet.height * 0.55, F.parapet.depth,
      seg.x, baseY + F.parapet.height * 0.275, seg.z, seg.rot, '#6d5b3a'));
    bagGeos.push(box(seg.len * 0.96, F.parapet.height * 0.45, F.parapet.depth * 0.82,
      seg.x, baseY + F.parapet.height * 0.775, seg.z, seg.rot, '#7a6844'));
  }

  // Mastro + base de concreto + travessas da placa (metal enferrujado).
  const metalGeos = [
    box(1.6, 0.5, 1.6, P.flag.x, P.flag.baseY + 0.25, P.flag.z, 0, '#8a8578'),
    box(F.flagBoard.poleR * 2, P.flag.topY - P.flag.baseY, F.flagBoard.poleR * 2,
      P.flag.x, (P.flag.baseY + P.flag.topY) / 2, P.flag.z, 0, '#5a4a3c'),
    box(F.flagBoard.w + 0.3, 0.14, 0.14, P.flag.x, F.flagBoard.centerY + F.flagBoard.h / 2, P.flag.z, 0, '#5a4a3c'),
    box(F.flagBoard.w + 0.3, 0.14, 0.14, P.flag.x, F.flagBoard.centerY - F.flagBoard.h / 2, P.flag.z, 0, '#5a4a3c'),
  ];
  // Parapeito + mastro fundidos com cor por vértice = 1 draw (o gate
  // F2 de draws no centro não financia material separado).
  const metal = new THREE.Mesh(
    mergeGeometries([...bagGeos, ...metalGeos], false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.1 }),
  );
  metal.name = 'vale-parapet';
  metal.castShadow = true; metal.receiveShadow = true;
  group.add(metal);

  // Placa-bandeira KR: plano DoubleSide com o material oficial (verso
  // sem espelhar, gramática do krLogoFlag3d), face sul p/ o spawn.
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(F.flagBoard.w, F.flagBoard.h),
    krFlagMaterial(),
  );
  board.name = 'vale-flag-board';
  board.position.set(P.flag.x, F.flagBoard.centerY, P.flag.z + 0.12);
  board.castShadow = true;
  group.add(board);

  return group;
}
