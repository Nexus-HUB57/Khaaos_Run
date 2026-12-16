// Khaaos Run — Pós-processamento "Live Action" (Fase 3 — realismo).
// EffectComposer: RenderPass → Bloom sutil → Grade cinematográfico → OutputPass.
// O grade adiciona vinheta, grão de filme, contraste leve e tinta as sombras de
// frio / altas luzes de quente (look de câmera de cinema). Escap via ?fx=0.
//
// Onda 2/A2 (Missão CIGKV, 2026-12-16) — GRADE BARATO NO LOW + AO FAKE:
// o tier low (moto g(100), onde Lucas julga) era render direto, sem grade
// nenhum: o mundo que ele vê era a versão mais crua e com cor divergente dos
// outros tiers. Agora o plano low (perf3d.postFxPlanFor) é GRADE-ONLY de
// 1 passe fundido: RenderPass → LowGradeShader (grade + ACES + sRGB no mesmo
// fragment, 1 tap de textura, sem grão/sharpen/bloom/SAO/SSR) num RT
// HalfFloat com MSAA 2× (o render direto tinha antialias de canvas; sem MSAA
// no RT o low regrediria em serrilhado justamente onde a legibilidade mora).
// Custo extra vs direto: 1 quad fullscreen + banda do RT na resolução
// tier×DRS. A matemática ACES/sRGB replica a do OutputPass (mesma curva,
// exposição sincronizada do renderer a cada frame) — céu/cor coerentes
// entre tiers. AO fake estrutural: saia de contato instanciada (1 draw) na
// base das construções, deslocada p/ longe do sol (blob direcional), sem
// PointLight novo e sem tocar world3d/main3d (a cena chega pronta aqui).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SAOPass } from 'three/examples/jsm/postprocessing/SAOPass.js';
import { SSRPass } from 'three/examples/jsm/postprocessing/SSRPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { postFxPlanFor } from './perf3d.js'; // Fase 35 — plano por tier (SSR só no high)

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    // Acabamento limpo de beta: o grão continua orgânico, mas não mascara
    // normal maps, roughness e microdetalhes de fachadas/terreno.
    uGrain: { value: 0.022 },
    uVignette: { value: 0.23 },
    uSaturation: { value: 1.045 },
    uContrast: { value: 1.035 },
    uHighlightRollOff: { value: 0.28 },
    uSharpen: { value: 0.12 },
    // Onda 2/A2 — split-tone vira uniforme (plano por tier em perf3d):
    // medium/high mantêm os valores históricos; o low puxa dourado × sombra azul.
    uShadowTint: { value: new THREE.Vector3(0.93, 0.985, 1.06) },
    uHighTint: { value: new THREE.Vector3(1.05, 1.0, 0.94) },
    uResolution: { value: new THREE.Vector2(1, 1) },
    // T74-opt T02 — DOCX W1: chuva ácida é o clima canônico (ACID_RAIN F42).
    // Tint verde-ácido + vinheta que fecha + ganho de névoa nos escuros;
    // lerp de 1,5 s in/out (setAcidTint) — custo ZERO quando inativo (uAcid=0
    // torna as três operações no-op no shader).
    uAcid: { value: 0 },
    uAcidColor: { value: new THREE.Color('#8fbf3f') },
    // Fase 4a — névoa ALUCINÓGENA de Priadus (P1.3, violeta #7A4A8C): tint
    // violeta + warp sutil de UV (alucinação), com o mesmo lerp de 1,5 s do
    // ácido — custo ZERO quando inativo (uSpore=0 torna as operações no-op).
    uSpore: { value: 0 },
    uSporeColor: { value: new THREE.Color('#7a4a8c') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uGrain, uVignette, uSaturation, uContrast, uHighlightRollOff, uSharpen;
    uniform vec3 uShadowTint, uHighTint;
    uniform float uAcid;
    uniform vec3 uAcidColor;
    uniform float uSpore;
    uniform vec3 uSporeColor;
    uniform vec2 uResolution;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uTime) * 43758.5453); }
    void main() {
      // Fase 4a — warp alucinógeno sutil (só com uSpore > 0; uSpore=0 ⇒ wuv=vUv)
      vec2 wuv = vUv + vec2(sin(vUv.y * 24.0 + uTime * 0.9), cos(vUv.x * 20.0 + uTime * 0.7)) * 0.0016 * uSpore;
      vec4 c = texture2D(tDiffuse, wuv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      // tinta de cinema: sombras frias, altas luzes quentes
      c.rgb *= mix(uShadowTint, uHighTint, smoothstep(0.15, 0.85, l));
      // contraste + saturação controlados
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb = mix(vec3(l), c.rgb, uSaturation);
      // shoulder suave: preserva metal molhado, céu e luminárias sem clipping
      float peak = max(max(c.rgb.r, c.rgb.g), c.rgb.b);
      float shoulder = max(peak - 0.78, 0.0) * uHighlightRollOff;
      c.rgb /= (1.0 + shoulder);
      // Recupera microcontraste perdido na resolução dinâmica sem halo de
      // oversharpen: a vizinhança é usada somente como detalhe de alta frequência.
      vec2 px = 1.0 / max(uResolution, vec2(1.0));
      vec3 neighborhood = (
        texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb +
        texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb +
        texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb
      ) * 0.25;
      c.rgb += (c.rgb - neighborhood) * uSharpen;
      // vinheta (T74-opt T02: fecha ainda mais durante a chuva ácida)
      vec2 d = vUv - 0.5;
      float vig = 1.0 - (uVignette + uAcid * 0.10) * dot(d, d) * 1.9;
      c.rgb *= clamp(vig, 0.0, 1.0);
      // T74-opt T02 — grade ácido: mancha esverdeada + fogGain (escuros
      // sobem para o verde da chuva ácida — a floresta devora a cidade)
      c.rgb = mix(c.rgb, mix(c.rgb, c.rgb * uAcidColor + vec3(0.015, 0.045, 0.010), 0.62), uAcid);
      c.rgb = mix(c.rgb, uAcidColor * 0.55, uAcid * 0.10 * (1.0 - l));
      // Fase 4a — grade alucinógeno: mancha violeta + escuros que sobem para
      // o violeta (pesos menores que o ácido — a névoa confunde sem escurecer)
      c.rgb = mix(c.rgb, mix(c.rgb, c.rgb * uSporeColor + vec3(0.030, 0.010, 0.045), 0.5), uSpore);
      c.rgb = mix(c.rgb, uSporeColor * 0.55, uSpore * 0.08 * (1.0 - l));
      // grão de filme animado
      float g = (hash(vUv * vec2(1920.0, 1080.0)) - 0.5) * uGrain;
      c.rgb += g;
      gl_FragColor = vec4(max(c.rgb, 0.0), c.a);
    }`,
};

// Onda 2/A2 — grade do LOW: MESMA matemática do GradeShader (split-tone,
// contraste, saturação, shoulder, vinheta, tints ácido/esporo) SEM grão,
// SEM sharpen (4 taps a menos) e com ACES + sRGB FUNDIDOS no passe —
// dispensa o OutputPass: 1 quad fullscreen, 1 tap, é o passe inteiro.
// ACES = curva Narkowicz idêntica à do three (tonemapping_pars_fragment);
// sRGB = LinearTosRGB idêntico ao colorspace_pars_fragment. Exposição vem
// do renderer (uExposure sincronizado por frame) — mesma do OutputPass.
export const LowGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.26 },
    uSaturation: { value: 1.055 },
    uContrast: { value: 1.045 },
    uHighlightRollOff: { value: 0.30 },
    uShadowTint: { value: new THREE.Vector3(0.925, 0.98, 1.065) },
    uHighTint: { value: new THREE.Vector3(1.06, 1.0, 0.925) },
    uExposure: { value: 1.24 },
    uAcid: { value: 0 },
    uAcidColor: { value: new THREE.Color('#8fbf3f') },
    uSpore: { value: 0 },
    uSporeColor: { value: new THREE.Color('#7a4a8c') },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uSaturation, uContrast, uHighlightRollOff, uExposure;
    uniform vec3 uShadowTint, uHighTint;
    uniform float uAcid;
    uniform vec3 uAcidColor;
    uniform float uSpore;
    uniform vec3 uSporeColor;
    varying vec2 vUv;
    void main() {
      vec2 wuv = vUv + vec2(sin(vUv.y * 24.0 + uTime * 0.9), cos(vUv.x * 20.0 + uTime * 0.7)) * 0.0016 * uSpore;
      vec4 c = texture2D(tDiffuse, wuv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      // split-tone fim de tarde dourado: sombra azul × alta luz quente
      c.rgb *= mix(uShadowTint, uHighTint, smoothstep(0.15, 0.85, l));
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb = mix(vec3(l), c.rgb, uSaturation);
      float peak = max(max(c.rgb.r, c.rgb.g), c.rgb.b);
      float shoulder = max(peak - 0.78, 0.0) * uHighlightRollOff;
      c.rgb /= (1.0 + shoulder);
      vec2 d = vUv - 0.5;
      float vig = 1.0 - (uVignette + uAcid * 0.10) * dot(d, d) * 1.9;
      c.rgb *= clamp(vig, 0.0, 1.0);
      c.rgb = mix(c.rgb, mix(c.rgb, c.rgb * uAcidColor + vec3(0.015, 0.045, 0.010), 0.62), uAcid);
      c.rgb = mix(c.rgb, uAcidColor * 0.55, uAcid * 0.10 * (1.0 - l));
      c.rgb = mix(c.rgb, mix(c.rgb, c.rgb * uSporeColor + vec3(0.030, 0.010, 0.045), 0.5), uSpore);
      c.rgb = mix(c.rgb, uSporeColor * 0.55, uSpore * 0.08 * (1.0 - l));
      // ACES fílmico (mesma curva do OutputPass) + sRGB, fundidos
      vec3 x = max(c.rgb, 0.0) * uExposure;
      vec3 aces = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      vec3 srgb = mix(pow(aces, vec3(0.41666)) * 1.055 - 0.055, aces * 12.92,
                      vec3(lessThanEqual(aces, vec3(0.0031308))));
      gl_FragColor = vec4(srgb, c.a);
    }`,
};

// Aplica os parâmetros de grade do plano (perf3d) aos uniforms do passe.
function applyGradePlan(grade, plan) {
  const g = plan.grade;
  if (!g) return;
  grade.uniforms.uContrast.value = g.contrast;
  grade.uniforms.uSaturation.value = g.saturation;
  grade.uniforms.uVignette.value = g.vignette;
  grade.uniforms.uHighlightRollOff.value = g.highlightRollOff;
  grade.uniforms.uShadowTint.value.set(...g.shadowTint);
  grade.uniforms.uHighTint.value.set(...g.highTint);
}

// ---------------------------------------------------------------------------
// Onda 2/A2 — AO FAKE ESTRUTURAL (saia de contato + blob direcional).
// O low não tem SAO: construção encostava no chão sem oclusão nenhuma
// (caixa flutuando sobre bilhar). A saia é UM InstancedMesh de planos com
// gradiente radial quente na base de cada construção elegível, deslocado
// p/ longe do sol (a oclusão mora do lado oposto à luz — no fim de tarde
// dourado do #556, sol a noroeste ⇒ saia puxa p/ sudeste). Props/árvores/
// pedras já têm blob próprio (world3d.buildContactShadows) e o avatar idem
// (entities3d) — aqui é só ESTRUTURA (footprint ≥2,6 m, altura ≥2,4 m).
// Meshes fundidos de distrito (>36 m de bbox) ficam fora: bbox gigante
// viraria mancha única; declarado no PR como limite conhecido.
// ---------------------------------------------------------------------------
export const FAKE_AO_NAME = 'fakeAoSkirts';

// Cache por cena: troca de tier (rebuildPost) não repete a varredura de
// bbox (~76 ms medidos headless no CIGKV low); cena nova = varredura nova.
const _skirtCache = new WeakMap();

export function collectFakeAoCandidates(scene, { maxSkirts = 160 } = {}) {
  const cached = _skirtCache.get(scene);
  if (cached && cached.maxSkirts === maxSkirts) return cached.entries;
  const box = new THREE.Box3(), size = new THREE.Vector3(), center = new THREE.Vector3();
  const found = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.visible) return;
    if (o.name === 'terrain' || o.name === FAKE_AO_NAME) return;
    const mat = o.material;
    if (!mat || Array.isArray(mat) || mat.transparent) return;
    box.setFromObject(o);
    if (!Number.isFinite(box.min.y)) return;
    box.getSize(size); box.getCenter(center);
    const w = size.x, d = size.z, h = size.y;
    if (h < 2.4 || Math.min(w, d) < 2.6 || Math.max(w, d) > 36) return;
    if (w * d > 700 || Math.abs(box.min.y) > 1.2) return;
    found.push({ x: center.x, z: center.z, w, d, h, baseY: box.min.y, area: w * d });
  });
  // Partes aninhadas da mesma construção (corpo + telhado) geram candidatos
  // concêntricos: fica o maior footprint, os demais são duplicata.
  found.sort((a, b) => b.area - a.area);
  const kept = [];
  for (const c of found) {
    const dup = kept.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < Math.max(1.2, 0.35 * Math.min(k.w, k.d)));
    if (!dup) kept.push(c);
    if (kept.length >= maxSkirts) break;
  }
  _skirtCache.set(scene, { maxSkirts, entries: kept });
  return kept;
}

let _skirtTex = null;
function skirtTexture() {
  if (_skirtTex) return _skirtTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62);
  // marrom quente (terra/lama do CIGKV), não preto-azulado: oclusão de
  // contato em luz dourada lê quente; alpha macio p/ não virar tapete.
  g.addColorStop(0, 'rgba(26,18,10,0.88)');
  g.addColorStop(0.55, 'rgba(26,18,10,0.45)');
  g.addColorStop(1, 'rgba(26,18,10,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  _skirtTex = new THREE.CanvasTexture(c);
  _skirtTex.colorSpace = THREE.SRGBColorSpace;
  return _skirtTex;
}

export function removeFakeAoSkirts(scene) {
  const old = scene.getObjectByName(FAKE_AO_NAME);
  if (!old) return false;
  scene.remove(old);
  old.geometry?.dispose?.();
  old.material?.dispose?.();
  return true;
}

// Constrói (ou reconstrói) a saia na cena. Idempotente: troca de tier via
// rebuildPost não duplica — createPostFX remove antes e só o low recoloca.
export function buildFakeAoSkirts(scene, { maxSkirts = 160, opacity = 0.5 } = {}) {
  removeFakeAoSkirts(scene);
  const entries = collectFakeAoCandidates(scene, { maxSkirts });
  if (!entries.length) return null;
  // Direção do sol: a DirectionalLight que projeta sombra. Blob desloca
  // p/ o lado oposto (oclusão de contato mora longe da luz direta).
  let sunXZ = null;
  scene.traverse((o) => {
    if (!sunXZ && o.isDirectionalLight && o.castShadow) {
      const len = Math.hypot(o.position.x, o.position.z);
      if (len > 1) sunXZ = { x: o.position.x / len, z: o.position.z / len };
    }
  });
  const mat = new THREE.MeshBasicMaterial({
    map: skirtTexture(), transparent: true, depthWrite: false,
    opacity: Math.max(0.05, Math.min(1, opacity)),
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, entries.length);
  im.name = FAKE_AO_NAME;
  const dummy = new THREE.Object3D();
  entries.forEach((e, i) => {
    const k = sunXZ ? Math.min(0.55, 0.1 + e.h * 0.05) : 0;
    dummy.position.set(
      e.x - (sunXZ?.x ?? 0) * k,
      Math.min(Math.max(e.baseY, 0), 0.6) + 0.035 + (i % 24) * 0.00015,
      e.z - (sunXZ?.z ?? 0) * k,
    );
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(e.w * 1.22 + 0.7, e.d * 1.22 + 0.7, 1);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.renderOrder = 1; // mesma banda dos blobs de contato existentes
  im.castShadow = false;
  im.receiveShadow = false;
  im.frustumCulled = false; // 1 draw sempre (≤160 tris): sem pop de cull
  scene.add(im);
  return im;
}

// Cria a cadeia de pós-processamento; retorna null se indisponível (fallback direto).
export function createPostFX(renderer, scene, camera, { quality = 'high' } = {}) {
  try {
    // Fase 35 — plano por tier (perf3d.postFxPlanFor): intensidade de bloom,
    // grão do grade e SSR (exclusivo do high) vêm da MESMA fonte de verdade
    // usada pelo auto-tier em runtime — medium deixou de pagar SSR (achado G2).
    const plan = postFxPlanFor(quality);
    if (!plan) return null;
    const size = renderer.getSize(new THREE.Vector2());
    let composer, sao = null, ssr = null, bloom = null, grade, fakeAo = null;
    if (plan.gradeOnly) {
      // Onda 2/A2 — low: RenderPass → grade fundido (ACES+sRGB no passe).
      // RT HalfFloat c/ MSAA (samples do plano) preserva o antialias que o
      // render direto tinha no canvas. 2 draws de tela cheia no total,
      // 1 além da cena; nenhum passe intermediário.
      const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
        type: THREE.HalfFloatType, samples: plan.samples ?? 0,
      });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      grade = new ShaderPass(LowGradeShader);
      applyGradePlan(grade, plan);
      grade.uniforms.uExposure.value = renderer.toneMappingExposure;
      composer.addPass(grade);
      if (plan.fakeAo) {
        try { fakeAo = buildFakeAoSkirts(scene, plan.fakeAo); } catch { fakeAo = null; }
      }
    } else {
      // Tier com SAO real não precisa (nem deve) empilhar a saia fake.
      removeFakeAoSkirts(scene);
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const saoSize = new THREE.Vector2(
        Math.max(320, Math.floor(size.x * plan.ssao.resolutionScale)),
        Math.max(180, Math.floor(size.y * plan.ssao.resolutionScale)),
      );
      sao = new SAOPass(scene, camera, saoSize);
      sao.params.saoBias = plan.ssao.bias;
      sao.params.saoIntensity = plan.ssao.intensity;
      sao.params.saoScale = plan.ssao.scale;
      sao.params.saoKernelRadius = plan.ssao.kernelRadius;
      sao.params.saoMinResolution = plan.ssao.minResolution;
      sao.params.saoBlur = true;
      sao.params.saoBlurRadius = plan.ssao.blurRadius;
      sao.params.saoBlurStdDev = plan.ssao.blurStdDev;
      composer.addPass(sao);
      // SSR é deliberadamente limitado ao tier alto e renderizado em resolução
      // reduzida: reflexos de asfalto molhado/metal permanecem convincentes sem
      // transformar o Barburhen em um custo de GPU incompatível com touch.
      if (plan.ssr) {
        try {
          ssr = new SSRPass({
            renderer, scene, camera,
            width: Math.max(320, Math.floor(size.x * .72)),
            height: Math.max(180, Math.floor(size.y * .72)),
          });
          ssr.maxDistance = 22;
          ssr.thickness = .12;
          ssr.opacity = .28;
          ssr.blur = true;
          ssr.fresnel = true;
          ssr.distanceAttenuation = true;
          composer.addPass(ssr);
        } catch {
          ssr = null;
        }
      }
      bloom = new UnrealBloomPass(size, plan.bloomStrength, 0.52, 0.88);
      composer.addPass(bloom);
      grade = new ShaderPass(GradeShader);
      grade.uniforms.uGrain.value = plan.grain;
      grade.uniforms.uSharpen.value = plan.sharpen;
      grade.uniforms.uResolution.value.set(size.x, size.y);
      applyGradePlan(grade, plan);
      composer.addPass(grade);
      composer.addPass(new OutputPass());
    }
    let elapsed = 0;
    let acidTarget = 0; // T74-opt T02 — alvo do lerp ácido (0=off, 1=chuva ácida)
    let sporeTarget = 0; // Fase 4a — alvo do lerp alucinógeno (0=off, 1=névoa de esporos)
    return {
      composer,
      sao,
      ssr,
      bloom,
      grade,
      fakeAo,
      render(dt = 0) {
        elapsed += dt;
        grade.uniforms.uTime.value = elapsed % 1000;
        // Onda 2/A2 — exposição do passe fundido segue o renderer (perfil do
        // cenário/setting), igual ao que o OutputPass leria.
        if (grade.uniforms.uExposure) grade.uniforms.uExposure.value = renderer.toneMappingExposure;
        // T74-opt T02 — lerp linear de 1,5 s para o tint ácido in/out
        const target = acidTarget ?? 0;
        const u = grade.uniforms.uAcid;
        if (u.value !== target) {
          const step = dt / 1.5;
          u.value = target > u.value ? Math.min(target, u.value + step) : Math.max(target, u.value - step);
        }
        // Fase 4a — mesmo lerp de 1,5 s para o tint alucinógeno in/out
        const sTarget = sporeTarget ?? 0;
        const su = grade.uniforms.uSpore;
        if (su.value !== sTarget) {
          const step = dt / 1.5;
          su.value = sTarget > su.value ? Math.min(sTarget, su.value + step) : Math.max(sTarget, su.value - step);
        }
        composer.render(dt);
      },
      // T74-opt T02 — API do clima: mundo ativa/desativa o tint ácido
      setAcidTint(on) { acidTarget = on ? 1 : 0; },
      get acidTintActive() { return (grade.uniforms.uAcid.value > 0.5); },
      // Fase 4a — API do clima: mundo ativa/desativa o tint alucinógeno
      setSporeTint(on) { sporeTarget = on ? 1 : 0; },
      get sporeTintActive() { return (grade.uniforms.uSpore.value > 0.5); },
      setSize(w, h) {
        // Onda 2/A2 — sincroniza o pixelRatio do composer com o renderer
        // ANTES do setSize: o DRS muda renderer.setPixelRatio e chama
        // post.setSize(css) esperando encolher os RTs (comentário do
        // applyRenderScale), mas o composer guardava o pixelRatio da
        // construção e os RTs nunca encolhiam — DRS não aliviava o passe.
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(w, h);
        if (grade.uniforms.uResolution) grade.uniforms.uResolution.value.set(w, h);
        sao?.setSize(
          Math.max(320, Math.floor(w * plan.ssao.resolutionScale)),
          Math.max(180, Math.floor(h * plan.ssao.resolutionScale)),
        );
        ssr?.setSize(Math.max(320, Math.floor(w * .72)), Math.max(180, Math.floor(h * .72)));
      },
    };
  } catch {
    return null;
  }
}
