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
  // P1.1 — lugares herói (0..9) pintam nos coletores herói, mesmo índice
  // global; os de fundo seguem exatamente como antes.
  const paint = (part, hex, side = null) => {
    const [im, index] = passengerPartTarget(bucket, part, g, side);
    im?.setColorAt(index, color.setHex(hex));
  };
  paint('torso', seatHex);
  paint('head', skinHex);
  for (const i of [0, 1]) {
    paint('upperArm', uniformHex, i); // manga do uniforme
    paint('forearm', skinHex, i);
    paint('hand', PASSENGER_GLOVE_HEX, i);
    paint('thigh', uniformHex, i); // calça do uniforme
    paint('shin', uniformHex, i);
    paint('foot', PASSENGER_BOOT_HEX, i);
  }
  paint('pelvis', uniformHex);
  return { seatHex, skinHex, uniformHex };
}

export function passengerColorsNeedUpdate(bucket) {
  for (const name of ['torso', 'head', 'upperArm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'pelvis']) {
    if (bucket[name]?.instanceColor) bucket[name].instanceColor.needsUpdate = true;
    const hero = bucket[heroCollectorName(name)];
    if (hero?.instanceColor) hero.instanceColor.needsUpdate = true;
  }
}

// ================= P1.1 — TIER HERÓI (vagão da câmera) =================
//
// Diagnóstico (2026-12-16, observação CIGKV manhã/tarde): mesmo depois do
// upgrade de 14/12 o passageiro lia "Roblox" porque (1) a silhueta é de
// primitivas de baixa segmentação (tronco 10 seg, cabeça 12×10, membros
// cápsula 8 lados) — o contorno manda na leitura e o contorno é poligonal;
// (2) cor chapada (instanceColor sobre material liso, sem textura/AO) — a
// luz âmbar da cabine não encontra volume para sombrear; (3) fidelidade
// única para os 100 lugares — quem está a 1,5 m da câmera tem o mesmo
// orçamento de quem ninguém vê; (4) no RES 55% do tier LOW o detalhe fino
// some e sobra a silhueta blocada.
//
// Rota: gramática procedural v2 SÓ nos 10 lugares do vagão da câmera
// (índices globais 0..9; no comboio, os 10 primeiros lugares do caminhão
// líder, próximos à câmera dele). Os outros 90 lugares seguem na
// gramática de fundo, intocados. Sem GLB no trem (4,4–5,7 MB/avatar
// quebraria o instanciamento e o teto de 147 draw calls).
//
// Orçamentos duros (pinados em test/p11-passageiro-heroi.test.js):
//   • trem ≤ 147 draw calls no total (os 10 coletores herói são
//     compensados fundindo peças estáticas da locomotiva — trainRide3d.js);
//   • ≤ 2.500 tris por passageiro herói CONTANDO os membros pares
//     (a gramática de fundo soma 3.012: cápsula capSegments=3 desperdiça
//     triângulo em anel de calota que ninguém vê; a herói gasta em lados
//     radiais — silhueta — e economiza na calota);
//   • zero download novo (textura procedural gerada em runtime);
//   • zero escrita por frame além das matrizes que já existiam (mesmas
//     poses/coletores por parte; a respiração escreve as mesmas matrizes,
//     só muda o coletor de destino nos lugares herói).
export const PASSENGER_HERO_SEATS = 10;
export const PASSENGER_PARTS = Object.freeze([
  'torso', 'head', 'helmet', 'pelvis', 'thigh', 'shin', 'foot',
  'upperArm', 'forearm', 'hand',
]);
const PASSENGER_PAIRED = new Set(['thigh', 'shin', 'foot', 'upperArm', 'forearm', 'hand']);

export function isHeroPassengerSeat(g) {
  return Number.isInteger(g) && g >= 0 && g < PASSENGER_HERO_SEATS;
}

export function heroCollectorName(part) {
  return `hero${part[0].toUpperCase()}${part.slice(1)}`;
}

// Destino de escrita de uma parte: [InstancedMesh, índice]. Lugares herói
// escrevem nos coletores herói com o MESMO índice global (0..9; membros
// pares 0..19) — a respiração/anatomia não muda uma linha de matemática.
export function passengerPartTarget(bucket, part, g, side = null) {
  const im = isHeroPassengerSeat(g) ? bucket[heroCollectorName(part)] : bucket[part];
  const index = PASSENGER_PAIRED.has(part) ? g * 2 + (side ?? 0) : g;
  return [im, index];
}

// ---- textura procedural (sem download, determinística) ----
// Pixels gerados por PRNG de semente fixa; no browser viram CanvasTexture
// (mesma família de textures3d.js), em headless viram DataTexture com os
// MESMOS pixels — o teste mede o que o jogador vê, sem stub de canvas.
function heroTexturePixels(kind, size = 128) {
  let seed = kind === 'fabric' ? 0x50313131 : kind === 'skin' ? 0x50313132 : 0x50313133;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let v;
      if (kind === 'fabric') {
        // trama de tecido: fio alternado 2px + costura horizontal a cada
        // 32px (lê como MOLLE/costura do colete mesmo borrado no RES 55%)
        const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? 0.94 : 1.0;
        const stitch = y % 32 < 2 ? 0.72 : 1.0;
        const seam = x % 64 < 2 ? 0.85 : 1.0;
        v = 235 * weave * stitch * seam + (rnd() - 0.5) * 14;
      } else if (kind === 'skin') {
        // pele: moteado fino de baixa frequência + sombreamento vertical
        // suave (a instanceColor de pele multiplica — base quase branca)
        const mottle = Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2.1) * 5
          + Math.sin(y * 0.41 + x * 0.07) * 4;
        v = 244 + mottle + (rnd() - 0.5) * 7 - (y / size) * 10;
      } else {
        // escuro gasto (capacete): arranhão fino + poeira nos vincos
        const scratch = rnd() > 0.997 ? 46 : 0;
        v = 225 + (rnd() - 0.5) * 22 + scratch - (y % 48 < 3 ? 26 : 0);
      }
      const c = Math.max(0, Math.min(255, Math.round(v)));
      data[i] = data[i + 1] = data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  return { data, size };
}

function heroTexture(kind, repeat) {
  const { data, size } = heroTexturePixels(kind);
  let tex;
  if (typeof document !== 'undefined' && document.createElement) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    img.data.set(data);
    ctx.putImageData(img, 0, 0);
    tex = new THREE.CanvasTexture(canvas);
  } else {
    tex = new THREE.DataTexture(data, size, size);
  }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// AO falso assado em vertex color: face virada para baixo e base da peça
// escurecem (vincos de pescoço/axila/dobra leem volume sob a luz âmbar).
// instanceColor continua multiplicando por cima — cor por lugar intacta.
export function bakePassengerAO(geo, { strength = 0.34 } = {}) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const spanY = Math.max(1e-6, max.y - min.y);
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ny = nor ? nor.getY(i) : 0;
    const downFace = Math.max(0, -ny); // underside: sombra de contato
    const low = 1 - (pos.getY(i) - min.y) / spanY; // base da peça
    const ao = 1 - strength * Math.min(1, downFace * 0.85 + low * low * 0.45);
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function heroPassengerMaterials() {
  const base = passengerMaterials();
  for (const m of Object.values(base)) m.vertexColors = true;
  base.OPERATIVE.map = heroTexture('fabric', 3);
  base.PEOPLE.map = heroTexture('skin', 1);
  base.DARK.map = heroTexture('dark', 2);
  return base;
}

// Tronco herói: mesma pose/envelope do fundo, silhueta lisa (peito 18
// seg), placa com chanfro de leitura (borda superior inclinada), bolsos
// verticais além das fileiras MOLLE, ombreiras mais redondas.
export function buildHeroPassengerTorsoGeo() {
  const chest = new THREE.CylinderGeometry(0.30, 0.235, 0.68, 16);
  chest.scale(1, 1, 0.62);
  const parts = [
    chest,
    new THREE.BoxGeometry(0.36, 0.44, 0.09).rotateX(0.06).translate(0, 0.03, -0.175),
    new THREE.BoxGeometry(0.30, 0.055, 0.035).translate(0, -0.10, -0.225),
    new THREE.BoxGeometry(0.30, 0.055, 0.035).translate(0, -0.175, -0.225),
    // bolsos verticais sobre a placa (equipamento legível a 2 m)
    new THREE.BoxGeometry(0.085, 0.20, 0.045).translate(0.10, 0.10, -0.225),
    new THREE.BoxGeometry(0.085, 0.20, 0.045).translate(-0.10, 0.10, -0.225),
    new THREE.BoxGeometry(0.34, 0.46, 0.13).translate(0, 0.02, 0.185),
    new THREE.BoxGeometry(0.26, 0.16, 0.05).translate(0, -0.16, 0.26),
    new THREE.SphereGeometry(0.115, 7, 5).scale(1, 0.85, 1).translate(0.285, 0.27, 0),
    new THREE.SphereGeometry(0.115, 7, 5).scale(1, 0.85, 1).translate(-0.285, 0.27, 0),
    new THREE.CylinderGeometry(0.07, 0.145, 0.22, 14).translate(0, 0.40, 0), // gola+pescoço fundidos
    new THREE.CylinderGeometry(0.255, 0.26, 0.09, 16).scale(1, 1, 0.66).translate(0, -0.30, 0),
    new THREE.BoxGeometry(0.07, 0.20, 0.11).translate(0.27, -0.34, -0.02),
    new THREE.BoxGeometry(0.045, 0.09, 0.06).rotateX(-0.35).translate(0.27, -0.22, 0.015),
  ];
  return bakePassengerAO(mergeGeometries(parts));
}

export function buildHeroPassengerHeadGeo() {
  const geo = new THREE.SphereGeometry(0.15, 16, 11);
  sculptPassengerHead(geo);
  geo.scale(1, 1.18, 1.05);
  return bakePassengerAO(geo, { strength: 0.26 });
}

// Capacete herói + rosto legível a 2 m no RES 55%: viseira maior, sombra
// de olho (caixa escura saliente sob a viseira), sobrancelha e boca com
// contraste/escala maiores que os do fundo — detalhe fino some no LOW,
// então o rosto herói é desenhado em traço grosso de propósito.
export function buildHeroPassengerHelmetGeo() {
  const geo = mergeGeometries([
    new THREE.SphereGeometry(0.165, 15, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.SphereGeometry(0.166, 9, 2, 0, Math.PI, 1.35, 0.5),
    new THREE.BoxGeometry(0.25, 0.028, 0.09).translate(0, 0.078, -0.158),
    new THREE.BoxGeometry(0.055, 0.045, 0.04).translate(0, 0.13, -0.145),
    new THREE.BoxGeometry(0.032, 0.05, 0.13).translate(0.15, 0.06, 0),
    new THREE.BoxGeometry(0.032, 0.05, 0.13).translate(-0.15, 0.06, 0),
    new THREE.BoxGeometry(0.23, 0.07, 0.045).translate(0, 0.035, -0.178), // viseira (acima dos olhos)
    new THREE.BoxGeometry(0.17, 0.04, 0.035).translate(0, -0.038, -0.155), // sombra dos olhos
    new THREE.BoxGeometry(0.19, 0.018, 0.03).translate(0, -0.008, -0.16), // sobrancelha
    new THREE.BoxGeometry(0.07, 0.014, 0.025).translate(0, -0.105, -0.126), // boca
  ]);
  geo.scale(1, 1.18, 1.05);
  return bakePassengerAO(geo, { strength: 0.3 });
}

export function buildHeroPassengerBootGeo() {
  return bakePassengerAO(mergeGeometries([
    new THREE.BoxGeometry(0.11, 0.07, 0.24).translate(0, 0, -0.01),
    new THREE.SphereGeometry(0.058, 8, 5).scale(0.95, 0.62, 1.1).translate(0, -0.005, -0.125),
    new THREE.BoxGeometry(0.12, 0.035, 0.27).translate(0, -0.045, -0.015),
    new THREE.CylinderGeometry(0.068, 0.075, 0.14, 10).translate(0, 0.075, 0.045),
  ]));
}

// Geometrias herói (mesmos nomes/poses do fundo). Membros: cápsula de
// 10–12 lados radiais e 1 anel de calota — silhueta lisa onde o olho está,
// sem pagar anel de calota que a junta/bota/luva escondem.
export function heroPassengerGeometries() {
  const pelvis = new THREE.SphereGeometry(0.17, 10, 7);
  pelvis.scale(1.25, 0.85, 1.05);
  const limb = (r, len, radial = 12) => bakePassengerAO(new THREE.CapsuleGeometry(r, len, 1, radial));
  return {
    torso: buildHeroPassengerTorsoGeo(),
    head: buildHeroPassengerHeadGeo(),
    helmet: buildHeroPassengerHelmetGeo(),
    pelvis: bakePassengerAO(pelvis),
    thigh: limb(0.082, 0.2),
    shin: limb(0.062, 0.26, 11),
    foot: buildHeroPassengerBootGeo(),
    upperArm: limb(0.058, 0.17, 11),
    forearm: limb(0.05, 0.15, 10),
    hand: bakePassengerAO(new THREE.SphereGeometry(0.05, 8, 6).scale(0.85, 1.1, 0.95)),
  };
}

export function passengerTriCount(geometries) {
  let total = 0;
  for (const part of PASSENGER_PARTS) {
    const geo = geometries[part];
    const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    total += tris * (PASSENGER_PAIRED.has(part) ? 2 : 1);
  }
  return total;
}

// Cria os 10 coletores herói no bucket (put = mesmo contrato dos dois
// transportes). Capacidade: 10 lugares, 20 por membro par.
export function addHeroPassengerCollectors(bucket, put) {
  const geo = heroPassengerGeometries();
  const mats = heroPassengerMaterials();
  const materialFor = {
    torso: mats.OPERATIVE, head: mats.PEOPLE, helmet: mats.DARK,
  };
  for (const part of PASSENGER_PARTS) {
    const count = PASSENGER_HERO_SEATS * (PASSENGER_PAIRED.has(part) ? 2 : 1);
    put(heroCollectorName(part), count, geo[part], materialFor[part] ?? mats.PEOPLE);
  }
  return bucket;
}
