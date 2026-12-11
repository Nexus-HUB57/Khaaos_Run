// Reteste 10-12 (21:09–21:19, navegador desktop) — TELA PRETA NA MURETA
// em Ckesalth.
//
// O fato: em Ckesalth, ~1 min após entrar no comboio, no momento "MURETA
// ABERTA", o viewport 3D ficou TOTALMENTE PRETO — só HUD, rádio e mira
// visíveis, sem deserto nem caminhões. A cena só voltou após o jogador
// pressionar Espaço para saltar. Em Arukheea isso NÃO aconteceu (transporte
// normal, comboio visível em chase). O primeiro quadro do transporte em
// Ckesalth NÃO foi preto — a tela preta apareceu no MEIO do transporte,
// no momento da mureta abrir.
//
// A causa (sonda Node com a ConvoyRide real, seed CIGKV-3D-01, rota real):
// na fase 'portas' (8–16 s) a câmera cinema ABANDONAVA a chase e ia PARA
// A MURETA — olho a 2,85 m olhando o corredor do salto — e o quadro virava
// SÓ CHÃO: o comboio inteiro saía do frustum (cabines a NDC x ≈ −1,6…−1,9),
// 96/144 raios da grade batiam no solo e 0/144 no comboio. Em Ckesalth
// esse chão é basalto escuro (#37322f, textures3d.js) sob o céu
// marrom-escuro (topo #241418) e a parede de fumaça tóxica quase preta
// (#100d09, opacidade .9) — o viewport lia como totalmente preto. Em
// Arukheea a mesma moldura ficava legível (areia pálida #cfc9b2 + céu
// cinza + parede teal) — por isso só Ckesalth apagou.
//
// Descartado com evidência (não chute):
//   • RELEVO — varredura de 360 ângulos de rota × janela 'portas': o olho
//     da mureta nunca fica a menos de 2,69 m do terreno (Ckesalth) — a
//     câmera nunca foi enterrada (a chase, que amostra o terreno no ponto
//     da câmera, já fazia isso certo; a mureta usava só o lift do líder).
//   • CONTEXT LOST — a cena voltava no salto (handover p/ a TPS), sem
//     restore: o renderer estava vivo; era a moldura, não o contexto.
//   • PAREDE DO ANEL — na mureta ela cobre 21–24/144 raios em Ckesalth e
//     21–46/144 em Arukheea (mais perto lá, 20 m): Arukheea ficou legível
//     com MAIS parede no quadro, então a parede não é a causa.
//   • POV INTERIOR (X) — medido: 30% céu + 30% terreno + 25% comboio no
//     quadro; não é preto total por geometria (o raio central bate num
//     passageiro a 1,43 m aos 8 s em Ckesalth — close de torso, mas não é
//     o achado deste reteste: a câmera estava em cinema, e a preta
//     coincidiu com a troca chase → mureta, não com o X).
//
// A correção: a câmera cinema NÃO troca mais de plano na janela — a chase
// fica até o salto (os 5 caminhões, os operativos e o corredor de pouso à
// direita seguem no quadro nas duas fases, nos dois mundos). O POV
// interior (X) não muda. Estes testes FALHAM no código original (mureta)
// e PASSAM no corrigido (chase até o salto).
import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { convoyRoute, seedHashOf } from '../src/shared/zuConvoy.js';
import { terrainHeightAt } from '../src/game3d/terrain3d.js';
import { ZU_CONVOY } from '../src/shared/zuConvoy.js';

const SEED = 'CIGKV-3D-01'; // seed do reteste de navegador do 10-12
const SPAWNS = { Ckesalth: { x: 125, z: -80 }, Arukheea: { x: -100, z: -60 } };
const TRUCK_CX = (t) => -(ZU_CONVOY.CONVOY_PITCH_M * t);

const makeRide = (worldId, seedHash = seedHashOf(SEED)) => {
  const scene = new THREE.Scene();
  const route = convoyRoute(SPAWNS[worldId], seedHash);
  const ride = new ConvoyRide({ scene, route, worldId, operativeCount: 13 });
  return { scene, ride, route };
};

const stepTo = (ride, tSec) => {
  const target = tSec * 1000;
  while (ride.elapsedMs < target) ride.update(0.05);
};

const ndcOf = (cam, v) => {
  const p = v.clone().project(cam);
  return { x: p.x, y: p.y, z: p.z, in: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1 && p.z > -1 };
};

// Posição MUNDO de um ponto local do grupo (pós lift+pitch).
const groupPoint = (ride, scene, lx, ly, lz) => {
  scene.updateMatrixWorld(true);
  return new THREE.Vector3(lx, ly, lz).applyMatrix4(ride.group.matrixWorld);
};

// Malha real do terreno (mesma geometria de buildTerrain — Plano 440×440
// deslocado por terrainHeightAt; material plano: p/ raycast basta a
// geometria). buildTerrain vive em textures3d.js (precisa de `document`),
// por isso a malha é reconstruída aqui sem o canvas.
const buildTerrainMesh = (worldId) => {
  const geo = new THREE.PlaneGeometry(440, 440, 96, 96);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeightAt(pos.getX(i), pos.getZ(i), worldId));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  m.name = 'terrain';
  return m;
};

// Parede do anel (createRingWall: cilindro r=170, h=34, centro (0,0)) e domo
// do céu (r=900) — geometria p/ raycast, sem o shader.
const buildRingWall = () => {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(170, 170, 34, 96, 1, true),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  m.position.set(0, 17, 0);
  m.name = 'ringWall';
  return m;
};
const buildSky = () => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 20),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide }),
  );
  m.name = 'sky';
  return m;
};

const dispose = (ride) => { ride?.dispose(); };

// ---------- 1. na janela, a câmera cinema mantém o comboio em quadro ----------
for (const worldId of ['Ckesalth', 'Arukheea']) {
  test(`mureta-preta: câmera cinema na janela (portas) mantém os 5 caminhões em quadro em ${worldId}`, () => {
    const { scene, ride } = makeRide(worldId);
    try {
      const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
      // A janela 'portas' é 8–16 s; aos 16 s a fase vira 'grace' (chase de
      // qualquer jeito). O defeito era 8–14 s.
      for (const tSec of [8, 10, 12, 14]) {
        stepTo(ride, tSec);
        assert.equal(ride.phase, 'portas', `${worldId} t=${tSec}s deveria estar em 'portas'`);
        scene.updateMatrixWorld(true);
        ride.cameraPose(cam); // cinema (default) — sem trocar p/ a mureta
        cam.updateMatrixWorld(true);
        for (let t = 0; t < 5; t++) {
          const ctr = groupPoint(ride, scene, TRUCK_CX(t), 1.5, 0);
          const n = ndcOf(cam, ctr);
          assert.ok(n.in, `${worldId} t=${tSec}s caminhão ${t} fora do quadro na janela (NDC ${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}) — a câmera foi p/ a mureta`);
          const head = groupPoint(ride, scene, TRUCK_CX(t) - 1.2, 2.5, 0.81);
          const nh = ndcOf(cam, head);
          assert.ok(nh.in, `${worldId} t=${tSec}s cabeça do caminhão ${t} fora do quadro na janela`);
        }
        // a vista é aberta — o primeiro obstáculo está a > 12 m (a coluna),
        // nunca uma parede/mureta colada na lente (o defeito antigo).
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(0, 0), cam);
        const hits = ray.intersectObjects(ride.group.children, true);
        if (hits.length) {
          assert.ok(hits[0].distance > 12, `${worldId} t=${tSec}s centro do quadro obstruído a ${hits[0].distance.toFixed(1)} m na janela`);
        }
      }
    } finally {
      dispose(ride);
    }
  });
}

// ---------- 2. o quadro da janela nunca é só chão ----------
for (const worldId of ['Ckesalth', 'Arukheea']) {
  test(`mureta-preta: o quadro da janela contém comboio + céu, nunca só chão, em ${worldId}`, () => {
    const { scene, ride } = makeRide(worldId);
    ride._dirtStrip.name = 'dirtStrip';
    const terrain = buildTerrainMesh(worldId);
    const wall = buildRingWall();
    const sky = buildSky();
    scene.add(terrain);
    scene.add(wall);
    scene.add(sky);
    try {
      const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      for (const tSec of [8, 12]) {
        stepTo(ride, tSec);
        ride.cameraPose(cam);
        cam.updateMatrixWorld(true);
        scene.updateMatrixWorld(true);
        const counts = {};
        for (let ix = 0; ix < 16; ix++) {
          for (let iy = 0; iy < 9; iy++) {
            ndc.set(-1 + (ix + 0.5) * (2 / 16), 1 - (iy + 0.5) * (2 / 9));
            ray.setFromCamera(ndc, cam);
            const hits = ray.intersectObjects(
              [ride.group, ride._dirtStrip, terrain, wall, sky], true,
            );
            const first = hits.length ? hits[0].object.name : 'nothing';
            const key = first === 'terrain' ? 'terrain' : first === 'ringWall' ? 'ringWall'
              : first === 'sky' ? 'sky' : first === 'dirtStrip' ? 'dirtStrip' : 'convoy';
            counts[key] = (counts[key] ?? 0) + 1;
          }
        }
        const total = 144;
        const convoyN = counts.convoy ?? 0;
        const terrainN = counts.terrain ?? 0;
        const skyN = counts.sky ?? 0;
        assert.ok(convoyN >= 1, `${worldId} t=${tSec}s quadro sem NENHUM raio no comboio (${JSON.stringify(counts)}) — a câmera foi p/ a mureta`);
        assert.ok(terrainN < 90, `${worldId} t=${tSec}s quadro é só chão (${terrainN}/${total} raios no terreno — o preto de Ckesalth)`);
        assert.ok(skyN >= 1, `${worldId} t=${tSec}s quadro sem céu (${JSON.stringify(counts)})`);
      }
    } finally {
      dispose(ride);
    }
  });
}
