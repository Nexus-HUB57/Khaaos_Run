// Khaaos Run — COMBOIO DE CAMINHÕES DE GUERRA DO ZU: viagem a bordo
// (visual + câmera) — Ckesalth e Arukheea.
//
// Protocolo canônico de entrada dos Rings (SSOT src/shared/zuConvoy.js):
//   EMBARQUE → EM ROTA (muretas fechadas) → MURETA ABERTA (salto opcional
//   = entrada oficial, 1,5 m da carroceria) → CHEGADA (desembarque
//   escalonado a cada 5 s) → grace de 15 s → COMBATE LIVRE.
//
// Esta classe é APENAS apresentação (câmera na carroceria + 5 caminhões +
// operativos a bordo): nenhuma regra vive aqui — posições são a pose PURA
// compartilhada (convoyPoseAt / safeConvoyJumpPose) e as fases vêm da SSOT.
// O servidor/sim permanecem autoritativos; o salto sai por onJump()
// (offline: sim.doorJump; online: WS door_jump validado).
//
// O comboio é o MESMO protocolo do trem, trocando o veículo:
//   • 5 CAMINHÕES militares 6×6 em coluna única (pitch 20 m, coluna de 88 m),
//     cabine + carroceria ABERTA (caçamba com mureta baixa de 0,45 m — o
//     torso e a cabeça dos 20 ficam VISÍVEIS acima da mureta, de fora);
//   • 100 OPERATIVOS sentados em bancos laterais corridos (2×10 por
//     caminhão, fileiras frente a frente, como tropa em transporte militar),
//     com a anatomia sentada canônica (zuRideFx) na grade CONVOY_BED_SEATS;
//   • SEM trilho, SEM viaduto, SEM estação, SEM vagão de armamentos: a rota
//     é uma estrada de terra (faixa de terra batida ao longo de P0→P1), o
//     desembarque é em solo aberto e o loot segue o loot de mundo;
//   • CUSTO POR FRAME O(1): o comboio inteiro é UM grupo movido pela pose
//     pura; as partes repetidas vivem em InstancedMesh — 1 draw call por
//     tipo de peça (teto ≤ 147, como o trem; o comboio SUBSTITUI o trem
//     nestes mundos, nunca coexiste com ele).
//
// Gramática de construção (Fase 16 — vehicles3d.js): casco baixo + prisma +
// rodas cilíndricas com aro, tudo instanciado, zero GLTF externo. A base
// dos passageiros é NEUTRA (OPERATIVE 0x8f97a3, a antiga STEEL do trem):
// colete/pele por instanceColor — a lição da Fase 9a (torso tingido pela
// carcaça lia como "bola dourada") não se repete aqui.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; // Reteste 10-12 — viseira fundida no capacete do passageiro
import { resolveTrainTheme } from '../shared/zuTrainTheme.js';
import {
  ZU_CONVOY, LAST_TRUCK_STOP_MS, convoyDoorWindowOpen, convoyPoseAtInto,
  safeConvoyJumpPose, occupiedConvoySeats, convoySeatAnatomyPose,
  convoyEyeLocal, convoyDressing, zuConvoyPhase,
} from '../shared/zuConvoy.js';
// FX puros da viagem (velocidade/spin/respiração/farol/partida)
import {
  ZU_RIDE_FX, trainSpeedNormAt,
  traveledAt, seatBreathAt, headlightIntensityAt,
  departTraveledAt, departNormAt, departGoneMs,
} from '../shared/zuRideFx.js';
// Evento aleatório do ring (SSOT — estados puros, mesma gramática do trem)
import { zuEventStateAt } from '../shared/zuInterior.js';
// Relevo (Fase 23): a rota P0 sai da zona plana e a cauda da coluna de
// 88 m cai nas colinas — o grupo acompanha o terreno (elevação + pitch),
// senão os caminhões traseiros afundam (até 6 m no seed do reteste 10-12).
import { terrainHeightAt } from './terrain3d.js';

const FLOOR_Y = ZU_CONVOY.BED_FLOOR_Y; // 1,35 — piso da carroceria
const EYE_Y = 1.5;                     // altura do olhar dentro da carroceria
const TRUCK_CX = (t) => -(ZU_CONVOY.CONVOY_PITCH_M * t); // centro do caminhão t (0 = líder)
const BED_CX = -1.2;                   // centro da carroceria no frame do caminhão
const ROAD_BUMP_M = 12;                // solavanco da estrada a cada 12 m (sem trilho, sem clack)

function mat(color, { metal = 0.55, rough = 0.55, emissive = null, emissiveIntensity = 0, opacity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough,
    emissive: emissive ?? color, emissiveIntensity,
    transparent: opacity < 1, opacity,
  });
}

// Reteste 10-12 (achado 3) — NARIZ e QUEIXO esculpidos no crânio do
// passageiro (deslocamento gaussiano de vértices, mesma gramática do
// sculptSkullGeo de heads3d.js, em miniatura): a esfera lisa não tinha
// PERFIL — de lado, a cabeça era um círculo perfeito e, de frente, uma
// bola sem rosto. Esfera 12×10 (era 10×8): a coluna de vértices em
// phi=270° é o centro da face (frente −z). Nariz em θ≈108° (+1,4 cm),
// ponte em θ≈90° (+0,5 cm), queixo em θ≈144° (+1,0 cm). +80 tris por
// cabeça, zero draw call nova; a cabeça continua SphereGeometry (o teste
// F72 pinava o tipo) e r .15 (os testes de dourado pinam o raio).
function sculptPassengerHead(geo) {
  const pos = geo.attributes.position;
  const bumps = [
    // [x, y, z, amplitude, sigma] — alvos NA superfície da esfera r .15
    [0, -0.046, -0.143, 0.014, 0.035], // ponta do nariz (θ≈108°)
    [0, -0.005, -0.150, 0.005, 0.028], // ponte do nariz (θ≈90°)
    [0, -0.121, -0.088, 0.010, 0.035], // queixo/mento (θ≈144°)
  ];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z >= -0.02) continue; // só a face (frente −z)
    let d = 0;
    for (const [bx, by, bz, amp, sig] of bumps) {
      const dx = x - bx, dy = y - by, dz = z - bz;
      d += amp * Math.exp(-(dx * dx + dy * dy + dz * dz) / (2 * sig * sig));
    }
    if (d <= 0) continue;
    const len = Math.hypot(x, y, z) || 1;
    const k = 1 + d / len;
    pos.setXYZ(i, x * k, y * k, z * k);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

export class ConvoyRide {
  constructor({ scene, route, startAt = 0, onJump = null, onDone = null, onPhase = null, audio = null,
    // Comboio: mundo (default Ckesalth — o primeiro mundo de comboio),
    // tema no formato da #454 (quando injetado, veste as cores do mundo;
    // sem ele, usa o tema RESOLVIDO do worldId — nunca o default CIGKV
    // por acidente, lição da #462), nº de operativos a bordo (jogador +
    // bots; default 20 = caminhão da câmera) e o EVENTO sorteado do ring
    // (convoyEventOf da sim/autoridade; null = sem evento).
    worldId = 'Ckesalth', theme = null, operativeCount = ZU_CONVOY.TRUCK_CAPACITY, zuEvent = null,
    jumpSafeRadius = 155 } = {}) {
    this.scene = scene; this.route = route;
    this.theme = resolveTrainTheme(worldId);
    this.worldId = this.theme.worldId;
    // Revestimento da carroceria derivado do tema RESOLVIDO (nunca do
    // parâmetro `theme` null — o bug da #462: interior sempre CIGKV).
    this.dressing = convoyDressing(theme ?? this.theme);
    this.zuEvent = (zuEvent && typeof zuEvent === 'object') ? zuEvent : null;
    this.operativeCount = Math.max(0, Math.min(ZU_CONVOY.TRUCKS * ZU_CONVOY.TRUCK_CAPACITY, Math.floor(Number(operativeCount) || 0)));
    this.jumpSafeRadius = Number.isFinite(jumpSafeRadius) ? jumpSafeRadius : 155;
    this._eventState = 'idle'; this.eventShake = 0;
    this.audio = audio;
    this._qSpin = new THREE.Quaternion();
    this._qYaw = new THREE.Quaternion();
    this._qPitch = new THREE.Quaternion();
    this._AXIS_Y = new THREE.Vector3(0, 1, 0);
    this._qBase = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    this._AXIS_Z = new THREE.Vector3(0, 0, 1);
    this._dummy = new THREE.Object3D();
    this._wheels = []; this._hubs = []; this._seats = [];
    this._bounce = 0; this.bounceY = 0; this._speedNorm = 0;
    this._bumpIdx = -1; this._rumbleOn = false; this._horned = false;
    this._muretaSounded = false; this._braked = false;
    this._fxMs = Math.max(0, Number(startAt) || 0) * 1000;
    this._departT = null; this._departRumble = false; this._departHorned = false;
    const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
    const len = Math.hypot(dx, dz) || 1;
    this.routeFrame = Object.freeze({ dx, dz, len, ux: dx / len, uz: dz / len, rx: -dz / len, rz: dx / len, heading: -Math.atan2(dz, dx) });
    this.pose = { x: route.x0, z: route.z0, progress: 0 };
    this.cameraEye = new THREE.Vector3();
    this.cameraLook = new THREE.Vector3();
    this.elapsedMs = Math.max(0, Number(startAt) || 0) * 1000;
    this.onJump = onJump; this.onDone = onDone; this.onPhase = onPhase;
    this.done = false; this.phase = null; this.muretaOpenT = 0;
    this.cameraMode = 'cinema';

    this.group = new THREE.Group();
    this.group.userData.noCamBlock = true; // a câmera própria não colide com o comboio
    this.#build();
    scene.add(this.group);
    // Quadro 0 já correto: o grupo nasce na pose P0, sobre o terreno — sem
    // ele, o primeiro frame teria o grupo na origem (0,0,0) e a câmera no P0.
    this._terrainLift = 0;
    this._terrainPitch = 0;
    this.#placeGroup(this.pose);
  }

  #build() {
    const g = this.group;
    const T = this.theme;
    const STEEL = mat(T.body, { metal: T.bodyMetal, rough: T.bodyRough }); // carcaça do mundo
    const OPERATIVE = mat(0x8f97a3, { metal: .82, rough: .34 }); // base neutra dos operativos (sempre)
    const DARK = mat(0x22262d, { metal: .5, rough: .62 });
    const CHASSIS = mat(0x191b1f, { metal: .6, rough: .5 }); // aço do chassi/para-choques (Fase 16)
    const AMBER = mat(T.livery, { metal: .45, rough: .4, emissive: T.liveryEmissive, emissiveIntensity: .5 });
    const GLOW = mat(T.stripe, { metal: .2, rough: .3, emissive: T.stripe, emissiveIntensity: 1.3 });
    const LITWIN = mat(T.windowGlow, { metal: .1, rough: .3, emissive: T.windowGlow, emissiveIntensity: 1.15 });
    const GLASS = mat(T.glass, { metal: .55, rough: .14, emissive: T.glassEmissive, emissiveIntensity: .3, opacity: .35 });
    const RUBBER = mat(0x14161a, { metal: .05, rough: .95 });
    const FLOOR_C = mat(0x3a3f49, { metal: .3, rough: .7 });
    const PEOPLE = mat(0xffffff, { metal: .02, rough: .92 }); // cor por INSTÂNCIA (colete/pele). Reteste 10-12 (achado 3): rough .75 → .92 — pele fosca sem o brilho especular do sol/luz da carroceria; o brilho liso sobre a cor quente era metade da leitura de "ouro".
    const PANEL = mat(this.dressing.panel, { metal: .6, rough: .55 });
    const BENCH = mat(this.dressing.benchMetal, { metal: .7, rough: .5 });
    const BENCHSLAT = mat(this.dressing.benchSlat, { metal: .6, rough: .55 });
    const MARKER = mat(0xffffff, { metal: .2, rough: .5 }); // cor por INSTÂNCIA (lugar do operativo)
    const DRESS = mat(0xffffff, { metal: .55, rough: .55 });
    const SMOKE = new THREE.MeshStandardMaterial({ color: this.dressing.smoke, transparent: true, opacity: .55, roughness: 1, metalness: 0 });
    const FIRE = new THREE.MeshStandardMaterial({ color: 0xff6a00, emissive: 0xff4d00, emissiveIntensity: 2.2, transparent: true, opacity: .9 });
    const DUST = new THREE.MeshStandardMaterial({ color: this.dressing.smoke, transparent: true, opacity: .32, roughness: 1, metalness: 0 });
    const HEADLAMP = mat(0xfff4d6, { metal: .1, rough: .3, emissive: 0xfff4d6, emissiveIntensity: 1.6 });
    const TAILLAMP = mat(0xff2d38, { metal: .1, rough: .3, emissive: 0xff2d38, emissiveIntensity: 1.2 });
    const M = { STEEL, DARK, CHASSIS, AMBER, GLOW, LITWIN, GLASS, RUBBER, FLOOR_C, PEOPLE, PANEL, BENCH, BENCHSLAT, MARKER, DRESS, SMOKE, FIRE, DUST, HEADLAMP, TAILLAMP };
    this._mats = M;

    // Reteste 10-12 (achado 3) — CAPACETE MILITAR de verdade, não tigela:
    // a calota da #483 era uma meia-esfera perfeita com o rebordo EXATO no
    // equador — de qualquer ângulo lateral, um semicírculo preto pousado na
    // bola de pele. A gramática agora é a da cabeça canônica (heads3d.js:
    // casco + aba + banda + trilhos + suporte NVG + viseira): saia traseira
    // e lateral que desce ABAIXO do equador (cobre orelhas e nuca, rosto
    // livre), aba frontal, suporte de NVG na testa, trilhos laterais e a
    // viseira balística MAIOR e mais saliente (.22×.075×.04 — a de .19×.05
    // sumia a 2 m no celular). Tudo FUNDIDO numa só geometria, um só
    // material DARK, um só coletor: zero draw call nova (teto de 147
    // intacto) e zero escrita por frame. A linha da boca fecha a leitura
    // de rosto abaixo da viseira. Frente = −z (cânone heads3d): viseira,
    // aba e NVG ficam em −z e a saia cobre a METADE TRASEIRA (phi 0..π =
    // lados + nuca, rosto livre).
    const helmetGeo = mergeGeometries([
      new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), // casco: topo do crânio
      new THREE.SphereGeometry(0.166, 8, 2, 0, Math.PI, 1.35, 0.5), // saia: abaixo do equador atrás/lados (θ 77°..106°)
      new THREE.BoxGeometry(0.24, 0.025, 0.08).translate(0, 0.075, -0.155), // aba frontal (quebra o círculo do casco)
      new THREE.BoxGeometry(0.05, 0.04, 0.035).translate(0, 0.125, -0.14), // suporte NVG na testa
      new THREE.BoxGeometry(0.03, 0.045, 0.12).translate(0.148, 0.06, 0), // trilho lateral D
      new THREE.BoxGeometry(0.03, 0.045, 0.12).translate(-0.148, 0.06, 0), // trilho lateral E
      new THREE.BoxGeometry(0.22, 0.075, 0.04).translate(0, 0.005, -0.175), // viseira balística: olhos, frente −z
      new THREE.BoxGeometry(0.05, 0.008, 0.02).translate(0, -0.10, -0.122), // linha da boca
    ]);
    const geo = {
      cab: new THREE.BoxGeometry(2.2, 2.3, 2.5),          // cabine (2,2 × 2,5 × 2,3; topo a 2,9)
      windshield: new THREE.BoxGeometry(0.08, 1.1, 2.3),  // para-brisa em prisma declinado
      chassis: new THREE.BoxGeometry(7.6, 0.3, 2.0),      // longarinas
      bumper: new THREE.BoxGeometry(0.25, 0.3, 2.5),
      bedFloor: new THREE.BoxGeometry(ZU_CONVOY.BED_LEN_M, 0.12, ZU_CONVOY.BED_WIDTH_M),
      bedWall: new THREE.BoxGeometry(ZU_CONVOY.BED_LEN_M, ZU_CONVOY.BED_WALL_H_M, 0.08), // mureta lateral
      bedWallEnd: new THREE.BoxGeometry(0.08, ZU_CONVOY.BED_WALL_H_M, ZU_CONVOY.BED_WIDTH_M), // mureta frontal/traseira
      arch: new THREE.TorusGeometry(1.2, 0.05, 6, 12, Math.PI), // arco da lona (meio-toro)
      canvasRoll: new THREE.CylinderGeometry(0.09, 0.09, ZU_CONVOY.BED_LEN_M, 8), // lona enrolada
      stripe: new THREE.BoxGeometry(ZU_CONVOY.BED_LEN_M - 0.4, 0.12, 0.04),
      wheel: new THREE.CylinderGeometry(ZU_CONVOY.WHEEL_R, ZU_CONVOY.WHEEL_R, 0.35, 12),
      hub: new THREE.BoxGeometry(0.1, 0.1, 0.05),
      headlight: new THREE.BoxGeometry(0.08, 0.18, 0.3),
      taillight: new THREE.BoxGeometry(0.08, 0.18, 0.3),
      exhaust: new THREE.CylinderGeometry(0.07, 0.07, 1.6, 8),
      benchBase: new THREE.BoxGeometry(ZU_CONVOY.BENCH_LEN_M, 0.12, 0.78),
      benchBack: new THREE.BoxGeometry(ZU_CONVOY.BENCH_LEN_M, 0.55, 0.08),
      benchLeg: new THREE.BoxGeometry(0.12, 0.24, 0.7),
      benchMarker: new THREE.BoxGeometry(0.5, 0.03, 0.12),
      torso: new THREE.CylinderGeometry(0.30, 0.24, 0.68, 10),
      head: new THREE.SphereGeometry(0.15, 12, 10), // Reteste 10-12 (achado 3): 12×10 p/ o nariz/queixo esculpidos (coluna de vértices no centro da face)
      // Reteste 10-12 (achado 3) — a calota virou CAPACETE MILITAR fundido
      // (helmetGeo, acima: saia + aba + NVG + trilhos + viseira maior +
      // linha da boca): a meia-esfera perfeita com o rebordo no equador lia
      // como TIGELA PRETA pousada na bola de pele. +~120 tris por capacete,
      // zero draw call nova.
      helmet: helmetGeo,
      pelvis: new THREE.SphereGeometry(0.17, 10, 8),
      thigh: new THREE.CapsuleGeometry(0.082, 0.2, 3, 8),
      shin: new THREE.CapsuleGeometry(0.062, 0.26, 3, 8),
      foot: new THREE.BoxGeometry(0.11, 0.07, 0.22),
      upperArm: new THREE.CapsuleGeometry(0.055, 0.17, 3, 8),
      forearm: new THREE.CapsuleGeometry(0.05, 0.15, 3, 8),
      hand: new THREE.SphereGeometry(0.048, 8, 6),
      smokePuff: new THREE.SphereGeometry(0.5, 8, 6),
      fireFlame: new THREE.ConeGeometry(0.35, 0.9, 8),
      dustPuff: new THREE.SphereGeometry(0.6, 8, 6),
    };
    geo.torso.scale(1, 1, 0.62);
    sculptPassengerHead(geo.head); // nariz+queixo ANTES da ovalização (espaço pré-escala)
    geo.head.scale(1, 1.18, 1.05);
    geo.helmet.scale(1, 1.18, 1.05);
    geo.pelvis.scale(1.25, 0.85, 1.05);
    geo.arch.rotateY(Math.PI / 2); // meio-toro no plano ZY (arco sobre a carroceria)
    geo.canvasRoll.rotateZ(Math.PI / 2); // eixo ao longo de X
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
    const N = ZU_CONVOY.TRUCKS; // 5
    put('cab', N, geo.cab, STEEL);
    put('windshield', N, geo.windshield, GLASS);
    put('chassis', N, geo.chassis, CHASSIS);
    put('bumper', N * 2, geo.bumper, CHASSIS);
    put('bedFloor', N, geo.bedFloor, FLOOR_C);
    put('bedWall', N * 4, geo.bedWall, STEEL); // 2 laterais + frente + traseira (geometria bedWallEnd reutiliza o coletor com escala)
    put('arch', N * 3, geo.arch, STEEL);
    put('canvasRoll', N * 2, geo.canvasRoll, AMBER); // lona enrolada na lituraria
    put('stripe', N * 2, geo.stripe, GLOW);
    put('wheel', N * 6, geo.wheel, DARK);
    put('hub', N * 6, geo.hub, GLOW);
    put('headlight', N * 2, geo.headlight, HEADLAMP);
    put('taillight', N * 2, geo.taillight, TAILLAMP);
    put('exhaust', N, geo.exhaust, DARK);
    put('benchBase', N * 2, geo.benchBase, BENCH);
    put('benchBack', N * 2, geo.benchBack, BENCH);
    put('benchLeg', N * 2 * 3, geo.benchLeg, BENCHSLAT);
    put('benchMarker', N * ZU_CONVOY.TRUCK_CAPACITY, geo.benchMarker, MARKER);
    put('torso', N * ZU_CONVOY.TRUCK_CAPACITY, geo.torso, OPERATIVE);
    put('head', N * ZU_CONVOY.TRUCK_CAPACITY, geo.head, PEOPLE);
    put('helmet', N * ZU_CONVOY.TRUCK_CAPACITY, geo.helmet, DARK);
    put('pelvis', N * ZU_CONVOY.TRUCK_CAPACITY, geo.pelvis, DARK);
    put('thigh', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.thigh, DARK);
    put('shin', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.shin, DARK);
    put('foot', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.foot, DARK);
    put('upperArm', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.upperArm, PEOPLE);
    put('forearm', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.forearm, PEOPLE);
    put('hand', N * ZU_CONVOY.TRUCK_CAPACITY * 2, geo.hand, PEOPLE);
    put('smokePuff', 6, geo.smokePuff, SMOKE);
    put('fireFlame', 3, geo.fireFlame, FIRE);
    put('dustPuff', N * 3, geo.dustPuff, DUST);

    const dummy = new THREE.Object3D();
    const add = (name, x, y, z, { ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) => {
      const im = bucket[name];
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      im.setMatrixAt(im.count++, dummy.matrix);
    };
    const setZero = (im, index) => {
      dummy.position.set(0, -100, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      im.setMatrixAt(index, dummy.matrix);
    };

    // ---- 5 caminhões em coluna (líder na frente, +X = sentido da rota) ----
    this._wheels = []; this._hubs = [];
    for (let t = 0; t < N; t++) {
      const cx = TRUCK_CX(t);
      add('cab', cx + 2.9, 1.75, 0);                       // cabine (0,6..2,9)
      add('windshield', cx + 3.92, 2.25, 0, { rz: -0.35 }); // para-brisa declinado
      add('chassis', cx, 0.9, 0);
      add('bumper', cx + 4.05, 0.75, 0);
      add('bumper', cx - 4.05, 0.75, 0);
      add('bedFloor', cx + BED_CX, FLOOR_Y - 0.06, 0);     // piso da carroceria
      for (const side of [-1, 1]) {
        add('bedWall', cx + BED_CX, FLOOR_Y + ZU_CONVOY.BED_WALL_H_M / 2, side * 1.16); // mureta lateral
        add('canvasRoll', cx + BED_CX, FLOOR_Y + ZU_CONVOY.BED_WALL_H_M + 0.05, side * 1.16); // lona enrolada
        add('stripe', cx + BED_CX, FLOOR_Y + 0.15, side * 1.21); // faixa lateral
      }
      // muretas frontal/traseira da caçamba (mesmo coletor; escala local X
      // 2,4/5,6 — após ry=π/2 a geometria de 5,6 m cobre a largura de 2,4 m)
      add('bedWall', cx + BED_CX + ZU_CONVOY.BED_LEN_M / 2 - 0.04, FLOOR_Y + ZU_CONVOY.BED_WALL_H_M / 2, 0, { ry: Math.PI / 2, sx: ZU_CONVOY.BED_WIDTH_M / ZU_CONVOY.BED_LEN_M });
      add('bedWall', cx + BED_CX - ZU_CONVOY.BED_LEN_M / 2 + 0.04, FLOOR_Y + ZU_CONVOY.BED_WALL_H_M / 2, 0, { ry: Math.PI / 2, sx: ZU_CONVOY.BED_WIDTH_M / ZU_CONVOY.BED_LEN_M });
      for (const ax of [-3.0, -1.2, 0.6]) add('arch', cx + ax, FLOOR_Y + 0.05, 0); // arcos da lona (sem lona estendida — teto ABERTO)
      // 6 rodas (3 eixos) + lugs no aro
      for (const wx of [-2.8, 0, 2.8]) {
        for (const side of [-1, 1]) {
          dummy.position.set(cx + wx, ZU_CONVOY.WHEEL_R, side * (ZU_CONVOY.WHEEL_GAUGE / 2));
          dummy.rotation.set(Math.PI / 2, 0, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          bucket.wheel.setMatrixAt(bucket.wheel.count++, dummy.matrix);
          this._wheels.push({ x: cx + wx, y: ZU_CONVOY.WHEEL_R, z: side * (ZU_CONVOY.WHEEL_GAUGE / 2) });
          dummy.position.set(cx + wx + 0.2, ZU_CONVOY.WHEEL_R, side * (ZU_CONVOY.WHEEL_GAUGE / 2 + 0.19));
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bucket.hub.setMatrixAt(bucket.hub.count++, dummy.matrix);
          this._hubs.push({ x: cx + wx, y: ZU_CONVOY.WHEEL_R, z: side * (ZU_CONVOY.WHEEL_GAUGE / 2 + 0.19) });
        }
      }
      for (const side of [-1, 1]) {
        add('headlight', cx + 4.03, 1.15, side * 0.8);
        add('taillight', cx - 4.03, 1.15, side * 0.8);
      }
      add('exhaust', cx + 1.7, 2.0, 1.15); // chaminé de escape atrás da cabine, lado direito
      // bancos corridos laterais (2×10) + marcador de identidade por lugar
      for (const side of [-1, 1]) {
        add('benchBase', cx + BED_CX, FLOOR_Y + 0.24, side * 0.81);
        add('benchBack', cx + BED_CX, FLOOR_Y + 0.575, side * 1.17);
        for (const lx of [-3.2, -1.2, 0.8]) add('benchLeg', cx + lx, FLOOR_Y + 0.12, side * 0.81);
      }
    }

    // ---- operativos: marcadores + anatomia sentada (100 lugares) ----
    const vestColors = [0x4a6b8a, 0x6b4a4a, 0x506b4a, 0x5a4a6b, 0x6b5f4a, 0x44596b, 0x6b6b4a];
    const skinColors = [0xcb9266, 0x825636, 0xdcac82]; // Reteste 10-12 (achado 3): tons de pele menos saturados de laranja (sob o sol/luz quente, o laranja lia dourado no celular)
    const cTmp = new THREE.Color();
    this._occupiedSeats = occupiedConvoySeats(this.operativeCount).map((st) => ({
      ...st, g: st.index, wx: TRUCK_CX(st.truck),
    }));
    const allSeats = occupiedConvoySeats(N * ZU_CONVOY.TRUCK_CAPACITY);
    // marcadores: 1 por lugar do protocolo (100) — lugar 0 na cor seatPlayer
    for (let gIdx = 0; gIdx < N * ZU_CONVOY.TRUCK_CAPACITY; gIdx++) {
      const st = allSeats[gIdx];
      const face = st.face;
      dummy.position.set(TRUCK_CX(st.truck) + st.sx, FLOOR_Y + 0.315, st.sz + face * 0.33);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bucket.benchMarker.setMatrixAt(bucket.benchMarker.count++, dummy.matrix);
      bucket.benchMarker.setColorAt(gIdx, cTmp.setHex(gIdx === 0 ? this.dressing.playerMarker : this.dressing.benchSlat));
    }
    if (bucket.benchMarker.instanceColor) bucket.benchMarker.instanceColor.needsUpdate = true;
    // anatomia: ocupados com escala 1 (posição inicial), vazios com escala 0
    for (let gIdx = 0; gIdx < N * ZU_CONVOY.TRUCK_CAPACITY; gIdx++) {
      const st = this._occupiedSeats.find((s) => s.g === gIdx);
      if (!st) {
        for (const im of [bucket.torso, bucket.head, bucket.helmet, bucket.pelvis]) setZero(im, gIdx);
        for (const im of [bucket.thigh, bucket.shin, bucket.foot, bucket.upperArm, bucket.forearm, bucket.hand]) {
          setZero(im, gIdx * 2); setZero(im, gIdx * 2 + 1);
        }
        continue;
      }
      const an = convoySeatAnatomyPose(st.seat, 0, FLOOR_Y);
      const seatHex = vestColors[gIdx % vestColors.length];
      const skinHex = skinColors[gIdx % skinColors.length];
      dummy.position.set(st.wx + st.sx, FLOOR_Y + 0.65, st.sz);
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
      bucket.torso.setMatrixAt(gIdx, dummy.matrix);
      bucket.torso.setColorAt(gIdx, cTmp.setHex(seatHex));
      // Reteste 10-12 (achado 3) — a cabeça/capacete OLHA para a face do
      // lugar (ry = π p/ face +1): a viseira e o nariz esculpido são
      // direcionais (frente −z) e a matriz antiga usava só o headYaw
      // (±.16), então a fileira −Z (face +1, METADE dos passageiros)
      // andava com a viseira NA NUCA e a pele nua para o corredor — a
      // bola dourada que o celular via. O capacete segue a MESMA matriz.
      dummy.position.set(st.wx + st.sx, FLOOR_Y + 1.14, st.sz);
      dummy.rotation.set(0, st.face >= 0 ? Math.PI : 0, 0);
      dummy.updateMatrix();
      bucket.head.setMatrixAt(gIdx, dummy.matrix);
      bucket.head.setColorAt(gIdx, cTmp.setHex(skinHex));
      bucket.helmet.setMatrixAt(gIdx, dummy.matrix);
      // braços = colete, antebraços/mãos = pele (mesma gramática do trem)
      bucket.upperArm.setColorAt(gIdx * 2, cTmp.setHex(seatHex));
      bucket.upperArm.setColorAt(gIdx * 2 + 1, cTmp.setHex(seatHex));
      bucket.forearm.setColorAt(gIdx * 2, cTmp.setHex(skinHex));
      bucket.forearm.setColorAt(gIdx * 2 + 1, cTmp.setHex(skinHex));
      bucket.hand.setColorAt(gIdx * 2, cTmp.setHex(skinHex));
      bucket.hand.setColorAt(gIdx * 2 + 1, cTmp.setHex(skinHex));
      this.#writePart(bucket.pelvis, gIdx, an.parts.pelvis, st.wx);
      for (const i of [0, 1]) {
        this.#writePart(bucket.thigh, gIdx * 2 + i, an.parts[i === 0 ? 'thighL' : 'thighR'], st.wx);
        this.#writePart(bucket.shin, gIdx * 2 + i, an.parts[i === 0 ? 'shinL' : 'shinR'], st.wx);
        this.#writePart(bucket.foot, gIdx * 2 + i, an.parts[i === 0 ? 'footL' : 'footR'], st.wx);
        this.#writePart(bucket.upperArm, gIdx * 2 + i, an.parts[i === 0 ? 'upperArmL' : 'upperArmR'], st.wx);
        this.#writePart(bucket.forearm, gIdx * 2 + i, an.parts[i === 0 ? 'forearmL' : 'forearmR'], st.wx);
        this.#writePart(bucket.hand, gIdx * 2 + i, an.parts[i === 0 ? 'handL' : 'handR'], st.wx);
      }
    }
    if (bucket.torso.instanceColor) bucket.torso.instanceColor.needsUpdate = true;
    if (bucket.head.instanceColor) bucket.head.instanceColor.needsUpdate = true;
    if (bucket.upperArm.instanceColor) bucket.upperArm.instanceColor.needsUpdate = true;
    if (bucket.forearm.instanceColor) bucket.forearm.instanceColor.needsUpdate = true;
    if (bucket.hand.instanceColor) bucket.hand.instanceColor.needsUpdate = true;
    // contagens REAIS da anatomia (#writePart/setZero escrevem matrizes SEM
    // incrementar o count — o render exige o count explícito por coletor)
    const N_SEATS = N * ZU_CONVOY.TRUCK_CAPACITY; // 100 lugares (5 caminhões × 20)
    bucket.torso.count = N_SEATS;
    bucket.head.count = N_SEATS;
    bucket.helmet.count = N_SEATS;
    bucket.pelvis.count = N_SEATS;
    bucket.thigh.count = bucket.shin.count = bucket.foot.count = N_SEATS * 2;
    bucket.upperArm.count = bucket.forearm.count = bucket.hand.count = N_SEATS * 2;
    bucket.benchMarker.count = N_SEATS;
    bucket.smokePuff.count = 6;
    bucket.fireFlame.count = 3;

    // ---- poeira atrás de cada caminhão (3 puffs por caminhão) ----
    this._dustBase = [];
    for (let t = 0; t < N; t++) {
      for (let i = 0; i < 3; i++) {
        const bx = TRUCK_CX(t) - 4.8 - i * 0.7, by = 0.7, bz = (i - 1) * 0.6;
        this._dustBase.push({ x: bx, y: by, z: bz });
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        bucket.dustPuff.setMatrixAt(bucket.dustPuff.count++, dummy.matrix);
      }
    }
    // ---- fumaça/fogo do evento: no caminhão TRASEIRO (visível por cima da
    // mureta) + 3 puffs de reserva no caminhão 0 (acidente: solavanco à frente)
    this._smokeBase = [
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 0.9, z: -0.5 },
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 1.1, z: 0 },
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 0.9, z: 0.5 },
      { x: TRUCK_CX(0) - 3.5, y: FLOOR_Y + 0.9, z: -0.5 },
      { x: TRUCK_CX(0) - 3.5, y: FLOOR_Y + 1.1, z: 0 },
      { x: TRUCK_CX(0) - 3.5, y: FLOOR_Y + 0.9, z: 0.5 },
    ];
    this._fireBase = [
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 0.6, z: -0.4 },
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 0.6, z: 0 },
      { x: TRUCK_CX(4) + BED_CX, y: FLOOR_Y + 0.6, z: 0.4 },
    ];
    for (let i = 0; i < 6; i++) setZero(bucket.smokePuff, i);
    for (let i = 0; i < 3; i++) setZero(bucket.fireFlame, i);

    // ---- farol (SpotLight no líder) + luz da carroceria (PointLight, luz do evento)
    this.headlight = new THREE.SpotLight(0xfff4d6, 0, 60, 0.5, 0.45, 1.2);
    this.headlight.position.set(4.2, 2.2, 0);
    this.headlight.target.position.set(30, 0, 0);
    g.add(this.headlight); g.add(this.headlight.target);
    this._bedLight = new THREE.PointLight(this.dressing.light, 16, 14, 1.6);
    this._bedLight.position.set(0, FLOOR_Y + 1.9, 0);
    g.add(this._bedLight);

    // ---- faixa de terra batida ao longo da rota (só visual, sem colisor;
    // vive na CENA, não no grupo — o grupo se move com a pose pura)
    const stripLen = this.routeFrame.len;
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(stripLen, 0.02, 3.2),
      mat(this.dressing.dirt, { metal: 0, rough: 1 }),
    );
    strip.position.set((this.route.x0 + this.route.x1) / 2, 0.02, (this.route.z0 + this.route.z1) / 2);
    strip.rotation.y = this.routeFrame.heading;
    strip.userData.noCamBlock = true;
    this._dirtStrip = strip;
    this.scene.add(strip);

    g.traverse((o) => { o.userData.noCamBlock = true; });
    this._wheelIM = bucket.wheel; this._hubIM = bucket.hub;
    this._torsoIM = bucket.torso; this._headIM = bucket.head; this._helmetIM = bucket.helmet;
    this._pelvisIM = bucket.pelvis; this._thighIM = bucket.thigh; this._shinIM = bucket.shin;
    this._footIM = bucket.foot; this._upperArmIM = bucket.upperArm;
    this._forearmIM = bucket.forearm; this._handIM = bucket.hand;
    this._smokeIM = bucket.smokePuff; this._fireIM = bucket.fireFlame; this._dustIM = bucket.dustPuff;
    this._bucket = bucket;
    this.collectors = bucket; // coletores inspecionáveis (testes/debug — 1 draw call cada)
  }

  // Posiciona o grupo na pose pura + relevo. A pose x/z é a SSOT (idêntica
  // à autoridade — o contrato dos testes); o y e a inclinação seguem o
  // terreno: elevação na pose do líder + pitch pela rampa líder→cauda
  // (88 m). Sem isto a cauda da coluna afunda nas colinas fora da zona
  // plana: no seed do reteste 10-12 os caminhões 2–4 ficavam 4,4–6,3 m
  // ABAIXO do terreno no início da viagem — invisíveis mesmo com a câmera
  // certa. O pitch é sobre o eixo lateral LOCAL (quaternion yaw×pitch):
  // φ negativo levanta a cauda (local −X) quando o terreno atrás é mais
  // alto. Custo: 2 terrainHeightAt por chamada (função pura, ~µs).
  #placeGroup(pose) {
    const { ux, uz } = this.routeFrame;
    const hL = terrainHeightAt(pose.x, pose.z, this.worldId);
    const hT = terrainHeightAt(pose.x - ux * 88, pose.z - uz * 88, this.worldId);
    this._terrainLift = hL;
    this._terrainPitch = -Math.atan2(hT - hL, 88);
    this.group.position.set(pose.x, hL + (this.bounceY ?? 0), pose.z);
    this._qYaw.setFromAxisAngle(this._AXIS_Y, this.routeFrame.heading);
    this._qPitch.setFromAxisAngle(this._AXIS_Z, this._terrainPitch);
    this.group.quaternion.copy(this._qYaw).multiply(this._qPitch);
  }

  // Escrita de UMA parte anatômica no InstancedMesh (Euler → matriz).
  // `dx` desloca a parte ao longo do comboio (caminhão t ≠ 0).
  #writePart(im, index, part, dx = 0) {
    const d = this._dummy;
    d.position.set(part.x + dx, part.y, part.z);
    d.rotation.set(part.rx, part.ry, part.rz);
    d.scale.setScalar(1);
    d.updateMatrix();
    im.setMatrixAt(index, d.matrix);
  }

  update(dt) {
    if (this.done) return;
    this.#drive(dt);
  }

  #drive(dt) {
    this.elapsedMs += dt * 1000;
    this._fxMs = this.elapsedMs;
    const phase = zuConvoyPhase(this.elapsedMs);
    if (phase !== this.phase) {
      this.phase = phase;
      this.onPhase?.(phase, this.#remainingToCombat());
    }
    // mureta: "abre" na janela (sem porta deslizante — o vão de saída é a
    // lateral aberta da carroceria; o escalar alimenta o HUD/câmera)
    const want = convoyDoorWindowOpen(this.elapsedMs) ? 1 : 0;
    this.muretaOpenT += (want - this.muretaOpenT) * Math.min(1, dt * 2.6);
    // pose pura compartilhada (idêntica à autoridade) + balanço de estrada
    const pose = convoyPoseAtInto(this.elapsedMs, this.route, this.pose);
    this._speedNorm = trainSpeedNormAt(this.elapsedMs, this.routeFrame.len);
    this.sway = (Math.sin(this.elapsedMs / 1000 * 2.2) * 0.022 + Math.sin(this.elapsedMs / 1000 * 5.1) * 0.008) * (0.3 + 0.7 * this._speedNorm);
    this._bounce *= Math.exp(-dt * 7);
    this.bounceY = -0.035 * this._bounce;
    this.#placeGroup(pose); // pose + relevo (elevação do líder + pitch da coluna)
    this.#updateRideFx(traveledAt(this.elapsedMs, this.routeFrame.len));
    // — SOM PROCEDURAL (audio injetado; mock-safe com ?. — sem clack de
    // trilho: o comboio rola em terra — rumble + buzina + freio)
    const A = this.audio, el = this.elapsedMs, len = this.routeFrame.len;
    if (A) {
      if (!this._rumbleOn) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE);
        this._rumbleOn = true; this._rumbleT = el;
      } else if (el - (this._rumbleT ?? 0) >= 800) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE + ZU_RIDE_FX.RUMBLE_SPEED_GAIN * this._speedNorm);
        this._rumbleT = el;
      }
      if (this.phase === 'em_rota' && !this._horned) { this._horned = true; A.trainWhistle?.(); }
      if (this.phase === 'portas' && !this._muretaSounded) { this._muretaSounded = true; A.door?.(true, 0, 'metal'); }
      if (!this._braked && el >= ZU_CONVOY.ARRIVAL_MS - 600 && this._speedNorm < 0.06 && traveledAt(el, len) > len * 0.8) {
        this._braked = true;
        A.brakeHiss?.();
      }
    }
    if (this.elapsedMs >= ZU_CONVOY.ARRIVAL_MS + 900) this.end('arrived');
  }

  // FX de realismo por frame (todas as fontes PURAS da SSOT). `totalTraveled`
  // = via TOTAL (rota + partida). Custo O(30+30+100×13) de escritas de
  // matriz — zero alocação além do dummy.
  #updateRideFx(totalTraveled) {
    const el = this._fxMs, len = this.routeFrame.len;
    const dummy = this._dummy;
    // — RODAS + LUGS: rolamento REAL da via TOTAL (distância/raio 0,5)
    if (this._wheelIM && this._wheels.length) {
      const spin = (Math.max(0, totalTraveled) / ZU_CONVOY.WHEEL_R) * ZU_RIDE_FX.WHEEL_SPIN_SIGN;
      this._qSpin.setFromAxisAngle(this._AXIS_Z, spin).multiply(this._qBase);
      for (let i = 0; i < this._wheels.length; i++) {
        const w = this._wheels[i];
        dummy.position.set(w.x, w.y, w.z);
        dummy.quaternion.copy(this._qSpin);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this._wheelIM.setMatrixAt(i, dummy.matrix);
        const h = this._hubs[i];
        dummy.position.set(h.x + 0.2 * Math.cos(spin), h.y + 0.2 * Math.sin(spin), h.z);
        dummy.rotation.set(0, 0, spin);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this._hubIM.setMatrixAt(i, dummy.matrix);
      }
      this._wheelIM.instanceMatrix.needsUpdate = true;
      this._hubIM.instanceMatrix.needsUpdate = true;
    }
    // — PASSAGEIROS VIVOS: respiração + olhar por lugar (protocolo 5×20)
    if (this._torsoIM && this._occupiedSeats.length) {
      for (const st of this._occupiedSeats) {
        const g = st.g;
        const br = seatBreathAt(g, el);
        dummy.position.set(st.wx + st.sx, FLOOR_Y + 0.65 + br.bobY, st.sz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        this._torsoIM.setMatrixAt(g, dummy.matrix);
        dummy.position.set(st.wx + st.sx, FLOOR_Y + 1.14 + br.bobY * 1.15, st.sz);
        dummy.rotation.set(0, (st.face >= 0 ? Math.PI : 0) + br.headYaw, 0); // viseira/nariz p/ a face do lugar (achado 3)
        dummy.updateMatrix();
        this._headIM.setMatrixAt(g, dummy.matrix);
        if (this._helmetIM) this._helmetIM.setMatrixAt(g, dummy.matrix);
        const an = convoySeatAnatomyPose(st.seat, el, FLOOR_Y);
        const wx = st.wx;
        this.#writePart(this._pelvisIM, g, an.parts.pelvis, wx);
        for (const i of [0, 1]) {
          this.#writePart(this._thighIM, g * 2 + i, an.parts[i === 0 ? 'thighL' : 'thighR'], wx);
          this.#writePart(this._shinIM, g * 2 + i, an.parts[i === 0 ? 'shinL' : 'shinR'], wx);
          this.#writePart(this._footIM, g * 2 + i, an.parts[i === 0 ? 'footL' : 'footR'], wx);
          this.#writePart(this._upperArmIM, g * 2 + i, an.parts[i === 0 ? 'upperArmL' : 'upperArmR'], wx);
          this.#writePart(this._forearmIM, g * 2 + i, an.parts[i === 0 ? 'forearmL' : 'forearmR'], wx);
          this.#writePart(this._handIM, g * 2 + i, an.parts[i === 0 ? 'handL' : 'handR'], wx);
        }
      }
      this._torsoIM.instanceMatrix.needsUpdate = true;
      this._headIM.instanceMatrix.needsUpdate = true;
      if (this._helmetIM) this._helmetIM.instanceMatrix.needsUpdate = true;
      this._pelvisIM.instanceMatrix.needsUpdate = true;
      this._thighIM.instanceMatrix.needsUpdate = true;
      this._shinIM.instanceMatrix.needsUpdate = true;
      this._footIM.instanceMatrix.needsUpdate = true;
      this._upperArmIM.instanceMatrix.needsUpdate = true;
      this._forearmIM.instanceMatrix.needsUpdate = true;
      this._handIM.instanceMatrix.needsUpdate = true;
    }
    // — LUZ: farol com fade-in canônico
    if (this.headlight) this.headlight.intensity = headlightIntensityAt(el);
    // — SOLAVANCO da estrada: impulso vertical a cada 12 m (sem trilho)
    const idx = Math.floor(Math.max(0, totalTraveled) / ROAD_BUMP_M);
    if (idx !== this._bumpIdx) {
      this._bumpIdx = idx;
      if (this._speedNorm > 0.12) this._bounce = Math.min(1, 0.4 + 0.6 * this._speedNorm);
    }
    // — POEIRA atrás de cada caminhão (∝ velocidade)
    if (this._dustIM) {
      for (let i = 0; i < this._dustBase.length; i++) {
        const b = this._dustBase[i];
        const k = this._speedNorm * (0.6 + 0.4 * Math.sin(el / 300 + i * 2.1));
        dummy.position.set(b.x, b.y + k * 0.4, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.001, k * 1.6));
        dummy.updateMatrix();
        this._dustIM.setMatrixAt(i, dummy.matrix);
      }
      this._dustIM.instanceMatrix.needsUpdate = true;
    }
    // — EVENTO DO ZU (luz/fumaça/fogo/tremor/som do incidente sorteado)
    this.#updateZuEvent();
  }

  // EVENTO DO ZU: mesma gramática do trem (zuEventStateAt) com a encenação
  // do comboio — fumaça/fogo no caminhão TRASEIRO, visível por cima da
  // mureta; tremor amplificado no acidente (solavanco na pista).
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
        if (ev.kind === 'incendio') A?.survival?.('smoke', true, { intensity: 0.8 });
      } else if (state === 'done') {
        A?.alarmSiren?.(false);
        if (ev.kind === 'incendio') A?.survival?.('smoke', false);
      }
    }
    const el = this._fxMs;
    const flick = 0.5 + 0.5 * Math.sin(el / 90);
    if (this._bedLight) {
      if (state === 'warn') {
        this._bedLight.color.setHex(0xffb020);
        this._bedLight.intensity = 8 + 14 * flick;
      } else if (state === 'active') {
        this._bedLight.color.setHex(ev.light);
        this._bedLight.intensity = 10 + 18 * flick;
      } else {
        this._bedLight.color.setHex(this.dressing.light);
        this._bedLight.intensity = 16;
      }
    }
    const d = this._dummy;
    const activeK = state === 'active' ? Math.min(1, (el - ev.atMs) / 1200) : 0;
    const doneK = state === 'done' ? Math.max(0, 1 - (el - (ev.atMs + ev.visualMs)) / 3000) : 0;
    const smokeK = state === 'active' ? activeK : doneK;
    if (this._smokeIM) {
      for (let i = 0; i < 6; i++) {
        const b = this._smokeBase[i];
        const k = smokeK * (0.7 + 0.3 * Math.sin(i * 2.1));
        d.position.set(b.x, b.y + smokeK * (0.35 + (i % 3) * 0.12), b.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(Math.max(0.001, k * 1.4));
        d.updateMatrix();
        this._smokeIM.setMatrixAt(i, d.matrix);
      }
      this._smokeIM.instanceMatrix.needsUpdate = true;
    }
    const fireOn = !!(ev.fire && (state === 'active' || (state === 'done' && doneK > 0)));
    if (this._fireIM) {
      for (let i = 0; i < 3; i++) {
        const b = this._fireBase[i];
        const k = fireOn ? (0.8 + 0.5 * Math.sin(el / 70 + i * 1.9)) * (state === 'active' ? 1 : doneK) : 0;
        d.position.set(b.x, b.y, b.z);
        d.rotation.set(0, 0, 0);
        d.scale.setScalar(Math.max(0.001, k));
        d.updateMatrix();
        this._fireIM.setMatrixAt(i, d.matrix);
      }
      this._fireIM.instanceMatrix.needsUpdate = true;
      this._fireIM.material.emissiveIntensity = 1.6 + 1.2 * Math.abs(Math.sin(el / 60));
    }
    // — TREMOR: acidente (solavanco na pista) sacode mais que o trem
    this.eventShake = state === 'active' ? ev.shake : (state === 'warn' ? 0.15 : 0);
  }

  // Estado atual do evento do ring ('idle'|'warn'|'active'|'done') — o HUD
  // (main3d.updateTrainHud) lê daqui para priorizar o aviso no status.
  eventState() {
    return zuEventStateAt(this.zuEvent, this._fxMs);
  }

  // PARTIDA REAL: driver PÓS-HANDOVER (a câmera já é do jogador). O comboio
  // NUNCA evaporiza: quem saltou vê o comboio terminar a viagem; parado em
  // coluna ele PERMANECE (dwell canônico 4,5 s) e PARTE para frente com
  // rampa quadrática até a VMAX da rota; dispose() é responsabilidade do
  // dono — somente quando gone() (último caminhão limpou a área: via total
  // ≥ max(1,3·len, 210 m) da SSOT — 210 m cobre a coluna de 88 m).
  departStep(dt) {
    const len = this.routeFrame.len;
    if (this._departT == null) {
      if (this.elapsedMs < ZU_CONVOY.ARRIVAL_MS + 900) { this.#drive(dt); return; }
      this._departT = 0;
      this.audio?.brakeHiss?.();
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
    const { ux, uz } = this.routeFrame;
    this.#placeGroup({ x: this.route.x1 + ux * dTrav, z: this.route.z1 + uz * dTrav });
    this.#updateRideFx(total);
    const A = this.audio;
    if (A) {
      if (!this._departRumble && dt0 > 0) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE);
        this._departRumble = true; this._rumbleT = this._departT;
      } else if (this._departRumble && this._departT - (this._rumbleT ?? 0) >= 800) {
        A.trainRumble?.(true, ZU_RIDE_FX.RUMBLE_BASE + ZU_RIDE_FX.RUMBLE_SPEED_GAIN * norm);
        this._rumbleT = this._departT;
      }
      if (dt0 > 0 && !this._departHorned) { this._departHorned = true; A.trainWhistle?.(); }
    }
  }

  // true quando o ÚLTIMO caminhão limpou a área (via total ≥ alvo da SSOT).
  gone() {
    if (this._departT == null) return false;
    return this._departT >= ZU_RIDE_FX.DEPART_DWELL_MS + departGoneMs(this.routeFrame.len);
  }

  setCameraMode(m) {
    if (m === 'cinema' || m === 'interior') this.cameraMode = m;
    return this.cameraMode;
  }
  toggleCameraMode() {
    return this.setCameraMode(this.cameraMode === 'interior' ? 'cinema' : 'interior');
  }

  cameraPose(camera, mode = this.cameraMode) {
    if (mode === 'interior') {
      // POV SENTADO: os olhos do passageiro do lugar 0 (o jogador). O olhar
      // cruza a carroceria pela face do lugar e SAI POR CIMA DA MURETA:
      // salão, co-passageiros e paisagem no quadro (não há janela).
      // O grupo acompanha o relevo — o olhar soma a elevação do líder
      // (lugar 0 = caminhão 0), senão a câmera fica ABAIXO do piso da
      // carroceria quando a rota sai da zona plana.
      const pose = convoyPoseAtInto(this.elapsedMs, this.route, this.pose);
      const { ux, uz, rx, rz } = this.routeFrame;
      const v = convoyEyeLocal(this.elapsedMs, 0, FLOOR_Y);
      const lift = this._terrainLift ?? 0;
      this.cameraEye.set(
        pose.x + ux * v.eye.x + rx * v.eye.z,
        v.eye.y + lift + (this.sway ?? 0) + (this.bounceY ?? 0) * 0.6,
        pose.z + uz * v.eye.x + rz * v.eye.z,
      );
      camera.position.copy(this.cameraEye);
      this.cameraLook.set(
        pose.x + ux * v.look.x + rx * v.look.z,
        v.look.y + lift + (this.bounceY ?? 0) * 0.6,
        pose.z + uz * v.look.x + rz * v.look.z,
      );
      camera.lookAt(this.cameraLook);
      camera.rotation.z += (this.sway ?? 0) * 0.6 + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
      return;
    }
    // Câmera CINEMA — dois planos, por fase:
    //   • em rota / embarque: PERSEGUIÇÃO atrás da coluna (chase): vê os 5
    //     caminhões em coluna, os operativos na carroceria aberta e a
    //     estrada — a VITRINE do comboio. A câmera antiga ficava DENTRO da
    //     caçamba do caminhão 0 olhando 30 m à frente: a cabine (a 4,4 m)
    //     tapava o centro do quadro e os caminhões 1–4 ficavam ATRÁS da
    //     câmera, fora do frustum — por isso nenhum caminhão jamais foi
    //     visto em 3D nos dois retestes de navegador (14:08 e 19:57, 10-12).
    //     O POV interior (X) continua sendo a câmera DENTRO da carroceria.
    //   • na janela (portas): na mureta, olhando o corredor do SALTO
    //     CONTROLADO (lateral SSOT + avanço da rota) — o jogador vê a
    //     trajetória do pouso. Também soma a elevação do terreno.
    const pose = convoyPoseAtInto(this.elapsedMs, this.route, this.pose);
    const { ux, uz, rx, rz } = this.routeFrame;
    const atMureta = this.phase === 'portas';
    if (!atMureta) {
      // Chase: 95 m atrás do líder (7 m atrás da cauda), 14 m de lado,
      // 9 m acima do terreno no ponto da câmera; olhar no caminhão 2
      // (40 m atrás do líder, centro da coluna). Enquadramento medido em
      // teste (Node, seed do reteste): os 5 caminhões + cabeças dos
      // passageiros dentro do quadro (|NDC| ≤ 0,8) nos dois mundos, em
      // rota; robusto a aspecto (até 1:1).
      const ex = pose.x - ux * 95 + rx * 14, ez = pose.z - uz * 95 + rz * 14;
      const ey = terrainHeightAt(ex, ez, this.worldId) + 9;
      const lx = pose.x - ux * 40, lz = pose.z - uz * 40;
      const ly = terrainHeightAt(lx, lz, this.worldId) + 1.5;
      this.cameraEye.set(ex, ey, ez);
      camera.position.copy(this.cameraEye);
      this.cameraLook.set(lx, ly, lz);
      camera.lookAt(this.cameraLook);
      camera.rotation.z += (this.sway ?? 0) * 0.6 + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
      return;
    }
    // câmera na mureta (lado +Z local = lateral SSOT do salto): vê a rota e o Ring
    const lift = this._terrainLift ?? 0;
    this.cameraEye.set(
      pose.x + ux * -0.5 + rx * 1.45,
      FLOOR_Y + EYE_Y + lift + (this.sway ?? 0) + (this.bounceY ?? 0) * 0.6,
      pose.z + uz * -0.5 + rz * 1.45,
    );
    camera.position.copy(this.cameraEye);
    // olhar: FORA pela mureta na janela — o corredor do SALTO CONTROLADO
    // (lateral SSOT + avanço da rota): o jogador vê a trajetória do pouso.
    this.cameraLook.set(pose.x + rx * 13 + ux * 5, FLOOR_Y - 1.8 + lift, pose.z + rz * 13 + uz * 5);
    camera.lookAt(this.cameraLook);
    camera.rotation.z += (this.sway ?? 0) * 0.6 + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
  }

  // Salto da carroceria (entrada oficial): disponível só na janela das muretas.
  tryJump() {
    if (this.done || !convoyDoorWindowOpen(this.elapsedMs)) return null;
    return safeConvoyJumpPose(this.elapsedMs, this.route, 0, this.jumpSafeRadius);
  }
  elapsedS() { return this.elapsedMs / 1000; }
  remainingToCombatS() { return this.#remainingToCombat(); }
  #remainingToCombat() {
    return Math.max(0, (ZU_CONVOY.ARRIVAL_MS + ZU_CONVOY.GRACE_S * 1000 - this.elapsedMs) / 1000);
  }

  #stopEventAudio() {
    this.audio?.alarmSiren?.(false);
    if (this.zuEvent?.kind === 'incendio') this.audio?.survival?.('smoke', false);
    this.eventShake = 0;
  }

  end(reason = 'done') {
    if (this.done) return;
    this.done = true;
    this.audio?.trainRumble?.(false);
    this.#stopEventAudio();
    this.onDone?.(reason);
  }
  dispose() {
    this.audio?.trainRumble?.(false);
    this.#stopEventAudio();
    this.scene.remove(this.group);
    if (this._dirtStrip) {
      this.scene.remove(this._dirtStrip);
      this._dirtStrip.geometry?.dispose?.();
      this._dirtStrip.material?.dispose?.();
      this._dirtStrip = null;
    }
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}
