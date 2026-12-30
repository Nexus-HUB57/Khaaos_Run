// Khaaos Run — chama procedural (Lucas 2026-12-29: "chamas Roblox" fora).
//
// Cone emissivo liso e plano liso aditivo liam brinquedo: silhueta dura,
// cor chapada, zero língua de fogo. Esta é a chama única do jogo: 3 planos
// cruzados a 60° FUNDIDOS numa geometria só (1 draw call por chama, mesmo
// custo do cone que substitui — orçamento do G100 intacto) com shader
// procedural: línguas de ruído subindo, gradiente branco-amarelo (núcleo)
// → laranja → vermelho transparente (ponta/borda), blending aditivo e
// depthWrite desligado (fogo não escreve profundidade nem corta o que
// está atrás). Sem textura, sem asset externo.
//
// Contrato compatível com os animadores existentes (cone/plano):
//   • mesh.name preservado pelo chamador (opts.name);
//   • mesh.scale / position são do chamador — geometria centrada na origem
//     com largura 2·radius e altura height, como o ConeGeometry(radius,
//     height) que ela substitui (base em -height/2, ponta em +height/2);
//   • material.emissive (Color), material.emissiveIntensity e
//     material.opacity seguem legíveis/escrevíveis — escrevem nos
//     uniforms uIntensity/uOpacity, então flicker/boost antigos funcionam
//     sem tocar nos animadores;
//   • mesh.userData.flame = { update(t, flicker?), radius, height, phase,
//     planes, material } — update avança uTime/fase e o tremor;
//     mesh.userData.updateFlame é o mesmo update (atalho);
//   • userData.noMerge: peça animada nunca entra na fusão estática.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FLAME_PLANES = 3;

const VERT = /* glsl */`
  uniform float uTime;
  uniform float uPhase;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // balanço da ponta: a língua verga com o calor, base ancorada
    float sway = sin(uTime * 3.1 + uPhase + uv.y * 4.2)
               + .6 * sin(uTime * 5.7 + uPhase * 1.7 + uv.y * 7.0);
    p.x += sway * uv.y * uv.y * .07;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const FRAG = /* glsl */`
  uniform float uTime;
  uniform float uPhase;
  uniform float uIntensity;
  uniform float uOpacity;
  uniform float uFlicker;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    float x = vUv.x * 2.0 - 1.0;   // -1..1 across the plane
    float y = vUv.y;               // 0 base .. 1 tip
    // línguas: ruído sobe (y - t) e aperta perto da ponta; duas oitavas
    float rise = uTime * 1.9 + uPhase;
    float n = noise(vec2(x * 2.3 + uPhase, y * 3.2 - rise)) * .65
            + noise(vec2(x * 5.1 - uPhase, y * 6.5 - rise * 1.7)) * .35;
    // campo de calor: forte na base/centro, some na ponta e nas bordas,
    // recortado pelo ruído — é ele que desenha as línguas separadas
    float heat = (1.0 - y) * 1.18 - abs(x) * (.5 + y * 1.05)
               + (n - .5) * (.34 + y * .62);
    float body = smoothstep(0.0, .38, heat);
    float alpha = body * smoothstep(0.0, .07, y) * uOpacity * uFlicker;
    if (alpha < .003) discard;
    // gradiente por calor: vermelho escuro → laranja → amarelo → núcleo
    // branco-amarelo (só onde o calor é máximo, junto da base)
    vec3 col = mix(vec3(.45, .04, .01), vec3(.92, .24, .02), smoothstep(.02, .34, heat));
    col = mix(col, vec3(1.0, .55, .08), smoothstep(.3, .62, heat));
    col = mix(col, vec3(1.0, .82, .3), smoothstep(.58, .88, heat));
    col = mix(col, vec3(1.0, .97, .82), smoothstep(.86, 1.12, heat));
    // emissiveIntensity legado (~1.2–1.7 idle, boost de hazard até ~5)
    // vira brilho sem estourar o núcleo já no idle
    col *= (.55 + .45 * uIntensity) * uFlicker;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Geometria cacheada por tamanho: dezenas de fogueiras/braseiros do mesmo
// tamanho compartilham os 3 planos fundidos (dispose só solta o buffer GL;
// o próximo render re-sobe — seguro com o dispose do trem).
const geoCache = new Map();
function flameGeometry(radius, height) {
  const key = `${radius.toFixed(3)}x${height.toFixed(3)}`;
  let geo = geoCache.get(key);
  if (!geo) {
    const planes = [];
    for (let i = 0; i < FLAME_PLANES; i++) {
      const plane = new THREE.PlaneGeometry(radius * 2, height);
      plane.rotateY((i / FLAME_PLANES) * Math.PI);
      planes.push(plane);
    }
    geo = mergeGeometries(planes);
    for (const plane of planes) plane.dispose();
    geoCache.set(key, geo);
  }
  return geo;
}

/**
 * Cria uma chama procedural no lugar de um cone/plano de fogo.
 * @param {{radius?:number, height?:number, name?:string, phase?:number,
 *          emissive?:string, color?:string, intensity?:number,
 *          opacity?:number}} opts
 * @returns {THREE.Mesh} mesh com userData.flame.update(t) e material
 *          compatível (emissive/emissiveIntensity/opacity).
 */
export function createFlame({
  radius = .3, height = .8, name = '', phase = 0,
  emissive = '#ff6a00', color = '#ff8c1a', intensity = 1.5, opacity = 1,
} = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: phase },
    uIntensity: { value: intensity },
    uOpacity: { value: opacity },
    uFlicker: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  // Compatibilidade com o material emissivo que ela substitui: quem lia/
  // escrevia emissive/emissiveIntensity/opacity segue funcionando.
  material.emissive = new THREE.Color(emissive);
  material.color = new THREE.Color(color);
  Object.defineProperties(material, {
    emissiveIntensity: {
      get: () => uniforms.uIntensity.value,
      set: (v) => { uniforms.uIntensity.value = v; },
      enumerable: true, configurable: true,
    },
    opacity: {
      get: () => uniforms.uOpacity.value,
      set: (v) => { uniforms.uOpacity.value = v; },
      enumerable: true, configurable: true,
    },
  });
  const mesh = new THREE.Mesh(flameGeometry(radius, height), material);
  if (name) mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4; // após opacos, antes das partículas (6)
  const update = (t, flicker) => {
    if (!Number.isFinite(t)) return mesh;
    uniforms.uTime.value = t;
    uniforms.uFlicker.value = Number.isFinite(flicker)
      ? flicker
      : .88 + Math.sin(t * 11 + phase) * .08 + Math.sin(t * 23.7 + phase * 2.1) * .05;
    return mesh;
  };
  mesh.userData.noMerge = true;
  mesh.userData.flame = {
    isFlame: true, planes: FLAME_PLANES, radius, height, phase, material, update,
  };
  mesh.userData.updateFlame = update;
  return mesh;
}

/** Atalho p/ animadores: avança a chama de um mesh criado por createFlame. */
export function updateFlame(mesh, t, flicker) {
  return mesh?.userData?.flame?.update?.(t, flicker) ?? mesh;
}
