// Khaaos Run — Task 53 — TREM OFICIAL DO ZU: viagem a bordo (visual + câmera).
//
// Protocolo canônico de entrada dos Rings (SSOT src/shared/zuTrain.js):
//   EMBARQUE → EM ROTA (portas fechadas) → PORTAS ABERTAS (salto opcional =
//   entrada oficial) → CHEGADA (desembarque) → grace de 15 s → COMBATE LIVRE.
//
// Esta classe é APENAS apresentação (câmera no vagão + portas deslizantes +
// operativos a bordo): nenhuma regra vive aqui — posições são a pose PURA
// compartilhada (trainPoseAt/trainDoorJumpPose) e as fases vêm da SSOT. O
// servidor/sim permanecem autoritativos; o salto sai por onJump() (offline:
// sim.doorJump; online: WS door_jump validado).
//
// Fase 67 — OTIMIZAÇÃO DOS VEÍCULOS DO ZU: o comboio da viagem ganha a MESMA
// anatomia de trem de passageiros da cinemática (Fase 34/Task 71 — fim do
// visual "quadrado/amador"):
//   • LOCOMOTIVA com nariz aerodinâmico (elipsoide + para-brisa curvo),
//     faróis duplos, lanternas de posição, pilot, pantógrafo articulado,
//     ar-condicionado, saias e bogies rodantes nos trilhos;
//   • VAGÃO DA CÂMERA com teto curvo (calota cilíndrica), janelas INDIVIDUAIS
//     nas 2 faces, portas de folha dupla deslizantes com vidro (contrato
//     Task 53 preservado: DOOR_X0/DOOR_W/lado +Z da SSOT), lituraria âmbar +
//     stripe ácido (assinatura Khaaos), interior com piso/teto/luzes/pas-
//     seros e os 10 LUGARES do protocolo (10 vagões × 10 operativos);
//   • COMBOIO COMPLETO: os 10 vagões do protocolo (ZU_TRAIN.WAGONS) atrás do
//     vagão da câmera + gangues (fole de borracha) entre veículos — olhando
//     pela porta o jogador VÊ o trem inteiro, não um vagão solto;
//   • VAGÃO-PLATAFORMA DE ARMAMENTOS encerrando a frota (documento canônico:
//     o veículo de suprimentos segue atrás do comboio) com os caixotes ZU;
//   • VIADUTO elevado contínuo (leve + trilhos + guarda-corpo + pilares com
//     capitel) sob TODA a composição;
//   • CUSTO POR FRAME O(1): o comboio inteiro é UM grupo movido pela pose
//     pura; as partes repetidas (carcaças, calotas, janelas, folhas, rodas,
//     castelos, gangues, luzes de teto, pilares…) vivem em InstancedMesh —
//     ~200 peças em ~17 draw calls, zero alocação por frame.
//
// Fase 68 — INTERIOR POR OPERATIVO + ARMAMENTOS COM LOOT REAL:
//   • ASSENTOS INDIVIDUAIS por operativo (protocolo 10×10): anatomia completa
//     de poltrona ferroviária (pedestal, coxim, encosto inclinado, apoio de
//     cabeça e braços) com a IDENTIDADE do operativo pintada no assento —
//     coxim/encosto na MESMA paleta do colete (assento 0 = âmbar, o do jogador);
//     fileiras frente a frente como num salão de passageiros real;
//   • VAGÃO DE ARMAMENTOS sincronizado com o CONTRATO REAL de loot (SSOT
//     src/shared/zuArmory.js): os 6 caixotes recebem o plano determinístico
//     do seed (armoryDropPlan) e DESPERTAM NA CHEGADA — fecho ciano tomba e o
//     conteúdo sobe em glow pela RARIDADE real do item (mesma tabela de
//     raridades do loot de solo); a autoridade desperta as instâncias
//     loot-zu-<crate> na plataforma (armoryActivate) no MESMO instante.
import * as THREE from 'three';
import { ZU_TRAIN, zuTrainPhase, doorWindowOpen, trainPoseAtInto, trainDoorJumpPose } from '../shared/zuTrain.js';
import { ZU_ARMORY } from '../shared/zuArmory.js';
import { RARITIES } from '../shared/weapons.js';

const FLOOR_Y = 4.2;          // piso do vagão no viaduto (m)
const EYE_Y = 1.5;            // altura do olhar dentro do vagão
const DOOR_X0 = 1.2, DOOR_W = 3.0; // vão da porta (local X, lado +Z = lateral SSOT)

// Fase 67 — geometria da composição (frame local: +X = sentido da rota).
const WAGON_LEN = 16, WAGON_GAP = 1.6;
const WAGON_PITCH = WAGON_LEN + WAGON_GAP;                 // 17.6 — passo entre vagões
const TRACK_Y = 3.0;                                       // topo do leve do viaduto
const WHEEL_R = 0.4;                                       // roda sobre o trilho
const WHEEL_GAUGE = 0.75;                                  // bitola (rodas NOS trilhos)
const BOGIE_Y = TRACK_Y + WHEEL_R + 0.15;                  // castelo do bogie
const WAGON_CX = (w) => -(WAGON_PITCH * w);                // centro do vagão w (0..9)
const GANGWAY_X = (w) => -(WAGON_LEN / 2 + WAGON_GAP / 2 + WAGON_PITCH * w); // fronteira w|w+1
const LOCO_X = WAGON_LEN / 2 + WAGON_GAP / 2 + 14 / 2;     // 15.8 — centro da locomotiva
const SUPPLY_X = -(WAGON_LEN / 2 + WAGON_GAP / 2 + WAGON_PITCH * (ZU_TRAIN.WAGONS - 1) + 14 / 2); // vagão de armamentos

// colunas de janelas individuais (ritmo simétrico em torno das portas ±2.7)
const WIN_XS = [-7.0, -6.0, -5.1, -0.6, 0.6, 5.1, 6.0, 7.0];

function mat(color, { metal = 0.55, rough = 0.55, emissive = null, emissiveIntensity = 0, opacity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough,
    emissive: emissive ?? color, emissiveIntensity,
    transparent: opacity < 1, opacity,
  });
}

export class TrainRide {
  constructor({ scene, route, startAt = 0, onJump = null, onDone = null, onPhase = null, armoryPlan = null } = {}) {
    this.scene = scene; this.route = route;
    // F68 — plano REAL dos caixotes do vagão de armamentos (paridade com a
    // autoridade: MESMO armoryDropPlan(seed) da SSOT zuArmory).
    this.armoryPlan = (Array.isArray(armoryPlan) && armoryPlan.length === ZU_ARMORY.CRATES) ? armoryPlan : null;
    this.armoryOpenT = 0; this.armoryCrates = [];
    const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
    const len = Math.hypot(dx, dz) || 1;
    this.routeFrame = Object.freeze({ dx, dz, len, ux: dx / len, uz: dz / len, rx: -dz / len, rz: dx / len, heading: -Math.atan2(dz, dx) });
    this.pose = { x: route.x0, z: route.z0, progress: 0 };
    this.cameraEye = new THREE.Vector3();
    this.cameraLook = new THREE.Vector3();
    this.elapsedMs = Math.max(0, Number(startAt) || 0) * 1000;
    this.onJump = onJump; this.onDone = onDone; this.onPhase = onPhase;
    this.done = false; this.phase = null; this.doorOpenT = 0; // 0 fechada → 1 aberta

    this.group = new THREE.Group();
    this.group.userData.noCamBlock = true; // a câmera própria não colide com o vagão
    this.#build();
    scene.add(this.group);
  }

  #build() {
    const g = this.group;

    // ---- materiais (assinatura Khaaos: aço inox + âmbar + glow ácido) ----
    const STEEL = mat(0x8f97a3, { metal: .82, rough: .34 });     // carcaça inox
    const DARK = mat(0x22262d, { metal: .5, rough: .62 });
    const AMBER = mat(0xd99a2b, { metal: .45, rough: .4, emissive: 0x5a3c08, emissiveIntensity: .5 });
    const GLOW = mat(0xffd75e, { metal: .2, rough: .3, emissive: 0xffd75e, emissiveIntensity: 1.3 });
    const LITWIN = mat(0xffcf7a, { metal: .1, rough: .3, emissive: 0xffcf7a, emissiveIntensity: 1.15 });
    const GLASS = mat(0x39606f, { metal: .55, rough: .14, emissive: 0x1c3a46, emissiveIntensity: .3, opacity: .35 });
    const RUBBER = mat(0x14161a, { metal: .05, rough: .95 });
    const CONCRETE = mat(0x4c4f56, { metal: .05, rough: .95 });
    const CRATE = mat(0x3d4436, { metal: .25, rough: .8 });
    const CLASP = mat(0x42d9de, { metal: .3, rough: .3, emissive: 0x42d9de, emissiveIntensity: 1.0 });
    const FLOOR_C = mat(0x3a3f49, { metal: .3, rough: .7 });
    const M = { STEEL, DARK, AMBER, GLOW, LITWIN, GLASS, RUBBER, CONCRETE, CRATE, CLASP, FLOOR_C };
    this._mats = M;

    // geometrias compartilhadas (peças repetidas → InstancedMesh)
    const geo = {
      body: new THREE.BoxGeometry(WAGON_LEN, 2.55, 3.4),
      cap: new THREE.CylinderGeometry(1.7, 1.7, WAGON_LEN + .1, 14),
      chassis: new THREE.BoxGeometry(WAGON_LEN - .4, .4, 2.6),
      win: new THREE.BoxGeometry(.9, .85, .07),
      leaf: new THREE.BoxGeometry(DOOR_W / 2 + .02, 2.05, .12),
      pane: new THREE.BoxGeometry(.55, .55, .04),
      band: new THREE.BoxGeometry(WAGON_LEN - .8, .16, .06),
      stripe: new THREE.BoxGeometry(WAGON_LEN - 1.8, .12, .06),
      skirt: new THREE.BoxGeometry(WAGON_LEN - 1.2, .5, .14),
      frame: new THREE.BoxGeometry(2.6, .5, 2.4),
      wheel: new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, .16, 12),
      gangway: new THREE.BoxGeometry(1.6, 1.5, 2.05),
      rib: new THREE.BoxGeometry(.16, 1.42, 2.18),
      ac: new THREE.BoxGeometry(2.0, .3, 1.8),
      vent: new THREE.BoxGeometry(.5, .16, .9),
      light: new THREE.BoxGeometry(6.5, .05, .42),
      // F68 — anatomia do ASSENTO INDIVIDUAL (poltrona ferroviária)
      seatPed: new THREE.BoxGeometry(.55, .14, .55),
      seatCush: new THREE.BoxGeometry(.95, .16, .78),
      seatBack: new THREE.BoxGeometry(.95, .60, .13),
      seatHeadR: new THREE.BoxGeometry(.52, .20, .11),
      seatArm: new THREE.BoxGeometry(.09, .34, .60),
      crateGlow: new THREE.BoxGeometry(.42, .42, .42),
      torso: new THREE.BoxGeometry(.52, .68, .34),
      head: new THREE.BoxGeometry(.26, .26, .26),
      pillar: new THREE.CylinderGeometry(.55, .8, TRACK_Y - .44, 10),
      pierCap: new THREE.BoxGeometry(2.4, .19, 3.6),
      rail: new THREE.BoxGeometry(212, .08, .12),
      deck: new THREE.BoxGeometry(212, .25, 5.2),
      barrier: new THREE.BoxGeometry(212, .22, .18),
    };
    this._geo = geo;

    // ---- coletores instanciados (1 draw call por tipo de peça) ----
    const bucket = {};
    const put = (name, count, geometry, material) => {
      const im = new THREE.InstancedMesh(geometry, material, count);
      im.count = 0;
      bucket[name] = im;
      g.add(im);
      return im;
    };
    const W = ZU_TRAIN.WAGONS;
    put('body', W - 1, geo.body, STEEL);                     // carcaça dos vagões traseiros
    put('chassis', W - 1, geo.chassis, DARK);
    put('cap', W, geo.cap, STEEL);
    put('win', (W - 1) * WIN_XS.length * 2, geo.win, LITWIN); // janelas dos vagões traseiros
    put('leaf', (W - 1) * 8, geo.leaf, AMBER);               // folhas estáticas: portas nas 2 faces (4/vagão)
    put('pane', (W - 1) * 8, geo.pane, GLASS);
    put('band', W * 2, geo.band, AMBER);                     // lituraria âmbar (2 faces)
    put('stripe', W * 2, geo.stripe, GLOW);                  // stripe ácido (assinatura)
    put('skirt', W * 2, geo.skirt, DARK);
    put('frame', (W + 2) * 2, geo.frame, DARK);              // castelos: vagões + locomotiva + plataforma
    put('wheel', (W + 2) * 8, geo.wheel, DARK);
    put('gangway', W, geo.gangway, RUBBER);                  // loco↔v0 + v_w↔v_w+1
    put('rib', (W - 1) * 2, geo.rib, STEEL);                 // nervuras do fole
    put('ac', W, geo.ac, DARK);
    put('pillar', 9, geo.pillar, CONCRETE);
    put('pierCap', 9, geo.pierCap, CONCRETE);
    // F68 — assentos INDIVIDUAIS por operativo (protocolo 10×10): anatomia
    // completa em vez de blocos; coxim/encosto ganham IDENTIDADE (cor do
    // colete do operativo daquele lugar) via instanceColor.
    put('seatPed', W, geo.seatPed, DARK);                    // pedestal (10)
    put('seatCush', W, geo.seatCush, FLOOR_C);               // coxim (10 — cor por operativo)
    put('seatBack', W, geo.seatBack, FLOOR_C);               // encosto (10 — cor por operativo)
    put('seatHeadR', W, geo.seatHeadR, DARK);                // apoio de cabeça (10)
    put('seatArm', W * 2, geo.seatArm, DARK);                // braços laterais (20)
    put('torso', W, geo.torso, STEEL);
    put('head', W, geo.head, STEEL);

    const dummy = new THREE.Object3D();
    const add = (name, x, y, z, { ry = 0, rx = 0, rz = 0 } = {}) => {
      const im = bucket[name];
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.updateMatrix();
      im.setMatrixAt(im.count++, dummy.matrix);
    };

    // ---- viaduto contínuo sob toda a composição (leve + trilhos + pilares) ----
    const deck = new THREE.Mesh(geo.deck, CONCRETE);
    deck.position.set((LOCO_X + 12 + SUPPLY_X - 8) / 2, TRACK_Y - .125, 0);
    g.add(deck);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(geo.rail, mat(0x565b63, { metal: .85, rough: .35 }));
      rail.position.set(deck.position.x, TRACK_Y + .04, side * WHEEL_GAUGE);
      g.add(rail);
      const barrier = new THREE.Mesh(geo.barrier, CONCRETE);
      barrier.position.set(deck.position.x, TRACK_Y + .11, side * 2.51);
      g.add(barrier);
    }
    for (let i = 0; i < 9; i++) {
      const px = 21 - i * 24;
      add('pillar', px, (TRACK_Y - .44) / 2, 0);   // 0 → base do deck (2.56)
      add('pierCap', px, TRACK_Y - .345, 0);       // capitel entre pilar e deck
    }

    // ---- bogies: castelo + 4 rodas sobre os trilhos (todo veículo roda) ----
    const addBogies = (cx) => {
      for (const bx of [cx - 4.5, cx + 4.5]) {
        add('frame', bx, BOGIE_Y, 0);
        for (const wx of [bx - .55, bx + .55]) for (const side of [-1, 1]) {
          dummy.position.set(wx, TRACK_Y + WHEEL_R, side * WHEEL_GAUGE);
          dummy.rotation.set(Math.PI / 2, 0, 0); // eixo → Z (rola no X)
          dummy.updateMatrix();
          bucket.wheel.setMatrixAt(bucket.wheel.count++, dummy.matrix);
        }
      }
    };

    // ---- vagões de passageiros: carcaça + calota + janelas + portas + lituraria ----
    const vestColors = [0x4a6b8a, 0x6b4a4a, 0x506b4a, 0x5a4a6b, 0x6b5f4a, 0x44596b, 0x6b6b4a];
    const skinColors = [0xd9a06b, 0x8a5a3b, 0xe8b98a];
    // comum a TODOS os vagões (incl. o da câmera): calota, AC, lituraria, stripe, saias
    const dressWagonCommon = (w) => {
      const cx = WAGON_CX(w);
      add('cap', cx, 6.75, 0, { rz: Math.PI / 2 }); // teto curvo (eixo ao longo do X)
      add('ac', cx - 1.4, 8.6, 0);             // ar-condicionado sobre a calota
      for (const side of [-1, 1]) {
        add('band', cx, 6.45, side * 1.71);
        add('stripe', cx, 4.72, side * 1.71);
        add('skirt', cx, 3.9, side * 1.55);
      }
    };
    // vagões TRASEIROS: janelas individuais + portas estáticas + bogies (peças instanciadas)
    const dressWagonTrailing = (w) => {
      const cx = WAGON_CX(w);
      add('body', cx, 5.475, 0);                // carcaça (4.2..6.75)
      add('chassis', cx, 3.95, 0);
      for (const side of [-1, 1]) {
        for (const wx of WIN_XS) add('win', cx + wx, 5.85, side * 1.71);
        for (const dx of [-2.7, 2.7]) {
          for (const leaf of [-.38, .38]) {
            add('leaf', cx + dx + leaf, 5.25, side * 1.76); // folha PROUNCIADA fora da carcaça
            add('pane', cx + dx + leaf, 5.85, side * 1.84);
          }
        }
      }
      addBogies(cx);
    };
    dressWagonCommon(0);                          // o vagão da câmera usa a mesma silhueta
    for (let w = 1; w < W; w++) { dressWagonCommon(w); dressWagonTrailing(w); }
    // gangues entre TODOS os veículos de passageiros (loco↔v0 + v_w↔v_w+1)
    add('gangway', LOCO_X - 7, 5.45, 0);
    for (let w = 0; w < W - 1; w++) {
      const gx = GANGWAY_X(w);
      add('gangway', gx, 5.45, 0);
      for (let i = 1; i <= 2; i++) add('rib', gx + (i - 1.5) * .5, 5.45, 0); // nervuras do fole
    }

    // ================= VAGÃO 0 — vagão da câmera (interior completo) =================
    const wagon0 = new THREE.Group();
    wagon0.userData.wagonIndex = 0;
    wagon0.userData.cameraWagon = true;
    wagon0.position.set(WAGON_CX(0), 0, 0);
    g.add(wagon0);
    const addM = (parent, geometry, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 } = {}) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
      m.castShadow = false; m.receiveShadow = false;
      parent.add(m);
      return m;
    };
    // piso + teto + anteparas
    addM(wagon0, new THREE.BoxGeometry(WAGON_LEN, .3, 3.4), FLOOR_C, { y: FLOOR_Y - .15 });
    addM(wagon0, new THREE.BoxGeometry(WAGON_LEN, .28, 3.4), DARK, { y: FLOOR_Y + 2.55 });
    addM(wagon0, new THREE.BoxGeometry(.16, 2.55, 3.4), DARK, { x: -7.92, y: FLOOR_Y + 1.27 }); // antepara traseira
    addM(wagon0, new THREE.BoxGeometry(.16, 2.55, 3.4), DARK, { x: 7.92, y: FLOOR_Y + 1.27 });  // parede da cabine
    // face −Z: parede cheia (janelas instanciadas cobrem o ritmo)
    addM(wagon0, new THREE.BoxGeometry(WAGON_LEN, 2.55, .16), STEEL, { y: FLOOR_Y + 1.27, z: -1.62 });
    // face +Z: paredes ao redor do vão da porta SSOT (1.2..4.2)
    addM(wagon0, new THREE.BoxGeometry(9.2, 2.55, .16), STEEL, { x: -3.4, y: FLOOR_Y + 1.27, z: 1.62 });
    addM(wagon0, new THREE.BoxGeometry(3.8, 2.55, .16), STEEL, { x: 6.1, y: FLOOR_Y + 1.27, z: 1.62 });
    addM(wagon0, new THREE.BoxGeometry(.14, 2.55, .2), DARK, { x: 1.13, y: FLOOR_Y + 1.27, z: 1.66 }); // ombreira esq.
    addM(wagon0, new THREE.BoxGeometry(.14, 2.55, .2), DARK, { x: 4.27, y: FLOOR_Y + 1.27, z: 1.66 }); // ombreira dir.
    addM(wagon0, new THREE.BoxGeometry(DOOR_W + .3, .35, .16), STEEL, { x: DOOR_X0 + DOOR_W / 2, y: FLOOR_Y + 2.37, z: 1.62 }); // viga
    // janelas do vagão 0 (mesmo ritmo WIN_XS; +Z evita o vão da porta)
    for (const side of [-1, 1]) {
      const xs = side === 1 ? [-6.8, -5.6, -4.4, -3.2, -2.0, 5.1, 6.0, 7.0] : WIN_XS;
      for (const wx of xs) {
        const win = addM(wagon0, new THREE.BoxGeometry(.9, .85, .07), LITWIN, { x: wx, y: FLOOR_Y + 1.65, z: side * 1.71 });
        win.material = LITWIN;
      }
    }
    // folhas deslizantes (abrem para os lados na fase 'portas' — contrato Task 53)
    this.doorL = addM(wagon0, geo.leaf.clone(), AMBER, { x: DOOR_X0 + DOOR_W / 4, y: FLOOR_Y + 1.05, z: 1.68 });
    this.doorR = addM(wagon0, geo.leaf.clone(), AMBER, { x: DOOR_X0 + 3 * DOOR_W / 4, y: FLOOR_Y + 1.05, z: 1.68 });
    this.doorL.material = AMBER; this.doorR.material = AMBER;
    this.doorL.userData.window = addM(this.doorL, geo.pane.clone(), GLASS, { y: .45 });
    this.doorR.userData.window = addM(this.doorR, geo.pane.clone(), GLASS, { y: .45 });
    // interior: luzes de teto, ar-condicionado + vents, passeros e lugares
    for (const lx of [-3.4, 2.6]) addM(wagon0, geo.light, LITWIN, { x: lx, y: FLOOR_Y + 2.35, z: 0 });
    addM(wagon0, geo.vent, DARK, { x: 1.2, y: 8.52, z: 0 });   // vent do teto (sobre a calota)
    addM(wagon0, geo.vent, DARK, { x: 2.1, y: 8.52, z: 0 });
    for (const px of [0.7, 4.7]) addM(wagon0, new THREE.CylinderGeometry(.03, .03, 2.2, 8), RUBBER, { x: px, y: FLOOR_Y + 1.1, z: 1.35 });
    addM(wagon0, new THREE.BoxGeometry(12, .05, .05), RUBBER, { x: -1.5, y: FLOOR_Y + 1.85, z: -1.35 });
    // F68 — ASSENTOS INDIVIDUAIS POR OPERATIVO (protocolo 10×10): 5 assentos
    // na fileira −Z + 5 no lado da porta, FRENTE A FRENTE como num salão real;
    // cada lugar recebe a anatomia completa E a identidade do operativo que
    // ocupa aquele lugar no protocolo (coxim/encosto na paleta do colete;
    // lugar 0 = âmbar, assinatura do jogador — wagonSeatOfIndex(0) = 0).
    const seatXs = [[-6.2, -4.0, -1.8, 0.4, 2.6], [-7.0, -5.6, -4.2, -2.8, -1.4]];
    const seatZs = [-1.05, 1.0];
    const PLAYER_SEAT_HEX = 0xd99a2b;
    const torsoIM = bucket.torso, headIM = bucket.head;
    const color = new THREE.Color();
    for (let s = 0; s < ZU_TRAIN.WAGON_CAPACITY; s++) {
      const side = s < 5 ? 0 : 1;
      const sx = seatXs[side][side === 0 ? s : s - 5], sz = seatZs[side];
      const face = side === 0 ? 1 : -1;                     // fileiras frente a frente
      const seatHex = s === 0 ? PLAYER_SEAT_HEX : vestColors[s % vestColors.length];
      add('seatPed', sx, FLOOR_Y + .07, sz);
      add('seatCush', sx, FLOOR_Y + .22, sz);
      bucket.seatCush.setColorAt(bucket.seatCush.count - 1, color.setHex(seatHex));  // identidade do operativo
      add('seatBack', sx, FLOOR_Y + .52, sz - face * .44, { rx: -face * .1 });
      bucket.seatBack.setColorAt(bucket.seatBack.count - 1, color.setHex(seatHex));  // identidade do operativo
      add('seatHeadR', sx, FLOOR_Y + .92, sz - face * .47, { rx: -face * .1 });
      add('seatArm', sx - .52, FLOOR_Y + .42, sz);
      add('seatArm', sx + .52, FLOOR_Y + .42, sz);
      dummy.position.set(sx, FLOOR_Y + .65, sz); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      torsoIM.setMatrixAt(torsoIM.count++, dummy.matrix);
      torsoIM.setColorAt(torsoIM.count - 1, color.setHex(seatHex));
      dummy.position.set(sx, FLOOR_Y + 1.14, sz); dummy.updateMatrix();
      headIM.setMatrixAt(headIM.count++, dummy.matrix);
      headIM.setColorAt(headIM.count - 1, color.setHex(skinColors[s % skinColors.length]));
    }
    torsoIM.instanceColor.needsUpdate = true;
    headIM.instanceColor.needsUpdate = true;
    bucket.seatCush.instanceColor.needsUpdate = true;
    bucket.seatBack.instanceColor.needsUpdate = true;
    addBogies(WAGON_CX(0));
    this.wagons = [wagon0];
    for (let w = 1; w < W; w++) {
      const root = new THREE.Group();
      root.userData.wagonIndex = w;
      root.position.set(WAGON_CX(w), 0, 0);
      g.add(root);
      this.wagons.push(root); // raiz registrada (peças ficam nos instanced)
    }

    // ================= LOCOMOTIVA — nariz aerodinâmico (gramática Fase 34) =================
    // construída com o nariz em −X (layout canônico da intro) e girada π para
    // apontar para o SENTIDO DO MOVIMENTO (+X local da rota).
    const loco = new THREE.Group();
    loco.userData.isLocomotive = true;
    loco.position.set(LOCO_X, 0, 0);
    loco.rotation.y = Math.PI;
    g.add(loco);
    addM(loco, new THREE.BoxGeometry(13.6, .4, 2.6), DARK, { y: 3.95 });                    // underframe
    addM(loco, new THREE.BoxGeometry(10.6, 2.0, 3.0), STEEL, { x: 1.6, y: 5.2 });           // corpo
    addM(loco, new THREE.CylinderGeometry(1.5, 1.5, 10.7, 14), STEEL, { x: 1.6, y: 5.2, rz: Math.PI / 2 }); // teto curvo
    const nose = addM(loco, new THREE.SphereGeometry(1, 20, 14), STEEL, { x: -4.1, y: 5.1 });
    nose.scale.set(2.35, 1.75, 1.5);                                                        // nariz elipsoidal
    const shield = addM(loco, new THREE.SphereGeometry(1, 18, 10, -.7, 1.4, Math.PI * .30, Math.PI * .22), GLASS, { x: -4.1, y: 5.1 });
    shield.scale.set(2.42, 1.8, 1.545);                                                     // para-brisa curvo
    addM(loco, new THREE.BoxGeometry(1.9, .8, 2.3), AMBER, { x: -5.5, y: 3.85 });           // pilot
    addM(loco, new THREE.BoxGeometry(.5, .24, .22), DARK, { x: -6.7, y: 3.9 });             // engate
    for (const side of [-1, 1]) {
      addM(loco, new THREE.BoxGeometry(.8, .5, .07), GLASS, { x: -3.35, y: 5.8, z: side * 1.51 }); // janela da cabine
      addM(loco, new THREE.CylinderGeometry(.17, .17, .14, 10), GLOW, { x: -6.5, y: 4.05, z: side * .7, rz: Math.PI / 2 }); // farol
      addM(loco, new THREE.BoxGeometry(.16, .14, .12), GLOW, { x: -5.9, y: 5.9, z: side * .72 }); // lanterna de posição
      addM(loco, new THREE.BoxGeometry(11.0, .55, .14), DARK, { x: .8, y: 4.28, z: side * 1.5 }); // saia
      for (const wx of [-1.9, -.7, .5, 1.7, 2.9]) addM(loco, new THREE.BoxGeometry(.62, .75, .07), LITWIN, { x: wx, y: 5.6, z: side * 1.51 }); // salão
      for (const leaf of [-.31, .31]) {
        addM(loco, new THREE.BoxGeometry(.6, 1.9, .09), DARK, { x: 4.6 + leaf, y: 5.15, z: side * 1.56 }); // porta de serviço
      }
      addM(loco, new THREE.BoxGeometry(9.4, .16, .06), AMBER, { x: 1.6, y: 4.9, z: side * 1.52 }); // lituraria
      addM(loco, new THREE.BoxGeometry(8.8, .12, .06), GLOW, { x: 1.6, y: 4.55, z: side * 1.52 }); // stripe
    }
    addM(loco, new THREE.SphereGeometry(.17, 10, 8), GLOW, { x: -6.35, y: 4.75 });          // farol central
    addM(loco, geo.ac, DARK, { x: 2.2, y: 6.9 });                                           // ar-condicionado
    // pantógrafo articulado (tração elétrica — gramática Fase 34)
    const pg = new THREE.Group();
    pg.userData.pantograph = true;
    addM(pg, new THREE.BoxGeometry(.6, .07, 1.5), DARK, { y: .14 });
    for (const sz of [-.6, .6]) addM(pg, new THREE.CylinderGeometry(.05, .05, .2, 6), DARK, { y: .1, z: sz });
    const lower = addM(pg, new THREE.BoxGeometry(1.35, .06, .08), DARK, { x: .72, y: .55 });
    lower.rotation.z = .69;
    const upper = addM(pg, new THREE.BoxGeometry(1.0, .05, .07), DARK, { x: 1.55, y: 1.1 });
    upper.rotation.z = .46;
    addM(pg, new THREE.BoxGeometry(1.9, .05, .16), GLOW, { x: 1.9, y: 1.38 });              // cabeça do pantógrafo
    for (const [hx, rot] of [[.98, .8], [2.82, -.8]]) {
      const horn = addM(pg, new THREE.BoxGeometry(.2, .05, .13), DARK, { x: hx, y: 1.33 });
      horn.rotation.z = rot;
    }
    pg.position.set(-.8, 6.7, 0);
    loco.add(pg);
    this.loco = loco;
    addBogies(LOCO_X);

    // ================= VAGÃO-PLATAFORMA DE ARMAMENTOS (documento canônico) =================
    // "o veículo de suprimentos segue atrás da frota" — caixotes ZU amarrados.
    const supply = new THREE.Group();
    supply.userData.isSupplyWagon = true;
    supply.position.set(SUPPLY_X, 0, 0);
    g.add(supply);
    addM(supply, new THREE.BoxGeometry(14, .3, 3.0), DARK, { y: FLOOR_Y + .15 });           // plataforma
    for (const side of [-1, 1]) addM(supply, new THREE.BoxGeometry(14, .25, .1), STEEL, { y: FLOOR_Y + .42, z: side * 1.45 });
    for (const ex of [-6.85, 6.85]) addM(supply, new THREE.BoxGeometry(.3, .5, 2.9), STEEL, { x: ex, y: FLOOR_Y + .35 });
    // F68 — conteúdo REAL dos caixotes: o plano determinístico do seed
    // (armoryDropPlan — MESMA função da autoridade) pinta o glow de cada
    // caixote com a raridade REAL do loot que a chegada desperta na
    // plataforma; sem plano (testes/legado) o glow ciano canônico permanece.
    for (let i = 0; i < 6; i++) {
      const cxp = [-4.2, 0, 4.2][i % 3], czp = i < 3 ? -.72 : .72;
      const crate = addM(supply, new THREE.BoxGeometry(.95, .65, .6), CRATE, { x: cxp, y: FLOOR_Y + .63, z: czp, ry: (i % 2 ? 1 : -1) * .06 });
      const clasp = addM(crate, new THREE.BoxGeometry(.3, .05, .12), CLASP, { y: .36 });    // fecho ciano (canônico ZU)
      const rarity = this.armoryPlan?.[i]?.rarity ?? null;
      const hex = rarity && RARITIES[rarity] ? new THREE.Color(RARITIES[rarity].color).getHex() : 0x42d9de;
      const glowMat = mat(hex, { metal: .2, rough: .35, emissive: hex, emissiveIntensity: 1.25, opacity: .85 });
      const glow = addM(crate, geo.crateGlow, glowMat, { y: .95 });
      glow.scale.setScalar(.001);                                                          // desperta NA CHEGADA
      this.armoryCrates.push({ clasp, glow });
    }
    addBogies(SUPPLY_X);
    this.supplyWagon = supply;

    // ---- noCamBlock em TODA a malha (a câmera própria nunca colide com o comboio) ----
    g.traverse((o) => { o.userData.noCamBlock = true; });
  }

  // Elapsed sincronizado (online) e avanço por frame.
  update(dt) {
    if (this.done) return;
    this.elapsedMs += dt * 1000;
    const phase = zuTrainPhase(this.elapsedMs);
    if (phase !== this.phase) {
      this.phase = phase;
      this.onPhase?.(phase, this.#remainingToCombat());
    }
    // portas: abrem na janela 'portas', fecham ao fim (chegada)
    const want = doorWindowOpen(this.elapsedMs) ? 1 : 0;
    this.doorOpenT += (want - this.doorOpenT) * Math.min(1, dt * 2.6);
    const slide = this.doorOpenT * (DOOR_W / 2 + 0.06);
    this.doorL.position.x = DOOR_X0 + DOOR_W / 4 - slide;
    this.doorR.position.x = DOOR_X0 + 3 * DOOR_W / 4 + slide;
    // F68 — vagão de armamentos: na CHEGADA do comboio (ZU_ARMORY.UNLOCK_MS)
    // os fechos ciano tombam e o conteúdo REAL sobe em glow pela raridade —
    // o MESMO instante em que a autoridade desperta as instâncias loot-zu-*
    // na plataforma (armoryActivate — paridade visual ↔ gameplay).
    const wantOpen = this.elapsedMs >= ZU_ARMORY.UNLOCK_MS ? 1 : 0;
    this.armoryOpenT += (wantOpen - this.armoryOpenT) * Math.min(1, dt * 3.2);
    for (const c of this.armoryCrates) {
      c.clasp.rotation.x = -this.armoryOpenT * Math.PI / 2;
      c.glow.scale.setScalar(Math.max(.001, this.armoryOpenT));
      c.glow.position.y = .95 + this.armoryOpenT * .18;
      c.glow.rotation.y += dt * 1.4;
    }
    // pose pura compartilhada (idêntica à autoridade) + balanço de via
    const pose = trainPoseAtInto(this.elapsedMs, this.route, this.pose);
    this.group.position.set(pose.x, 0, pose.z);
    this.group.rotation.y = this.routeFrame.heading; // +X local alinha com a rota
    this.sway = Math.sin(this.elapsedMs / 1000 * 2.2) * 0.022 + Math.sin(this.elapsedMs / 1000 * 5.1) * 0.008;
    // chegada: pequeno assentamento e handover da câmera
    if (this.elapsedMs >= ZU_TRAIN.ARRIVAL_MS + 900) this.end('arrived');
  }

  cameraPose(camera) {
    // câmera na porta (lado +Z local = lateral SSOT do salto): vê a rota e o Ring
    const pose = trainPoseAtInto(this.elapsedMs, this.route, this.pose);
    const { ux, uz, rx, rz } = this.routeFrame; // lateral da porta (MESMA fórmula da SSOT)
    const atDoor = this.phase === 'portas';
    const localX = atDoor ? DOOR_X0 + DOOR_W / 2 : -2.6; // na janela: junto à porta
    const outZ = atDoor ? 1.25 : 0.95;                   // na janela: colado ao vão
    this.cameraEye.set(
      pose.x + ux * localX + rx * outZ,
      FLOOR_Y + EYE_Y + (this.sway ?? 0),
      pose.z + uz * localX + rz * outZ,
    );
    camera.position.copy(this.cameraEye);
    // olhar: FORA pela porta na janela — o corredor do SALTO CONTROLADO (lateral
    // SSOT + avanço da rota): o jogador vê exatamente a trajetória do pouso.
    // Em rota: vista do salão (interior legível — janelas/luzes/lugares).
    if (atDoor) {
      this.cameraLook.set(pose.x + rx * 13 + ux * 5, FLOOR_Y - 1.8, pose.z + rz * 13 + uz * 5);
    } else {
      this.cameraLook.set(-pose.x * 0.5 + rx * 6, FLOOR_Y - 1.2, -pose.z * 0.5 + rz * 6);
    }
    camera.lookAt(this.cameraLook);
    camera.rotation.z += (this.sway ?? 0) * 0.6;
  }

  // Salto de porta (entrada oficial): disponível só na janela das portas.
  tryJump() {
    if (this.done || !doorWindowOpen(this.elapsedMs)) return null;
    return trainDoorJumpPose(this.elapsedMs, this.route);
  }
  elapsedS() { return this.elapsedMs / 1000; }
  remainingToCombatS() { return this.#remainingToCombat(); }
  #remainingToCombat() {
    return Math.max(0, (ZU_TRAIN.ARRIVAL_MS + ZU_TRAIN.GRACE_S * 1000 - this.elapsedMs) / 1000);
  }

  end(reason = 'done') {
    if (this.done) return;
    this.done = true;
    this.onDone?.(reason);
  }
  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}
