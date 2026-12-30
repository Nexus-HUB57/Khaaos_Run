// Khaaos Run — Entidades 3D: operativos humanoides DETALHADOS + arsenal enriquecido.
// Fase 6: modelos procedurais nível "próximo do FreeFire" — colete tático com
// pouches, pads, luvas, capacete com óculos, rosto pintado, camuflagem por paleta.
// Fase 7: acessórios determinísticos por operativo (variant), skins de arma por
// raridade do loot e pose de rastejo do DBNO. API de parts/anim PRESERVADA.
// Fase 9: realismo anatômico — crânio esférico com queixo/orelhas/nariz, rosto
// em malha curva, membros em cápsula com juntas esféricas (silhueta suave em
// movimento), torso cônico V-taper com deltoides, sombra de contato e pele com
// poros/pseudo-SSS. Mesma assinatura de createOperative/animateOperative.
// F41: realismo FÍSICO — vestuário inteiro com micro-detalle PBR (mapas
// compartilhados), jugular no capacete, dedos+polegar na luva 3ª pessoa,
// cadarço/colarinho na bota, estabilização vestibular do olhar (cabeça
// contra-move bounce/sway), ombros contra-rolam a passada e micro-balço ADS.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  camoMaterial, contactShadowTexture, faceTexture, goggleMaterial, sandbagMaterial, skinMaterial,
} from './textures3d.js';
import { applyMicroDetail, buildMicroDetailMaps } from './materials3d.js';
import { RARITIES } from '../shared/weapons.js';
// Fase 30 — anexos dos 4 sockets da AR-47 + skin mítica evolutiva
import { applyAttachments, applyMythicSkin, registerMythic, unregisterMythic, mythicSkinFor } from './attachments3d.js';
// Fase 50 — kit de construção canônica: cabeça esculpida por etnia (semelhança
// canônica do catálogo), olhos 3D com piscar, cabelo/barba por estilo. API de
// parts/pivôs/rig facial PRESERVADA — o rig facial agora vive no kit.
import { buildCanonicalHead } from './heads3d.js';
export { FACIAL_EXPRESSIONS, FACE_JAW, createFaceRig } from './heads3d.js';
import { validateEquippedEntityBudget } from './hero3d.js';
// Fase 30 (fix) — fábricas de loot dedicadas eram referenciadas sem import
// (bug latente do main: createLootMesh explodia no 1º gear/caixa no navegador)
import { buildGearMesh, createDeathBox, createSupplyDrop } from './gear3d.js';
import { createArmMotionState, stepArmMotion } from './arm-motion3d.js';
import { climbPose, climbLandPose, armSwingForGait } from './gait.js'; // vault/mantle humanizado (pose pura compartilhada)

// F41 — mapas de micro-detalle COMPARTILHADOS por preset (normal/roughness são
// reutilizáveis entre materiais e atores: o material modula pelo scalar próprio).
const _micro = new Map();
function sharedMicroDetail(material, preset, seed) {
  const key = `${preset}:${seed}`;
  let maps = _micro.get(key);
  if (!maps) { maps = buildMicroDetailMaps(preset, seed); _micro.set(key, maps); }
  if (!maps.headless) {
    material.roughnessMap = maps.roughnessMap;
    material.normalMap = maps.normalMap;
    material.normalScale = new THREE.Vector2(1, 1);
    material.needsUpdate = true;
  }
  return material;
}

const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? .82, metalness: opts.metal ?? .12, ...opts.extra });

// Paleta de tons de pele (diversidade étnica canônica dos 16 operativos)
export const SKIN_TONES = ['#f2c9a0', '#d9a06b', '#b97a4b', '#8a5632', '#6b3f24', '#f7d7b8', '#a06a3f', '#5c3820'];
export const VEST_COLORS_FALLBACK = ['#3a3f47', '#4a3d2e', '#37423a', '#443044', '#2e3a45', '#4d3a30'];
const VEST_COLORS = VEST_COLORS_FALLBACK;
const EYE_TONES = ['#f59e0b', '#3b82f6', '#22c55e', '#e879a0', '#d4d4d4', '#a855f7'];
const TRIM_ACCENT = '#c8ff3d'; // verde ácido de comando (marca Khaaos)

// ---------- Fase 9 — cache de geometrias (compartilhadas entre instâncias) ----------
// Personagens repetem as mesmas cápsulas/esferas: memoizar geometria corta ~70% da
// memória de malha com 24 atores simultâneos. Materiais seguem POR INSTÂNCIA.
const _geo = new Map();
function geo(key, factory) {
  if (!_geo.has(key)) _geo.set(key, factory());
  return _geo.get(key);
}
const sphereGeo = (r, w = 10, h = 8) => geo(`s${r}:${w}x${h}`, () => new THREE.SphereGeometry(r, w, h));
const capsuleGeo = (r, l) => geo(`c${r}:${l}`, () => new THREE.CapsuleGeometry(r, l, 3, 8));
const cylGeo = (rt, rb, h, seg = 10) => geo(`y${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
// Acessórios, pouches, patches e partes do colete repetem poucas dimensões
// canônicas entre dezenas de runners. Compartilhar a malha evita uma
// BoxGeometry por peça/ator e reduz pressão de memória/upload sem compartilhar
// transformadas (posição/rotação/escala continuam no Mesh de cada instância).
const boxGeo = (w, h, d) => geo(`b${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const roundedBoxGeo = (w, h, d, radius = 0.04) => geo(
  `rb${w}:${h}:${d}:${radius}`,
  () => new RoundedBoxGeometry(w, h, d, 1, radius),
);

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Equipamentos que encostam ao corpo devem receber luz contínua, não arestas
// de bloco. A malha é cacheada e mantém o orçamento do avatar sob controle.
function softBox(w, h, d, mat, radius = Math.min(w, h, d) * 0.18, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(roundedBoxGeo(w, h, d, radius), mat);
  m.position.set(x, y, z);
  m.userData.roundedVolume = true;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, mat, x = 0, y = 0, z = 0, w = 10, h = 8, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(sphereGeo(r, w, h), mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}
function capsule(r, l, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(capsuleGeo(r, l), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(cylGeo(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
// hash estável de string → índice (variedade determinística por cor/nome)
function hashIdx(str, mod) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % mod;
}
function darken(hex, f = .55) {
  return '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
}

// ---------- Fase 7 — acessórios determinísticos por operativo ----------
// `variant` (id do operativo / nome do bot) deriva, por hash, quais acessórios o
// modelo carrega — cada operativo tem identidade visual própria e estável.
function buildAccessories(head, torso, g, { variant, vest, sec, skin, trim, vestM, secM, gearM, gearM2, metalM, trimM, hairM }) {
  // ---- Fase 26 — TALON (Hacker & Urban Runner): identidade FIXA, sem roll —
  // moicano azul + visor digital emissivo na testa + jaqueta techwear volumosa
  // de gola alta + tiras soltas (física de mola no animateOperative) + LEDs
  // holográficos azul/laranja nos braços + traquitana no peito.
  if (variant === 'OP_MALE_TALON') {
    const mohawkM = M('#1e40af', { rough: .85 });
    const mohawkM2 = M('#2563eb', { rough: .8 });
    // moicano: crista central em 3 segmentos decrescentes (assenta no crânio F50)
    head.add(box(.05, .085, .09, mohawkM, 0, .135, .06));
    head.add(box(.05, .1, .09, mohawkM2, 0, .15, -.02));
    head.add(box(.05, .075, .09, mohawkM, 0, .13, -.1));
    // laterais raspadas (contraste de volume)
    head.add(box(.02, .06, .18, gearM, -.112, .08, .0));
    head.add(box(.02, .06, .18, gearM, .112, .08, .0));
    // visor digital na testa (self-illumination azul-ciano)
    const visorM = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#22d3ee', emissiveIntensity: 1.5, roughness: .25, metalness: .2 });
    head.add(box(.19, .05, .025, visorM, 0, .072, -.112));
    head.add(box(.21, .02, .03, gearM2, 0, .045, -.108)); // moldura inferior
    // jaqueta volumosa: ombros largos + painéis laterais + gola alta
    const jacketM = M('#22262f', { rough: .92 });
    const jacketDarkM = M('#14171d', { rough: .95 });
    torso.add(box(.52, .14, .38, jacketM, 0, .26, 0));            // gola alta volumosa
    torso.add(box(.56, .34, .4, jacketM, 0, .02, .015));          // corpo da jaqueta sobre o colete
    torso.add(box(.08, .3, .34, jacketDarkM, -.3, .02, 0));       // painel lateral E
    torso.add(box(.08, .3, .34, jacketDarkM, .3, .02, 0));        // painel lateral D
    torso.add(box(.4, .06, .05, jacketDarkM, 0, .17, -.21));      // dobra do colarinho
    // LEDs holográficos: azul no braço E, laranja no braço D (assinatura hacking)
    const ledBlueM = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#22d3ee', emissiveIntensity: 1.35, roughness: .3 });
    const ledOrangeM = new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 1.2, roughness: .3 });
    torso.add(box(.05, .16, .07, ledBlueM, -.35, .06, 0));
    torso.add(box(.05, .16, .07, ledOrangeM, .35, .06, 0));
    // traquitana cibernética no peito (gerador do pulso)
    torso.add(box(.09, .13, .04, gearM2, .14, .14, -.21));
    torso.add(box(.05, .03, .045, ledBlueM, .14, .16, -.215));
    // tiras soltas (2) — penduradas do cinto; mola no animateOperative
    const strapM = M('#101318', { rough: .95 });
    const straps = [];
    for (const [sx, phase] of [[-.24, 0], [.24, 1.9]]) {
      const strap = box(.035, .34, .015, strapM, sx, .62, .17);
      strap.userData.talonPhase = phase;
      straps.push(strap);
      g.add(strap);
    }
    return { straps };
  }
  const seed = variant || vest + skin;
  const roll = (mod, salt = '') => hashIdx(`${seed}:${salt}`, mod);
  const bandColors = ['#8a1f2b', '#1f5a8a', '#3f6a2a', '#6a4a1f', '#22242a'];

  // ---- cabeça ----
  const headGear = roll(5, 'h');
  if (headGear === 0) {
    // bandana no topo do crânio + nó (F50: assenta no crânio esculpido)
    head.add(box(.24, .05, .24, M(bandColors[roll(5, 'b')], { rough: .8 }), 0, .125, 0));
    head.add(box(.05, .05, .06, M(bandColors[roll(5, 'b')], { rough: .8 }), .09, .125, .1));
  } else if (headGear === 1) {
    // lanterna de capacete (corpo + lente emissiva)
    head.add(box(.06, .06, .1, gearM2, -.08, .16, .11));
    head.add(box(.04, .04, .02, new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffe9a8', emissiveIntensity: 1.4, roughness: .3 }), -.08, .16, .165));
  } else if (headGear === 2) {
    // antena de comunicação curva atrás do capacete
    const ant = cyl(.007, .007, .22, metalM, .12, .2, .09, 4);
    ant.rotation.x = -.5;
    head.add(ant);
    head.add(box(.04, .04, .04, trimM, .12, .3, .03)); // topo emissivo
  } else if (headGear === 3) {
    // meia-máscara de respiração sobre a boca
    head.add(box(.17, .085, .06, M('#23262b', { rough: .6, metal: .3 }), 0, -.052, -.118));
    head.add(box(.13, .03, .03, M('#3a3e45', { rough: .5, metal: .5 }), 0, -.012, -.126));
  }
  // óculos de sol empurrados (variação independente da bandana)
  if (roll(3, 'g') === 0) {
    head.add(box(.19, .05, .03, M('#101114', { rough: .25, metal: .6 }), 0, .08, .11));
  }

  // ---- tronco/colete ----
  const chest = roll(4, 'c');
  if (chest === 0) {
    // faca de combate embainhada no peitoral
    torso.add(box(.035, .2, .05, M('#15171a', { rough: .4, metal: .6 }), -.14, .12, -.21));
    torso.add(box(.05, .05, .06, gearM, -.14, .05, -.21));
  } else if (chest === 1) {
    // patch de equipe emissivo
    torso.add(box(.08, .06, .02, trimM, .16, .14, -.2));
  } else if (chest === 2) {
    // granada presa no colete
    torso.add(cyl(.035, .035, .07, M('#3a4436', { rough: .55, metal: .5 }), .2, -.15, -.2, 6));
  }
  // bandoleira diagonal (tira cruzando o peito)
  if (roll(2, 's') === 0) {
    const strap = box(.05, .62, .02, secM, 0, .02, -.2);
    strap.rotation.z = .62;
    torso.add(strap);
  }

  // ---- cinto/quadril ----
  if (roll(2, 'w') === 0) {
    g.add(box(.09, .12, .09, M('#3a4436', { rough: .7 }), -.24, .8, .08)); // cantil
  }

  // ---- pernas (joelheira extra) ----
  if (roll(2, 'k') === 0) {
    torso.add(box(.07, .1, .07, gearM2, .21, -.32, -.02)); // pouch de coxa
  }

  // ---- braços (faixa de braço do esquadrão) ----
  if (roll(3, 'a') === 0) {
    torso.add(box(.15, .04, .18, M(bandColors[roll(5, 'b2')], { rough: .75 }), -.33, .12, 0));
  }

  // ---- F49 — RABO DE CABELO (operatrizes) + CAPA (1 em 5 por variant) ----
  // Movimento secundário “física de mola” no animateOperative (mesma família
  // das tiras do Talon): onda viajante com fase SEMEADA em userData —
  // determinística, cresce com speedNorm e com o ar, a ponta atrasa mais.
  const hairTail = [];
  if (/FEMALE/.test(variant || '')) {
    const anchor = new THREE.Group();
    anchor.position.set(0, -.01, .142);               // nuca (assenta no crânio F50, +z)
    head.add(anchor);
    const lens = [.15, .13, .11], ws = [.055, .047, .036];
    let parent = anchor;
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? .02 : -lens[i - 1] + .015, i === 0 ? 0 : .006);
      // 5×4 preserva a silhueta do rabo em gameplay e libera 54 tris por
      // operadora feminina (3 tufos × 18 tris), criando margem para acessórios
      // futuros sem tocar na cabeça, nas mãos, nos pivôs ou na animação.
      const tuft = ball(ws[i], hairM, 0, -lens[i] * .5, 0, 5, 4, 1, 1.18 + i * .14, .78);
      seg.add(tuft);
      seg.userData.hairPhase = i * 1.15 + hashIdx(variant || 'hair', 97) * .063;
      parent.add(seg);
      hairTail.push(seg);
      parent = seg;
    }
  }
  let cape = null;
  if (roll(5, 'cape') === 0) {
    const anchor = new THREE.Group();
    anchor.position.set(0, .3, .335);                 // atrás da mochila base (+z)
    anchor.rotation.x = -.16;                         // capa nasce aberta do ombro (−x = abre p/ trás)
    torso.add(anchor);
    // fivela nos ombros (capa lê como vestimenta REAL, não pano colado)
    torso.add(box(.05, .04, .045, gearM2, -.13, .27, .3));
    torso.add(box(.05, .04, .045, gearM2, .13, .27, .3));
    const lens = [.3, .3, .26], wds = [.5, .55, .58];
    let parent = anchor;
    cape = [];
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 0 : -lens[i - 1] + .035, 0);
      const panel = box(wds[i], lens[i], .02, secM, 0, -lens[i] * .5, 0); // pano plano: custo mínimo, DENTRO do orçamento ≤6500
      seg.add(panel);
      if (i === 2) seg.add(box(wds[2] * .68, .03, .024, trimM, 0, -lens[2] + .04, 0)); // barra emissiva FF
      seg.userData.capePhase = i * 1.35;
      parent.add(seg);
      cape.push(seg);
      parent = seg;
    }
  }
  return { hairTail, cape };
}

// ---------- Task 62 — POSTURA DE TIRO + GRIP DA ARMA (arma nas mãos) ----------
// Geometria weapon-local do PUNHO (mão direita) e do PONTO DE APOIO (mão
// esquerda) por família de arma — a solda punho↔grip é exata por construção
// (animateOperative posiciona o mount a cada frame: position = luva − R·grip).
const GRIP_LOCAL = {
  default: new THREE.Vector3(0, -.11, .12),  // rifle: pistol grip (ar47/m4/mp5/lmg/shotgun/barrett/pulse)
  g19: new THREE.Vector3(0, -.1, .04),       // pistola: punho curto
  sucata: new THREE.Vector3(0, -.06, -.1),   // lança: punho de fita
};
const MAGW_LOCAL = {
  default: new THREE.Vector3(0, -.09, .02),  // poço do carregador (apoio)
  g19: new THREE.Vector3(0, -.05, -.02),     // pistola: apoio junto do punho
  sucata: new THREE.Vector3(0, 0, -.35),     // lança: meio do cabo
};
// Ponto da mão de suporte em geometria weapon-local. Onde o modelo tem um
// foregrip/handguard explícito, usa-se essa peça em vez do poço do carregador.
const SUPPORT_LOCAL = {
  default: new THREE.Vector3(0, -.055, -.24),
  g19: new THREE.Vector3(0, -.045, -.12),
  mp5: new THREE.Vector3(0, -.055, -.26),
  m4: new THREE.Vector3(0, -.055, -.30),
  ar47: new THREE.Vector3(0, -.065, -.30),
  barrett: new THREE.Vector3(0, -.055, -.44),
  pulse: new THREE.Vector3(0, -.035, -.24),
  shotgun: new THREE.Vector3(0, -.05, -.40),
  lmg: new THREE.Vector3(0, -.025, -.30),
  sucata: new THREE.Vector3(0, 0, -.35),
};
const HAND_EL = new THREE.Vector3(.026, -.31, 0); // luva em espaço do cotovelo
// postura dos braços por regime (rad) — derivada do solver de cinemática
// (scripts/pose_kinematics.mjs): braço direito no plano sagital (y=0), punho
// à frente do tórax; esquerdo com cotovelo erguido apoiando a arma.
const ARM_POSE = {
  aBase: .10, aAds: .30,            // ombro direito (eleva ao mirar; Δ ≤ .28 — contrato F41)
  bBase: 1.95, bAds: 2.17,          // cotovelo direito
  aLBase: .95, aLAds: 1.15,         // ombro esquerdo (cotovelo do suporte)
  bLBase: 1.35, bLAds: 1.08,        // cotovelo esquerdo (Δ ≤ .28 — contrato F41)
  yL: -.25,                         // pronacao do suporte (no COTOVELO — ombro fica puro p/ F34)
  dropReady: -.32, dropAds: -.02,   // queda natural do cano (patrulha → ADS nível)
  dropSprint: .55,                  // low-ready: sprint inclina o cano p/ baixo
  cantY: .10,                       // convergência do cano (≈ 5.7°)
  pullAds: -.10,                    // ADS puxa a arma para a linha central
};

// ---------- operativo (Fase 6/7/9) ----------
// cores: skin, vest (primária), secondary (calça/boina), trim (faixas),
// eyes, hair — todas opcionais com fallback coerente.
// variant (Fase 7): string do operativo/bot — deriva acessórios determinísticos.
// Fase 9: anatomia curva — mesmos pivôs (quadril .84, ombros 1.48, cabeça 1.68),
// mesma API de parts; nenhuma dependência externa de rig.
// ---------- Fase 12 → Fase 50 — blendshapes faciais ----------
// O rig facial (FACIAL_EXPRESSIONS / FACE_JAW / createFaceRig) migrou p/ o kit
// canônico heads3d.js: expressões agora movem geometria REAL (mandíbula F12
// preservada + sobrancelhas + pálpebras + lábios) e trocam o map de complexão.
// Re-exportados acima para compatibilidade de import.

// ---------- Fase 12 — morte direcional (ragdoll fake por torque) ----------
// Queda ANALÍTICA (sem física): impulso de torque no sentido OPOSTO ao tiro,
// oscilação amortecida sub-crítica (pêndulo) e assentamento em θmax. Puro
// (zero THREE) para testes determinísticos; rotação aplicada na RAIZ do LOD
// (válido nos 3 níveis). angle = direção DO atirador (0 = frente, +π/2 = lado
// +x, π = costas), power 0..1, seed = assimetria determinística do actor.
export const DEATH_FALL = { impulse: .09, settleT: 1.15, lambda: 2.6, omega: 6 };

export function deathFallMax(power = 1) {
  return 1.25 + .45 * Math.max(0, Math.min(1, power));
}

export function deathFall({ angle = 0, power = 1, age = 0, seed = 0 } = {}) {
  const a = Math.max(0, Number.isFinite(age) ? age : 0);
  const p = Math.max(0, Math.min(1, Number.isFinite(power) ? power : 1));
  const thMax = deathFallMax(p);
  let th;
  if (a < DEATH_FALL.impulse) {
    const k = a / DEATH_FALL.impulse;
    th = thMax * .5 * k * k;                                  // aceleração do torque
  } else if (a < DEATH_FALL.settleT) {
    const dt = a - DEATH_FALL.impulse;
    const drop = thMax * .5 * Math.exp(-DEATH_FALL.lambda * dt) * Math.cos(DEATH_FALL.omega * dt);
    th = thMax - drop;                                        // contínuo em .5·thMax
    if (th > thMax * 1.12) th = thMax * 1.12;                 // quique limitado no chão
    if (th < 0) th = 0;
    if (a > DEATH_FALL.settleT * .8) {                        // assentamento suave
      const k2 = (a - DEATH_FALL.settleT * .8) / (DEATH_FALL.settleT * .2);
      const s = k2 * k2 * (3 - 2 * k2);
      th += (thMax - th) * s;
    }
  } else {
    th = thMax;                                               // assentado
  }
  const flail = a < DEATH_FALL.settleT
    ? Math.min(1, a / DEATH_FALL.impulse) * (1 - Math.max(0, (a - DEATH_FALL.impulse) / (DEATH_FALL.settleT - DEATH_FALL.impulse)))
    : 0;
  const h = Math.sin(seed * 127.1 + 311.7) * 43758.5453;      // hash determinístico
  const asym = h - Math.floor(h);                             // 0..1
  const back = Math.cos(angle), side = Math.sin(angle);
  return {
    th,
    settled: a >= DEATH_FALL.settleT,
    flail,
    rotX: th * back,   // tiro da frente (angle 0) → cai de costas
    rotZ: th * side,   // tiro do lado +x (angle +π/2) → tomba p/ −x, longe do atirador
    joints: {
      armL: flail * (.85 + .4 * asym),
      armR: flail * (.85 + .4 * (1 - asym)),
      elbow: flail * .7,
      legL: flail * .5 * (.6 + .5 * asym),
      legR: flail * .5 * (1.1 - .5 * asym),
      head: flail * .45 * side,
    },
  };
}

export function createOperative({ skin = SKIN_TONES[0], vest = VEST_COLORS[0], secondary = null, trim = TRIM_ACCENT, eyes = null, hair = '#171717', helmet = true, variant = '' } = {}) {
  const g = new THREE.Group();
  const camo = camoMaterial(hashIdx(vest, 4), { repeat: 1.4 }); // camuflagem coerente com a cor do colete (compartilhada/memoizada)
  const sec = secondary ?? darken(vest, .6);
  const eye = eyes ?? EYE_TONES[hashIdx(skin + vest, EYE_TONES.length)];

  // ---- materiais (por instância p/ identidade de equipe; pele memoizada Fase 9) ----
  const skinM = skinMaterial(skin);
  const vestM = M(vest, { rough: .78, metal: .18 });
  // Equipamento base é sóbrio (Lucas 2026-12-28): colete/mochila/capacete
  // não vestem a cor vibrante do operativo; identidade fica na roupa/trim.
  const equipmentM = M('#23262b', { rough: .86, metal: .12 });
  const equipmentDarkM = M('#17191d', { rough: .9 });
  // Fase 26 — micro-detalle de tecido no colete (anti-plástico): normalMap +
  // roughnessMap procedurais determinísticos pela cor do colete (memo-friendly).
  applyMicroDetail(vestM, { preset: 'fabric', seed: hashIdx(vest, 9999) + 11 });
  const vestDarkM = M(darken(vest, .55), { rough: .85 });
  const secM = M(sec, { rough: .88 });
  const gearM = M('#1b1d20', { rough: .86, metal: .1 });
  const gearM2 = M('#26282d', { rough: .8 });
  const bootM = M('#141517', { rough: .7 });
  const metalM = M('#4a4e55', { rough: .4, metal: .7 });
  // Avatar humanizado (veredito 2026-12-15): trim é tecido/faixa, não LED —
  // emissivo alto lia como robô neon em retrato/Low. Fosco, legível sem brilhar.
  const trimM = new THREE.MeshStandardMaterial({ color: trim, emissive: trim, emissiveIntensity: .16, roughness: .72 });
  const hairM = M(hair, { rough: .95 });
  // F41 — vestuário INTEIRO com relevo PBR (fim do plástico liso nos acessórios):
  // couro/plástico do gear, tecido do secundário, couro da bota, metal do coldre
  // e trama do cabelo — mapas compartilhados (6 texturas no total, não 6×24).
  sharedMicroDetail(secM, 'fabric', 59);
  sharedMicroDetail(gearM, 'plastic', 41);
  sharedMicroDetail(gearM2, 'plastic', 43);
  sharedMicroDetail(bootM, 'plastic', 47);
  sharedMicroDetail(metalM, 'metal', 53);
  sharedMicroDetail(hairM, 'fabric', 61);

  // ---- sombra de contato (Fase 9): ancora o ator no chão; fade controlado
  // por animateOperative via `air` (infiltração aérea) ----
  const shadow = new THREE.Mesh(
    geo('shadowPlane', () => new THREE.PlaneGeometry(1.15, 1.15)),
    new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, opacity: .8, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .02;
  shadow.renderOrder = 1;
  g.add(shadow);

  // ---- quadril ARTICULADO: pelve arredondada + glúteos + cinto + coldre ----
  // Avatar humanizado (veredito 2026-12-15 "cadê ele"): a pelve era fixa em
  // y=.84 — deitado, o tronco girava horizontal e quadril/pernas ficavam em
  // pé (corpo quebrado na cintura, torso-caixa com pernas-pilar). Grupo
  // próprio p/ a postura mover o corpo INTEIRO (agachar desce, deitar deita).
  const pelvisG = new THREE.Group();
  pelvisG.position.set(0, .84, 0);
  const pelvis = ball(.2, secM, 0, 0, 0, 10, 8, 1.15, .6, .82);   // elipse = quadril humano
  const belt = box(.46, .07, .31, gearM, 0, .1, 0);
  const buckle = box(.08, .06, .04, metalM, 0, .1, -.155);
  const holster = box(.1, .18, .08, gearM, .19, -.02, -.06);
  // Fase 16 (P1) — glúteos: quebra a reta pelve→coxa (silhueta humana de costas)
  const gluteL = ball(.09, secM, -.105, -.02, .08, 8, 6, 1, .82, .9);
  const gluteR = ball(.09, secM, .105, -.02, .08, 8, 6, 1, .82, .9);
  pelvisG.add(pelvis, belt, buckle, holster, gluteL, gluteR);
  g.add(pelvisG);

  // ---- TRONCO (grupo — bob de corrida move tudo acima) ----
  // V-taper: peitoral cônico mais largo que o abdômen, seção elíptica
  // (escala z) — silhueta atlética em vez de caixa.
  const torso = new THREE.Group();
  torso.position.set(0, 1.22, 0);
  const chest = cyl(.27, .225, .36, camo, 0, .1, 0, 12);
  chest.scale.z = .64;
  const abdomen = cyl(.225, .2, .18, camo, 0, -.15, 0, 12);
  abdomen.scale.z = .6;
  torso.add(chest, abdomen);
  // Fase 16 (P1) — cintura escapular: clavículas + trapézio amarram pescoço
  // e ombros (antes o tronco "nascia" direto nos deltoides — visual manequim)
  const clavL = ball(.065, camo, -.18, .24, 0, 8, 6, 1.15, .8, .9);
  const clavR = ball(.065, camo, .18, .24, 0, 8, 6, 1.15, .8, .9);
  const traps = ball(.085, camo, 0, .3, .025, 8, 6, 1.3, .75, .9);
  torso.add(clavL, clavR, traps);
  // Fase 51 — plate carrier ESCULPIDO: o colete encolhe p/ o painel do peitoral
  // (não mais laje cobrindo o V-taper) — o cone torácico (.54 no peito → .45 na
  // cintura) volta a ler na silhueta; pouches/radio/ribas abraçam o painel novo
  const vestMesh = softBox(.4, .36, .28, equipmentM, .045, 0, .05, .01);
  torso.add(vestMesh);
  // pouches frontais de carregador (3) + porta-radio
  for (let i = -1; i <= 1; i++) torso.add(box(.12, .15, .07, equipmentDarkM, i * .125, -.04, -.15));
  torso.add(box(.09, .13, .05, gearM, -.145, .12, -.135)); // radio
  torso.add(cyl(.008, .008, .16, metalM, -.145, .22, -.125, 4)); // antena do radio
  // zipper + fivela central
  torso.add(box(.03, .4, .02, gearM2, 0, .06, -.145));
  // Fase 51 — alças do carrier sobre os ombros (frontal↔costas lêem como colete
  // VESTIDO, não caixa flutuante); pago com o bedroll 8→6 e o bico da bota 8x6→7x5
  const strapF = box(.07, .05, .3, equipmentDarkM, -.13, .28, -.02);
  const strapB = box(.07, .05, .3, equipmentDarkM, .13, .28, -.02);
  strapF.userData.basePack = strapB.userData.basePack = true;
  torso.add(strapF, strapB);
  // mochila tática: volume arredondado, bolso frontal e bolsos laterais
  // encaixados no mesmo envelope do torso (BASE — F28 substitui por Nv1-3).
  // mochila em tecido secundário (não caixa preta): de costas/deitado ela é
  // a maior superfície do avatar — gear quase-preto lia como torso-robô.
  const pack = softBox(.36, .42, .17, equipmentM, .035, 0, .02, .22);
  pack.name = 'pack_body'; pack.userData.basePack = true;
  torso.add(pack);
  const packLid = box(.31, .07, .18, equipmentDarkM, 0, .22, .22);
  packLid.name = 'pack_top_flap'; packLid.userData.basePack = true;
  torso.add(packLid);
  const bedroll = cyl(.07, .07, .34, equipmentDarkM, 0, .27, .24, 6);
  bedroll.rotation.z = Math.PI / 2; // horizontal sobre a tampa (era poste vertical)
  bedroll.name = 'pack_bedroll';
  bedroll.userData.basePack = true;
  torso.add(bedroll);
  // Reusa o mesh da antiga faixa de equipe como bolso frontal, sem acrescentar
  // triângulos ao orçamento do personagem.
  const packFront = box(.24, .16, .055, gearM, 0, -.065, .325);
  packFront.name = 'pack_front_pouch'; packFront.userData.basePack = true;
  torso.add(packFront);
  // webbing + compressão + zíper (2026-12-21): tecido com estrutura, não
  // bloco laranja chapado — alças verticais, faixa horizontal, fivelas.
  for (const sx of [-1, 1]) {
    const web = box(.045, .4, .02, equipmentDarkM, sx * .11, .02, .315);
    web.name = sx < 0 ? 'pack_webbing_l' : 'pack_webbing_r';
    web.userData.basePack = true; torso.add(web);
  }
  // costelas laterais do colete (Fase 51: abraçam o painel estreito)
  torso.add(box(.03, .3, .22, equipmentDarkM, -.215, .06, 0));
  torso.add(box(.03, .3, .22, equipmentDarkM, .215, .06, 0));
  g.add(torso);

  // ---- CABEÇA (grupo — pitch de mira) — Fase 50: KIT CANÔNICO ----
  // Crânio ESCULPIDO pela etnia canônica do catálogo (semelhança: olhos 3D com
  // pálpebra/piscar, sobrancelhas, nariz com asas, lábios com volume, cabelo e
  // barba por estilo) + proporção ~8 cabeças (fim da leitura robótica). Mesmos
  // pivôs e API: parts.head/rig facial intactos p/ câmera/animação/impacto.
  const head = new THREE.Group();
  head.position.set(0, .46, 0); // mundo ~1.68
  const canonHead = buildCanonicalHead({ variant, skin, eye, hair, helmet, trim, skinM, hairM, gearM, gearM2, metalM, vestM: equipmentM });
  head.add(canonHead.head);
  const faceRig = canonHead.rig;
  head.userData.canon = canonHead.canon;
  torso.add(head);

  // ---- pernas (Fase 9/16): coxa/canela em cápsula + joelho esférico + panturrilha
  // + PIVÔ DO TORNOZELO (o pé rola calcanhar→ponta na passada — fim do pé de manequim) ----
  const mkLeg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * .13, .84, 0);
    const upper = capsule(.082, .26, camo, 0, -.21, 0);
    const calf = ball(.055, camo, 0, -.12, .048, 8, 6, .95, 1.25, .95); // panturrilha
    const cargo = box(.05, .16, .12, secM, side * .1, -.2, 0);
    const knee = new THREE.Group(); knee.position.set(0, -.42, 0);
    const kneeCap = ball(.07, gearM, 0, -.01, -.005, 10, 8);       // joelheira orgânica
    const lower = capsule(.066, .24, camo, 0, -.19, 0);
    const pad = box(.15, .1, .17, gearM, 0, -.06, -.005);
    const foot = new THREE.Group(); foot.position.set(0, -.31, .01);
    const boot = softBox(.17, .12, .28, bootM, .028, 0, -.12, .05);
    const toe = ball(.085, bootM, 0, -.13, -.07, 7, 5, 1, .7, 1.05); // bico arredondado (F51: 7×5 — orçamento)
    const sole = box(.18, .04, .3, M('#2a2b2f', { rough: .9 }), 0, -.19, .05);
    // F41 — cadarço de combate no peito do pé + colarinho do cano (bota lê como
    // calçado REAL em close, não como tijolo preto)
    const laces = box(.13, .018, .022, gearM2, 0, -.075, -.078);
    const collar = cyl(.082, .088, .05, gearM2, 0, -.045, .03, 8);
    foot.add(boot, toe, sole, laces, collar);
    knee.add(kneeCap, lower, pad, foot); hip.add(upper, calf, cargo, knee);
    g.add(hip);
    return { hip, knee, foot };
  };
  // ---- braços (Fase 9): deltoides no ombro + cápsulas + cotovelo esférico ----
  const mkArm = (side) => {
    const shoulder = new THREE.Group(); shoulder.position.set(side * .31, .24, 0); // local ao tronco (mundo 1.46)
    const deltoid = ball(.09, camo, 0, .01, 0, 10, 8, 1.1, .95, 1); // ombro curvo
    const biceps = ball(.05, camo, 0, -.09, -.015, 8, 6, .95, 1.2, .95); // Fase 16: volume do bíceps
    const upper = capsule(.062, .2, camo, 0, -.16, 0);
    const pad = box(.115, .075, .125, gearM, 0, -.25, 0); // F51: menor — deltoide lê
    const stripe = box(.13, .05, .14, trimM, 0, -.05, 0);
    const elbow = new THREE.Group(); elbow.position.set(0, -.31, 0);
    const elbowCap = ball(.055, gearM, 0, -.01, .002, 8, 6);
    const lower = capsule(.054, .18, camo, 0, -.15, 0);
    const glove = softBox(.105, .11, .12, gearM, .026, 0, -.31, 0);
    const knuckles = ball(.05, gearM2, 0, -.31, -.05, 8, 6, 1, .8, .9); // dorso da mão
    const cuff = box(.125, .06, .14, secM, 0, -.24, 0);
    // F41 — dedos enrolando o grip + polegar oposto: a mão em 3ª pessoa lê como
    // PUNHO FECHADO na arma (antes: bloco único — incompatível c/ o padrão FF)
    const fingers = box(.105, .05, .07, gearM, 0, -.335, -.058);
    fingers.rotation.x = .55;
    const thumb = ball(.024, gearM2, -side * .052, -.298, -.045, 6, 5, 1, .9, 1.15);
    elbow.add(elbowCap, lower, cuff, glove, knuckles, fingers, thumb);
    shoulder.add(deltoid, biceps, upper, pad, stripe, elbow);
    // Task 62 — meshes da mão + posições-base (IK fake do suporte: a luva
    // desliza até a arma sem quebrar a cadeia procedural de ombro/cotovelo)
    const hand = { glove, knuckles, fingers, thumb };
    for (const m of Object.values(hand)) m.userData.gripBase = m.position.clone();
    return { shoulder, elbow, hand };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const armR = mkArm(1), armL = mkArm(-1);
  torso.add(armR.shoulder, armL.shoulder);

  // Fase 7 — acessórios únicos por operativo (determinísticos via variant)
  // F49 — hairM entra p/ o rabo de cabelo com física de mola (FEMALE)
  const acc = buildAccessories(head, torso, g, { variant, vest, sec, skin, trim, vestM: equipmentM, secM: equipmentDarkM, gearM, gearM2, metalM, trimM, hairM });

  // Fase 2.1 (item 7) — o corpo do próprio operativo NÃO bloqueia a câmera:
  // o raycast da TPS parte do olho e, ao olhar para cima, a câmera descia
  // até o torso/mochila e grudava na cabeça. Mesmo padrão do trem
  // (noCamBlock): vale só para os raycasts de câmera (TPS e espectador) —
  // o combate usa rayAabb contra colliders físicos, não meshes de cena.
  g.traverse((o) => { if (o.isMesh) o.userData.noCamBlock = true; });
  const parts = { head, torso, pelvis: pelvisG, legL, legR, armL, armR, shadow, face: faceRig, straps: acc?.straps ?? null, hairTail: acc?.hairTail?.length ? acc.hairTail : null, cape: acc?.cape ?? null };
  parts.userData = { vestColor: vest, root: g }; // root permite validar a entidade completa após equipar
  return { group: g, parts };
}

// pose de caminhada/tiro — t é o tempo, speedNorm 0..1, pitch para braços,
// crouch (Fase 5) dobra pernas e abaixa o tronco; Fase 6: respiração idle,
// sway de tronco e cabeça acompanhando o passo. Fase 7: pose de rastejo DBNO.
// Fase 9: movimento secundário — transferência de peso no idle, micro-olhar,
// roll de passada, contra-rotação de cabeça e fade da sombra de contato por
// `air` (altitude na infiltração). Frequências dessintonizadas evitam loop
// mecânico; tudo determinístico (sem Math.random).
// Fase 10: `hit` = reação de impacto direcional { angle, power, age } — flinch
// ADITIVO sobre a pose base (não a substitui): ângulo em espaço do personagem
// (0 = frente, +π/2 = lado +x, π = costas), power 0..1 e age em segundos.
// Fase 42: `phase` (rad, opcional) — fase da passada TRAVADA EM DISTÂNCIA
// (gait.js): quando fornecida substitui t·W e os pés aterrisam exatamente
// onde o corpo chega (zero patinação). Sem `phase`, regime legado intacto.
// Fase 12: `death` = { angle, power, age, seed } — agonia direcional aditiva
// (membros abrem pelo envelope do fall); rosto reage via rig de blendshapes
// (dor no impacto, morte, careta no DBNO, piscar automático dessincronizado).
export function animateOperative(parts, { t = 0, speedNorm = 0, phase = null, pitch = 0, dead = false, ads = false, crouch = false, prone = false, knocked = false, air = 0, hit = null, death = null, sprintK = null, dt = 1 / 60, climb = null, climbLandT = 0, meleeSwing = null } = {}) {
  let hitEnv = 0;                                            // acopla rosto à dor
  // Fase 26 — Talon: física de mola SIMPLES das tiras da jaqueta (determinística:
  // fase semeada no userData; amplitude cresce com velocidade e no ar).
  if (parts.straps) {
    const amp = .18 + speedNorm * .55 + Math.min(.4, air * .06);
    for (const s of parts.straps) {
      const ph = s.userData.talonPhase || 0;
      s.rotation.x = Math.sin(t * 6.3 + ph) * amp * .5;
      s.rotation.z = Math.sin(t * 4.1 + ph * 1.7) * amp;
    }
  }
  // sombra de contato: some com altitude (paraquedas) e no corpo morto
  if (parts.shadow) {
    const fade = dead ? 0 : Math.max(0, .8 - air * .1);
    parts.shadow.material.opacity = fade;
    const sc = 1 + Math.min(1.4, air * .05) * (dead ? 0 : 1);
    parts.shadow.scale.set(sc, sc, 1);
  }
  if (dead) {
    parts.torso.scale.set(1, 1, 1);
    // F49 — cabelo/capa assentam no chão (não congelam no último passo)
    if (parts.hairTail) for (const seg of parts.hairTail) { seg.rotation.x = -.14; seg.rotation.z = 0; }
    if (parts.cape) for (const seg of parts.cape) { seg.rotation.x = -.06; seg.rotation.z = 0; }
    parts.legL.hip.rotation.x *= .9; parts.legR.hip.rotation.x *= .9;
    parts.armL.shoulder.rotation.z = Math.min(.9, (parts.armL.shoulder.rotation.z || 0) + .02);
    parts.armR.shoulder.rotation.z = Math.max(-.9, (parts.armR.shoulder.rotation.z || 0) - .02);
    if (parts.face) parts.face.set('death', 1);
    // Fase 12 — agonia: membros abrem pelo envelope do fall (assimétrico)
    if (death && death.power > 0) {
      const j = deathFall(death).joints;
      parts.armL.shoulder.rotation.z = Math.min(1.5, parts.armL.shoulder.rotation.z + j.armL);
      parts.armR.shoulder.rotation.z = Math.max(-1.5, parts.armR.shoulder.rotation.z - j.armR);
      parts.armL.elbow.rotation.x -= j.elbow * .8;
      parts.armR.elbow.rotation.x -= j.elbow * .8;
      parts.legL.hip.rotation.x = Math.min(1.2, parts.legL.hip.rotation.x + j.legL);
      parts.legR.hip.rotation.x = Math.max(-1.2, parts.legR.hip.rotation.x - j.legR);
      parts.head.rotation.y += j.head;
    }
    return;
  }
  if (knocked) {
    // rastejar: tronco deitado, cotoveladas alternadas arrastando o corpo
    const crawl = Math.sin(t * 5.2) * .5;
    parts.torso.scale.set(1, 1, 1);
    parts.torso.rotation.x = 1.22;
    parts.torso.rotation.y = Math.sin(t * 2.6) * .09;
    parts.torso.rotation.z = Math.sin(t * 5.2) * .05;      // Fase 9: esforço do arrasto
    parts.torso.position.y = .5;
    parts.torso.position.x = 0;
    // corpo inteiro no chão também no DBNO (pelve/quadril descem com o tronco)
    parts.legL.hip.position.y = .38;
    parts.legR.hip.position.y = .38;
    if (parts.pelvis) { parts.pelvis.position.y = .38; parts.pelvis.rotation.x = .9; }
    parts.legL.hip.rotation.x = .85 + crawl * .18;
    parts.legR.hip.rotation.x = .85 - crawl * .18;
    parts.legL.knee.rotation.x = -.55;
    parts.legR.knee.rotation.x = -.5;
    // Fase 16: pés arrastam com a ponta flexionada (não congela no último passo)
    if (parts.legL.foot) { parts.legL.foot.rotation.x = .3 + crawl * .12; parts.legR.foot.rotation.x = .3 - crawl * .12; }
    // Task 62 — convenção nova: torso deitado de costas (topo do tronco p/ +z),
    // face para cima; braços alcançam na direção dos PÉS (−z torso) arrastando
    // o corpo — antes apontavam para dentro do chão.
    parts.armR.shoulder.rotation.x = 1.0 + crawl * .3;
    parts.armL.shoulder.rotation.x = 1.0 - crawl * .3;
    parts.armR.elbow.rotation.x = .4;
    parts.armL.elbow.rotation.x = .4;
    parts.head.rotation.x = .25;
    parts.head.rotation.y = Math.sin(t * 1.3) * .18;       // observa ao rastejar
    parts.head.rotation.z = 0;
    if (parts.face) parts.face.set('knocked', 1);          // careta + dentes cerrados
    // F49 — cabelo arrasta no rastejo; capa comprimida sob o tronco
    if (parts.hairTail) for (const seg of parts.hairTail) { seg.rotation.x = -.12; seg.rotation.z = Math.sin(t * 5.2) * .05; }
    if (parts.cape) for (const seg of parts.cape) { seg.rotation.x = -.04; seg.rotation.z = 0; }
    return;
  }
  const idle = 1 - Math.min(1, speedNorm);
  const breathe = Math.sin(t * 2.1);                       // respiração
  // ---- Fase 16 (P1) — passada HUMANA: cadência escala com a velocidade
  // (andar cadenciado, sprint rápido), joelho flexiona NA fase de balanço,
  // pelve gira contra o tronco, tornozelos rolam calcanhar→ponta e o corpo
  // inclina PARA DENTRO do sprint. Frequência base preservada em repouso. ----
  const W = 8.6 + 2.2 * speedNorm;                          // rad/s da passada
  // Fase 42 — fase externa travada em distância (gait.js) tem PRIORIDADE;
  // fallback t·W preserva o comportamento legado (chamadores existentes).
  const PH = Number.isFinite(phase) ? phase : t * W;
  const swing = Math.sin(PH) * .62 * speedNorm + Math.sin(PH + 1.9) * .05 * speedNorm;
  const swing2 = Math.cos(PH) * .5 * speedNorm;
  // Avatar humanizado: postura é TRANSIÇÃO (crouchK EWMA por dt), nunca snap
  // de um frame — snap de postura lê como robô. A pose de passada é sempre
  // calculada e o agachamento mistura por cima (pernas, pelve e tronco).
  const postureUd = parts.userData ?? (parts.userData = {});
  const crouchTarget = crouch && !prone ? 1 : 0;
  postureUd.crouchK = (postureUd.crouchK ?? 0)
    + (crouchTarget - (postureUd.crouchK ?? 0)) * Math.min(1, dt * 8);
  const ck = postureUd.crouchK;
  {
    parts.legL.hip.rotation.x = swing;
    parts.legR.hip.rotation.x = -swing;
    // Fase 16: flexão do joelho mais profunda no sprint (fase de balanço)
    const kneeAmp = .72 + .2 * speedNorm;
    parts.legL.knee.rotation.x = Math.max(0, swing2) * kneeAmp;
    parts.legR.knee.rotation.x = Math.max(0, -swing2) * kneeAmp;
    // Fase 9: leve rotação lateral do quadril na passada (transferência de peso)
    parts.legL.hip.rotation.z = Math.sin(PH) * .035 * speedNorm;
    parts.legR.hip.rotation.z = Math.sin(PH) * .035 * speedNorm;
    // Fase 16: pelve gira CONTRA o tronco (anatomia real: torção transversal —
    // quando o tórax roda +sway, a pelve roda em contrafase)
    parts.legL.hip.rotation.y = -Math.sin(PH) * .05 * speedNorm;
    parts.legR.hip.rotation.y = -Math.sin(PH) * .05 * speedNorm;
    // Fase 16: rolagem do tornozelo — +x = ponta pra cima (calcanhar toca
    // primeiro quando a perna alcança à frente), -x = impulso da ponta atrás
    if (parts.legL.foot) {
      const sL = Math.sin(PH), sR = -sL;
      parts.legL.foot.rotation.x = (Math.max(0, sL) * .25 - Math.max(0, -sL) * .45) * speedNorm;
      parts.legR.foot.rotation.x = (Math.max(0, sR) * .25 - Math.max(0, -sR) * .45) * speedNorm;
      parts.legL.foot.rotation.z = Math.sin(t * .7) * .03 * idle;   // peso no idle
      parts.legR.foot.rotation.z = -Math.sin(t * .7) * .03 * idle;
    }
  }
  if (ck > .001) {
    // agachamento humano: quadril DESCE (pelve+hips .84→.58), joelhos dobram
    // e os pés ficam no chão (antes: quadril fixo e pé flutuando a .38 m).
    const mixC = (cur, target) => cur + (target - cur) * ck;
    parts.legL.hip.rotation.x = mixC(parts.legL.hip.rotation.x, 1.15 + swing * .15);
    parts.legR.hip.rotation.x = mixC(parts.legR.hip.rotation.x, 1.15 - swing * .15);
    parts.legL.knee.rotation.x = mixC(parts.legL.knee.rotation.x, -1.45);
    parts.legR.knee.rotation.x = mixC(parts.legR.knee.rotation.x, -1.45);
    if (parts.legL.foot) {
      parts.legL.foot.rotation.x = mixC(parts.legL.foot.rotation.x, .2);
      parts.legR.foot.rotation.x = mixC(parts.legR.foot.rotation.x, .2);
    }
    const hipY = .84 - .26 * ck;
    parts.legL.hip.position.y = hipY;
    parts.legR.hip.position.y = hipY;
    if (parts.pelvis) parts.pelvis.position.y = hipY;
  } else {
    parts.legL.hip.position.y = .84;
    parts.legR.hip.position.y = .84;
    parts.legL.hip.position.z = 0;
    parts.legR.hip.position.z = 0;
    if (parts.pelvis) { parts.pelvis.position.y = .84; parts.pelvis.rotation.x = 0; parts.pelvis.rotation.z = 0; parts.pelvis.position.z = 0; }
  }
  // ---- Task 62 — POSTURA DE TIRO REAL (arma nas mãos) ----
  // Braço DIREITO pilota o grip: ombro no plano sagital, elevação de mira com
  // slope 1 no ombro + cano (o mount rastreia o pitch exato — ver bloco da
  // arma abaixo). Braço ESQUERDO apoia: cotovelo erguido, antebraço orientado
  // à arma, e a LUVA desliza até o ponto de apoio (IK fake — clamp .35 m).
  // A solda punho↔grip é EXATA por construção (position = luva − R·grip).
  // Balanço REAL dos braços (Lucas 2026-12-21): era cos(PH)*.045 —
  // praticamente invisível e fora de fase. Agora armSwingForGait trava
  // ombros/cotovelos na fase da passada, em contrafase com as pernas.
  const armSwing = armSwingForGait({ phase: PH, speedNorm, ads, sprintK: sprintK ?? 0, crouch, prone });
  // Task 59 (sessão 56) — SPRINT ABAIXA A ARMA (low-ready): constante de tempo
  // própria no main3d (`sprintK` explícito); ADS/crouch/knocked força tiro.
  const sprintRaw = (sprintK != null)
    ? Math.max(0, Math.min(1, sprintK))
    : Math.max(0, Math.min(1, (speedNorm - 1.02) / .18));
  const sk = (!ads && !crouch && !knocked) ? sprintRaw : 0;
  const adsK = ads ? 1 : 0;
  const lerp = (a, b, k) => a + (b - a) * k;
  const aR = lerp(ARM_POSE.aBase, ARM_POSE.aAds, adsK) + pitch - sk * .38 + armSwing.shoulderR + breathe * .022;
  const bR = lerp(ARM_POSE.bBase, ARM_POSE.bAds, adsK) + armSwing.elbowR + breathe * .012;
  const aL = lerp(ARM_POSE.aLBase, ARM_POSE.aLAds, adsK) + pitch * .9 - sk * .3 + armSwing.shoulderL + breathe * .022;
  const bL = lerp(ARM_POSE.bLBase, ARM_POSE.bLAds, adsK) + armSwing.elbowL + breathe * .012;
  // F41 — ergonomia de tiro: os OMBROS contra-rolam o tronco (mãos niveladas
  // no plano do horizonte) e, em ADS, micro-balço de respiração em 2 eixos
  // (x e z, frequências dessintonizadas — sem loop) que o hip fire NÃO herda.
  const roll = Math.sin(PH + .4) * .05 * speedNorm;
  const adsXr = ads ? Math.sin(t * 2.3) * .008 : 0;
  const adsXl = ads ? Math.sin(t * 2.6) * .008 : 0;
  const adsZr = ads ? Math.sin(t * 1.7) * .012 : 0;
  const adsZl = ads ? Math.sin(t * 1.9) * .012 : 0;
  // Fase 71 — braços assíncronos: cada lado tem sua própria frequência de
  // convergência. A mola amortecida elimina snap em ADS/sprint/recoil, enquanto
  // a assimetria preserva o atraso natural do braço de suporte. A pose resultante
  // continua sendo a fonte do IK: a arma é soldada no punho já suavizado.
  // Alguns LODs/proxies históricos entregam apenas o mapa de joints, sem
  // userData. Criá-lo aqui mantém animateOperative compatível com ambos.
  const armUserData = parts.userData ?? (parts.userData = {});
  const armMotion = armUserData.armMotion ?? (armUserData.armMotion = createArmMotionState());
  // Pose estável mantém a resposta determinística dos micro-sinais legados;
  // a mola entra nas transições de low-ready/ADS (e impacto), onde ocorria o
  // snap visível. Ao sair do sprint, ADS consome a inércia do frame anterior.
  const smoothTransition = sk > 0 || (armMotion.smoothing && ads);
  if (!smoothTransition) armMotion.initialized = false;
  const adsFromSprint = Boolean(ads && armMotion.smoothing);
  if (adsFromSprint) {
    // A entrada de ADS é uma intenção explícita do jogador: não carregamos a
    // velocidade angular negativa do low-ready para dentro da mira.
    for (const side of ['right', 'left']) for (const joint of ['shoulder', 'elbow']) {
      for (const axis of ['x', 'y', 'z']) armMotion[side][joint].v[axis] = 0;
    }
  }
  const armState = stepArmMotion(armMotion, {
    right: { shoulder: { x: aR + adsXr, y: 0, z: -roll * .35 + adsZr }, elbow: { x: bR, y: 0, z: 0 } },
    left: { shoulder: { x: aL + adsXl, y: 0, z: -roll * .35 + adsZl }, elbow: { x: bL, y: ARM_POSE.yL, z: 0 } },
  }, dt, adsFromSprint
    ? { rightShoulder: 170, leftShoulder: 142, rightElbow: 130, leftElbow: 118 } // ADS vindo do sprint firma rápido (balanço real 2026-12-21)
    : undefined);
  armMotion.smoothing = sk > 0;
  parts.armR.shoulder.rotation.set(armState.right.shoulder.x, armState.right.shoulder.y, armState.right.shoulder.z);
  parts.armL.shoulder.rotation.set(armState.left.shoulder.x, armState.left.shoulder.y, armState.left.shoulder.z);
  parts.armR.elbow.rotation.set(armState.right.elbow.x, armState.right.elbow.y, armState.right.elbow.z);
  parts.armL.elbow.rotation.set(armState.left.elbow.x, armState.left.elbow.y, armState.left.elbow.z); // pronacao do suporte
  // ---- tronco: sway + roll de passada + inclinação de corrida + respiração ----
  const sway = Math.sin(PH) * .07 * speedNorm;
  parts.torso.rotation.y = sway;
  // Fase 16: inclinação PARA DENTRO do sprint (aceleração sobre o quadril)
  parts.torso.rotation.x = speedNorm * .1 + speedNorm * speedNorm * .09 + breathe * .014 * idle;
  parts.torso.rotation.z = Math.sin(PH + .4) * .05 * speedNorm   // roll de passada
    + Math.sin(t * .7) * .028 * idle;                                // transferência de peso parado
  parts.torso.position.x = Math.sin(t * .7) * .02 * idle;            // quadril desloca no idle
  // Fase 16: dupla pancada por ciclo (um bounce POR apoie) — amp cresce com a velocidade
  // F41 — bounce extraído: a estabilização de olhar da cabeça consome o MESMO
  // sinal (determinístico, sem duplicar a fórmula).
  const bounce = Math.abs(Math.sin(PH)) * (.045 + .02 * speedNorm) * speedNorm;
  parts.torso.position.y = (1.22 + bounce) + (.88 - (1.22 + bounce)) * ck;
  const br = 1 + breathe * .008 * idle;                              // peito expande no idle
  parts.torso.scale.set(br, 1, 1 + breathe * .012 * idle);
  // Fase 34 — contra-balanço dos ombros: giram em CONTRAFASE ao sway do tronco
  // (a arma amortece nos ombros reais; elimina a rigidez de "torso+braços como
  // peça única" na passada). Aditivo sobre a base de cada braço (o direito
  // permanece sagital; o esquerdo guarda a convergência do suporte).
  if (parts.armR?.shoulder && parts.armL?.shoulder) {
    const shoulderCounter = -sway * .5;
    parts.armR.shoulder.rotation.y = shoulderCounter;
    parts.armL.shoulder.rotation.y = shoulderCounter; // F34: juntos, contra o tronco
  }
  // ---- Postura DEITADO/RATEJAR (comandos mobile 2026-12-15) ----
  // Transição suave (proneK EWMA por dt): corpo desce p/ barriga no chão,
  // cotovelos apoiam e a arma segue à frente; rastejando, pernas e
  // cotovelos alternam em contrafase (mesma fase da passada, sem patinar).
  // Diferente do DBNO (de costas, careta): aqui é posição de tiro estável.
  const pUd = parts.userData ?? (parts.userData = {});
  const pkTarget = prone && !knocked ? 1 : 0;
  pUd.proneK = (pUd.proneK ?? 0) + (pkTarget - (pUd.proneK ?? 0)) * Math.min(1, dt * 7);
  const pk = pUd.proneK;
  if (pk > .001) {
    const crawl = Math.sin(PH) * Math.min(1, speedNorm * 2.2);
    const mixP = (cur, target) => cur + (target - cur) * pk;
    parts.torso.rotation.x = mixP(parts.torso.rotation.x, -1.18);
    parts.torso.rotation.y = mixP(parts.torso.rotation.y, crawl * .07);
    parts.torso.rotation.z = mixP(parts.torso.rotation.z, crawl * .05);
    parts.torso.position.y = mixP(parts.torso.position.y, .45);
    parts.torso.position.x = mixP(parts.torso.position.x, 0);
    // CORPO INTEIRO deita (veredito "cadê ele"): pelve desce e gira com o
    // tronco, coxas estendem para trás (+Z) rente ao chão e canelas trailing
    // com joelho que empurra em contrafase ao cotovelo. Antes só o tronco
    // girava: quadril a .84 m e pernas-pilar em pé atrás da caixa preta.
    const hipY = .84 + (.42 - .84) * pk; // corpo acima do solo, sem enterrar
    parts.legL.hip.position.y = hipY;
    parts.legR.hip.position.y = hipY;
    parts.legL.hip.position.z = .16 * pk;
    parts.legR.hip.position.z = .16 * pk;
    if (parts.pelvis) {
      parts.pelvis.position.y = hipY;
      parts.pelvis.position.z = .16 * pk;
      parts.pelvis.rotation.x = -1.05 * pk;
      parts.pelvis.rotation.z = crawl * .06 * pk;
    }
    parts.legL.hip.rotation.x = mixP(parts.legL.hip.rotation.x, -1.32 + crawl * .1);
    parts.legR.hip.rotation.x = mixP(parts.legR.hip.rotation.x, -1.32 - crawl * .1);
    parts.legL.knee.rotation.x = mixP(parts.legL.knee.rotation.x, .1 + Math.max(0, crawl) * .42);
    parts.legR.knee.rotation.x = mixP(parts.legR.knee.rotation.x, .1 + Math.max(0, -crawl) * .42);
    if (parts.legL.foot) { parts.legL.foot.rotation.x = mixP(parts.legL.foot.rotation.x, .35); parts.legR.foot.rotation.x = mixP(parts.legR.foot.rotation.x, .35); } // ponta p/ trás, sola p/ cima
    // sombra de contato acompanha o corpo alongado (não disco sob o tronco)
    if (parts.shadow) parts.shadow.scale.set(1, 1 + .9 * pk, 1);
    // Cotovelos apoiados, antebraços à frente na arma (veredito Lucas
    // 2026-12-21 "rastejamento fantasma: só fica a mochila"): o alvo antigo
    // (ombro 1.05 sobre tronco -1.18 = braço apontando p/ BAIXO no mundo)
    // enterrava braços/mãos sob o terreno — sobrava a mochila órfã.
    // Ombro 1.78 = úmero p/ frente-baixo no mundo; cotovelo .78 = antebraço
    // horizontal à frente, mãos acima do solo segurando a arma.
    parts.armR.shoulder.rotation.x = mixP(parts.armR.shoulder.rotation.x, 1.78 + pitch);
    parts.armL.shoulder.rotation.x = mixP(parts.armL.shoulder.rotation.x, 1.72 + pitch - crawl * .18);
    // cotovelos abertos + pernas espalhadas: silhueta de corpo deitado lê
    // de trás/cima, não pilha alinhada ao eixo com a mochila tapando tudo
    parts.armR.shoulder.rotation.z = mixP(parts.armR.shoulder.rotation.z, -.38);
    parts.armL.shoulder.rotation.z = mixP(parts.armL.shoulder.rotation.z, .38);
    parts.legR.hip.rotation.z = mixP(parts.legR.hip.rotation.z, -.24);
    parts.legL.hip.rotation.z = mixP(parts.legL.hip.rotation.z, .24);
    parts.armR.elbow.rotation.x = mixP(parts.armR.elbow.rotation.x, .78);
    parts.armL.elbow.rotation.x = mixP(parts.armL.elbow.rotation.x, .84 + crawl * .15);
  }
  // Golpe corpo-a-corpo visível (faca/Kravmaga): arco do braço direito +
  // torção do tronco na fase 0..1; sem isto o swing era só som/kick e no
  // G100 lia como "não desferem golpes". A arma segue o punho (mount abaixo).
  if (meleeSwing != null && !dead && !knocked) {
    const ph = Math.max(0, Math.min(1, meleeSwing));
    const arc = Math.sin(ph * Math.PI);
    const sweep = Math.sin((ph - .18) * Math.PI * 1.35);
    parts.armR.shoulder.rotation.x += -.55 * arc + .35 * sweep;
    parts.armR.shoulder.rotation.y += -.85 * sweep;
    parts.armR.shoulder.rotation.z += -.45 * arc;
    parts.armR.elbow.rotation.x += -.65 * arc;
    parts.armL.shoulder.rotation.y += .35 * sweep;
    parts.torso.rotation.y += -.38 * sweep;
  }
  // ---- Task 62 — MONTAGEM DA ARMA NO PUNHO (solda exata por frame) ----
  // mount = filho do cotovelo direito. quaternion local resolve R_arm⁻¹·R_desej:
  //   R_desej = R_y(cant) · R_x(pitch + queda + sk·inclinação) · R_z(cantado sk)
  // → o CANO aponta o pitch de mira com convergência constante; o PUNHO (luva,
  // fixa em espaço do cotovelo) segura o grip: position = luva − R_mount·grip.
  // Sprint (sk): cano abaixa (drop), arma cruzada no peito (z) e puxada ao corpo.
  const wr = parts.weaponRig;
  if (wr?.mount && wr.gripW) {
    // dropSprint ABAIXA o cano (low-ready): subtrai da queda natural
    const drop = lerp(ARM_POSE.dropReady, ARM_POSE.dropAds, adsK) - sk * ARM_POSE.dropSprint;
    const cantZ = sk * .3;
    const sinPD = Math.sin(Math.max(-1.45, Math.min(1.45, pitch + drop)));
    const w = Math.asin(Math.max(-1, Math.min(1, sinPD / Math.cos(ARM_POSE.cantY)))) - (aR + bR);
    const qArm = new THREE.Quaternion().setFromEuler(parts.armR.shoulder.rotation)
      .multiply(new THREE.Quaternion().setFromEuler(parts.armR.elbow.rotation));
    const qDesired = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ARM_POSE.cantY, 0))
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch + drop, 0, cantZ)));
    const qMount = qArm.clone().invert().multiply(qDesired);
    wr.mount.quaternion.copy(qMount);
    wr.mount.position.copy(HAND_EL).sub(wr.gripW.clone().applyQuaternion(qMount));
    if (sk > 0) wr.mount.position.add(new THREE.Vector3(0, -.03 * sk, .05 * sk)); // puxada ao corpo
    // IK fake do suporte: a luva esquerda desliza até o ponto de apoio da arma
    // (magwell) — clamp .35 m para nunca "flutuar" longe do antebraço.
    if (!climb && parts.armL?.hand && wr.magW) {
      const fistT = new THREE.Vector3(0, -.31, 0).applyQuaternion(qArm).add(HAND_EL.clone().applyQuaternion(qArm));
      const magT = fistT.clone(); // mesma origem: apoio relativo ao punho direito
      magT.add(wr.magW.clone().sub(wr.gripW).applyQuaternion(qDesired));
      const handT = new THREE.Vector3(-.31, .24, 0) // ombro esquerdo (torso)
        .add(new THREE.Vector3(0, -.31, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(parts.armL.shoulder.rotation)))
        .add(HAND_EL.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(parts.armL.shoulder.rotation)
          .multiply(new THREE.Quaternion().setFromEuler(parts.armL.elbow.rotation))));
      const delta = magT.sub(handT);
      const d = delta.length();
      if (d > .35) delta.multiplyScalar(.35 / d);
      for (const m of Object.values(parts.armL.hand)) {
        m.position.copy(m.userData.gripBase).add(delta);
      }
    }
  }
  // ---- vault/mantle humanizado (Lucas 2026-12-14): sequência corporal da
  // pose pura (impulso → mãos no apoio → pernas recolhem/passam → absorção),
  // MESMA fase sincronizada p/ jogador/bots/remotos. Mão esquerda planta no
  // topo; direita guarda a arma. Sem deslize: membros seguem a fase do sim.
  if (climb && !dead && !knocked) {
    const cp = climbPose(climb.kind, climb.phase);
    const mix = (cur, target, k) => cur + (target - cur) * Math.min(1, Math.max(0, k));
    parts.torso.rotation.x += cp.torsoPitch;
    parts.torso.position.y -= cp.hipDrop;
    parts.armL.shoulder.rotation.x = mix(parts.armL.shoulder.rotation.x, 1.2, cp.armReachL);
    parts.armL.elbow.rotation.x = mix(parts.armL.elbow.rotation.x, 0.5 + cp.elbowL * 0.35, cp.armReachL);
    parts.armR.shoulder.rotation.x = mix(parts.armR.shoulder.rotation.x, 0.85, cp.armReachR);
    parts.armR.elbow.rotation.x = mix(parts.armR.elbow.rotation.x, 0.95, cp.armReachR);
    parts.legR.hip.rotation.x = cp.hipFlexR;
    parts.legL.hip.rotation.x = cp.hipFlexL;
    parts.legR.knee.rotation.x = -cp.kneeR;
    parts.legL.knee.rotation.x = -cp.kneeL;
    if (parts.legR.foot) parts.legR.foot.rotation.x = cp.footR;
    if (parts.legL.foot) parts.legL.foot.rotation.x = cp.footL;
    parts.head.rotation.x -= cp.headPitch; // olhar no apoio, depois à frente
  } else if (climbLandT > 0 && !dead && !knocked) {
    const lp = climbLandPose(climbLandT); // absorção da aterrissagem
    parts.torso.rotation.x += lp.torsoPitch;
    parts.torso.position.y -= lp.hipDrop;
    parts.legR.knee.rotation.x -= lp.knee;
    parts.legL.knee.rotation.x -= lp.knee;
    parts.legR.hip.rotation.x += lp.knee * 0.55;
    parts.legL.hip.rotation.x += lp.knee * 0.55;
  }
  // ---- cabeça: estabiliza (contra-rotação) + micro-olhar no idle + olhar
  // sobe um pouco no sprint (tronco inclinado compensa) ----
  parts.head.rotation.x = pitch * .4 - Math.abs(swing) * .05 - sk * .1;
  parts.head.rotation.y = -sway * .55 + Math.sin(t * .53) * .12 * idle + Math.sin(t * .13) * .07 * idle;
  parts.head.rotation.z = -parts.torso.rotation.z * .5;
  // F41 — estabilização VESTIBULAR do olhar: a cabeça contra-move o bounce
  // vertical (30% do sinal do tronco) e o sway lateral — a linha de mira fica
  // nivelada enquanto o corpo sobe/desce/rola (ergonomia humana de mirar).
  if (pk > .001) { // cabeça erguida sobre os cotovelos, olhar na mira
    parts.head.rotation.x = parts.head.rotation.x + (0.95 + pitch * .5 - parts.head.rotation.x) * pk;
    parts.head.rotation.y *= 1 - pk;
  }
  parts.head.position.y = .46 - (crouch ? 0 : bounce * .3);
  parts.head.position.x = -sway * .3;
  // ---- F49 — movimento secundário de CABELO (rabo) e CAPA: onda viajante ----
  // Fase por segmento SEMEADA em userData (determinística, como as tiras do
  // Talon); amplitude cresce com speedNorm e no ar; a ponta atrasa mais
  // (lag por segmento); acopla ao passo (PH), ao sway do tronco e ao pitch
  // da cabeça — o cabelo segue o olhar com atraso, a capa voa na corrida.
  if (parts.hairTail) {
    const stepPulse = Math.abs(Math.sin(PH)) * .1 * speedNorm;  // pulso do passo
    for (let i = 0; i < parts.hairTail.length; i++) {
      const seg = parts.hairTail[i];
      const ph = seg.userData.hairPhase || 0;
      const lag = 1 + i * .55;                                  // ponta atrasa mais
      const amp = .04 + .085 * speedNorm + Math.min(.16, air * .028);
      const base = -.34 * (1 - i * .25);                        // drapeia SOBRE a mochila (decai por segmento)
      seg.rotation.x = base - stepPulse * (1 + i * .3)
        + Math.sin(t * 5.1 + ph) * amp * lag * .5
        + pitch * .12 * (1 - i * .3);                           // ponta segue o olhar com atraso
      seg.rotation.z = Math.sin(t * 3.7 + ph * 1.6) * amp * lag * .5
        - sway * .35;                                           // vento lateral do tronco
    }
  }
  if (parts.cape) {
    const billow = .05 + speedNorm * .34 + Math.min(.5, air * .09); // abre ao correr/no ar
    for (let i = 0; i < parts.cape.length; i++) {
      const seg = parts.cape[i];
      const ph = seg.userData.capePhase || 0;
      const lag = 1 + i * .5;
      const amp = .028 + .06 * speedNorm + Math.min(.12, air * .022);
      seg.rotation.x = Math.sin(t * 4.6 + ph) * amp * lag * .5
        - billow * (i * .3)
        + pitch * .04 * (1 - i * .3);
      seg.rotation.z = Math.sin(t * 3.1 + ph * 1.4) * amp * lag * .5
        - sway * .45;                                           // capa reage ao roll da passada
    }
  }
  // ---- Fase 10 — reação de impacto: flinch direcional aditivo ----
  // Envelope: ataque rápido (~2 frames) + decaimento exponencial τ .17 s —
  // o corpo dobra PARA LONGE da bala, afunda e os braços abrem em sobressalto,
  // sem abandonar o regime de arma (magnitudes pequenas nos ombros).
  if (hit && hit.power > 0) {
    const ATTACK = .06, TAU = .17;
    const age = Math.max(0, hit.age ?? 0);
    const env = (age < ATTACK ? age / ATTACK : Math.exp(-(age - ATTACK) / TAU)) * Math.min(1, hit.power);
    hitEnv = env;
    if (env > .001) {
      const side = Math.sin(hit.angle ?? 0);   // + = impacto no lado +x do modelo
      const front = Math.cos(hit.angle ?? 0);  // + = impacto na frente (-z)
      parts.torso.rotation.x += front * env * .38;   // dobra para longe da bala
      parts.torso.rotation.y += side * env * .42;    // torção de esquiva
      parts.torso.position.x -= side * env * .06;    // empurrão na direção do tiro
      parts.torso.position.y -= env * .05;           // afundamento do impacto
      parts.head.rotation.y += side * env * .55;     // solavanco da cabeça
      parts.head.rotation.x += front * env * .3;
      parts.armR.shoulder.rotation.z -= side * env * .12; // sobressalto dos braços
      parts.armL.shoulder.rotation.z += side * env * .12;
      parts.armR.elbow.rotation.x += front * env * .18;   // antebraços recuam
      parts.armL.elbow.rotation.x += front * env * .18;
    }
  }
  // ---- Fase 12 — blendshapes faciais: dor do impacto > piscar automático ----
  const face = parts.face;
  if (face) {
    if (hitEnv > .12) face.set('pain', Math.min(1, hitEnv * 1.25));
    else {
      const bp = t % 3.6;                       // ciclo dessincronizado (t já tem offset por ator)
      if (bp < .11) face.set('blink', 1); else face.set('neutral', 0);
    }
  }
  return { sprintK: sk };                       // arma de 3ª pessoa acompanha o low-ready
}

// ---------- arsenal (Fase 6/7 — silhuetas ricas + skins por raridade) ----------
// skin (Fase 7): raridade do loot ('COMUM'..'LENDARIO'+'MITICA') pinta o
// furniture com a cor da raridade, adiciona brilho emissivo e uma gema no
// receiver — cada nível é reconhecível à distância, como no FreeFire.
// opts (Fase 30): { attachments: ['mira4x',...], mythicStage: 0-4 } — anexos
// montados nos sockets da AR-47 e overlay evolutivo da skin mítica.
// Fase 31: sockets GENERALIZADOS — m4/mp5/g19/barrett também criam âncoras
// (WEAPON_SOCKETS em shared/weapons.js é a fonte dos nomes por arma).

// Cria grupos-âncora por socket nas posições específicas da arma. Cada âncora
// recebe anexos montados por applyAttachments (attachments3d).
function addSockets(g, table = {}) {
  if (!Object.keys(table).length) return;
  g.userData.sockets = {};
  for (const [name, pos] of Object.entries(table)) {
    const s = new THREE.Group();
    s.name = `socket_${name}`;
    s.position.set(...pos);
    g.add(s);
    g.userData.sockets[name] = s;
  }
}

export function createWeaponModel(id, skin = null, opts = {}) {
  const g = new THREE.Group();
  // 2026-12-21 (veredito "arminha de brinquedo"): o arsenal era 100% caixas
  // pretas (M4 = 12 boxes, 144 tris). Reconstruído com escultura real:
  // receptor em dois andares, cano cilíndrico, handguard octogonal com
  // trilhos, carregador curvo segmentado, coronha com tubo e soleira,
  // miras com abertura, gatilho/guarda, seletor e pinos. Materiais:
  // metal usinado × polímero fosco × aço claro nos detalhes de desgaste.
  const gun = M('#2b3138', { rough: .34, metal: .85 });
  sharedMicroDetail(gun, 'metal', 71);
  const gun2 = M('#1d2126', { rough: .78, metal: .18, extra: { emissive: '#0e141d', emissiveIntensity: .34 } }); // base legível Task 65
  sharedMicroDetail(gun2, 'plastic', 73);
  const steel = M('#6a727d', { rough: .3, metal: .9 });
  const accent = new THREE.MeshStandardMaterial({ color: '#c8ff3d', emissive: '#c8ff3d', emissiveIntensity: .9, roughness: .4 });
  const rar = skin ? RARITIES[skin] : null;
  const skinColor = rar?.color ?? null;
  const furniture = skinColor
    ? new THREE.MeshStandardMaterial({ color: skinColor, roughness: .5, metalness: .25, emissive: skinColor, emissiveIntensity: .16 })
    : camoMaterial(2, { repeat: 1 });
  const skinGlow = skinColor
    ? new THREE.MeshStandardMaterial({ color: skinColor, emissive: skinColor, emissiveIntensity: .95, roughness: .35 })
    : null;
  const add = (w, h, d, mat, x, y, z) => { const m = box(w, h, d, mat, x, y, z); g.add(m); return m; };
  const cylZ = (r, len, mat, x, y, z, seg = 8, r2 = null) => {
    const m = cyl(r2 ?? r, r, len, mat, x, y, z, seg); m.rotation.x = Math.PI / 2; g.add(m); return m;
  };
  const cylY = (r, len, mat, x, y, z, seg = 8) => { const m = cyl(r, r, len, mat, x, y, z, seg); g.add(m); return m; };
  const cylX = (r, len, mat, x, y, z, seg = 8) => {
    const m = cyl(r, r, len, mat, x, y, z, seg); m.rotation.z = Math.PI / 2; g.add(m); return m;
  };
  // mira de ferro com abertura real: poste fino + asas laterais / alça em U
  const sights = (zFront, zRear, y = .09) => {
    if (zRear === zFront) { add(.01, .055, .014, steel, 0, y, zFront); add(.012, .04, .03, gun, -.028, y - .008, zFront); add(.012, .04, .03, gun, .028, y - .008, zFront); return; }
    add(.01, .055, .014, steel, 0, y, zFront);
    add(.012, .04, .03, gun, -.028, y - .008, zFront);
    add(.012, .04, .03, gun, .028, y - .008, zFront);
    add(.014, .045, .02, gun, -.026, y - .004, zRear);
    add(.014, .045, .02, gun, .026, y - .004, zRear);
    add(.066, .012, .02, gun, 0, y - .026, zRear);
  };
  // carregador curvo: 3 segmentos angulados + nervuras + base
  const mag = (x, y, z, tilt = .16, len = .2) => {
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.x = tilt;
    const segH = len / 3;
    for (let i = 0; i < 3; i++) {
      const m = box(.05, segH + .012, .082 - i * .006, gun2, 0, -segH * (i + .5), -i * i * .008);
      m.rotation.x = i * .14; grp.add(m);
    }
    const base = box(.058, .022, .09, gun, 0, -len - .008, -.032); base.rotation.x = .3; grp.add(base);
    g.add(grp); return grp;
  };
  // punho inclinado com guarda-mato e gatilho
  const gripTrigger = (z, mat = gun2) => {
    const grip = add(.048, .15, .07, mat, 0, -.12, z); grip.rotation.x = .34;
    add(.014, .012, .11, gun, 0, -.085, z - .1);            // guarda-mato inferior
    const trig = add(.012, .045, .014, steel, 0, -.07, z - .07); trig.rotation.x = .3;
  };
  // trilho picatinny: base + dentes
  const rail = (z0, len, y) => {
    add(.045, .014, len, gun, 0, y, z0 - len / 2);
    const teeth = Math.max(2, Math.round(len / .16));
    for (let i = 0; i < teeth; i++) add(.052, .016, .018, gun2, 0, y + .012, z0 - .03 - i * (len - .05) / Math.max(1, teeth - 1));
  };
  // quebra-chamas: cilindro com fendas (anéis)
  const muzzleBrake = (z, r = .026) => {
    cylZ(r, .07, steel, 0, .015, z, 8);
    cylZ(r + .004, .01, gun, 0, .015, z, 8);
  };
  const muzzle = new THREE.Object3D();
  let muzzleZ = -.55;

  switch (id) {
    case 'g19': { // pistola: slide com serrilhas, cano, armação, gatilho
      add(.062, .075, .3, gun, 0, .035, -.1);                    // slide
      add(.058, .05, .26, gun2, 0, -.02, -.08);                  // armação
      cylZ(.016, .04, steel, 0, .04, -.265, 8);                  // boca do cano
      for (let i = 0; i < 4; i++) {                              // serrilhas traseiras
        add(.066, .05, .01, gun2, 0, .035, .015 - i * .022);
      }
      const grip = add(.055, .17, .085, gun2, 0, -.12, .045); grip.rotation.x = .18;
      add(.06, .03, .09, gun, 0, -.2, .06);                      // base do carregador
      add(.012, .01, .09, gun, 0, -.055, -.06);                  // guarda-mato
      add(.012, .04, .012, gun, 0, -.04, -.1);
      const trig = add(.01, .04, .012, steel, 0, -.045, -.03); trig.rotation.x = .3;
      cylX(.011, .07, steel, 0, .005, -.02, 6);                  // pino/desmontagem
      sights(-.23, .035, .085);
      muzzleZ = -.28;
      addSockets(g, { muzzle: [0, .015, -.3], optic: [0, .085, -.05], mag: [0, -.13, .04] });
      break;
    }
    case 'mp5': { // SMG: tubo superior cilíndrico, coronha retrátil de hastes
      cylZ(.042, .52, gun, 0, .02, -.12, 12);                    // tubo do receptor
      add(.07, .09, .3, gun2, 0, -.045, -.02);                   // caixa do gatilho
      cylZ(.02, .14, steel, 0, .02, -.44, 8);                    // cano
      muzzleBrake(-.52, .024);
      const hg = cylZ(.048, .24, furniture, 0, .005, -.28, 8);   // handguard octogonal
      hg.scale.y = 1;
      cylZ(.052, .012, gun2, 0, .005, -.28, 8);
      gripTrigger(.06);
      mag(0, -.08, -.06, .1, .22);
      cylZ(.012, .2, steel, -.03, .01, .24, 6);                  // hastes da coronha
      cylZ(.012, .2, steel, .03, .01, .24, 6);
      add(.075, .13, .035, gun2, 0, -.01, .35);                  // soleira
      cylY(.03, .05, gun, 0, .085, -.3, 8);                      // torre da mira frontal
      sights(-.3, .08, .1);
      muzzleZ = -.56;
      addSockets(g, { muzzle: [0, .015, -.58], optic: [0, .085, -.12], mag: [0, -.055, -.02], grip: [0, -.055, -.26] });
      break;
    }
    case 'm4': { // fuzil: upper/lower, carry handle vazado, handguard trilho
      add(.068, .075, .44, gun, 0, .03, -.08);                   // upper receiver
      add(.062, .07, .34, gun2, 0, -.035, -.02);                 // lower receiver
      add(.012, .04, .11, steel, .036, .035, -.1);               // janela de ejeção
      const selector = cylX(.014, .02, steel, -.042, -.03, .06, 6); selector.rotation.y = .5;
      // carry handle com ABERTURA (dois montantes + barra + alça)
      add(.045, .05, .04, gun, 0, .09, -.24);
      add(.045, .05, .04, gun, 0, .09, .02);
      add(.04, .025, .34, gun, 0, .125, -.11);
      rail(.04, .3, .14);
      const hg = cylZ(.052, .34, furniture, 0, .015, -.42, 8);   // handguard octogonal
      cylZ(.057, .014, gun2, 0, .015, -.42, 8); // anel central do handguard
      cylZ(.017, .16, steel, 0, .015, -.66, 8);                  // cano exposto
      muzzleBrake(-.76);
      gripTrigger(.1);
      mag(0, -.07, -.06, .16, .21);
      cylZ(.026, .18, gun2, 0, .02, .24, 8);                     // tubo da coronha
      const stock = add(.055, .11, .2, furniture, 0, -.015, .38); stock.rotation.x = .06;
      sights(-.58, -.58, .1); // torre frontal; alça vive no carry handle
      muzzleZ = -.8;
      addSockets(g, { muzzle: [0, .015, -.82], optic: [0, .16, -.11], mag: [0, -.075, -.06], grip: [0, -.06, -.42] });
      break;
    }
    case 'ar47': { // AR-47: madeira, gas tube, carregador banana, coronha oca
      const woodM = M('#6e4a2a', { rough: .62, metal: .08 });
      sharedMicroDetail(woodM, 'fabric', 79);
      const woodDarkM = M('#54371e', { rough: .66, metal: .06 });
      add(.07, .1, .46, gun, 0, 0, -.02);                        // receiver estampado
      add(.062, .035, .42, gun2, 0, .062, -.04);                 // tampa superior
      add(.012, .035, .09, steel, .037, .01, -.02);              // janela de ejeção
      cylZ(.02, .34, gun2, 0, .085, -.32, 8);                    // gas tube
      const hg = cylZ(.045, .26, woodM, 0, .005, -.4, 8);        // handguard madeira
      cylZ(.049, .012, woodDarkM, 0, .005, -.4, 8);
      cylZ(.016, .18, steel, 0, .015, -.62, 8);                  // cano
      const barrel = cylZ(.028, .06, gun, 0, .015, -.55, 8);     // bloco de gás
      barrel.name = 'barrel';
      muzzleBrake(-.72, .024);
      gripTrigger(.14, woodDarkM);
      mag(0, -.05, -.04, .34, .26);                              // banana 7.62
      add(.05, .09, .12, woodM, 0, -.01, .26);                   // coronha oca
      add(.05, .17, .055, woodM, 0, -.045, .4);
      add(.045, .04, .18, woodM, 0, -.09, .33);
      add(.055, .19, .025, woodDarkM, 0, -.045, .435);           // soleira
      sights(-.56, .16, .105);
      muzzleZ = -.76;
      addSockets(g, { muzzle: [0, .015, -.78], optic: [0, .11, -.05], mag: [0, -.1, -.04], grip: [0, -.075, -.4] });
      break;
    }
    case 'barrett': { // sniper: cano pesado, freio, luneta com anéis, bipé
      add(.085, .11, .62, gun, 0, 0, -.05);
      add(.07, .08, .4, gun2, 0, -.06, .05);
      cylZ(.026, .55, steel, 0, .015, -.62, 10);                 // cano pesado
      add(.1, .055, .12, gun, 0, .015, -.92);                    // freio de boca
      for (let i = 0; i < 3; i++) add(.11, .02, .018, gun2, 0, .015, -.88 - i * .035);
      cylZ(.038, .3, gun2, 0, .13, -.18, 12);                    // luneta (tubo)
      cylZ(.048, .07, gun, 0, .13, -.35, 12);                    // objetiva
      cylZ(.044, .06, gun, 0, .13, -.02, 12);                    // ocular
      const lens = cylZ(.04, .012, new THREE.MeshStandardMaterial({ color: '#0a1a2a', emissive: '#3b82f6', emissiveIntensity: .8, roughness: .2 }), 0, .13, -.39, 12);
      lens.name = 'scopeLens';
      cylY(.02, .045, gun, 0, .185, -.18, 8);                    // torre de elevação
      cylX(.02, .045, gun, .055, .13, -.18, 8);                  // torre lateral
      add(.03, .05, .04, gun, 0, .075, -.28);                    // anéis/montantes
      add(.03, .05, .04, gun, 0, .075, -.08);
      gripTrigger(.18);
      mag(0, -.09, .02, .1, .18);
      const stock = add(.075, .13, .34, furniture, 0, -.02, .42); stock.rotation.x = .05;
      add(.08, .17, .035, gun2, 0, -.04, .6);                    // soleira
      const bipodL = cylY(.011, .24, steel, -.07, -.16, -.55, 6); bipodL.rotation.z = .42;
      const bipodR = cylY(.011, .24, steel, .07, -.16, -.55, 6); bipodR.rotation.z = -.42;
      muzzleZ = -.99;
      addSockets(g, { muzzle: [0, .015, -1.0], mag: [0, -.1, .02], grip: [0, -.09, -.44] });
      break;
    }
    case 'pulse': { // rifle de energia: carcaça afilada + célula emissiva
      add(.09, .11, .62, gun2, 0, 0, -.12);
      const nose = cylZ(.045, .22, gun, 0, .01, -.52, 8, .028);  // focinho cônico
      const cell = cylZ(.026, .44, accent, 0, .085, -.2, 8);     // célula de energia
      cell.name = 'pulseCell';
      for (let i = 0; i < 4; i++) cylZ(.034, .014, gun, 0, .085, -.36 + i * .11, 8);
      add(.015, .05, .34, accent, .048, -.01, -.28);
      add(.015, .05, .34, accent, -.048, -.01, -.28);
      gripTrigger(.12);
      mag(0, -.06, -.02, .08, .16);
      const stock = add(.07, .1, .24, furniture, 0, -.01, .3); stock.rotation.x = .05;
      sights(-.6, .12, .11);
      muzzleZ = -.64;
      break;
    }
    case 'sucata': { // lança de sucata: tubo, lâmina, fita, pregos
      cylZ(.028, .78, furniture, 0, 0, -.22, 8);                 // tubo
      const blade = add(.015, .2, .3, steel, 0, .03, -.72); blade.rotation.x = .12;
      add(.05, .09, .14, M('#6e5433', { rough: .9 }), 0, -.05, -.08); // fita/punho
      for (let i = 0; i < 3; i++) cylZ(.032, .02, gun2, 0, 0, -.02 - i * .05, 8);
      cylY(.008, .12, steel, .04, .07, -.34, 5);
      cylY(.008, .12, steel, -.04, .07, -.4, 5);
      muzzleZ = -.88;
      break;
    }
    case 'faca': { // faca nível 1 do coldre: lâmina, guarda, cabo e pomo
      const blade = add(.012, .055, .24, steel, 0, .01, -.2); blade.rotation.x = .04;
      const tip = add(.01, .035, .07, steel, 0, .002, -.35); tip.rotation.x = .28;
      add(.07, .018, .025, gun, 0, 0, -.075); // guarda
      const handle = cylZ(.021, .13, M('#4a3421', { rough: .85 }), 0, 0, 0, 8);
      handle.name = 'facaHandle';
      cylZ(.026, .018, steel, 0, 0, .072, 8); // pomo
      muzzleZ = -.39;
      break;
    }
    case 'kravmaga': { // habilidade nata: punhos com bandagem tática, sem arma
      const wrap = M('#171a20', { rough: .92 });
      const skin = M('#8a5a3b', { rough: .72 });
      for (const [x,y,z] of [[0,0,-.08],[-.11,-.035,-.2]]) {
        const fist = ball(.052, skin, x, y, z, 10, 8); fist.scale.set(1,.88,1.18); g.add(fist);
        for (let i=0;i<3;i++) { const band=cylZ(.055,.018,wrap,x,y,z+.035-i*.035,10); band.scale.y=.9; }
        const wrist=cylZ(.04,.11,wrap,x,y,z+.1,10); wrist.name='kravmagaWrap';
      }
      muzzleZ = -.28;
      break;
    }
    case 'shotgun': { // SG-12: cano + tubo, bomba de madeira nervurada
      const woodM = M('#4a3626', { rough: .68, metal: .1 });
      sharedMicroDetail(woodM, 'fabric', 83);
      add(.085, .125, .4, gun, 0, 0, .04);
      add(.012, .04, .1, steel, .044, .02, .02);                 // janela de ejeção
      cylZ(.027, .52, gun2, 0, .03, -.42, 10);                   // cano
      cylZ(.032, .05, steel, 0, .03, -.68, 10);                  // choke
      cylZ(.022, .48, steel, 0, -.045, -.4, 8);                  // tubo do carregador
      const pump = cylZ(.042, .19, woodM, 0, -.045, -.42, 8);    // bomba
      pump.name = 'pumpForegrip';
      for (let i = 0; i < 4; i++) cylZ(.046, .012, gun2, 0, -.045, -.35 - i * .045, 8);
      gripTrigger(.16, woodM);
      const stock = add(.06, .12, .26, woodM, 0, -.03, .36); stock.rotation.x = .1;
      add(.065, .16, .03, gun2, 0, -.06, .5);
      const bead = ball(.012, steel, 0, .07, -.68, 6, 5); g.add(bead);
      muzzleZ = -.72;
      break;
    }
    case 'lmg': { // MG-6: cano pesado, caixa lateral, alça, bipé
      add(.09, .135, .6, gun, 0, 0, -.05);
      add(.075, .08, .44, gun2, 0, -.07, .02);
      cylZ(.024, .5, steel, 0, .025, -.58, 10);
      muzzleBrake(-.86, .03);
      const hg = cylZ(.05, .3, furniture, 0, .01, -.36, 8);
      for (let i = 0; i < 3; i++) cylZ(.055, .014, gun2, 0, .01, -.26 - i * .1, 8);
      add(.11, .14, .16, gun2, .085, -.05, .04);                 // caixa de munição
      add(.115, .03, .17, gun, .085, .035, .04);                 // tampa da caixa
      add(.04, .07, .05, gun, 0, .1, -.16);                      // alça de transporte
      add(.04, .07, .05, gun, 0, .1, .06);
      add(.035, .03, .28, gun2, 0, .145, -.05);
      gripTrigger(.16);
      const stock = add(.07, .12, .26, furniture, 0, -.02, .38); stock.rotation.x = .05;
      add(.075, .16, .03, gun2, 0, -.04, .52);
      const bipodL = cylY(.01, .2, steel, -.06, -.14, -.6, 6); bipodL.rotation.z = .45;
      const bipodR = cylY(.01, .2, steel, .06, -.14, -.6, 6); bipodR.rotation.z = -.45;
      sights(-.7, .14, .12);
      muzzleZ = -.9;
      break;
    }
    default:
      add(.07, .11, .4, gun, 0, 0, -.12);
      cylZ(.018, .18, steel, 0, .015, -.4, 8);
      sights(-.46, .05);
      muzzleZ = -.5;
  }
  muzzle.position.set(0, .02, muzzleZ);
  g.add(muzzle);
  if (skinGlow) {
    const gem = add(.03, .024, .06, skinGlow, .045, .055, -.08);
    gem.name = 'rarityGem';
  }
  if (Array.isArray(opts.attachments) && opts.attachments.length) {
    applyAttachments(g, opts.attachments, opts.attachmentRarities ?? null);
    g.userData.attachmentIds = [...opts.attachments];
  }
  const mythicStage = Math.max(0, Math.min(4, opts.mythicStage | 0));
  if (mythicStage >= 1) {
    const mDef = mythicSkinFor(id);
    applyMythicSkin(g, mythicStage, {
      color: opts.mythicColor ?? mDef?.aura,
      fit: mDef?.fit ?? null,
    });
    registerMythic(g);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { group: g, muzzle };
}

// orienta braços/arma no corpo — Task 62: a arma NASCE NO PUNHO DIREITO.
// Um mount (grupo) é criado dentro do cotovelo direito e a arma nele encaixada;
// animateOperative posiciona o mount a cada frame (solda punho↔grip exata +
// cano rastreando o pitch de mira). Retorna o rig { group, muzzle, mount,
// gripW, magW } — group segue sendo a raiz da arma p/ compat (weaponRig).
export function attachWeapon(opParts, operativeGroup, weaponId, skin = null, opts = {}) {
  const old = operativeGroup.userData.weaponRig;
  if (old) {
    unregisterMythic(old.group);   // Fase 30 — arma removida sai do pulso mítico
    old.mount?.parent?.remove(old.mount);
    old.group.traverse(o => { o.geometry?.dispose?.(); });
  }
  const model = createWeaponModel(weaponId, skin, opts);
  const mount = new THREE.Group();
  mount.name = 'weaponMount';
  mount.add(model.group);
  // Fase 2.3 — a arma NÃO bloqueia a câmera: createOperative marca o corpo
  // com noCamBlock (Fase 2.1), mas a arma é anexada DEPOIS (aqui) e ficava
  // de fora — os meshes da arma (Box/Cylinder) entravam no raycast da TPS
  // e grudavam a câmera na cabeça (a arma de um bot colado atrás do jogador
  // na plataforma lotada faz o mesmo). Mesma gramática do corpo/trem.
  model.group.traverse((o) => { if (o.isMesh) o.userData.noCamBlock = true; });
  const elbowR = opParts?.armR?.elbow;
  if (elbowR) {
    elbowR.add(mount);           // Task 62 — arma vive no PUNHO, não no root
  } else {
    // fallback defensivo (rig sem braços): comportamento legado de root fixo
    mount.position.set(.3, 1.4, -.25);
    operativeGroup.add(mount);
  }
  model.mount = mount;
  model.gripW = GRIP_LOCAL[weaponId] ?? GRIP_LOCAL.default;
  model.magW = MAGW_LOCAL[weaponId] ?? MAGW_LOCAL.default;
  model.supportW = SUPPORT_LOCAL[weaponId] ?? model.magW;
  operativeGroup.userData.weaponRig = model;
  if (opParts) opParts.weaponRig = model; // animateOperative lê daqui por frame
  operativeGroup.userData.equippedBudget = validateEquippedEntityBudget(operativeGroup);
  return model;
}

// Rig enxuto de primeira pessoa (Fase 6): mãos ENLUVADAS agarrando a arma,
// mangas camufladas, peitoral do colete à vista. Materiais por instância —
// o recolor do seletor de operativo não vaza para os demais personagens.
// Fase 10: DEDOS INDIVIDUAIS articulados — 4 dedos + polegar por mão, cada um
// com 2 falanges em cadeia (nó proximal + nó distal) que enrolam em volta do
// punho da arma; índice da mão direita fica semi-estendido no gatilho e
// flexiona ao atirar (poseFirstPersonHands). Meshes de pele/luva NÃO são
// tintáveis — o recolor do seletor pinta apenas manga/colete (userData.tintable).
const _fgeo = new Map();
function fgeo(r, l) {
  const key = `f${r}:${l}`;
  if (!_fgeo.has(key)) _fgeo.set(key, new THREE.CapsuleGeometry(r, l, 2, 6));
  return _fgeo.get(key);
}
// Task 59 (sessão 56) — cápsula de braço em 1ª pessoa (cache compartilhado)
function fpcap(r, l, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(fgeo(r, l), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// constrói uma mão articulada; side = +1 (direita) | -1 (esquerda).
// Retorna { group, fingers: [{ base, tip, jitter }], thumb: { base, tip } }.
function buildArticulatedHand({ side, skinM, gloveM }) {
  const hand = new THREE.Group();
  hand.position.set(0, -.545, -.02); // onde ficava o bloco "dedos à mostra"
  // dorso da mão (luva) — dedos à mostra em pele, coerente com a Fase 6
  const palm = box(.11, .05, .13, gloveM, 0, -.005, .01);
  const knuckles = ball(.045, gloveM, 0, 0, -.05, 8, 6, 1.1, .55, .8);
  hand.add(palm, knuckles);
  // 4 dedos: cadeia proximal→distal apontando -y, enrolando em direção a -z
  // (palma virada para a arma, que está mais à frente no rig)
  const fingers = [];
  const spacing = [.0245, .008, -.0085, -.025]; // x-offsets (indicador→mínimo)
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group();
    base.position.set(spacing[i] * (side > 0 ? 1 : -1) * -1, -.02, -.012);
    base.rotation.z = spacing[i] * .9; // leque sutil
    const proximal = new THREE.Mesh(fgeo(.0105, .028), skinM);
    proximal.position.y = -.0245;
    proximal.castShadow = true;
    const tip = new THREE.Group();
    tip.position.y = -.049;
    const distal = new THREE.Mesh(fgeo(.0095, .022), skinM);
    distal.position.y = -.0205;
    distal.castShadow = true;
    tip.add(distal);
    base.add(proximal, tip);
    hand.add(base);
    fingers.push({ base, tip, jitter: Math.sin(i * 2.3 + side) * .035 }); // assimetria orgânica determinística
  }
  // polegar: oposto aos dedos, do lado interno (em direção ao centro da arma)
  const thumbBase = new THREE.Group();
  thumbBase.position.set(side * .055, -.012, .008);
  thumbBase.rotation.z = side * -1.15;
  thumbBase.rotation.x = -.5;
  const tProx = new THREE.Mesh(fgeo(.012, .024), skinM);
  tProx.position.y = -.022;
  tProx.castShadow = true;
  const thumbTip = new THREE.Group();
  thumbTip.position.y = -.044;
  const tDist = new THREE.Mesh(fgeo(.011, .018), skinM);
  tDist.position.y = -.019;
  tDist.castShadow = true;
  thumbTip.add(tDist);
  thumbBase.add(tProx, thumbTip);
  hand.add(thumbBase);
  return { group: hand, fingers, thumb: { base: thumbBase, tip: thumbTip } };
}

// pose de grip das mãos em primeira pessoa — chamada por frame no loop FPS.
// curl 0..1.6 enrola os dedos no punho; trigger 0..1 flexiona o INDICADOR
// direito (gatilho); breathe adiciona micro-vida no idle. Determinístico.
export function poseFirstPersonHands(rig, { curl = .8, trigger = 0, breathe = 0 } = {}) {
  const hands = rig?.userData?.hands;
  if (!hands) return;
  const pose = (hand, base, isTriggerHand) => {
    for (let i = 0; i < hand.fingers.length; i++) {
      const f = hand.fingers[i];
      let c = base + f.jitter + breathe;
      if (isTriggerHand && i === 0) c = base - .45 + trigger * .7 + f.jitter; // índice: repouso estendido → aperta no tiro
      c = Math.max(.04, Math.min(1.6, c));
      f.base.rotation.x = c * 1.05;
      f.tip.rotation.x = c * 1.3;
    }
    hand.thumb.base.rotation.x = -.5 + base * .45 + breathe;
    hand.thumb.tip.rotation.x = base * .5;
  };
  pose(hands.armL, Math.min(1.6, curl * .92 + breathe * .5), false); // suporte: grip firme
  pose(hands.armR, curl, true);                                       // gatilho
}

// Alvos das mãos em espaço da câmera (veredito Lucas 2026-12-21 "primeira
// pessoa do além"): antes os braços nasciam em (±.20,-.26,-.40) girados
// p/ baixo e as mãos paravam em (±.30,-.77,-.22), enquanto a arma flutuava
// em (.17,-.19,-.80) — mãos 58 cm abaixo/atrás do grip, fora do quadro, e
// o peitoral lia como massas amarelas. Agora cada braço é MIRADO: ombro →
// cotovelo → mão soldada no grip (direita) e no apoio (esquerda) da arma.
export const FIRST_PERSON_HAND_R = Object.freeze([.11, -.235, -.52]);

function fpSegment(r, mat, from, to) {
  const dir = to.clone().sub(from);
  const len = Math.max(.05, dir.length());
  const m = new THREE.Mesh(fgeo(r, 1), mat);
  m.position.copy(from).add(to).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.scale.set(1, len / (1 + r * 2) + .18, 1); // cápsula unitária esticada no eixo
  m.castShadow = true;
  return m;
}

export function createFirstPersonRig({ skin = SKIN_TONES[0], vest = VEST_COLORS[0], secondary = null } = {}) {
  const rig = new THREE.Group();
  const skinM = M(skin, { rough: .62 });
  const camoM = new THREE.MeshStandardMaterial({ color: '#3d4a2a', roughness: .92 }); // instância própria
  void vest; // peitoral/equipamento sóbrio, não a cor vibrante do operativo
  const vestM = M('#23262b', { rough: .82, metal: .12 });
  const gloveM = M('#1b1d20', { rough: .85 });
  const secM = M(secondary ?? '#2c2f33', { rough: .88 });
  const makeArm = (side) => {
    const arm = new THREE.Group();
    arm.userData.base = { x: 0, y: 0, z: 0 }; // sprint move o RIG inteiro (solda intacta)
    arm.userData.side = side;
    const hand = buildArticulatedHand({ side, skinM, gloveM });
    hand.group.position.set(...(side > 0 ? FIRST_PERSON_HAND_R : [.13, -.23, -.68]));
    hand.group.rotation.set(-.4, side * .18, side * -.22);
    arm.add(hand.group);
    arm.userData.hand = hand;
    arm.userData.segments = [];
    rig.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);
  // Peitoral só como borda inferior do quadro (antes: cápsula r=.20 em
  // y=-.54 no centro inferior = "massas amarelas" do veredito).
  const chest = fpcap(.17, .08, vestM, 0, -.74, -.2);
  chest.rotation.x = -.3;
  chest.scale.set(1.15, .8, .45);
  chest.userData.tintable = true;
  chest.userData.fpChest = true;
  const chestPouch = box(.13, .08, .04, M('#26282d', { rough: .8 }), 0, -.7, -.27);
  chestPouch.userData.fpChest = true;
  rig.add(chest, chestPouch);
  rig.userData.arms = { armL, armR };
  rig.userData.hands = { armL: armL.userData.hand, armR: armR.userData.hand };
  rig.userData.fpMats = { camoM, secM };
  fitFirstPersonWeapon(rig, null, 'g19'); // braços mirados mesmo sem arma
  return rig;
}

// Solda arma+mãos: posição da arma deriva do grip na mão direita; a mão
// esquerda vai ao ponto de apoio (clamp de alcance p/ cano longo) e os
// segmentos ombro→cotovelo→mão são remontados mirados nos alvos.
export function fitFirstPersonWeapon(rig, weaponGroup = null, weaponId = 'g19') {
  if (!rig?.userData?.arms) return null;
  const handR = new THREE.Vector3(...FIRST_PERSON_HAND_R);
  const rot = new THREE.Euler(-.04, .06, 0);
  const grip = GRIP_LOCAL[weaponId] ?? GRIP_LOCAL.default;
  const support = SUPPORT_LOCAL[weaponId] ?? SUPPORT_LOCAL.default;
  let handL;
  if (weaponGroup) {
    weaponGroup.rotation.copy(rot);
    weaponGroup.position.copy(handR).sub(grip.clone().applyEuler(rot));
    handL = weaponGroup.position.clone().add(support.clone().applyEuler(rot));
    handL.z = Math.max(-.96, handL.z); // alcance do braço (barrett/sucata)
    handL.y = Math.min(-.17, handL.y);
  } else {
    handL = new THREE.Vector3(.13, -.23, -.68);
  }
  const { camoM, secM } = rig.userData.fpMats ?? {};
  for (const [key, side, target] of [['armR', 1, handR], ['armL', -1, handL]]) {
    const arm = rig.userData.arms[key];
    const hand = arm.userData.hand;
    hand.group.position.copy(target);
    hand.group.rotation.set(-.4, side * .18, side * -.22);
    for (const seg of arm.userData.segments ?? []) arm.remove(seg);
    arm.userData.segments = [];
    if (!camoM) continue;
    const shoulder = new THREE.Vector3(side * .36, -.36, -.04);
    const elbow = shoulder.clone().lerp(target, .48);
    elbow.x += side * .07; elbow.y -= .13; // cotovelo baixo/fora, anatomia de tiro
    const upper = fpSegment(.06, camoM, shoulder, elbow);
    const forearm = fpSegment(.052, camoM, elbow, target.clone().add(new THREE.Vector3(0, .01, .05)));
    const cuff = fpSegment(.056, secM, target.clone().add(new THREE.Vector3(0, .012, .09)),
      target.clone().add(new THREE.Vector3(0, .01, .045)));
    const elbowBall = ball(.058, camoM, elbow.x, elbow.y, elbow.z, 7, 5);
    upper.userData.tintable = true;
    elbowBall.userData.tintable = true;
    forearm.userData.tintable = true;
    arm.add(upper, forearm, cuff, elbowBall);
    arm.userData.segments = [upper, forearm, cuff, elbowBall];
  }
  return { handR, handL };
}

// ---------- loot no chão (Fase 6: pad hexagonal de raridade) ----------
export function createLootMesh(item) {
  const g = new THREE.Group();
  // ---- Fase 28 — tipos com FÁBRICA DEDICADA (assinatura Free Fire) ----
  if (item.kind === 'deathBox') {
    const db = createDeathBox({ seed: item.seed ?? 1, accent: item.accent ?? '#ffb52e', name: item.victimName ?? '' });
    db.position.y = 0;                 // fábrica já assenta no chão
    return db;
  }
  if (item.kind === 'supplyDrop') {
    const sd = createSupplyDrop({ seed: item.seed ?? 1 });
    sd.position.y = 0;
    return sd;
  }
  if (item.kind === 'helmet' || item.kind === 'vest' || item.kind === 'pack') {
    const gearColors = { vest: '#42d9de', helmet: '#a875ff', pack: '#7dd87d' };
    const color = gearColors[item.kind] ?? '#b7c2c7';
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(.42, .48, .05, 6),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .5, roughness: .5, transparent: true, opacity: .55 })
    );
    pad.position.y = .025;
    g.add(pad);
    const lv = Math.max(1, Math.min(4, item.level || 1));
    const gearMesh = buildGearMesh(item.kind, lv);
    gearMesh.position.y = .05;
    gearMesh.scale.setScalar(1.15);
    g.add(gearMesh);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(.03, .05, 2.0, 6, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .35, depthWrite: false })
    );
    beam.position.y = 1.0;
    g.add(beam);
    return g;
  }
  const rarityColors = { COMUM: '#b7c2c7', INCOMUM: '#42d9de', RARO: '#a875ff', LENDARIO: '#ffb52e', MITICA: '#ff2d78' };
  const color = rarityColors[item.rarity] ?? (item.kind === 'consumable' ? '#ff6b2c' : item.kind === 'armor' ? '#42d9de' : '#b7c2c7');
  // pad hexagonal emissivo sob o item
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(.42, .48, .05, 6),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .5, roughness: .5, transparent: true, opacity: .55 })
  );
  pad.position.y = .025;
  pad.receiveShadow = true;
  g.add(pad);
  if (item.kind === 'frag' || item.kind === 'gloo') {
    const frag = item.kind === 'frag';
    if (frag) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8),
        M('#3a4436', { rough: .5, metal: .6, extra: { emissive: '#ff6b2c', emissiveIntensity: .25 } }));
      mesh.position.y = .2;
      mesh.castShadow = true;
      g.add(mesh);
    } else {
      // Muro de Proteção no chão = mini pilha de sacos de areia (mesma
      // leitura do ícone item-muro.webp e do muro deployado, sem gelo/neon).
      const pile = createSandbagPile();
      g.add(pile);
      g.userData.sandbagCount = pile.count;
    }
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(.03, .05, 1.8, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: frag ? '#ff6b2c' : '#b3a76f', transparent: true, opacity: .35, depthWrite: false })
    );
    beam.position.y = .9;
    g.add(beam);
    return g;
  }
  // Fase 30 — ANEXO avulso no chão: módulo de rail ciano com selo emissivo
  // (leitura FF de "peça técnica" — beam mais curto que o de armas)
  if (item.kind === 'attachment') {
    const chipM = M('#20262e', { rough: .35, metal: .6, extra: { emissive: '#42d9de', emissiveIntensity: .55 } });
    const chip = box(.3, .12, .2, chipM, 0, .2, 0);
    chip.rotation.y = Math.PI / 4;
    chip.castShadow = true;
    chip.name = 'attachmentChip';
    const seal = box(.14, .045, .02, new THREE.MeshStandardMaterial({
      color: '#c8ff3d', emissive: '#c8ff3d', emissiveIntensity: 1.2, roughness: .4,
    }), 0, .2, -.145);
    seal.name = 'attachmentSeal';
    g.add(chip, seal);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(.03, .05, 1.6, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: '#42d9de', transparent: true, opacity: .32, depthWrite: false })
    );
    beam.position.y = .8;
    g.add(beam);
    return g;
  }
  const isWeapon = item.kind === 'weapon';
  const size = isWeapon ? .5 : .34;
  // Fase 26 — caixa de morte (death loot box): cubo chanfrado com fecho
  // EMISSIVO superior (verde/azul por raridade — leitura de loot raro a distância).
  const box_ = box(size, size, size, M(color, { rough: .5, metal: .5, extra: { emissive: color, emissiveIntensity: .22 } }));
  box_.position.y = size / 2 + .05;
  box_.rotation.y = Math.PI / 4;
  g.add(box_);
  const clasp = box(size * .34, .05, .08, new THREE.MeshStandardMaterial({
    color: '#dfe8ec', emissive: color, emissiveIntensity: 1.1, roughness: .3, metalness: .4
  }), 0, size + .09, 0);
  g.add(clasp);
  g.userData.clasp = clasp.material;
  // Fase 30 — arma com anexos de série: chips cianos na borda do pad
  // (contagem visual dos sockets equipados, leitura instantânea FF)
  const atts = Array.isArray(item.attachments) ? item.attachments.length : 0;
  if (isWeapon && atts > 0) {
    const chipM = new THREE.MeshStandardMaterial({
      color: '#42d9de', emissive: '#42d9de', emissiveIntensity: .9, roughness: .4,
    });
    for (let i = 0; i < Math.min(4, atts); i++) {
      const ang = (i / Math.min(4, atts)) * Math.PI * 2 + Math.PI / 4;
      const chip = box(.09, .045, .09, chipM, Math.cos(ang) * .32, .1, Math.sin(ang) * .32);
      chip.name = `attachChip${i}`;
      g.add(chip);
    }
    g.userData.attachChips = atts;
  }
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(.03, .05, 2.2, 6, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .35, depthWrite: false })
  );
  beam.position.y = 1.1;
  g.add(beam);
  return g;
}

// ---------- terminal ZEX ----------
export function createTerminalMesh() {
  const g = new THREE.Group();
  const base = box(1.1, .5, 1.1, M('#2a2d33', { metal: .6, rough: .5 }), 0, .25, 0);
  const pillar = box(.5, 1.5, .5, M('#1d2024', { metal: .7, rough: .4 }), 0, 1.2, 0);
  const screen = box(.56, .7, .08, new THREE.MeshStandardMaterial({
    color: '#0a1a12', emissive: '#39ff88', emissiveIntensity: 1.2, roughness: .3
  }), 0, 1.55, .22);
  screen.rotation.x = -.25;
  g.add(base, pillar, screen);
  g.userData.screen = screen;
  return g;
}

// ---------- Fase 4 — paraquedas ----------
export function createParachute(color = '#c8622e') {
  const g = new THREE.Group();
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color, roughness: .85, side: THREE.DoubleSide })
  );
  canopy.position.y = 2.55;
  canopy.castShadow = true;
  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(1.88, .08, 8, 32),
    new THREE.MeshStandardMaterial({ color: '#c8ff3d', emissive: '#c8ff3d', emissiveIntensity: .5, roughness: .5 })
  );
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 2.55;
  g.add(canopy, stripe);
  const cordM = new THREE.LineBasicMaterial({ color: '#1c1e22', transparent: true, opacity: .8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(Math.cos(a) * 1.7, 2.6, Math.sin(a) * 1.7),
      new THREE.Vector3(Math.cos(a) * .2, 1.85, Math.sin(a) * .2),
    ]);
    g.add(new THREE.Line(geo, cordM));
  }
  return g;
}

// ---------- Fase 4 — granada FRAG ----------
export function createFragMesh() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(.11, 10, 8),
    M('#3a4436', { rough: .55, metal: .55 })
  );
  body.castShadow = true;
  const lever = box(.03, .12, .03, M('#8a8f96', { metal: .8, rough: .35 }), 0, .09, .05);
  const pinLight = new THREE.Mesh(
    new THREE.SphereGeometry(.05, 6, 6),
    new THREE.MeshBasicMaterial({ color: '#ff3d52' })
  );
  g.add(body, lever, pinLight);
  g.userData.led = pinLight;
  return g;
}

// ---------- Muro de Proteção — pilha de sacos de areia ----------
// Cânone = imagem da Packbag (item-muro.webp), veredito Lucas 2026-12-29:
// "se o muro de areia puder ser igual o da imagem da Packbag... melhor rs...
// esse murinho Roblox não dá". A imagem NÃO é tijolinho: são sacos GRANDES
// e gordos (4 por fiada), pana oliva escura, barriga estufada, topo
// afundado pelo peso, pontas amarradas pinçadas, costura e rugas — pilha
// assentada e irregular, não grade. Envelope x[-2,2] y[0,3] (colisor
// intocado); a barriga vaza z[-0.38,0.38] como na imagem (saco estufa pra
// fora da fiada). 1 InstancedMesh (1 draw), 24 sacos em 6 fiadas sobrepostas.
const GLOO_W = 4, GLOO_H = 3, GLOO_D = .76; // espessura visual da pilha (barriga+rotação)
const SANDBAG = { w: 1.16, h: .64, d: .6, rows: 6, pitch: .5 };
// Multiplicadores oliva escuro sobre o mapa da pana (instanceColor
// multiplica mapa×cor×vertexColor: tons <1 afundam pro oliva da imagem,
// variação quente/fria entre sacos como na pilha fotografada).
const SANDBAG_TONES = [
  [.72, .78, .52], [.66, .72, .48], [.80, .84, .58],   // oliva escuro
  [.88, .86, .60], [.76, .80, .54], [.94, .90, .66],   // oliva gasto
];
const SANDBAG_TINT = [.92, .94, .84]; // tint do clone (updateHp escurece)
// Hash determinístico 0..1 (mesma pilha em todo cliente/reload, sem rng global)
const sandbagHash = (n) => { // splitmix32: descorrelaciona salts vizinhos
  let x = (n + 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad); x ^= x >>> 15;
  x = Math.imul(x, 0x735a2d97); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
};
// Saco esculpido, não almofada de caixa: RoundedBox de raio largo deformado
// por vértice — barriga estufa frente/trás, topo afunda no meio (peso da
// fiada de cima), base achata no assentamento, pontas pinçam (boca amarrada)
// com sulco de costura antes da ponta, rugas determinísticas quebram a
// superfície lisa. VertexColor carrega o sombreado da imagem: topo claro,
// barriga média, embaixo e costura escuros, sujeira em manchas.
function buildSandbagGeometry() {
  // Esfera deformada (não caixa): frente domada de saco cheio, pontas
  // pinçadas de boca amarrada, topo afundado, base assentada.
  const g = new THREE.SphereGeometry(.5, 22, 16);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) * 2, uy = pos.getY(i) * 2, uz = pos.getZ(i) * 2; // -1..1
    const ax = Math.abs(ux);
    // superelipse: miolo cheio e topo/base achatados de assentamento
    // (esfera pura lia limão com vão entre fiadas)
    const full = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    let x = full(ux, .88) * SANDBAG.w / 2;
    let y = full(uy, .62) * SANDBAG.h / 2;
    let z = full(uz, .78) * SANDBAG.d / 2;
    // pontas pinçadas: murcham rumo à boca amarrada, com orelhinha no fim
    const pinch = smooth(.35, 1, ax);
    y *= 1 - .3 * pinch;
    z *= 1 - .38 * pinch;
    x += Math.sign(ux) * .035 * smooth(.8, 1, ax); // orelha da amarração
    // topo afundado no meio (peso da fiada de cima) + base achatada
    if (uy > 0) y -= .055 * Math.max(0, 1 - ux * ux) * uy;
    if (uy < -.45) y = Math.max(y, -SANDBAG.h / 2 + .02 * (1 - ax) + .012 * Math.abs(uz));
    // sulco da costura antes da ponta
    const seam = Math.exp(-(((ax - .78) / .06) ** 2));
    z *= 1 - .2 * seam * Math.abs(uz);
    y *= 1 - .1 * seam;
    // rugas determinísticas, mais fortes perto das pontas
    const wrinkle = Math.sin(ux * 15 + uy * 7) * Math.sin(uy * 11 - ux * 5)
      + .6 * Math.sin(ux * 27 - uz * 8);
    const wAmp = .005 + .013 * pinch;
    z += Math.sign(z || 1) * wrinkle * wAmp * Math.abs(uz);
    y += wrinkle * wAmp * .6 * Math.abs(uy);
    pos.setXYZ(i, x, y, z);
    // sombreado da pana: luz no topo/barriga, sombra embaixo/costura/ponta
    const dirt = .9 + .1 * Math.sin(ux * 9.1 + uy * 5.3) * Math.sin(uz * 7.7 - ux * 3.9);
    let lum = (.62 + .5 * smooth(-1, 1, uy)) * dirt;
    lum *= 1 - .4 * seam * Math.abs(uz);
    lum *= 1 - .2 * pinch;
    lum *= .9 + .12 * Math.max(0, 1 - ux * ux) * Math.abs(uz);
    colors[i * 3] = lum; colors[i * 3 + 1] = lum * .99; colors[i * 3 + 2] = lum * .9;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
const sandbagGeo = () => geo('sandbag-sculpted-v3', buildSandbagGeometry);
let _lootSandbagMat = null;
function sandbagWallMaterial() {
  // Clone do material canônico da pana: updateHp escurece ESTE muro sem
  // tingir os sacos dos interiores (memo compartilhado intocado).
  const mat = sandbagMaterial().clone();
  mat.color.setRGB(...SANDBAG_TINT);
  mat.vertexColors = true; // sombreado esculpido do saco
  mat.roughness = .98;
  mat.emissive?.setRGB(0, 0, 0);
  if ('emissiveIntensity' in mat) mat.emissiveIntensity = 0;
  return mat;
}
// Mini pilha do loot = a imagem em miniatura: 3 fiadas de sacos gordos
// (4+3+2 desencontrados), mesma geometria/material do muro deployado.
function createSandbagPile() {
  _lootSandbagMat ??= sandbagWallMaterial();
  const spots = [
    [-.48, 0, .02], [-.16, 0, -.02], [.16, 0, .01], [.48, 0, -.01],
    [-.32, 1, -.01], [0, 1, .02], [.32, 1, 0],
    [-.16, 2, .01], [.16, 2, -.02],
  ];
  const im = new THREE.InstancedMesh(sandbagGeo(), _lootSandbagMat, spots.length);
  im.name = 'lootSandbags';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(.27, .27, .3), col = new THREE.Color();
  spots.forEach(([x, row, z], i) => {
    e.set((sandbagHash(i * 3 + 1) - .5) * .08, (sandbagHash(i * 3 + 2) - .5) * .22, (sandbagHash(i * 3 + 3) - .5) * .08);
    q.setFromEuler(e);
    pos.set(x, .03 + SANDBAG.h * .27 / 2 + row * .15, z);
    m4.compose(pos, q, scl);
    im.setMatrixAt(i, m4);
    const t = SANDBAG_TONES[i % SANDBAG_TONES.length];
    im.setColorAt(i, col.setRGB(t[0], t[1], t[2]));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = true; im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
}

export function createGlooMesh() {
  const g = new THREE.Group();
  g.name = 'muroProtecao';
  // Layout da imagem: 4 sacos gordos por fiada, desencontro sutil
  // alternado (fiada ímpar desloca ~1/8 de saco e as pontas encolhem um
  // fio p/ fechar no envelope) — pilha assentada, não grade de tijolo.
  const bags = [];
  for (let row = 0; row < SANDBAG.rows; row++) {
    const y = .32 + row * SANDBAG.pitch; // fiadas sobrepostas, sem vão
    const shift = row % 2 === 0 ? 0 : .13;
    const cells = [-1.5, -.5, .5, 1.5].map((x, ci) => ({
      x: x + shift,
      sx: row % 2 === 1 && (ci === 0 || ci === 3) ? .9 : 1,
    }));
    cells.forEach((cell, colIdx) => {
      const i = bags.length;
      const j = (salt) => sandbagHash(i * 7 + salt) - .5;
      // Jitter orgânico pequeno (saco nunca assenta milimétrico) + clamp
      // conservador ao envelope do colisor, já contando a rotação.
      const rx = j(1) * .1, ry = j(2) * .2, rz = j(3) * .14;
      const sx = cell.sx * (1 + j(4) * .09), sy = 1 + j(5) * .13, sz = 1 + j(6) * .14;
      const hw = (SANDBAG.w / 2 + .04) * sx, hh = SANDBAG.h * .47 * sy, hd = SANDBAG.d * sz / 2; // hh = extensão real (topo afundado)
      const ex = hw * Math.abs(Math.cos(ry) * Math.cos(rz)) + hh * Math.abs(Math.sin(rz)) + hd * Math.abs(Math.sin(ry));
      const ey = hh * Math.abs(Math.cos(rx) * Math.cos(rz)) + hw * Math.abs(Math.sin(rz)) + hd * Math.abs(Math.sin(rx));
      const ez = hd * Math.abs(Math.cos(rx) * Math.cos(ry)) + hw * Math.abs(Math.sin(ry)) + hh * Math.abs(Math.sin(rx));
      // margem p/ a composição Euler XYZ real nunca furar o envelope
      const mx = ex * 1.03 + .0015, my = ey * 1.03 + .0015, mz = ez * 1.03 + .0015;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      bags.push({
        row, colIdx, cols: cells.length,
        pos: new THREE.Vector3(
          clamp(cell.x + j(7) * .08, -GLOO_W / 2 + mx, GLOO_W / 2 - mx),
          clamp(y + j(0) * .05, my, GLOO_H - my),
          clamp(j(8) * .1, -GLOO_D / 2 + mz, GLOO_D / 2 - mz),
        ),
        euler: new THREE.Euler(rx, ry, rz),
        scale: new THREE.Vector3(sx, sy, sz),
        halfY: my,
      });
    });
  }

  const mat = sandbagWallMaterial();
  const im = new THREE.InstancedMesh(sandbagGeo(), mat, bags.length);
  im.name = 'muroSacosAreia';
  im.castShadow = true; im.receiveShadow = true;
  im.frustumCulled = false; // gameplay: nunca some por culling de instância
  const col = new THREE.Color();
  bags.forEach((bag, i) => {
    const t = SANDBAG_TONES[Math.floor(sandbagHash(i * 11 + 5) * SANDBAG_TONES.length) % SANDBAG_TONES.length];
    const lum = .92 + sandbagHash(i * 13 + 9) * .13;
    im.setColorAt(i, col.setRGB(t[0] * lum, t[1] * lum, t[2] * lum));
  });
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  g.add(im);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3();
  // Deploy: fiadas sobem assentando (count revela de baixo p/ cima; a fiada
  // da frente cresce e desce os últimos cm). k=1 = pilha final exata.
  const setDeploy = (k) => {
    const kk = Math.max(0, Math.min(1, Number.isFinite(k) ? k : 1));
    let visible = 0;
    bags.forEach((bag, i) => {
      const start = (bag.row / SANDBAG.rows) * .86 + (bag.colIdx / bag.cols) * .05;
      const p = Math.max(0, Math.min(1, (kk - start) / .09));
      if (p > 0) visible = i + 1;
      const grow = .55 + .45 * (1 - Math.pow(1 - p, 3));
      scl.copy(bag.scale).multiplyScalar(Math.max(p, 1e-4) < 1 ? grow : 1);
      pos.copy(bag.pos);
      pos.y = Math.min(bag.pos.y + (1 - p) * .07, GLOO_H - bag.halfY * scl.y / bag.scale.y);
      q.setFromEuler(bag.euler);
      m4.compose(pos, q, scl);
      im.setMatrixAt(i, m4);
    });
    im.count = kk >= 1 ? bags.length : visible;
    im.instanceMatrix.needsUpdate = true;
    g.userData.deployK = kk;
  };
  setDeploy(1);
  g.userData.sandbags = im;
  g.userData.bagCount = bags.length;
  g.userData.rows = SANDBAG.rows;
  g.userData.setDeploy = setDeploy;
  // Dano lê como pana suja/rasgada escurecendo — sem emissive, sem neon.
  g.userData.updateHp = (frac) => {
    const f = Math.max(0, Math.min(1, Number.isFinite(frac) ? frac : 1));
    const dark = .42 + .58 * f;
    mat.color.setRGB(SANDBAG_TINT[0] * dark, SANDBAG_TINT[1] * dark, SANDBAG_TINT[2] * dark);
    mat.roughness = .96 - .1 * (1 - f);
  };
  return g;
}
