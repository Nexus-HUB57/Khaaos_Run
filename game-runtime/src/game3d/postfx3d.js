// Khaaos Run — Pós-processamento "Live Action" (Fase 3 — realismo).
// EffectComposer: RenderPass → Bloom sutil → Grade cinematográfico → OutputPass.
// O grade adiciona vinheta, grão de filme, contraste leve e tinta as sombras de
// frio / altas luzes de quente (look de câmera de cinema). Escap via ?fx=0.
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
      vec3 shadowTint = vec3(0.93, 0.985, 1.06);
      vec3 highTint   = vec3(1.05, 1.00, 0.94);
      c.rgb *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, l));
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

// Cria a cadeia de pós-processamento; retorna null se indisponível (fallback direto)
// ou quando o PLANO do tier é null (low — Fase 35: render direto, sem composer).
export function createPostFX(renderer, scene, camera, { quality = 'high' } = {}) {
  try {
    // Fase 35 — plano por tier (perf3d.postFxPlanFor): intensidade de bloom,
    // grão do grade e SSR (exclusivo do high) vêm da MESMA fonte de verdade
    // usada pelo auto-tier em runtime — medium deixou de pagar SSR (achado G2).
    const plan = postFxPlanFor(quality);
    if (!plan) return null;
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const size = renderer.getSize(new THREE.Vector2());
    const saoSize = new THREE.Vector2(
      Math.max(320, Math.floor(size.x * plan.ssao.resolutionScale)),
      Math.max(180, Math.floor(size.y * plan.ssao.resolutionScale)),
    );
    const sao = new SAOPass(scene, camera, saoSize);
    sao.params.saoBias = plan.ssao.bias;
    sao.params.saoIntensity = plan.ssao.intensity;
    sao.params.saoScale = plan.ssao.scale;
    sao.params.saoKernelRadius = plan.ssao.kernelRadius;
    sao.params.saoMinResolution = plan.ssao.minResolution;
    sao.params.saoBlur = true;
    sao.params.saoBlurRadius = plan.ssao.blurRadius;
    sao.params.saoBlurStdDev = plan.ssao.blurStdDev;
    composer.addPass(sao);
    let ssr = null;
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
    const bloom = new UnrealBloomPass(size, plan.bloomStrength, 0.52, 0.88);
    composer.addPass(bloom);
    const grade = new ShaderPass(GradeShader);
    grade.uniforms.uGrain.value = plan.grain;
    grade.uniforms.uSharpen.value = plan.sharpen;
    grade.uniforms.uResolution.value.set(size.x, size.y);
    composer.addPass(grade);
    composer.addPass(new OutputPass());
    let elapsed = 0;
    let acidTarget = 0; // T74-opt T02 — alvo do lerp ácido (0=off, 1=chuva ácida)
    let sporeTarget = 0; // Fase 4a — alvo do lerp alucinógeno (0=off, 1=névoa de esporos)
    return {
      composer,
      sao,
      ssr,
      bloom,
      grade,
      render(dt = 0) {
        elapsed += dt;
        grade.uniforms.uTime.value = elapsed % 1000;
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
        composer.setSize(w, h);
        grade.uniforms.uResolution.value.set(w, h);
        sao.setSize(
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
