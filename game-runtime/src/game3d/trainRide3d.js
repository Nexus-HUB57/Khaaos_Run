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
//
// Fase 70 — REALISMO DA VIAGEM (SSOT src/shared/zuRideFx.js — FX puros):
//   • RODAS RODANDO na velocidade real (rolamento = distância/raio, spin puro)
//     com LUG no aro que torna a rotação visível em TODAS as 96 rodas;
//   • VIA REALISTA: travessas instanciadas sob os trilhos + catenária
//     (mastros + braço cantilever + fio de contato que o pantógrafo toca);
//   • LUZ REAL: farol SpotLight com cone volumétrico no nariz da locomotiva,
//     2 PointLights quentes da cabine e FAÍSCA do pantógrafo na captação;
//   • PASSAGEIROS VIVOS: respiração e olhar por lugar (zuRideFx.seatBreathAt);
//   • MOTION: sway/bounce ∝ VELOCIDADE real (derivada analítica da pose) +
//     impulso vertical no CLACK dos juntas dos trilhos;
//   • SOM PROCEDURAL: rumble contínuo com intensidade ∝ velocidade, clack
//     duplo nos juntas, apito na saída, porta na abertura e freio na chegada
//     (audio injetado pelo main3d — sintetizado, zero assets).
//
// Fase 71 — PARTIDA REAL DO COMBOIO + ESTEIRA DA VIA + VIDRO REAL:
//   • O comboio NUNCA evaporiza: após o handover (salto OU chegada) o trem
//     continua o protocolo PÓS-HANDOVER (departStep) — quem saltou vê o trem
//     terminar a viagem; na estação ele PERMANECE (dwell canônico 4.5 s) e
//     PARTE para frente com rampa quadrática até a VMAX da rota; dispose()
//     só quando gone() — o ÚLTIMO vagão limpou a estação (SSOT: via total
//     ≥ max(1.3·len, 210 m)). Rodas/clack/sway/farol/pantógrafo/rumble e o
//     APITO de partida seguem as MESMAS fórmulas puras (zuRideFx F71);
//   • ESTEIRA DA VIA: travessas deslizam para trás (shift uniforme, passo
//     0.65 m) e pilares/capiteis/mastros/braços se ENROLAM no deck (passo
//     24 m) — paralaxe REAL sob o comboio (fim do "diorama" do viaduto);
//   • VIDRO REAL: janelas transparentes (vagão da câmera + vagões traseiros)
//     com brilho quente interno — o mundo e a via passam ATRAVÉS das janelas.
//
// Fase 9a — O ZU POR DENTRO (bancos corridos + revestimento + evento do ring):
//   • BANCOS CORRIDOS MILITARES no lugar das poltronas (F68): 2 bancos por
//     vagão (um por lateral, 5 lugares cada — 100 lugares do protocolo
//     10×10), chapa de aço + ripas, encosto RETO, pés de aço, sem pedestal,
//     sem coxim individual, sem apoio de cabeça, sem braços. A identidade do
//     operativo sobrevive como MARCADOR colorido na borda do banco (lugar 0
//     = âmbar, o do jogador). Os bancos existem em TODOS os 10 vagões; os
//     passageiros ocupam só os lugares do protocolo (operativeCount —
//     jogador + bots; default 10 = vagão da câmera, como antes).
//   • REVESTIMENTO (fim do interior artificial): lambril rebitado, faixas
//     antiderrapantes no piso, nervuras no teto, bagageiro, barra de apoio e
//     luz de emergência — com a identidade do mundo POR DENTRO (cores do
//     tema #454 quando injetado, default CIGKV canônico) e o desgaste da
//     errata p. 44 (tinta descascada, bancos gastos — não um salão novo).
//   • EVENTO ALEATÓRIO DO ZU por ring (SSOT src/shared/zuInterior.js):
//     acidente / incêndio / bomba, sorteado pela seed — aviso (alarme + luz
//     piscando) 1,2 s antes, disparo com luz do evento + fumaça/fogo +
//     tremor + som, dano leve (≤10 VL) só a bordo. Nunca mata sozinho, nunca
//     trava portas/salto/combate — quem saltou antes escapa.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; // interior fundido do vagão 0 (piso/teto/bancos — zero draw call nova)
// Upgrade avatares/vagão (2026-12-14) — gramática ÚNICA do passageiro
// (trem + comboio): tronco de operativo com colete, capacete, bota, luva.
import {
  PASSENGER_VEST_COLORS, passengerMaterials, passengerGeometries,
  paintPassenger, passengerColorsNeedUpdate,
  PASSENGER_HERO_SEATS, PASSENGER_PARTS, isHeroPassengerSeat,
  passengerPartTarget, addHeroPassengerCollectors,
} from './passenger3d.js';
import { ZU_TRAIN, zuTrainPhase, doorWindowOpen, trainPoseAtInto, trainDoorJumpPose } from '../shared/zuTrain.js';
import { ZU_ARMORY } from '../shared/zuArmory.js';
import { RARITIES } from '../shared/weapons.js';
import { resolveTrainTheme } from '../shared/zuTrainTheme.js';
// F70 — FX puros da viagem (velocidade/spin/clack/respiração/pantógrafo/farol)
import {
  ZU_RIDE_FX, trainSpeedNormAt,
  railJointIndex, traveledAt, seatBreathAt, pantographFlashAt, headlightIntensityAt,
  // F71 — partida real + esteira da via (todas PURAS da SSOT)
  departTraveledAt, departNormAt, departGoneMs, trackShiftAt, trackWrapAt,
  // F72 — viagem habitada: lugares canônicos, anatomia sentada e POV interno
  CAMERA_WAGON_SEATS, seatAnatomyPose, interiorEyeLocal,
} from '../shared/zuRideFx.js';
// F9a — interior do Zu: bancos corridos, revestimento e evento do ring (SSOT)
import {
  ZU_INTERIOR, occupiedBenchSeats, zuInteriorDressing, zuEventStateAt,
} from '../shared/zuInterior.js';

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
  constructor({ scene, route, startAt = 0, onJump = null, onDone = null, onPhase = null, armoryPlan = null, audio = null,
    // F9a — interior do Zu: mundo (default CIGKV = aparência exata pré-Fase 9a),
    // tema no formato da #454 (zuTrainTheme.js — quando injetado, o interior
    // veste as cores do mundo; sem ele, o default CIGKV), nº de operativos a
    // bordo (jogador + bots; default 10 = vagão da câmera, como antes) e o
    // EVENTO sorteado do ring (drawZuEvent da sim/autoridade; null = sem
    // evento — a apresentação nunca sorteia sozinha).
    worldId = 'CIGKV', theme = null, operativeCount = ZU_TRAIN.WAGON_CAPACITY, zuEvent = null } = {}) {
    this.scene = scene; this.route = route;
    this.theme = resolveTrainTheme(worldId);
    this.worldId = this.theme.worldId;
    // F9a — revestimento do interior derivado do tema (ou do default CIGKV).
    // BUG (Fase 9a): derivava do parâmetro `theme` (null quando só vem o
    // worldId — o caminho real do main3d e do teste F6), então o interior
    // era SEMPRE CIGKV, em todo mundo. O tema injetado continua vencendo
    // quando existe; sem ele, usa o tema RESOLVIDO do worldId.
    this.dressing = zuInteriorDressing(theme ?? this.theme);
    this.zuEvent = (zuEvent && typeof zuEvent === 'object') ? zuEvent : null;
    this.operativeCount = Math.max(0, Math.min(ZU_INTERIOR.TOTAL_SEATS, Math.floor(Number(operativeCount) || 0)));
    this._eventState = 'idle'; this.eventShake = 0;
    // F70 — áudio procedural da viagem (injetado pelo main3d; mock-safe: a
    // classe nunca exige os métodos — chama com ?. e o motor sintetiza).
    this.audio = audio;
    this._qSpin = new THREE.Quaternion();
    this._qBase = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    this._AXIS_Z = new THREE.Vector3(0, 0, 1);
    this._dummy = new THREE.Object3D();
    this._wheels = []; this._hubs = []; this._seats = [];
    this._bounce = 0; this.bounceY = 0; this._speedNorm = 0;
    this._jointIdx = -1; this._lastClackIdx = -1; this._rumbleOn = false; this._whistled = false;
    this._doorSounded = false; this._braked = false;
    // F71 — relógio de FX independente (respiração/pantógrafo/farol continuam
    // VIVOS na partida, depois que elapsedMs congela na chegada) + estado da
    // PARTIDA (null = ainda não começou; ms desde o fim do dwell caso contrário)
    this._fxMs = Math.max(0, Number(startAt) || 0) * 1000;
    this._departT = null; this._departRumble = false; this._departWhistled = false;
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
    // F72 — modo de câmera da viagem: 'cinema' (padrão — contrato Task 53/F71
    // preservado bit a bit) ou 'interior' (POV SENTADO no lugar 0 âmbar).
    this.cameraMode = 'cinema';

    this.group = new THREE.Group();
    this.group.userData.noCamBlock = true; // a câmera própria não colide com o vagão
    this.#build();
    scene.add(this.group);
  }

  #build() {
    const g = this.group;

    // ---- materiais (Fase 6 — identidade por mundo: SSOT zuTrainTheme.js;
    // CIGKV = aço inox + âmbar + glow ácido, valores exatos pré-Fase 6.
    // OPERATIVE é a base NEUTRA dos passageiros: o colete/pele vem por
    // instanceColor e NÃO pode ser tingido pela cor da carcaça do mundo.)
    const T = this.theme;
    const STEEL = mat(T.body, { metal: T.bodyMetal, rough: T.bodyRough }); // carcaça do mundo
    const PM = passengerMaterials(); // tronco fosco de tecido/colete (era tubo metálico metal .82 — o boneco do print)
    const OPERATIVE = PM.OPERATIVE; // base neutra dos operativos (sempre)
    const DARK = mat(0x22262d, { metal: .5, rough: .62 });
    const AMBER = mat(T.livery, { metal: .45, rough: .4, emissive: T.liveryEmissive, emissiveIntensity: .5 });
    const GLOW = mat(T.stripe, { metal: .2, rough: .3, emissive: T.stripe, emissiveIntensity: 1.3 });
    const LITWIN = mat(T.windowGlow, { metal: .1, rough: .3, emissive: T.windowGlow, emissiveIntensity: 1.15 });
    const GLASS = mat(T.glass, { metal: .55, rough: .14, emissive: T.glassEmissive, emissiveIntensity: .3, opacity: .35 });
    // F71 — VIDRO REAL nas janelas: transparente (o mundo e a ESTEIRA da via
    // passam ATRAVÉS das janelas) com brilho interno do mundo (pin das janelas
    // acesas preservado: emissive > .4). Instância própria p/ vagões traseiros.
    const WINGLASS = mat(T.glass, { metal: .5, rough: .12, emissive: T.windowGlow, emissiveIntensity: .55, opacity: .3 });
    const WINGLASS_IM = mat(T.glass, { metal: .5, rough: .12, emissive: T.windowGlow, emissiveIntensity: .5, opacity: .42 });
    const RUBBER = mat(0x14161a, { metal: .05, rough: .95 });
    const CONCRETE = mat(0x4c4f56, { metal: .05, rough: .95 });
    const CRATE = mat(0x3d4436, { metal: .25, rough: .8 });
    const CLASP = mat(0x42d9de, { metal: .3, rough: .3, emissive: 0x42d9de, emissiveIntensity: 1.0 });
    const FLOOR_C = mat(0x3a3f49, { metal: .3, rough: .7 });
    const PEOPLE = PM.PEOPLE; // pele/uniforme foscos, cor por INSTÂNCIA (passenger3d.js)
    // F9a — REVESTIMENTO do interior (derivado do tema do mundo; default CIGKV
    // = valores exatos pré-Fase 9a): lambril rebitado, banco de aço militar e
    // ripas — tinta descascada da errata p. 44, não um salão novo.
    const PANEL = mat(this.dressing.panel, { metal: .6, rough: .55 });
    const PANEL_D = mat(this.dressing.panelDark, { metal: .5, rough: .65 });
    const BENCH = mat(this.dressing.benchMetal, { metal: .7, rough: .5 });
    const BENCHSLAT = mat(this.dressing.benchSlat, { metal: .6, rough: .55 });
    const MARKER = mat(0xffffff, { metal: .2, rough: .5 }); // F9a — cor por INSTÂNCIA (identidade do operativo no banco)
    // F9a — revestimento/FX instanciados (1 draw call cada): base branca p/
    // cor por instância (DRESS), fumaça e fogo do evento (SMOKE/FIRE).
    const DRESS = mat(0xffffff, { metal: .55, rough: .55 });
    const SMOKE = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, transparent: true, opacity: .55, roughness: 1, metalness: 0 });
    const FIRE = new THREE.MeshStandardMaterial({ color: 0xff6a00, emissive: 0xff4d00, emissiveIntensity: 2.2, transparent: true, opacity: .9 });
    const M = { STEEL, DARK, AMBER, GLOW, LITWIN, GLASS, WINGLASS, WINGLASS_IM, RUBBER, CONCRETE, CRATE, CLASP, FLOOR_C, PEOPLE, PANEL, PANEL_D, BENCH, BENCHSLAT, MARKER, DRESS, SMOKE, FIRE };
    this._mats = M;
    // F71 — registro da ESTEIRA DA VIA (travessas = shift uniforme;
    // pilares/capiteis/mastros/braços = ENROLADOS dentro do deck). Preenchido
    // no build; #applyTrack(traveled) reescreve as matrizes por frame.
    this._trackUniform = [];
    this._trackWrapped = [];
    this._lastTrackTotal = -1;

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
      frame: new THREE.BoxGeometry(2.6, .5, 1.4), // castelo do bogie: AFUNILADO — rodas (±0.75) e lugs (±0.845) ficam FORA e visíveis
      wheel: new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, .16, 12),
      // F70 — lug do aro (torna a rotação visível) + via realista (catenária)
      hub: new THREE.BoxGeometry(.1, .1, .05),
      sleeper: new THREE.BoxGeometry(.26, .1, 2.3),
      mast: new THREE.BoxGeometry(.18, 5.3, .18),
      arm: new THREE.BoxGeometry(2.55, .09, .09),
      gangway: new THREE.BoxGeometry(1.6, 1.5, 2.05),
      rib: new THREE.BoxGeometry(.16, 1.42, 2.18),
      ac: new THREE.BoxGeometry(2.0, .3, 1.8),
      vent: new THREE.BoxGeometry(.5, .16, .9),
      light: new THREE.BoxGeometry(6.5, .05, .42),
      // F9a — anatomia do BANCO CORRIDO MILITAR (transporte de tropa, não
      // poltrona ferroviária): base longa de chapa + encosto reto + pés de
      // aço + barra de apoio + marcador de identidade por lugar. A grade de
      // lugares é a MESMA da SSOT (CAMERA_WAGON_SEATS) — só o móvel muda.
      // Upgrade vagão (2026-12-14): banco de RIPAS fundidas (a chapa lisa
      // lia como bloco de plástico no print do Lucas) — mesmo envelope,
      // mesmo coletor, zero draw call nova.
      benchBase: mergeGeometries([
        ...[-.26, 0, .26].map((dz) => new THREE.BoxGeometry(ZU_INTERIOR.BENCH_LEN_M, .07, .20).translate(0, .025, dz)),
        new THREE.BoxGeometry(ZU_INTERIOR.BENCH_LEN_M, .12, .06).translate(0, 0, ZU_INTERIOR.BENCH_DEPTH_M / 2 - .03),
        new THREE.BoxGeometry(ZU_INTERIOR.BENCH_LEN_M, .12, .06).translate(0, 0, -(ZU_INTERIOR.BENCH_DEPTH_M / 2 - .03)),
      ]),
      benchBack: mergeGeometries([
        ...[-.18, 0, .18].map((dy) => new THREE.BoxGeometry(ZU_INTERIOR.BENCH_LEN_M, .13, .06).translate(0, dy, 0)),
        ...[-4.6, -2.3, 0, 2.3, 4.6].map((dx) => new THREE.BoxGeometry(.09, ZU_INTERIOR.BENCH_BACK_H_M, .08).translate(dx, 0, -.01)),
      ]),
      benchLeg: new THREE.BoxGeometry(.12, .24, .7),
      benchMarker: new THREE.BoxGeometry(.5, .03, .12),
      benchRail: new THREE.BoxGeometry(ZU_INTERIOR.BENCH_LEN_M, .05, .05),
      dressPanel: new THREE.BoxGeometry(1, 1, 1), // F9a — caixa UNITÁRIA p/ revestimento instanciado (escala por instância, como o pier F71)
      crateGlow: new THREE.BoxGeometry(.42, .42, .42),
      // Passageiro do Zu — gramática compartilhada (passenger3d.js):
      // tronco de operativo com colete/ombreiras/cinto/coldre fundidos,
      // capacete militar, bota e luva. Mesmos coletores/contagens.
      ...passengerGeometries(),
      pillar: new THREE.CylinderGeometry(.55, .8, TRACK_Y - .44, 10),
      pierCap: new THREE.BoxGeometry(2.4, .19, 3.6),
      rail: new THREE.BoxGeometry(212, .08, .12),
      deck: new THREE.BoxGeometry(212, .25, 5.2),
      barrier: new THREE.BoxGeometry(212, .22, .18),
      // F71 — piers da parede ENVIDRAÇADA do vagão da câmera (unidade, escala
      // por instância): colunas entre janelas + peitoril + verga
      pier: new THREE.BoxGeometry(1, 1, 1),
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
    put('win', (W - 1) * WIN_XS.length * 2, geo.win, WINGLASS_IM); // janelas VIDRO (F71) dos vagões traseiros
    put('leaf', (W - 1) * 8, geo.leaf, AMBER);               // folhas estáticas: portas nas 2 faces (4/vagão)
    put('pane', (W - 1) * 8, geo.pane, GLASS);
    put('band', W * 2, geo.band, AMBER);                     // lituraria âmbar (2 faces)
    put('stripe', W * 2, geo.stripe, GLOW);                  // stripe ácido (assinatura)
    put('skirt', W * 2, geo.skirt, DARK);
    put('frame', (W + 2) * 2, geo.frame, DARK);              // castelos: vagões + locomotiva + plataforma
    put('wheel', (W + 2) * 8, geo.wheel, DARK);
    put('hub', (W + 2) * 8, geo.hub, GLOW);                  // F70 — lug no aro de TODAS as rodas
    put('gangway', W, geo.gangway, RUBBER);                  // loco↔v0 + v_w↔v_w+1
    put('rib', (W - 1) * 2, geo.rib, STEEL);                 // nervuras do fole
    put('ac', W, geo.ac, DARK);
    put('pillar', 9, geo.pillar, CONCRETE);
    put('pierCap', 9, geo.pierCap, CONCRETE);
    // F70 — via realista: travessas sob os trilhos + catenária (mastros/braço)
    // (constante ÚNICA: o put aloca e o loop de preenchimento usa o MESMO N)
    const SLEEPER_COUNT = Math.floor(212 / .65); // 326 travessas no deck de 212 m
    put('sleeper', SLEEPER_COUNT, geo.sleeper, RUBBER);
    put('mast', 9, geo.mast, DARK);
    put('arm', 9, geo.arm, DARK);
    // F9a — BANCOS CORRIDOS por operativo (protocolo 10×10): 2 bancos por
    // vagão × 10 vagões = 100 lugares — o trem inteiro tem assento, não só o
    // vagão da câmera. O MARCADOR ganha IDENTIDADE (cor do colete do
    // operativo daquele lugar) via instanceColor; lugares vazios escrevem
    // escala 0 no build (invisíveis, sem custo por frame).
    put('benchBase', W * ZU_INTERIOR.BENCHES_PER_WAGON, geo.benchBase, BENCH);       // base de chapa (20)
    put('benchBack', W * ZU_INTERIOR.BENCHES_PER_WAGON, geo.benchBack, BENCH);       // encosto reto (20)
    put('benchLeg', W * ZU_INTERIOR.BENCHES_PER_WAGON * ZU_INTERIOR.BENCH_LEGS_PER_BENCH, geo.benchLeg, BENCHSLAT); // pés de aço (60)
    put('benchMarker', W * ZU_TRAIN.WAGON_CAPACITY, geo.benchMarker, MARKER);        // identidade por lugar (100)
    put('benchRail', W * ZU_INTERIOR.BENCHES_PER_WAGON, geo.benchRail, BENCHSLAT);   // barra de apoio (20)
    // F9a — REVESTIMENTO instanciado (1 draw call — caixa unitária escalada
    // por instância + cor por instância, como os piers F71): lambril (2) +
    // faixas do piso (3) + nervuras do teto (3) + bagageiro (1) = 9
    put('dressPanel', 9, geo.dressPanel, DRESS);
    // F9a — FX DO EVENTO instanciados (1 draw call cada): fumaça (6) + fogo (3)
    put('smokePuff', 6, new THREE.SphereGeometry(.5, 8, 6), SMOKE);
    put('fireFlame', 3, new THREE.ConeGeometry(.35, .9, 8), FIRE);
    // F9a — passageiros em TODOS os vagões (100 lugares; ocupados = protocolo)
    // Base NEUTRA (OPERATIVE, não STEEL): o instanceColor MULTIPLICA a cor
    // do material — com STEEL, fora do CIGKV o colete/pele seria tingido
    // pela carcaça do mundo (contrato F6: base neutra sempre).
    put('torso', W * ZU_TRAIN.WAGON_CAPACITY, geo.torso, OPERATIVE);
    // Reteste 08-12 — a cabeça do passageiro usava OPERATIVE (metal .82):
    // a instanceColor de pele (tons quentes) sobre base metálica lia como
    // ESFERA DOURADA sob o sol — a "figura dourada" vista ao vivo no Zu.
    // PEOPLE (metal .02, rough .75) é o material de pele fosca já usado nos
    // antebraços/mãos do mesmo passageiro; o capacete escuro completa a leitura.
    // (Rebase #467: a #462 reescreve este arquivo — PEOPLE + capacete aplicados
    // na linha nova dela; o torso segue OPERATIVE, base neutra do contrato F6.)
    put('head', W * ZU_TRAIN.WAGON_CAPACITY, geo.head, PEOPLE);
    put('helmet', W * ZU_TRAIN.WAGON_CAPACITY, geo.helmet, PM.DARK); // capacete fosco (100 — segue a cabeça)
    // F72 — anatomia do ocupante SENTADO (7 coletores novos — cápsulas com
    // juntas esféricas): pelve, coxas, canelas, pés, braços, antebraços, mãos.
    // F9a — 1 draw call por parte × 100 lugares (2 por membro par = 200
    // instâncias): os passageiros existem em TODOS os vagões do protocolo.
    put('pelvis', W * ZU_TRAIN.WAGON_CAPACITY, geo.pelvis, PEOPLE); // uniforme/bota por instância
    put('thigh', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.thigh, PEOPLE); // uniforme/bota por instância
    put('shin', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.shin, PEOPLE); // uniforme/bota por instância
    put('foot', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.foot, PEOPLE); // uniforme/bota por instância
    put('upperArm', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.upperArm, PEOPLE);
    put('forearm', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.forearm, PEOPLE);
    put('hand', W * ZU_TRAIN.WAGON_CAPACITY * 2, geo.hand, PEOPLE);
    // P1.1 — tier HERÓI: 10 coletores p/ os 10 lugares do vagão da câmera
    // (gramática v2 em passenger3d.js). Os +10 draw calls são compensados
    // fundindo peças estáticas da locomotiva (LITWIN/AMBER) — teto de 147
    // intacto, pinado em test/p11-passageiro-heroi.test.js.
    addHeroPassengerCollectors(bucket, put);
    // F71 — piers da parede envidraçada (18: 10 na face −Z + 8 na face +Z)
    put('pier', 18, geo.pier, PANEL); // parede interna no painel do tema (não na cor da carcaça)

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
    // F71 — span do deck para a ESTEIRA DA VIA (pilares/mastros enrolados)
    const deckMin = deck.position.x - 106, deckSpan = 212;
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
      // F70 — catenária: mastro + braço cantilever ALINHADOS aos pilares
      add('mast', px, TRACK_Y + 2.65, -2.75);      // deck (3.0) → acima do fio (8.3)
      add('arm', px, 8.02, -1.375);                // cantilever: mastro → sobre a via
    }
    // F71 — ossos da via ENROLADA: pilares/capiteis/mastros/braços deslizam e
    // se enrolam no deck (repetição infinita — paralaxe real da viagem)
    for (const name of ['pillar', 'pierCap', 'mast', 'arm']) {
      const im = bucket[name];
      const xs = [], ys = [], zs = [];
      for (let i = 0; i < im.count; i++) {
        const m = new THREE.Matrix4();
        im.getMatrixAt(i, m);
        const p = new THREE.Vector3();
        m.decompose(p, new THREE.Quaternion(), new THREE.Vector3());
        xs.push(p.x); ys.push(p.y); zs.push(p.z);
      }
      this._trackWrapped.push({ im, xs, ys, zs, min: deckMin, span: deckSpan });
    }
    // F70 — travessas (dormantes) sob os trilhos + FIO DE CONTATO da catenária
    const sleeperBaseX = [];
    for (let i = 0; i < SLEEPER_COUNT; i++) {
      const sx = deck.position.x - 106 + .325 + i * .65;
      sleeperBaseX.push(sx);
      add('sleeper', sx, TRACK_Y - .05, 0);
    }
    // F71 — ossos da via de shift UNIFORME: travessas deslizam para trás
    this._trackUniform.push({ im: bucket.sleeper, xs: sleeperBaseX, ys: sleeperBaseX.map(() => TRACK_Y - .05), zs: sleeperBaseX.map(() => 0) });
    const wire = new THREE.Mesh(new THREE.BoxGeometry(212, .05, .05), DARK);
    wire.position.set(deck.position.x, 8.1, 0);    // pantógrafo toca por baixo (cabeça 8.08)
    g.add(wire);

    // ---- bogies: castelo + 4 rodas sobre os trilhos (todo veículo roda) ----
    // F70 — cada roda/lug registra o descritor de base (índice de instância
    // determinístico); update() aplica o SPIN puro (rolamento real) por frame.
    this._wheels = []; this._hubs = [];
    const addBogies = (cx) => {
      for (const bx of [cx - 4.5, cx + 4.5]) {
        add('frame', bx, BOGIE_Y, 0);
        for (const wx of [bx - .55, bx + .55]) for (const side of [-1, 1]) {
          dummy.position.set(wx, TRACK_Y + WHEEL_R, side * WHEEL_GAUGE);
          dummy.rotation.set(Math.PI / 2, 0, 0); // eixo → Z (rola no X)
          dummy.updateMatrix();
          bucket.wheel.setMatrixAt(bucket.wheel.count++, dummy.matrix);
          this._wheels.push({ x: wx, y: TRACK_Y + WHEEL_R, z: side * WHEEL_GAUGE });
          // lug do aro: raio .2 no plano da roda (face externa) — rotação visível
          dummy.position.set(wx + .2, TRACK_Y + WHEEL_R, side * (WHEEL_GAUGE + .095));
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bucket.hub.setMatrixAt(bucket.hub.count++, dummy.matrix);
          this._hubs.push({ x: wx, y: TRACK_Y + WHEEL_R, z: side * (WHEEL_GAUGE + .095) });
        }
      }
    };

    // ---- vagões de passageiros: carcaça + calota + janelas + portas + lituraria ----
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
    // piso + teto + anteparas — FUNDIDOS com detalhe (upgrade vagão
    // 2026-12-14: as caixas lisas liam como cenário de papelão no print;
    // mesmos meshes únicos, zero draw call nova)
    const floorGeo = mergeGeometries([
      new THREE.BoxGeometry(WAGON_LEN, .3, 3.4),
      // corredor central antiderrapante + canais laterais + juntas transversais
      new THREE.BoxGeometry(WAGON_LEN - .4, .025, .92).translate(0, .16, 0),
      new THREE.BoxGeometry(WAGON_LEN - .4, .02, .34).translate(0, .155, -1.28),
      new THREE.BoxGeometry(WAGON_LEN - .4, .02, .34).translate(0, .155, 1.28),
      ...[-6, -3, 0, 3, 6].map((dx) => new THREE.BoxGeometry(.07, .03, 3.2).translate(dx, .16, 0)),
    ]);
    addM(wagon0, floorGeo, FLOOR_C, { y: FLOOR_Y - .15 });
    const ceilGeo = mergeGeometries([
      new THREE.BoxGeometry(WAGON_LEN, .28, 3.4),
      // nervuras longitudinais + calhas das barras de luz
      ...[-1.15, 1.15].map((dz) => new THREE.BoxGeometry(WAGON_LEN - .6, .07, .3).translate(0, -.17, dz)),
      ...[-3.4, 2.6].map((dx) => new THREE.BoxGeometry(6.9, .06, .58).translate(dx, -.16, 0)),
      ...[-6, -3, 0, 3, 6].map((dx) => new THREE.BoxGeometry(.14, .06, 3.2).translate(dx, -.16, 0)),
    ]);
    addM(wagon0, ceilGeo, PANEL_D, { y: FLOOR_Y + 2.55 });
    // anteparas com porta de intercomunicação emoldurada (fundo do salão
    // deixa de ser parede preta lisa)
    const bulkGeo = mergeGeometries([
      new THREE.BoxGeometry(.16, 2.55, 3.4),
      new THREE.BoxGeometry(.1, 2.05, 1.0).translate(.1, -.22, 0), // folha da porta
      new THREE.BoxGeometry(.06, .62, .52).translate(.16, .42, 0), // janela da porta
      new THREE.BoxGeometry(.07, .07, .3).translate(.17, -.25, .32), // maçaneta/barra
      new THREE.BoxGeometry(.08, .5, 3.2).translate(.1, -1.02, 0), // rodapé reforçado
    ]);
    addM(wagon0, bulkGeo, PANEL, { x: -7.92, y: FLOOR_Y + 1.27 }); // antepara traseira
    addM(wagon0, bulkGeo, PANEL, { x: 7.92, y: FLOOR_Y + 1.27, ry: Math.PI }); // parede da cabine
    // F71 — PAREDES ENVIDRAÇADAS por dentro: piers instanciados (colunas entre
    // janelas, peitoril e verga) substituem as paredes cheias — o VIDRO
    // (WINGLASS, agora centrado no plano da parede) fica visível DOS DOIS
    // LADOS e o mundo/a esteira passam através dele por dentro.
    const pierIM = bucket.pier;
    const pierAt = (x0, x1, y0, y1, z) => {
      dummy.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
      dummy.scale.set(x1 - x0, y1 - y0, .16);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      pierIM.setMatrixAt(pierIM.count++, dummy.matrix);
      dummy.scale.setScalar(1);
    };
    // face −Z: colunas + peitoril/verga nos 3 vãos envidraçados (WIN_XS)
    for (const [x0, x1] of [[-8, -7.45], [-4.65, -1.05], [1.05, 4.65], [7.45, 8]]) pierAt(x0, x1, FLOOR_Y, FLOOR_Y + 2.55, -1.62);
    for (const [x0, x1] of [[-7.45, -4.65], [-1.05, 1.05], [4.65, 7.45]]) {
      pierAt(x0, x1, FLOOR_Y, FLOOR_Y + 1.225, -1.62);        // peitoril
      pierAt(x0, x1, FLOOR_Y + 2.075, FLOOR_Y + 2.55, -1.62); // verga
    }
    // face +Z: colunas + peitoril/verga ao redor do vão da porta SSOT (1.2..4.2)
    for (const [x0, x1] of [[-8, -7.25], [-1.55, 1.2], [4.2, 4.65], [7.45, 8]]) pierAt(x0, x1, FLOOR_Y, FLOOR_Y + 2.55, 1.62);
    for (const [x0, x1] of [[-7.25, -1.55], [4.65, 7.45]]) {
      pierAt(x0, x1, FLOOR_Y, FLOOR_Y + 1.225, 1.62);
      pierAt(x0, x1, FLOOR_Y + 2.075, FLOOR_Y + 2.55, 1.62);
    }
    addM(wagon0, new THREE.BoxGeometry(.14, 2.55, .2), DARK, { x: 1.13, y: FLOOR_Y + 1.27, z: 1.66 }); // ombreira esq.
    addM(wagon0, new THREE.BoxGeometry(.14, 2.55, .2), DARK, { x: 4.27, y: FLOOR_Y + 1.27, z: 1.66 }); // ombreira dir.
    addM(wagon0, new THREE.BoxGeometry(DOOR_W + .3, .35, .16), STEEL, { x: DOOR_X0 + DOOR_W / 2, y: FLOOR_Y + 2.37, z: 1.62 }); // viga
    // janelas do vagão 0 (mesmo ritmo WIN_XS; +Z evita o vão da porta)
    // F71 — VIDRO REAL centrado no plano da parede (visível dos DOIS lados)
    for (const side of [-1, 1]) {
      const xs = side === 1 ? [-6.8, -5.6, -4.4, -3.2, -2.0, 5.1, 6.0, 7.0] : WIN_XS;
      for (const wx of xs) {
        const win = addM(wagon0, new THREE.BoxGeometry(.9, .85, .07), WINGLASS, { x: wx, y: FLOOR_Y + 1.65, z: side * 1.62 });
        win.material = WINGLASS;
      }
    }
    // folhas deslizantes (abrem para os lados na fase 'portas' — contrato Task 53)
    this.doorL = addM(wagon0, geo.leaf.clone(), AMBER, { x: DOOR_X0 + DOOR_W / 4, y: FLOOR_Y + 1.05, z: 1.68 });
    this.doorR = addM(wagon0, geo.leaf.clone(), AMBER, { x: DOOR_X0 + 3 * DOOR_W / 4, y: FLOOR_Y + 1.05, z: 1.68 });
    this.doorL.material = AMBER; this.doorR.material = AMBER;
    this.doorL.userData.window = addM(this.doorL, geo.pane.clone(), GLASS, { y: .45 });
    this.doorR.userData.window = addM(this.doorR, geo.pane.clone(), GLASS, { y: .45 });
    // interior: luzes de teto, ar-condicionado + vents, passeros e lugares
    // F9a — as barras de luz do teto ganham material PRÓPRIO (clone do LITWIN):
    // a luz de emergência do evento anima ESTE material (zero draw call nova;
    // o LITWIN compartilhado com a locomotiva não é tocado).
    const cabBarMat = mat(0xffcf7a, { metal: .1, rough: .3, emissive: this.dressing.windowGlow, emissiveIntensity: 1.5 });
    this._cabBarMat = cabBarMat;
    this._cabLightBars = [];
    for (const lx of [-3.4, 2.6]) this._cabLightBars.push(addM(wagon0, geo.light, cabBarMat, { x: lx, y: FLOOR_Y + 2.35, z: 0 }));
    addM(wagon0, geo.vent, DARK, { x: 1.2, y: 8.52, z: 0 });   // vent do teto (sobre a calota)
    addM(wagon0, geo.vent, DARK, { x: 2.1, y: 8.52, z: 0 });
    for (const px of [0.7, 4.7]) addM(wagon0, new THREE.CylinderGeometry(.03, .03, 2.2, 8), RUBBER, { x: px, y: FLOOR_Y + 1.1, z: 1.35 });
    addM(wagon0, new THREE.BoxGeometry(12, .05, .05), RUBBER, { x: -1.5, y: FLOOR_Y + 1.85, z: -1.35 });
    // F70 — LUZ REAL da cabine: 2 PointLights sob as barras de luz, na cor do
    // tema do mundo (default CIGKV quente 0xffd9a0). F9a — refs guardadas: o
    // EVENTO do ring muda a cor/intensidade (alarme + luz do incidente).
    this._cabLights = [];
    for (const lx of [-3.4, 2.6]) {
      const cab = new THREE.PointLight(this.dressing.light, 22, 11, 1.65);
      cab.position.set(lx, FLOOR_Y + 2.15, 0);
      wagon0.add(cab);
      this._cabLights.push(cab);
    }
    // F9a — REVESTIMENTO instanciado (1 draw call — caixa unitária escalada
    // por instância + cor por instância, como os piers F71): lambril
    // rebitado (2), faixas antiderrapantes (3), nervuras do teto (3) e
    // bagageiro (1) — tudo na cor do tema do mundo (default CIGKV). Os
    // vagões traseiros recebem bancos + passageiros (visíveis pelo vidro);
    // o revestimento completo vive no vagão da câmera, onde o jogador está.
    // A luz de emergência do evento é a BARRA DE LUZ do teto (material
    // próprio _cabBarMat — zero draw call nova).
    const color = new THREE.Color();
    const dressIM = bucket.dressPanel;
    const dressSpecs = [
      // [x, y, z, sx, sy, sz, cor]
      [-.2, FLOOR_Y + .55, -1.56, 15.6, .5, .08, this.dressing.panel],
      [-.2, FLOOR_Y + .55, 1.56, 15.6, .5, .08, this.dressing.panel],
      [-5.5, FLOOR_Y + .02, 0, .5, .02, 2.9, this.dressing.panelDark],
      [-2.2, FLOOR_Y + .02, 0, .5, .02, 2.9, this.dressing.panelDark],
      [1.1, FLOOR_Y + .02, 0, .5, .02, 2.9, this.dressing.panelDark],
      [-5.0, FLOOR_Y + 2.52, 0, .18, .06, 3.3, this.dressing.panelDark],
      [0.0, FLOOR_Y + 2.52, 0, .18, .06, 3.3, this.dressing.panelDark],
      [5.0, FLOOR_Y + 2.52, 0, .18, .06, 3.3, this.dressing.panelDark],
      [-2.2, FLOOR_Y + 1.95, -1.15, 12, .06, .8, this.dressing.benchSlat],
    ];
    dressSpecs.forEach(([x, y, z, sx, sy, sz, hex], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      dressIM.setMatrixAt(i, dummy.matrix);
      dressIM.setColorAt(i, color.setHex(hex));
    });
    dressIM.count = dressSpecs.length;
    dressIM.instanceColor.needsUpdate = true;
    this._dressIM = dressIM;
    // F9a — FX DO EVENTO instanciados (1 draw call cada): 6 bolsões de
    // fumaça + 3 chamas no fundo do vagão, ocultos (escala .001) até o
    // disparo; o update anima as matrizes pela fase do evento.
    const smokeIM = bucket.smokePuff, fireIM = bucket.fireFlame;
    this._smokeIM = smokeIM; this._fireIM = fireIM;
    this._smokeBase = [];
    for (let i = 0; i < 6; i++) {
      const bx = -6.5 + i * 2.2, by = FLOOR_Y + 2.0, bz = (i % 2 ? .6 : -.6);
      this._smokeBase.push({ x: bx, y: by, z: bz });
      dummy.position.set(bx, by, bz); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(.001); dummy.updateMatrix();
      smokeIM.setMatrixAt(i, dummy.matrix);
    }
    smokeIM.count = 6;
    this._fireBase = [];
    for (let i = 0; i < 3; i++) {
      const bx = -6.8 + i * .8, by = FLOOR_Y + .45, bz = -1.1;
      this._fireBase.push({ x: bx, y: by, z: bz });
      dummy.position.set(bx, by, bz); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(.001); dummy.updateMatrix();
      fireIM.setMatrixAt(i, dummy.matrix);
    }
    fireIM.count = 3;
    smokeIM.instanceMatrix.needsUpdate = true;
    fireIM.instanceMatrix.needsUpdate = true;
    // F9a — BANCOS CORRIDOS MILITARES (protocolo 10×10): 2 bancos por vagão
    // em TODOS os 10 vagões (base + encosto reto + 3 pés + barra de apoio);
    // o MARCADOR na borda do banco carrega a identidade do operativo
    // (lugar 0 = âmbar, o do jogador — wagonSeatOfIndex(0) = 0). Lugares
    // vazios escrevem escala 0 (invisíveis). A anatomia sentada continua a
    // MESMA (seatAnatomyPose na grade canônica): só o móvel mudou.
    const PLAYER_SEAT_HEX = this.dressing.playerMarker;
    const torsoIM = bucket.torso, headIM = bucket.head, helmetIM = bucket.helmet;
    this._torsoIM = torsoIM; this._headIM = headIM; this._helmetIM = helmetIM; // F70 — respiração por frame
    const N_SEATS = ZU_TRAIN.WAGONS * ZU_TRAIN.WAGON_CAPACITY;
    const occupied = occupiedBenchSeats(this.operativeCount);
    const occupiedByIndex = new Map(occupied.map((s) => [s.index, s]));
    // this._seats: 100 registros (um por lugar do protocolo); o update por
    // frame itera só `this._occupiedSeats` (quem está a bordo).
    this._seats = [];
    this._occupiedSeats = [];
    for (let w = 0; w < W; w++) {
      const cx = WAGON_CX(w);
      for (const side of [-1, 1]) {
        const sz = side === -1 ? -1.05 : 1.0;
        const bz = side === -1 ? -1.50 : 1.50;
        add('benchBase', cx - 2.2, FLOOR_Y + .24, sz);
        add('benchBack', cx - 2.2, FLOOR_Y + .60, bz);
        for (const lx of [-6.8, -2.2, 2.4]) add('benchLeg', cx + lx, FLOOR_Y + .12, sz);
        add('benchRail', cx - 2.2, FLOOR_Y + 1.85, sz + (side === -1 ? .55 : -.55));
      }
    }
    // escrita de instância OCULTA (escala 0, abaixo do piso — lugar vazio)
    const hide = (im, index) => {
      dummy.position.set(0, -100, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0);
      dummy.updateMatrix(); im.setMatrixAt(index, dummy.matrix);
    };
    for (let g = 0; g < N_SEATS; g++) {
      const wagon = Math.floor(g / ZU_TRAIN.WAGON_CAPACITY);
      const s = g % ZU_TRAIN.WAGON_CAPACITY;
      const anchor = CAMERA_WAGON_SEATS[s];                 // F72 — FONTE ÚNICA dos 10 lugares
      const wx = WAGON_CX(wagon);
      const sx = wx + anchor.sx, sz = anchor.sz;
      const face = anchor.face;                             // fileiras frente a frente
      const occ = occupiedByIndex.get(g);
      this._seats.push({ g, wagon, seat: s, sx, sz, wx, face, occupied: !!occ });
      if (occ) this._occupiedSeats.push({ g, wagon, seat: s, sx, sz, wx, face });
      const seatHex = g === 0 ? PLAYER_SEAT_HEX : PASSENGER_VEST_COLORS[g % PASSENGER_VEST_COLORS.length];
      // marcador de identidade na borda do banco (ocupado = cor do colete)
      if (occ) {
        dummy.position.set(sx, FLOOR_Y + .315, sz + face * .36);
        dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
        bucket.benchMarker.setMatrixAt(g, dummy.matrix);
        bucket.benchMarker.setColorAt(g, color.setHex(seatHex));
      } else hide(bucket.benchMarker, g);
      // F72 — estado inicial da anatomia SENTADA do lugar (o update reescreve
      // por frame com a respiração da SSOT; braços = colete, antebraços/mãos = pele)
      if (occ) {
        const p0 = seatAnatomyPose(s, 0, FLOOR_Y);
        // P1.1 — destino por tier (herói g<10, fundo g>=10), mesmo índice
        const write = (part, posePart, side = null) => {
          const [im, index] = passengerPartTarget(bucket, part, g, side);
          this.#writePart(im, index, posePart, wx);
        };
        write('pelvis', p0.parts.pelvis);
        for (const i of [0, 1]) {
          write('thigh', p0.parts[i === 0 ? 'thighL' : 'thighR'], i);
          write('shin', p0.parts[i === 0 ? 'shinL' : 'shinR'], i);
          write('foot', p0.parts[i === 0 ? 'footL' : 'footR'], i);
          write('upperArm', p0.parts[i === 0 ? 'upperArmL' : 'upperArmR'], i);
          write('forearm', p0.parts[i === 0 ? 'forearmL' : 'forearmR'], i);
          write('hand', p0.parts[i === 0 ? 'handL' : 'handR'], i);
        }
        // lugar herói ocupado: a instância de fundo nasce oculta (escala 0)
        if (isHeroPassengerSeat(g)) {
          hide(bucket.pelvis, g);
          for (const im of [bucket.thigh, bucket.shin, bucket.foot, bucket.upperArm, bucket.forearm, bucket.hand]) { hide(im, g * 2); hide(im, g * 2 + 1); }
        }
        // tronco gira com a face: a placa do colete/coldre são direcionais
        // (frente −z) — mesma lição da viseira na nuca (reteste 10-12)
        dummy.position.set(sx, FLOOR_Y + .65, sz);
        dummy.rotation.set(0, face >= 0 ? Math.PI : 0, 0);
        dummy.scale.setScalar(1); dummy.updateMatrix();
        passengerPartTarget(bucket, 'torso', g)[0].setMatrixAt(g, dummy.matrix);
        if (isHeroPassengerSeat(g)) hide(torsoIM, g);
        paintPassenger(bucket, g, color); // colete/pele/uniforme/luva/bota
        if (g === 0) bucket.heroTorso.setColorAt(g, color.setHex(PLAYER_SEAT_HEX)); // identidade do jogador
        // Reteste 10-12 (achado 3) — a cabeça/capacete OLHA para a face do
        // lugar (ry = π p/ face +1): a viseira e o nariz esculpido são
        // direcionais (frente −z) e a matriz antiga usava só o headYaw
        // (±.16), então a fileira −Z (face +1, METADE dos passageiros)
        // andava com a viseira NA NUCA e a pele nua para o corredor — a
        // bola dourada que o celular via. O capacete segue a MESMA matriz.
        dummy.position.set(sx, FLOOR_Y + 1.14, sz);
        dummy.rotation.set(0, face >= 0 ? Math.PI : 0, 0);
        dummy.scale.setScalar(1); // hide() do fundo zerou a escala do dummy
        dummy.updateMatrix();
        passengerPartTarget(bucket, 'head', g)[0].setMatrixAt(g, dummy.matrix);
        passengerPartTarget(bucket, 'helmet', g)[0].setMatrixAt(g, dummy.matrix); // capacete na MESMA matriz da cabeça
        if (isHeroPassengerSeat(g)) { hide(headIM, g); hide(helmetIM, g); }
      } else {
        hide(bucket.pelvis, g);
        for (const im of [bucket.thigh, bucket.shin, bucket.foot, bucket.upperArm, bucket.forearm, bucket.hand]) { hide(im, g * 2); hide(im, g * 2 + 1); }
        hide(torsoIM, g); hide(headIM, g); hide(helmetIM, g);
        // P1.1 — lugar herói vazio: coletores herói também nascem ocultos
        if (isHeroPassengerSeat(g)) {
          for (const part of PASSENGER_PARTS) {
            const [im, index] = passengerPartTarget(bucket, part, g);
            hide(im, index);
            if (['thigh', 'shin', 'foot', 'upperArm', 'forearm', 'hand'].includes(part)) hide(im, index + 1);
          }
        }
      }
    }
    passengerColorsNeedUpdate(bucket);
    bucket.benchMarker.instanceColor.needsUpdate = true;
    // F72 — contagens REAIS da anatomia (#writePart escreve matrizes SEM
    // incrementar o count — o render exige o count explícito por coletor).
    // F9a — 100 lugares (10 vagões × 10), 200 instâncias por membro par.
    bucket.torso.count = N_SEATS;
    bucket.head.count = N_SEATS;
    bucket.helmet.count = N_SEATS;
    bucket.pelvis.count = N_SEATS;
    bucket.thigh.count = bucket.shin.count = bucket.foot.count = N_SEATS * 2;
    bucket.upperArm.count = bucket.forearm.count = bucket.hand.count = N_SEATS * 2;
    // P1.1 — contagens herói: 10 lugares (20 por membro par)
    for (const part of PASSENGER_PARTS) {
      const [im] = passengerPartTarget(bucket, part, 0);
      im.count = PASSENGER_HERO_SEATS * (['thigh', 'shin', 'foot', 'upperArm', 'forearm', 'hand'].includes(part) ? 2 : 1);
    }
    bucket.benchMarker.count = N_SEATS;
    this.collectors = bucket; // coletores inspecionáveis (testes/debug — 1 draw call cada)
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
    // P1.1 — peças ESTÁTICAS da locomotiva fundidas por material (LITWIN
    // 10 janelas → 1 mesh; AMBER pilot+lituraria 3 → 1 mesh): compensam
    // os 10 coletores herói do passageiro e mantêm o trem ≤ 147 draw
    // calls. Geometria/posição/material idênticos — só o agrupamento muda.
    const litwinParts = [];
    const amberParts = [new THREE.BoxGeometry(1.9, .8, 2.3).translate(-5.5, 3.85, 0)]; // pilot
    addM(loco, new THREE.BoxGeometry(.5, .24, .22), DARK, { x: -6.7, y: 3.9 });             // engate
    for (const side of [-1, 1]) {
      addM(loco, new THREE.BoxGeometry(.8, .5, .07), GLASS, { x: -3.35, y: 5.8, z: side * 1.51 }); // janela da cabine
      addM(loco, new THREE.CylinderGeometry(.17, .17, .14, 10), GLOW, { x: -6.5, y: 4.05, z: side * .7, rz: Math.PI / 2 }); // farol
      addM(loco, new THREE.BoxGeometry(.16, .14, .12), GLOW, { x: -5.9, y: 5.9, z: side * .72 }); // lanterna de posição
      addM(loco, new THREE.BoxGeometry(11.0, .55, .14), DARK, { x: .8, y: 4.28, z: side * 1.5 }); // saia
      for (const wx of [-1.9, -.7, .5, 1.7, 2.9]) litwinParts.push(new THREE.BoxGeometry(.62, .75, .07).translate(wx, 5.6, side * 1.51)); // salão
      for (const leaf of [-.31, .31]) {
        addM(loco, new THREE.BoxGeometry(.6, 1.9, .09), DARK, { x: 4.6 + leaf, y: 5.15, z: side * 1.56 }); // porta de serviço
      }
      amberParts.push(new THREE.BoxGeometry(9.4, .16, .06).translate(1.6, 4.9, side * 1.52)); // lituraria
      addM(loco, new THREE.BoxGeometry(8.8, .12, .06), GLOW, { x: 1.6, y: 4.55, z: side * 1.52 }); // stripe
    }
    addM(loco, mergeGeometries(litwinParts), LITWIN);
    addM(loco, mergeGeometries(amberParts), AMBER);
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
    // F70 — FAÍSCA da captação no pantógrafo (padrão determinístico da SSOT)
    const pantoMat = new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xfff3d0, emissiveIntensity: 0 });
    const pantoGlow = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 8), pantoMat);
    pantoGlow.position.set(1.9, 1.5, 0);
    pantoGlow.scale.setScalar(.001);
    pg.add(pantoGlow);
    this._pantoGlow = pantoGlow;
    // F70 — FAROL real: SpotLight no nariz + cone volumétrico (fascia adiante;
    // nariz em −X do frame do loco = FRENTE depois do rotation.y = π)
    const headlight = new THREE.SpotLight(0xffe9c4, 0, 72, .46, .5, 1.55);
    headlight.position.set(-6.6, 4.6, 0);
    const hlTarget = new THREE.Object3D();
    hlTarget.position.set(-26, 1.0, 0);
    loco.add(hlTarget);
    headlight.target = hlTarget;
    loco.add(headlight);
    this.headlight = headlight;
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 12, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: .075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    beam.rotation.z = -Math.PI / 2; // ápice no farol (−6.6) → base adiante (−18.6)
    beam.position.set(-12.6, 4.45, 0);
    beam.userData.headlightBeam = true;
    loco.add(beam);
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
    // F70 — refs de instanciados consumidos pelo update (spin/lugs)
    this._wheelIM = bucket.wheel; this._hubIM = bucket.hub;
    // F72 — refs da anatomia dos passageiros (update por frame)
    this._pelvisIM = bucket.pelvis; this._thighIM = bucket.thigh; this._shinIM = bucket.shin;
    this._footIM = bucket.foot; this._upperArmIM = bucket.upperArm;
    this._forearmIM = bucket.forearm; this._handIM = bucket.hand;
    // P1.1 — refs herói (update/testes): mesmos índices globais 0..9
    this._heroTorsoIM = bucket.heroTorso; this._heroHeadIM = bucket.heroHead;
    this._heroHelmetIM = bucket.heroHelmet;
  }

  // F72 — escrita de UMA parte anatômica no InstancedMesh (Euler → matriz;
  // escala 1 — as proporções vivem nas geometrias compartilhadas).
  // F9a — `dx` desloca a parte ao longo do trem (vagão w ≠ 0): a anatomia é
  // definida no frame LOCAL do vagão (seatAnatomyPose) e o vagão translada.
  #writePart(im, index, part, dx = 0) {
    const d = this._dummy;
    d.position.set(part.x + dx, part.y, part.z);
    d.rotation.set(part.rx, part.ry, part.rz);
    d.scale.setScalar(1);
    d.updateMatrix();
    im.setMatrixAt(index, d.matrix);
  }

  // Elapsed sincronizado (online) e avanço por frame (a bordo).
  update(dt) {
    if (this.done) return;
    this.#drive(dt);
  }

  // Núcleo da viagem a bordo (contrato Task 53/68 — intocado). F71: o bloco
  // de ÁUDIO sai de #updateRideFx e vive aqui (o mesmo FX roda na partida com
  // contrato próprio, sem duplicar gatilhos canônicos do onboard).
  #drive(dt) {
    this.elapsedMs += dt * 1000;
    this._fxMs = this.elapsedMs;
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
    // F70 — REALISMO: sway ∝ VELOCIDADE real (derivada analítica da pose SSOT)
    // + impulso vertical no CLACK dos juntas (decai exponencial, pousa suave)
    this._speedNorm = trainSpeedNormAt(this.elapsedMs, this.routeFrame.len);
    this.sway = (Math.sin(this.elapsedMs / 1000 * 2.2) * 0.022 + Math.sin(this.elapsedMs / 1000 * 5.1) * 0.008) * (0.3 + 0.7 * this._speedNorm);
    this._bounce *= Math.exp(-dt * 7);
    this.bounceY = -0.035 * this._bounce;
    this.group.position.y = this.bounceY;
    // F71 — FX de realismo com a via TOTAL percorrida (esteira da via incluída)
    this.#updateRideFx(traveledAt(this.elapsedMs, this.routeFrame.len));
    // — SOM PROCEDURAL (audio injetado; mock-safe com ?. e sem estado rígido)
    const A = this.audio, el = this.elapsedMs, len = this.routeFrame.len;
    if (A) {
      if (!this._rumbleOn) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE);
        this._rumbleOn = true; this._rumbleT = el;
      } else if (el - (this._rumbleT ?? 0) >= 800) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE + ZU_RIDE_FX.RUMBLE_SPEED_GAIN * this._speedNorm);
        this._rumbleT = el;
      }
      const idxA = railJointIndex(traveledAt(el, len));
      if (idxA !== this._lastClackIdx && this._speedNorm > .12) {
        this._lastClackIdx = idxA;
        A.railClack?.(this._speedNorm);
      }
      if (this.phase === 'em_rota' && !this._whistled) { this._whistled = true; A.trainWhistle?.(); }
      if (this.phase === 'portas' && !this._doorSounded) { this._doorSounded = true; A.door?.(true, 0, 'metal'); }
      // freio na chegada: velocidade caiu para quase parar APÓS a rota alta
      if (!this._braked && el >= ZU_TRAIN.ARRIVAL_MS - 600 && this._speedNorm < .06 && traveledAt(el, len) > len * .8) {
        this._braked = true;
        A.brakeHiss?.();
      }
    }
    // chegada: pequeno assentamento e handover da câmera
    if (this.elapsedMs >= ZU_TRAIN.ARRIVAL_MS + 900) this.end('arrived');
  }

  // F70/F71 — FX de realismo por frame (todas as fontes PURAS da SSOT
  // zuRideFx). `totalTraveled` = via TOTAL (rota + partida) — a MESMA via que
  // governa spin, clack e ESTEIRA. Custo O(96+96+20+362) de escritas de
  // matriz — zero alocação além do dummy.
  #updateRideFx(totalTraveled) {
    const el = this._fxMs, len = this.routeFrame.len;
    const dummy = this._dummy;
    // — RODAS + LUGS: rolamento REAL da via TOTAL (distância/raio; sinal canônico)
    if (this._wheelIM && this._wheels.length) {
      const spin = (Math.max(0, totalTraveled) / ZU_RIDE_FX.WHEEL_R_DEFAULT) * ZU_RIDE_FX.WHEEL_SPIN_SIGN;
      this._qSpin.setFromAxisAngle(this._AXIS_Z, spin).multiply(this._qBase);
      for (let i = 0; i < this._wheels.length; i++) {
        const w = this._wheels[i];
        dummy.position.set(w.x, w.y, w.z);
        dummy.quaternion.copy(this._qSpin);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this._wheelIM.setMatrixAt(i, dummy.matrix);
        const h = this._hubs[i];
        dummy.position.set(h.x + .2 * Math.cos(spin), h.y + .2 * Math.sin(spin), h.z);
        dummy.rotation.set(0, 0, spin); // lug gira no plano da roda (visível)
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this._hubIM.setMatrixAt(i, dummy.matrix);
      }
      this._wheelIM.instanceMatrix.needsUpdate = true;
      this._hubIM.instanceMatrix.needsUpdate = true;
    }
    // — PASSAGEIROS VIVOS: respiração + olhar por lugar (protocolo 10×10)
    // F9a — só os lugares OCUPADOS respiram por frame (os vazios já nasceram
    // com escala 0); a fase de respiração usa o índice GLOBAL (g) para os
    // vagões nunca sincronizarem entre si; a anatomia translada ao vagão (wx).
    if (this._torsoIM && this._occupiedSeats.length) {
      const bucket = this.collectors;
      for (const st of this._occupiedSeats) {
        const g = st.g;
        const br = seatBreathAt(g, el);
        // P1.1 — mesmas matrizes, destino por tier (herói g<10)
        const target = (part, side = null) => passengerPartTarget(bucket, part, g, side);
        dummy.position.set(st.sx, FLOOR_Y + .65 + br.bobY, st.sz);
        dummy.rotation.set(0, st.face >= 0 ? Math.PI : 0, 0); // colete p/ a face do lugar
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        target('torso')[0].setMatrixAt(g, dummy.matrix);
        dummy.position.set(st.sx, FLOOR_Y + 1.14 + br.bobY * 1.15, st.sz);
        dummy.rotation.set(0, (st.face >= 0 ? Math.PI : 0) + br.headYaw, 0); // viseira/nariz p/ a face do lugar (achado 3)
        dummy.updateMatrix();
        target('head')[0].setMatrixAt(g, dummy.matrix);
        target('helmet')[0].setMatrixAt(g, dummy.matrix); // capacete segue a cabeça
        // F72 — anatomia SENTADA por frame: respiração nos membros superiores
        // (pelve/braços seguem o corpo) e pernas estáticas (a coxa não sobe
        // com o peito) — MESMA fonte pura do estado inicial do build
        const an = seatAnatomyPose(st.seat, el, FLOOR_Y);
        const wx = st.wx;
        const write = (part, posePart, side = null) => {
          const [im, index] = target(part, side);
          this.#writePart(im, index, posePart, wx);
        };
        write('pelvis', an.parts.pelvis);
        for (const i of [0, 1]) {
          write('thigh', an.parts[i === 0 ? 'thighL' : 'thighR'], i);
          write('shin', an.parts[i === 0 ? 'shinL' : 'shinR'], i);
          write('foot', an.parts[i === 0 ? 'footL' : 'footR'], i);
          write('upperArm', an.parts[i === 0 ? 'upperArmL' : 'upperArmR'], i);
          write('forearm', an.parts[i === 0 ? 'forearmL' : 'forearmR'], i);
          write('hand', an.parts[i === 0 ? 'handL' : 'handR'], i);
        }
      }
      for (const part of PASSENGER_PARTS) {
        bucket[part].instanceMatrix.needsUpdate = true;
        passengerPartTarget(bucket, part, 0)[0].instanceMatrix.needsUpdate = true;
      }
    }
    // — LUZ: farol com fade-in canônico + faísca do pantógrafo na captação
    if (this.headlight) this.headlight.intensity = headlightIntensityAt(el);
    if (this._pantoGlow) {
      const fl = pantographFlashAt(el);
      this._pantoGlow.material.emissiveIntensity = fl.on ? 2.4 * fl.intensity : 0;
      this._pantoGlow.scale.setScalar(fl.on ? .6 + 1.1 * fl.intensity : .001);
    }
    // — CLACK dos juntas dos trilhos: impulso vertical NUNCA depende de áudio
    // (visual determinístico da SSOT; o som é só uma camada sobre o mesmo evento)
    const idx = railJointIndex(totalTraveled);
    if (idx !== this._jointIdx) {
      this._jointIdx = idx;
      if (this._speedNorm > .12) this._bounce = Math.min(1, .4 + .6 * this._speedNorm);
    }
    // — F71 — ESTEIRA DA VIA: travessas/pilares/mastros PASSAM pelo trem
    this.#applyTrack(totalTraveled);
    // — F9a — EVENTO DO ZU (luz/fumaça/fogo/tremor/som do incidente sorteado)
    this.#updateZuEvent();
  }

  // F9a — EVENTO DO ZU: luz/fumaça/fogo/tremor/som do incidente sorteado.
  // Chamado por #updateRideFx (viagem E partida — o trem segue visível após
  // o handover). Transições de estado disparam o áudio UMA vez; o visual é
  // função do estado + elapsed (sem estado novo por frame). Sem zuEvent
  // (online sem autoridade do evento, ou teste legado) → idle, zero efeito.
  #updateZuEvent() {
    const ev = this.zuEvent;
    const state = zuEventStateAt(ev, this._fxMs);
    const prev = this._eventState;
    this._eventState = state;
    if (!ev) { this.eventShake = 0; return; }
    const A = this.audio;
    if (state !== prev) {
      if (state === 'warn') {
        A?.alarmSiren?.(true);
      } else if (state === 'active') {
        if (ev.kind === 'acidente') A?.metalCrash?.(0);
        if (ev.kind === 'bomba') { A?.explosion?.(0); A?.tinnitus?.(2.5); }
        if (ev.kind === 'incendio' || ev.kind === 'gas') A?.survival?.('smoke', true, { intensity: .8 });
      } else if (state === 'done') {
        A?.alarmSiren?.(false);
        if (ev.kind === 'incendio' || ev.kind === 'gas') A?.survival?.('smoke', false);
      }
    }
    const el = this._fxMs;
    // — LUZ: aviso pisca âmbar; disparo = cor do evento pulsante; depois, volta
    const flick = 0.5 + 0.5 * Math.sin(el / 90);
    for (const cab of this._cabLights ?? []) {
      if (state === 'warn') {
        cab.color.setHex(0xffb020);
        cab.intensity = 8 + 14 * flick;
      } else if (state === 'active') {
        cab.color.setHex(ev.light);
        cab.intensity = 10 + 18 * flick;
      } else {
        cab.color.setHex(this.dressing.light);
        cab.intensity = 16;
      }
    }
    // — BARRA DE LUZ DO TETO (luz de emergência do evento — material próprio)
    if (this._cabBarMat) {
      const m = this._cabBarMat;
      if (state === 'warn' || state === 'active') {
        m.emissive.setHex(state === 'warn' ? 0xffb020 : ev.light);
        m.emissiveIntensity = 1.2 + 1.6 * flick;
      } else {
        m.emissive.setHex(this.dressing.windowGlow);
        m.emissiveIntensity = 1.15;
      }
    }
    // — FUMAÇA (instanciada): cresce e sobe durante o disparo, dissipa em 3 s
    const d = this._dummy;
    const activeK = state === 'active' ? Math.min(1, (el - ev.atMs) / 1200) : 0;
    const doneK = state === 'done' ? Math.max(0, 1 - (el - (ev.atMs + ev.visualMs)) / 3000) : 0;
    const smokeK = state === 'active' ? activeK : doneK;
    if (this._smokeIM) {
      for (let i = 0; i < 6; i++) {
        const b = this._smokeBase[i];
        const k = smokeK * (0.7 + 0.3 * Math.sin(i * 2.1));
        d.position.set(b.x, b.y + smokeK * (0.35 + (i % 3) * .12), b.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(Math.max(.001, k * 1.4));
        d.updateMatrix();
        this._smokeIM.setMatrixAt(i, d.matrix);
      }
      this._smokeIM.instanceMatrix.needsUpdate = true;
    }
    // — FOGO (instanciado): só incêndio/bomba, com tremor de chama
    const fireOn = !!(ev.fire && (state === 'active' || (state === 'done' && doneK > 0)));
    if (this._fireIM) {
      for (let i = 0; i < 3; i++) {
        const b = this._fireBase[i];
        const k = fireOn ? (0.8 + 0.5 * Math.sin(el / 70 + i * 1.9)) * (state === 'active' ? 1 : doneK) : 0;
        d.position.set(b.x, b.y, b.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(Math.max(.001, k));
        d.updateMatrix();
        this._fireIM.setMatrixAt(i, d.matrix);
      }
      this._fireIM.instanceMatrix.needsUpdate = true;
      this._fireIM.material.emissiveIntensity = 1.6 + 1.2 * Math.abs(Math.sin(el / 60));
    }
    // — TREMOR: sacode a câmera (visual puro — pose/física intactas)
    this.eventShake = state === 'active' ? ev.shake : (state === 'warn' ? 0.15 : 0);
  }

  // Estado atual do evento do ring ('idle'|'warn'|'active'|'done') — o HUD
  // (main3d.updateTrainHud) lê daqui para priorizar o aviso no status.
  eventState() {
    return zuEventStateAt(this.zuEvent, this._fxMs);
  }

  // F71 — ESTEIRA DA VIA: travessas deslizam (shift uniforme) e pilares/
  // capiteis/mastros/braços se ENROLAM no deck (repetição infinita).
  // Skip honesto: via total inalterada (dwell/parado) = zero escritas.
  #applyTrack(total) {
    const t = Math.max(0, Number(total) || 0);
    if (t === this._lastTrackTotal) return;
    this._lastTrackTotal = t;
    const dummy = this._dummy;
    const shiftS = trackShiftAt(t, ZU_RIDE_FX.SLEEPER_PITCH_M);
    for (const b of this._trackUniform) {
      for (let i = 0; i < b.xs.length; i++) {
        dummy.position.set(b.xs[i] + shiftS, b.ys[i], b.zs[i]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        b.im.setMatrixAt(i, dummy.matrix);
      }
      b.im.instanceMatrix.needsUpdate = true;
    }
    const shiftP = trackShiftAt(t, ZU_RIDE_FX.PIER_PITCH_M);
    for (const b of this._trackWrapped) {
      for (let i = 0; i < b.xs.length; i++) {
        dummy.position.set(trackWrapAt(b.xs[i], b.min, b.span, shiftP), b.ys[i], b.zs[i]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        b.im.setMatrixAt(i, dummy.matrix);
      }
      b.im.instanceMatrix.needsUpdate = true;
    }
  }

  // F71 — PARTIDA REAL: driver PÓS-HANDOVER (a câmera já é do jogador). O
  // comboio NUNCA evaporiza: quem saltou vê o trem terminar a viagem; na
  // estação ele PERMANECE (dwell canônico) e PARTE para frente — rodas/via/
  // luz/pantógrafo/som seguem as MESMAS fórmulas puras da SSOT. dispose() é
  // responsabilidade do dono (main3d) — somente quando gone().
  departStep(dt) {
    const len = this.routeFrame.len;
    if (this._departT == null) {
      // trem do saltador: a viagem canônica continua até a chegada
      if (this.elapsedMs < ZU_TRAIN.ARRIVAL_MS + 900) { this.#drive(dt); return; }
      this._departT = 0;                       // dwell na estação começa
      this.audio?.brakeHiss?.();               // solta do freio antes da partida
    }
    this._departT += dt * 1000;
    this._fxMs += dt * 1000;
    const dt0 = Math.max(0, this._departT - ZU_RIDE_FX.DEPART_DWELL_MS);
    const dTrav = departTraveledAt(dt0, len);
    const total = len + dTrav;
    const norm = departNormAt(dt0, len);
    this._speedNorm = norm;
    this.sway = (Math.sin(this._fxMs / 1000 * 2.2) * 0.022 + Math.sin(this._fxMs / 1000 * 5.1) * 0.008) * (0.3 + 0.7 * norm);
    this._bounce *= Math.exp(-dt * 7);
    this.bounceY = -0.035 * this._bounce;
    // pose: continua PARA FRENTE além do fim da rota (a estação fica para trás)
    const { ux, uz } = this.routeFrame;
    this.group.position.set(this.route.x1 + ux * dTrav, this.bounceY, this.route.z1 + uz * dTrav);
    this.group.rotation.y = this.routeFrame.heading;
    // glow dos caixotes permanece ACORDADO durante a partida (loot já vivo)
    for (const c of this.armoryCrates) c.glow.rotation.y += dt * 1.4;
    this.#updateRideFx(total);
    // — SOM PROCEDURAL da partida (contrato próprio do pós-handover)
    const A = this.audio;
    if (A) {
      if (!this._departRumble && dt0 > 0) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE);
        this._departRumble = true; this._rumbleT = this._departT;
      } else if (this._departRumble && this._departT - (this._rumbleT ?? 0) >= 800) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE + ZU_RIDE_FX.RUMBLE_SPEED_GAIN * norm);
        this._rumbleT = this._departT;
      }
      if (dt0 > 0 && !this._departWhistled) { this._departWhistled = true; A.trainWhistle?.(); }
      const idxA = railJointIndex(total);
      if (idxA !== this._lastClackIdx && norm > .12) { this._lastClackIdx = idxA; A.railClack?.(norm); }
    }
  }

  // F71 — true quando o ÚLTIMO vagão limpou a estação (via total ≥ alvo da
  // SSOT: max(1.3·len, 210 m) — comboio ~197 m + folga). O dono pode dispose()
  // sem evaporizar nada visível.
  gone() {
    if (this._departT == null) return false;
    return this._departT >= ZU_RIDE_FX.DEPART_DWELL_MS + departGoneMs(this.routeFrame.len);
  }

  // F72 — alterna cinema ↔ interior (POV sentado no lugar 0). Contrato:
  // default SEMPRE 'cinema' (Task 53/F71 bit a bit preservado).
  // 'exterior' (Lucas, 2026-12-29): depois do live action do CIGKV a
  // entrada Roblox NÃO volta — o filme dura 10 s e o trem só chega aos
  // 16 s, então os 6 s restantes são a chegada vista de fora, nunca o
  // interior com passageiros procedurais.
  setCameraMode(m) {
    if (m === 'cinema' || m === 'interior' || m === 'exterior') this.cameraMode = m;
    return this.cameraMode;
  }
  toggleCameraMode() {
    return this.setCameraMode(this.cameraMode === 'interior' ? 'cinema' : 'interior');
  }

  cameraPose(camera, mode = this.cameraMode) {
    if (mode === 'exterior') {
      // Chegada vista de fora (pós-live-action): três quartos pela frente,
      // lado da porta (+Z local = lateral SSOT do salto) — locomotiva,
      // vagão 0 e a porta no quadro, passageiros fora da vista. A câmera
      // acompanha o comboio; o mundo passa atrás e a estação entra no
      // quadro na chegada. Retrato e paisagem: distância folgada para o
      // vagão inteiro caber sem zoom.
      const pose = trainPoseAtInto(this.elapsedMs, this.route, this.pose);
      const { ux, uz, rx, rz } = this.routeFrame;
      this.cameraEye.set(
        pose.x + ux * 24 + rx * 18,
        FLOOR_Y + 4.6 + (this.bounceY ?? 0) * .6,
        pose.z + uz * 24 + rz * 18,
      );
      camera.position.copy(this.cameraEye);
      this.cameraLook.set(
        pose.x + ux * 2,
        FLOOR_Y + 1.1,
        pose.z + uz * 2,
      );
      camera.lookAt(this.cameraLook);
      camera.rotation.z += (this.sway ?? 0) * 0.3;
      return;
    }
    if (mode === 'interior') {
      // F72 — POV SENTADO: os olhos do passageiro do lugar 0 (âmbar — o
      // jogador). O olhar cruza o salão pela face do lugar e SAI pela banda de
      // janelas (vidro real F71): salão, co-passageiros e paisagem no quadro.
      // Sway/bounce do trem aplicados como na câmera cinematográfica.
      const pose = trainPoseAtInto(this.elapsedMs, this.route, this.pose);
      const { ux, uz, rx, rz } = this.routeFrame;
      const v = interiorEyeLocal(this.elapsedMs, 0, FLOOR_Y);
      this.cameraEye.set(
        pose.x + ux * v.eye.x + rx * v.eye.z,
        v.eye.y + (this.sway ?? 0) + (this.bounceY ?? 0) * .6,
        pose.z + uz * v.eye.x + rz * v.eye.z,
      );
      camera.position.copy(this.cameraEye);
      this.cameraLook.set(
        pose.x + ux * v.look.x + rx * v.look.z,
        v.look.y + (this.bounceY ?? 0) * .6,
        pose.z + uz * v.look.x + rz * v.look.z,
      );
      camera.lookAt(this.cameraLook);
      // F9a — tremor do evento do Zu (visual puro — soma ao sway, sem pose)
      camera.rotation.z += (this.sway ?? 0) * 0.6 + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
      return;
    }
    // câmera na porta (lado +Z local = lateral SSOT do salto): vê a rota e o Ring
    const pose = trainPoseAtInto(this.elapsedMs, this.route, this.pose);
    const { ux, uz, rx, rz } = this.routeFrame; // lateral da porta (MESMA fórmula da SSOT)
    const atDoor = this.phase === 'portas';
    const localX = atDoor ? DOOR_X0 + DOOR_W / 2 : -2.6; // na janela: junto à porta
    const outZ = atDoor ? 1.25 : 0.95;                   // na janela: colado ao vão
    this.cameraEye.set(
      pose.x + ux * localX + rx * outZ,
      FLOOR_Y + EYE_Y + (this.sway ?? 0) + (this.bounceY ?? 0) * .6,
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
    // F9a — tremor do evento do Zu (visual puro — soma ao sway, sem pose)
    camera.rotation.z += (this.sway ?? 0) * 0.6 + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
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

  // F9a — desliga o áudio do evento (alarme/fumaça) no handover/teardown —
  // best-effort, mock-safe: nunca deixa a sirene tocando após a viagem.
  #stopEventAudio() {
    this.audio?.alarmSiren?.(false);
    if (this.zuEvent?.kind === 'incendio' || this.zuEvent?.kind === 'gas') this.audio?.survival?.('smoke', false);
    this.eventShake = 0;
  }

  end(reason = 'done') {
    if (this.done) return;
    this.done = true;
    this.audio?.trainRumble?.(false); // F70 — rumble para no handover
    this.#stopEventAudio();
    this.onDone?.(reason);
  }
  dispose() {
    this.audio?.trainRumble?.(false); // F70 — teardown best-effort do rumble
    this.#stopEventAudio();
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}
