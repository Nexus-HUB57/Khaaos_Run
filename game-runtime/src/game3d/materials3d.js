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
