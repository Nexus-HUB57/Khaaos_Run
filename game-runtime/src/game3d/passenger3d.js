// Khaaos Run — PASSAGEIRO DO ZU (gramática compartilhada trem + comboio).
//
// Upgrade visual aprovado pelo Lucas (2026-12-14): "o vagão ainda deixa a
// desejar, os avatares estão muito amadores, personagens de início de
// desenvolvimento 3D" — mantendo o Zu JOGÁVEL (sem vídeo de entrada; o
// evento do ring a bordo e o salto seguem gameplay).
//
// Causa do aspecto de boneco (demonstrada no código pré-frente):
//   • tronco = cilindro liso com material METÁLICO (metal .82, rough .34) —
//     um tubo brilhante pintado na cor do colete, sem colete, ombros, gola,
//     cinto ou equipamento;
//   • braços/mãos = cápsulas e esferas de pele nua; pernas = cápsulas
//     pretas sem cor de uniforme; pé = caixa lisa;
//   • a construção vivia DUPLICADA em trainRide3d.js e convoyRide3d.js.
//
// Esta gramática é ÚNICA para os dois transportes: geometrias FUNDIDAS
// (mergeGeometries) nos MESMOS coletores instanciados — zero draw call
// nova (teto de 147 do trem intacto) e zero escrita por frame além das
// matrizes que já existiam. Frente = −z (cânone heads3d): a placa do
// colete, o coldre e a viseira olham para −z; quem instancia gira a
// matriz pela face do lugar (lição do reteste 10-12: metade dos lugares
// andava com a viseira na nuca).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Paletas determinísticas por índice global do lugar (sem aleatoriedade:
// mesma seed/lugar → mesma cor, cliente e apresentação).
export const PASSENGER_VEST_COLORS = Object.freeze([0x4a6b8a, 0x6b4a4a, 0x506b4a, 0x5a4a6b, 0x6b5f4a, 0x44596b, 0x6b6b4a]);
// Tons de pele menos saturados de laranja (reteste 10-12: laranja + luz
// âmbar da cabine lia dourado no celular).
export const PASSENGER_SKIN_COLORS = Object.freeze([0xcb9266, 0x825636, 0xdcac82]);
// Uniforme (mangas/calça): tons militares dessaturados — a perna preta
// lisa lia como sombra, não como calça de operativo.
export const PASSENGER_UNIFORM_COLORS = Object.freeze([0x3d4436, 0x44483e, 0x3a3f4a, 0x4a4238, 0x39423c]);
export const PASSENGER_GLOVE_HEX = 0x23262b; // luva tática escura (mão não é bola de pele)
export const PASSENGER_BOOT_HEX = 0x1d1f23;  // bota de combate

function mat(color, { metal = 0.55, rough = 0.55 } = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough });
}

// Materiais do passageiro (base NEUTRA sempre — o instanceColor multiplica;
// com a cor da carcaça do mundo, o colete/pele seria tingido pelo tema,
// contrato F6). O tronco NÃO é mais metal: tecido/colete fosco.
export function passengerMaterials() {
  return {
    // colete/uniforme: fosco, base neutra clara p/ a cor do colete ler
    OPERATIVE: mat(0xa7aeb8, { metal: 0.06, rough: 0.86 }),
    // pele fosca: sem brilho especular da luz âmbar (metade da leitura
    // de "ouro" era o brilho liso sobre a cor quente — reteste 10-12)
    PEOPLE: mat(0xffffff, { metal: 0.02, rough: 0.92 }),
    // capacete/bota/pelve: escuro fosco (não tigela brilhante)
    DARK: mat(0x22262d, { metal: 0.28, rough: 0.72 }),
  };
}

// Nariz e queixo esculpidos no crânio (deslocamento gaussiano, mesma
// gramática do sculptSkullGeo de heads3d.js em miniatura): a esfera lisa
// não tinha PERFIL. Frente −z; esfera 12×10, r .15 (pins do reteste 10-12).
export function sculptPassengerHead(geo) {
  const pos = geo.attributes.position;
  const bumps = [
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
  return geo;
}

// Capacete militar fundido (gramática heads3d): casco + saia abaixo do
// equador (orelhas/nuca cobertas, rosto livre) + aba frontal + suporte
// NVG + trilhos laterais + viseira balística saliente + linha da boca.
export function buildPassengerHelmetGeo() {
  const geo = mergeGeometries([
    new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.SphereGeometry(0.166, 8, 2, 0, Math.PI, 1.35, 0.5),
    new THREE.BoxGeometry(0.24, 0.025, 0.08).translate(0, 0.075, -0.155),
    new THREE.BoxGeometry(0.05, 0.04, 0.035).translate(0, 0.125, -0.14),
    new THREE.BoxGeometry(0.03, 0.045, 0.12).translate(0.148, 0.06, 0),
    new THREE.BoxGeometry(0.03, 0.045, 0.12).translate(-0.148, 0.06, 0),
    new THREE.BoxGeometry(0.22, 0.075, 0.04).translate(0, 0.005, -0.175),
    new THREE.BoxGeometry(0.05, 0.008, 0.02).translate(0, -0.10, -0.122),
  ]);
  geo.scale(1, 1.18, 1.05); // mesma oval da cabeça (calota veste o crânio)
  return geo;
}

export function buildPassengerHeadGeo() {
  const geo = new THREE.SphereGeometry(0.15, 12, 10);
  sculptPassengerHead(geo); // nariz+queixo ANTES da ovalização
  geo.scale(1, 1.18, 1.05);
  return geo;
}

// Tronco de operativo FUNDIDO (fim do tubo metálico): peito V-taper +
// placa de colete balístico frontal com bolsos MOLLE + placa dorsal/
// mochila + ombreiras + gola alta + pescoço + cinto com fivela + coldre
// de pistola no quadril direito. Origem no centro do tronco (mesmo
// contrato de posição: FLOOR_Y + .65), frente −z. Uma só geometria, um
// só coletor, um só material — a cor do colete vem por instanceColor.
export function buildPassengerTorsoGeo() {
  const chest = new THREE.CylinderGeometry(0.30, 0.235, 0.68, 10);
  chest.scale(1, 1, 0.62); // elíptico: peito humano, não tubo redondo
  const parts = [
    chest,
    // placa balística frontal (colete) — saliente, levemente inclinada
    new THREE.BoxGeometry(0.36, 0.44, 0.09).rotateX(0.06).translate(0, 0.03, -0.175),
    // bolsos MOLLE do colete (3 fileiras — leitura de equipamento a 2 m)
    new THREE.BoxGeometry(0.30, 0.055, 0.035).translate(0, -0.10, -0.225),
    new THREE.BoxGeometry(0.30, 0.055, 0.035).translate(0, -0.175, -0.225),
    new THREE.BoxGeometry(0.30, 0.055, 0.035).translate(0, -0.25, -0.22),
    // placa dorsal / mochila de assalto
    new THREE.BoxGeometry(0.34, 0.46, 0.13).translate(0, 0.02, 0.185),
    new THREE.BoxGeometry(0.26, 0.16, 0.05).translate(0, -0.16, 0.26),
    // ombreiras (deltoides sob a manga — quebra o cilindro)
    new THREE.SphereGeometry(0.115, 7, 5).scale(1, 0.85, 1).translate(0.285, 0.27, 0),
    new THREE.SphereGeometry(0.115, 7, 5).scale(1, 0.85, 1).translate(-0.285, 0.27, 0),
    // gola alta + pescoço (a cabeça não flutua sobre o tubo)
    new THREE.CylinderGeometry(0.115, 0.14, 0.10, 8).translate(0, 0.36, 0),
    new THREE.CylinderGeometry(0.062, 0.07, 0.12, 6).translate(0, 0.42, 0),
    // cinto tático + fivela
    new THREE.CylinderGeometry(0.255, 0.26, 0.09, 10).scale(1, 1, 0.66).translate(0, -0.30, 0),
    new THREE.BoxGeometry(0.09, 0.06, 0.03).translate(0, -0.30, -0.175),
    // coldre no quadril direito + cabo da pistola
    new THREE.BoxGeometry(0.07, 0.20, 0.11).translate(0.27, -0.34, -0.02),
    new THREE.BoxGeometry(0.045, 0.09, 0.06).rotateX(-0.35).translate(0.27, -0.22, 0.015),
    // alças do colete sobre os ombros
    new THREE.BoxGeometry(0.09, 0.05, 0.34).translate(0.16, 0.345, 0),
    new THREE.BoxGeometry(0.09, 0.05, 0.34).translate(-0.16, 0.345, 0),
  ];
  return mergeGeometries(parts);
}

// Bota de combate fundida: cano + pé com biqueira + sola grossa.
// Frente −z (mesma convenção da anatomia sentada).
export function buildPassengerBootGeo() {
  return mergeGeometries([
    new THREE.BoxGeometry(0.11, 0.07, 0.24).translate(0, 0, -0.01), // pé
    new THREE.SphereGeometry(0.058, 6, 4).scale(0.95, 0.62, 1.1).translate(0, -0.005, -0.125), // biqueira
    new THREE.BoxGeometry(0.12, 0.035, 0.27).translate(0, -0.045, -0.015), // sola
    new THREE.CylinderGeometry(0.068, 0.075, 0.14, 6).translate(0, 0.075, 0.045), // cano da bota
  ]);
}

// Geometrias do passageiro sentado (contrato dos coletores de trem e
// comboio: mesmos nomes, mesmas contagens — só a gramática muda).
export function passengerGeometries() {
  const pelvis = new THREE.SphereGeometry(0.17, 10, 8);
  pelvis.scale(1.25, 0.85, 1.05); // quadril humano, não esfera
  return {
    torso: buildPassengerTorsoGeo(),
    head: buildPassengerHeadGeo(),
    helmet: buildPassengerHelmetGeo(),
    pelvis,
    thigh: new THREE.CapsuleGeometry(0.082, 0.2, 3, 8),
    shin: new THREE.CapsuleGeometry(0.062, 0.26, 3, 8),
    foot: buildPassengerBootGeo(),
    upperArm: new THREE.CapsuleGeometry(0.058, 0.17, 3, 8),
    forearm: new THREE.CapsuleGeometry(0.05, 0.15, 3, 8),
    hand: new THREE.SphereGeometry(0.05, 8, 6).scale(0.85, 1.1, 0.95), // luva, não bola
  };
}

// Cores por lugar (determinístico pelo índice global): colete, pele,
// uniforme e luva/bota fixos. Escreve nos coletores que existirem.
export function paintPassenger(bucket, g, color) {
  const seatHex = PASSENGER_VEST_COLORS[g % PASSENGER_VEST_COLORS.length];
  const skinHex = PASSENGER_SKIN_COLORS[g % PASSENGER_SKIN_COLORS.length];
  const uniformHex = PASSENGER_UNIFORM_COLORS[g % PASSENGER_UNIFORM_COLORS.length];
  bucket.torso?.setColorAt(g, color.setHex(seatHex));
  bucket.head?.setColorAt(g, color.setHex(skinHex));
  for (const i of [0, 1]) {
    bucket.upperArm?.setColorAt(g * 2 + i, color.setHex(uniformHex)); // manga do uniforme
    bucket.forearm?.setColorAt(g * 2 + i, color.setHex(skinHex));
    bucket.hand?.setColorAt(g * 2 + i, color.setHex(PASSENGER_GLOVE_HEX));
    bucket.thigh?.setColorAt(g * 2 + i, color.setHex(uniformHex)); // calça do uniforme
    bucket.shin?.setColorAt(g * 2 + i, color.setHex(uniformHex));
    bucket.foot?.setColorAt(g * 2 + i, color.setHex(PASSENGER_BOOT_HEX));
  }
  bucket.pelvis?.setColorAt(g, color.setHex(uniformHex));
  return { seatHex, skinHex, uniformHex };
}

export function passengerColorsNeedUpdate(bucket) {
  for (const name of ['torso', 'head', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'pelvis']) {
    if (bucket[name]?.instanceColor) bucket[name].instanceColor.needsUpdate = true;
  }
}
