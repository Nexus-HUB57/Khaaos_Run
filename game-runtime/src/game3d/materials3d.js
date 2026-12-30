// Khaaos Run — Fase 26 — micro-detalle PBR ("anti-plástico").
//
// O visual "artificial" de engines low-poly vem de materiais LIMPOSOS demais:
// roughness constante, albedo chapado e ausência de quebra de micro-superfície.
// Este kit gera mapas procedurais DETERMINÍSTICOS (PRNG semeado — zero
// Math.random) de tecido/metal/concreto/pele e aplica normalMap + roughnessMap
// sutis em materiais existentes, sem tocar geometria nem silhueta.
//
// Contrato headless: em Node (sem document/canvas) `buildMicroDetailMaps`
// retorna { map:null, roughnessMap:null, normalMap:null, headless:true } e
// `applyMicroDetail` vira no-op seguro — os testes unitários cobrem os
// parâmetros puros (determinismo byte a byte) sem depender de canvas.
import * as THREE from 'three';

// PRNG determinístico (mulberry32) — mesma semente ⇒ mesmos mapas.
export function seededRng(seed = 1) {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Parâmetros PUROS por preset (testável headless; consumido pelo canvas e
// aplicável direto como fallback de shading quando não há mapas).
export const MICRO_PRESETS = Object.freeze({
  fabric: Object.freeze({ repeat: 3.2, roughBase: .82, roughVar: .12, normalStrength: .55, cell: 8, weave: true }),
  metal: Object.freeze({ repeat: 2.4, roughBase: .45, roughVar: .2, normalStrength: .3, cell: 16, weave: false, brushed: true }),
  concrete: Object.freeze({ repeat: 2.0, roughBase: .92, roughVar: .08, normalStrength: .7, cell: 12, weave: false }),
  plastic: Object.freeze({ repeat: 1.6, roughBase: .6, roughVar: .06, normalStrength: .15, cell: 20, weave: false }),
  skin: Object.freeze({ repeat: 2.2, roughBase: .55, roughVar: .1, normalStrength: .22, cell: 24, weave: false }),
  fur: Object.freeze({ repeat: 3.0, roughBase: .94, roughVar: .045, normalStrength: .11, cell: 30, weave: false }),
  feather: Object.freeze({ repeat: 2.6, roughBase: .86, roughVar: .055, normalStrength: .13, cell: 18, weave: false }),
  amphibian: Object.freeze({ repeat: 2.4, roughBase: .72, roughVar: .07, normalStrength: .16, cell: 22, weave: false }),
  'swamp-dry': Object.freeze({ repeat: 2.2, roughBase: .92, roughVar: .055, normalStrength: .18, cell: 14, weave: false }),
  'swamp-wet': Object.freeze({ repeat: 2.0, roughBase: .68, roughVar: .09, normalStrength: .12, cell: 16, weave: false }),
});

export function microDetailParams(preset = 'fabric', seed = 1) {
  const resolved = MICRO_PRESETS[preset] ? preset : 'fabric';
  const base = MICRO_PRESETS[preset] ?? MICRO_PRESETS.fabric;
  const rng = seededRng(seed);
  // jitter determinístico dos parâmetros por instância (variação por ator)
  const jitter = () => (rng() - .5) * .18;
  return {
    preset: resolved,
    seed,
    repeat: Math.max(.8, base.repeat * (1 + jitter() * .3)),
    roughBase: Math.min(.98, Math.max(.25, base.roughBase + jitter() * .08)),
    roughVar: base.roughVar,
    normalStrength: base.normalStrength,
    cell: base.cell,
    weave: base.weave,
    brushed: Boolean(base.brushed),
  };
}

function makeCanvas(size) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
}

// Height field procedural → (roughnessMap, normalMap). Determinístico.
export function buildMicroDetailMaps(preset = 'fabric', seed = 1, size = 128) {
  const p = microDetailParams(preset, seed);
  const canvas = makeCanvas(size);
  if (!canvas) return { map: null, roughnessMap: null, normalMap: null, headless: true, params: p };
  const ctx = canvas.getContext('2d');
  const height = new Float32Array(size * size);
  const rng = seededRng(seed ^ 0x9e3779b9);

  // base: ruído fino + padrão do preset
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = rng();
      let h = .5 + (n - .5) * .35;
      const cell = p.cell;
      if (p.weave) {
        // trama de tecido: xadrez de fios com brilho alternado
        const wx = Math.sin((x / size) * Math.PI * 2 * cell) > 0 ? 1 : 0;
        const wy = Math.sin((y / size) * Math.PI * 2 * cell) > 0 ? 1 : 0;
        h += (wx === wy ? .18 : -.18);
      } else if (p.brushed) {
        // metal escovado: riscos horizontais
        h += Math.sin((y / size) * Math.PI * 2 * cell * 3 + n * 2) * .12;
      } else {
        // concreto/plástico: manchas de baixa frequência
        const fx = Math.sin((x / size) * Math.PI * 2 * (cell / 4) + n) * .1;
        const fy = Math.cos((y / size) * Math.PI * 2 * (cell / 4) + n) * .1;
        h += fx + fy;
      }
      height[y * size + x] = h;
    }
  }
  // ---- roughnessMap (cinza: base ± var) ----
  const rCanvas = makeCanvas(size);
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const r = Math.round(Math.min(1, Math.max(0, height[i] * p.roughVar + p.roughBase)) * 255);
    rImg.data[i * 4] = r; rImg.data[i * 4 + 1] = r; rImg.data[i * 4 + 2] = r; rImg.data[i * 4 + 3] = 255;
  }
  rCtx.putImageData(rImg, 0, 0);
  // ---- normalMap (Sobel do height) ----
  const nCanvas = makeCanvas(size);
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  const k = p.normalStrength * 4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * k;
      const dy = (at(x, y + 1) - at(x, y - 1)) * k;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      nImg.data[i] = Math.round(((-dx / len) * .5 + .5) * 255) & 255;
      nImg.data[i + 1] = Math.round(((-dy / len) * .5 + .5) * 255) & 255;
      nImg.data[i + 2] = Math.round((1 / len * .5 + .5) * 255);
      nImg.data[i + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);
  const tex = (c, srgb = false) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4; // micro-detalle é close-up: 4× basta, sem pagar 8×
    t.repeat.set(p.repeat, p.repeat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: null, roughnessMap: tex(rCanvas), normalMap: tex(nCanvas), headless: false, params: p };
}

// Aplica micro-detalle num material EXISTENTE (no-op seguro em Node).
export function applyMicroDetail(material, { preset = 'fabric', seed = 1, size = 128 } = {}) {
  const maps = buildMicroDetailMaps(preset, seed, size);
  if (!maps.headless) {
    material.roughnessMap = maps.roughnessMap;
    material.normalMap = maps.normalMap;
    material.normalScale = new THREE.Vector2(1, 1);
    material.needsUpdate = true;
  }
  return maps.params;
}

// ============================================================================
// ONDA 2/B2 — Materiais & Paleta (Missão CIGKV Realismo PhD, 2026-12-16).
// Culpado 5 da auditoria: material de um canal só. Helpers PUROS (testáveis
// headless) consumidos por textures3d.js:
//  · envMapIntensity UNIFICADO construções×chão (antes 1,0 nas famílias
//    weathered/chão contra 0,42 no concreto/metal/vias = plástico lavado);
//  · roughness derivada do albedo (fim da roughness constante);
//  · tint compensado (fim do escurecimento por multiplicação dupla);
//  · quebra macro anti-repetição do tile de chão por posição de mundo
//    (zero textura nova, zero draw novo).
// Calibração pensada p/ a luz dourada do PR #556 (fim de tarde): env 0,55
// mantém o IBL presente sem lavar o albedo sob sol quente rasante.
// ============================================================================
export const SURFACE_ENV_INTENSITY = 0.55;

/**
 * Roughness derivada de um texel do albedo, em [floor, ceil] como
 * MULTIPLICADOR de material.roughness (contrato do three: roughness final =
 * roughness × roughnessMap.g). Leitura física: superfície clara/seca e
 * ferrugem saturada são foscas; mancha escura de umidade/grime é mais lisa
 * e devolve brilho rasante. `amount` = força da variação (0 = constante).
 */
export function derivedRoughness(r, g, b, { floor = 0.62, amount = 0.38 } = {}) {
  const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  const rust = Math.max(0, (r - b) / 255 - 0.12); // laranja/vermelho saturado
  const v = floor + amount * Math.min(1, lum * 0.85 + rust * 1.4);
  return Math.min(1, Math.max(0.05, v));
}

/**
 * Tint compensado: o canvas weathered já nasce colorido (base) e o clone
 * tingido multiplicava a cor-alvo por cima — concreto #8d8a84 × tint
 * #b3aca0 virava #635d53 (auditoria). A razão tint/base faz o albedo final
 * ser EXATAMENTE a cor autorada no call-site; o envelhecimento (tone/
 * manchas do canvas) continua modulando em volta dela. Razões >1 são
 * legítimas em THREE.Color (multiplicador, não cor de tela).
 */
export function compensatedTint(tintRgb, baseRgb) {
  return tintRgb.map((t, i) => {
    const base = Math.max(1, baseRgb[i] ?? 255);
    return Math.min(2.5, Math.max(0, t / base));
  });
}

/**
 * Quebra macro do tile de chão: ruído de valor 2 oitavas por posição de
 * MUNDO (escalas ~64 m e ~23 m, muito maiores que o tile de 17,6 m)
 * modulando albedo ±strength e roughness. Sem isto o tile repete 56×
 * idêntico e o olho lê a grade (bilhar/maquete). Custo: ~20 ALU/fragmento
 * num único material (o terreno), zero textura/draw novo.
 */
export function applyMacroBreakup(material, { strength = 0.13, roughAmount = 0.1, hueAmount = 0.16 } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMacroWorldPos;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMacroWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMacroWorldPos;
        float krHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float krNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); // P1.2 smootherstep: fronteira macro orgânica, sem faceta triangular
          return mix(mix(krHash(i), krHash(i + vec2(1.0, 0.0)), u.x),
                     mix(krHash(i + vec2(0.0, 1.0)), krHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float krMacro(vec2 xz) {
          return krNoise(xz / 64.0) * 0.62 + krNoise(xz / 23.0 + 17.31) * 0.38;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float krM = krMacro(vMacroWorldPos.xz);
        diffuseColor.rgb *= ${(1 - strength).toFixed(3)} + krM * ${(strength * 2).toFixed(3)};
        // P1.2 — mistura de dois tons do cânone (terra seca quente <->
        // terra úmida fria) pelo mesmo ruído: quebra matiz, não só brilho.
        vec3 krWarm = vec3(1.0 + ${hueAmount.toFixed(3)}, 1.0, 1.0 - ${hueAmount.toFixed(3)});
        vec3 krCool = vec3(1.0 - ${hueAmount.toFixed(3)}, 1.0, 1.0 + ${hueAmount.toFixed(3)});
        diffuseColor.rgb *= mix(krCool, krWarm, smoothstep(0.25, 0.75, krM));
        // P1.2 retrabalho (prova real): detail procedural em duas escalas
        // (~3,1 m e ~0,9 m, incoerentes com o tile de 17,6 m) — quebra a
        // leitura de pegada/motivo repetido de perto sem textura nova.
        // Referência: detail mapping multi-escala de terreno em tempo real
        // (mesma família do tiling estocástico: decorrelação por escala).
        float krDetail = krNoise(vMacroWorldPos.xz / 3.1 + 7.7) * 0.6
                       + krNoise(vMacroWorldPos.xz / 0.9 + 23.3) * 0.4;
        diffuseColor.rgb *= 0.92 + krDetail * 0.16;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * ${(1 - roughAmount).toFixed(3)}
          + krMacro(vMacroWorldPos.xz + 41.7) * ${(roughAmount * 2).toFixed(3)}, 0.05, 1.0);`);
  };
  material.customProgramCacheKey = () => `kr-macro-${strength}-${roughAmount}-${hueAmount}`;
  material.userData.macroBreakup = { strength, roughAmount, hueAmount };
  return material;
}

// ============================================================================
// A1 — CHÃO POR SETOR do CIGKV (auditoria de melhoria 2026-12-18, achado nº1).
// O solo era UMA textura marrom de pegadas repetidas em todo o mundo
// (40–60% do quadro; Parque lia deserto). Identidade por setor nasce no
// SHADER do único material do terreno, por posição de mundo: tint +
// gramática (escala de ruído, sulco, trinca orgânica, litter) + roughness
// próprios por distrito/perímetro, com transição larga e borda ondulada
// por ruído (sem círculo carimbado). Zero draw/tri/textura novo — é o
// mesmo mesh, o mesmo material, o mesmo canvas 512² regenerado.
// Centros/raios = layout 5× (layout3d: sc([-95,95,-100,100,0]) etc.);
// a função pura abaixo é o espelho testável headless do GLSL gerado dos
// MESMOS números (SSOT única: CIGKV_SECTOR_GROUND).
// ============================================================================
export const CIGKV_SECTOR_GROUND = Object.freeze([
  // tint = multiplicador sobre o canvas base; rough = delta de roughness;
  // detailM/detailAmp = gramática de ruído do setor (escala m / amplitude)
  Object.freeze({ id: 'patio',    label: 'Pátio de Armamento', cx: -212, cz: -212, r: 139, tint: [1.12, 1.08, .98], rough: .06,  detailM: 26, detailAmp: .05 }),
  Object.freeze({ id: 'proving',  label: 'Proving Grounds',    cx: 212,  cz: -212, r: 139, tint: [1.02, 1.06, .78],  rough: .02,  detailM: 13, detailAmp: .09 }),
  Object.freeze({ id: 'parque',   label: 'Parque Abandonado',  cx: -224, cz: 212,  r: 148, tint: [.84, 1.06, .70],   rough: -.04, detailM: 6,  detailAmp: .13 }),
  Object.freeze({ id: 'urbano',   label: 'Urbano Denso',       cx: 224,  cz: 212,  r: 148, tint: [1.04, .84, .70],  rough: -.08, detailM: 10, detailAmp: .10 }),
  Object.freeze({ id: 'terminal', label: 'Terminal ZEX',       cx: 0,    cz: 0,    r: 104, tint: [1.08, 1.10, 1.12], rough: .04,  detailM: 18, detailAmp: .04 }),
]);
export const CIGKV_PERIMETER_GROUND = Object.freeze({
  id: 'perimetro', label: 'Perímetro', tint: [1.14, 1.06, .92], rough: .05, detailM: 34, detailAmp: .07,
});
const SECTOR_FEATHER_M = 72;   // largura da transição entre setores
const PERIMETER_IN_M = 322;    // savana de perímetro começa (chebyshev)
const PERIMETER_OUT_M = 428;   // faixa de patrulha batida junto à borda

const smoothstepJs = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
// ruído de valor determinístico (espelho conceitual do krNoise do GLSL;
// os valores exatos diferem — o que o teste trava é peso/tint/rough)
function sectorNoise(x, z, scale) {
  const ix = Math.floor(x / scale), iz = Math.floor(z / scale);
  const fx = x / scale - ix, fz = z / scale - iz;
  const h = (a, b) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  return h(ix, iz) + (h(ix + 1, iz) - h(ix, iz)) * u
    + (h(ix, iz + 1) - h(ix, iz)) * v
    + (h(ix, iz) - h(ix + 1, iz) - h(ix, iz + 1) + h(ix + 1, iz + 1)) * u * v;
}

/**
 * Identidade do chão CIGKV em (x,z) — pura, determinística, headless.
 * @returns {{weights:Object, tint:number[], roughDelta:number, dominant:string}}
 */
export function cigkvSectorGroundAt(x, z) {
  const wobble = (sectorNoise(x + 913, z - 471, 52) - .5) * 30; // borda orgânica
  const weights = {};
  let tint = [1, 1, 1], roughDelta = 0, dominant = 'base', best = 0;
  for (const s of CIGKV_SECTOR_GROUND) {
    const d = Math.hypot(x - s.cx, z - s.cz) + wobble;
    const w = smoothstepJs(s.r + SECTOR_FEATHER_M / 2, s.r - SECTOR_FEATHER_M / 2, d);
    weights[s.id] = +w.toFixed(4);
    if (w > 0) {
      tint = tint.map((c, i) => c + (s.tint[i] - c) * w);
      roughDelta += (s.rough - roughDelta) * w;
      if (w > best) { best = w; dominant = s.id; }
    }
  }
  const cheb = Math.max(Math.abs(x), Math.abs(z)) + wobble * .6;
  const wp = smoothstepJs(PERIMETER_IN_M, PERIMETER_OUT_M, cheb) * .82;
  weights.perimetro = +wp.toFixed(4);
  if (wp > 0) {
    tint = tint.map((c, i) => c + (CIGKV_PERIMETER_GROUND.tint[i] - c) * wp);
    roughDelta += (CIGKV_PERIMETER_GROUND.rough - roughDelta) * wp;
    if (wp > best) dominant = 'perimetro';
  }
  return { weights, tint: tint.map((c) => +c.toFixed(4)), roughDelta: +roughDelta.toFixed(4), dominant };
}

/**
 * Aplica quebra macro (B2/P1.2) + chão por setor (A1) num material de
 * terreno do CIGKV, num único onBeforeCompile. Custo: ~60 ALU/fragmento
 * num único material (o terreno 40–60% do quadro); zero textura/draw/tri.
 * A gramática por setor além do tint:
 *  · Pátio — sulcos de veículo (ruído anisotrópico diagonal) sobre terra
 *    batida clara e fosca;
 *  · Proving — manchas de poeira clara de desgaste de instrução;
 *  · Parque — litter fino (ruído 2,8 m) + umidade que baixa a roughness
 *    em manchas (brilho de mata molhada, nunca areia molhada geral);
 *  · Urbano — lama marrom-avermelhada com roughness menor em manchas;
 *  · Terminal — trincas orgânicas de concreto gasto (ridge de ruído, sem
 *    grade reta: veredito G100 3724d26, "solo ainda marcado");
 *  · Perímetro — manchas grandes de palha seca + faixa de patrulha.
 */
export function applySectorGround(material, { strength = 0.13, roughAmount = 0.1, hueAmount = 0.16 } = {}) {
  const f = (n) => Number(n).toFixed(3);
  const sectorGlsl = CIGKV_SECTOR_GROUND.map((s) => `
        {
          float krD = distance(krXZ, vec2(${f(s.cx)}, ${f(s.cz)})) + krWobble;
          float krW = smoothstep(${f(s.r + SECTOR_FEATHER_M / 2)}, ${f(s.r - SECTOR_FEATHER_M / 2)}, krD);
          krTint = mix(krTint, vec3(${s.tint.map(f).join(', ')}), krW);
          krRough = mix(krRough, ${f(s.rough)}, krW);
          krDetail += (krNoise(krRotXZ / ${f(s.detailM)} + ${f(s.cx * .01)}) - 0.5) * ${f(s.detailAmp)} * krW;
          krW_${s.id} = krW;
        }`).join('');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMacroWorldPos;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMacroWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMacroWorldPos;
        float krHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float krNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return mix(mix(krHash(i), krHash(i + vec2(1.0, 0.0)), u.x),
                     mix(krHash(i + vec2(0.0, 1.0)), krHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float krMacro(vec2 xz) {
          return krNoise(xz / 64.0) * 0.62 + krNoise(xz / 23.0 + 17.31) * 0.38;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float krM = krMacro(vMacroWorldPos.xz);
        diffuseColor.rgb *= ${(1 - strength).toFixed(3)} + krM * ${(strength * 2).toFixed(3)};
        vec3 krWarm = vec3(1.0 + ${hueAmount.toFixed(3)}, 1.0, 1.0 - ${hueAmount.toFixed(3)});
        vec3 krCool = vec3(1.0 - ${hueAmount.toFixed(3)}, 1.0, 1.0 + ${hueAmount.toFixed(3)});
        diffuseColor.rgb *= mix(krCool, krWarm, smoothstep(0.25, 0.75, krM));
        // A1 — chão por setor (SSOT CIGKV_SECTOR_GROUND em materials3d)
        vec2 krXZ = vMacroWorldPos.xz;
        // ruído de detalhe fora dos eixos: lattice alinhado lia quadriculado
        vec2 krRotXZ = mat2(0.8, -0.6, 0.6, 0.8) * krXZ;
        float krWobble = (krNoise((krXZ + vec2(913.0, -471.0)) / 52.0) - 0.5) * 30.0;
        vec3 krTint = vec3(1.0);
        float krRough = 0.0;
        float krDetail = 0.0;
        float krW_patio = 0.0; float krW_proving = 0.0; float krW_parque = 0.0;
        float krW_urbano = 0.0; float krW_terminal = 0.0;
        ${sectorGlsl}
        float krCheb = max(abs(krXZ.x), abs(krXZ.y)) + krWobble * 0.6;
        float krWPer = smoothstep(${f(PERIMETER_IN_M)}, ${f(PERIMETER_OUT_M)}, krCheb) * 0.82;
        krTint = mix(krTint, vec3(${CIGKV_PERIMETER_GROUND.tint.map(f).join(', ')}), krWPer);
        krRough = mix(krRough, ${f(CIGKV_PERIMETER_GROUND.rough)}, krWPer);
        krDetail += (krNoise(krRotXZ / ${f(CIGKV_PERIMETER_GROUND.detailM)} + 7.7) - 0.5)
          * ${f(CIGKV_PERIMETER_GROUND.detailAmp)} * krWPer;
        diffuseColor.rgb *= krTint * (1.0 + krDetail);
        // gramática: sulcos do Pátio (anisotrópico diagonal)
        vec2 krRut = mat2(0.825, -0.565, 0.565, 0.825) * krXZ;
        diffuseColor.rgb *= 1.0 - krW_patio
          * smoothstep(0.55, 0.85, krNoise(vec2(krRut.x / 3.2, krRut.y / 30.0))) * 0.10;
        // gramática: poeira de desgaste do Proving
        diffuseColor.rgb *= 1.0 + krW_proving
          * smoothstep(0.58, 0.88, krNoise(krXZ / 21.0 + 3.1)) * 0.12;
        // gramática: litter fino do Parque
        diffuseColor.rgb *= 1.0 + krW_parque
          * (krNoise(krRotXZ / 2.8 + 11.3) - 0.5) * 0.14;
        // gramática: trincas orgânicas do Terminal (veredito G100 BUILD
        // 3724d26: "solo ainda marcado" — a junta de laje em grade reta de
        // 6 m lia como grade no solo em retrato; marca reta não entra).
        // Linha de crista do ruído (ridge) = trinca irregular, sem eixo.
        float krCrack = smoothstep(0.90, 0.995,
            1.0 - abs(krNoise(krXZ / 7.3 + 5.9) * 2.0 - 1.0))
          * (0.35 + 0.65 * krNoise(krXZ / 23.0 + 1.7));
        diffuseColor.rgb *= 1.0 - krW_terminal * krCrack * 0.16;
        // CIGKV CHÃO GENUÍNO (veredito G100 2026-12-30 18:35): quebra
        // fina multi-escala em TODO o mundo — os pontos "Roblox" eram
        // massa lavada entre setores. Micro 1,7 m + meso 4,3 m sem eixo
        // (ruído, nunca grade), amplitude contida p/ identidade pinada.
        float krMicro = krNoise(krRotXZ / 1.7 + 23.9) * 0.55
          + krNoise(krRotXZ / 4.3 + 9.2) * 0.45;
        diffuseColor.rgb *= 0.93 + krMicro * 0.14;
        // lama úmida coerente c/ poças do clima claro: manchas escuras
        // de baixa frequência em todo o CIGKV, brilho só onde molha.
        float krMud = smoothstep(0.56, 0.86, krNoise(krXZ / 17.0 + 31.7))
          * (0.45 + 0.55 * krNoise(krXZ / 5.1 + 4.6));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.70, 0.74), krMud * 0.55);
        // umidade localizada (Parque/Urbano): roughness menor em manchas
        float krWet = krW_parque * smoothstep(0.52, 0.82, krNoise(krXZ / 19.0 + 8.4))
          + krW_urbano * smoothstep(0.48, 0.80, krNoise(krXZ / 15.0 + 2.2))
          + krMud * 0.7;
        float krSectorRough = krRough - krWet * 0.10;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * ${(1 - roughAmount).toFixed(3)}
          + krMacro(vMacroWorldPos.xz + 41.7) * ${(roughAmount * 2).toFixed(3)}
          + krSectorRough, 0.45, 1.0);`);
  };
  material.customProgramCacheKey = () => `kr-sector-ground-${strength}-${roughAmount}-${hueAmount}`;
  material.userData.macroBreakup = { strength, roughAmount, hueAmount };
  material.userData.sectorGround = { sectors: CIGKV_SECTOR_GROUND.map((s) => s.id), featherM: SECTOR_FEATHER_M };
  return material;
}

// ============================================================================
// PRIADUS A2 — CHÃO POR SETOR (padrão CIGKV A1, referência de qualidade).
// Os 5 setores de Priadus (scenarios.sectorNames W2) ganham identidade de
// solo no shader do ÚNICO material do terreno — tint/roughness/gramática
// próprios por distrito + lodo abissal no perímetro, transição larga com
// borda ondulada por ruído. Zero draw/tri/textura novo: mesmo mesh, mesmo
// material, mesmo canvas 512² regenerado (regra dura da A1 do CIGKV).
// Centros/raios = layout 5× do Priadus (layout3d × linearScaleFor('Priadus')
// = √5: ±95→±212, ±100→±224, r 62/66→139/148; praça r 40→89 — o SSOT usa
// 104 p/ cobrir a praça do terminal, mesma mão do CIGKV). A função pura
// abaixo é o espelho testável headless do GLSL gerado dos MESMOS números
// (SSOT única: PRIADUS_SECTOR_GROUND; wobble semeado deslocado do CIGKV
// para as bordas orgânicas não coincidirem entre mundos).
// Gramática por setor (cânone Fase 12.2 + PRIADUS REALISMO):
//  · Pantanosa — lama negra encharcada: mais escura/fria e manchas de água
//    rasa que baixam a roughness (brilho de pântano LOCALIZADO — nunca o
//    chão inteiro molhado, lição da "areia molhada" do veredito G100
//    3724d26 no CIGKV);
//  · Bosque — litter fino de folhas sobre o musgo (ruído 2,8 m quente);
//  · Área de Caça — terra pisoteada nas trilhas (sulcos anisotrópicos
//    diagonais suaves, sem grade reta);
//  · Templo Antigo — musgo rastejante nas juntas da pedra (patches verdes
//    por ridge de ruído + roughness maior onde o musgo toma);
//  · Terminal ZEX — placas técnicas oxidadas (manchas frias em 2 escalas
//    + speckle fino de ferrugem);
//  · Perímetro — lodo abissal molhado (mais escuro e azulado, algas em
//    manchas largas, roughness menor — o anel de água do cânone do
//    terreno: ilhas de mangue emergindo do abismo).
// ============================================================================
export const PRIADUS_SECTOR_GROUND = Object.freeze([
  // tint = multiplicador sobre o canvas base (musgo '#46543e'); rough =
  // delta de roughness; detailM/detailAmp = gramática de ruído do setor.
  // Tints todos dentro de [.80, 1.12] — piso de visibilidade da Fase 4a
  // (nenhum setor pode escurecer o chão para tela preta).
  Object.freeze({ id: 'pantanosa', label: 'Área Pantanosa', cx: -212, cz: -212, r: 139, tint: [.86, .95, .94], rough: -.05, detailM: 5, detailAmp: .12 }),
  Object.freeze({ id: 'bosque',    label: 'Bosque',         cx: 212,  cz: -212, r: 139, tint: [1.10, 1.03, .84], rough: .04, detailM: 2.8, detailAmp: .13 }),
  Object.freeze({ id: 'caca',      label: 'Área de Caça',   cx: -224, cz: 212,  r: 148, tint: [1.06, .97, .95],  rough: .06, detailM: 14, detailAmp: .08 }),
  Object.freeze({ id: 'templo',    label: 'Templo Antigo',  cx: 224,  cz: 212,  r: 148, tint: [.95, 1.03, .90],  rough: .07, detailM: 9, detailAmp: .11 }),
  Object.freeze({ id: 'terminal',  label: 'Terminal ZEX',   cx: 0,    cz: 0,    r: 104, tint: [1.0, 1.0, 1.12],  rough: .02, detailM: 18, detailAmp: .05 }),
]);
export const PRIADUS_PERIMETER_GROUND = Object.freeze({
  id: 'lodo', label: 'Lodo Abissal', tint: [.80, .88, .94], rough: -.07, detailM: 30, detailAmp: .08,
});
// Semente do wobble deslocada da CIGKV (913/-471, escala 52): as bordas
// onduladas de dois mundos diferentes nunca coincidem (teste cego Fase 10).
const PRIADUS_WOBBLE = Object.freeze([-611, -739]);
const PRIADUS_WOBBLE_SCALE = 48;
const PRIADUS_WOBBLE_M = 28;

/**
 * Identidade do chão Priadus em (x,z) — pura, determinística, headless.
 * @returns {{weights:Object, tint:number[], roughDelta:number, dominant:string}}
 */
export function priadusSectorGroundAt(x, z) {
  const wobble = (sectorNoise(x + PRIADUS_WOBBLE[0], z + PRIADUS_WOBBLE[1], PRIADUS_WOBBLE_SCALE) - .5) * PRIADUS_WOBBLE_M;
  const weights = {};
  let tint = [1, 1, 1], roughDelta = 0, dominant = 'base', best = 0;
  for (const s of PRIADUS_SECTOR_GROUND) {
    const d = Math.hypot(x - s.cx, z - s.cz) + wobble;
    const w = smoothstepJs(s.r + SECTOR_FEATHER_M / 2, s.r - SECTOR_FEATHER_M / 2, d);
    weights[s.id] = +w.toFixed(4);
    if (w > 0) {
      tint = tint.map((c, i) => c + (s.tint[i] - c) * w);
      roughDelta += (s.rough - roughDelta) * w;
      if (w > best) { best = w; dominant = s.id; }
    }
  }
  const cheb = Math.max(Math.abs(x), Math.abs(z)) + wobble * .6;
  const wp = smoothstepJs(PERIMETER_IN_M, PERIMETER_OUT_M, cheb) * .82;
  weights.lodo = +wp.toFixed(4);
  if (wp > 0) {
    tint = tint.map((c, i) => c + (PRIADUS_PERIMETER_GROUND.tint[i] - c) * wp);
    roughDelta += (PRIADUS_PERIMETER_GROUND.rough - roughDelta) * wp;
    if (wp > best) dominant = 'lodo';
  }
  return { weights, tint: tint.map((c) => +c.toFixed(4)), roughDelta: +roughDelta.toFixed(4), dominant };
}

/**
 * Aplica o chão por setor do Priadus (A2) num material de terreno, num
 * único onBeforeCompile — mesmo contrato da A1 do CIGKV: ~60 ALU/fragmento,
 * zero textura/draw/tri novo. Gramática por setor além do tint/rough:
 * Pantanosa molhada LOCALIZADA, litter do Bosque, trilhas pisoteadas da
 * Área de Caça, musgo nas juntas do Templo, oxidação de placas do Terminal,
 * algas do lodo abissal. roughMin 0,40 (abaixo do piso 0,45 do CIGKV:
 * pântano CANÔNICO tem brilho de água rasa em manchas — a Fase 4a já
 * garante o piso de visibilidade geral, e o chão inteiro nunca desce).
 */
export function applyPriadusSectorGround(material, { strength = 0.13, roughAmount = 0.1, hueAmount = 0.12, roughMin = 0.4 } = {}) {
  const f = (n) => Number(n).toFixed(3);
  const sectorGlsl = PRIADUS_SECTOR_GROUND.map((s) => `
        {
          float krD = distance(krXZ, vec2(${f(s.cx)}, ${f(s.cz)})) + krWobble;
          float krW = smoothstep(${f(s.r + SECTOR_FEATHER_M / 2)}, ${f(s.r - SECTOR_FEATHER_M / 2)}, krD);
          krTint = mix(krTint, vec3(${s.tint.map(f).join(', ')}), krW);
          krRough = mix(krRough, ${f(s.rough)}, krW);
          krDetail += (krNoise(krXZ / ${f(s.detailM)} + ${f(s.cx * .01)}) - 0.5) * ${f(s.detailAmp)} * krW;
          krW_${s.id} = krW;
        }`).join('');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMacroWorldPos;')
      .replace('#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvMacroWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMacroWorldPos;
        float krHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float krNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return mix(mix(krHash(i), krHash(i + vec2(1.0, 0.0)), u.x),
                     mix(krHash(i + vec2(0.0, 1.0)), krHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float krMacro(vec2 xz) {
          return krNoise(xz / 64.0) * 0.62 + krNoise(xz / 23.0 + 17.31) * 0.38;
        }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float krM = krMacro(vMacroWorldPos.xz);
        diffuseColor.rgb *= ${(1 - strength).toFixed(3)} + krM * ${(strength * 2).toFixed(3)};
        vec3 krWarm = vec3(1.0 + ${hueAmount.toFixed(3)}, 1.0, 1.0 - ${hueAmount.toFixed(3)});
        vec3 krCool = vec3(1.0 - ${hueAmount.toFixed(3)}, 1.0, 1.0 + ${hueAmount.toFixed(3)});
        diffuseColor.rgb *= mix(krCool, krWarm, smoothstep(0.25, 0.75, krM));
        // A2 — chão por setor (SSOT PRIADUS_SECTOR_GROUND em materials3d)
        vec2 krXZ = vMacroWorldPos.xz;
        float krWobble = (krNoise((krXZ + vec2(${f(PRIADUS_WOBBLE[0])}, ${f(PRIADUS_WOBBLE[1])})) / ${f(PRIADUS_WOBBLE_SCALE)}) - 0.5) * ${f(PRIADUS_WOBBLE_M)};
        vec3 krTint = vec3(1.0);
        float krRough = 0.0;
        float krDetail = 0.0;
        float krW_pantanosa = 0.0; float krW_bosque = 0.0; float krW_caca = 0.0;
        float krW_templo = 0.0; float krW_terminal = 0.0;
        ${sectorGlsl}
        float krCheb = max(abs(krXZ.x), abs(krXZ.y)) + krWobble * 0.6;
        float krWPer = smoothstep(${f(PERIMETER_IN_M)}, ${f(PERIMETER_OUT_M)}, krCheb) * 0.82;
        krTint = mix(krTint, vec3(${PRIADUS_PERIMETER_GROUND.tint.map(f).join(', ')}), krWPer);
        krRough = mix(krRough, ${f(PRIADUS_PERIMETER_GROUND.rough)}, krWPer);
        krDetail += (krNoise(krXZ / ${f(PRIADUS_PERIMETER_GROUND.detailM)} + 3.9) - 0.5)
          * ${f(PRIADUS_PERIMETER_GROUND.detailAmp)} * krWPer;
        diffuseColor.rgb *= krTint * (1.0 + krDetail);
        // gramática: água rasa da Pantanosa (molhado LOCALIZADO, não geral)
        float krWetPant = krW_pantanosa * smoothstep(0.55, 0.85, krNoise(krXZ / 17.0 + 4.2));
        diffuseColor.rgb *= 1.0 - krWetPant * 0.10;
        // gramática: litter fino de folhas do Bosque (quente, 2,8 m)
        diffuseColor.rgb *= 1.0 + krW_bosque * (krNoise(krXZ / 2.8 + 11.7) - 0.5) * 0.20;
        // gramática: trilhas pisoteadas da Área de Caça (sulco diagonal suave)
        vec2 krRutC = mat2(0.825, -0.565, 0.565, 0.825) * krXZ;
        diffuseColor.rgb *= 1.0 - krW_caca
          * smoothstep(0.55, 0.85, krNoise(vec2(krRutC.x / 3.5, krRutC.y / 28.0))) * 0.09;
        // gramática: musgo rastejante nas juntas do Templo (ridge, sem grade)
        float krMoss = smoothstep(0.62, 0.90,
            1.0 - abs(krNoise(krXZ / 6.5 + 9.1) * 2.0 - 1.0))
          * (0.40 + 0.60 * krNoise(krXZ / 21.0 + 6.3));
        diffuseColor.rgb = mix(diffuseColor.rgb,
          diffuseColor.rgb * vec3(0.92, 1.10, 0.88), krW_templo * krMoss);
        // gramática: oxidação em placas do Terminal (2 escalas + speckle)
        float krOx = krW_terminal * smoothstep(0.52, 0.82, krNoise(krXZ / 18.0 + 2.9));
        diffuseColor.rgb *= 1.0 - krOx * 0.12;
        diffuseColor.rgb *= 1.0 + krW_terminal * (krNoise(krXZ / 1.9 + 7.4) - 0.5) * 0.10;
        // gramática: algas largas do lodo abissal (perímetro)
        diffuseColor.rgb *= 1.0 - krWPer * smoothstep(0.58, 0.88, krNoise(krXZ / 26.0 + 5.1)) * 0.08;
        // umidade/roughness por setor: água rasa molha, musgo fosqueia
        float krSectorRough = krRough - krWetPant * 0.12
          - krWPer * smoothstep(0.58, 0.88, krNoise(krXZ / 26.0 + 5.1)) * 0.10
          + krW_templo * krMoss * 0.06;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * ${(1 - roughAmount).toFixed(3)}
          + krMacro(vMacroWorldPos.xz + 41.7) * ${(roughAmount * 2).toFixed(3)}
          + krSectorRough, ${f(roughMin)}, 1.0);`);
  };
  material.customProgramCacheKey = () => `kr-priadus-sector-ground-${strength}-${roughAmount}-${hueAmount}-${roughMin}`;
  material.userData.macroBreakup = { strength, roughAmount, hueAmount };
  material.userData.priadusSectorGround = { sectors: PRIADUS_SECTOR_GROUND.map((s) => s.id), featherM: SECTOR_FEATHER_M };
  return material;
}
