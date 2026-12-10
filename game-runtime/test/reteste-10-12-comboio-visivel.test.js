// Reteste 10-12 — COMBOIO VISÍVEL em 3D (o visual que faltava).
//
// Dois retestes de navegador (14:08 e 19:57, 10-12) provaram o mesmo: o
// comboio funcionava na lógica (paradas, escudo, evento, desembarque a pé)
// mas os 5 caminhões em coluna, os jogadores na carroceria e a câmera na
// carroceria NUNCA foram vistos em 3D — primeiro quadro preto, depois um
// close de parede ripada. A investigação (sonda Node com a ConvoyRide
// real, seed do reteste) achou DUAS causas, ambas aqui travadas em teste:
//
//   1. CÂMERA — a câmera cinema ficava DENTRO da caçamba do caminhão 0
//      olhando 30 m à frente: o raio central batia na cabine a 4,4 m e os
//      caminhões 1–4 ficavam ATRÁS da câmera (NDC z > 1, fora do frustum).
//      A câmera agora é uma perseguição (chase) atrás da coluna, olhando
//      o caminhão 2 — os 5 caminhões + passageiros entram no quadro.
//   2. TERRENO — a coluna rígida de 88 m sentava em y=0, mas a rota P0 sai
//      da zona plana: no seed do reteste os caminhões 2–4 ficavam 4,4–6,3 m
//      ABAIXO do terreno no início da viagem (invisíveis mesmo com a
//      câmera certa). O grupo agora acompanha o relevo (elevação do líder
//      + pitch pela rampa líder→cauda). O líder senta EXATO no chão; a
//      cauda segue a rampa — o resíduo (duna no meio da coluna) fica
//      limitado e some quando o comboio entra na zona plana (k ≥ 0,5).
//
// O carimbo BUILD do painel GFX NÃO é tocado aqui: o bundle ao vivo
// (main-CzRhyjaP.js) já contém "89f0faa" — o reteste leu o texto estático
// `dev` do HTML antes do sync() do JS. Não há bug no painel.
import test from 'node:test';
import assert from 'node:assert/strict';

import * as THREE from 'three';
import { ConvoyRide } from '../src/game3d/convoyRide3d.js';
import { convoyRoute, seedHashOf, convoyPoseAt } from '../src/shared/zuConvoy.js';
import { terrainHeightAt } from '../src/game3d/terrain3d.js';
import { ZU_CONVOY } from '../src/shared/zuConvoy.js';

const SEED = 'CIGKV-3D-01'; // seed dos dois retestes de navegador do 10-12
const FLOOR_Y = ZU_CONVOY.BED_FLOOR_Y; // 1,35 — piso da carroceria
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
// Altura do piso do caminhão t (local y=0) acima do terreno sob ele.
// Negativo = afundado; 0 = sentado no chão.
const truckGroundClearance = (ride, scene, worldId, t) => {
  const w = groupPoint(ride, scene, TRUCK_CX(t), 0, 0);
  return w.y - terrainHeightAt(w.x, w.z, worldId);
};

const dispose = (ride) => { ride?.dispose(); };

// ---------- 1. a câmera cinema vê os 5 caminhões (causa 1) ----------

for (const worldId of ['Arukheea', 'Ckesalth']) {
  test(`visível: câmera cinema em rota vê os 5 caminhões em ${worldId} (seed do reteste)`, () => {
    const { scene, ride } = makeRide(worldId);
    try {
      const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
      for (const tSec of [0, 2, 5, 10, 15]) {
        stepTo(ride, tSec);
        scene.updateMatrixWorld(true);
        ride.cameraPose(cam); // cinema (default)
        cam.updateMatrixWorld(true);
        // Na janela (portas, t ≥ 8 s) a câmera vai PARA A MURETA por
        // desenho (corredor do salto, como a porta do trem) — os caminhões
        // saem do quadro; o check de enquadramento vale em embarque/em_rota.
        const inMureta = ride.phase === 'portas';
        if (!inMureta) {
          for (let t = 0; t < 5; t++) {
            // centro do caminhão t, no MUNDO (pós lift+pitch)
            const ctr = groupPoint(ride, scene, TRUCK_CX(t), 1.5, 0);
            const n = ndcOf(cam, ctr);
            assert.ok(n.in, `${worldId} t=${tSec}s caminhão ${t} fora do quadro (NDC ${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)})`);
            // cabeça de passageiro do caminhão t (lugar 0 da fileira): acima da mureta
            const head = groupPoint(ride, scene, TRUCK_CX(t) - 1.2, 2.5, 0.81);
            const nh = ndcOf(cam, head);
            assert.ok(nh.in, `${worldId} t=${tSec}s cabeça do caminhão ${t} fora do quadro`);
          }
          // o raio central NÃO bate numa cabine a 4,4 m (o defeito antigo):
          // a vista é aberta — o primeiro obstáculo está a > 12 m (a coluna).
          const ray = new THREE.Raycaster();
          ray.setFromCamera(new THREE.Vector2(0, 0), cam);
          const hits = ray.intersectObjects(ride.group.children, true);
          if (hits.length) {
            assert.ok(hits[0].distance > 12, `${worldId} t=${tSec}s centro do quadro obstruído a ${hits[0].distance.toFixed(1)} m (cabine na cara, como no reteste)`);
          }
        } else {
          // na janela a câmera fica colada à mureta do caminhão 0
          const bed = groupPoint(ride, scene, -0.5, FLOOR_Y + 1.5, 1.45);
          assert.ok(cam.position.distanceTo(bed) < 3, `${worldId} t=${tSec}s câmera da mureta longe da carroceria (${cam.position.distanceTo(bed).toFixed(1)} m)`);
        }
        // a câmera voa acima do terreno (nunca enterrada): no chase, 9 m
        // acima do terreno no ponto da câmera; na mureta, na altura da
        // carroceria (2,85 m) — nunca abaixo do solo.
        const camTerr = terrainHeightAt(cam.position.x, cam.position.z, worldId);
        const minH = inMureta ? 1 : 3;
        assert.ok(cam.position.y - camTerr >= minH, `${worldId} t=${tSec}s câmera a ${(cam.position.y - camTerr).toFixed(1)} m do terreno`);
      }
    } finally {
      dispose(ride);
    }
  });
}

// ---------- 2. a coluna acompanha o relevo (causa 2) ----------

for (const worldId of ['Arukheea', 'Ckesalth']) {
  test(`visível: nenhum caminhão afunda no terreno em ${worldId} (seed do reteste)`, () => {
    const { scene, ride } = makeRide(worldId);
    try {
      for (const tSec of [0, 2, 5, 8, 12, 15]) {
        stepTo(ride, tSec);
        // o LÍDER senta EXATO no chão (a âncora visual da coluna)
        const lead = truckGroundClearance(ride, scene, worldId, 0);
        assert.ok(Math.abs(lead) < 0.05, `${worldId} t=${tSec}s líder a ${lead.toFixed(2)} m do chão (deveria ser 0)`);
        // a cauda segue a rampa: no início da viagem uma duna no meio da
        // coluna ainda a cobre em parte (resíduo medido: −2,47 m em
        // Arukheea, −1,61 m em Ckesalth no seed do reteste); a partir de
        // k ≥ 0,5 (t=8 s) a coluna está na zona plana e o resíduo some.
        const tail = truckGroundClearance(ride, scene, worldId, 4);
        const bound = tSec >= 8 ? -0.5 : -2.6;
        assert.ok(tail >= bound, `${worldId} t=${tSec}s cauda a ${tail.toFixed(2)} m do chão (limite ${bound} m)`);
        for (let t = 1; t < 4; t++) {
          const c = truckGroundClearance(ride, scene, worldId, t);
          assert.ok(c >= -2.6, `${worldId} t=${tSec}s caminhão ${t} a ${c.toFixed(2)} m do chão`);
        }
      }
      // o contrato da SSOT sobrevive ao lift: x/z do grupo = pose pura
      // (comparado no instante atual, após o loop — 15 s)
      const pose = convoyPoseAt(ride.elapsedMs, ride.route);
      assert.ok(Math.abs(ride.group.position.x - pose.x) < 1e-9 && Math.abs(ride.group.position.z - pose.z) < 1e-9,
        'pose x/z do grupo segue a SSOT (só o y acompanha o relevo)');
    } finally {
      dispose(ride);
    }
  });
}

// ---------- 3. quadro 0 já correto (sem grupo na origem) ----------

test('visível: o grupo nasce na pose P0, sobre o terreno (sem frame na origem)', () => {
  const { scene, ride, route } = makeRide('Arukheea');
  try {
    // SEM nenhum update(): antes do fix o grupo nascia em (0,0,0) e só ia
    // para o P0 no primeiro update — um frame com o comboio no lugar errado.
    assert.ok(Math.abs(ride.group.position.x - route.x0) < 1e-9 && Math.abs(ride.group.position.z - route.z0) < 1e-9,
      `grupo nasce em P0 (${route.x0},${route.z0}), não na origem`);
    const terr = terrainHeightAt(route.x0, route.z0, 'Arukheea');
    assert.ok(Math.abs(ride.group.position.y - terr) < 1e-9, 'grupo nasce sobre o terreno');
    const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
    ride.cameraPose(cam);
    cam.updateMatrixWorld(true);
    for (let t = 0; t < 5; t++) {
      const ctr = groupPoint(ride, scene, TRUCK_CX(t), 1.5, 0);
      assert.ok(ndcOf(cam, ctr).in, `quadro 0: caminhão ${t} fora do quadro`);
    }
  } finally {
    dispose(ride);
  }
});

// ---------- 4. POV interior continua dentro da carroceria ----------

test('visível: POV interior (X) fica dentro da carroceria, acima do piso', () => {
  const { scene, ride } = makeRide('Ckesalth');
  try {
    const cam = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);
    for (const tSec of [0, 5, 10]) {
      stepTo(ride, tSec);
      ride.cameraPose(cam, 'interior');
      cam.updateMatrixWorld(true);
      // piso da carroceria do caminhão 0 no MUNDO (lugar do jogador)
      const floor = groupPoint(ride, scene, -1.2, ZU_CONVOY.BED_FLOOR_Y, 0.81);
      assert.ok(cam.position.y > floor.y + 0.5, `t=${tSec}s olho interior (${cam.position.y.toFixed(2)}) abaixo do piso (${floor.y.toFixed(2)})`);
      const camTerr = terrainHeightAt(cam.position.x, cam.position.z, 'Ckesalth');
      assert.ok(cam.position.y - camTerr >= 1, `t=${tSec}s olho interior enterrado no terreno`);
    }
  } finally {
    dispose(ride);
  }
});

// ---------- 5. varredura de seeds: coluna visível em qualquer ângulo ----------

test('visível: varredura de 24 ângulos de rota — coluna em quadro e sem afundar', () => {
  for (const worldId of ['Arukheea', 'Ckesalth']) {
    for (let angle = 0; angle < 360; angle += 30) {
      const { scene, ride } = makeRide(worldId, angle);
      try {
        stepTo(ride, 5);
        const cam = new THREE.PerspectiveCamera(62, 1.0, 0.1, 1200); // aspecto 1:1 = pior caso horizontal
        ride.cameraPose(cam);
        cam.updateMatrixWorld(true);
        for (let t = 0; t < 5; t++) {
          const ctr = groupPoint(ride, scene, TRUCK_CX(t), 1.5, 0);
          const n = ndcOf(cam, ctr);
          assert.ok(n.in, `${worldId} ângulo ${angle}° caminhão ${t} fora do quadro (NDC ${n.x.toFixed(2)},${n.y.toFixed(2)})`);
        }
        // pior caso medido no sweep: cauda até −4,1 m em t=0 (duna alta no
        // meio da coluna); em t=5 s o limite é −3,0 m — nada some por
        // inteiro (antes do fix: até −6,3 m, caminhão inteiro enterrado).
        const tail = truckGroundClearance(ride, scene, worldId, 4);
        assert.ok(tail >= -3.0, `${worldId} ângulo ${angle}° cauda a ${tail.toFixed(2)} m do chão em t=5 s`);
      } finally {
        dispose(ride);
      }
    }
  }
});
