// Khaaos Run — DESEMBARQUE NAVAL DO ZU (Arukheea): viagem a bordo da
// frota de 10 lanchas (visual + câmera de primeira pessoa).
//
// Protocolo canônico (SSOT src/shared/zuLanding.js): EMBARQUE → EM ROTA
// (borda fechada) → BORDA LIVRE (salto pra água rasa) → ENCALHE em duas
// ondas, rampa de proa baixando → grace 15 s → COMBATE. Esta classe é
// APENAS apresentação: poses são as funções puras da SSOT, regras vivem
// na sim/autoridade. Caminhões e ponte NÃO existem aqui — Arukheea
// aposentou os dois (Ckesalth segue no ConvoyRide).
//
// Asset: Higgins forjado (SM_LanchaDesembarque_Arukheea, nome oficial
// EVA RUGEBALEPOKABIMIPA) cruzando a Ponte SERE Forge3D→jogo — quando
// o GLB pousa, a frota vira 2 InstancedMesh LOD0 (casco 1.712 tris +
// rampa 354 tris × 10 lanchas = 20.660 tris, 2 draws) nas MESMAS poses
// SSOT. Até pousar — e para sempre, se o fetch/parse falhar — vale o
// fallback procedural HONESTO (casco blindado, rampa articulada, posto
// do timoneiro, motor): zero regressão. Pipeline/spec em
// Docs/ZU_ARUKHEEA_DESEMBARQUE_NAVAL.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  passengerMaterials, passengerGeometries,
  PASSENGER_VEST_COLORS, PASSENGER_SKIN_COLORS,
} from './passenger3d.js';
import { resolveTrainTheme } from '../shared/zuTrainTheme.js';
import {
  ZU_LANDING, LAST_CRAFT_STOP_MS, landingDoorWindowOpen, craftPoseAt,
  rampAngleAt, safeLandingJumpPose, occupiedCraftSeats, landingEyeLocal,
  landingDressing, zuLandingPhase, apacheFlybyPoseAt, craftStopMs,
} from '../shared/zuLanding.js';
import { zuEventStateAt } from '../shared/zuInterior.js';
import { seatBreathAt } from '../shared/zuRideFx.js';
import { loadHigginsLod0, HIGGINS_RAMP_MAX_RAD } from './assets3d.js';

const SEA_Y = 0.3; // lâmina do mar de Arukheea (worldmarks sea ring)

function mat(color, { metal = 0.5, rough = 0.6, emissive = null, emissiveIntensity = 0, opacity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough,
    emissive: emissive ?? color, emissiveIntensity,
    transparent: opacity < 1, opacity,
  });
}

function box(w, h, d, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rx, 0, rz))
    .setPosition(x, y, z);
  g.applyMatrix4(m);
  return g;
}

// Casco procedural da lancha (frame local: +X proa, origem na linha
// d'água, centro do casco). Peças fundidas por material.
function hullGeometries() {
  const L = ZU_LANDING.CRAFT_LEN_M, W = ZU_LANDING.CRAFT_WIDTH_M;
  const deckY = ZU_LANDING.DECK_Y, gun = ZU_LANDING.GUNWALE_H_M;
  const hull = mergeGeometries([
    box(L, 0.5, W - 0.7, 0, 0.05, 0),                              // fundo chato
    box(L - 0.6, gun, 0.18, -0.2, deckY + gun / 2, (W / 2 - 0.09)), // borda +Z
    box(L - 0.6, gun, 0.18, -0.2, deckY + gun / 2, -(W / 2 - 0.09)),// borda −Z
    box(0.18, gun, W, -L / 2 + 0.09, deckY + gun / 2, 0),          // popa
    box(1.4, gun * 0.92, 0.18, L / 2 - 0.55, deckY + gun / 2, W / 2 - 0.42, 0, 0.5),  // bochecha proa +Z
    box(1.4, gun * 0.92, 0.18, L / 2 - 0.55, deckY + gun / 2, -(W / 2 - 0.42), 0, -0.5), // bochecha proa −Z
    box(0.9, 0.55, 0.7, -L / 2 + 1.0, deckY + 0.28, 0),            // motor na popa
    // Referências LCVP/Higgins de Lucas (2026-12-26): caixa do motor
    // central na popa, cuba do timoneiro e nervuras externas do casco.
    box(2.0, 0.72, 1.35, -L / 2 + 2.15, deckY + 0.36, 0),
    box(0.95, 0.5, 0.95, -L / 2 + 1.15, deckY + 0.72, W / 2 - 0.72),
    ...[-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].flatMap((x) => [
      box(0.1, gun * 0.92, 0.07, x, deckY + gun / 2, W / 2 + 0.015),
      box(0.1, gun * 0.92, 0.07, x, deckY + gun / 2, -(W / 2 + 0.015)),
    ]),
  ]);
  const deck = mergeGeometries([
    box(L - 0.5, 0.1, W - 0.4, -0.15, deckY, 0),                   // convés
    box(L - 0.6, 0.09, 0.3, -0.2, deckY + gun + 0.04, W / 2 - 0.09),  // corrimão +Z
    box(L - 0.6, 0.09, 0.3, -0.2, deckY + gun + 0.04, -(W / 2 - 0.09)), // corrimão −Z
    box(0.7, 0.9, 0.6, -L / 2 + 1.9, deckY + 0.45, W / 2 - 0.75),  // posto do timoneiro
    box(2.2, 0.34, 0.5, -1.2, deckY + 0.17, W / 2 - 0.55),         // banco/caixa lateral
    box(2.2, 0.34, 0.5, -1.2, deckY + 0.17, -(W / 2 - 0.55)),
    // Convés nervurado do Higgins (referência superior de Lucas):
    // ripas transversais antiderrapantes no poço das tropas.
    ...Array.from({ length: 17 }, (_, i) => box(0.12, 0.045, W - 0.85, -2.6 + i * 0.42, deckY + 0.075, 0)),
    // anteparas internas baixas ao longo das bordas do poço
    box(L - 3.4, 0.42, 0.08, 0.55, deckY + 0.28, W / 2 - 0.34),
    box(L - 3.4, 0.42, 0.08, 0.55, deckY + 0.28, -(W / 2 - 0.34)),
  ]);
  const stripe = mergeGeometries([
    box(L - 1.2, 0.22, 0.06, -0.3, deckY + gun * 0.62, W / 2 + 0.02),
    box(L - 1.2, 0.22, 0.06, -0.3, deckY + gun * 0.62, -(W / 2 + 0.02)),
  ]);
  // Rampa de proa: nó articulado separado, pivô na base (origem do
  // geometry = pivô; placa sobe +Y quando fechada, baixa girando em Z).
  const ramp = mergeGeometries([
    // placa com FENDA DE VISADA horizontal (olho do jogador vê a praia
    // crescendo sem a rampa virar parede preta — leitura do G100)
    box(0.14, 1.55, W - 0.85, 0, 0.775, 0),
    box(0.14, ZU_LANDING.RAMP_LEN_M - 1.95, W - 0.85, 0, 1.95 + (ZU_LANDING.RAMP_LEN_M - 1.95) / 2, 0),
    box(0.2, 0.16, W - 0.85, 0.02, ZU_LANDING.RAMP_LEN_M - 0.1, 0), // lábio da rampa
    box(0.06, ZU_LANDING.RAMP_LEN_M * 0.8, 0.18, -0.1, ZU_LANDING.RAMP_LEN_M / 2, (W - 0.85) / 2 - 0.2),
    box(0.06, ZU_LANDING.RAMP_LEN_M * 0.8, 0.18, -0.1, ZU_LANDING.RAMP_LEN_M / 2, -((W - 0.85) / 2 - 0.2)),
    // nervuras horizontais da rampa (referência LCVP): leitura de placa
    // blindada articulada, não parede lisa
    ...[0.45, 0.95, 1.45, 2.05, 2.45].map((y) => box(0.05, 0.09, W - 0.95, -0.11, y, 0)),
  ]);
  return { hull, deck, stripe, ramp };
}

export class LandingRide {
  constructor({ scene, route, startAt = 0, onJump = null, onDone = null, onPhase = null,
    audio = null, worldId = 'Arukheea', theme = null,
    operativeCount = ZU_LANDING.CRAFT_CAPACITY, zuEvent = null,
    jumpSafeRadius = 365, ringFinal = null } = {}) {
    this.scene = scene; this.route = route;
    this.theme = resolveTrainTheme(worldId);
    this.worldId = this.theme.worldId;
    this.dressing = landingDressing(theme ?? this.theme);
    this.zuEvent = (zuEvent && typeof zuEvent === 'object') ? zuEvent : null;
    this.operativeCount = Math.max(0, Math.min(
      ZU_LANDING.CRAFT * ZU_LANDING.CRAFT_CAPACITY, Math.floor(Number(operativeCount) || 0)));
    this.jumpSafeRadius = Number.isFinite(jumpSafeRadius) ? jumpSafeRadius : 365;
    this.ringFinal = ringFinal ?? { x: 212, z: -212 };
    this.audio = audio;
    this.onJump = onJump; this.onDone = onDone; this.onPhase = onPhase;
    this.done = false; this.phase = null;
    this.cameraMode = 'interior'; // primeira pessoa presente (Lucas)
    this.elapsedMs = Math.max(0, Number(startAt) || 0) * 1000;
    this._fxMs = this.elapsedMs;
    this._eventState = 'idle'; this.eventShake = 0;
    this._departT = null; this._rumbleOn = false; this._rumbleT = 0;
    this._horned = false; this._rampSounded = false;
    const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
    const len = Math.hypot(dx, dz) || 1;
    this.routeFrame = Object.freeze({
      dx, dz, len, ux: dx / len, uz: dz / len, rx: -dz / len, rz: dx / len,
      heading: Math.atan2(-(dz / len), dx / len),
    });
    this.cameraEye = new THREE.Vector3();
    this.cameraLook = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this.group = new THREE.Group();
    this.group.name = 'zu-landing-fleet';
    this.group.userData.noCamBlock = true;
    this._higgins = null; // { hullIM, rampIM, pivotX, pivotY } quando o GLB pousa
    this._disposed = false;
    this.#build();
    scene.add(this.group);
    this.#placeFleet(0);
    this.#loadHiggins();
  }

  // Travessia do Higgins: dispara o load na construção (fetch/parse em
  // paralelo com o embarque); o procedural nasce visível e só some
  // quando o LOD0 pousa íntegro. Falha em qualquer etapa = nada muda.
  //
  // Conversão de frame GLB→jogo: o asset tem proa em −Z e base y=0; o
  // jogo tem proa em +X e origem na linha d'água. rotateY(−90°) na
  // geometria leva −Z→+X (proa z=−5,48 → x=+5,48; popa z=+5,57 →
  // x=−5,57; boca x=±1,78 → z=±1,78). Assentamento vertical pela linha
  // d'água do asset: casco desce 0,45 m, então a lâmina do mar
  // (SEA_Y=0,30) corta o casco exatamente no calado autorado — quilha
  // em y_mundo=−0,16 encalhada (afunda na areia molhada, como deve) e
  // topo da borda a 2,00 m sobre a água. Pivô da rampa no frame do
  // jogo: x=+5,32 (de z=−5,32), y=0,18−0,45=−0,27 sobre a água — o
  // piso do poço do asset (y=0,18) é a altura da dobradiça.
  //
  // Ângulo da rampa: a SSOT (rampAngleAt) vai a 110° p/ a rampa
  // procedural (pivô y=+0,50, placa 2,6 m, ponta em y_mundo≈−0,09).
  // A placa do Higgins tem 2,38 m sobre um pivô bem mais baixo
  // (y_mundo=0,03): a 110° a ponta iria a y_mundo=−0,78 — 78 cm
  // enterrada, rampa visualmente amputada; a 98° (máximo autorado do
  // asset/animação) a ponta fica em y_mundo=−0,30, toe cravado na
  // areia molhada do encalhe. O visual limita em 98°; relógio, grace
  // 15 s e rampAngleAt da SSOT ficam intocados.
  //
  // Limite conhecido (não escondido): os pés dos passageiros da SSOT
  // ficam a 0,60 m sobre a água e o piso do poço do Higgins assentado
  // fica a −0,27 m — vão de 0,87 m dentro do poço (olho do jogador a
  // 2,27 m segue acima da borda de 2,00 m e da rampa fechada de
  // 2,11 m). Corrigir é decisão de SSOT/apresentação de passageiros,
  // fora desta travessia; registrado p/ o veredito no G100.
  async #loadHiggins() {
    const parts = await loadHigginsLod0().catch(() => null);
    if (!parts || this._disposed) return; // sem GLB: procedural permanece
    const hullGeo = parts.hull.geometry.clone();
    hullGeo.rotateY(-Math.PI / 2);
    hullGeo.translate(0, -parts.waterlineY, 0);
    const rampGeo = parts.ramp.geometry.clone();
    rampGeo.rotateY(-Math.PI / 2); // origem segue no pivô da dobradiça
    if (this._disposed) { hullGeo.dispose(); rampGeo.dispose(); return; }
    const N = ZU_LANDING.CRAFT;
    const mk = (geo, name) => {
      const im = new THREE.InstancedMesh(geo, parts.hull.material, N);
      im.name = name; im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(im); return im;
    };
    this._higgins = {
      hullIM: mk(hullGeo, 'landing-higgins-hull'),
      rampIM: mk(rampGeo, 'landing-higgins-ramp'),
      pivotX: -parts.rampPivot[2],
      pivotY: parts.rampPivot[1] - parts.waterlineY,
    };
    // Visual procedural some só com o Higgins pousado (fallback intacto
    // por baixo: se algo falhar depois, ele continua existindo).
    for (const im of [this._hullIM, this._deckIM, this._stripeIM, this._rampIM]) {
      im.visible = false;
    }
    this.#placeFleet(0);
  }

  #build() {
    const g = this.group;
    const d = this.dressing;
    const geos = hullGeometries();
    const N = ZU_LANDING.CRAFT;
    const mk = (geo, material, name) => {
      const im = new THREE.InstancedMesh(geo, material, N);
      im.name = name; im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      g.add(im); return im;
    };
    this._hullIM = mk(geos.hull, mat(d.hullWorn, { metal: 0.45, rough: 0.72 }), 'landing-hull');
    this._deckIM = mk(geos.deck, mat(d.ramp, { metal: 0.4, rough: 0.8 }), 'landing-deck');
    this._stripeIM = mk(geos.stripe, mat(d.stripe, { metal: 0.3, rough: 0.6 }), 'landing-stripe');
    this._rampIM = mk(geos.ramp, mat(d.ramp, { metal: 0.5, rough: 0.65 }), 'landing-ramp');
    // Esteira de espuma atrás de cada lancha (pool instanciado, ∝ velocidade)
    const foamGeo = new THREE.PlaneGeometry(9, 4.6);
    foamGeo.rotateX(-Math.PI / 2);
    this._foamIM = new THREE.InstancedMesh(foamGeo,
      mat(d.foam, { metal: 0, rough: 1, opacity: 0.3 }), N);
    this._foamIM.name = 'landing-foam';
    this._foamIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    g.add(this._foamIM);
    // Spray da arrebentação (pool de pontos, determinístico por elapsed)
    const SPRAY = 240;
    this._sprayBase = Array.from({ length: SPRAY }, (_, i) => ({
      craft: i % N, seed: (i * 0.6180339887) % 1, side: i % 2 ? 1 : -1,
    }));
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPRAY * 3), 3));
    this._spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({
      color: d.foam, size: 0.16, transparent: true, opacity: 0.75, depthWrite: false,
    }));
    this._spray.name = 'landing-spray';
    g.add(this._spray);
    this.#buildPassengers();
    this.#buildEventFx();
    this.#buildApacheFlyby();
  }

  #buildPassengers() {
    // Zheers EM PÉ de frente pra rampa (2 fileiras de 5 por lancha).
    this._occupied = occupiedCraftSeats(this.operativeCount);
    const n = Math.max(1, this._occupied.length);
    const geos = passengerGeometries();
    const mats = passengerMaterials();
    const mk = (geo, material, name, count = n) => {
      const im = new THREE.InstancedMesh(geo, material, count);
      im.name = name; im.castShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(im); return im;
    };
    this._torsoIM = mk(geos.torso, mats.OPERATIVE, 'landing-passenger-torso');
    this._headIM = mk(geos.head, mats.PEOPLE, 'landing-passenger-head');
    this._helmetIM = mk(geos.helmet, mats.DARK, 'landing-passenger-helmet');
    const limbGeo = new THREE.BoxGeometry(0.15, 0.78, 0.17);
    this._legIM = mk(limbGeo, mat(0x3a4038, { metal: 0.05, rough: 0.9 }), 'landing-passenger-legs', n * 2);
    const armGeo = new THREE.BoxGeometry(0.11, 0.62, 0.12);
    this._armIM = mk(armGeo, mat(0x424a3e, { metal: 0.05, rough: 0.9 }), 'landing-passenger-arms', n * 2);
    // Arma erguida/mostrada (provocação) — caixa fina na mão direita.
    const gunGeo = new THREE.BoxGeometry(0.72, 0.09, 0.07);
    this._gunIM = mk(gunGeo, mat(0x23262b, { metal: 0.6, rough: 0.45 }), 'landing-passenger-guns');
    const cTmp = new THREE.Color();
    for (const st of this._occupied) {
      this._torsoIM.setColorAt(st.index,
        cTmp.setHex(PASSENGER_VEST_COLORS[st.index % PASSENGER_VEST_COLORS.length]));
      this._headIM.setColorAt(st.index,
        cTmp.setHex(PASSENGER_SKIN_COLORS[st.index % PASSENGER_SKIN_COLORS.length]));
    }
    for (const im of [this._torsoIM, this._headIM, this._helmetIM]) {
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  #buildEventFx() {
    // Fogo/fumaça do evento do Zu na popa da lancha do jogador.
    this._eventFx = new THREE.Group();
    this._eventFx.name = 'landing-event-fx';
    const fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 1.5, 7),
      mat(0xff7a26, { metal: 0, rough: 1, emissive: 0xff5a00, emissiveIntensity: 1.6, opacity: 0.9 }));
    fire.position.y = 0.8; fire.name = 'landing-event-fire';
    const smoke = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 7, 6),
      mat(this.dressing.smoke, { metal: 0, rough: 1, opacity: 0.45 }));
    smoke.position.y = 1.9; smoke.name = 'landing-event-smoke';
    this._eventFx.add(fire, smoke);
    this._eventFx.visible = false;
    this.group.add(this._eventFx);
  }

  #buildApacheFlyby() {
    // Rasante do Apache: silhueta procedural de aeronave pesada (fallback
    // honesto até o GLB forjado atravessar — frente do resgate #704 é
    // outra; aqui é só o beat cinematográfico, sem interação).
    const heli = new THREE.Group();
    heli.name = 'apache-flyby';
    const bodyMat = mat(0x2e3430, { metal: 0.55, rough: 0.5 });
    const body = new THREE.Mesh(mergeGeometries([
      box(7.5, 1.7, 1.9, 0, 0, 0),
      box(2.2, 1.2, 1.5, 3.4, -0.15, 0),          // nariz/cockpit tandem
      box(5.5, 0.55, 0.55, -6.2, 0.45, 0),        // cauda
      box(0.4, 1.6, 0.18, -8.8, 0.9, 0),          // estabilizador
      box(1.8, 0.5, 3.4, 0.6, -0.35, 0),          // asas curtas/stubs
      box(0.5, 0.9, 0.5, 1.8, -1.15, 0.8),        // trem
      box(0.5, 0.9, 0.5, 1.8, -1.15, -0.8),
    ]), bodyMat);
    body.castShadow = true;
    const rotor = new THREE.Group();
    rotor.name = 'apache-flyby-rotor';
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 24),
      mat(0x1c1f1d, { metal: 0.2, rough: 0.8, opacity: 0.28 }));
    disc.rotation.x = -Math.PI / 2;
    const blades = new THREE.Mesh(mergeGeometries([
      box(14.2, 0.06, 0.42, 0, 0, 0), box(0.42, 0.06, 14.2, 0, 0, 0),
    ]), bodyMat);
    rotor.add(disc, blades);
    rotor.position.y = 1.25;
    heli.add(body, rotor);
    heli.visible = false;
    heli.userData.interactive = false;
    this._apache = heli; this._apacheRotor = rotor;
    this.group.add(heli);
  }

  // Posiciona frota + passageiros + FX a partir das poses PURAS da SSOT.
  // `recedeM` > 0 na partida pós-handover (frota recua ao mar).
  #placeFleet(recedeM) {
    const { ux, uz, rx, rz, heading } = this.routeFrame;
    const dummy = this._dummy;
    const el = this._fxMs;
    this._craftPoses = [];
    for (let c = 0; c < ZU_LANDING.CRAFT; c++) {
      const pose = craftPoseAt(el, this.route, c);
      const x = pose.x - ux * recedeM, z = pose.z - uz * recedeM;
      const bob = pose.beached ? 0 : Math.sin(el / 1000 * 1.9 + c * 1.7) * 0.07 * (0.4 + pose.speedNorm);
      const pitch = pose.beached ? 0.012 : Math.sin(el / 1000 * 1.6 + c) * 0.02 * (0.3 + pose.speedNorm);
      const y = SEA_Y + bob;
      this._craftPoses.push({ x, z, y, pose });
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, heading, pitch);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this._hullIM.setMatrixAt(c, dummy.matrix);
      this._deckIM.setMatrixAt(c, dummy.matrix);
      this._stripeIM.setMatrixAt(c, dummy.matrix);
      // Higgins LOD0: MESMA pose SSOT do casco procedural.
      if (this._higgins) this._higgins.hullIM.setMatrixAt(c, dummy.matrix);
      // Rampa: pivô na base da proa, gira em torno do eixo lateral (Z local)
      const rampAng = recedeM > 0 ? 0 : rampAngleAt(el, c);
      const pivotLocal = { x: ZU_LANDING.CRAFT_LEN_M / 2 - 0.35, y: ZU_LANDING.DECK_Y - 0.05 };
      dummy.position.set(
        x + ux * pivotLocal.x, y + pivotLocal.y, z + uz * pivotLocal.x);
      dummy.rotation.set(0, heading, pitch - rampAng);
      dummy.updateMatrix();
      this._rampIM.setMatrixAt(c, dummy.matrix);
      // Rampa do Higgins: mesmo relógio SSOT, pivô do asset e ângulo
      // limitado ao máximo autorado de 98° (contas em #loadHiggins).
      if (this._higgins) {
        const h = this._higgins;
        dummy.position.set(x + ux * h.pivotX, y + h.pivotY, z + uz * h.pivotX);
        dummy.rotation.set(0, heading, pitch - Math.min(rampAng, HIGGINS_RAMP_MAX_RAD));
        dummy.updateMatrix();
        h.rampIM.setMatrixAt(c, dummy.matrix);
      }
      // Esteira de espuma atrás da popa, ∝ velocidade
      const foamK = Math.max(0.001, pose.speedNorm * (recedeM > 0 ? 0.7 : 1));
      dummy.position.set(x - ux * (ZU_LANDING.CRAFT_LEN_M / 2 + 3.2), SEA_Y + 0.04,
        z - uz * (ZU_LANDING.CRAFT_LEN_M / 2 + 3.2));
      dummy.rotation.set(0, heading, 0);
      dummy.scale.set(foamK, 1, 0.5 + foamK * 0.7);
      dummy.updateMatrix();
      this._foamIM.setMatrixAt(c, dummy.matrix);
    }
    for (const im of [this._hullIM, this._deckIM, this._stripeIM, this._rampIM, this._foamIM]) {
      im.instanceMatrix.needsUpdate = true;
    }
    if (this._higgins) {
      this._higgins.hullIM.instanceMatrix.needsUpdate = true;
      this._higgins.rampIM.instanceMatrix.needsUpdate = true;
    }
    this.#placePassengers();
    this.#placeSpray();
    this.#placeEventFx();
    this.#placeApache();
  }

  #placePassengers() {
    const { ux, uz, rx, rz, heading } = this.routeFrame;
    const dummy = this._dummy;
    const el = this._fxMs;
    const deckY = ZU_LANDING.DECK_Y + 0.05;
    for (const st of this._occupied) {
      const cp = this._craftPoses[st.craft];
      if (!cp) continue;
      const br = seatBreathAt(st.index, el);
      // Terror/provocação determinísticos: balanço de guerra + arma erguida
      // oscilando (grito de guerra), sem aleatoriedade.
      const warSway = Math.sin(el / 1000 * 2.6 + st.index * 1.31) * 0.05;
      const gunRaise = 0.5 + 0.5 * Math.sin(el / 1000 * 1.8 + st.index * 2.17);
      const wx = cp.x + ux * st.sx + rx * st.sz;
      const wz = cp.z + uz * st.sx + rz * st.sz;
      const baseY = cp.y + deckY;
      const put = (im, index, lx, ly, lz, rzRot = 0, ryRot = 0) => {
        dummy.position.set(wx + ux * lx + rx * lz, baseY + ly, wz + uz * lx + rz * lz);
        dummy.rotation.set(0, heading + ryRot, rzRot);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        im.setMatrixAt(index, dummy.matrix);
      };
      put(this._legIM, st.index * 2, 0, 0.39, -0.14, 0.06);
      put(this._legIM, st.index * 2 + 1, 0, 0.39, 0.14, -0.06);
      put(this._torsoIM, st.index, warSway, 1.02 + br.bobY, 0, warSway * 0.6, -Math.PI / 2);
      put(this._headIM, st.index, warSway, 1.56 + br.bobY * 1.15, 0, 0, -Math.PI / 2 + br.headYaw);
      put(this._helmetIM, st.index, warSway, 1.56 + br.bobY * 1.15, 0, 0, -Math.PI / 2 + br.headYaw);
      put(this._armIM, st.index * 2, 0.12, 1.08, -0.34, -0.5 - gunRaise * 0.5);
      put(this._armIM, st.index * 2 + 1, 0.12, 1.08, 0.34, -0.35);
      put(this._gunIM, st.index, 0.42, 1.28 + gunRaise * 0.34, -0.36, -0.25 - gunRaise * 0.55);
    }
    for (const im of [this._torsoIM, this._headIM, this._helmetIM, this._legIM, this._armIM, this._gunIM]) {
      im.instanceMatrix.needsUpdate = true;
    }
  }

  #placeSpray() {
    const pos = this._spray.geometry.attributes.position;
    const { ux, uz, rx, rz } = this.routeFrame;
    const el = this._fxMs / 1000;
    for (let i = 0; i < this._sprayBase.length; i++) {
      const b = this._sprayBase[i];
      const cp = this._craftPoses[b.craft];
      const cycle = (el * 0.9 + b.seed) % 1;
      const k = cp.pose.speedNorm;
      const along = ZU_LANDING.CRAFT_LEN_M / 2 - cycle * 4;
      const lat = b.side * (ZU_LANDING.CRAFT_WIDTH_M / 2 + cycle * 1.1);
      pos.setXYZ(i,
        cp.x + ux * along + rx * lat,
        SEA_Y + 0.15 + Math.sin(cycle * Math.PI) * 0.85 * k,
        cp.z + uz * along + rz * lat);
    }
    pos.needsUpdate = true;
    this._spray.material.opacity = 0.25 + 0.55 * (this._craftPoses[0]?.pose.speedNorm ?? 0);
  }

  #placeEventFx() {
    const state = zuEventStateAt(this.zuEvent, this._fxMs);
    this._eventState = state;
    const active = !!this.zuEvent && (state === 'active' || state === 'warned');
    this._eventFx.visible = active;
    this.eventShake = active && this.zuEvent.kind === 'acidente' ? 1 : active ? 0.45 : 0;
    if (!active) return;
    const cp = this._craftPoses[0];
    const { ux, uz } = this.routeFrame;
    const atBow = this.zuEvent.kind === 'bomba';
    const along = atBow ? ZU_LANDING.CRAFT_LEN_M / 2 : -ZU_LANDING.CRAFT_LEN_M / 2 + 1;
    this._eventFx.position.set(cp.x + ux * along, cp.y + ZU_LANDING.DECK_Y, cp.z + uz * along);
    const flicker = 0.85 + 0.3 * Math.sin(this._fxMs / 90);
    this._eventFx.scale.setScalar(flicker);
    this._eventFx.children[0].visible = this.zuEvent.kind !== 'gas';
  }

  #placeApache() {
    const pose = apacheFlybyPoseAt(this._fxMs, this.route, this.ringFinal);
    this._apache.visible = !!pose;
    if (!pose) return;
    const next = apacheFlybyPoseAt(this._fxMs + 120, this.route, this.ringFinal) ?? pose;
    this._apache.position.set(pose.x, pose.y, pose.z);
    this._apache.rotation.y = Math.atan2(-(next.z - pose.z), next.x - pose.x);
    this._apache.rotation.z = 0.08; // bank leve do rasante
    this._apacheRotor.rotation.y = (this._fxMs / 1000) * 28;
  }

  update(dt) {
    if (this.done) return;
    this.#drive(dt);
  }

  #drive(dt) {
    this.elapsedMs += dt * 1000;
    this._fxMs = this.elapsedMs;
    const phase = zuLandingPhase(this.elapsedMs);
    if (phase !== this.phase) {
      this.phase = phase;
      this.onPhase?.(phase, this.remainingToCombatS());
    }
    this.#placeFleet(0);
    const A = this.audio, el = this.elapsedMs;
    if (A) {
      if (!this._rumbleOn) { A.trainRumble?.(true, 0.5); this._rumbleOn = true; this._rumbleT = el; }
      else if (el - this._rumbleT >= 800) { A.trainRumble?.(true, 0.65); this._rumbleT = el; }
      if (this.phase === 'em_rota' && !this._horned) { this._horned = true; A.trainWhistle?.(); }
      if (!this._rampSounded && el >= craftStopMs(0)) {
        this._rampSounded = true; A.door?.(true, 0, 'metal');
      }
    }
    // Handover: lancha do jogador encalhou + rampa baixou → câmera do jogo.
    if (this.elapsedMs >= craftStopMs(0) + ZU_LANDING.RAMP_LOWER_MS + 400) this.end('arrived');
  }

  eventState() { return zuEventStateAt(this.zuEvent, this._fxMs); }

  // Persistência pós-handover (Lucas 2026-12-26): as lanchas ficam
  // encalhadas na praia como cenário do Ring — não recuam, não evaporam.
  // departStep só completa os encalhes restantes e congela a frota.
  departStep(dt) {
    if (this._settled) return;
    if (this.elapsedMs < LAST_CRAFT_STOP_MS + 2500) {
      this.elapsedMs += dt * 1000; this._fxMs = this.elapsedMs;
      this.#placeFleet(0);
      return;
    }
    this._settled = true;
    this.#placeFleet(0);
  }

  gone() {
    return false; // frota persistente encalhada; dispose só no fim da partida
  }

  setCameraMode(m) {
    if (m === 'cinema' || m === 'interior') this.cameraMode = m;
    return this.cameraMode;
  }
  toggleCameraMode() {
    return this.setCameraMode(this.cameraMode === 'interior' ? 'cinema' : 'interior');
  }

  cameraPose(camera, mode = this.cameraMode) {
    const { ux, uz, rx, rz } = this.routeFrame;
    const cp = this._craftPoses?.[0] ?? { x: this.route.x0, z: this.route.z0, y: SEA_Y };
    if (mode === 'interior') {
      // PRIMEIRA PESSOA presente e integrante: olho em pé entre os 9,
      // olhar pra rampa/praia, cabeça chacoalhando com as ondas.
      const v = landingEyeLocal(this.elapsedMs, 0);
      this.cameraEye.set(
        cp.x + ux * v.eye.x + rx * v.eye.z,
        cp.y + v.eye.y,
        cp.z + uz * v.eye.x + rz * v.eye.z);
      camera.position.copy(this.cameraEye);
      this.cameraLook.set(
        cp.x + ux * v.look.x + rx * v.look.z,
        cp.y + v.look.y,
        cp.z + uz * v.look.x + rz * v.look.z);
      camera.lookAt(this.cameraLook);
      camera.rotation.z += Math.sin(this.elapsedMs / 1000 * 1.3) * 0.012
        + (this.eventShake ?? 0) * 0.03 * Math.sin(this._fxMs / 70);
      return;
    }
    // Cinema: perseguição lateral da frota em leque (ondas atrás, praia à frente).
    const ex = cp.x - ux * 42 + rx * 26, ez = cp.z - uz * 42 + rz * 26;
    this.cameraEye.set(ex, 13, ez);
    camera.position.copy(this.cameraEye);
    this.cameraLook.set(cp.x + ux * 18, 1.2, cp.z + uz * 18);
    camera.lookAt(this.cameraLook);
    camera.rotation.z += (this.eventShake ?? 0) * 0.02 * Math.sin(this._fxMs / 70);
  }

  tryJump() {
    if (this.done || !landingDoorWindowOpen(this.elapsedMs)) return null;
    return safeLandingJumpPose(this.elapsedMs, this.route, 0, this.jumpSafeRadius);
  }
  elapsedS() { return this.elapsedMs / 1000; }
  remainingToCombatS() {
    return Math.max(0, (ZU_LANDING.ARRIVAL_MS + ZU_LANDING.GRACE_S * 1000 - this.elapsedMs) / 1000);
  }

  end(reason = 'done') {
    if (this.done) return;
    this.done = true;
    this.audio?.trainRumble?.(false);
    this.eventShake = 0;
    this.onDone?.(reason);
  }
  dispose() {
    this._disposed = true; // load do Higgins pousando depois não adiciona nada
    this.audio?.trainRumble?.(false);
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose(); // buffers de instância (incl. Higgins)
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    this._higgins = null;
  }
}
