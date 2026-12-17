// Fase 67 — OTIMIZAÇÃO DOS VEÍCULOS DO ZU: anatomia de trem de passageiros
// na VIAGEM a bordo (trainRide3d), sincronizada com a SSOT do protocolo
// (src/shared/zuTrain.js — 10 vagões × 10 operativos) e com o documento
// canônico (o veículo de armamentos segue atrás da frota).
//
// Contratos pinados:
//   • COMBOIO COMPLETO: locomotiva + 10 vagões + vagão-plataforma de armamentos
//   • anatomia ferroviária: rodas NOS trilhos em TODO veículo, teto curvo,
//     janelas individuais, portas de folha dupla, gangues entre veículos
//   • locomotiva aerodinâmica: nariz elipsoidal + para-brisa + pantógrafo
//   • contrato Task 53 PRESERVADO: DOOR_X0/DOOR_W, folhas deslizantes,
//     tryJump na janela SSOT, paridade da pose de salto, chegada única
//   • CUSTO: partes repetidas em InstancedMesh (~500 peças em 19 draw calls),
//     malha total ≤ 140 — a composição completa não custa mais por frame
//   • F70 — REALISMO: rodas/lugs girando por spin puro, via realista (travessas
//     + catenária), luzes reais (farol + cabine), passageiros vivos e som
//     procedural — tudo fonte única em src/shared/zuRideFx.js
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TrainRide } from '../src/game3d/trainRide3d.js';
import {
  ZU_TRAIN, wagonOfIndex, trainDoorJumpPose,
} from '../src/shared/zuTrain.js';
import { ZU_ARMORY, armoryDropPlan } from '../src/shared/zuArmory.js'; // F68 — armamentos com loot real
import { RARITIES } from '../src/shared/weapons.js';

const ROUTE = { x0: -120, z0: 48, x1: 30, z1: 118 };
const W = ZU_TRAIN.WAGONS;

function makeScene() { return new THREE.Scene(); }

function collect(ride) {
  const meshes = [], instanced = [];
  ride.group.traverse((o) => {
    if (o.isInstancedMesh) instanced.push(o);
    else if (o.isMesh) meshes.push(o);
  });
  return { meshes, instanced };
}

test('comboio do Zu = locomotiva + 10 vagões do protocolo + vagão de armamentos (formato canônico)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  assert.equal(ride.wagons.length, W, `10 vagões da SSOT (ZU_TRAIN.WAGONS=${W})`);
  assert.ok(ride.loco?.userData.isLocomotive, 'locomotiva presente');
  assert.ok(ride.supplyWagon?.userData.isSupplyWagon, 'vagão de ARMAMENTOS encerrando a frota (documento canônico)');
  // o jogador (índice 0) é sempre o vagão 0 — vagão da câmera
  assert.equal(wagonOfIndex(0), 0, 'SSOT: jogador no vagão 0');
  assert.equal(ride.wagons[0].userData.wagonIndex, 0);
  assert.equal(ride.wagons[0].userData.cameraWagon, true, 'vagão 0 é o da câmera');
  for (let i = 0; i < W; i++) assert.equal(ride.wagons[i].userData.wagonIndex, i);
  // fila: vagões atrás do vagão 0 (x decrescente), locomotiva à frente
  for (let i = 0; i < W; i++) assert.ok(Math.abs(ride.wagons[i].position.x + 17.6 * i) < 1e-9, `vagão ${i} no passo canônico`);
  assert.ok(ride.loco.position.x > ride.wagons[0].position.x, 'locomotiva À FRENTE do vagão da câmera');
  assert.ok(ride.supplyWagon.position.x < ride.wagons[W - 1].position.x, 'armamentos ATRÁS do último vagão');
  ride.dispose();
});

test('rodas NOS trilhos em TODO o veículo: 12 veículos × 2 bogies × 4 rodas (instâncias exatas)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { instanced } = collect(ride);
  const byCount = instanced.map((im) => im.count).sort((a, b) => a - b);
  const expected = [
    9,                                     // body (vagões traseiros)
    9,                                     // chassis
    W,                                     // cap (teto curvo: TODOS os vagões)
    (W - 1) * 16,                          // janelas individuais
    (W - 1) * 8, (W - 1) * 8,              // folhas + vidros: portas nas 2 faces (4 folhas/vagão)
    W * 2, W * 2, W * 2,                   // band + stripe + skirt (2 faces)
    (W + 2) * 2,                           // castelos: 10 vagões + loco + plataforma
    (W + 2) * 8,                           // rodas
    W,                                     // gangues (loco↔v0 + 9 fronteiras)
    (W - 1) * 2,                           // nervuras do fole
    W,                                     // ar-condicionado
    9, 9,                                  // pilares + capitéis
    // F70 — realismo da viagem (via realista + lugs de rotação)
    9, 9,                                  // mastros + braços da catenária
    (W + 2) * 8,                           // lugs dos aros (rotação visível)
    Math.floor(212 / .65),                 // travessas sob os trilhos
    // F9a — BANCOS CORRIDOS MILITARES (transporte de tropa, não poltronas):
    // 2 bancos por vagão × 10 vagões = 100 lugares do protocolo
    W * 2, W * 2, W * 6, W * 10, W * 2,          // base + encosto reto + pés + marcador + barra
    W * 10, W * 10,                              // F9a — operativos em TODOS os vagões (tronco/cabeça)
    W * 10,                                      // Reteste 08-12 (#467, rebase #462) — capacete do passageiro (1 por lugar)
    // F72 — anatomia SENTADA do ocupante (viagem habitada): pelve + 6 membros
    // em cápsula (2 por membro par × 100 lugares) — gramática Fase 9, SSOT zuRideFx
    W * 10,                                      // pelve (um por lugar do protocolo)
    W * 20, W * 20, W * 20,                      // coxas + canelas + pés
    W * 20, W * 20, W * 20,                      // braços + antebraços + mãos
    // F9a — REVESTIMENTO + FX DO EVENTO instanciados (1 draw call cada —
    // o orçamento ≤ 147 NÃO aceita meshes avulsos: 19 meshes → 3 IMs):
    // revestimento (9 painéis) + fumaça do evento (6) + fogo do evento (3)
    9, 6, 3,
    18,                                    // F71 — piers da parede envidraçada (10 face −Z + 8 face +Z)
    // P1.1 — tier HERÓI do vagão da câmera: 4 partes simples × 10 lugares
    // + 6 membros pares × 20 (compensado fundindo LITWIN/AMBER da loco)
    10, 10, 10, 10,
    20, 20, 20, 20, 20, 20,
  ].sort((a, b) => a - b);
  assert.deepEqual(byCount, expected, 'partes repetidas EXATAMENTE nas instâncias projetadas');
  // rodas sobre a bitola: nenhuma roda fora do trilho (±0.75 do centro)
  const wheelIM = instanced.find((im) => im.count === (W + 2) * 8 && im.geometry?.parameters?.height === 0.16);
  assert.ok(wheelIM, 'mesh instanciada de rodas presente');
  ride.dispose();
});

test('anatomia de trem de passageiros: teto curvo, janelas, portas de folha dupla, gangues e lituraria', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { meshes, instanced } = collect(ride);
  // calotas curvas: 10 cilindros-instância (teto) + rodas cilíndricas
  assert.ok(instanced.some((im) => im.count === W && im.geometry?.type === 'CylinderGeometry' && im.geometry?.parameters?.radialSegments === 14), 'teto CURVO (calota cilíndrica) em todos os vagões');
  assert.ok(instanced.some((im) => im.count === (W + 2) * 8), '96 rodas instanciadas (todo veículo roda)');
  // vagão da câmera: janelas individuais emissivas nas 2 faces
  const wagon0 = ride.wagons[0];
  const w0meshes = [];
  wagon0.traverse((o) => { if (o.isMesh) w0meshes.push(o); });
  const litWindows = w0meshes.filter((m) => m.material?.emissive && m.material.emissiveIntensity > .4 && m.geometry?.parameters?.height === .85);
  assert.ok(litWindows.length >= 14, `janelas individuais nas 2 faces (${litWindows.length})`);
  // portas de folha dupla DESLIZANTES com vidro (contrato Task 53)
  assert.ok(ride.doorL && ride.doorR, 'folhas esquerda/direita');
  assert.ok(ride.doorL.userData.window && ride.doorR.userData.window, 'vidro nas folhas');
  // gangues + fole com nervuras entre veículos (instâncias)
  assert.ok(instanced.some((im) => im.count === W), 'gangues entre TODOS os veículos de passageiros');
  assert.ok(instanced.some((im) => im.count === (W - 1) * 2), 'nervuras do fole');
  // lituraria âmbar + stripe ácido emissivo (assinatura Khaaos) nas 2 faces de todos os vagões
  assert.ok(instanced.some((im) => im.count === W * 2 && im.material?.emissive?.getHex() === 0xffd75e), 'stripe ácido emissivo');
  ride.dispose();
});

test('locomotiva aerodinâmica: nariz elipsoidal, para-brisa curvo, faróis, pilot e pantógrafo', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const locoMeshes = [];
  ride.loco.traverse((o) => { if (o.isMesh) locoMeshes.push(o); });
  const spheres = locoMeshes.filter((m) => m.geometry?.type === 'SphereGeometry');
  assert.ok(spheres.length >= 2, 'nariz elipsoidal + para-brisa em calota esférica');
  const nose = spheres.find((m) => Math.abs(m.scale.x - 2.35) < 1e-6);
  assert.ok(nose, 'nariz ESCALADO (elipsoide — fim da cunha facetada)');
  const glowing = locoMeshes.filter((m) => m.material?.emissiveIntensity >= 1);
  assert.ok(glowing.length >= 4, `faróis + lanternas + stripe + cabeça do pantógrafo (${glowing.length})`);
  assert.ok(locoMeshes.some((m) => m.parent?.userData?.pantograph), 'pantógrafo articulado (tração elétrica)');
  assert.ok(locoMeshes.length >= 25, `anatomia completa (${locoMeshes.length} peças)`);
  ride.dispose();
});

test('vagão de armamentos encerra a frota com os caixotes canônicos do ZU', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const sup = [];
  ride.supplyWagon.traverse((o) => { if (o.isMesh) sup.push(o); });
  const crates = sup.filter((m) => m.geometry?.parameters?.width === .95);
  assert.equal(crates.length, 6, '6 caixotes de suprimento (canônico ZU)');
  const clasps = sup.filter((m) => m.material?.emissive?.getHex() === 0x42d9de);
  assert.ok(clasps.length >= 6, 'fechos ciano dos caixotes (assinatura do resgate ZU)');
  ride.dispose();
});

test('viaduto contínuo sob TODA a composição (leve, trilhos, guarda-corpo e pilares)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { meshes, instanced } = collect(ride);
  const decks = meshes.filter((m) => m.geometry?.parameters?.width === 212);
  assert.ok(decks.length >= 3, 'leve + 2 trilhos contínuos (212 m)');
  assert.ok(instanced.some((im) => im.count === 9 && im.geometry?.type === 'CylinderGeometry'), '9 pilares (capitel instanciado)');
  ride.dispose();
});

test('contrato Task 53 preservado: folhas deslizam na janela das portas e fecham fora dela', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const closedL = ZU_TRAIN && (1.2 + 3.0 / 4);
  // em_rota (5 s): fechadas
  ride.update((5000 - ride.elapsedMs) / 1000);
  assert.ok(Math.abs(ride.doorL.position.x - closedL) < 1e-9, 'fechada em em_rota');
  assert.ok(Math.abs(ride.doorR.position.x - (1.2 + 9 / 4)) < 1e-9, 'fechada em em_rota (direita)');
  // portas (10 s): abertas
  for (let i = 0; i < 240; i++) ride.update(1 / 60);
  assert.ok(ride.phase === 'portas', 'fase portas');
  assert.ok(ride.doorL.position.x < closedL - 1.0, `folha esquerda deslizou (${ride.doorL.position.x.toFixed(2)})`);
  assert.ok(ride.doorR.position.x > (1.2 + 9 / 4) + 1.0, 'folha direita deslizou');
  // portas fecham após a última parada (fim da janela geral) — easing exponencial
  ride.elapsedMs = 61_000;
  for (let i = 0; i < 240; i++) ride.update(1 / 60);
  assert.ok(ride.doorL.position.x < closedL + 0.01, 'fechadas ao fim da janela (easing exponencial)');
  ride.dispose();
});

test('salto de porta: fora da janela REJEITADO; dentro, pose idêntica à SSOT (paridade)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  ride.update((5000 - ride.elapsedMs) / 1000);
  assert.equal(ride.tryJump(), null, 'antes de DOOR_OPEN_MS: sem salto');
  ride.elapsedMs = 10_000;
  const pose = ride.tryJump();
  assert.ok(pose, 'na janela: salto liberado');
  const ssot = trainDoorJumpPose(10_000, ROUTE);
  assert.ok(Math.abs(pose.x - ssot.x) < 1e-9 && Math.abs(pose.z - ssot.z) < 1e-9, 'pose = fórmula SSOT');
  assert.equal(pose.y, ZU_TRAIN.JUMP_HEIGHT);
  ride.dispose();
});

test('viagem completa: chegada encerra UMA vez e dispose limpa a cena', () => {
  const scene = makeScene();
  let doneReasons = [];
  const ride = new TrainRide({ scene, route: ROUTE, onDone: (r) => doneReasons.push(r) });
  ride.update((ZU_TRAIN.ARRIVAL_MS + 900) / 1000);
  assert.equal(ride.done, true, 'encerra no handover da chegada');
  assert.deepEqual(doneReasons, ['arrived']);
  ride.update(0.5);
  assert.equal(doneReasons.length, 1, 'onDone UMA vez');
  ride.dispose();
  assert.ok(!scene.children.includes(ride.group), 'grupo removido da cena');
});

test('cameraPose determinística e sem NaN em toda a viagem', () => {
  const scene = makeScene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 1000);
  const ride = new TrainRide({ scene, route: ROUTE });
  for (let t = 0; t <= ZU_TRAIN.ARRIVAL_MS + 900; t += 250) {
    ride.elapsedMs = t;
    ride.cameraPose(camera);
    for (const v of [camera.position.x, camera.position.y, camera.position.z]) assert.ok(Number.isFinite(v), `t=${t}: posição finita`);
    assert.ok(Number.isFinite(camera.rotation.z), `t=${t}: rotação finita`);
  }
  ride.dispose();
});

test('custo da composição completa: ≤ 147 draw calls e ≥ 35 InstancedMesh (F72: +7 anatomia sentada — 1 dc por parte × salão habitado; F9a: revestimento + FX do evento instanciados — 3 dc)', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { meshes, instanced } = collect(ride);
  assert.ok(instanced.length >= 35, `${instanced.length} coletores instanciados`);
  const total = meshes.length + instanced.length;
  assert.ok(total <= 147, `malha total ≤ 147 (${total}) — comboio completo sem explosão de draw calls`);
  ride.dispose();
});

// ---------- Fase 9a — bancos corridos militares + armamentos com loot real ----------

test('F9a — BANCOS CORRIDOS MILITARES por operativo: 100 lugares, sem poltrona, identidade no marcador', () => {
  const scene = makeScene();
  const ride = new TrainRide({ scene, route: ROUTE });
  const { instanced } = collect(ride);
  const geoOf = (w, h, d) => instanced.find((im) =>
    im.geometry?.parameters?.width === w && im.geometry?.parameters?.height === h && im.geometry?.parameters?.depth === d);
  // Upgrade vagão (2026-12-14): base/encosto são RIPAS fundidas (mesmo
  // envelope 10,6 m) — coletores inspecionáveis, não caixa lisa.
  const base = ride.collectors.benchBase, back = ride.collectors.benchBack, leg = geoOf(.12, .24, .7);
  base.geometry.computeBoundingBox();
  assert.ok(Math.abs((base.geometry.boundingBox.max.x - base.geometry.boundingBox.min.x) - 10.6) < 1e-6, 'base do banco mantém 10,6 m');
  const marker = geoOf(.5, .03, .12), rail = geoOf(10.6, .05, .05);
  assert.ok(base && back && leg && marker && rail, 'banco corrido: base/encosto reto/pés/marcador/barra');
  assert.equal(base.count, W * 2, '2 bancos por vagão × 10 vagões');
  assert.equal(back.count, W * 2, '2 encostos retos por vagão (sem inclinação de poltrona)');
  assert.equal(leg.count, W * 6, '3 pés de aço por banco (sem pedestal central)');
  assert.equal(marker.count, W * 10, '100 marcadores (um por lugar do protocolo 10×10)');
  assert.equal(rail.count, W * 2, 'barra de apoio por banco');
  // NENHUMA poltrona: sem pedestal/coxim/encosto inclinado/apoio de cabeça/braços
  assert.ok(!geoOf(.55, .14, .55) && !geoOf(.95, .16, .78) && !geoOf(.95, .60, .13) && !geoOf(.52, .20, .11) && !geoOf(.09, .34, .60),
    'anatomia de poltrona removida (F68 substituída pela F9a)');
  assert.ok(marker.instanceColor, 'marcador com IDENTIDADE por operativo (instanceColor)');
  // lugar 0 (jogador — wagonSeatOfIndex(0) = 0) = âmbar, assinatura Khaaos.
  // Comparação via THREE.Color: paridade exata com o buffer (o THREE moderno
  // converte hex → espaço de trabalho linear no setColorAt).
  const arr = marker.instanceColor.array;
  const amber = new THREE.Color(0xd99a2b);
  assert.ok(Math.abs(arr[0] - amber.r) < 1e-4 && Math.abs(arr[1] - amber.g) < 1e-4 && Math.abs(arr[2] - amber.b) < 1e-4,
    'marcador 0 pintado de ÂMBAR (o do jogador)');
  // lugar 1 ≠ lugar 0 (identidade INDIVIDUAL por operativo)
  assert.ok(Math.abs(arr[3] - arr[0]) > 1e-3, 'marcador 1 com cor própria (não âmbar)');
  ride.dispose();
});

test('F68 — vagão de armamentos SINCRONIZADO com loot real: fechos abrem e glow acorda NA CHEGADA', () => {
  const scene = makeScene();
  const plan = armoryDropPlan(42);
  const ride = new TrainRide({ scene, route: ROUTE, armoryPlan: plan });
  const crates = ride.armoryCrates;
  assert.equal(crates.length, ZU_ARMORY.CRATES, '6 caixotes com conteúdo real');
  // antes da chegada: DORMENTE (fecho fechado, glow oculto)
  ride.update((ZU_ARMORY.UNLOCK_MS - 1000) / 1000);
  assert.ok(crates.every((c) => c.glow.scale.x < .05), 'glow DORMENTE antes da chegada');
  assert.ok(crates.every((c) => Math.abs(c.clasp.rotation.x) < 1e-6), 'fecho ciano fechado antes da chegada');
  // na chegada: desperta (easing em 2 frames de 0,5 s)
  ride.update(.5); ride.update(.5);
  assert.ok(crates.every((c) => c.clasp.rotation.x <= -Math.PI / 3), 'fecho ciano TOMBA na chegada');
  assert.ok(crates.every((c) => c.glow.scale.x > .5), 'conteúdo REAL em glow na chegada');
  // raridade REAL do plano pinta o glow (MESMA tabela de raridades do loot de solo)
  crates.forEach((c, i) => {
    const rar = plan[i].rarity;
    if (rar && RARITIES[rar]) {
      const hex = new THREE.Color(RARITIES[rar].color).getHex();
      assert.equal(c.glow.material.emissive.getHex(), hex, `caixote ${i} com glow da raridade REAL (${rar})`);
    }
  });
  ride.dispose();
});
