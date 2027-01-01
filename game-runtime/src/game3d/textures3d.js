// Khaaos Run — Texturas procedurais (canvas) para materiais PBR sem assets externos.
import * as THREE from 'three';
import {
  buildMicroDetailMaps, SURFACE_ENV_INTENSITY, derivedRoughness,
  compensatedTint, applyMacroBreakup, applySectorGround, applyPriadusSectorGround,
} from './materials3d.js'; // F41 poros · B2 env/roughness/tint/macro · A1/A2 chão por setor
import { drawKrOfficialEmblem, markKrOfficialEmblem, onKrOfficialEmblemReady } from './krEmblemOfficial.js';

// PRNG estável: a aparência procedural não pode mudar a cada reload ou entre
// clientes. O estado é privado ao módulo e não participa da simulação/gameplay.
let textureSeed = 0x4b52554e;

// Anisotropia por tier de qualidade (orçamento low-end): o cap é definido
// pelo main3d a partir do tier + teto real da GPU (getMaxAnisotropy) ANTES
// de construir a cena. Default 8 = comportamento histórico (F41) p/ testes
// e consumidores que não configuram. Texturas já criadas não são refeitas
// numa troca de tier em runtime — o cap vale p/ as próximas.
let anisotropyCap = 8;
export function setTextureAnisotropy(value) {
  const v = Math.round(Number(value));
  anisotropyCap = Number.isFinite(v) ? Math.min(16, Math.max(1, v)) : 8;
  return anisotropyCap;
}
export function textureAnisotropy() { return anisotropyCap; }
function random() {
  textureSeed = (textureSeed * 1664525 + 1013904223) >>> 0;
  return textureSeed / 0x100000000;
}

function canvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}
function noise(ctx, size, amount = 0.12, alpha = 0.5, tileable = false) {
  const img = ctx.getImageData(0, 0, size, size), d = img.data;
  const firstRow = tileable ? new Float64Array(size) : null;
  const firstColumn = tileable ? new Float64Array(size) : null;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let n = (random() - 0.5) * amount * 255;
      if (tileable) {
        if (y === 0 && x < size - 1) firstRow[x] = n;
        if (x === 0 && y < size - 1) firstColumn[y] = n;
        if (x === size - 1) n = firstColumn[y === size - 1 ? 0 : y];
        if (y === size - 1) n = firstRow[x === size - 1 ? 0 : x];
      }
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
  }
  ctx.putImageData(img, 0, 0);
}
function tex(c, { repeat = 1, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // repeat pode ser [x,y]: parede envelhecida usa [x,1] p/ musgo morar na
  // base e escorrido nascer no topo sem o tile repetir na vertical
  if (Array.isArray(repeat)) t.repeat.set(repeat[0], repeat[1]);
  else t.repeat.set(repeat, repeat);
  // F41 — anisotropia do tier: chão/asfalto/fachadas em ângulo raso (TPS a
  // correr) nítidos até o horizonte; no low o cap cai p/ 2 (banda mobile).
  t.anisotropy = anisotropyCap;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// PBR estático de fauna/flora: as texturas são compartilhadas por espécie e
// só são carregadas no browser. Node continua headless-safe (mapas null).
const _staticTextureCache = new Map();
const _priadusMaterialCache = new Map();
function staticImageTexture(url, { srgb = false, repeat = 1, rotation = 0 } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined'
    || typeof document.createElementNS !== 'function') return null;
  const repeatKey = Array.isArray(repeat) ? repeat.join(',') : repeat;
  const key = `${url}|${repeatKey}|${srgb}|${rotation}`;
  if (_staticTextureCache.has(key)) return _staticTextureCache.get(key);
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (Array.isArray(repeat)) t.repeat.set(repeat[0], repeat[1]);
  else t.repeat.set(repeat, repeat);
  t.anisotropy = anisotropyCap;
  if (rotation) {
    t.center.set(.5, .5);
    t.rotation = rotation;
  }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  _staticTextureCache.set(key, t);
  return t;
}

/** Shared high-detail Priadus materials; base color is sRGB, data maps linear. */
export function priadusPbrMaterial(kind, { roughness, normalScale } = {}) {
  const presets = {
    'pitcher-leaf': { roughness: .84, normalScale: .34 },
    'crocodile-scales': { roughness: .91, normalScale: .48 },
  };
  const preset = presets[kind];
  if (!preset) throw new Error(`Unknown Priadus PBR surface: ${kind}`);
  const r = roughness ?? preset.roughness;
  const n = normalScale ?? preset.normalScale;
  const key = `${kind}:${r}:${n}`;
  if (_priadusMaterialCache.has(key)) return _priadusMaterialCache.get(key);
  const base = `/assets/textures/priadus/${kind}`;
  // As fileiras de escamas correm ao longo do dorso (eixo V da malha).
  const rotation = kind === 'crocodile-scales' ? Math.PI / 2 : 0;
  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: staticImageTexture(`${base}-albedo.jpg`, { srgb: true, rotation }),
    normalMap: staticImageTexture(`${base}-normal.png`, { rotation }),
    roughnessMap: staticImageTexture(`${base}-roughness.png`, { rotation }),
    roughness: r,
    normalScale: new THREE.Vector2(n, n),
    envMapIntensity: SURFACE_ENV_INTENSITY,
  });
  material.name = `Priadus ${kind} PBR`;
  material.userData.pbrAsset = kind;
  material.userData.pbrMaps = Object.freeze({
    albedo: `${base}-albedo.jpg`, normal: `${base}-normal.png`, roughness: `${base}-roughness.png`,
  });
  _priadusMaterialCache.set(key, material);
  return material;
}

// Fase 4 — normal map procedural: deriva de altura por Sobel sobre o canvas de cor.
// Converte a luminância em relevo (paredes/costelas/ferrugem ganham profundidade real
// sob a luz do sol). Custo único por material (256²) — barato e sem assets externos.
function normalMapFromCanvas(srcCanvas, { strength = 1.6 } = {}) {
  const size = srcCanvas.width;
  const sctx = srcCanvas.getContext('2d');
  const src = sctx.getImageData(0, 0, size, size).data;
  const lum = (i) => (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const octx = out.getContext('2d');
  const img = octx.createImageData(size, size);
  const at = (x, y) => lum((((y + size) % size) * size + ((x + size) % size)) * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1))
        - (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1));
      const dy = (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1))
        - (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1));
      let nx = dx * strength, ny = dy * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const o = (y * size + x) * 4;
      img.data[o] = (nx * .5 + .5) * 255;
      img.data[o + 1] = (ny * .5 + .5) * 255;
      img.data[o + 2] = (nz * .5 + .5) * 255;
      img.data[o + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropyCap; // F41 — normal maps acompanham a nitidez do color map
  return t;
}

// Material PBR de uma passada: cor + normal derivada da própria textura.
// `repeat` aplica-se igualmente a map e normalMap para o relevo bater com a cor.
function pbr(c, { repeat = 1, rough = .9, metal = 0, strength = 1.6, extra = {}, roughVar = 0 } = {}) {
  const map = tex(c, { repeat });
  const normal = normalMapFromCanvas(c, { strength });
  if (Array.isArray(repeat)) normal.repeat.set(repeat[0], repeat[1]);
  else normal.repeat.set(repeat, repeat);
  // B2 — envMapIntensity UNIFICADO (construções×chão×vias): antes famílias
  // weathered/chão ficavam no default 1,0 do three e concreto/metal/vias em
  // 0,42 — o IBL lavava metade da cena e a outra metade lia plástico.
  const mat = new THREE.MeshStandardMaterial({
    map, normalMap: normal, roughness: rough, metalness: metal,
    envMapIntensity: SURFACE_ENV_INTENSITY, ...extra,
  });
  // B2 — roughness DERIVADA do albedo (64², ~22 KB c/ mips): fim da
  // roughness constante nas superfícies construídas. 64² basta: variação
  // de roughness é baixa frequência e o bilinear suaviza; o orçamento low
  // (≤48 MB) não paga 256² por variante.
  if (roughVar > 0) {
    mat.roughnessMap = derivedRoughnessMap(c, roughVar);
    if (Array.isArray(repeat)) mat.roughnessMap.repeat.set(repeat[0], repeat[1]);
    else mat.roughnessMap.repeat.set(repeat, repeat);
  }
  return mat;
}

// RoughnessMap derivada do canvas de cor, amostrada p/ 64² (média 4×4 do
// bloco — sem drawImage, compatível com stubs de canvas dos testes).
function derivedRoughnessMap(srcCanvas, amount = .38) {
  const size = srcCanvas.width, out = 64, step = Math.max(1, Math.floor(size / out));
  const src = srcCanvas.getContext('2d').getImageData(0, 0, size, size).data;
  const c = document.createElement('canvas');
  c.width = c.height = out;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(out, out);
  for (let y = 0; y < out; y++) {
    for (let x = 0; x < out; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let dy = 0; dy < step; dy += Math.max(1, step >> 1)) {
        for (let dx = 0; dx < step; dx += Math.max(1, step >> 1)) {
          const i = ((y * step + dy) * size + (x * step + dx)) * 4;
          r += src[i]; g += src[i + 1]; b += src[i + 2]; n++;
        }
      }
      const v = derivedRoughness(r / n, g / n, b / n, { amount }) * 255;
      const o = (y * out + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropyCap;
  return t;
}

// ---- concreto ----
function concreteCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#8d8a84'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${60 + random() * 60},${58 + random() * 58},${54 + random() * 55},.18)`;
    x.beginPath(); x.arc(random() * 256, random() * 256, random() * 7, 0, 7); x.fill();
  }
  // rachaduras
  x.strokeStyle = 'rgba(40,38,36,.35)'; x.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    x.beginPath();
    let px = random() * 256, py = random() * 256;
    x.moveTo(px, py);
    for (let s = 0; s < 8; s++) { px += (random() - .5) * 60; py += (random() - .5) * 60; x.lineTo(px, py); }
    x.stroke();
  }
  // juntas de placas
  x.strokeStyle = 'rgba(35,33,32,.5)'; x.lineWidth = 3;
  x.strokeRect(0, 0, 256, 256);
  noise(x, 256, 0.1);
  return c;
}
export function concreteTexture(repeat = 2) { return tex(concreteCanvas(), { repeat }); }
export function concreteMaterial(repeat = 2) { return pbr(concreteCanvas(), { repeat, rough: .9, strength: 2.0, roughVar: .34 }); }

// ---- parede de cidade fantasma (veredito 2026-12-14) ----
// "Textura das estruturas ainda amador e sem vida, muito artificial."
// Causa: o concreto genérico tem manchas de alfa .18 em escala de tile
// esticado pela fachada inteira (UV 0..1 da caixa, repeat fixo) — a
// 55% de resolução no Low, some tudo e sobra cor chapada. Esta parede
// nasce em ESCALA GRANDE e contraste alto: placas de reboco, reboco
// caído expondo tijolo, rachaduras grossas, escorrimento de ferrugem e
// musgo, sujeira subindo da base. Combinada com UV em metros reais
// (scaleBoxUVs), o detalhe tem o mesmo tamanho em qualquer prédio.
export const GHOST_WALL_TILE_M = 6; // 1 tile da textura = 6 m de parede
function ghostWallCanvas(base = '#8d8578') {
  const S = 512;
  const [c, x] = canvas(S);
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  // placas de reboco em tons vizinhos (variação de grande escala)
  for (let i = 0; i < 26; i++) {
    const tone = random();
    x.fillStyle = tone < .5 ? 'rgba(52,48,42,.28)' : 'rgba(214,206,188,.22)';
    x.fillRect(random() * S, random() * S, 90 + random() * 220, 70 + random() * 180);
  }
  // reboco caído: manchas irregulares de tijolo aparente
  for (let i = 0; i < 14; i++) {
    const cx = random() * S, cy = random() * S, r = 26 + random() * 64;
    x.fillStyle = 'rgba(122,66,44,.92)';
    x.beginPath();
    for (let a = 0; a <= 7; a++) {
      const ang = (a / 7) * Math.PI * 2, rr = r * (.55 + random() * .6);
      const px = cx + Math.cos(ang) * rr, py = cy + Math.sin(ang) * rr * .8;
      if (a === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.fill();
    // fiadas de tijolo dentro da mancha
    x.strokeStyle = 'rgba(58,32,22,.65)'; x.lineWidth = 3;
    for (let yy = cy - r; yy < cy + r; yy += 16) {
      x.beginPath(); x.moveTo(cx - r, yy); x.lineTo(cx + r, yy); x.stroke();
    }
    x.strokeStyle = 'rgba(40,34,28,.8)'; x.lineWidth = 5;
    x.beginPath(); x.arc(cx, cy, r * .92, 0, 7); x.stroke();
  }
  // escorrimento vertical: ferrugem e musgo descendo da laje/janela
  for (let i = 0; i < 34; i++) {
    const sx = random() * S, sy = random() * S * .55, len = 90 + random() * 300, wdt = 5 + random() * 22;
    const g = x.createLinearGradient(0, sy, 0, sy + len);
    const rust = random() < .55;
    g.addColorStop(0, rust ? 'rgba(110,54,26,.62)' : 'rgba(52,84,38,.58)');
    g.addColorStop(1, 'rgba(40,36,30,0)');
    x.fillStyle = g; x.fillRect(sx, sy, wdt, len);
  }
  // rachaduras grossas ramificadas
  x.strokeStyle = 'rgba(28,25,22,.85)';
  for (let i = 0; i < 12; i++) {
    x.lineWidth = 2.5 + random() * 2.5;
    x.beginPath();
    let px = random() * S, py = random() * S * .4;
    x.moveTo(px, py);
    for (let s = 0; s < 7; s++) { px += (random() - .5) * 90; py += 30 + random() * 60; x.lineTo(px, py); }
    x.stroke();
  }
  // REALISMO 3D (2026-12-14): a grade regular de juntas lia
  // "quadriculado/sem harmonia" no G100. Juntas agora são irregulares e
  // raras (placa real não é papel quadriculado) e a leitura estrutural
  // vem de faixas de pavimento suaves — harmonia, não grade.
  x.strokeStyle = 'rgba(34,31,28,.34)'; x.lineWidth = 3;
  for (const jy of [.31, .58, .84]) {
    x.beginPath(); x.moveTo(0, S * jy); x.lineTo(S, S * (jy + (random() - .5) * .03)); x.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const jx = S * (.18 + random() * .68);
    x.beginPath(); x.moveTo(jx, S * random() * .3); x.lineTo(jx + (random() - .5) * 26, S * (.55 + random() * .45)); x.stroke();
  }
  for (const by of [.3, .57, .83]) {
    const g = x.createLinearGradient(0, S * by, 0, S * by + 34);
    g.addColorStop(0, 'rgba(30,28,24,.30)'); g.addColorStop(1, 'rgba(30,28,24,0)');
    x.fillStyle = g; x.fillRect(0, S * by, S, 34);
  }
  // sujeira e musgo subindo da base (o chão tomando a parede)
  const baseG = x.createLinearGradient(0, S, 0, S * .62);
  baseG.addColorStop(0, 'rgba(38,44,30,.78)');
  baseG.addColorStop(.55, 'rgba(52,58,40,.34)');
  baseG.addColorStop(1, 'rgba(52,58,40,0)');
  x.fillStyle = baseG; x.fillRect(0, S * .62, S, S * .38);
  for (let i = 0; i < 160; i++) {
    x.fillStyle = `rgba(62,96,44,${.25 + random() * .4})`;
    x.beginPath(); x.arc(random() * S, S - random() * S * .3, 4 + random() * 18, 0, 7); x.fill();
  }
  noise(x, S, 0.13);
  return c;
}
// ---- carcaça de veículo (veredito Lucas 2026-12-14) ----
// "Carros que parecem da década de 60... quero carros velhos apodrecidos
// e não estes carrinhos de brinquedo." A pintura era lisa, brilhante e
// saturada, com farol aceso — brinquedo. Esta textura é o apodrecimento
// sobre a cor da instância (multiplica): ferrugem comendo a lataria,
// musgo nas bordas, poeira, riscos e amassados em relevo (normal).
function wreckPaintCanvas() {
  const S = 512;
  const [c, x] = canvas(S);
  x.fillStyle = '#b8b4ac'; x.fillRect(0, 0, S, S); // base neutra: a cor vem da instância
  for (let i = 0; i < 40; i++) { // desbotamento irregular
    x.fillStyle = random() < .5 ? 'rgba(90,84,74,.30)' : 'rgba(226,222,210,.26)';
    x.fillRect(random() * S, random() * S, 70 + random() * 200, 50 + random() * 150);
  }
  for (let i = 0; i < 90; i++) { // ferrugem: manchas com núcleo escuro
    const cx = random() * S, cy = S * .35 + random() * S * .65, r = 8 + random() * 46;
    x.fillStyle = 'rgba(110,58,28,.85)';
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    x.fillStyle = 'rgba(64,32,16,.9)';
    x.beginPath(); x.arc(cx, cy, r * .45, 0, 7); x.fill();
    x.fillStyle = 'rgba(150,84,40,.5)';
    x.beginPath(); x.arc(cx + r * .5, cy + r * .3, r * .5, 0, 7); x.fill();
  }
  for (let i = 0; i < 46; i++) { // escorrimento de ferrugem
    const sx = random() * S, sy = random() * S * .5, len = 60 + random() * 220;
    const g = x.createLinearGradient(0, sy, 0, sy + len);
    g.addColorStop(0, 'rgba(96,50,24,.66)'); g.addColorStop(1, 'rgba(96,50,24,0)');
    x.fillStyle = g; x.fillRect(sx, sy, 4 + random() * 14, len);
  }
  for (let i = 0; i < 120; i++) { // musgo tomando bordas e base
    x.fillStyle = `rgba(58,92,40,${.3 + random() * .45})`;
    x.beginPath();
    x.arc(random() * S, S - random() * S * .42, 5 + random() * 24, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(40,36,30,.55)'; // riscos/amassados
  for (let i = 0; i < 26; i++) {
    x.lineWidth = 1 + random() * 2.4;
    x.beginPath();
    const px = random() * S, py = random() * S;
    x.moveTo(px, py); x.lineTo(px + (random() - .5) * 170, py + (random() - .5) * 60); x.stroke();
  }
  noise(x, S, 0.14);
  return c;
}
export function wreckPaintMaterial() {
  // fosco e áspero: lataria morta não reflete como carro novo
  return pbr(wreckPaintCanvas(), { repeat: 1, rough: .88, metal: .04, strength: 2.2 });
}
// Vidro de carcaça: fosco, esverdeado de sujeira, trincado — nunca o
// vidro preto brilhante de carro de brinquedo.
function crackedGlassCanvas() {
  const S = 256;
  const [c, x] = canvas(S);
  x.fillStyle = '#5a665e'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    x.fillStyle = random() < .5 ? 'rgba(38,44,40,.4)' : 'rgba(150,158,146,.32)';
    x.beginPath(); x.arc(random() * S, random() * S, 8 + random() * 42, 0, 7); x.fill();
  }
  for (let k = 0; k < 3; k++) { // teias de trinca a partir de impactos
    const cx = random() * S, cy = random() * S;
    x.strokeStyle = 'rgba(220,226,218,.75)'; x.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + random() * .4, len = 34 + random() * 80;
      x.beginPath(); x.moveTo(cx, cy);
      x.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); x.stroke();
    }
    for (const r of [16, 34, 56]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); }
  }
  noise(x, S, 0.1);
  return c;
}
export function crackedGlassMaterial() {
  return pbr(crackedGlassCanvas(), { repeat: 1, rough: .58, metal: .08, strength: 1.2 });
}

export function ghostWallMaterial(base = '#8d8578', { rough = .94 } = {}) {
  // repeat 1: a escala vem do UV em metros (scaleBoxUVs), não do repeat
  return pbr(ghostWallCanvas(base), { repeat: 1, rough, strength: 2.4 });
}
// UV de caixa em metros reais: cada face repete a textura a cada tileM
// metros, independente do tamanho do prédio. Sem isto, uma fachada de
// 24 m estica o mesmo tile que uma de 6 m e o detalhe vira borrão —
// metade da causa do "amador/artificial" no celular. BoxGeometry:
// faces px,nx (d×h), py,ny (w×d), pz,nz (w×h), 4 vértices por face.
export function scaleBoxUVs(geo, w, h, d, tileM = GHOST_WALL_TILE_M, { fullVertical = false } = {}) {
  const uv = geo?.attributes?.uv;
  if (!uv || uv.count !== 24) return geo;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [fu, fv] = faces[f];
    // CIGKV REALISMO: em volume baixo (casa térrea h=3, cabine, barreira)
    // repetir V por h/6 amostra só a metade inferior do perfil — musgo e
    // grime dominam e o escorrido do topo nunca aparece. fullVertical
    // mantém o arco inteiro topo→base e escala só a largura em metros.
    const vScale = fullVertical && f !== 2 && f !== 3 ? 1 : fv / tileM;
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * (fu / tileM), uv.getY(i) * vScale);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// ---- metal pintado / contêiner ----
function metalCanvas(base = '#7a4a2b') {
  const [c, x] = canvas(256);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  // costelas verticais de contêiner
  for (let i = 0; i < 256; i += 24) {
    const g = x.createLinearGradient(i, 0, i + 24, 0);
    g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(.5, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
    x.fillStyle = g; x.fillRect(i, 0, 24, 256);
  }
  // ferrugem
  for (let i = 0; i < 60; i++) {
    x.fillStyle = `rgba(${120 + random() * 60},${50 + random() * 30},20,${0.06 + random() * 0.12})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 3 + random() * 16, 0, 7); x.fill();
  }
  noise(x, 256, 0.08);
  return c;
}
export function metalTexture(base = '#7a4a2b', repeat = 1) { return tex(metalCanvas(base), { repeat }); }
export function metalMaterial(base = '#7a4a2b', repeat = 1) { return pbr(metalCanvas(base), { repeat, rough: .6, metal: .35, strength: 1.9, roughVar: .42 }); }

// ============================================================================
// ENVELHECIMENTO DE CONSTRUÇÕES (veredito Lucas 2026-12-14, Barburhen):
// "as construções com aspectos regulares, lisos, sem detalhes envelhecidos".
// Causa medida na auditoria: concreto/metal compartilhavam UM canvas claro
// (rachadura 1px alpha .35, mancha alpha .18) repetido igual em toda
// construção, com repeat quadrado — musgo de base e escorrido de topo eram
// impossíveis (o tile repetia na vertical) e nenhuma construção diferia da
// vizinha. Correção por algoritmo próprio, custo ZERO de geometria:
//   • perfil de envelhecimento PURO e semeado por construção (determinístico,
//     independente da ordem de build — não usa o textureSeed global);
//   • canvas com manchas de umidade, tinta descascada, tijolo exposto,
//     ferrugem com escorrido, rachadura ramificada legível, musgo subindo da
//     base e sujeira de respingo — traço grosso o bastante p/ ler no Low;
//   • repeat [x,1]: a face inteira é UMA faixa vertical (topo=beiral,
//     base=chão), então escorrido nasce no topo e musgo mora na base;
//   • variantes por tier (quality3d.weathering): Low 256²/4 variantes com o
//     essencial legível, Medium/High 512² e mais variantes/densidade.
// Referência é bússola, não molde: nenhum elemento copiado de foto.
// ============================================================================
function hashSeedKey(key) {
  const s = String(key ?? 'weathering');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function rngFromSeed(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Índice de variante determinístico p/ uma construção (hash da âncora). */
export function weatheredVariantIndex(anchorKey, variants = 4) {
  const n = Math.max(1, Math.round(variants) || 1);
  return hashSeedKey(anchorKey) % n;
}

/**
 * Perfil PURO de envelhecimento: mesma seed+kind ⇒ mesmo perfil, seeds
 * vizinhas ⇒ perfis mensuravelmente distintos (anti-cópia entre construções).
 * Intensidades em [0,1] moduladas pelo kind (metal enferruja, ruína racha e
 * expõe tijolo, pedra junta musgo).
 */
export function weatheringProfile(seed = 1, kind = 'concrete') {
  const rng = rngFromSeed(hashSeedKey(`${kind}:${seed}`));
  const k = {
    concrete: { rust: .45, crack: .8, moss: .75, brick: .5, peel: .8 },
    ruin:     { rust: .35, crack: 1,  moss: .9,  brick: 1,  peel: 1 },
    stone:    { rust: .15, crack: .65, moss: 1,  brick: .1, peel: .4 },
    metal:    { rust: 1,   crack: .1, moss: .3,  brick: 0,  peel: .7 },
    roof:     { rust: .7,  crack: .4, moss: .8,  brick: 0,  peel: .6 },
    // CIGKV REALISMO — reboco pintado de vila militar abandonada: descasca
    // e mancha, mas NÃO é a ruína-musgo de Barburhen (moss/brick baixos).
    painted:  { rust: .18, crack: .38, moss: .28, brick: .22, peel: .92 },
    // lona militar: costura/remendo/poeira, quase sem rachadura/ferrugem
    canvas:   { rust: .04, crack: .04, moss: .34, brick: 0,   peel: .28 },
    // madeira velha de telhado/cerca: veio, farpa e musgo de base
    wood:     { rust: .08, crack: .62, moss: .5,  brick: 0,   peel: .42 },
    // CKESALTH REALISMO (Fase 12.3) — deserto das almas esquecidas, meio-dia
    // sol alto branco: o envelhecimento é SOL + AREIA + ÓLEO, nunca musgo.
    // reboco de resort desbotado pelo sol: descasca, racha e expõe bloco
    stucco:   { rust: .12, crack: .55, moss: .05, brick: .38, peel: .95 },
    // lona beduína tecida e desbotada: faixa tecida, remendo, poeira
    bedouin:  { rust: .02, crack: .03, moss: .06, brick: 0,   peel: .4 },
    // metal de refinaria corroído pelo calor: ferrugem + tinta cozida
    heatmetal:{ rust: 1,   crack: .05, moss: 0,   brick: 0,   peel: .85 },
    // pedra-mesa estratificada clara (resort/cemitério): estratos, sem basalto
    sandstone:{ rust: .08, crack: .5,  moss: .04, brick: 0,   peel: .32 },
    // ARUKHEEA REALISMO (Fase 12.4) — ilha-prisão de porto cinza: o
    // envelhecimento é SAL + MARÉ + FERRUGEM, musgo só onde a umidade mora
    // (base de muro/pedra), nunca o verde vivo de Barburhen nem o desbotado
    // de sol de Ckesalth. Luz perpétua é LOCAL à prisão (holofotes), não
    // janela acesa em grade pela ilha.
    // pedra/concreto da prisão: salitre, escorrido de ferrugem das grades,
    // musgo de base contido, bloco irregular sob o reboco gasto
    saltstone:{ rust: .55, crack: .7,  moss: .55, brick: .3,  peel: .75 },
    // metal de porto/fábrica/marina: chapa com ferrugem escorrida, tinta
    // descascada pelo sal, rebites — navio enferrujado, não refinaria quente
    saltmetal:{ rust: 1,   crack: .08, moss: .22, brick: 0,   peel: .8 },
    // rocha costeira molhada (morro da prisão/costão): estratos escuros,
    // faixa de maré/alga na base, brilho molhado vem do rough baixo no uso
    wetrock:  { rust: .1,  crack: .6,  moss: .7,  brick: 0,   peel: .25 },
    // palha de chalé: feixes verticais desbotados pelo sal, faixa queimada
    // irregular — chalé de pescador em ruína, não lona nem telha
    thatch:   { rust: .02, crack: .1,  moss: .3,  brick: 0,   peel: .35 },
  }[kind] ?? { rust: .45, crack: .8, moss: .75, brick: .5, peel: .8 };
  const v = (base) => +(Math.min(1, base * (.55 + rng() * .8))).toFixed(3);
  return Object.freeze({
    seed: hashSeedKey(`${kind}:${seed}`), kind,
    tone: +(.82 + rng() * .3).toFixed(3),        // tom da base varia por construção
    warmth: +((rng() - .5) * .16).toFixed(3),    // quente/frio
    damp: v(.85), streaks: v(.9), rust: v(k.rust), cracks: v(k.crack),
    moss: v(k.moss), peel: v(k.peel), brick: v(k.brick), grime: v(.9),
  });
}

const hexRgb = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

function weatheredCanvas({ seed = 1, kind = 'concrete', base = '#8d8a84', size = 256, featureScale = 1 } = {}) {
  const p = weatheringProfile(seed, kind);
  const rng = rngFromSeed(p.seed ^ 0x9e3779b9);
  const S = size, u = S / 256;                       // unidade de traço (Low legível)
  const fs = Math.max(.5, featureScale);
  const [c, x] = canvas(S);
  const [br, bg, bb] = hexRgb(base);
  const tone = (f, warm = 0) => `rgb(${Math.min(255, br * p.tone * f * (1 + p.warmth + warm)) | 0},${Math.min(255, bg * p.tone * f) | 0},${Math.min(255, bb * p.tone * f * (1 - p.warmth - warm)) | 0})`;
  x.fillStyle = tone(1); x.fillRect(0, 0, S, S);
  // CKESALTH: kinds desérticos trocam umidade/musgo por desbotado de sol,
  // deriva de areia na base e sujeira quente — verde aqui seria outro mundo.
  const desert = kind === 'stucco' || kind === 'bedouin' || kind === 'heatmetal' || kind === 'sandstone';

  // manchas grandes de umidade / desbotado (massa antes do detalhe)
  const blotches = Math.round((10 + p.damp * 14) * fs);
  for (let i = 0; i < blotches; i++) {
    const gx = rng() * S, gy = rng() * S, gr = (26 + rng() * 74) * u;
    const dark = rng() < (desert ? .42 : .68);
    const g = x.createRadialGradient(gx, gy, 2, gx, gy, gr);
    g.addColorStop(0, dark
      ? (desert ? `rgba(74,56,34,${.09 + rng() * .13})` : `rgba(38,36,30,${.1 + rng() * .15})`)
      : (desert ? `rgba(238,226,196,${.1 + rng() * .15})` : `rgba(214,208,192,${.07 + rng() * .11})`));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
  }

  // estrutura da superfície: fiadas/juntas (concreto/pedra) ou costelas (metal)
  if (kind === 'painted') {
    // reboco pintado: só duas juntas de pavimento irregulares e suaves —
    // grade regular era o "xadrez/Roblox" do veredito do Lucas.
    x.strokeStyle = 'rgba(42,38,32,.16)'; x.lineWidth = Math.max(1, 1.6 * u);
    for (const jy of [.34 + rng() * .08, .72 + rng() * .08]) {
      x.beginPath(); x.moveTo(0, S * jy);
      x.lineTo(S, S * (jy + (rng() - .5) * .025)); x.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const jx = S * (.16 + rng() * .68);
      x.beginPath(); x.moveTo(jx, S * rng() * .35);
      x.lineTo(jx + (rng() - .5) * 14 * u, S * (.55 + rng() * .45)); x.stroke();
    }
  } else if (kind === 'canvas') {
    // lona: painéis costurados com pesponto e remendos retangulares gastos
    for (let px = S / 4; px < S; px += S / 4) {
      x.fillStyle = 'rgba(24,26,18,.28)'; x.fillRect(px - 1.5 * u, 0, 3 * u, S);
      x.fillStyle = 'rgba(226,220,196,.34)';
      for (let py = 5 * u; py < S; py += 13 * u) x.fillRect(px - .8 * u, py, 1.6 * u, 5 * u);
    }
    for (let i = 0; i < 4; i++) {
      const px = rng() * S * .78, py = rng() * S * .72, pw = (34 + rng() * 52) * u, ph = (28 + rng() * 44) * u;
      x.fillStyle = rng() < .5 ? 'rgba(74,82,54,.34)' : 'rgba(142,132,96,.3)';
      x.fillRect(px, py, pw, ph);
      x.strokeStyle = 'rgba(30,32,22,.42)'; x.lineWidth = Math.max(1, 1.4 * u);
      x.strokeRect(px, py, pw, ph);
    }
    x.globalAlpha = .07;
    for (let i = 0; i < S; i += 4 * u) {
      x.fillStyle = '#000'; x.fillRect(i, 0, 1, S);
      x.fillStyle = '#fff'; x.fillRect(0, i, S, 1);
    }
    x.globalAlpha = 1;
  } else if (kind === 'wood') {
    // tábuas horizontais com veio ondulado, nós e vãos escuros irregulares
    const rows = 6;
    for (let r = 0; r < rows; r++) {
      const y0 = r * S / rows;
      x.fillStyle = rng() < .5 ? 'rgba(255,238,210,.07)' : 'rgba(20,14,8,.1)';
      x.fillRect(0, y0, S, S / rows);
      x.fillStyle = 'rgba(18,12,7,.52)'; x.fillRect(0, y0, S, Math.max(1.4, 2.4 * u));
      for (let gline = 0; gline < 5; gline++) {
        const gy = y0 + (4 + rng() * (S / rows - 8));
        x.strokeStyle = `rgba(34,22,12,${.18 + rng() * .2})`;
        x.lineWidth = Math.max(.8, 1.1 * u);
        x.beginPath(); x.moveTo(0, gy);
        x.quadraticCurveTo(S * .5, gy + (rng() - .5) * 7 * u, S, gy + (rng() - .5) * 4 * u);
        x.stroke();
      }
      if (rng() < .75) {
        const kx = rng() * S, ky = y0 + S / rows * (.3 + rng() * .4);
        x.fillStyle = 'rgba(30,19,10,.55)';
        x.beginPath(); x.arc(kx, ky, (2.4 + rng() * 3) * u, 0, 7); x.fill();
      }
    }
  } else if (kind === 'stucco') {
    // reboco de resort: juntas de bloco grandes e irregulares sob o reboco
    // gasto + faixa de desbotado onde o sol bate (topo mais claro que a base)
    const bleach = x.createLinearGradient(0, 0, 0, S);
    bleach.addColorStop(0, 'rgba(244,234,208,.2)');
    bleach.addColorStop(.55, 'rgba(244,234,208,0)');
    bleach.addColorStop(1, 'rgba(96,72,44,.14)');
    x.fillStyle = bleach; x.fillRect(0, 0, S, S);
    x.strokeStyle = 'rgba(84,66,44,.2)'; x.lineWidth = Math.max(1, 1.8 * u);
    for (const jy of [.3 + rng() * .1, .62 + rng() * .1]) {
      x.beginPath(); x.moveTo(0, S * jy);
      x.lineTo(S, S * (jy + (rng() - .5) * .03)); x.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const jx = S * (.12 + rng() * .76);
      x.beginPath(); x.moveTo(jx, S * rng() * .4);
      x.lineTo(jx + (rng() - .5) * 12 * u, S * (.5 + rng() * .5)); x.stroke();
    }
  } else if (kind === 'bedouin') {
    // lona beduína: faixas tecidas horizontais desbotadas (vermelho/ocre/
    // carvão lavados pelo sol) + costura vertical e remendos — tecido de
    // vilarejo, não lona militar verde nem cor chapada de brinquedo
    const bands = ['rgba(122,52,38,.34)', 'rgba(154,110,58,.3)', 'rgba(52,44,36,.3)', 'rgba(168,140,92,.26)'];
    let by = 0;
    while (by < S) {
      const bh = (16 + rng() * 30) * u;
      x.fillStyle = bands[Math.floor(rng() * bands.length) % bands.length];
      x.fillRect(0, by, S, bh);
      x.fillStyle = 'rgba(40,30,20,.34)';
      x.fillRect(0, by, S, Math.max(1, 1.6 * u)); // fio da trama entre faixas
      by += bh;
    }
    for (let px = S / 3; px < S; px += S / 3) {
      x.fillStyle = 'rgba(36,28,18,.3)'; x.fillRect(px - 1.4 * u, 0, 2.8 * u, S);
      x.fillStyle = 'rgba(232,220,190,.3)';
      for (let py = 5 * u; py < S; py += 13 * u) x.fillRect(px - .8 * u, py, 1.6 * u, 5 * u);
    }
    for (let i = 0; i < 3; i++) {
      const px = rng() * S * .78, py = rng() * S * .72, pw = (32 + rng() * 48) * u, ph = (26 + rng() * 40) * u;
      x.fillStyle = rng() < .5 ? 'rgba(146,118,78,.36)' : 'rgba(104,66,44,.32)';
      x.fillRect(px, py, pw, ph);
      x.strokeStyle = 'rgba(40,30,18,.44)'; x.lineWidth = Math.max(1, 1.4 * u);
      x.strokeRect(px, py, pw, ph);
    }
    x.globalAlpha = .06;
    for (let i = 0; i < S; i += 4 * u) {
      x.fillStyle = '#000'; x.fillRect(i, 0, 1, S);
      x.fillStyle = '#fff'; x.fillRect(0, i, S, 1);
    }
    x.globalAlpha = 1;
  } else if (kind === 'heatmetal') {
    // chapa de refinaria: costelas verticais largas, fileiras de rebites e
    // têmpera de calor (faixas azul/palha sutis) — metal cozido, não pintado
    for (let i = 0; i < S; i += 42 * u) {
      const g = x.createLinearGradient(i, 0, i + 42 * u, 0);
      g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(.5, 'rgba(255,246,230,.1)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
      x.fillStyle = g; x.fillRect(i, 0, 42 * u, S);
      x.fillStyle = 'rgba(28,20,14,.55)';
      for (let ry = 10 * u; ry < S; ry += 26 * u) {
        x.beginPath(); x.arc(i + 5 * u, ry, 2 * u, 0, 7); x.fill();
      }
    }
    for (let i = 0; i < 5; i++) {
      const gy = rng() * S, gh = (18 + rng() * 46) * u;
      const g = x.createLinearGradient(0, gy, 0, gy + gh);
      const temper = rng() < .5 ? '72,84,110' : '168,128,66';
      g.addColorStop(0, `rgba(${temper},0)`);
      g.addColorStop(.5, `rgba(${temper},${.1 + rng() * .12})`);
      g.addColorStop(1, `rgba(${temper},0)`);
      x.fillStyle = g; x.fillRect(0, gy, S, gh);
    }
    // escorrido de óleo: faixas escuras quase pretas descendo das juntas
    for (let i = 0; i < 6; i++) {
      const sx = rng() * S, sy = rng() * S * .4, len = (70 + rng() * 160) * u, w0 = (6 + rng() * 14) * u;
      const g = x.createLinearGradient(0, sy, 0, sy + len);
      g.addColorStop(0, `rgba(12,10,8,${.34 + rng() * .24})`);
      g.addColorStop(1, 'rgba(12,10,8,0)');
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(sx - w0 / 2, sy); x.lineTo(sx + w0 / 2, sy);
      x.lineTo(sx + w0 * .18, sy + len); x.lineTo(sx - w0 * .18, sy + len);
      x.closePath(); x.fill();
    }
  } else if (kind === 'sandstone') {
    // estratos de mesa: faixas horizontais onduladas de tom areia/ocre com
    // juntas escuras irregulares — pedra clara do deserto, nunca basalto
    let sy = 0;
    while (sy < S) {
      const sh = (20 + rng() * 34) * u;
      x.fillStyle = rng() < .5 ? `rgba(226,204,158,${.1 + rng() * .14})` : `rgba(150,116,72,${.1 + rng() * .15})`;
      x.beginPath();
      x.moveTo(0, sy);
      for (let px = 0; px <= S; px += 32 * u) x.lineTo(px, sy + Math.sin(px / (46 * u) + sy) * 3.4 * u);
      x.lineTo(S, sy + sh); x.lineTo(0, sy + sh);
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(92,68,40,.34)'; x.lineWidth = Math.max(1, 1.8 * u);
      x.beginPath(); x.moveTo(0, sy + sh);
      for (let px = 0; px <= S; px += 32 * u) x.lineTo(px, sy + sh + Math.sin(px / (52 * u) + sy * 2) * 3 * u);
      x.stroke();
      sy += sh;
    }
  } else if (kind === 'saltstone') {
    // bloco de pedra da prisão sob reboco gasto: fiadas GRANDES e
    // irregulares (anti-xadrez: junta não é grade), salitre claro onde a
    // umidade evapora e faixa úmida escura subindo da base (maré no muro)
    const dampBand = x.createLinearGradient(0, S * .55, 0, S);
    dampBand.addColorStop(0, 'rgba(32,38,36,0)');
    dampBand.addColorStop(1, 'rgba(32,38,36,.34)');
    x.fillStyle = dampBand; x.fillRect(0, S * .55, S, S * .45);
    x.strokeStyle = 'rgba(28,30,28,.3)'; x.lineWidth = Math.max(1.2, 2 * u);
    let jy = S * (.22 + rng() * .1);
    while (jy < S) {
      x.beginPath(); x.moveTo(0, jy);
      x.lineTo(S, jy + (rng() - .5) * 6 * u); x.stroke();
      // juntas verticais desencontradas por fiada, larguras desiguais
      let jx = rng() * 40 * u;
      while (jx < S) {
        x.beginPath(); x.moveTo(jx, jy - S * .24);
        x.lineTo(jx + (rng() - .5) * 8 * u, jy); x.stroke();
        jx += (52 + rng() * 58) * u;
      }
      jy += S * (.2 + rng() * .12);
    }
    // eflorescência salina densa (o sal é a assinatura, não tempero)
    for (let i = 0; i < 26 * fs; i++) {
      const gx = rng() * S, gy = S * (.25 + rng() * .7);
      for (let k2 = 0; k2 < 10; k2++) {
        x.fillStyle = `rgba(232,230,218,${.06 + rng() * .13})`;
        x.beginPath();
        x.arc(gx + (rng() - .5) * 40 * u, gy + (rng() - .5) * 12 * u, (.8 + rng() * 2.6) * u, 0, 7);
        x.fill();
      }
    }
  } else if (kind === 'saltmetal') {
    // chapa de porto: costelas verticais largas + rebites + escorrido de
    // ferrugem nascendo das juntas (sem têmpera de calor: aqui é sal)
    for (let i = 0; i < S; i += 52 * u) {
      const g = x.createLinearGradient(i, 0, i + 52 * u, 0);
      g.addColorStop(0, 'rgba(0,0,0,.36)'); g.addColorStop(.5, 'rgba(226,232,234,.09)'); g.addColorStop(1, 'rgba(0,0,0,.36)');
      x.fillStyle = g; x.fillRect(i, 0, 52 * u, S);
      x.fillStyle = 'rgba(24,20,16,.6)';
      for (let ry = 12 * u; ry < S; ry += 30 * u) {
        x.beginPath(); x.arc(i + 6 * u, ry, 2.1 * u, 0, 7); x.fill();
      }
      // ferrugem escorrendo da junta vertical
      const rg = x.createLinearGradient(0, 0, 0, S);
      rg.addColorStop(0, `rgba(116,56,26,${.3 + rng() * .25})`);
      rg.addColorStop(1, 'rgba(116,56,26,0)');
      x.fillStyle = rg; x.fillRect(i, 0, 7 * u, S * (.5 + rng() * .5));
    }
    // crosta de sal nas bordas das chapas
    for (let i = 0; i < 18 * fs; i++) {
      x.fillStyle = `rgba(228,230,222,${.05 + rng() * .1})`;
      x.beginPath();
      x.arc(rng() * S, rng() * S, (2 + rng() * 6) * u, 0, 7); x.fill();
    }
  } else if (kind === 'wetrock') {
    // estratos de rocha costeira: faixas onduladas escuras + faixa de
    // maré/alga na base e veio claro de quartzo/sal quebrado
    let sy = 0;
    while (sy < S) {
      const sh = (16 + rng() * 30) * u;
      x.fillStyle = rng() < .5 ? `rgba(18,24,28,${.14 + rng() * .16})` : `rgba(150,164,168,${.08 + rng() * .1})`;
      x.beginPath();
      x.moveTo(0, sy);
      for (let px = 0; px <= S; px += 28 * u) x.lineTo(px, sy + Math.sin(px / (40 * u) + sy) * 4 * u);
      x.lineTo(S, sy + sh); x.lineTo(0, sy + sh);
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(10,14,16,.4)'; x.lineWidth = Math.max(1, 1.8 * u);
      x.beginPath(); x.moveTo(0, sy + sh);
      for (let px = 0; px <= S; px += 28 * u) x.lineTo(px, sy + sh + Math.sin(px / (46 * u) + sy * 2) * 3.4 * u);
      x.stroke();
      sy += sh;
    }
    const tide = x.createLinearGradient(0, S * .68, 0, S);
    tide.addColorStop(0, 'rgba(38,62,48,0)');
    tide.addColorStop(1, 'rgba(38,62,48,.5)'); // alga da linha d'água
    x.fillStyle = tide; x.fillRect(0, S * .68, S, S * .32);
    for (let i = 0; i < 7; i++) { // veio claro irregular
      let px = rng() * S, py = rng() * S * .6;
      x.strokeStyle = `rgba(206,216,214,${.14 + rng() * .16})`;
      x.lineWidth = Math.max(1, 1.6 * u);
      x.beginPath(); x.moveTo(px, py);
      for (let s2 = 0; s2 < 4; s2++) { px += (rng() - .5) * 30 * u; py += (12 + rng() * 22) * u; x.lineTo(px, py); }
      x.stroke();
    }
  } else if (kind === 'thatch') {
    // feixes de palha verticais: fios longos desbotados pelo sal, amarras
    // horizontais espaçadas e mancha queimada irregular (chalé em ruína)
    for (let i = 0; i < 240 * fs; i++) {
      const px = rng() * S, py = rng() * S * .5, len = (60 + rng() * 150) * u;
      x.strokeStyle = rng() < .55
        ? `rgba(196,168,110,${.16 + rng() * .24})`
        : `rgba(84,66,40,${.2 + rng() * .26})`;
      x.lineWidth = Math.max(.8, 1.3 * u);
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + (rng() - .5) * 8 * u, py + len * .6, px + (rng() - .5) * 12 * u, py + len);
      x.stroke();
    }
    for (const ly of [.3 + rng() * .08, .66 + rng() * .08]) {
      x.fillStyle = 'rgba(52,40,26,.5)';
      x.fillRect(0, S * ly, S, Math.max(1.6, 3 * u)); // amarra do feixe
    }
    for (let i = 0; i < 4; i++) { // queimado: mancha escura sem contorno
      const gx = rng() * S, gy = S * (.3 + rng() * .65), gr = (18 + rng() * 40) * u;
      const g = x.createRadialGradient(gx, gy, 2, gx, gy, gr);
      g.addColorStop(0, `rgba(22,18,14,${.3 + rng() * .3})`);
      g.addColorStop(1, 'rgba(22,18,14,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
    }
  } else if (kind === 'roof') {
    // B2 — telhado PRÓPRIO (antes o cap reusava a parede): chapa ondulada/
    // telha em fiadas horizontais com junta de transpasse e sujeira de
    // escorrimento entre fiadas — leitura de cobertura vista de cima/rasante.
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const y0 = r * S / rows;
      for (let i = 0; i < S; i += 18 * u) { // onda da chapa
        const g = x.createLinearGradient(i, 0, i + 18 * u, 0);
        g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.5, 'rgba(255,250,238,.12)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
        x.fillStyle = g; x.fillRect(i, y0, 18 * u, S / rows);
      }
      x.fillStyle = 'rgba(24,20,16,.5)'; // transpasse/sombra da fiada
      x.fillRect(0, y0 + S / rows - 3 * u, S, 3 * u);
      x.fillStyle = 'rgba(255,248,232,.1)';
      x.fillRect(0, y0, S, 1.6 * u);
      // parafusos de fixação por fiada
      x.fillStyle = 'rgba(30,26,22,.6)';
      for (let fx = 9 * u; fx < S; fx += 36 * u) {
        x.beginPath(); x.arc(fx + (r % 2) * 9 * u, y0 + 7 * u, 1.8 * u, 0, 7); x.fill();
      }
    }
  } else if (kind === 'metal') {
    for (let i = 0; i < S; i += 24 * u) {
      const g = x.createLinearGradient(i, 0, i + 24 * u, 0);
      g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.5, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(0,0,0,.3)');
      x.fillStyle = g; x.fillRect(i, 0, 24 * u, S);
    }
  } else {
    x.strokeStyle = 'rgba(30,28,25,.22)'; x.lineWidth = Math.max(1.4, 2 * u);
    const course = S / 6;
    for (let r = 1; r < 6; r++) {
      x.beginPath(); x.moveTo(0, r * course + (rng() - .5) * 3 * u);
      x.lineTo(S, r * course + (rng() - .5) * 3 * u); x.stroke();
      const off = (r % 2) * course;
      for (let vx = off; vx < S; vx += course * 2) {
        x.beginPath(); x.moveTo(vx, (r - 1) * course); x.lineTo(vx + (rng() - .5) * 4 * u, r * course); x.stroke();
      }
    }
  }

  // tinta/revestimento descascado: polígono irregular com borda lascada;
  // parte dos remendos expõe tijolo (fiadas curtas de larguras irregulares)
  const patches = Math.round((3 + p.peel * 6) * fs);
  for (let i = 0; i < patches; i++) {
    const px = rng() * S * .86, py = rng() * S * .8;
    const pw = (26 + rng() * 56) * u, ph = (20 + rng() * 46) * u;
    const brick = p.brick > .3 && rng() < p.brick * .55;
    if (brick) {
      const rowH = 9 * u;
      for (let ry = 0; ry < ph; ry += rowH) {
        const rowW = pw * (.55 + rng() * .45);
        let bx = px + (rng() - .5) * 8 * u + ((ry / rowH) % 2) * 12 * u;
        while (bx < px + rowW) {
          const bw = (16 + rng() * 10) * u;
          x.fillStyle = `rgba(${102 + rng() * 28 | 0},${64 + rng() * 20 | 0},${50 + rng() * 14 | 0},.66)`;
          x.fillRect(bx, py + ry, Math.min(bw, px + rowW - bx), rowH - 2 * u);
          bx += bw + 2.4 * u;
        }
      }
      // borda do remendo só com sombra suave embaixo (sem contorno desenhado)
      x.fillStyle = 'rgba(24,20,16,.22)';
      x.fillRect(px, py + ph, pw, 3 * u);
    } else {
      x.beginPath();
      const pts = 7;
      for (let k2 = 0; k2 <= pts; k2++) {
        const a = (k2 / pts) * Math.PI * 2;
        const rr = .72 + rng() * .4;
        const vx = px + pw / 2 + Math.cos(a) * pw / 2 * rr;
        const vy = py + ph / 2 + Math.sin(a) * ph / 2 * rr;
        if (k2 === 0) x.moveTo(vx, vy); else x.lineTo(vx, vy);
      }
      x.closePath();
      x.fillStyle = rng() < .5 ? 'rgba(52,48,42,.15)' : 'rgba(198,190,172,.11)';
      x.fill(); // sem contorno: descascado é mancha, não desenho
    }
  }

  // escorridos de chuva/ferrugem: nascem no topo (beiral) ou de um ponto de
  // fixação, afunilam e terminam em gota — leitura vertical de abandono
  const streaks = Math.round((5 + p.streaks * 11) * fs);
  for (let i = 0; i < streaks; i++) {
    const sx = rng() * S;
    const sy = rng() < .55 ? 0 : rng() * S * .45;
    const len = (60 + rng() * 190) * u;
    const w0 = (5 + rng() * 13) * u;
    const rusty = rng() < p.rust;
    const g = x.createLinearGradient(0, sy, 0, sy + len);
    // deserto: escorrido não-ferrugem é poeira/óleo quente, nunca verde-musgo
    g.addColorStop(0, rusty ? `rgba(110,58,30,${.3 + rng() * .22})`
      : desert ? `rgba(66,48,28,${.22 + rng() * .18})` : `rgba(34,36,30,${.26 + rng() * .2})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(sx - w0 / 2, sy); x.lineTo(sx + w0 / 2, sy);
    x.lineTo(sx + w0 * .16, sy + len); x.lineTo(sx - w0 * .16, sy + len);
    x.closePath(); x.fill();
    x.fillStyle = rusty ? 'rgba(96,46,20,.5)' : desert ? 'rgba(58,42,24,.45)' : 'rgba(28,30,26,.45)';
    x.beginPath(); x.arc(sx, sy + 3 * u, w0 * .34, 0, 7); x.fill(); // cabeça do escorrido
  }

  // flores de ferrugem em volta de fixações
  const blooms = Math.round(p.rust * 17 * fs);
  for (let i = 0; i < blooms; i++) {
    const gx = rng() * S, gy = rng() * S;
    for (let k2 = 0; k2 < 9; k2++) {
      x.fillStyle = `rgba(${102 + rng() * 42 | 0},${54 + rng() * 26 | 0},${28 + rng() * 16 | 0},${.14 + rng() * .26})`;
      x.beginPath();
      x.arc(gx + (rng() - .5) * 22 * u, gy + (rng() - .5) * 17 * u, (1.5 + rng() * 5.5) * u, 0, 7);
      x.fill();
    }
  }

  // rachaduras ramificadas com traço legível (não fio de 1px) + realce de borda
  const cracks = Math.round((1 + p.cracks * 5) * fs);
  for (let i = 0; i < cracks; i++) {
    let px = rng() * S, py = rng() * S * .7;
    let ang = Math.PI / 2 + (rng() - .5) * 1.5;
    const steps = 5 + Math.floor(rng() * 6);
    const path = [[px, py]];
    for (let s2 = 0; s2 < steps; s2++) {
      ang += (rng() - .5) * .9;
      px += Math.cos(ang) * (10 + rng() * 20) * u;
      py += Math.sin(ang) * (10 + rng() * 20) * u;
      path.push([px, py]);
      if (rng() < .4) { // ramo curto
        const bx = px + (rng() - .5) * 44 * u, by = py + rng() * 34 * u;
        x.strokeStyle = 'rgba(26,24,21,.5)'; x.lineWidth = Math.max(1, 1.3 * u);
        x.beginPath(); x.moveTo(px, py); x.lineTo(bx, by); x.stroke();
      }
    }
    x.strokeStyle = 'rgba(24,22,19,.62)'; x.lineWidth = Math.max(1.2, 1.7 * u);
    x.beginPath();
    path.forEach(([vx, vy], idx) => { if (idx === 0) x.moveTo(vx, vy); else x.lineTo(vx, vy); });
    x.stroke();
  }

  // musgo/alga subindo da base em colunas + respingo de lama no pé da parede
  // CKESALTH: a mesma camada vira DERIVA DE AREIA encostada na base (grão
  // claro denso no pé, ralo no alto) — o deserto enterra, não mofa.
  const mossDots = Math.round((desert ? .55 + p.moss : p.moss) * 430 * fs);
  for (let i = 0; i < mossDots; i++) {
    const col = rng();
    const gx = (col + (rng() - .5) * .06) * S;
    const gy = S - Math.pow(rng(), 2.5) * S * .52;   // denso na base, ralo no alto
    x.fillStyle = desert
      ? `rgba(${196 + rng() * 34 | 0},${164 + rng() * 28 | 0},${112 + rng() * 24 | 0},${.14 + rng() * .26})`
      : `rgba(${48 + rng() * 26 | 0},${80 + rng() * 34 | 0},${40 + rng() * 20 | 0},${.16 + rng() * .3})`;
    x.beginPath(); x.arc(gx, gy, (1.5 + rng() * 6) * u, 0, 7); x.fill();
  }
  const grime = x.createLinearGradient(0, S * .78, 0, S);
  grime.addColorStop(0, desert ? 'rgba(88,64,36,0)' : 'rgba(30,28,22,0)');
  grime.addColorStop(1, desert
    ? `rgba(88,64,36,${.2 + p.grime * .2})`
    : `rgba(30,28,22,${.26 + p.grime * .24})`);
  x.fillStyle = grime; x.fillRect(0, S * .78, S, S * .22);
  for (let i = 0; i < 160 * fs; i++) {
    x.fillStyle = desert
      ? `rgba(${150 + rng() * 50 | 0},${118 + rng() * 36 | 0},${74 + rng() * 26 | 0},${.22 + rng() * .4})`
      : `rgba(46,38,28,${.25 + rng() * .45})`;
    x.fillRect(rng() * S, S - Math.pow(rng(), 1.8) * S * .3, (1.5 + rng() * 3.5) * u, (1.5 + rng() * 3) * u);
  }
  // APROFUNDAMENTO pós-#519 (Lucas: "textura mais real"): leitura de
  // material velho de verdade, não só mancha — eflorescência salina
  // (depósito claro onde a umidade evapora), linha de maré irregular da
  // umidade ascendente, microfissuras de retração e pitting/spall
  // (lasca com borda clara + fundo escuro). Tudo sutil e semeado: a
  // calibração anti-cartoon anterior é o teto, não o piso.
  const salt = Math.round((4 + p.damp * 9) * fs);
  for (let i = 0; i < salt; i++) {
    const gx = rng() * S, gy = S * (.35 + rng() * .6);
    for (let k2 = 0; k2 < 8; k2++) {
      x.fillStyle = `rgba(228,224,210,${.04 + rng() * .09})`;
      x.beginPath();
      x.arc(gx + (rng() - .5) * 34 * u, gy + (rng() - .5) * 10 * u, (.8 + rng() * 2.2) * u, 0, 7);
      x.fill();
    }
  }
  // linha de maré: fronteira ondulada onde a umidade da base para de subir
  // (deserto: linha da deriva de areia encostada na parede)
  x.strokeStyle = desert
    ? `rgba(150,116,72,${.16 + p.damp * .12})`
    : `rgba(34,36,30,${.1 + p.damp * .12})`;
  x.lineWidth = Math.max(1.2, 2.2 * u);
  x.beginPath();
  const tideY = S * (.68 + rng() * .14);
  for (let tx = 0; tx <= S; tx += 8 * u) {
    const ty = tideY + Math.sin(tx / (34 * u) + p.seed % 7) * 5 * u + (rng() - .5) * 3 * u;
    if (tx === 0) x.moveTo(tx, ty); else x.lineTo(tx, ty);
  }
  x.stroke();
  // microfissuras de retração (rede fina, alpha baixo — relevo na normal)
  const micro = Math.round((8 + p.cracks * 14) * fs);
  x.lineWidth = Math.max(.7, 1 * u);
  for (let i = 0; i < micro; i++) {
    let px = rng() * S, py = rng() * S;
    x.strokeStyle = `rgba(30,28,25,${.05 + rng() * .09})`;
    x.beginPath(); x.moveTo(px, py);
    const steps = 3 + Math.floor(rng() * 4);
    for (let s2 = 0; s2 < steps; s2++) {
      px += (rng() - .5) * 16 * u; py += (rng() - .5) * 16 * u;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  // pitting/spall: cavidade escura com lábio claro embaixo (luz rasante)
  const pits = Math.round((7 + p.peel * 14) * fs);
  for (let i = 0; i < pits; i++) {
    const gx = rng() * S, gy = rng() * S, gr = (2 + rng() * 5.5) * u;
    x.fillStyle = `rgba(26,24,20,${.14 + rng() * .2})`;
    x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
    x.fillStyle = `rgba(222,216,200,${.08 + rng() * .13})`;
    x.beginPath(); x.arc(gx, gy + gr * .85, gr * .8, 0, Math.PI); x.fill();
  }
  // agregado exposto (grão) por cima de tudo, semeado localmente
  for (let i = 0; i < 900 * fs; i++) {
    const l = rng() < .5;
    x.fillStyle = l ? `rgba(226,220,204,${.08 + rng() * .16})` : `rgba(24,22,19,${.08 + rng() * .18})`;
    x.fillRect(rng() * S, rng() * S, (1 + rng() * 2.4) * u, (1 + rng() * 2.4) * u);
  }
  return c;
}

/**
 * Material de construção envelhecida (PBR: cor + normal derivada, então
 * rachadura/escorrido ganham relevo sob o sol). Memoizado por
 * seed+kind+base+tamanho — variantes são compartilhadas entre construções
 * da mesma família, sem explodir memória de textura no Low.
 */
/**
 * Grão de superfície (multiplicador neutro ~0.72–1.0): quebra a cor chapada
 * de geometria vertex-colored (overlays/flora da cidade fantasma) sem mudar
 * a paleta. UV planar por posição no builder ⇒ escala consistente.
 */
export function surfaceGrainTexture(seed = 1) {
  return dressMemo(`grain:${seed}`, () => {
    const rng = rngFromSeed(hashSeedKey(`grain:${seed}`));
    const [c, x] = canvas(128);
    x.fillStyle = '#f4f4f4'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      const v = 168 + rng() * 87 | 0;
      x.fillStyle = `rgba(${v},${v},${v},${.35 + rng() * .5})`;
      x.fillRect(rng() * 128, rng() * 128, 1 + rng() * 3, 1 + rng() * 3);
    }
    for (let i = 0; i < 90; i++) { // bolsões maiores de sujeira/desbotado
      const gx = rng() * 128, gy = rng() * 128, gr = 4 + rng() * 14;
      const g = x.createRadialGradient(gx, gy, 1, gx, gy, gr);
      g.addColorStop(0, rng() < .6 ? `rgba(96,92,84,${.18 + rng() * .25})` : `rgba(255,255,255,${.14 + rng() * .2})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
    }
    return tex(c, { repeat: 1 });
  });
}

/**
 * Família canônica de variantes envelhecidas (seed estável por kind):
 * world/interiors/districts compartilham as MESMAS texturas — a variedade
 * entre usos vem de clone tingido (weatheredTint), que reusa map/normal na
 * GPU. É o que mantém o Low leve: 4 famílias × variantes, não 1 canvas por
 * tipo de construção.
 */
export function weatheredFamily({ kind = 'concrete', base = '#8d8a84', size = 256, variants = 4, repeatX = 2, featureScale = 1, rough = .94, metal = 0, seedPrefix = 'barburhen' } = {}) {
  return Array.from({ length: Math.max(1, variants) }, (_, v) => weatheredMaterial({
    seed: `${seedPrefix}:${kind}:${v}`, kind, base, size, repeatX, featureScale, rough, metal,
  }));
}

/** Clone tingido de variante envelhecida (compartilha as texturas). */
export function weatheredTint(material, color, { rough = null, metal = null } = {}) {
  const m = material.clone();
  // B2 — fim da multiplicação dupla: o canvas já nasce na cor `base` e o
  // tint multiplicava por cima (concreto auditado virava #635d53). Com a
  // razão tint/base o albedo final é a cor autorada no call-site.
  const base = material.userData?.baseColor;
  if (base) {
    const [r, g, b] = compensatedTint(hexRgb(color), hexRgb(base));
    m.color = new THREE.Color(r, g, b);
    m.userData.tintTarget = color;
  } else {
    m.color = new THREE.Color(color);
  }
  if (rough != null) m.roughness = rough;
  if (metal != null) m.metalness = metal;
  return m;
}

export function weatheredMaterial({
  seed = 1, kind = 'concrete', base = '#8d8a84', size = 256,
  repeatX = 2, repeatY = 1, rough = .94, metal = 0, featureScale = 1,
} = {}) {
  return dressMemo(`weathered:${kind}:${seed}:${base}:${size}:${repeatX}x${repeatY}:${featureScale}`, () => {
    const mat = pbr(weatheredCanvas({ seed, kind, base, size, featureScale }),
      { repeat: [repeatX, repeatY], rough, metal, strength: 2.2, roughVar: .38 });
    // B2 — meterUV TOTAL: toda família weathered nasce marcada; os loops
    // de estrutura/interior (world3d/interiors3d) aplicam scaleBoxUVs a
    // qualquer material marcado — warehouse/silo/depot/pavilion/container
    // e piso/frame de interior deixam de esticar UV 0..1 pela caixa.
    // tileM efetivo = 6/repeatX (repeat autorado preserva a escala de
    // feição: costela de contêiner ~0,31 m, fiada de concreto ~1 m).
    mat.userData.meterUV = true;
    mat.userData.tileM = 6 / repeatX;
    mat.userData.baseColor = base;
    mat.userData.weatheredKind = kind;
    return mat;
  });
}

/**
 * B2 — família de TELHADO próprio (kind 'roof'): cobertura em chapa
 * ondulada envelhecida, meterUV como o resto. Uso no cap das estruturas
 * exige 1 linha no world3d (arquivo da frente A/E nesta onda) — diff
 * mínimo declarado no PR; até lá a família fica pronta e testada.
 */
export function roofFamily({ base = '#6e6258', size = 256, variants = 4, seedPrefix = 'cigkv' } = {}) {
  return weatheredFamily({ kind: 'roof', base, size, variants, repeatX: 1, rough: .78, metal: .18, seedPrefix });
}

// ---- terreno (terra/areia com grama seca) ----
function groundCanvas() {
  // A1 (2026-12-18) — canvas base regenerado no MESMO 512²: a auditoria
  // leu "pegadas repetidas" — eram 620 pedrinhas com sombra dura + bump
  // forte + speckle de alto contraste em tile de 17,6 m. Agora a massa é
  // mancha larga e suave (a identidade vem do chão por setor no shader,
  // materials3d), pedrinha é detalhe esparso sem sombra carimbada e o
  // capim em leque carrega a leitura próxima.
  // CIGKV VIVO (veredito G100 2026-12-18 noite): "as marcas no solo não
  // podem aparecer" — as primitivas eram cortadas na borda do tile e a
  // emenda repetia como grade em perspectiva. Agora toda primitiva perto
  // da borda é copiada só na faixa que cruza a borda (wrapDraw); as faixas
  // longas são curvas periódicas e o ruído pareia os pixels de borda. O tile
  // fecha sem emenda em qualquer distância, inclusive nos cantos.
  const [c, x] = canvas(512);
  const wrapCopies = (min, max) => {
    const copies = [{ offset: 0, start: 0, end: 512 }];
    if (min < 0) copies.push({ offset: 512, start: Math.max(0, 512 + min), end: 512 });
    if (max > 512) copies.push({ offset: -512, start: 0, end: Math.min(512, max - 512) });
    return copies;
  };
  const wrapDrawBounds = (minX, minY, maxX, maxY, draw) => {
    const xs = wrapCopies(minX, maxX), ys = wrapCopies(minY, maxY);
    for (const xc of xs) for (const yc of ys) {
      const ox = xc.offset, oy = yc.offset;
      if (!ox && !oy) { draw(0, 0); continue; }
      const width = xc.end - xc.start, height = yc.end - yc.start;
      if (width <= 0 || height <= 0) continue;
      if (typeof x.save !== 'function' || typeof x.beginPath !== 'function'
          || typeof x.rect !== 'function' || typeof x.clip !== 'function'
          || typeof x.restore !== 'function') {
        draw(ox, oy); // fallback apenas para stubs antigos; Canvas 2D oferece a API completa
        continue;
      }
      // Copia só a parte que cruzou a borda; evita redesenhar a área central.
      x.save(); x.beginPath(); x.rect(xc.start, yc.start, width, height); x.clip();
      draw(ox, oy);
      x.restore();
    }
  };
  const wrapDraw = (cx, cy, r, draw) =>
    wrapDrawBounds(cx - r, cy - r, cx + r, cy + r, draw);
  x.fillStyle = '#6d5f45'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const r = random();
    // faixa verde/quadriculado (auditoria 2026-12-30): círculo duro com
    // alpha alto carimbava polka no tile repetido; mancha é véu, não disco.
    const fill = r < .5 ? `rgba(96,84,58,${.05 + random() * .08})`
      : r < .8 ? `rgba(122,106,74,${.04 + random() * .08})`
        : `rgba(86,96,54,${.03 + random() * .07})`; // manchas de grama seca
    const px = random() * 512, py = random() * 512, pr = 6 + random() * 34;
    wrapDraw(px, py, pr, (ox, oy) => {
      x.fillStyle = fill;
      x.beginPath(); x.arc(px + ox, py + oy, pr, 0, 7); x.fill();
    });
  }
  // pedrinhas
  for (let i = 0; i < 300; i++) {
    const fill = `rgba(${90 + random() * 50},${86 + random() * 46},${80 + random() * 40},.5)`;
    const px = random() * 512, py = random() * 512;
    const w = 1 + random() * 3, h = 1 + random() * 3;
    wrapDraw(px, py, 4, (ox, oy) => { x.fillStyle = fill; x.fillRect(px + ox, py + oy, w, h); });
  }
  // CIGKV — a base não é uma cor única: tufos secos e marcas úmidas
  // diferenciam a grama da rua de barro sem depender apenas de vertex color.
  for (let i = 0; i < 180; i++) {
    const gx = random() * 512, gy = random() * 512;
    const stroke = `rgba(${54 + random() * 30},${70 + random() * 36},${30 + random() * 20},${.24 + random() * .24})`;
    const lw = .7 + random() * .8, dx = (random() - .5) * 7, dy = 3 + random() * 9;
    wrapDraw(gx, gy, 14, (ox, oy) => {
      x.strokeStyle = stroke; x.lineWidth = lw;
      x.beginPath(); x.moveTo(gx + ox, gy + oy);
      x.lineTo(gx + ox + dx, gy + oy - dy); x.stroke();
    });
  }
  for (let i = 0; i < 26; i++) {
    const mx = random() * 512, my = random() * 512, mr = 8 + random() * 20;
    const fill = `rgba(52,47,35,${.12 + random() * .13})`;
    wrapDraw(mx, my, mr, (ox, oy) => {
      x.fillStyle = fill;
      x.beginPath(); x.arc(mx + ox, my + oy, mr, 0, 7); x.fill();
    });
  }
  // CIGKV REALISMO — leitura a 1–3 m (olhar para baixo no desembarque):
  // pedrinhas com sombra, capim seco em leque, raízes finas e bolsões de
  // lama úmida com brilho frio. Campo de instrução em dia claro: terra
  // pisada e grama seca, nunca o musgo dominante da cidade fantasma.
  for (let i = 0; i < 240; i++) {
    const px = random() * 512, py = random() * 512, pr = .7 + random() * 1.9;
    const fill = `rgba(${126 + random() * 44},${112 + random() * 34},${88 + random() * 26},.72)`;
    wrapDraw(px, py, pr + 2, (ox, oy) => {
      x.fillStyle = 'rgba(40,34,24,.20)';
      x.beginPath(); x.arc(px + ox + pr * .5, py + oy + pr * .55, pr, 0, 7); x.fill();
      x.fillStyle = fill;
      x.beginPath(); x.arc(px + ox, py + oy, pr, 0, 7); x.fill();
    });
  }
  for (let i = 0; i < 210; i++) {
    const gx = random() * 512, gy = random() * 512;
    const blades = [];
    for (let b = 0; b < 5; b++) {
      const dry = random() < .42;
      blades.push({
        stroke: dry
          ? `rgba(${150 + random() * 34},${126 + random() * 26},${70 + random() * 18},${.20 + random() * .2})`
          : `rgba(${62 + random() * 28},${96 + random() * 34},${42 + random() * 20},${.18 + random() * .2})`,
        lw: .8 + random() * .7,
        cx: (random() - .5) * 9, cy: 5 + random() * 7,
        ex: (random() - .5) * 15, ey: 8 + random() * 11,
      });
    }
    wrapDraw(gx, gy, 22, (ox, oy) => {
      for (const bl of blades) {
        x.strokeStyle = bl.stroke; x.lineWidth = bl.lw;
        x.beginPath(); x.moveTo(gx + ox, gy + oy);
        x.quadraticCurveTo(gx + ox + bl.cx, gy + oy - bl.cy,
          gx + ox + bl.ex, gy + oy - bl.ey);
        x.stroke();
      }
    });
  }
  for (let i = 0; i < 26; i++) {
    const mx = random() * 512, my = random() * 512, mr = 7 + random() * 24;
    const a0 = .12 + random() * .12, a1 = .1 + random() * .1, a2 = .05 + random() * .07;
    wrapDraw(mx, my, mr, (ox, oy) => {
      const g = x.createRadialGradient(mx + ox, my + oy, 1, mx + ox, my + oy, mr);
      g.addColorStop(0, `rgba(48,44,34,${a0})`);
      g.addColorStop(.72, `rgba(62,58,42,${a1})`);
      g.addColorStop(1, 'rgba(62,58,42,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(mx + ox, my + oy, mr, 0, 7); x.fill();
      x.fillStyle = `rgba(168,190,204,${a2})`; // reflexo do céu claro na umidade
      x.beginPath(); x.arc(mx + ox - mr * .22, my + oy - mr * .24, mr * .34, 0, 7); x.fill();
    });
  }
  // CIGKV — camada macro de uso militar SEM faixa periódica (auditoria
  // faixa verde/quadriculado 2026-12-30): 7 faixas contínuas a cada
  // 72 px do tile, repetidas 56×, liam listra regular no G100 — ainda
  // mais sob o tint verde do Parque. Solo compactado de instrução agora
  // é trecho QUEBRADO: bolsões alongados irregulares, eixo levemente
  // inclinado, comprimento/posição livres, sem sulco contínuo de borda
  // a borda. wrapDraw fecha o tile; nenhum período p/ o olho travar.
  for (let i = 0; i < 16; i++) {
    const cx = random() * 512, cy = random() * 512;
    const len = 70 + random() * 150, wid = 9 + random() * 15;
    const ang = (random() - .5) * .5, alpha = .05 + random() * .05;
    const lobes = [];
    for (let l = 0; l < 6; l++) {
      const t = l / 5 - .5;
      lobes.push({
        dx: Math.cos(ang) * len * t + (random() - .5) * 10,
        dy: Math.sin(ang) * len * t + (random() - .5) * wid,
        r: wid * (.55 + random() * .5) * (1 - Math.abs(t) * .7),
      });
    }
    wrapDraw(cx, cy, len * .62, (ox, oy) => {
      for (const lobe of lobes) {
        const g = x.createRadialGradient(
          cx + lobe.dx + ox, cy + lobe.dy + oy, 1,
          cx + lobe.dx + ox, cy + lobe.dy + oy, lobe.r);
        g.addColorStop(0, `rgba(72,56,35,${alpha})`);
        g.addColorStop(1, 'rgba(72,56,35,0)');
        x.fillStyle = g;
        x.beginPath(); x.arc(cx + lobe.dx + ox, cy + lobe.dy + oy, lobe.r, 0, 7); x.fill();
      }
    });
  }
  // Pegadas e escoriações curtas quebram a faixa sem introduzir decal mesh.
  for (let i = 0; i < 110; i++) {
    const px = random() * 512, py = random() * 512;
    x.strokeStyle = `rgba(54,43,29,${.12 + random() * .12})`;
    x.lineWidth = .7 + random() * .8;
    const dx = 3 + random() * 9, dy = (random() - .5) * 3;
    const pad = x.lineWidth / 2 + 1;
    wrapDrawBounds(px - pad, py + Math.min(0, dy) - pad,
      px + dx + pad, py + Math.max(0, dy) + pad, (ox, oy) => {
        x.beginPath(); x.moveTo(px + ox, py + oy);
        x.lineTo(px + dx + ox, py + dy + oy); x.stroke();
      });
  }
  // CIGKV CHÃO GENUÍNO (veredito G100 2026-12-30 18:35: "pedras
  // realistas, mas em alguns pontos chão Roblox ainda"): os pontos
  // chapados eram massa lavada sem matéria. Agora o tile carrega a
  // coerência do clima travado (dia claro, poças e lama, rua de terra):
  // bolsões de lama úmida irregulares com reflexo de céu, placas de
  // lama seca rachada e cascalho agrupado — tudo wrapDraw, mesmo
  // canvas 512², zero textura/draw novo. Pedras elogiadas intactas.
  for (let i = 0; i < 34; i++) { // lama úmida: blob orgânico multi-círculo
    const mx = random() * 512, my = random() * 512, mr = 14 + random() * 34;
    const lobes = [];
    for (let l = 0; l < 5; l++) lobes.push({
      dx: (random() - .5) * mr * 1.1, dy: (random() - .5) * mr * .7,
      r: mr * (.38 + random() * .4),
    });
    const wet = .08 + random() * .08, sky = .05 + random() * .06; // véu, não disco (auditoria faixa/quadriculado)
    wrapDraw(mx, my, mr * 1.3, (ox, oy) => {
      for (const lobe of lobes) {
        const g = x.createRadialGradient(
          mx + lobe.dx + ox, my + lobe.dy + oy, 1,
          mx + lobe.dx + ox, my + lobe.dy + oy, lobe.r);
        g.addColorStop(0, `rgba(46,40,28,${wet})`);
        g.addColorStop(1, 'rgba(46,40,28,0)');
        x.fillStyle = g;
        x.beginPath(); x.arc(mx + lobe.dx + ox, my + lobe.dy + oy, lobe.r, 0, 7); x.fill();
      }
      // lâmina rasa refletindo o céu azul do dia claro (poça, não espelho duro)
      x.fillStyle = `rgba(150,180,205,${sky})`;
      x.beginPath();
      x.ellipse(mx - mr * .18 + ox, my - mr * .2 + oy, mr * .42, mr * .2, -.4, 0, 7);
      x.fill();
      x.fillStyle = `rgba(210,228,240,${sky * .7})`;
      x.beginPath();
      x.ellipse(mx - mr * .3 + ox, my - mr * .28 + oy, mr * .18, mr * .07, -.4, 0, 7);
      x.fill();
    });
  }
  for (let i = 0; i < 90; i++) { // placas de lama seca rachada
    const px = random() * 512, py = random() * 512, pr = 5 + random() * 13;
    const verts = [];
    const n = 5 + Math.floor(random() * 3);
    for (let v = 0; v < n; v++) {
      const a = (v / n) * Math.PI * 2, rr = pr * (.65 + random() * .5);
      verts.push([Math.cos(a) * rr, Math.sin(a) * rr * .72]);
    }
    const tone = random();
    const fill = tone < .5 ? `rgba(128,108,76,${.14 + random() * .14})`
      : `rgba(96,80,56,${.14 + random() * .14})`;
    wrapDraw(px, py, pr + 3, (ox, oy) => {
      x.fillStyle = fill;
      x.beginPath();
      verts.forEach(([vx, vy], vi) => vi
        ? x.lineTo(px + vx + ox, py + vy + oy)
        : x.moveTo(px + vx + ox, py + vy + oy));
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(44,36,24,.28)'; x.lineWidth = .8; x.stroke();
    });
  }
  for (let i = 0; i < 130; i++) { // cascalho agrupado (não speckle uniforme)
    const gx = random() * 512, gy = random() * 512;
    const stones = [];
    for (let st = 0; st < 6; st++) stones.push({
      dx: (random() - .5) * 16, dy: (random() - .5) * 10,
      r: .8 + random() * 2.2,
      fill: `rgba(${105 + random() * 55},${96 + random() * 44},${78 + random() * 34},.8)`,
    });
    wrapDraw(gx, gy, 14, (ox, oy) => {
      for (const st of stones) {
        x.fillStyle = 'rgba(38,32,22,.25)';
        x.beginPath(); x.arc(gx + st.dx + st.r * .5 + ox, gy + st.dy + st.r * .55 + oy, st.r, 0, 7); x.fill();
        x.fillStyle = st.fill;
        x.beginPath(); x.arc(gx + st.dx + ox, gy + st.dy + oy, st.r, 0, 7); x.fill();
      }
    });
  }
  noise(x, 512, 0.055, 0.5, true);
  return c;
}
export function groundTexture(repeat = 28, biome = null) { return tex(biomeGroundCanvas(biome), { repeat }); }

// ---- F49 — TERRENO POR BIOMA: a identidade do solo nasce da TEXTURA, não só
// do tint por vértice. Antes os 5 mundos compartilhavam a MESMA terra seca
// marrom (#6d5f45) e a bioma era sugerida por vertex colors — o solo de
// Barburhen e a areia de Arukheea liam como terra tingida em ângulo raso.
// Agora cada mundo tem canvas próprio, motivado fisicamente, com
// roughness/força de relevo próprias (barro rachado é fosco e áspero, areia
// cede, basalto queimado é áspero). Tint externo passa a ser opcional: o
// buildTerrain usa null e deixa textura + vertex colors carregarem a bioma —
// o groundTint do cenário continua servindo ao IBL (envmap) e ao minimapa.
//
// IDENTIDADE BARBURHEN (2026-12-13, veredito do Lucas no moto g(100): "ainda
// muito cinza") — a F49 deu a Barburhen um canvas de NEVE COMPACTADA
// (#c9cdd4), fora do cânone: o PDF/errata travam Barburhen em barro rachado
// #6E5138 com musgo vivo #3E7A34 dominante, "pouco concreto, pouco asfalto",
// a floresta tomando a cidade. A neve era a causa nº 1 do "cinza" no print —
// o chão inteiro lia branco-azulado. Canvas trocado p/ barro rachado + musgo
// (zero triângulos, maior ganho visual da frente).
export const GROUND_BIOMES = Object.freeze({
  // A1: strength (normal) 1.5→.8 — relevo forte lia pegada/ondulação de água
  CIGKV:     Object.freeze({ rough: .95, strength: .8,  label: 'grama seca · terra · trilhas úmidas · solo compactado' }),
  Barburhen: Object.freeze({ rough: .96, strength: 1.6,  label: 'barro rachado · musgo' }),
  Priadus:   Object.freeze({ rough: .97, strength: 1.7,  label: 'musgo · pântano' }),
  // CKESALTH REALISMO (12.3): o canvas era basalto quase-preto com fenda de
  // brasa — identidade antiga que contradizia o groundTint pinado
  // '#cdbb9d' (areia de refinaria), o meio-dia branco e a mesa clara.
  Ckesalth:  Object.freeze({ rough: .97, strength: 1.35, label: 'areia de refinaria · ondulação · crosta rachada' }),
  Arukheea:  Object.freeze({ rough: .95, strength: 1.15, label: 'areia clara de praia · maré' }),
});
export function groundBiomeParams(id) { return GROUND_BIOMES[id] ?? GROUND_BIOMES.CIGKV; }

// F50 — assinatura PBR por mundo: o chão já possui textura própria; este
// registro estende a mesma lógica às superfícies construídas, evitando que
// barro/musgo, pântano, deserto e basalto compartilhem o mesmo brilho
// plástico. Barburhen (identidade 2026-12-13): concreto/asfalto FOSCOS e
// raros (cânone "pouco concreto, pouco asfalto") — o perfil antigo
// (asphalt .58, env .62) era o brilho de gelo da bioma de neve removida.
export const BIOME_SURFACE_PROFILES = Object.freeze({
  CIGKV: Object.freeze({ concrete: .9, metal: .52, metalness: .38, asphalt: .86, env: SURFACE_ENV_INTENSITY }), // B2: env unificado c/ construções/chão
  Barburhen: Object.freeze({ concrete: .9, metal: .55, metalness: .4, asphalt: .88, env: .45 }),
  Priadus: Object.freeze({ concrete: .96, metal: .64, metalness: .28, asphalt: .9, env: .34 }),
  Ckesalth: Object.freeze({ concrete: .84, metal: .57, metalness: .5, asphalt: .78, env: .46 }),
  Arukheea: Object.freeze({ concrete: .74, metal: .4, metalness: .58, asphalt: .68, env: .7 }),
});
export function biomeSurfaceProfile(id) { return BIOME_SURFACE_PROFILES[id] ?? BIOME_SURFACE_PROFILES.CIGKV; }

// barro rachado com musgo invasor (W1 Barburhen — cânone: chão #6E5138,
// musgo vivo #3E7A34 dominante, "a floresta tomando a cidade"). Placas de
// lama seca separadas por rachaduras escuras, deriva de musgo por cima e
// manchas úmidas — lê barro+verde em ângulo raso, nunca cinza/branco.
// NOTA: só métodos presentes nos stubs de canvas dos testes (arc/lineTo...)
// — sem rotate/ellipse, que não existem em todos os stubs legados.
function crackedMudMossGroundCanvas(targetCtx = null, wrapPass = false) {
  const [c, x] = targetCtx ? [null, targetCtx] : canvas(512);
  if (!wrapPass) { x.fillStyle = '#6e5138'; x.fillRect(0, 0, 512, 512); } // barro canônico
  // variação do barro: placas mais claras/escuras de lama seca
  for (let i = 0; i < 1500; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(${122 + random() * 26},${92 + random() * 20},${62 + random() * 16},${.16 + random() * .24})`
      : r < .8 ? `rgba(${88 + random() * 20},${64 + random() * 16},${44 + random() * 12},${.16 + random() * .26})`
        : `rgba(${140 + random() * 24},${110 + random() * 18},${78 + random() * 14},${.1 + random() * .16})`;
    x.beginPath(); x.arc(random() * 512, random() * 512, 4 + random() * 26, 0, 7); x.fill();
  }
  // deriva de MUSGO vivo tomando o barro (dominante no cânone)
  for (let i = 0; i < 1100; i++) {
    const r = random();
    x.fillStyle = r < .5 ? `rgba(${62 + random() * 22},${122 + random() * 26},${52 + random() * 18},${.18 + random() * .3})`
      : r < .82 ? `rgba(${46 + random() * 18},${94 + random() * 22},${40 + random() * 14},${.16 + random() * .28})`
        : `rgba(${92 + random() * 26},${142 + random() * 24},${66 + random() * 18},${.12 + random() * .2})`;
    x.beginPath(); x.arc(random() * 512, random() * 512, 3 + random() * 22, 0, 7); x.fill();
  }
  // manchas úmidas escuras (chuva ácida / lama encharcada)
  for (let i = 0; i < 130; i++) {
    x.fillStyle = `rgba(${52 + random() * 14},${42 + random() * 10},${30 + random() * 8},${.14 + random() * .2})`;
    x.beginPath(); x.arc(random() * 512, random() * 512, 6 + random() * 30, 0, 7); x.fill();
  }
  // rachaduras do barro seco (polígonos de lama — mesma gramática do lago seco)
  x.strokeStyle = 'rgba(46,32,20,.62)'; x.lineWidth = 1.8;
  for (let i = 0; i < 30; i++) {
    x.beginPath();
    const cx = random() * 512, cy = random() * 512;
    const n = 5 + (random() * 3 | 0);
    for (let s = 0; s <= n; s++) {
      const a = (s / n) * Math.PI * 2;
      const rr = 18 + random() * 34;
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr;
      s === 0 ? x.moveTo(fx, fy) : x.lineTo(fx, fy);
    }
    x.stroke();
  }
  // fissuras finas ligando as placas
  x.strokeStyle = 'rgba(52,38,24,.5)'; x.lineWidth = 1;
  for (let i = 0; i < 22; i++) {
    x.beginPath();
    let px = random() * 512, py = random() * 512;
    x.moveTo(px, py);
    for (let s = 0; s < 6; s++) { px += (random() - .5) * 70; py += (random() - .5) * 70; x.lineTo(px, py); }
    x.stroke();
  }
  // tufos de capim atravessando as rachaduras (grama invasora do cânone)
  for (let i = 0; i < 130; i++) {
    x.strokeStyle = `rgba(${86 + random() * 30},${124 + random() * 26},${58 + random() * 18},${.35 + random() * .3})`;
    x.lineWidth = 1;
    const gx = random() * 512, gy = random() * 512;
    for (let b = 0; b < 4; b++) {
      x.beginPath(); x.moveTo(gx, gy);
      x.lineTo(gx + (random() - .5) * 8, gy - 3 - random() * 6); x.stroke();
    }
  }
  // CIDADE FANTASMA (2026-12-13, veredito "chão pintado, sem textura"):
  // microdetalhe próximo — pedrinhas com sombra própria, raízes finas,
  // bolsões de musgo com brilho de topo e lábio claro nas rachaduras. É o
  // que o olho lê a 1–3 m quando o jogador olha para baixo.
  for (let i = 0; i < 520; i++) {
    const px = random() * 512, py = random() * 512, pr = .8 + random() * 2.6;
    x.fillStyle = 'rgba(38,28,18,.5)';
    x.beginPath(); x.arc(px + pr * .5, py + pr * .55, pr, 0, 7); x.fill();
    x.fillStyle = `rgba(${118 + random() * 42},${104 + random() * 34},${82 + random() * 26},.75)`;
    x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  }
  x.lineWidth = 1.1;
  for (let i = 0; i < 90; i++) {
    x.strokeStyle = `rgba(${58 + random() * 20},${42 + random() * 14},${26 + random() * 10},${.4 + random() * .3})`;
    x.beginPath();
    let px = random() * 512, py = random() * 512;
    x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += (random() - .5) * 34; py += (random() - .5) * 34; x.lineTo(px, py); }
    x.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const px = random() * 512, py = random() * 512, pr = 2 + random() * 6;
    x.fillStyle = `rgba(${34 + random() * 16},${74 + random() * 22},${30 + random() * 14},.55)`;
    x.beginPath(); x.arc(px, py + pr * .3, pr, 0, 7); x.fill();
    x.fillStyle = `rgba(${96 + random() * 34},${150 + random() * 30},${72 + random() * 22},.5)`;
    x.beginPath(); x.arc(px - pr * .25, py - pr * .3, pr * .62, 0, 7); x.fill();
  }
  // lábio claro de lama seca ao lado das fissuras (profundidade por luz)
  x.strokeStyle = 'rgba(168,132,92,.4)'; x.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    x.beginPath();
    let px = random() * 512, py = random() * 512;
    x.moveTo(px + 2, py + 2);
    for (let k = 0; k < 6; k++) { px += (random() - .5) * 64; py += (random() - .5) * 64; x.lineTo(px + 2, py + 2); }
    x.stroke();
  }
  if (!targetCtx) noise(x, 512, 0.09);
  return c;
}

// musgo escuro de pântano com poças e raízes (W2 Priadus)
function mossGroundCanvas(targetCtx = null, wrapPass = false) {
  const [c, x] = targetCtx ? [null, targetCtx] : canvas(512);
  if (!wrapPass) { x.fillStyle = '#3c4a33'; x.fillRect(0, 0, 512, 512); }
  for (let i = 0; i < 2400; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(${58 + random() * 22},${76 + random() * 24},${48 + random() * 18},${.2 + random() * .3})`
      : r < .8 ? `rgba(${40 + random() * 16},${52 + random() * 16},${34 + random() * 14},${.18 + random() * .26})`
        : `rgba(${88 + random() * 24},${102 + random() * 22},${60 + random() * 18},${.1 + random() * .2})`;
    x.beginPath(); x.arc(random() * 512, random() * 512, 3 + random() * 20, 0, 7); x.fill();
  }
  // poças rasas (borda orgânica, água mais escura ao centro)
  for (let i = 0; i < 10; i++) {
    const px = random() * 512, py = random() * 512, pr = 14 + random() * 30;
    const g = x.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, 'rgba(16,24,20,.85)');
    g.addColorStop(.75, 'rgba(22,32,26,.5)');
    g.addColorStop(1, 'rgba(28,40,30,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  }
  // raízes/raízes submersas
  x.strokeStyle = 'rgba(24,30,20,.45)'; x.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) {
    x.beginPath();
    let px = random() * 512, py = random() * 512;
    x.moveTo(px, py);
    for (let s = 0; s < 7; s++) { px += (random() - .5) * 60; py += (random() - .5) * 60; x.quadraticCurveTo(px + 6, py - 6, px, py); }
    x.stroke();
  }
  if (!targetCtx) noise(x, 512, 0.08);
  return c;
}

// CKESALTH REALISMO (12.3) — areia de refinaria modelada (W3): ondulação de
// vento legível, pedrinhas, placas de crosta rachada pelo sol e manchas de
// óleo esparsas (a refinaria vaza para o deserto). Substitui o basalto
// quase-preto com fenda de brasa, que contradizia o groundTint pinado
// '#cdbb9d', o meio-dia de sol branco e a mesa estratificada clara — o chão
// lia "terra de lava", não o deserto das almas esquecidas.
function desertSandGroundCanvas(targetCtx = null, wrapPass = false) {
  const [c, x] = targetCtx ? [null, targetCtx] : canvas(512);
  if (!wrapPass) { x.fillStyle = '#c2aa80'; x.fillRect(0, 0, 512, 512); } // areia de refinaria (perto do tint pinado, um tom abaixo p/ contraste)
  // massa: manchas quentes/frias grandes quebram a cor única do tile
  for (let i = 0; i < 900; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(${176 + random() * 30},${148 + random() * 24},${104 + random() * 20},${.14 + random() * .22})`
      : r < .8 ? `rgba(${206 + random() * 26},${182 + random() * 22},${136 + random() * 20},${.12 + random() * .2})`
        : `rgba(${148 + random() * 24},${120 + random() * 20},${82 + random() * 16},${.1 + random() * .18})`;
    x.beginPath(); x.arc(random() * 512, random() * 512, 3 + random() * 24, 0, 7); x.fill();
  }
  // ondulação de vento: cristas senoidais claro/sombra (ripple de duna) —
  // polilinha moveTo/lineTo, compatível com os stubs de canvas dos testes
  // PADRÃO CIGKV (solo sem grade): 32 bandas × 16 px = 512 exatos e
  // senoides com período divisor do tile (2π·2/512 e 2π/512) — a crista
  // fecha na emenda; no wrapPass as bandas não redesenham (já tileáveis).
  for (let band = 0; !wrapPass && band < 32; band++) {
    const y0 = band * 16 - 8;
    x.fillStyle = band % 2 ? 'rgba(228,206,162,.34)' : 'rgba(158,130,88,.3)';
    x.beginPath();
    x.moveTo(-4, y0);
    for (let px = 0; px <= 516; px += 36) x.lineTo(px, y0 + Math.sin(px * .02454 + band * 1.9) * 6);
    x.lineTo(516, y0 + 8);
    for (let px = 516; px >= -4; px -= 36) x.lineTo(px, y0 + 8 + Math.sin(px * .01227 + band * 2.4) * 6);
    x.closePath(); x.fill();
  }
  // crosta rachada: placas poligonais de areia cozida com junta escura
  for (let i = 0; i < 26; i++) {
    const cx = random() * 512, cy = random() * 512;
    const n = 5 + (random() * 3 | 0);
    x.beginPath();
    for (let s2 = 0; s2 <= n; s2++) {
      const a = (s2 / n) * Math.PI * 2;
      const rr = 14 + random() * 30;
      const fx = cx + Math.cos(a) * rr, fy = cy + Math.sin(a) * rr * .8;
      if (s2 === 0) x.moveTo(fx, fy); else x.lineTo(fx, fy);
    }
    x.fillStyle = `rgba(${198 + random() * 24},${172 + random() * 20},${128 + random() * 18},${.16 + random() * .16})`;
    x.fill();
    x.strokeStyle = 'rgba(96,74,46,.42)'; x.lineWidth = 1.6;
    x.stroke();
  }
  // manchas de óleo: vazamento antigo escurece a areia (esparso — a lagoa
  // em chamas é o patch; aqui é só a assinatura da refinaria no solo)
  for (let i = 0; i < 14; i++) {
    const gx = random() * 512, gy = random() * 512, gr = 10 + random() * 30;
    const g = x.createRadialGradient(gx, gy, 2, gx, gy, gr);
    g.addColorStop(0, `rgba(30,24,16,${.2 + random() * .22})`);
    g.addColorStop(1, 'rgba(30,24,16,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
  }
  // pedrinhas e grão grosso
  for (let i = 0; i < 650; i++) {
    x.fillStyle = random() < .5
      ? `rgba(${120 + random() * 40},${100 + random() * 32},${70 + random() * 24},${.3 + random() * .3})`
      : `rgba(${232 + random() * 18},${214 + random() * 16},${176 + random() * 18},${.24 + random() * .3})`;
    x.fillRect(random() * 512, random() * 512, 1 + random() * 3, 1 + random() * 2.4);
  }
  // fiapos de capim seco dourado presos na areia
  x.lineWidth = 1.1;
  for (let i = 0; i < 130; i++) {
    const gx = random() * 512, gy = random() * 512;
    x.strokeStyle = `rgba(${150 + random() * 40},${124 + random() * 30},${64 + random() * 20},${.3 + random() * .3})`;
    x.beginPath(); x.moveTo(gx, gy);
    x.lineTo(gx + (random() - .5) * 10, gy - 3 - random() * 6);
    x.stroke();
  }
  if (!targetCtx) noise(x, 512, 0.07);
  return c;
}

// areia clara de praia (W4 Arukheea — Lucas 2026-12-24: "estamos falando
// de uma praia ... areia clara"; supersede a rocha costeira escura do
// porto cinza). Grão fino claro, ondulação de maré, conchas e manchas
// levemente molhadas — nunca pedra escura.
function beachSandGroundCanvas(targetCtx = null, wrapPass = false) {
  const [c, x] = targetCtx ? [null, targetCtx] : canvas(512);
  if (!wrapPass) { x.fillStyle = '#e3d3a8'; x.fillRect(0, 0, 512, 512); } // areia clara
  for (let i = 0; i < 2600; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(${238 + random() * 14},${222 + random() * 14},${178 + random() * 20},${.14 + random() * .24})`
      : r < .78 ? `rgba(${205 + random() * 24},${186 + random() * 22},${138 + random() * 22},${.14 + random() * .24})`
        : r < .93 ? `rgba(${176 + random() * 26},${156 + random() * 24},${108 + random() * 22},${.1 + random() * .18})`
          : `rgba(${250 + random() * 5},${246 + random() * 6},${232 + random() * 14},${.2 + random() * .3})`; // concha/coral claro
    x.beginPath(); x.arc(random() * 512, random() * 512, 2 + random() * 14, 0, 7); x.fill();
  }
  // ondulação de maré: linhas suaves de areia compactada
  x.lineWidth = 2.2;
  for (let i = 0; i < 16; i++) {
    const y0 = random() * 512, amp = 4 + random() * 9, ph = random() * 7;
    x.strokeStyle = `rgba(188,164,116,${.12 + random() * .16})`;
    x.beginPath();
    for (let px = 0; px <= 512; px += 32) {
      const py = y0 + Math.sin(px * .02 + ph) * amp;
      px === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
    }
    x.stroke();
  }
  // grão fino
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${150 + random() * 80},${130 + random() * 70},${84 + random() * 50},${.12 + random() * .22})`;
    x.fillRect(random() * 512, random() * 512, 1 + random() * 2.2, 1 + random() * 2.2);
  }
  // manchas levemente molhadas (maré), claras — nunca poça escura de porto
  for (let i = 0; i < 7; i++) {
    const px = random() * 512, py = random() * 512, pr = 14 + random() * 30;
    const g = x.createRadialGradient(px, py, 2, px, py, pr);
    g.addColorStop(0, 'rgba(196,172,122,.34)');
    g.addColorStop(.75, 'rgba(206,184,134,.16)');
    g.addColorStop(1, 'rgba(214,194,146,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  }
  if (!targetCtx) noise(x, 512, 0.05);
  return c;
}

const BIOME_CANVASES = {
  CIGKV: groundCanvas,
  Barburhen: crackedMudMossGroundCanvas,
  Priadus: mossGroundCanvas,
  Ckesalth: desertSandGroundCanvas,
  Arukheea: beachSandGroundCanvas,
};
const GROUND_NOISE = { Barburhen: .09, Priadus: .08, Ckesalth: .07, Arukheea: .08 };
function biomeGroundCanvas(biome) {
  const fn = BIOME_CANVASES[biome] ?? BIOME_CANVASES.CIGKV;
  if (biome === 'CIGKV' || !BIOME_CANVASES[biome]) return fn(); // CIGKV já tileável (wrapDraw #604)
  const [c, x] = canvas(512);
  if (typeof x.save !== 'function' || typeof x.clip !== 'function'
      || typeof x.translate !== 'function' || typeof x.rect !== 'function') return fn();
  // PADRÃO CIGKV (auditoria 2026-12-19): os canvas dos outros mundos
  // cortavam primitivas na borda e a emenda repetia como grade — o
  // defeito que o #604 corrigiu só no CIGKV. Replay determinístico:
  // mesma seed, 8 passes deslocados de ±512 recortados às faixas de
  // borda (64 px > maior raio de primitiva) replicam o que cruzava a
  // emenda na borda oposta, sem redesenhar o miolo (alpha intacto) e
  // sem mudar o estado final da seed (downstream idêntico).
  const seed0 = textureSeed;
  fn(x);
  const EDGE = 64;
  for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
    if (!dx && !dy) continue;
    textureSeed = seed0;
    x.save();
    x.beginPath();
    x.rect(dx < 0 ? 0 : dx > 0 ? 512 - EDGE : 0,
           dy < 0 ? 0 : dy > 0 ? 512 - EDGE : 0,
           dx ? EDGE : 512, dy ? EDGE : 512);
    x.clip();
    x.translate(dx, dy);
    fn(x, true);
    x.restore();
  }
  noise(x, 512, GROUND_NOISE[biome] ?? .08);
  return c;
}
// Roughness derivada da luminância: barro úmido escuro reflete mais
// (poça/lama encharcada), musgo claro é fosco. Sem mapa próprio o chão
// inteiro tinha o mesmo brilho — metade do aspecto "pintado".
function roughnessMapFromCanvas(srcCanvas, floor = .34) {
  // B2 — 128² em vez de 512²: roughness é baixa frequência (bilinear
  // suaviza) e a economia (~1,3 MB c/ mips) paga os roughnessMaps
  // derivados das construções sem estourar o teto low de 48 MB.
  const size = srcCanvas.width, outSize = 128, step = Math.max(1, Math.floor(size / outSize));
  const src = srcCanvas.getContext('2d').getImageData(0, 0, size, size).data;
  const out = document.createElement('canvas');
  out.width = out.height = outSize;
  const octx = out.getContext('2d');
  const img = octx.createImageData(outSize, outSize);
  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const i = ((y * step) * size + (x * step)) * 4;
      const lum = (src[i] * .299 + src[i + 1] * .587 + src[i + 2] * .114) / 255;
      const green = src[i + 1] > src[i] * 1.12;
      const rough = Math.max(floor, Math.min(1, .42 + lum * .62 + (green ? .22 : 0)));
      const o = (y * outSize + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = rough * 255;
      img.data[o + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropyCap;
  return t;
}
export function groundMaterial(repeat = 28, tint = null, biome = null) {
  const p = groundBiomeParams(biome);
  const c = biomeGroundCanvas(biome);
  const mat = pbr(c, { repeat, rough: p.rough, strength: p.strength, extra: tint ? { color: new THREE.Color(tint) } : {} });
  if (biome) { // PADRÃO CIGKV: micro-relevo/roughness em TODOS os mundos (Priadus/Arukheea faltavam)
    // roughness própria + bump de micro-relevo próximo: lama úmida reflete,
    // grama seca é fosca — sem isto o chão inteiro tem o mesmo brilho
    // plástico (metade do "pintado/Roblox" no primeiro quadro).
    // CKESALTH: a ondulação/crosta ganha relevo e a mancha de óleo reflete
    // rasante sob o sol alto (roughness derivada da luminância).
    // A1 — piso de roughness do CIGKV: roughnessMap MULTIPLICA no three;
    // o piso histórico .34/.42 virava roughness final ~.48 no chão inteiro
    // = brilho de areia molhada sob o sol baixo (auditoria 2026-12-18).
    // Piso .78 → final .74–.95: terra seca fosca, umidade só onde o chão
    // por setor a declara (Parque/Urbano, no shader). Outros mundos: piso
    // histórico intacto.
    mat.roughnessMap = roughnessMapFromCanvas(c, biome === 'CIGKV' ? .78 : .34);
    mat.roughnessMap.repeat.set(repeat, repeat);
    mat.bumpMap = mat.map;
    mat.bumpScale = biome === 'Barburhen' ? .55 : biome === 'Ckesalth' ? .5 : biome === 'Priadus' ? .45 : biome === 'Arukheea' ? .55 : .16; // A1: bump .42 carimbava "pegada" no tile
    mat.userData.groundDetail = `${biome.toLowerCase()}-micro`;
    if (biome === 'CIGKV') mat.userData.groundProfile = 'training-field-compacted-lanes';
    if (biome === 'Priadus') mat.userData.groundProfile = 'swamp-drowned-jungle'; // A2
  }
  // B2 — anti-repetição macro do tile (56× em 984 m) + chão por setor
  // (tint/gramática/roughness por distrito e perímetro, transição
  // ondulada): mesmo onBeforeCompile, zero textura/draw/tri novo.
  // CIGKV = A1; Priadus = A2 (padrão A1, SSOT PRIADUS_SECTOR_GROUND);
  // os outros mundos têm cobertura modelada própria.
  if (biome === 'CIGKV') applySectorGround(mat, { strength: .13, roughAmount: .1 });
  if (biome === 'Priadus') applyPriadusSectorGround(mat, { strength: .13, roughAmount: .1 });
  return mat;
}

// ---- asfalto (praças/estradas) ----
function asphaltCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#3c3d40'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(${random() < .5 ? 20 : 78},${random() < .5 ? 20 : 78},${random() < .5 ? 22 : 82},.22)`;
    x.fillRect(random() * 256, random() * 256, 1 + random() * 4, 1 + random() * 4);
  }
  noise(x, 256, 0.07);
  return c;
}
export function asphaltTexture(repeat = 6) { return tex(asphaltCanvas(), { repeat }); }
export function asphaltMaterial(repeat = 6, biome = null) {
  return pbr(asphaltCanvas(), { repeat, rough: biomeSurfaceProfile(biome).asphalt, strength: 1.7, roughVar: .4 });
}

// ---- nuvem (sprite com alpha procedural) ----
export function cloudTexture() {
  const [c, x] = canvas(256);
  x.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const cx = 40 + random() * 176, cy = 90 + random() * 76;
    const r = 18 + random() * 42;
    const g = x.createRadialGradient(cx, cy, 2, cx, cy, r);
    const a = .05 + random() * .09;
    g.addColorStop(0, `rgba(236,222,214,${a})`);
    g.addColorStop(1, 'rgba(236,222,214,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- janelas de prédio (emissivas fracas) ----
export function windowsTexture({ broken = false, seed = 1, mode = null } = {}) {
  // CIGKV REALISMO: 'abandoned' = vila militar no fim de tarde dourado — nenhuma
  // janela acesa, vidro sujo refletindo o céu, algumas tapadas/quebradas,
  // escorrido leve sob o peitoril. A grade uniforme 12% acesa com emissive
  // era o xadrez mais visível do mundo. 'broken' (Barburhen) e o caminho
  // histórico 'lit' ficam intactos.
  const abandoned = mode === 'abandoned';
  // CKESALTH REALISMO: 'desert' = fachada de resort/refinaria ao MEIO-DIA —
  // reboco cor de areia desbotado, vidro escuro refletindo o céu branco,
  // persiana/tábua e deriva de areia no peitoril. NENHUMA janela acesa:
  // o caminho histórico 'lit' com emissive ao sol alto era o xadrez do W3.
  const desert = mode === 'desert';
  // ARUKHEEA REALISMO: 'harbor' = fachada de porto cinza encoberto — vidro
  // escuro salgado refletindo o céu cinza, grade de cela/tábua em parte dos
  // vãos, ferrugem escorrida e musgo de base. NENHUMA janela acesa: a luz
  // perpétua do Sol da Noite é LOCAL à prisão (holofotes da vitrine), não
  // grade emissiva pela ilha — o 'lit' histórico era o xadrez do W4.
  const harbor = mode === 'harbor';
  const weatheredFacade = broken || abandoned || desert || harbor;
  const [c, x] = canvas(256);
  x.fillStyle = broken ? '#3a3833' : desert ? '#7d6c50' : harbor ? '#4c4f4c' : abandoned ? '#4a463e' : '#2e3238'; x.fillRect(0, 0, 256, 256);
  // fachada envelhecida é semeada localmente: variante por prédio,
  // determinística e independente da ordem de build ('lit' mantém histórico)
  const rnd = weatheredFacade ? rngFromSeed(hashSeedKey(`windows-${desert ? 'desert' : harbor ? 'harbor' : abandoned ? 'abandoned' : 'broken'}:${seed}`)) : random;
  if (weatheredFacade) {
    // fachada fantasma: umidade, descascado e musgo com contraste legível
    // (antes: alpha .2 — sumia a 20 m e a parede lia lisa/regular)
    for (let i = 0; i < 70; i++) {
      const gx = rnd() * 256, gy = rnd() * 256, gr = 12 + rnd() * 46;
      const g = x.createRadialGradient(gx, gy, 2, gx, gy, gr);
      // CIGKV: umidade/poeira dominam; musgo é tempero, não identidade
      g.addColorStop(0, desert
        ? (rnd() < .5 ? `rgba(232,216,180,${.16 + rnd() * .2})` : `rgba(84,64,40,${.18 + rnd() * .2})`)
        : rnd() < (abandoned ? .24 : harbor ? .35 : .55) ? `rgba(52,74,38,${.2 + rnd() * .22})` : `rgba(30,28,24,${.24 + rnd() * .22})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
    }
    for (let i = 0; i < 7; i++) { // remendo descascado / tijolo aparente
      const px = rnd() * 220, py = rnd() * 220, pw = 22 + rnd() * 44, ph = 16 + rnd() * 34;
      x.fillStyle = desert
        ? (rnd() < .5 ? 'rgba(146,110,74,.5)' : 'rgba(214,196,158,.4)')
        : rnd() < .5 ? 'rgba(118,68,46,.48)' : 'rgba(150,142,126,.34)';
      x.fillRect(px, py, pw, ph);
      x.strokeStyle = 'rgba(20,18,15,.65)'; x.lineWidth = 2; x.strokeRect(px, py, pw, ph);
    }
    for (let i = 0; i < 6; i++) { // rachadura de fachada
      let px = rnd() * 256, py = rnd() * 150;
      x.strokeStyle = 'rgba(18,17,15,.8)'; x.lineWidth = 2.4;
      x.beginPath(); x.moveTo(px, py);
      for (let k2 = 0; k2 < 5; k2++) { px += (rnd() - .5) * 36; py += 14 + rnd() * 26; x.lineTo(px, py); }
      x.stroke();
    }
  }
  for (let wy = 10; wy < 246; wy += 32) {
    for (let wx = 8; wx < 246; wx += 28) {
      const lit = rnd();
      if (abandoned || desert || harbor) {
        // vidro de dia: céu refletido em gradiente, sujeira, trinca ou tábua
        const state = rnd();
        if (state < .14) {
          x.fillStyle = '#11161a'; x.fillRect(wx, wy, 18, 22); // vão escuro
          x.fillStyle = '#5d4630';
          x.fillRect(wx - 1, wy + 4, 20, 4);
          x.fillRect(wx - 1, wy + 14, 20, 4);
        } else {
          const g = x.createLinearGradient(wx, wy, wx + 18, wy + 22);
          g.addColorStop(0, desert ? (state < .62 ? '#a8b4ac' : '#7d8478') : harbor ? (state < .62 ? '#8b979c' : '#626e72') : state < .62 ? '#7d97a8' : '#546672');
          g.addColorStop(.55, desert ? (state < .62 ? '#56584c' : '#3e4038') : harbor ? (state < .62 ? '#3c464a' : '#2c3438') : state < .62 ? '#3d4c56' : '#2c363e');
          g.addColorStop(1, desert ? '#2a2822' : '#161c20');
          x.fillStyle = g; x.fillRect(wx, wy, 18, 22);
          x.fillStyle = `rgba(196,214,226,${.1 + rnd() * .16})`;
          x.beginPath();
          x.moveTo(wx + 2, wy + 22); x.lineTo(wx + 10, wy); x.lineTo(wx + 15, wy); x.lineTo(wx + 7, wy + 22);
          x.closePath(); x.fill(); // faixa de reflexo do céu claro
          if (state >= .82) { // trinca de impacto
            x.strokeStyle = 'rgba(210,220,222,.5)'; x.lineWidth = 1;
            const cx = wx + 4 + rnd() * 10, cy = wy + 5 + rnd() * 12;
            x.beginPath();
            x.moveTo(wx + 1, wy + 21); x.lineTo(cx, cy); x.lineTo(wx + 17, wy + 4 + rnd() * 16);
            x.moveTo(cx, cy); x.lineTo(wx + 2 + rnd() * 14, wy + 21);
            x.stroke();
          }
        }
        // caixilho + montante central: janela de verdade, não retângulo
        x.fillStyle = 'rgba(24,24,22,.72)';
        x.fillRect(wx + 8, wy, 2, 22);
        x.fillRect(wx, wy + 10, 18, 2);
        if (harbor && state >= .68 && state < .82) {
          // grade de cela enferrujada em parte dos vãos (ilha-prisão)
          x.fillStyle = 'rgba(96,52,28,.85)';
          for (const bx of [3, 8, 13]) x.fillRect(wx + bx, wy, 2, 22);
        }
      } else if (broken) {
        // cidade fantasma: NENHUMA janela acesa; vidro quebrado/escuro,
        // algumas tapadas com tábuas — prédio ocupado nunca mais
        x.fillStyle = lit < .34 ? '#0d1114' : lit < .62 ? '#232a2e' : lit < .82 ? '#3d4442' : '#171c1a';
        x.fillRect(wx, wy, 18, 22);
        if (lit >= .82) {
          x.fillStyle = '#5d4630';
          x.fillRect(wx - 1, wy + 3, 20, 4);
          x.fillRect(wx - 1, wy + 13, 20, 4);
        } else if (lit < .34 && rnd() < .6) {
          x.strokeStyle = 'rgba(150,160,158,.34)'; x.lineWidth = 1;
          const cx = wx + 4 + rnd() * 10, cy = wy + 5 + rnd() * 12;
          x.beginPath();
          x.moveTo(wx + 1, wy + 21); x.lineTo(cx, cy); x.lineTo(wx + 17, wy + 4 + rnd() * 16);
          x.moveTo(cx, cy); x.lineTo(wx + 2 + rnd() * 14, wy + 21);
          x.stroke();
        }
      } else {
        x.fillStyle = lit < .12 ? '#ffd28a' : lit < .3 ? '#5a6b78' : '#1a2026';
        x.fillRect(wx, wy, 18, 22);
      }
      x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 2;
      x.strokeRect(wx, wy, 18, 22);
      if (weatheredFacade) {
        // escorrido sob o peitoril + musgo no canto: a janela denuncia a parede
        const g = x.createLinearGradient(0, wy + 22, 0, wy + 52);
        g.addColorStop(0, desert
          ? `rgba(150,116,72,${.26 + rnd() * .16})` // poeira/areia escorrendo do peitoril
          : harbor
            ? `rgba(110,58,30,${.3 + rnd() * .2})` // ferrugem das grades escorrendo
            : rnd() < (abandoned ? .22 : .4)
            ? `rgba(110,58,30,${abandoned ? .24 : .38})` : `rgba(34,40,30,${abandoned ? .24 : .38})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(wx + 1, wy + 22); x.lineTo(wx + 17, wy + 22);
        x.lineTo(wx + 12, wy + 52); x.lineTo(wx + 6, wy + 52);
        x.closePath(); x.fill();
        if (!desert && rnd() < (abandoned ? .2 : .45)) {
          x.fillStyle = 'rgba(58,92,44,.42)';
          x.beginPath(); x.arc(wx + rnd() * 18, wy + 20 + rnd() * 4, 2 + rnd() * 3.4, 0, 7); x.fill();
        }
      }
    }
  }
  if (weatheredFacade) { // pé da fachada: musgo + sujeira (repeatY=1 nas bandas)
    const g = x.createLinearGradient(0, 196, 0, 256);
    g.addColorStop(0, desert ? 'rgba(196,164,112,0)' : 'rgba(40,58,32,0)');
    g.addColorStop(1, desert ? 'rgba(196,164,112,.55)' : harbor ? 'rgba(36,52,40,.6)' : abandoned ? 'rgba(52,50,38,.5)' : 'rgba(40,58,32,.62)');
    x.fillStyle = g; x.fillRect(0, 196, 256, 60);
  }
  return tex(c, {});
}

// ---- caixa de madeira ----
export function crateTexture() {
  const [c, x] = canvas(128);
  x.fillStyle = '#7d6038'; x.fillRect(0, 0, 128, 128);
  // tábuas horizontais com veio, nós e tons vizinhos
  for (let r = 0; r < 4; r++) {
    const y0 = r * 32;
    x.fillStyle = random() < .5 ? 'rgba(255,236,200,.08)' : 'rgba(24,16,8,.1)';
    x.fillRect(0, y0, 128, 32);
    x.fillStyle = 'rgba(30,20,10,.55)'; x.fillRect(0, y0, 128, 2.4);
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(62,42,20,${.14 + random() * .2})`; x.lineWidth = 1;
      const y = y0 + 4 + random() * 25;
      x.beginPath(); x.moveTo(0, y);
      x.quadraticCurveTo(64, y + (random() - .5) * 5, 128, y + (random() - .5) * 4); x.stroke();
    }
    if (random() < .8) {
      x.fillStyle = 'rgba(36,24,12,.6)';
      x.beginPath(); x.arc(14 + random() * 100, y0 + 8 + random() * 16, 2 + random() * 2.4, 0, 7); x.fill();
    }
  }
  // sarrafos de reforço + pregos enferrujados
  x.strokeStyle = 'rgba(52,36,18,.85)'; x.lineWidth = 9;
  x.strokeRect(6, 6, 116, 116);
  x.lineWidth = 7;
  x.beginPath(); x.moveTo(8, 120); x.lineTo(120, 8); x.stroke();
  for (const [nx, ny] of [[10, 10], [118, 10], [10, 118], [118, 118], [64, 10], [64, 118]]) {
    x.fillStyle = 'rgba(96,52,26,.9)';
    x.beginPath(); x.arc(nx, ny, 2.6, 0, 7); x.fill();
    x.fillStyle = 'rgba(30,24,20,.8)';
    x.beginPath(); x.arc(nx, ny, 1.2, 0, 7); x.fill();
  }
  // estêncil militar gasto (retângulo + barras, sem texto legível inventado)
  x.strokeStyle = 'rgba(226,220,198,.34)'; x.lineWidth = 2.4;
  x.strokeRect(38, 46, 52, 30);
  x.fillStyle = 'rgba(226,220,198,.3)';
  x.fillRect(45, 54, 38, 4); x.fillRect(45, 63, 26, 4);
  // lama e umidade subindo da base
  const g = x.createLinearGradient(0, 128, 0, 88);
  g.addColorStop(0, 'rgba(42,36,24,.62)'); g.addColorStop(1, 'rgba(42,36,24,0)');
  x.fillStyle = g; x.fillRect(0, 88, 128, 40);
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(52,44,28,${.2 + random() * .35})`;
    x.fillRect(random() * 128, 128 - Math.pow(random(), 1.7) * 42, 1.5 + random() * 3, 1.5 + random() * 3);
  }
  noise(x, 128, 0.1);
  return tex(c, {});
}

// CIGKV REALISMO — rua de terra da vila: sulcos de roda, pedras, lama
// úmida nas depressões e capim seco invadindo as bordas. A faixa marrom
// chapada anterior lia como tapete de maquete no primeiro quadro.
function dirtRoadCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#6f5638'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(122,96,62,${.16 + random() * .26})`
      : r < .8 ? `rgba(88,68,44,${.18 + random() * .28})`
        : `rgba(140,116,80,${.12 + random() * .2})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 2 + random() * 17, 0, 7); x.fill();
  }
  // sulcos de roda (duas faixas escuras onduladas ao longo do eixo V)
  for (const cx of [72, 184]) {
    for (let pass = 0; pass < 3; pass++) {
      x.strokeStyle = `rgba(46,36,24,${.34 - pass * .09})`;
      x.lineWidth = 17 - pass * 4.5;
      x.beginPath();
      for (let y = -8; y <= 264; y += 16) {
        const xx = cx + Math.sin(y * .045 + cx) * 5 + (random() - .5) * 3;
        y === -8 ? x.moveTo(xx, y) : x.lineTo(xx, y);
      }
      x.stroke();
    }
    x.strokeStyle = 'rgba(168,140,96,.34)'; x.lineWidth = 2.4;
    x.beginPath();
    for (let y = -8; y <= 264; y += 16) {
      const xx = cx - 11 + Math.sin(y * .045 + cx) * 5;
      y === -8 ? x.moveTo(xx, y) : x.lineTo(xx, y);
    }
    x.stroke();
  }
  // pedras e torrões com sombra própria
  for (let i = 0; i < 340; i++) {
    const px = random() * 256, py = random() * 256, pr = .8 + random() * 2.8;
    x.fillStyle = 'rgba(38,30,20,.5)';
    x.beginPath(); x.arc(px + pr * .5, py + pr * .55, pr, 0, 7); x.fill();
    x.fillStyle = `rgba(${124 + random() * 42},${106 + random() * 32},${80 + random() * 24},.78)`;
    x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  }
  // depressões úmidas (a poça nasce nelas) + capim nas bordas
  for (let i = 0; i < 20; i++) {
    const mx = random() * 256, my = random() * 256, mr = 8 + random() * 24;
    const g = x.createRadialGradient(mx, my, 1, mx, my, mr);
    g.addColorStop(0, `rgba(44,40,30,${.24 + random() * .2})`);
    g.addColorStop(1, 'rgba(44,40,30,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
  }
  for (let i = 0; i < 130; i++) {
    const edge = random() < .5 ? random() * 30 : 226 + random() * 30;
    const gy = random() * 256;
    x.strokeStyle = random() < .45
      ? `rgba(154,130,74,${.34 + random() * .3})` : `rgba(76,104,50,${.32 + random() * .3})`;
    x.lineWidth = .9;
    x.beginPath(); x.moveTo(edge, gy);
    x.lineTo(edge + (random() - .5) * 9, gy - 4 - random() * 8); x.stroke();
  }
  noise(x, 256, 0.09);
  return c;
}
export function dirtRoadMaterial(repeat = [1, 4]) {
  return dressMemo(`dirt-road:${repeat}`, () => pbr(dirtRoadCanvas(), {
    repeat, rough: .82, strength: 1.9,
  }));
}

// Poça-espelho de dia claro: água rasa sobre lama, reflexo do céu azul,
// borda orgânica escura e ripple fino na normal — nunca disco metálico.
export function puddleMaterial() {
  return dressMemo('cigkv-puddle', () => {
    const [c, x] = canvas(256);
    const g = x.createRadialGradient(104, 92, 8, 128, 128, 126);
    g.addColorStop(0, '#c7dde9');
    g.addColorStop(.42, '#93b4c6');
    g.addColorStop(.78, '#5f7d8c');
    g.addColorStop(.94, '#42565e');
    g.addColorStop(1, '#33444a');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) { // lama translúcida sob a lâmina rasa
      x.fillStyle = `rgba(70,60,42,${.08 + random() * .16})`;
      x.beginPath(); x.arc(random() * 256, random() * 256, 5 + random() * 24, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) { // brilhos alongados do céu/sol
      x.fillStyle = `rgba(240,248,252,${.12 + random() * .22})`;
      x.beginPath();
      x.ellipse(50 + random() * 150, 40 + random() * 160, 12 + random() * 34, 1.6 + random() * 3.2, (random() - .5) * .5, 0, 7);
      x.fill();
    }
    noise(x, 256, 0.035);
    const mat = pbr(c, { repeat: 1, rough: .07, metal: .02, strength: .55 });
    mat.transparent = true;
    mat.opacity = .94;
    mat.envMapIntensity = 1.15;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -2;
    mat.polygonOffsetUnits = -2;
    mat.userData.surfaceTag = 'cigkv-clear-day-puddle';
    return mat;
  });
}

// Cone de trânsito gasto: laranja desbotado, faixa reflexiva suja e
// arranhões — o cone laranja saturado chapado era brinquedo puro.
export function trafficConeMaterial() {
  return dressMemo('traffic-cone-worn', () => {
    const [c, x] = canvas(128);
    x.fillStyle = '#b85a30'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 240; i++) {
      x.fillStyle = random() < .5 ? `rgba(70,42,26,${.1 + random() * .2})` : `rgba(232,196,164,${.08 + random() * .16})`;
      x.beginPath(); x.arc(random() * 128, random() * 128, 1.5 + random() * 8, 0, 7); x.fill();
    }
    x.fillStyle = 'rgba(226,222,208,.82)'; x.fillRect(0, 48, 128, 24); // faixa reflexiva
    for (let i = 0; i < 90; i++) {
      x.fillStyle = `rgba(74,62,48,${.14 + random() * .3})`;
      x.fillRect(random() * 128, 48 + random() * 24, 1 + random() * 5, 1 + random() * 3);
    }
    x.strokeStyle = 'rgba(48,34,24,.5)';
    for (let i = 0; i < 16; i++) {
      x.lineWidth = .8 + random() * 1.4;
      x.beginPath();
      const px = random() * 128, py = random() * 128;
      x.moveTo(px, py); x.lineTo(px + (random() - .5) * 44, py + (random() - .5) * 30); x.stroke();
    }
    const g = x.createLinearGradient(0, 128, 0, 96);
    g.addColorStop(0, 'rgba(44,36,24,.58)'); g.addColorStop(1, 'rgba(44,36,24,0)');
    x.fillStyle = g; x.fillRect(0, 96, 128, 32);
    noise(x, 128, 0.08);
    return pbr(c, { repeat: 1, rough: .82, strength: 1.2 });
  });
}

// ---- grama (plano cruzado com alpha) ----
export function grassBladeTexture() {
  const [c, x] = canvas(64);
  x.clearRect(0, 0, 64, 64);
  for (let i = 0; i < 20; i++) {
    const bx = 4 + random() * 56;
    const h = 24 + random() * 38;
    const dry = random() < .3;   // lâmina seca/palha entre o verde (mato real)
    const g = x.createLinearGradient(0, 64, 0, 64 - h);
    g.addColorStop(0, dry ? '#5d5228' : '#3d4c22');
    g.addColorStop(.7, dry ? '#96854a' : '#637636');
    g.addColorStop(1, dry ? '#c2ab66' : '#8a9c4a');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(bx - 2, 64);
    x.quadraticCurveTo(bx + (random() - .5) * 14, 64 - h * .6, bx + (random() - .5) * 20, 64 - h);
    x.quadraticCurveTo(bx + 2 + (random() - .5) * 8, 64 - h * .5, bx + 2, 64);
    x.fill();
    if (random() < .35) { // espiga/semente na ponta de parte das lâminas
      x.fillStyle = dry ? 'rgba(196,170,102,.95)' : 'rgba(150,164,92,.95)';
      x.beginPath();
      x.ellipse(bx + (random() - .5) * 16, 64 - h - 2, 2.2, 4.6, (random() - .5) * .7, 0, 7);
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- sprite radial (muzzle flash, glow) ----
export function radialSprite(inner = 'rgba(255,214,140,1)', outer = 'rgba(255,120,30,0)') {
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(.35, inner.replace(/,1\)$/, ',.55)'));
  g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- Fase 7 — sombra de contato (blob) ----
// Gradiente radial escuro aplicado em planos sob props/árvores/pedras: ancora os
// objetos no chão mesmo onde o shadow map do sol não alcança com nitidez.
let _contactShadowTex = null;
export function contactShadowTexture() {
  if (_contactShadowTex) return _contactShadowTex;
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(8,9,12,0.62)');
  g.addColorStop(0.55, 'rgba(8,9,12,0.34)');
  g.addColorStop(1, 'rgba(8,9,12,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  _contactShadowTex = new THREE.CanvasTexture(c);
  _contactShadowTex.colorSpace = THREE.SRGBColorSpace;
  return _contactShadowTex;
}


// ===========================================================================
// Fase 6 — biblioteca de realismo: camuflagem, rosto, viação e props.
// Todos os materiais passam por cache (memo) — 16 operativos NÃO regeneram canvas.
// ===========================================================================
const _memo = new Map();
function memo(key, factory) {
  if (!_memo.has(key)) _memo.set(key, factory());
  return _memo.get(key);
}

// ---- camuflagem (manchas orgânicas + trama de tecido) ----
// paletas: 0 woodland, 1 deserto, 2 urbano, 3 noturno
const CAMO_PALETTES = [
  ['#3d4a2a', '#2a3520', '#5a6b3c', '#20281a'],
  ['#a89468', '#8a7548', '#c2b183', '#6e5a34'],
  ['#5c6066', '#3f434a', '#7b8087', '#2e3238'],
  ['#23262c', '#181a1f', '#31353d', '#101216'],
];
function camoCanvas(palette = 0) {
  const [c, x] = canvas(256);
  const pal = CAMO_PALETTES[palette % CAMO_PALETTES.length];
  x.fillStyle = pal[0]; x.fillRect(0, 0, 256, 256);
  // manchas orgânicas em 3 camadas
  for (let layer = 1; layer < 4; layer++) {
    x.fillStyle = pal[layer];
    for (let i = 0; i < 14; i++) {
      const cx = random() * 256, cy = random() * 256;
      const r = 14 + random() * 30;
      x.beginPath();
      // blob irregular (8 vértices com raio ruidoso) — sem emendas no tile
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const rr = r * (.7 + random() * .5);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        k === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
      }
      x.closePath(); x.fill();
      // réplica nas 4 bordas p/ tiling sem emenda
      for (const [ox, oy] of [[-256, 0], [256, 0], [0, -256], [0, 256], [-256, -256], [256, 256], [-256, 256], [256, -256]]) {
        x.save(); x.translate(ox, oy); x.fill(); x.restore();
      }
    }
  }
  // trama de tecido (linhas finas verticais/horizontais)
  x.globalAlpha = .1;
  for (let i = 0; i < 256; i += 4) {
    x.fillStyle = '#000'; x.fillRect(i, 0, 1, 256);
    x.fillStyle = '#fff'; x.fillRect(0, i, 256, 1);
  }
  x.globalAlpha = 1;
  noise(x, 256, 0.07);
  return c;
}
export function camoMaterial(palette = 0, { repeat = 1.6 } = {}) {
  return memo(`camo${palette}`, () => pbr(camoCanvas(palette), { repeat, rough: .92, strength: 1.1 }));
}

// ---- Fase 9 — pele realista: poros no roughness + pseudo-SSS ----
// roughnessMap com poros/manchas quebra o aspecto "plástico" do MeshStandardMaterial
// liso; o emissive na própria cor da pele aquece as sombras (aproximação barata de
// subsurface scattering). Memoizado por tom — 16 operativos não regeneram canvas.
export function skinMaterial(skin = '#d9a06b') {
  return memo(`skin:${skin}`, () => {
    const [c, x] = canvas(128);
    // base neutra (roughness médio); poros = pontos mais ásperos (claros)
    x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const a = .10 + random() * .16;
      x.fillStyle = random() < .62 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * .8})`;
      x.beginPath(); x.arc(random() * 128, random() * 128, .6 + random() * 1.3, 0, 7); x.fill();
    }
    // manchas macias de oleosidade (testa/nariz ficam mais "brilhantes")
    for (let i = 0; i < 26; i++) {
      const g = x.createRadialGradient(64, 64, 2, 32 + random() * 64, 32 + random() * 64, 8 + random() * 20);
      g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    }
    const rough = new THREE.CanvasTexture(c);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({
      color: skin,
      roughness: .58, roughnessMap: rough,
      metalness: 0,
      emissive: new THREE.Color(skin), emissiveIntensity: .038, // pseudo-SSS
    });
    // F41 — relevo de POROS: normalMap do preset 'skin' (micro-detalle F26) dá
    // profundidade 3D real aos poros sob luz rasante — headless é no-op seguro.
    const pores = buildMicroDetailMaps('skin', 7);
    if (!pores.headless) {
      mat.normalMap = pores.normalMap;
      mat.normalScale = new THREE.Vector2(.6, .6);
    }
    return mat;
  });
}

// ---- rosto pintado (olhos, sobrancelhas, sombreado) ----
// Fase 12 — blendshapes faciais: cada expressão é uma VARIANTE da textura do
// rosto (mesma base de sombreado/anatomia, olhos-sobrancelhas-boca redesenha-
// dos). `expression`: 'neutral' | 'blink' | 'pain' | 'shout' | 'death' |
// 'knocked'. Memoizada por combo+expressão — trocar map no rig é barato.
export function faceTexture(skin = '#d9a06b', eyes = '#f59e0b', hair = '#171717', expression = 'neutral') {
  return memo(`face:${skin}:${eyes}:${hair}:${expression}`, () => {
    const [c, x] = canvas(128);
    x.fillStyle = skin; x.fillRect(0, 0, 128, 128);
    // sombreado lateral + bochechas
    const shade = x.createLinearGradient(0, 0, 128, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.28)'); shade.addColorStop(.25, 'rgba(0,0,0,0)');
    shade.addColorStop(.78, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.24)');
    x.fillStyle = shade; x.fillRect(0, 0, 128, 128);
    // sombra da testa/olheiras
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 34, 128, 6);
    // Fase 9 — modelagem facial por luz: pómulos iluminados, sombra sob
    // maçãs do rosto e no queixo; quebra a máscara plana do rosto
    for (const cx of [34, 94]) {
      const glow = x.createRadialGradient(cx, 74, 2, cx, 74, 16);
      glow.addColorStop(0, 'rgba(255,236,214,0.14)'); glow.addColorStop(1, 'rgba(255,236,214,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 128, 128);
      x.fillStyle = 'rgba(40,22,14,0.16)'; // sombra sub-malar
      x.beginPath(); x.ellipse(cx, 86, 13, 6, 0, 0, 7); x.fill();
    }
    const jaw = x.createLinearGradient(0, 92, 0, 128);
    jaw.addColorStop(0, 'rgba(0,0,0,0)'); jaw.addColorStop(1, 'rgba(30,16,10,0.30)');
    x.fillStyle = jaw; x.fillRect(0, 92, 128, 36);
    // ---- olhos/sobrancelhas/boca por expressão (Fase 12) ----
    const eyeY = 58;
    const lid = (ex, close) => { // pálpebra: pele + linha do cílio
      if (close <= 0) return;
      x.fillStyle = skin; x.beginPath(); x.ellipse(ex, eyeY - close * 2.6, 10, close * 3.4, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(20,14,10,.75)'; x.lineWidth = 1.6; x.beginPath();
      x.moveTo(ex - 8, eyeY - close * 1.5); x.quadraticCurveTo(ex, eyeY - close * 4, ex + 8, eyeY - close * 1.5); x.stroke();
    };
    const brows = (dy, tilt) => { // tilt: + = inner UP (preocupação), − = franzida
      x.strokeStyle = hair; x.lineWidth = 3.4;
      for (const [ex, mir] of [[40, 1], [88, -1]]) {
        x.beginPath();
        x.moveTo(ex - 11, eyeY - 10 + dy - tilt * mir);
        x.quadraticCurveTo(ex, eyeY - 14 + dy, ex + 11, eyeY - 9 + dy + tilt * mir);
        x.stroke();
      }
    };
    const eyePair = (open = 1, pupilLift = 0, wide = 1) => {
      for (const ex of [40, 88]) {
        if (open > .25) {
          x.fillStyle = '#f5f0e8'; x.beginPath(); x.ellipse(ex, eyeY, 9 * wide, 5.5 * open * wide, 0, 0, 7); x.fill();
          const iris = x.createRadialGradient(ex - 1.4, eyeY - 1.4 - pupilLift, .8, ex, eyeY - pupilLift, 4.6);
          iris.addColorStop(0, eyes); iris.addColorStop(1, '#10100e');
          x.fillStyle = iris; x.beginPath(); x.arc(ex, eyeY - pupilLift, 4.4, 0, 7); x.fill();
          x.fillStyle = '#10100e'; x.beginPath(); x.arc(ex, eyeY - pupilLift, 2.1, 0, 7); x.fill();
          x.fillStyle = 'rgba(255,255,255,0.85)'; // reflexo — olho "vivo"
          x.beginPath(); x.arc(ex - 1.8, eyeY - 1.8 - pupilLift, 1.1, 0, 7); x.fill();
        }
        lid(ex, 1 - open);
      }
    };
    const mouth = (open = 0, curve = 0, grit = false) => {
      x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2.6;
      x.beginPath(); x.moveTo(64, 62); x.quadraticCurveTo(60, 80, 64, 84); x.stroke();
      if (grit) { // dentes cerrados
        x.fillStyle = '#e8e2d6'; x.fillRect(50, 94, 28, 7);
        x.strokeStyle = 'rgba(60,40,30,.8)'; x.lineWidth = 1.2;
        for (let gx = 54; gx <= 74; gx += 5) { x.beginPath(); x.moveTo(gx, 94); x.lineTo(gx, 101); x.stroke(); }
        x.strokeStyle = 'rgba(70,30,20,.65)'; x.lineWidth = 2.4; x.beginPath();
        x.moveTo(48, 94); x.quadraticCurveTo(64, 104, 80, 94); x.stroke();
        return;
      }
      if (open > 0) { // boca aberta (grito/dor/morte)
        x.fillStyle = 'rgba(52,22,16,.82)'; x.beginPath();
        x.ellipse(64, 100 + curve * 2, 8 + open * 4, 3 + open * 8, 0, 0, 7); x.fill();
        x.strokeStyle = 'rgba(70,30,20,.65)'; x.lineWidth = 2.6; x.beginPath();
        x.moveTo(50, 96 + curve * 2); x.quadraticCurveTo(64, 94 + curve * 4, 78, 96 + curve * 2); x.stroke();
      } else {
        x.strokeStyle = 'rgba(70,30,20,.65)'; x.lineWidth = 3; x.beginPath();
        x.moveTo(50, 98); x.quadraticCurveTo(64, 104 + curve * 8, 78, 98); x.stroke();
        x.fillStyle = 'rgba(150,64,52,0.28)'; // lábio inferior — volume
        x.beginPath(); x.ellipse(64, 102, 10, 3.2, 0, 0, 7); x.fill();
      }
    };
    switch ((expression || 'neutral').toLowerCase()) {
      case 'blink':
        brows(-1.5, 0); eyePair(.06); mouth(0, 0);
        break;
      case 'pain': // dor: sobrancelhas em V invertido interno, olhos apertados, boca aberta
        brows(1, -2.6); eyePair(.32); mouth(.42, -.5);
        x.fillStyle = 'rgba(160,60,40,.16)'; // rubor de dor na testa/glabela
        x.beginPath(); x.ellipse(64, 48, 26, 10, 0, 0, 7); x.fill();
        break;
      case 'shout': // grito: sobrancelhas altas, olhos arregalados, boca em O
        brows(-6, 2.2); eyePair(1.25, 0, 1.08); mouth(.85, .6);
        break;
      case 'death': // morte: pálpebras caídas, íris rolada p/ cima, boca frouxa, palidez
        brows(-2, 1); eyePair(.3, 2.2); mouth(.22, .3);
        x.fillStyle = 'rgba(168,178,192,.16)'; x.fillRect(0, 0, 128, 128); // palidez
        break;
      case 'knocked': // caído (DBNO): careta assimétrica + dentes cerrados
        brows(0, -1.8); eyePair(.3); lid(40, .35); mouth(0, 0, true);
        x.fillStyle = 'rgba(120,50,40,.20)'; x.beginPath(); x.ellipse(94, 76, 12, 7, .3, 0, 7); x.fill(); // hematomas
        x.beginPath(); x.ellipse(34, 76, 10, 6, -.2, 0, 7); x.fill();
        break;
      default: // neutral
        brows(0, 0); eyePair(1); mouth(0, 0);
    }
    // barba/crocante sutil (tom do cabelo, alpha baixo)
    x.globalAlpha = .35; x.fillStyle = hair;
    x.fillRect(30, 92, 68, 26);
    x.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ---- Fase 50 — complexão por expressão (SEM traços pintados) ----
// O kit canônico (heads3d) esculpe olhos/sobrancelhas/nariz/lábios em GEOMETRIA
// 3D; este mapa só pinta o sombreamento do complexão + tint por expressão
// (rubor de dor, palidez de morte, hematoma de DBNO) — o rig troca o map igual
// à Fase 12 (teste facial-blendshapes verde) sem conflitar com os traços 3D.
export function complexionTexture(skin = '#d9a06b', expression = 'neutral') {
  return memo(`complexion:${skin}:${expression}`, () => {
    const [c, x] = canvas(128);
    x.fillStyle = skin; x.fillRect(0, 0, 128, 128);
    const shade = x.createLinearGradient(0, 0, 128, 0);
    shade.addColorStop(0, 'rgba(0,0,0,.28)'); shade.addColorStop(.25, 'rgba(0,0,0,0)');
    shade.addColorStop(.78, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.24)');
    x.fillStyle = shade; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(0,0,0,.10)'; x.fillRect(0, 34, 128, 6); // olheiras
    for (const cx of [34, 94]) {                                 // maçãs iluminadas + sombra sub-malar
      const glow = x.createRadialGradient(cx, 74, 2, cx, 74, 16);
      glow.addColorStop(0, 'rgba(255,236,214,0.14)'); glow.addColorStop(1, 'rgba(255,236,214,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 128, 128);
      x.fillStyle = 'rgba(40,22,14,0.16)';
      x.beginPath(); x.ellipse(cx, 86, 13, 6, 0, 0, 7); x.fill();
    }
    const jaw = x.createLinearGradient(0, 92, 0, 128);
    jaw.addColorStop(0, 'rgba(0,0,0,0)'); jaw.addColorStop(1, 'rgba(30,16,10,0.30)');
    x.fillStyle = jaw; x.fillRect(0, 92, 128, 36);
    const expr = (expression || 'neutral').toLowerCase();
    if (expr === 'pain' || expr === 'shout') {                   // rubor de esforço
      x.fillStyle = expr === 'shout' ? 'rgba(170,58,38,.20)' : 'rgba(160,60,40,.16)';
      for (const cx of [34, 94]) { x.beginPath(); x.ellipse(cx, 74, 18, 11, 0, 0, 7); x.fill(); }
      x.beginPath(); x.ellipse(64, 44, 24, 9, 0, 0, 7); x.fill();
    } else if (expr === 'death') {                               // palidez
      x.fillStyle = 'rgba(168,178,192,.20)'; x.fillRect(0, 0, 128, 128);
    } else if (expr === 'knocked') {                             // hematomas assimétricas
      x.fillStyle = 'rgba(120,50,40,.22)';
      x.beginPath(); x.ellipse(94, 76, 12, 7, .3, 0, 7); x.fill();
      x.beginPath(); x.ellipse(34, 76, 10, 6, -.2, 0, 7); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ---- estrada com faixas (central amarela tracejada + bordas brancas) ----
// B1 (Missão CIGKV): lanes:false = mesmo asfalto gasto SEM pintura viária —
// é o material da praça central, que antes reusava a textura da estrada em
// repeat 7×7 e virava grade de faixas. O tile longitudinal da pista é 9 m
// (UV métrico em world3d buildRoads): 2 traços por tile, traço worn de
// 72 px = 2,53 m com vão de 1,97 m — escala real, texel/m 28,4.
function roadCanvas(degraded = false, worn = false, { lanes = true } = {}) {
  const [c, x] = canvas(256);
  x.fillStyle = '#37383c'; x.fillRect(0, 0, 256, 256);
  // agregado
  for (let i = 0; i < 1500; i++) {
    x.fillStyle = `rgba(${random() < .5 ? 18 : 70},${random() < .5 ? 18 : 70},${random() < .5 ? 20 : 74},.2)`;
    x.fillRect(random() * 256, random() * 256, 1 + random() * 3, 1 + random() * 3);
  }
  // remendos de asfalto
  for (let i = 0; i < 5; i++) {
    x.fillStyle = 'rgba(24,25,28,.5)';
    x.fillRect(random() * 200, random() * 200, 20 + random() * 50, 14 + random() * 30);
  }
  // rachaduras
  x.strokeStyle = 'rgba(14,14,16,.5)'; x.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    x.beginPath(); let px = random() * 256, py = random() * 256; x.moveTo(px, py);
    for (let s = 0; s < 6; s++) { px += (random() - .5) * 50; py += (random() - .5) * 50; x.lineTo(px, py); }
    x.stroke();
  }
  if (worn && !degraded) {
    // CIGKV REALISMO — via militar gasta sob luz dourada: rachadura fina,
    // remendo, lama respingada das bordas e mancha úmida, sem o musgo
    // dominante da cidade fantasma.
    x.strokeStyle = 'rgba(12,12,14,.58)'; x.lineWidth = 1.5;
    for (let i = 0; i < 13; i++) {
      x.beginPath(); let px = random() * 256, py = random() * 256; x.moveTo(px, py);
      for (let k = 0; k < 6; k++) { px += (random() - .5) * 56; py += (random() - .5) * 56; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 180; i++) {
      const edge = random() < .68;
      const px = edge ? (random() < .5 ? random() * 46 : 210 + random() * 46) : random() * 256;
      const py = random() * 256;
      x.fillStyle = random() < .78
        ? `rgba(${96 + random() * 30},${74 + random() * 22},${48 + random() * 16},${.2 + random() * .3})`
        : `rgba(${66 + random() * 24},${92 + random() * 26},${48 + random() * 18},${.16 + random() * .24})`;
      x.beginPath(); x.arc(px, py, 2 + random() * 9, 0, 7); x.fill();
    }
    for (let i = 0; i < 12; i++) {
      x.fillStyle = `rgba(42,48,50,${.16 + random() * .18})`;
      x.beginPath(); x.arc(random() * 256, random() * 256, 6 + random() * 18, 0, 7); x.fill();
    }
  }
  if (degraded) {
    // cidade fantasma: asfalto rachado com musgo nas fendas, faixas
    // apagadas e lama invadindo as bordas (cânone: pouco asfalto, velho)
    x.strokeStyle = 'rgba(10,10,12,.72)'; x.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      x.beginPath(); let px = random() * 256, py = random() * 256; x.moveTo(px, py);
      for (let k = 0; k < 7; k++) { px += (random() - .5) * 66; py += (random() - .5) * 66; x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const edge = random() < .55;
      const px = edge ? (random() < .5 ? random() * 42 : 214 + random() * 42) : random() * 256;
      const py = random() * 256;
      x.fillStyle = random() < .68
        ? `rgba(${52 + random() * 26},${104 + random() * 30},${42 + random() * 20},${.3 + random() * .4})`
        : `rgba(${96 + random() * 30},${72 + random() * 22},${46 + random() * 16},${.3 + random() * .35})`;
      x.beginPath(); x.arc(px, py, 2 + random() * 9, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) { // poças de lama/ácido na pista
      x.fillStyle = `rgba(${44 + random() * 16},${52 + random() * 18},${30 + random() * 12},${.28 + random() * .3})`;
      x.beginPath(); x.arc(random() * 256, random() * 256, 5 + random() * 16, 0, 7); x.fill();
    }
  }
  if (lanes) {
    // bordas brancas (apagadas na cidade fantasma) — 4 px ≈ 12 cm na pista de 7,5 m
    x.fillStyle = degraded ? 'rgba(206,202,188,.3)' : worn ? 'rgba(222,218,202,.48)' : 'rgba(228,226,216,.75)';
    x.fillRect(6, 0, 4, 256); x.fillRect(246, 0, 4, 256);
    if (worn) { // pintura comida em trechos, não faixa de maquete
      for (let i = 0; i < 90; i++) {
        x.fillStyle = `rgba(55,56,60,${.3 + random() * .45})`;
        x.fillRect(random() < .5 ? 5 + random() * 6 : 245 + random() * 6, random() * 256, 2 + random() * 4, 3 + random() * 12);
      }
    }
    // faixa central amarela tracejada: 2 traços por tile de 9 m (traço
    // worn 72 px = 2,53 m, degradado 56 px = 1,97 m, limpo 80 px = 2,81 m)
    x.fillStyle = degraded ? 'rgba(186,152,52,.38)' : worn ? 'rgba(198,164,58,.56)' : 'rgba(214,178,52,.85)';
    for (let y = 0; y < 256; y += 128) {
      if (degraded && random() < .3) continue;
      if (worn && random() < .12) continue;
      x.fillRect(124, y + ((degraded || worn) ? random() * 8 : 0), 8, degraded ? 56 : worn ? 72 : 80);
    }
    if (worn) {
      for (let i = 0; i < 60; i++) {
        x.fillStyle = `rgba(55,56,60,${.28 + random() * .4})`;
        x.fillRect(123 + random() * 10, random() * 256, 2 + random() * 5, 2 + random() * 9);
      }
    }
  }
  noise(x, 256, 0.06);
  return c;
}
export function roadMaterial({ degraded = false, worn = false } = {}) {
  return memo(degraded ? 'road-degraded' : worn ? 'road-worn' : 'road', () => {
    const m = pbr(roadCanvas(degraded, worn), { repeat: 1, rough: degraded ? .94 : worn ? .9 : .88, strength: degraded ? 1.9 : worn ? 1.75 : 1.5, roughVar: .42 });
    m.userData.lanes = true;
    return m;
  });
}

// Praça central do CIGKV: o MESMO asfalto gasto da via militar (rachadura/
// lama/mancha úmida) sem nenhuma pintura de faixa. Canvas 256² idêntico em
// custo ao clone que existia antes; repeat 7 no disco de Ø68 m = tile de
// 9,7 m, texel/m 26,4 — mesma escala de detalhe da pista (tile 9 m).
export function wornPlazaMaterial(repeat = 7) {
  return memo(`plaza-worn:${repeat}`, () => {
    const m = pbr(roadCanvas(false, true, { lanes: false }),
      { repeat, rough: .9, strength: 1.75, roughVar: .42 });
    m.userData.lanes = false;
    // A1 — quebra macro na praça: sem ela o repeat maior só trocaria
    // ladrilho gigante por grade repetida (auditoria 2026-12-18, pose 02)
    applyMacroBreakup(m, { strength: .16, roughAmount: .12 });
    return m;
  });
}

// ---- calçada (lajes de concreto com juntas) ----
function sidewalkCanvas(degraded = false, worn = false) {
  const [c, x] = canvas(256);
  x.fillStyle = '#8f8b82'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(${70 + random() * 50},${66 + random() * 48},${60 + random() * 44},.16)`;
    x.beginPath(); x.arc(random() * 256, random() * 256, random() * 5, 0, 7); x.fill();
  }
  // juntas de lajes: grade perfeita de 64px lia xadrez; no worn as juntas
  // deslocam, falham em trechos e ganham lama/capim — calçada real gasta.
  x.strokeStyle = 'rgba(52,50,46,.55)'; x.lineWidth = 3;
  if (!worn) {
    for (let i = 0; i <= 256; i += 64) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
    }
  } else {
    for (const base of [0, 64, 128, 192, 256]) {
      const off = (random() - .5) * 7;
      x.beginPath(); x.moveTo(base + off, 0);
      x.lineTo(base + off + (random() - .5) * 9, 256); x.stroke();
      x.beginPath(); x.moveTo(0, base - off);
      x.lineTo(256, base - off + (random() - .5) * 9); x.stroke();
    }
    for (let i = 0; i < 16; i++) { // laje manchada/afundada
      x.fillStyle = `rgba(${62 + random() * 26},${58 + random() * 22},${48 + random() * 18},${.14 + random() * .2})`;
      x.fillRect(random() * 210, random() * 210, 24 + random() * 52, 20 + random() * 44);
    }
    for (let i = 0; i < 150; i++) {
      const px = random() * 256, py = random() * 256;
      x.fillStyle = random() < .72
        ? `rgba(${94 + random() * 28},${72 + random() * 20},${46 + random() * 16},${.18 + random() * .28})`
        : `rgba(${70 + random() * 26},${98 + random() * 28},${50 + random() * 18},${.16 + random() * .26})`;
      x.beginPath(); x.arc(px, py, 1.6 + random() * 7, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(38,36,32,.58)'; x.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) {
      x.beginPath(); let px = random() * 256, py = random() * 256; x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { px += (random() - .5) * 52; py += (random() - .5) * 52; x.lineTo(px, py); }
      x.stroke();
    }
  }
  if (degraded) {
    // calçada quebrada: musgo nas juntas, laje afundada, lama por cima
    for (let i = 0; i < 320; i++) {
      x.fillStyle = random() < .7
        ? `rgba(${54 + random() * 26},${108 + random() * 30},${44 + random() * 20},${.3 + random() * .42})`
        : `rgba(${92 + random() * 28},${70 + random() * 20},${46 + random() * 16},${.3 + random() * .3})`;
      x.beginPath(); x.arc(random() * 256, random() * 256, 2 + random() * 10, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(34,32,28,.65)'; x.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      x.beginPath(); let px = random() * 256, py = random() * 256; x.moveTo(px, py);
      for (let k = 0; k < 6; k++) { px += (random() - .5) * 58; py += (random() - .5) * 58; x.lineTo(px, py); }
      x.stroke();
    }
  }
  noise(x, 256, 0.08);
  return c;
}
export function sidewalkMaterial({ degraded = false, worn = false } = {}) {
  return memo(degraded ? 'sidewalk-degraded' : worn ? 'sidewalk-worn' : 'sidewalk',
    () => pbr(sidewalkCanvas(degraded, worn), { repeat: 1, rough: .95, strength: 1.9, roughVar: .36 }));
}

// ---- faixa de pedestre (alpha) ----
// B1: 2 zebras por tile e UV 2×/0,5× no plano de 6,9×2,4 m (world3d) —
// mesmo desenho final (4 zebras de ~0,86 m), texel/m 37,1 × 26,7 no gate.
export function crosswalkTexture() {
  return memo('crosswalk', () => {
    const [c, x] = canvas(128);
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(226,222,210,.82)';
    for (let i = 8; i < 128; i += 64) x.fillRect(i, 0, 32, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ---- barril (metal com anéis) ----
export function barrelMaterial(base = '#4a5545') {
  return memo(`barrel:${base}`, () => {
    const [c, x] = canvas(128);
    x.fillStyle = base; x.fillRect(0, 0, 128, 128);
    for (const y of [18, 64, 110]) {
      const g = x.createLinearGradient(0, y - 8, 0, y + 8);
      g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(.5, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
      x.fillStyle = g; x.fillRect(0, y - 8, 128, 16);
    }
    for (let i = 0; i < 26; i++) {
      x.fillStyle = `rgba(${110 + random() * 50},${58 + random() * 26},18,${.08 + random() * .14})`;
      x.beginPath(); x.arc(random() * 128, random() * 128, 2 + random() * 8, 0, 7); x.fill();
    }
    noise(x, 128, 0.08);
    return pbr(c, { repeat: 1, rough: .62, metal: .45, strength: 1.4 });
  });
}

// ---- saco de areia (pana tosca de juta oliva, cânone item-muro.webp) ----
// Trama cruzada fina de juta + manchas de sujeira/uso + vincos: a pana da
// imagem da Packbag, não tecido liso. Base mantém o tom p/ trincheira e
// interiores (tints claros deles seguem valendo); quem escurece pro oliva
// da imagem é o muro deployado (tint + vertexColor + instanceColor).
// Canvas segue 128² (tamanho histórico): 256² somava +0,5 MB (map+normal)
// e estourava o orçamento de texturas da cena low do CIGKV (48,38 > 48 MB,
// gate A1) — o desenho novo entra parametrizado no mesmo tamanho.
export function sandbagMaterial() {
  return memo('sandbag', () => {
    const S = 128;
    const [c, x] = canvas(S);
    x.fillStyle = '#776c4c'; x.fillRect(0, 0, S, S);
    // manchas largas de sujeira/umidade
    for (let i = 0; i < 46; i++) {
      const r = 9 + random() * 26;
      const g = x.createRadialGradient(random() * S, random() * S, 0, random() * S, random() * S, r);
      const dark = random() < .62;
      g.addColorStop(0, dark ? 'rgba(52,48,30,.34)' : 'rgba(150,138,96,.26)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    // trama de juta: fios horizontais e verticais alternando luz/sombra
    for (let i = 0; i < S; i += 2) {
      x.fillStyle = (i / 2) % 2 ? 'rgba(46,42,26,.20)' : 'rgba(168,156,112,.16)';
      x.fillRect(0, i, S, 1);
      x.fillStyle = (i / 2) % 2 ? 'rgba(158,146,104,.13)' : 'rgba(40,37,23,.17)';
      x.fillRect(i, 0, 1, S);
    }
    // fibras soltas e grãos de areia presos na pana
    for (let i = 0; i < 700; i++) {
      x.fillStyle = `rgba(${96 + random() * 70},${88 + random() * 58},${52 + random() * 34},.28)`;
      x.fillRect(random() * S, random() * S, 1 + random() * 3, 1);
    }
    // vincos/rasgos de uso
    x.strokeStyle = 'rgba(44,40,24,.42)';
    for (let i = 0; i < 14; i++) {
      x.lineWidth = .6 + random() * .8;
      x.beginPath();
      const sx = random() * S, sy = random() * S;
      x.moveTo(sx, sy);
      x.quadraticCurveTo(sx + (random() - .5) * 45, sy + (random() - .5) * 20,
        sx + (random() - .5) * 75, sy + (random() - .5) * 35);
      x.stroke();
    }
    noise(x, S, 0.09);
    return pbr(c, { repeat: 1, rough: .98, strength: 2.1 });
  });
}

// ---- palete de madeira ----
export function palletMaterial() {
  return memo('pallet', () => {
    const [c, x] = canvas(128);
    x.fillStyle = '#6e5433'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#5a4426';
    for (let i = 0; i < 128; i += 22) x.fillRect(0, i, 128, 14); // tábuas
    for (let i = 0; i < 30; i++) {
      x.strokeStyle = `rgba(40,28,12,${.15 + random() * .2})`; x.lineWidth = 1;
      const y = random() * 128;
      x.beginPath(); x.moveTo(0, y); x.lineTo(128, y + (random() - .5) * 6); x.stroke();
    }
    noise(x, 128, 0.09);
    return pbr(c, { repeat: 1, rough: .9, strength: 1.8 });
  });
}

// ---- placa do EMBLEMA OFICIAL (regra fundamental Lucas 2026-12-19;
// correção de veredito 2026-12-20) ----
// Bandeiras e placas SEMPRE com o logo oficial do KR — e o logo é o
// EMBLEMA em círculo de fogo (krEmblemOfficial.js), nunca texto
// "KR"/"KHAAOS RUN" em fonte (não aprovado, reprovado jogando).
// Escrita não aprovada nos mundos é substituída pela placa do emblema.
// Uma textura compartilhada p/ todas as placas (antes: uma por texto);
// repinta quando a imagem oficial chega, sem travar o boot.
export function drawKrEmblem(x, cx, cy, r) {
  return drawKrOfficialEmblem(x, cx, cy, r * 2);
}
export function signTexture() {
  return memo('sign:kr-emblema-oficial', () => {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 160;
    const x = c.getContext('2d');
    const paint = () => {
      const bg = x.createLinearGradient(0, 0, 320, 160);
      bg.addColorStop(0, '#1d1136'); bg.addColorStop(.55, '#120a24'); bg.addColorStop(1, '#0a0618');
      x.fillStyle = bg; x.fillRect(0, 0, 320, 160);
      // emblema oficial inteiro, centrado, sem distorcer o círculo
      drawKrOfficialEmblem(x, 160, 80, 156);
      x.fillStyle = '#565d66';
      for (const [px, py] of [[12, 12], [308, 12], [12, 148], [308, 148]]) { x.beginPath(); x.arc(px, py, 3.4, 0, 7); x.fill(); }
    };
    paint();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropyCap;
    markKrOfficialEmblem(t); // regra fundamental: placa = emblema oficial
    onKrOfficialEmblemReady(() => { paint(); t.needsUpdate = true; });
    return t;
  });
}

// ---- placa de SINALIZAÇÃO CANÔNICA (nome do cânone + emblema oficial) ----
// Auditoria Barburhen E2E (Lucas 2026-12-20): depois do #626 toda placa
// virou só emblema — correto p/ escrita NÃO aprovada, mas hospital,
// delegacia, shopping saqueado e farmácia são inventário CANÔNICO
// (Docs/CIGKV_Barburhen) e liam iguais a prédio genérico: presente,
// imperceptível. Sinalização canônica mantém o nome do cânone E o
// emblema oficial em toda placa (mesma regra do arco/setores do CIGKV).
// Placa envelhecida de cidade fantasma: fundo escuro gasto, ferrugem nas
// bordas, texto osso — nunca o texto "KR" inventado reprovado no #623.
export const CANONICAL_SIGN_LABELS = Object.freeze([
  'HOSPITAL', 'DELEGACIA', 'SHOPPING SAQUEADO', 'FARMÁCIA',
]);
export function canonicalSignTexture(label) {
  const name = String(label ?? '').toUpperCase();
  return memo(`sign:canonica:${name}`, () => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const x = c.getContext('2d');
    const paint = () => {
      const bg = x.createLinearGradient(0, 0, 512, 96);
      bg.addColorStop(0, '#23282a'); bg.addColorStop(.55, '#171b1d'); bg.addColorStop(1, '#101314');
      x.fillStyle = bg; x.fillRect(0, 0, 512, 96);
      // ferrugem/musgo comendo as bordas (determinístico, sem rng global)
      for (let s = 0; s < 42; s++) {
        const px = (s * 173) % 512, py = s % 2 ? 0 : 88;
        x.fillStyle = s % 3 ? 'rgba(140,74,38,.5)' : 'rgba(62,122,52,.45)';
        x.fillRect(px, py, 14 + (s % 5) * 8, 8);
      }
      x.strokeStyle = 'rgba(184,217,74,.55)'; x.lineWidth = 3;
      x.strokeRect(5, 5, 502, 86); // filete verde-ácido de Barburhen (P1.2)
      drawKrOfficialEmblem(x, 52, 48, 88); // emblema oficial em toda placa
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#e8e2d2';
      const size = name.length > 12 ? 40 : 48;
      x.font = `bold ${size}px "Rajdhani", "Share Tech Mono", monospace`;
      x.fillText(name, 308, 50);
      x.fillStyle = '#565d66';
      for (const [px, py] of [[12, 12], [500, 12], [12, 84], [500, 84]]) {
        x.beginPath(); x.arc(px, py, 3.4, 0, 7); x.fill();
      }
    };
    paint();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropyCap;
    markKrOfficialEmblem(t); // regra fundamental: placa carrega o emblema
    onKrOfficialEmblemReady(() => { paint(); t.needsUpdate = true; });
    return t;
  });
}

// ---- sinalização nomeada do CIGKV (cânone RTF, frente F1) ----
// Atlas de letreiros: TODAS as placas nomeadas do mundo (arco KHAAOS
// VILLE, letreiro do Armory Hub, setores, perímetro) numa textura só —
// worldmarks3d funde os planos com UV por linha e a família inteira custa
// 1 draw call. rows: [{ title, sub? }]; linha 0 no topo do canvas.
// Placa escura cyber-militar, filete e texto em ciano holográfico (a cor
// da tecnologia no cânone), subtítulo quente discreto.
export function signageAtlasTexture(rows, { width = 768, rowH = 96 } = {}) {
  const key = `signage-atlas:${width}x${rowH}:${rows.map((r) => `${r.title}|${r.sub ?? ''}`).join(';')}`;
  return memo(key, () => {
    const W = width, ROW = rowH; // orçamento low: atlas F1 768×96/linha ≈2,6 MB c/ mips; atlas menor p/ famílias novas (frente C: 512×64)
    const c = document.createElement('canvas');
    c.width = W; c.height = ROW * rows.length;
    const x = c.getContext('2d');
    const paint = () => rows.forEach((row, i) => {
      const y0 = i * ROW;
      x.fillStyle = '#10151c'; x.fillRect(0, y0, W, ROW);
      // desgaste leve determinístico (sem rng global: não desloca seeds)
      x.fillStyle = 'rgba(255,255,255,.045)';
      for (let s = 0; s < 26; s++) {
        const px = ((s * 197 + i * 61) % W), py = y0 + ((s * 83 + i * 29) % ROW);
        x.fillRect(px, py, 22 + (s % 5) * 9, 2);
      }
      x.strokeStyle = '#00e5ff'; x.lineWidth = 5;
      x.strokeRect(7, y0 + 7, W - 14, ROW - 14);
      x.fillStyle = '#00e5ff';
      x.fillRect(7, y0 + 7, 54, 10); x.fillRect(W - 61, y0 + ROW - 17, 54, 10);
      drawKrOfficialEmblem(x, ROW * .54, y0 + ROW / 2, ROW * .96); // emblema oficial em toda placa
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#d9fbff';
      x.font = `bold ${Math.round(44 * ROW / 96 * Math.min(1, W / 512))}px "Rajdhani", "Share Tech Mono", monospace`;
      x.fillText(row.title, (W + ROW) / 2, y0 + (row.sub ? ROW * 35 / 96 : ROW / 2));
      if (row.sub) {
        x.fillStyle = '#ffb066'; // acento quente sob a luz dourada (#556)
        x.font = `bold ${Math.round(23 * ROW / 96 * Math.min(1, W / 512))}px "Rajdhani", "Share Tech Mono", monospace`;
        x.fillText(row.sub, (W + ROW) / 2, y0 + ROW * 71 / 96);
      }
    });
    paint();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropyCap;
    markKrOfficialEmblem(t);
    onKrOfficialEmblemReady(() => { paint(); t.needsUpdate = true; });
    return t;
  });
}

// ---- holowall de estatísticas do Armory Hub (cânone RTF, frente F1) ----
// "Paredes holográficas exibem estatísticas de cada arma; montar loadout
// sem restrições" — painel ciano translúcido com o arsenal e barras de
// dano/cadência/alcance. Procedural, sem asset externo; os valores são
// leitura de vitrine do Hub (balanceamento real vive na sim).
export function holoStatsTexture() {
  return memo('holo-stats:cigkv', () => {
    const W = 512, H = 288;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const paint = () => {
    x.fillStyle = 'rgba(2,32,44,.88)'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#00e5ff'; x.lineWidth = 4; x.strokeRect(4, 4, W - 8, H - 8);
    x.textBaseline = 'middle';
    x.textAlign = 'left';
    x.fillStyle = '#d9fbff';
    x.font = 'bold 27px "Rajdhani", "Share Tech Mono", monospace';
    drawKrOfficialEmblem(x, W - 40, 40, 62); x.textAlign = 'left'; x.fillText('THE ARMORY HUB', 22, 32);
    x.fillStyle = '#ffb066';
    x.font = 'bold 17px "Rajdhani", "Share Tech Mono", monospace';
    x.fillText('ARSENAL LIBERADO · LOADOUT SEM RESTRIÇÕES', 22, 60);
    const weapons = [
      ['RIFLE DE PULSO', .78, .72, .66],
      ['BARRETT MRAD MK22', .98, .24, .97],
      ['PISTOLA 9 MM', .42, .68, .38],
      ['FACA DE COMBATE', .55, .95, .08],
    ];
    weapons.forEach(([name, dmg, rate, range], i) => {
      const y = 96 + i * 47;
      x.fillStyle = '#aef2ff';
      x.font = 'bold 19px "Rajdhani", "Share Tech Mono", monospace';
      x.fillText(name, 22, y);
      [dmg, rate, range].forEach((v, j) => {
        const bx = 252 + j * 84;
        x.fillStyle = 'rgba(0,229,255,.22)'; x.fillRect(bx, y - 6, 72, 12);
        x.fillStyle = '#00e5ff'; x.fillRect(bx, y - 6, 72 * v, 12);
      });
    });
    x.fillStyle = 'rgba(174,242,255,.75)';
    x.font = 'bold 14px "Rajdhani", "Share Tech Mono", monospace';
    x.fillText('DANO        CADÊNCIA     ALCANCE', 252, 80);
    // scanlines holográficas
    x.fillStyle = 'rgba(0,229,255,.06)';
    for (let y = 0; y < H; y += 6) x.fillRect(0, y, W, 2);
    };
    paint();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropyCap;
    markKrOfficialEmblem(t);
    onKrOfficialEmblemReady(() => { paint(); t.needsUpdate = true; });
    return t;
  });
}

// ---- cordilheira de fundo (silhueta com alpha) ----
export function mountainTexture(tint = '#3a2438') {
  return memo(`mountain:${tint}`, () => {
    const [c, x] = canvas(512);
    x.clearRect(0, 0, 512, 512);
    // aceita '#rrggbb' e 'rgb(r,g,b)' — converte via THREE.Color
    let col;
    try { col = new THREE.Color(tint); } catch { col = new THREE.Color('#3a2438'); }
    const hex = col.getHexString();
    const base = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    // 2 camadas de cristas
    for (const [hBase, alpha] of [[150, 1], [90, .7]]) {
      x.beginPath(); x.moveTo(0, 512);
      let px = 0;
      x.lineTo(0, 512 - hBase - 40);
      while (px < 512) {
        px += 30 + random() * 55;
        const peak = 512 - hBase - random() * 70;
        x.lineTo(px, peak);
      }
      x.lineTo(512, 512); x.closePath();
      const g = x.createLinearGradient(0, 512 - hBase - 90, 0, 512);
      g.addColorStop(0, `rgba(${base[0]},${base[1]},${base[2]},${alpha})`);
      g.addColorStop(1, `rgba(${base[0]},${base[1]},${base[2]},${alpha * .55})`);
      x.fillStyle = g; x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ---- vidro de óculos tático (material escuro reflexivo) ----
export function goggleMaterial() {
  return memo('goggle', () => new THREE.MeshStandardMaterial({
    color: '#101418', roughness: .18, metalness: .5,
    emissive: '#2a4a58', emissiveIntensity: .35,
  }));
}

// ---- label de nome (nametag) ----
export function labelSprite(text, color = '#e8e3d5') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.font = 'bold 28px "Rajdhani", "Share Tech Mono", monospace';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(8,8,12,.55)';
  const w = x.measureText(text).width + 26;
  x.fillRect(128 - w / 2, 8, w, 46);
  x.fillStyle = color;
  x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ============================================================================
// Fase 22 — CENÁRIOS VIVOS: materiais por mundo (nível Free Fire).
// Lama de mangue, água de poça com ripple, neve, lava sob crosta rachada,
// runa astral, fenda do vazio, toldo listrado, tábuas de passarela e areia
// de duna. Tudo procedural (canvas) — zero assets externos, padrão do repo.
// ============================================================================

// cache próprio p/ materiais de cenário (mesma estratégia do memo() interno)
const _dressMemo = new Map();
function dressMemo(key, build) {
  if (!_dressMemo.has(key)) _dressMemo.set(key, build());
  return _dressMemo.get(key);
}


// P1.2 — alpha radial irregular compartilhado (128² ≈ +87 KB c/ mips):
// borda orgânica p/ patch de lama/caminho e poça, mesma gramática da
// cobertura de setor. RNG LOCAL semeado: zero sorteio do PRNG global,
// nenhuma textura posterior desloca. Determinístico entre clientes.
let _patchFeatherTex = null;
export function patchFeatherTexture() {
  if (_patchFeatherTex) return _patchFeatherTex;
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 63);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(.68, 'rgba(255,255,255,.96)');
  g.addColorStop(.88, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  let seed = 987654321;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  // mordidas na borda: apaga com destination-out em raios variados
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, rr = 46 + rnd() * 17;
    x.fillStyle = `rgba(0,0,0,${.35 + rnd() * .6})`;
    x.beginPath(); x.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 2 + rnd() * 7, 0, 7); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  _patchFeatherTex = new THREE.CanvasTexture(c);
  _patchFeatherTex.userData.patchFeather = true;
  return _patchFeatherTex;
}

// ---- lama de mangue (Priadus) — solo úmido escuro com poças rasas ----
function mudCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#3d3628'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const r = random();
    x.fillStyle = r < .45 ? `rgba(48,42,30,${.25 + random() * .35})`
      : r < .8 ? `rgba(58,54,38,${.2 + random() * .3})`
        : `rgba(34,44,36,${.15 + random() * .25})`; // musgo úmido
    x.beginPath(); x.arc(random() * 256, random() * 256, 2 + random() * 14, 0, 7); x.fill();
  }
  // brilho de umidade (manchas claras frias)
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(120,130,120,${.04 + random() * .07})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 8 + random() * 20, 0, 7); x.fill();
  }
  // P1.2 — feição de caminho: sulcos de roda, pedras e lama seca na
  // borda (RNG local: não desloca o PRNG global nem as texturas seguintes)
  let ms = 246813579;
  const mrnd = () => { ms = (ms * 1103515245 + 12345) & 0x7fffffff; return ms / 0x7fffffff; };
  for (const ry of [86, 170]) { // dois sulcos horizontais ondulados
    x.strokeStyle = 'rgba(30,26,18,.26)'; x.lineWidth = 9; x.beginPath();
    for (let px = 0; px <= 256; px += 16) {
      const py = ry + Math.sin(px * .045 + ry) * 5;
      if (px === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
    x.strokeStyle = 'rgba(150,132,96,.16)'; x.lineWidth = 2; x.beginPath();
    for (let px = 0; px <= 256; px += 16) {
      const py = ry - 8 + Math.sin(px * .045 + ry) * 5;
      if (px === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.stroke();
  }
  for (let i = 0; i < 170; i++) { // pedrinhas com sombra (leitura de perto)
    const px = mrnd() * 256, py = mrnd() * 256, pr = .8 + mrnd() * 2.6;
    x.fillStyle = 'rgba(28,24,16,.22)';
    x.beginPath(); x.arc(px + pr * .5, py + pr * .55, pr, 0, 7); x.fill();
    x.fillStyle = `rgba(${112 + mrnd() * 30},${102 + mrnd() * 24},${84 + mrnd() * 18},.5)`;
    x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  }
  noise(x, 256, 0.08);
  return c;
}
export function mudMaterial(repeat = 3, { feather = false, wet = false } = {}) {
  return dressMemo(`mud${repeat}${feather ? '-feather' : ''}${wet ? '-wet' : ''}`, () => {
    // Retrabalho pós-prova real (2026-12-18): roughness .5 + env .9 +
    // normal 1.7 lia como madeira envernizada no render WebGL. Lama de
    // caminho é rugosa e fosca: roughness alta, env baixo, normal suave,
    // roughnessMap derivada do albedo (variação coerente, sem textura nova
    // além dos 64² já orçados no pbr()).
    const mat = pbr(mudCanvas(), {
      repeat, rough: wet ? .92 : .68, strength: wet ? .22 : 1.7, roughVar: wet ? .3 : 0,
      extra: { color: new THREE.Color(wet ? '#9a8668' : '#8b7657') },
    });
    if (feather) {
      // P1.2 — borda orgânica sem sair do pipeline opaco (alphaTest):
      // fim da elipse-carimbo do caminho; mesma contagem de draws/tris.
      mat.alphaMap = patchFeatherTexture();
      mat.alphaTest = .32;
      mat.userData.patchFeather = true;
    }
    if (wet) mat.envMapIntensity = .15; // umidade sutil, sem verniz (prova real)
    return mat;
  });
}

// ---- água de poça (Priadus) — translúcida com relevo de ondulação ----
function rippleCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  // interferência de 4 fontes senoidais → cristas suaves (vira normal map)
  const img = x.getImageData(0, 0, 256, 256), d = img.data;
  for (let y = 0; y < 256; y++) {
    for (let px = 0; px < 256; px++) {
      const h =
        Math.sin(px * 0.11 + y * 0.04) * .5 +
        Math.sin(y * 0.09 - px * 0.05) * .5 +
        Math.sin((px + y) * 0.06) * .35 +
        Math.sin(Math.hypot(px - 128, y - 64) * 0.09) * .3;
      const v = 128 + h * 44;
      const o = (y * 256 + px) * 4;
      d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}
export function waterPoolMaterial(tint = '#2e6b63', { feather = false } = {}) {
  return dressMemo(`water${tint}${feather ? '-feather' : ''}`, () => {
    const normal = normalMapFromCanvas(rippleCanvas(), { strength: feather ? .45 : 1.1 });
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
    normal.repeat.set(2, 2);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tint), transparent: true, opacity: feather ? .86 : .8,
      // P1.2 poça: roughness baixa + env alto = reflexo de céu rasante,
      // fim do adesivo azul-cinza chapado.
      roughness: feather ? .1 : .12, metalness: 0, normalMap: normal,
      envMapIntensity: feather ? .85 : 1,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    if (feather) {
      mat.alphaMap = patchFeatherTexture(); // margem irregular, sem elipse perfeita
      mat.userData.patchFeather = true;
    }
    return mat;
  });
}

// ---- neve (Barburhen) — branca azulada com flocos e relevo suave ----
function snowCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#dfe8ee'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    x.fillStyle = `rgba(${214 + random() * 40},${224 + random() * 30},${236 + random() * 18},${.2 + random() * .4})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 1 + random() * 9, 0, 7); x.fill();
  }
  // sombras azuladas de acumulação
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(150,175,200,${.05 + random() * .09})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 10 + random() * 26, 0, 7); x.fill();
  }
  noise(x, 256, 0.05);
  return c;
}
export function snowMaterial(repeat = 2) {
  return dressMemo(`snow${repeat}`, () => pbr(snowCanvas(), { repeat, rough: .75, strength: 1.1 }));
}

// ---- lava sob crosta rachada (Ckesalth) — emissiveMap nas fissuras ----
function lavaCanvas() {
  const [c, x] = canvas(256);
  // crosta basáltica escura
  x.fillStyle = '#241d1a'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(${34 + random() * 26},${28 + random() * 20},${24 + random() * 16},${.3 + random() * .3})`;
    x.beginPath(); x.arc(random() * 256, random() * 256, 2 + random() * 12, 0, 7); x.fill();
  }
  return c;
}
function lavaEmissiveCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#000000'; x.fillRect(0, 0, 256, 256);
  // fissuras ramificadas laranja→amarelo no centro dos traços
  x.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let px = random() * 256, py = random() * 256;
    let ang = random() * Math.PI * 2;
    for (let s = 0; s < 7; s++) {
      const nx = px + Math.cos(ang) * (12 + random() * 22);
      const ny = py + Math.sin(ang) * (12 + random() * 22);
      const g = x.createLinearGradient(px, py, nx, ny);
      g.addColorStop(0, 'rgba(255,96,16,.95)');
      g.addColorStop(1, 'rgba(255,196,48,.9)');
      x.strokeStyle = g; x.lineWidth = 1.2 + random() * 2.4;
      x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      px = nx; py = ny; ang += (random() - .5) * 1.4;
    }
  }
  // brilho difuso sob as fissuras (glow quente atravessando a crosta)
  for (let i = 0; i < 22; i++) {
    const gx = random() * 256, gy = random() * 256, r = 8 + random() * 26;
    const g = x.createRadialGradient(gx, gy, 1, gx, gy, r);
    g.addColorStop(0, `rgba(255,120,30,${.12 + random() * .2})`);
    g.addColorStop(1, 'rgba(255,80,10,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(gx, gy, r, 0, 7); x.fill();
  }
  noise(x, 256, 0.05);
  return c;
}
export function lavaMaterial(repeat = 1) {
  return dressMemo(`lava${repeat}`, () => {
    const em = tex(lavaEmissiveCanvas(), { repeat, srgb: true });
    return new THREE.MeshStandardMaterial({
      map: tex(lavaCanvas(), { repeat }), emissiveMap: em,
      emissive: new THREE.Color('#ff7a1e'), emissiveIntensity: 1.6,
      roughness: .9, metalness: .05,
    });
  });
}

// ---- runa astral (Arukheea) — anel de glifos emissivos com alpha ----
export function runeMaterial(color = '#59e6ff') {
  return dressMemo(`rune${color}`, () => {
    const [c, x] = canvas(256);
    x.clearRect(0, 0, 256, 256);
    x.strokeStyle = color; x.lineWidth = 5;
    x.beginPath(); x.arc(128, 128, 108, 0, 7); x.stroke();
    x.lineWidth = 2.5;
    x.beginPath(); x.arc(128, 128, 84, 0, 7); x.stroke();
    // glifos (triângulos rotacionados no cálculo — sem ctx.rotate, mantém o
    // stub de canvas das suítes antigas compatível)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const gx = 128 + Math.cos(a) * 96, gy = 128 + Math.sin(a) * 96;
      const p = (da, r) => [gx + Math.cos(a + da) * r, gy + Math.sin(a + da) * r];
      const [x1, y1] = p(-Math.PI / 2, 9), [x2, y2] = p(Math.PI * .83, 8), [x3, y3] = p(Math.PI * .17, 8);
      x.lineWidth = 3;
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.lineTo(x3, y3); x.closePath(); x.stroke();
    }
    // nós radiais
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      x.fillStyle = color;
      x.beginPath(); x.arc(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108, 4.5, 0, 7); x.fill();
    }
    const t = tex(c, { srgb: true });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshBasicMaterial({
      map: t, transparent: true, depthWrite: false,
      color: new THREE.Color(color), toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
  });
}

// ---- fenda do vazio (Arukheea) — plano vertical emissivo com alpha radial ----
export function riftMaterial() {
  return dressMemo('rift', () => {
    const [c, x] = canvas(128);
    x.clearRect(0, 0, 128, 128);
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(226,190,255,.95)');
    g.addColorStop(.35, 'rgba(150,90,235,.75)');
    g.addColorStop(.7, 'rgba(80,40,150,.3)');
    g.addColorStop(1, 'rgba(40,20,80,0)');
    x.fillStyle = g;
    // fenda vertical: elipse alta e estreita (sem save/scale — stub-friendly)
    x.beginPath(); x.ellipse(64, 64, 23, 60, 0, 0, 7); x.fill();
    const t = tex(c, { srgb: true });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return new THREE.MeshBasicMaterial({
      map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      toneMapped: false,
    });
  });
}

// ---- toldo listrado (bancas de feira Barburhen) ----
export function awningMaterial(base = '#b8452e') {
  return dressMemo(`awning${base}`, () => {
    const [c, x] = canvas(128);
    x.fillStyle = base; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(240,236,224,.92)';
    for (let i = 0; i < 128; i += 32) x.fillRect(i, 0, 16, 128);
    noise(x, 128, 0.06);
    return pbr(c, { repeat: 1, rough: .8, strength: .8 });
  });
}

// ---- tábuas de madeira (passarelas de palafita) ----
function plankCanvas(rotten = false) {
  const [c, x] = canvas(256);
  x.fillStyle = '#7a5c38'; x.fillRect(0, 0, 256, 256);
  // tábuas horizontais com veios
  for (let y = 0; y < 256; y += 42) {
    const shade = 0.85 + random() * 0.3;
    x.fillStyle = `rgb(${(122 * shade) | 0},${(92 * shade) | 0},${(56 * shade) | 0})`;
    x.fillRect(0, y, 256, 38);
    x.fillStyle = 'rgba(30,20,10,.55)';
    x.fillRect(0, y + 38, 256, 4); // junta escura
    // veios
    x.strokeStyle = 'rgba(60,42,22,.4)'; x.lineWidth = 1;
    for (let v = 0; v < 4; v++) {
      const vy = y + 6 + random() * 28;
      x.beginPath(); x.moveTo(0, vy);
      x.quadraticCurveTo(128, vy + (random() - .5) * 6, 256, vy);
      x.stroke();
    }
    // pregos
    x.fillStyle = 'rgba(40,40,44,.8)';
    x.fillRect(10 + random() * 20, y + 16, 3, 3);
    x.fillRect(220 + random() * 20, y + 16, 3, 3);
  }
  if (rotten) {
    // madeira apodrecida: podridão escura, musgo, farpas e tábua faltando
    for (let i = 0; i < 240; i++) {
      x.fillStyle = random() < .55
        ? `rgba(${40 + random() * 22},${30 + random() * 16},${18 + random() * 12},${.3 + random() * .4})`
        : `rgba(${54 + random() * 26},${104 + random() * 28},${44 + random() * 20},${.26 + random() * .36})`;
      x.beginPath(); x.arc(random() * 256, random() * 256, 2 + random() * 12, 0, 7); x.fill();
    }
    x.strokeStyle = 'rgba(28,20,12,.7)'; x.lineWidth = 1.4;
    for (let i = 0; i < 30; i++) {
      const px = random() * 256, py = random() * 256;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + 14 + random() * 42, py + (random() - .5) * 7); x.stroke();
    }
    x.fillStyle = 'rgba(16,12,8,.88)';
    x.fillRect(0, 42 * 3, 256, 38); // tábua que caiu: vão escuro
  }
  noise(x, 256, 0.09);
  return c;
}
export function plankMaterial(repeat = 1, { rotten = false } = {}) {
  return dressMemo(`plank${repeat}${rotten ? '-rotten' : ''}`,
    () => pbr(plankCanvas(rotten), { repeat, rough: .96, strength: 2.0 }));
}

// ---- areia de duna (Ckesalth) — ondulações vento-sopradas ----
function duneCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#c9a56a'; x.fillRect(0, 0, 256, 256);
  // cristas de vento (curvas claras + sombra fria abaixo)
  for (let i = 0; i < 30; i++) {
    const cy = random() * 256;
    x.strokeStyle = 'rgba(232,206,152,.5)'; x.lineWidth = 2 + random() * 3;
    x.beginPath(); x.moveTo(0, cy);
    x.quadraticCurveTo(128, cy + (random() - .5) * 34, 256, cy + (random() - .5) * 18);
    x.stroke();
    x.strokeStyle = 'rgba(140,110,66,.35)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, cy + 5);
    x.quadraticCurveTo(128, cy + 5 + (random() - .5) * 34, 256, cy + (random() - .5) * 18);
    x.stroke();
  }
  // grãos
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(${170 + random() * 60},${140 + random() * 50},${90 + random() * 40},.25)`;
    x.fillRect(random() * 256, random() * 256, 1, 1);
  }
  noise(x, 256, 0.07);
  return c;
}
export function duneMaterial(repeat = 2) {
  return dressMemo(`dune${repeat}`, () => pbr(duneCanvas(), { repeat, rough: .96, strength: 1.2 }));
}

// ============================================================================
// Fase 24 — RAIOS DE LUZ pelas janelas (light shafts)
// ============================================================================

// Gradiente vertical: opaco no topo (boca da janela) → transparente na base.
// Mapeado com v=0 no topo do raio e v=1 no chão (UV do quad no lightshafts3d).
export function lightShaftTexture() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,242,206,.5)');
  g.addColorStop(.45, 'rgba(255,236,192,.2)');
  g.addColorStop(1, 'rgba(255,232,180,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 128);
  const t = tex(c, { repeat: 1 });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Mancha de luz no piso: disco radial com falloff suave (poça do raio).
export function lightPoolTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,204,.42)');
  g.addColorStop(.55, 'rgba(255,236,196,.16)');
  g.addColorStop(1, 'rgba(255,232,180,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = tex(c, { repeat: 1 });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Fase 43 — AREIA MOVIDIÇA (Ckesalth, README W3): solo molhado escuro com
// anéis concêntricos de afundamento — leitura imediata do " terreno que engole".
function quicksandCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#6e5836';
  x.fillRect(0, 0, 256, 256);
  // anéis concêntricos (sucessivas ondas de afundamento)
  for (let i = 6; i >= 1; i--) {
    x.beginPath();
    x.arc(128, 128, i * 19, 0, Math.PI * 2);
    x.strokeStyle = `rgba(44,34,18,${.5 - i * .06})`;
    x.lineWidth = 5 - i * .5;
    x.stroke();
  }
  // grumos molhados
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(30,24,12,${.12 + random() * .2})`;
    x.beginPath();
    x.arc(random() * 256, random() * 256, 2 + random() * 7, 0, Math.PI * 2);
    x.fill();
  }
  noise(x, 256, .14, .5);
  return c;
}
export function quicksandMaterial() {
  return dressMemo('quicksand', () => {
    const map = tex(quicksandCanvas(), { repeat: 1 });
    const m = new THREE.MeshStandardMaterial({
      map, bumpMap: map, bumpScale: .6,        // anéis de afundamento com relevo
      roughness: .42, metalness: .05,          // molhado = brilho raso
      transparent: true, opacity: .94,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    m.userData.surfaceTag = 'ckesalth-quicksand';
    return m;
  });
}

// CKESALTH REALISMO — lagoa de óleo em chamas: espelho negro com veio de
// iridescência e crosta de areia queimada na borda (disco chapado lia
// "buraco preto pintado"). Roughness baixa = o sol alto reflete no óleo.
function oilPoolCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#0b0a09'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    const gx = random() * 256, gy = random() * 256, gr = 12 + random() * 52;
    const g = x.createRadialGradient(gx, gy, 2, gx, gy, gr);
    const sheen = random();
    g.addColorStop(0, sheen < .4 ? `rgba(58,52,44,${.14 + random() * .18})`
      : sheen < .7 ? `rgba(44,54,66,${.1 + random() * .14})`
        : `rgba(84,56,30,${.1 + random() * .14})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(gx, gy, gr, 0, 7); x.fill();
  }
  // crosta queimada irregular na borda do disco
  for (let i = 0; i < 130; i++) {
    const a = random() * Math.PI * 2;
    const rr = 104 + random() * 24;
    x.fillStyle = `rgba(${52 + random() * 30},${40 + random() * 22},${26 + random() * 16},${.3 + random() * .4})`;
    x.beginPath();
    x.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 2 + random() * 7, 0, 7);
    x.fill();
  }
  noise(x, 256, 0.06);
  return c;
}
export function oilPoolMaterial() {
  return dressMemo('oilpool', () => {
    const m = new THREE.MeshStandardMaterial({
      map: tex(oilPoolCanvas(), { repeat: 1 }),
      color: '#8a8478', roughness: .14, metalness: .5,
      transparent: true, opacity: .94, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    m.userData.surfaceTag = 'ckesalth-oil-pool';
    return m;
  });
}

// Fase 43 — NEBLINA ALUCINÓGENA RASTEIRA (Priadus, README W2): banco de névoa
// translúcido que pulsa no chão — a "neblina com esporos tóxicos" ganha corpo
// fora do manto do hazard (atmosfera PERMANENTE do mundo, não o evento).
function mistCanvas() {
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(214,232,190,.85)');
  g.addColorStop(.55, 'rgba(190,214,168,.38)');
  g.addColorStop(1, 'rgba(172,200,150,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}
export function mistMaterial() {
  return dressMemo('mist', () => new THREE.MeshBasicMaterial({
    map: tex(mistCanvas(), { repeat: 1 }),
    transparent: true, opacity: .22, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

// F66 — MUSGO INVASOR (Barburhen, DOCX de referência W1: "a floresta tomando
// a cidade, musgo e gramas por todos os lados, pouco concreto"): disco de
// musgo com falhas de concreto aparecendo — decal de chão que pinta o asfalto.
function mossCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#3d5724';
  x.fillRect(0, 0, 256, 256);
  // falhas de concreto/musgo seco mostrando o solo por baixo
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(${106 + random() * 30 | 0},${100 + random() * 24 | 0},${88 + random() * 18 | 0},${.25 + random() * .3})`;
    x.beginPath();
    x.ellipse(random() * 256, random() * 256, 8 + random() * 26, 6 + random() * 18, random() * Math.PI, 0, Math.PI * 2);
    x.fill();
  }
  // tufos vivos (verde mais claro no miolo)
  for (let i = 0; i < 46; i++) {
    x.fillStyle = `rgba(${70 + random() * 46 | 0},${112 + random() * 44 | 0},${44 + random() * 26 | 0},${.4 + random() * .34})`;
    x.beginPath();
    x.arc(random() * 256, random() * 256, 3 + random() * 12, 0, Math.PI * 2);
    x.fill();
  }
  noise(x, 256, .16, .45);
  return c;
}
// T74-opt T03 — ASFALTO RACHADO (DOCX W1: "a floresta tomando a cidade,
// MUSGO e GRAMAS por todos os lados, pouco asfalto"): asfalto velho com
// rachaduras orgânicas e MUSGO invadindo as juntas — a floresta devora a cidade.
function crackAsphaltCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#33332f';
  x.fillRect(0, 0, 256, 256);
  noise(x, 256, 0.1, 0.4);
  // rachaduras orgânicas: junta escura + musgo verde invadindo a borda
  for (let i = 0; i < 9; i++) {
    let px = 24 + random() * 208, py = 24 + random() * 208;
    let aa = random() * Math.PI * 2;
    for (let k = 0; k < 7; k++) {
      const nx = px + Math.cos(aa) * (18 + random() * 30);
      const ny = py + Math.sin(aa) * (18 + random() * 30);
      x.strokeStyle = 'rgba(14,14,12,.9)';
      x.lineWidth = 2.4 + random() * 3;
      x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke();
      x.strokeStyle = 'rgba(64,96,40,.66)';
      x.lineWidth = 1 + random() * 1.8;
      x.beginPath(); x.moveTo(px + 2.2, py + 2.2); x.lineTo(nx + 2.2, ny + 2.2); x.stroke();
      px = nx; py = ny;
      aa += (random() - .5) * 1.25;
    }
  }
  // placas de musgo rasteiro comendo o asfalto pelas bordas
  for (let i = 0; i < 26; i++) {
    const gx = random() * 256, gy = random() * 256, gr = 6 + random() * 18;
    x.fillStyle = `rgba(${52 + random() * 26 | 0},${86 + random() * 34 | 0},${34 + random() * 18 | 0},${.28 + random() * .3})`;
    x.beginPath();
    x.ellipse(gx, gy, gr, gr * (.5 + random() * .5), random() * Math.PI, 0, Math.PI * 2);
    x.fill();
  }
  return [c, x];
}
export function crackAsphaltMaterial() {
  return dressMemo('crackasphalt', () => new THREE.MeshStandardMaterial({
    map: tex(crackAsphaltCanvas()[0], { repeat: 1 }),
    roughness: .94, metalness: .05,
    transparent: true, opacity: .96,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

export function mossMaterial() {
  return dressMemo('moss', () => new THREE.MeshStandardMaterial({
    map: tex(mossCanvas(), { repeat: 1 }),
    roughness: .94, metalness: .02,
    transparent: true, opacity: .93,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

// F66 — LAGO SECO (Barburhen Parque Abandonado, DOCX W1: "lago seco" do
// Parque): barro claro rachado pelo sol — grietas radiais de evaporação.
function dryLakeCanvas() {
  const [c, x] = canvas(256);
  x.fillStyle = '#8a7f6a';
  x.fillRect(0, 0, 256, 256);
  // grietas radiais (o centro seca primeiro e abre do meio para fora)
  x.strokeStyle = 'rgba(58,50,38,.78)';
  for (let i = 0; i < 14; i++) {
    const a = random() * Math.PI * 2;
    x.lineWidth = 1.5 + random() * 2.2;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 6, 128 + Math.sin(a) * 6);
    // caminho aleatório para fora com dobras (grieta orgânica)
    let px = 128 + Math.cos(a) * 6, py = 128 + Math.sin(a) * 6;
    for (let k = 0; k < 6; k++) {
      const aa = a + (random() - .5) * 1.1;
      px += Math.cos(aa) * (12 + random() * 22);
      py += Math.sin(aa) * (12 + random() * 22);
      x.lineTo(px, py);
    }
    x.stroke();
  }
  // pequenas placas de lama curvada
  for (let i = 0; i < 34; i++) {
    x.fillStyle = `rgba(${122 + random() * 26 | 0},${112 + random() * 22 | 0},${92 + random() * 18 | 0},.5)`;
    x.beginPath();
    x.ellipse(random() * 256, random() * 256, 6 + random() * 16, 5 + random() * 12, random() * Math.PI, 0, Math.PI * 2);
    x.fill();
  }
  noise(x, 256, .13, .5);
  return c;
}
export function dryLakeMaterial() {
  return dressMemo('drylake', () => new THREE.MeshStandardMaterial({
    map: tex(dryLakeCanvas(), { repeat: 1 }),
    roughness: .96, metalness: .02,
    transparent: true, opacity: .9,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}
