// Khaaos Run — Fase 69 — ESTAÇÃO CANÔNICA DO ZU na chegada (cenário dirigido
// pelo pipeline de IA: RAG → zu_asset_plan → geometria → zu_asset_validate).
//
// Documento canônico (SSOT src/shared/zuTrain.js + src/shared/zuArmory.js):
//   • a chegada ESCALONADA desembarca os 100 operativos na grade da plataforma
//     (platformSlotPose — ao longo ±8.1 m × lateral ±10.8 m, plano y = 0);
//   • o SALTO CONTROLADO usa o corredor lateral seguro (até 7.85 m — NUNCA
//     obstruído por cenário);
//   • o vagão de armamentos descarrega na faixa de resgate (armorySlotPose —
//     ao longo 12.6..23.6 m, lateral +4.9 m, loot em y 0.55).
//
// Esta classe é APENAS apresentação (plataforma + marquise + iluminação +
// doca de resgate): nenhum collider, nenhuma regra, custo por frame ZERO
// (estática — nada de update()). Toda a anatomia é derivada das MESMAS
// funções puras da SSOT (zero drift visual ↔ gameplay):
//   • a grade de desembarque define a CAMADA da plataforma;
//   • os 6 pads da doca nascem de armorySlotPose(route, c) — o loot-zu-* da
//     autoridade (F33/F68) pousa SOBRE o pad correspondente;
//   • colunas/lampes ficam FORA da grade e do corredor (anti-acidente).
//
// Custos: 12 draw calls (1 mesh única + 11 coletores instanciados), zero
// alocação por frame. userData.noCamBlock em toda a malha — a câmera nunca
// colide com cenário visual (mesma gramática do trem).
// Fase 6 — VARIAÇÃO POR MUNDO (SSOT src/shared/zuTrainTheme.js): a estação
// troca de identidade por mundo junto com o trem — lituraria, stripe e
// colunas na paleta do mundo, SÓ por cor dos materiais que já existem (zero
// mesh nova, 12 draw calls intactos). Default CIGKV = aparência exata
// pré-Fase 6. O ciano 0x42d9de dos pads da doca NÃO varia: é o sinal de
// resgate ZU, não identidade de mundo. Geometria/zonas canônicas intactas.
import * as THREE from 'three';
import { ZU_TRAIN, platformSlotPose } from '../shared/zuTrain.js';
import { ZU_ARMORY, armorySlotPose } from '../shared/zuArmory.js';
import { resolveTrainTheme } from '../shared/zuTrainTheme.js';

// Zonas canônicas (derivadas — MESMAS fórmulas da SSOT; validador e testes
// importam daqui: fontes únicas para "onde o cenário PODE existir").
export const ZU_STATION = Object.freeze({
  // grade de desembarque (extremos das poses canônicas da plataforma)
  GRID_ALONG_MAX: ((ZU_TRAIN.WAGON_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING, // 8.1
  GRID_LAT_MAX: ((ZU_TRAIN.WAGONS - 1) / 2) * ZU_TRAIN.PLATFORM_WAGON_SPACING,          // 10.8
  // corredor do salto controlado (pior caso — vagão 9)
  CORRIDOR_LAT_MAX: ZU_TRAIN.JUMP_LATERAL + ZU_TRAIN.SAFE_CORRIDOR_M + (ZU_TRAIN.WAGONS - 1) * ZU_TRAIN.CORRIDOR_TIER_M, // 7.85
  // doca de resgate (faixa da SSOT zuArmory)
  DOCK_ALONG_MIN: ((ZU_TRAIN.WAGON_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING + 4.5 - 0.9, // 11.7 (slab, margem)
  DOCK_ALONG_MAX: ((ZU_TRAIN.WAGON_CAPACITY - 1) / 2) * ZU_TRAIN.PLATFORM_SEAT_SPACING + 4.5 + (ZU_ARMORY.CRATES - 1) * ZU_ARMORY.SLOT_SPACING_M + 0.9,
  DOCK_LAT: 4.9,
  // props (colunas/lampes) FORA da grade e do corredor
  PROPS_LAT_MIN: 11.5,
  // marquise ACIMA doEnvelope do trem (o viaduto + comboio passam sob a cobertura):
  // topo do trem = AC 8.75 → cobertura 8.94 + folga
  HEADROOM_MIN: 8.9,
  ROOF_Y: 9.05,
  TOP_Y: 0.02,            // topo da plataforma = plano canônico de pouso (y 0 da grade)
  DOCK_TOP_Y: 0.5,        // topo da doca: caixotes (y 0.55) pousam nela
  DRAW_CALLS: 12,         // orçamento pinado em teste
});

function mat(color, { metal = 0.5, rough = 0.6, emissive = null, emissiveIntensity = 0 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough,
    emissive: emissive ?? color, emissiveIntensity,
  });
}

export class ZuStation {
  constructor({ scene, route, scenarioId = 'CIGKV' } = {}) {
    this.scene = scene;
    this.route = route;
    // Fase 6 — o scenarioId AGORA é usado: a estação veste o tema do mundo
    // (antes era aceito e ignorado — a estação era genérica e igual em todos
    // os mundos, gap 10 da auditoria Fase 2.2).
    this.theme = resolveTrainTheme(scenarioId);
    this.scenarioId = this.theme.worldId;
    const dx = route.x1 - route.x0, dz = route.z1 - route.z0;
    const len = Math.hypot(dx, dz) || 1;
    // frame da rota (MESMO do trem): local +X = ao longo, local +Z = lateral da porta
    this.frame = Object.freeze({
      ux: dx / len, uz: dz / len, rx: -dz / len, rz: dx / len,
      heading: -Math.atan2(dz, dx),
    });

    this.group = new THREE.Group();
    this.group.position.set(route.x1, 0, route.z1);
    this.group.rotation.y = this.frame.heading;
    this.group.userData.noCamBlock = true;
    this.#build();
    scene.add(this.group);
  }

  // Coordenada LOCAL (along, lat) de um ponto do MUNDO — paridade com a SSOT.
  toLocal(x, z) {
    const ox = x - this.route.x1, oz = z - this.route.z1;
    return {
      along: ox * this.frame.ux + oz * this.frame.uz,
      lat: ox * this.frame.rx + oz * this.frame.rz,
    };
  }

  #build() {
    const g = this.group;

    // ---- materiais (Fase 6 — identidade por mundo: SSOT zuTrainTheme.js;
    // CIGKV = concreto + aço + âmbar + ácido, valores exatos pré-Fase 6.
    // CYANO dos pads fica: sinal de resgate ZU, não identidade de mundo.)
    const T = this.theme;
    const CONCRETE = mat(0x565a61, { metal: .08, rough: .92 });
    const CONCRETE_D = mat(0x44474d, { metal: .06, rough: .95 });
    const STEEL = mat(T.body, { metal: .78, rough: .38 });
    const DARK = mat(0x22262d, { metal: .45, rough: .6 });
    const AMBER = mat(T.livery, { metal: .4, rough: .42, emissive: T.liveryEmissive, emissiveIntensity: .55 });
    const GLOW = mat(T.stripe, { metal: .2, rough: .3, emissive: T.stripe, emissiveIntensity: 1.25 });
    const CYANO = mat(0x42d9de, { metal: .25, rough: .35, emissive: 0x1a5f63, emissiveIntensity: .8 });
    const LAMP = mat(T.windowGlow, { metal: .15, rough: .3, emissive: T.windowGlow, emissiveIntensity: 1.5 });

    const geo = {
      slab: new THREE.BoxGeometry(19.0, .26, 25.2),        // plataforma da grade (±9.5 × ±12.6)
      edgeBand: new THREE.BoxGeometry(19.0, .06, .3),      // faixa de borda âmbar (2)
      roof: new THREE.BoxGeometry(21.0, .22, 26.4),        // marquise ACIMA do trem (salão terminal)
      fasciaBand: new THREE.BoxGeometry(21.0, .3, .1),     // lituraria âmbar da marquise (2)
      fasciaStripe: new THREE.BoxGeometry(21.0, .1, .08),  // stripe ácido (2)
      col: new THREE.CylinderGeometry(.22, .3, 8.9, 10),   // colunas da marquise (6 — piso ao teto)
      lampPost: new THREE.CylinderGeometry(.09, .12, 3.3, 8), // postes (4)
      lampHead: new THREE.BoxGeometry(.52, .16, .3),       // luminárias emissivas (4)
      dock: new THREE.BoxGeometry(12.8, .5, 3.2),          // doca de resgate (topo 0.5)
      dockPad: new THREE.BoxGeometry(1.5, .06, 1.1),       // pads sob os caixotes (6)
      dockCol: new THREE.CylinderGeometry(.15, .18, 3.1, 8), // colunas da doca (2)
      dockRoof: new THREE.BoxGeometry(12.4, .16, 3.0),     // cobertura da doca
    };
    this._geo = geo;

    const bucket = {};
    const put = (name, count, geometry, material) => {
      const im = new THREE.InstancedMesh(geometry, material, count);
      im.count = 0;
      bucket[name] = im;
      g.add(im);
      return im;
    };
    put('edgeBand', 2, geo.edgeBand, AMBER);
    put('fasciaBand', 2, geo.fasciaBand, AMBER);
    put('fasciaStripe', 2, geo.fasciaStripe, GLOW);
    put('col', 6, geo.col, STEEL);
    put('lampPost', 4, geo.lampPost, DARK);
    put('lampHead', 4, geo.lampHead, LAMP);
    put('dockPad', ZU_ARMORY.CRATES, geo.dockPad, CYANO);  // 6 pads = 6 caixotes
    put('dockCol', 2, geo.dockCol, STEEL);

    const dummy = new THREE.Object3D();
    const add = (name, x, y, z, { ry = 0 } = {}) => {
      const im = bucket[name];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, 0);
      dummy.updateMatrix();
      im.setMatrixAt(im.count++, dummy.matrix);
    };
    const unique = (geometry, material, { x = 0, y = 0, z = 0 } = {}) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    // ---- plataforma de desembarque (plano canônico y=0; grade ±8.1 × ±10.8) ----
    unique(geo.slab, CONCRETE, { y: ZU_STATION.TOP_Y - .13 }); // topo em +0.02
    for (const side of [-1, 1]) add('edgeBand', 0, ZU_STATION.TOP_Y + .03, side * 12.35);

    // ---- marquise (salão terminal ACIMA do envelope do trem — viaduto passa sob) ----
    unique(geo.roof, CONCRETE_D, { y: ZU_STATION.ROOF_Y });
    for (const side of [-1, 1]) {
      add('fasciaBand', 0, ZU_STATION.ROOF_Y - .1, side * 13.1);
      add('fasciaStripe', 0, ZU_STATION.ROOF_Y - .32, side * 13.12);
    }
    for (const ax of [-8.5, 0, 8.5]) for (const side of [-1, 1]) {
      add('col', ax, 4.45, side * 11.9);       // piso→teto; FORA da grade (±10.8) e do corredor
    }

    // ---- iluminação da plataforma (4 postes entre colunas) ----
    for (const ax of [-4.25, 4.25]) for (const side of [-1, 1]) {
      add('lampPost', ax, 1.67, side * 12.0);
      add('lampHead', ax, 3.36, side * 12.0);
    }

    // ---- doca de resgate (faixa da SSOT zuArmory; loot pousa SOBRE os pads) ----
    unique(geo.dock, CONCRETE_D, { x: 18.1, y: ZU_STATION.DOCK_TOP_Y - .25, z: ZU_STATION.DOCK_LAT });
    unique(geo.dockRoof, STEEL, { x: 18.1, y: 3.2, z: ZU_STATION.DOCK_LAT });
    add('dockCol', 12.8, 1.55, ZU_STATION.DOCK_LAT);
    add('dockCol', 23.4, 1.55, ZU_STATION.DOCK_LAT);
    // pads: posições REAIS de armorySlotPose convertidas ao frame local —
    // as instâncias loot-zu-* da autoridade (F33) nascem SOBRE cada pad.
    for (let c = 0; c < 6; c++) {
      const s = armorySlotPose(this.route, c);
      const l = this.toLocal(s.x, s.z);
      add('dockPad', l.along, ZU_STATION.DOCK_TOP_Y + .03, l.lat);
    }

    // ---- sem colisão de câmera em TODA a malha (cenário é apresentação) ----
    g.traverse((o) => { o.userData.noCamBlock = true; });
    this._bucket = bucket;
  }

  // Fatos da anatomia (contrato p/ validador e testes — tudo derivado da SSOT).
  facts() {
    const cols = [];
    for (const ax of [-8.5, 0, 8.5]) for (const side of [-1, 1]) cols.push({ along: ax, lat: side * 11.9 });
    const pads = [];
    for (let c = 0; c < 6; c++) {
      const s = armorySlotPose(this.route, c);
      pads.push({ crate: c, ...this.toLocal(s.x, s.z), y: s.y });
    }
    const gridExtreme = platformSlotPose(this.route, ZU_TRAIN.WAGONS - 1, ZU_TRAIN.WAGON_CAPACITY - 1);
    const ge = this.toLocal(gridExtreme.x, gridExtreme.z);
    return {
      frame: this.frame,
      slab: { top: ZU_STATION.TOP_Y, alongHalf: 9.5, latHalf: 12.6 },
      roof: { y: ZU_STATION.ROOF_Y },
      columns: cols,
      dockPads: pads,
      dock: { top: ZU_STATION.DOCK_TOP_Y, lat: ZU_STATION.DOCK_LAT },
      gridExtremeLocal: ge,
      drawCalls: ZU_STATION.DRAW_CALLS,
    };
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}
