// Khaaos Run — MISSÃO CIGKV Onda 1 / frente B1: UV DAS VIAS.
//
// Bug medido na auditoria 2026-12-16 (culpado 5): buildRoads escalava a
// GEOMETRIA do plano (scale.y = len/12 na pista, len/8 na calçada) achando
// que repetia a textura — UV ficava 0..1 e o plano final media len²/12
// (segmento de 235 m virava pista de 4.602 m; faixa tracejada de 539 m;
// texel longitudinal 0,02–0,22/m). A praça central reusava a textura da
// estrada com faixas em repeat 7×7 (grade de faixas no disco).
//
// Correção pinada aqui: geometria = segmento exato, repetição métrica no
// UV (pista tile de 9 m, calçada 5,2 m com meia largura de canvas,
// faixa de pedestre 2×/0,5×) — texel/m 25–50 nos dois eixos (gate da
// auditoria) — e praça de asfalto gasto SEM pintura de faixa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene, centralPlazaMaterial } from '../src/game3d/world3d.js';
import { getWorldLayout } from '../src/game3d/sim3d.js';
import { roadSegments } from '../src/game3d/detail3d.js';
import { roadMaterial } from '../src/game3d/textures3d.js';

// stub de canvas GRAVADOR: registra fillRect+fillStyle por canvas p/ provar
// que a praça não desenha faixa (e que a estrada continua desenhando).
const grad = { addColorStop() {} };
function makeCtx(canvas) {
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
    fillRect(x, y, w, h) { canvas.__calls.push({ style: this.fillStyle, x, y, w, h }); },
    strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
    moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {},
    bezierCurveTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
    createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
    createPattern() { return {}; }, drawImage() {}, setLineDash() {},
    getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
    putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
}
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement() {
      const c = { width: 0, height: 0, style: {}, __calls: [] };
      c.getContext = () => makeCtx(c);
      return c;
    },
  };
}

const TEXEL_MIN = 25, TEXEL_MAX = 50; // gate da auditoria CIGKV (texel/m)

// Mede cada quad fundido (4 vértices/segmento): largura/comprimento reais
// da geometria e texel/m efetivo nos dois eixos a partir do UV.
function quadMetrics(geometry, canvasPx) {
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  const out = [];
  for (let i = 0; i < pos.count; i += 4) {
    const p = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getZ(i + k)]);
    const width = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
    const length = Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]);
    const du = Math.abs(uv.getX(i + 1) - uv.getX(i));
    const dv = Math.abs(uv.getY(i + 2) - uv.getY(i));
    out.push({
      width, length,
      texelU: du * canvasPx / width,
      texelV: dv * canvasPx / length,
    });
  }
  return out;
}

for (const id of ['CIGKV', 'Barburhen']) {
  test(`B1 ${id}: pista/calçada com geometria do segmento e texel/m 25–50`, () => {
    const seed = 5858;
    const segments = roadSegments(getWorldLayout(seed, id))
      .filter((s) => Math.hypot(s.x2 - s.x1, s.z2 - s.z1) >= 2);
    const { scene } = buildScene(seed, id, null, 'low');
    const network = scene.getObjectByName('road-network');
    assert.ok(network, `${id}: rede viária presente`);

    // Vale F1: CIGKV drapeia a via no relevo em sub-quads de ~8 m
    // (UV proporcional); Barburhen mantém 1 quad/segmento.
    const subsOf = (seg) => id === 'CIGKV'
      ? Math.max(1, Math.ceil(Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) / 8)) : 1;
    const roadSegs = segments.flatMap((seg) => Array(subsOf(seg)).fill(seg));
    const road = quadMetrics(network.getObjectByName('road-surface').geometry, 256);
    assert.equal(road.length, roadSegs.length, `${id}: quads de pista cobrem os segmentos`);
    road.forEach((q, i) => {
      const segLen = Math.hypot(roadSegs[i].x2 - roadSegs[i].x1, roadSegs[i].z2 - roadSegs[i].z1) / subsOf(roadSegs[i]);
      assert.ok(Math.abs(q.length - segLen) < .01,
        `${id} pista[${i}]: comprimento ${q.length.toFixed(1)} m = segmento ${segLen.toFixed(1)} m (sem len²/12)`);
      assert.ok(Math.abs(q.width - roadSegs[i].width) < .01,
        `${id} pista[${i}]: largura ${q.width.toFixed(2)} m`);
      assert.ok(q.texelU >= TEXEL_MIN && q.texelU <= TEXEL_MAX,
        `${id} pista[${i}]: texel/m transversal ${q.texelU.toFixed(1)} ∈ [25,50]`);
      assert.ok(q.texelV >= TEXEL_MIN && q.texelV <= TEXEL_MAX,
        `${id} pista[${i}]: texel/m longitudinal ${q.texelV.toFixed(1)} ∈ [25,50]`);
    });

    const walk = quadMetrics(network.getObjectByName('road-sidewalks').geometry, 256);
    assert.equal(walk.length, roadSegs.length * 2, `${id}: 2 calçadas por sub-quad`);
    walk.forEach((q, i) => {
      const seg = roadSegs[Math.floor(i / 2)];
      const segLen = Math.hypot(seg.x2 - seg.x1, seg.z2 - seg.z1) / subsOf(seg);
      assert.ok(Math.abs(q.length - segLen) < .01,
        `${id} calçada[${i}]: comprimento ${q.length.toFixed(1)} m = segmento`);
      assert.ok(Math.abs(q.width - 2.6) < .01, `${id} calçada[${i}]: largura 2,6 m`);
      assert.ok(q.texelU >= TEXEL_MIN && q.texelU <= TEXEL_MAX,
        `${id} calçada[${i}]: texel/m transversal ${q.texelU.toFixed(1)} ∈ [25,50]`);
      assert.ok(q.texelV >= TEXEL_MIN && q.texelV <= TEXEL_MAX,
        `${id} calçada[${i}]: texel/m longitudinal ${q.texelV.toFixed(1)} ∈ [25,50]`);
    });

    const cross = quadMetrics(network.getObjectByName('road-crosswalks').geometry, 128);
    assert.ok(cross.length >= 4, `${id}: faixas de pedestre nas radiais`);
    cross.forEach((q, i) => {
      assert.ok(q.texelU >= TEXEL_MIN && q.texelU <= TEXEL_MAX,
        `${id} faixa[${i}]: texel/m transversal ${q.texelU.toFixed(1)} ∈ [25,50]`);
      assert.ok(q.texelV >= TEXEL_MIN && q.texelV <= TEXEL_MAX,
        `${id} faixa[${i}]: texel/m longitudinal ${q.texelV.toFixed(1)} ∈ [25,50]`);
    });
  });
}

test('B1 CIGKV: faixa central tracejada em escala real (2–3,2 m por traço)', () => {
  const road = roadMaterial({ worn: true });
  const dashes = road.map.image.__calls
    .filter((c) => c.style === 'rgba(198,164,58,.56)' && c.x === 124 && c.w === 8);
  assert.ok(dashes.length >= 1, 'estrada worn desenha a faixa central amarela');
  for (const d of dashes) {
    const dashM = d.h / 256 * 9; // tile longitudinal da pista = 9 m
    assert.ok(dashM >= 2 && dashM <= 3.2, `traço de ${dashM.toFixed(2)} m (antes: centenas de m)`);
  }
  // bordas brancas continuam na estrada (controle do teste da praça)
  assert.ok(road.map.image.__calls.some((c) => c.style === 'rgba(222,218,202,.48)'),
    'estrada worn desenha as bordas brancas');
});

test('B1 CIGKV: praça central sem faixas de estrada, texel/m no gate', () => {
  const plaza = centralPlazaMaterial('CIGKV');
  assert.equal(plaza.userData.surfaceTag, 'asphalt-plaza');
  assert.equal(plaza.userData.lanes, false, 'praça declara lanes:false');
  const calls = plaza.map.image.__calls;
  assert.ok(calls.length > 100, `praça mantém asfalto gasto desenhado (${calls.length} pinceladas)`);
  assert.ok(!calls.some((c) => c.style === 'rgba(198,164,58,.56)'),
    'praça NÃO desenha faixa central amarela');
  assert.ok(!calls.some((c) => c.style === 'rgba(222,218,202,.48)'),
    'praça NÃO desenha bordas brancas de estrada');
  // disco r=34 (diâmetro 68 m), canvas 256, repeat do material:
  const texel = 256 * plaza.map.repeat.x / 68;
  assert.ok(texel >= TEXEL_MIN && texel <= TEXEL_MAX,
    `praça texel/m ${texel.toFixed(1)} ∈ [25,50] (repeat ${plaza.map.repeat.x})`);
  assert.equal(plaza.normalMap.repeat.x, plaza.map.repeat.x, 'normal acompanha o repeat');
  // repeat da praça não vaza p/ rede viária (material memoizado separado)
  assert.equal(roadMaterial({ worn: true }).map.repeat.x, 1, 'estrada segue repeat 1 (UV métrico)');
});
