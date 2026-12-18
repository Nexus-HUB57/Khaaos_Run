// Khaaos Run — Fase 20/21: decals de morte direcional + explosão/gloo.
// ==========================================================================
// Marca de sangue no chão ORIENTADA pela direção da queda: a Fase 12 fornece o
// ângulo do tiro no espaço LOCAL do modelo (0 = frente, +π/2 = lado +x, π =
// costas) e o corpo cai LONGE do atirador — este módulo converte ângulo local
// + yaw do ator na direção MUNDIAL da queda e orienta a poça/riscos/gotículas
// nesse eixo, ancoradas no chão onde o corpo assentou.
//
// Fase 21 — a MESMA infraestrutura (pool ring buffer, LOD por drawRange com
// histerese, fade de vida, 1 draw call/decal) agora serve 3 famílias de decal
// via `kind`:
//   'blood'   — morte direcional (Fase 20, comportamento preservado);
//   'scorch'  — explosão de frag: disco de carbonização + raios radiais;
//   'gloo'    — base de geada de Gloo Wall + cristais/estilhaços.
//
// 2026-12-18 (veredito Lucas: "sangue muito artificial" + "mancha não pode
// ser arredondada; mortos apodrecem, não desaparecem"): a família 'blood'
// foi refeita — borda quebrada em lobos com feather de alpha por vértice
// (absorção), respingos/escorrimento afunilados, tom marrom-avermelhado
// dessaturado em sRGB (antes: setRGB linear lia ROSA sob a luz dourada),
// espalhamento nos primeiros segundos, secagem longa (vida ×6) e, no fim
// deste módulo, o ciclo de decomposição do corpo (escurece, perde volume,
// moscas, vestígio permanente com teto de detalhe — nunca some).
// 'scorch'/'gloo' mantêm geometria e envelope da Fase 21.
//
// Filosofia do pool de partículas (Fase 17) aplicada a decals:
//   - 100% procedural: UMA geometria mesclada por decal (fan da poça + riscos
//     + gotículas), SEM textura/canvas — testável headless;
//   - LOD por drawRange: a geometria é particionada [poça | detalhes] e o
//     nível de detalhe alterna geometry.setDrawRange (zero swap de geometria,
//     1 draw call por decal);
//   - determinístico: hash do seed do ator (mesma família do deathFall) —
//     nenhum Math.random interno;
//   - orçamento constante: pool fixo em ring buffer — spawn acima da
//     capacidade recicla o decal mais antigo; fade de vida (soak-in rápido,
//     hold longo, fade-out) e LOD por distância com HISTERESE (full → simple
//     → hidden) por decal, rebaixando/cullando pelo tier de qualidade.
import * as THREE from 'three';

// Limiares por tier (metros) + orçamento de decals simultâneos + vida (s).
// low simplifica mais perto, culla antes e retém menos — mobile.
export const DECAL_LOD_TIERS = {
  low: { full: 14, simple: 40, cull: 110, capacity: 12, life: 20 },
  medium: { full: 22, simple: 60, cull: 160, capacity: 18, life: 24 },
  high: { full: 30, simple: 85, cull: 220, capacity: 24, life: 28 },
};

export function decalThresholds(tier = 'high') {
  return DECAL_LOD_TIERS[tier] ?? DECAL_LOD_TIERS.high;
}

// margem de histerese: voltar ao nível melhor exige aproximar 15% além do
// limiar (mesma convenção do LOD de personagens — lod3d.js)
const HYST = .15;

// decisão pura: 'full' | 'simple' | 'hidden'. `current` habilita a histerese;
// primeira chamada pode omitir.
export function decalLODDecision(dist, current = 'full', th = DECAL_LOD_TIERS.high) {
  if (current === 'hidden') {
    if (dist >= th.cull * (1 - HYST)) return 'hidden';
    return dist < th.simple ? 'full' : 'simple';
  }
  if (current === 'simple') {
    if (dist > th.cull) return 'hidden';
    if (dist < th.full * (1 - HYST)) return 'full';
    return 'simple';
  }
  if (dist >= th.cull) return 'hidden';
  if (dist >= th.simple) return 'simple';
  return 'full';
}

// ---------- direção mundial da queda (puro) ----------
// deathFall (Fase 12): rotX positivo = tomba de costas (+z local), rotZ
// positivo = tomba p/ −x local. Logo a direção LOCAL de queda é
// (−sin(angle), +cos(angle)) em (x, z). O root do modelo usa
// rotation.y = yaw (main3d.syncEntities, convenção Task 62 — modelo olha −z
// local = direção de mira), e a rotação R_y(θ) leva
// (lx, lz) → (lx·cosθ + lz·sinθ, −lx·sinθ + lz·cosθ).
export function fallDirectionWorld({ angle = 0, yaw = 0 } = {}) {
  const a = Number.isFinite(angle) ? angle : 0;
  const y = Number.isFinite(yaw) ? yaw : 0;
  const lx = -Math.sin(a), lz = Math.cos(a);
  const cos = Math.cos(y), sin = Math.sin(y);
  return { x: lx * cos + lz * sin, z: -lx * sin + lz * cos };
}

// yaw mundial do decal: grupo com rotation.y = φ leva o +z local para
// (sinφ, cosφ) — φ = atan2(dx, dz) alinha o +z do decal com a queda.
export function decalYawWorld({ angle = 0, yaw = 0 } = {}) {
  const { x, z } = fallDirectionWorld({ angle, yaw });
  return Math.atan2(x, z);
}

// ---------- plano determinístico do decal ----------
// hash determinístico (mesma família do deathFall em entities3d.js)
function hash(seed, k) {
  const h = Math.sin(seed * 127.1 + k * 311.7 + 74.7) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * Plano do decal em espaço LOCAL (+z = direção da queda/blast). Tudo derivado
 * do seed do ator + power do tiro — mesmo seed ⇒ mesmo plano (bit a bit).
 * power 0..1: 0 = poça mínima sem riscos; 1 = poça larga + riscos longos.
 * kind: 'blood' (default) | 'scorch' (explosão) | 'gloo' (base de Gloo Wall).
 */
export function decalPlan({ kind = 'blood', angle = 0, yaw = 0, power = 1, seed = 0 } = {}) {
  const p = Math.max(0, Math.min(1, Number.isFinite(power) ? power : 1));
  const s = Number.isFinite(seed) ? seed : 0;
  const dir = fallDirectionWorld({ angle, yaw });
  const yawWorld = decalYawWorld({ angle, yaw });

  if (kind === 'scorch') {
    // ---------- explosão de frag: carbonização RADIAL ----------
    // sem direção dominante: raios espalham em círculo (blast não tem "frente")
    const poolR = .65 + .55 * p;           // disco maior que a poça de sangue
    const streaks = [];
    if (p >= .25) {
      const n = 4 + Math.round(hash(s, 1) * 3);                 // 4–7 raios
      for (let i = 0; i < n; i++) {
        streaks.push({
          a: (i / n) * Math.PI * 2 + (hash(s, 2 + i * 4) - .5) * .5, // espalhados
          off: (hash(s, 3 + i * 4) - .5) * poolR * .5,
          s0: poolR * (.3 + .25 * hash(s, 4 + i * 4)),           // partem de perto do centro
          len: poolR * (.7 + .9 * p) * (.6 + .5 * hash(s, 5 + i * 4)),
          w: .10 + .12 * hash(s, 6 + i * 4),
          alpha: .5 + .35 * hash(s, 7 + i * 4),
        });
      }
    }
    const droplets = [];
    const nd = 3 + Math.round(hash(s, 11) * 3);                 // 3–6 estilhaços
    for (let i = 0; i < nd; i++) {
      const ang = hash(s, 12 + i * 2) * Math.PI * 2;
      const dist = poolR * (1.1 + 1.4 * hash(s, 13 + i * 2)) * (.5 + .7 * p);
      droplets.push({
        x: Math.cos(ang) * dist, z: Math.sin(ang) * dist,
        r: .03 + .05 * hash(s, 14 + i),
        alpha: .45 + .4 * hash(s, 15 + i),
      });
    }
    return {
      kind, yawWorld, dx: dir.x, dz: dir.z, power: p,
      poolR, poolStretch: 1 + .08 * p, poolOffset: 0,
      streaks, droplets,
      tint: hash(s, 21),
      opacity: .8 + .12 * hash(s, 22),
    };
  }

  if (kind === 'gloo') {
    // ---------- base de Gloo Wall: geada + cristais ----------
    const poolR = .5 + .35 * p;
    const streaks = [];
    if (p >= .25) {
      const n = 3 + Math.round(hash(s, 1) * 2);                 // 3–5 cristais
      for (let i = 0; i < n; i++) {
        streaks.push({
          a: (i / n) * Math.PI * 2 + (hash(s, 2 + i * 4) - .5) * .7,
          off: (hash(s, 3 + i * 4) - .5) * poolR * .4,
          s0: poolR * (.3 + .2 * hash(s, 4 + i * 4)),
          len: poolR * (1.0 + .8 * p) * (.55 + .5 * hash(s, 5 + i * 4)),
          w: .05 + .07 * hash(s, 6 + i * 4),                    // cristais finos
          alpha: .55 + .3 * hash(s, 7 + i * 4),
        });
      }
    }
    const droplets = [];
    const nd = 2 + Math.round(hash(s, 11) * 2);                 // 2–4 brilhos de gelo
    for (let i = 0; i < nd; i++) {
      const ang = hash(s, 12 + i * 2) * Math.PI * 2;
      const dist = poolR * (1.05 + 1.2 * hash(s, 13 + i * 2));
      droplets.push({
        x: Math.cos(ang) * dist, z: Math.sin(ang) * dist,
        r: .025 + .04 * hash(s, 14 + i),
        alpha: .4 + .35 * hash(s, 15 + i),
      });
    }
    return {
      kind, yawWorld, dx: dir.x, dz: dir.z, power: p,
      poolR, poolStretch: 1.15 + .15 * p, poolOffset: 0,
      streaks, droplets,
      tint: hash(s, 21),
      opacity: .6 + .14 * hash(s, 22),
    };
  }

  // ---------- morte direcional (2026-12-18: mancha ESPALHADA, nunca disco) ----------
  // Menor e menos "poça de desenho": o raio-base encolhe e a borda quebra em
  // lobos irregulares (rim por ângulo) com viés p/ a direção da queda (+z) —
  // escorrimento plausível, não elipse perfeita. O feather de alpha por
  // vértice (buildDecalGeometry) faz a absorção na borda.
  const poolR = .50 + .42 * p;           // raio-base da mancha (m)
  const poolStretch = 1.25 + .35 * p;    // alongamento na direção da queda
  const poolOffset = .15 + .30 * p;      // centro deslocado p/ onde o corpo assentou
  const rimPhase = hash(s, 31) * Math.PI * 2;
  const rimPhase2 = hash(s, 32) * Math.PI * 2;
  const rim = [];
  for (let i = 0; i < BLOOD_POOL_SEGS; i++) {
    const a = (i / BLOOD_POOL_SEGS) * Math.PI * 2;
    // lobos de 2 e 3 ondas + jitter por vértice + língua na direção da queda
    const lobe = .16 * Math.sin(2 * a + rimPhase) + .11 * Math.sin(3 * a + rimPhase2);
    const tongue = .22 * Math.max(0, Math.sin(a)) ** 2;       // +z = queda
    rim.push(Math.max(.55, Math.min(1.3, .88 + lobe + tongue + (hash(s, 40 + i) - .5) * .22)));
  }

  // escorrimento: filetes afunilados e levemente curvos saindo da mancha na
  // direção da queda (antes: 2–3 retângulos de borda dura = "antenas")
  const streaks = [];
  if (p >= .25) {
    const n = 3 + Math.round(hash(s, 1) * 2);                 // 3–5 filetes
    for (let i = 0; i < n; i++) {
      streaks.push({
        off: (hash(s, 2 + i * 3) * 2 - 1) * poolR * .7,       // desvio lateral
        len: poolR * (.8 + .9 * p) * (.6 + .6 * hash(s, 3 + i * 3)),
        w: .035 + .045 * hash(s, 4 + i * 3),                  // finos
        bend: (hash(s, 6 + i * 3) - .5) * poolR * .5,         // curva lateral
        alpha: .35 + .35 * hash(s, 5 + i * 3),
      });
    }
  }

  // respingos: gotas-satélite pequenas e assimétricas — perto da borda e
  // algumas lançadas na direção da queda (antes: 2–4 hexágonos grandes)
  const droplets = [];
  const nd = 5 + Math.round(hash(s, 11) * 3);                 // 5–8 respingos
  for (let i = 0; i < nd; i++) {
    const dist = poolR * (.9 + 1.9 * hash(s, 12 + i * 2) ** 1.6) * (.55 + .65 * p);
    const lat = (hash(s, 13 + i * 2) * 2 - 1) * poolR * (0.7 + hash(s, 16 + i) * 1.1);
    droplets.push({
      x: lat, z: poolOffset + dist * (hash(s, 17 + i) < .18 ? -.35 : 1), // poucos p/ trás
      r: .016 + .04 * hash(s, 14 + i) ** 1.5,
      alpha: .45 + .45 * hash(s, 15 + i),
      seed: hash(s, 60 + i),
    });
  }

  return {
    kind: 'blood', yawWorld, dx: dir.x, dz: dir.z, power: p,
    poolR, poolStretch, poolOffset, rim, streaks, droplets,
    tint: hash(s, 21),                    // variação sutil de cor do sangue
    opacity: .72 + .14 * hash(s, 22),
  };
}

// cor por família (tint 0..1 = variação sutil dentro da família), em sRGB
// (o sistema converte p/ o espaço de trabalho — antes o setRGB direto
// tratava os valores como lineares e a mancha lia ROSA sob a luz dourada):
//   blood  — marrom-avermelhado escuro e dessaturado (sangue no chão, não
//            vermelho vivo chapado); legível por luminância, sem gore
//   scorch — carvão/quase-preto com variação quente
//   gloo   — azul-gelo pálido
export function decalColor(tint = .5, kind = 'blood') {
  const t = Math.max(0, Math.min(1, Number.isFinite(tint) ? tint : .5));
  if (kind === 'scorch') return { r: .09 + .05 * t, g: .085 + .045 * t, b: .075 + .04 * t };
  if (kind === 'gloo') return { r: .50 + .08 * t, g: .72 + .08 * t, b: .84 + .05 * t };
  return { r: .295 + .06 * t, g: .105 + .04 * t, b: .095 + .03 * t };
}

// sangue seco/absorvido: a mancha caminha p/ este tom ao longo da vida
export function decalDryColor(kind = 'blood') {
  if (kind === 'blood') return { r: .30, g: .16, b: .12 };
  return null;
}

// envelope de opacidade por idade. blood: aparece rápido, ESPALHA (a escala
// é aplicada no update), segura, seca devagar e só some no fim da vida longa
// — vestígio, não pop. scorch/gloo: envelope da Fase 21 (soak 8%, fade 15%).
export function decalEnvelope(age, life, kind = 'blood') {
  const L = Math.max(.001, life);
  const a = Math.max(0, age);
  if (kind !== 'blood') {
    const k = a / L;
    return k < .08 ? k / .08 : (k > .85 ? Math.max(0, 1 - (k - .85) / .15) : 1);
  }
  if (a < .5) return .35 + .65 * (a / .5);                    // surge sob o corpo
  const dryStart = Math.min(14, L * .12), dryEnd = L * .78;
  if (a < dryStart) return 1;
  if (a < dryEnd) return 1 - .38 * ((a - dryStart) / Math.max(.001, dryEnd - dryStart));
  return Math.max(0, .62 * (1 - (a - dryEnd) / Math.max(.001, L - dryEnd)));
}

// ---------- geometria mesclada (poça + riscos + gotículas) ----------
// Triângulos diretos no plano XZ (y = 0). Partição do drawRange:
//   [0, simpleVerts) = poça (LOD simple — 12 tris)
//   [0, fullVerts)   = poça + riscos + gotículas (LOD full)
export const POOL_SEGS = 12;
export const POOL_VERTS = POOL_SEGS * 3;      // fan de 12 triângulos (scorch/gloo)
export const DROPLET_SEGS = 6;
export const DROPLET_VERTS = DROPLET_SEGS * 3;
// sangue: anel interno (núcleo) + banda de absorção até a borda quebrada
export const BLOOD_POOL_SEGS = 16;
export const BLOOD_POOL_VERTS = BLOOD_POOL_SEGS * 9; // fan 16 + banda 32 tris
export const BLOOD_DROPLET_SEGS = 5;

export function buildDecalGeometry(plan) {
  const pos = [];
  const col = [];   // RGBA por vértice: alpha = feather/absorção (blood)
  const push = (x, z, r = 1, g = 1, b = 1, a = 1) => { pos.push(x, 0, z); col.push(r, g, b, a); };

  const cz = plan.poolOffset;
  if (plan.kind === 'blood') {
    // núcleo denso → borda quebrada transparente e amarronzada (solo
    // aparecendo através da absorção). Nenhum arco de círculo sobrevive:
    // rim[i] varia por ângulo e o alpha morre antes da silhueta fechar.
    const rimAt = (i) => plan.rim?.[((i % BLOOD_POOL_SEGS) + BLOOD_POOL_SEGS) % BLOOD_POOL_SEGS] ?? 1;
    const pt = (i, f) => {
      const a = (i / BLOOD_POOL_SEGS) * Math.PI * 2;
      const r = plan.poolR * rimAt(i) * f;
      return [Math.cos(a) * r, cz + Math.sin(a) * r * plan.poolStretch];
    };
    for (let i = 0; i < BLOOD_POOL_SEGS; i++) {
      const [x0, z0] = pt(i, .40), [x1, z1] = pt(i + 1, .40);
      push(0, cz, .82, .8, .85, 1);                       // centro mais escuro
      push(x0, z0, 1, 1, 1, .94);
      push(x1, z1, 1, 1, 1, .94);
    }
    for (let i = 0; i < BLOOD_POOL_SEGS; i++) {
      const [ax, az] = pt(i, .40), [bx, bz] = pt(i + 1, .40);
      const [cx2, cz2] = pt(i + 1, 1), [dx2, dz2] = pt(i, 1);
      // banda de absorção: alpha → 0, cor → marrom do solo
      push(ax, az, 1, 1, 1, .94); push(dx2, dz2, 1.15, 2.1, 1.7, 0); push(cx2, cz2, 1.15, 2.1, 1.7, 0);
      push(ax, az, 1, 1, 1, .94); push(cx2, cz2, 1.15, 2.1, 1.7, 0); push(bx, bz, 1, 1, 1, .94);
    }
    const simpleVerts = pos.length / 3;
    // escorrimento afunilado e curvo: base larga → ponta transparente
    for (const st of plan.streaks) {
      const s0 = cz + plan.poolR * .3;
      const bend = st.bend ?? 0;
      const rows = [
        { z: s0, x: st.off, w: st.w / 2, a: st.alpha },
        { z: s0 + st.len * .55, x: st.off + bend * .6, w: st.w * .3, a: st.alpha * .55 },
        { z: s0 + st.len, x: st.off + bend, w: 0, a: 0 },
      ];
      for (let rI = 0; rI < 2; rI++) {
        const A = rows[rI], B = rows[rI + 1];
        push(A.x - A.w, A.z, 1.05, 1.5, 1.3, A.a);
        push(B.x - B.w, B.z, 1.15, 2.0, 1.65, B.a);
        push(B.x + B.w, B.z, 1.15, 2.0, 1.65, B.a);
        push(A.x - A.w, A.z, 1.05, 1.5, 1.3, A.a);
        push(B.x + B.w, B.z, 1.15, 2.0, 1.65, B.a);
        push(A.x + A.w, A.z, 1.05, 1.5, 1.3, A.a);
      }
    }
    // respingos: mini-fans irregulares com feather (centro → borda 0)
    for (const d of plan.droplets) {
      for (let i = 0; i < BLOOD_DROPLET_SEGS; i++) {
        const a0 = (i / BLOOD_DROPLET_SEGS) * Math.PI * 2;
        const a1 = ((i + 1) / BLOOD_DROPLET_SEGS) * Math.PI * 2;
        const j0 = .7 + .55 * ((Math.sin((d.seed ?? .5) * 91 + i * 37) * .5) + .5);
        const j1 = .7 + .55 * ((Math.sin((d.seed ?? .5) * 91 + (i + 1) * 37) * .5) + .5);
        push(d.x, d.z, .9, .9, .95, d.alpha);
        push(d.x + Math.cos(a0) * d.r * j0, d.z + Math.sin(a0) * d.r * j0, 1.15, 2.0, 1.65, 0);
        push(d.x + Math.cos(a1) * d.r * j1, d.z + Math.sin(a1) * d.r * j1, 1.15, 2.0, 1.65, 0);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4));
    return { geometry, simpleVerts, fullVerts: pos.length / 3 };
  }

  // scorch/gloo (Fase 21, intactos): disco alongado + raios/cristais
  for (let i = 0; i < POOL_SEGS; i++) {
    const a0 = (i / POOL_SEGS) * Math.PI * 2;
    const a1 = ((i + 1) / POOL_SEGS) * Math.PI * 2;
    push(0, cz);
    push(Math.cos(a0) * plan.poolR, cz + Math.sin(a0) * plan.poolR * plan.poolStretch);
    push(Math.cos(a1) * plan.poolR, cz + Math.sin(a1) * plan.poolR * plan.poolStretch);
  }
  const simpleVerts = pos.length / 3;

  // riscos: quads ao longo da direção local (sangue: +z puro = queda;
  // scorch/gloo: raios radiais com ângulo `a` e partida `s0` do centro).
  // Com a=0 e s0=poolOffset+poolR*.35 a construção é IDÊNTICA à da Fase 20.
  for (const st of plan.streaks) {
    const a = st.a ?? 0;
    const s0 = st.s0 ?? (plan.poolOffset + plan.poolR * .35);
    const dx = Math.sin(a), dz = Math.cos(a);        // direção da marca
    const px = Math.cos(a), pz = -Math.sin(a);       // perpendicular (largura)
    const x0 = px * (st.off - st.w / 2) + dx * s0,        z0 = pz * (st.off - st.w / 2) + dz * s0;
    const x1 = px * (st.off + st.w / 2) + dx * s0,        z1 = pz * (st.off + st.w / 2) + dz * s0;
    const x2 = px * (st.off + st.w / 2) + dx * (s0 + st.len), z2 = pz * (st.off + st.w / 2) + dz * (s0 + st.len);
    const x3 = px * (st.off - st.w / 2) + dx * (s0 + st.len), z3 = pz * (st.off - st.w / 2) + dz * (s0 + st.len);
    push(x0, z0); push(x3, z3); push(x2, z2);
    push(x0, z0); push(x2, z2); push(x1, z1);
  }

  // gotículas: mini-fans além dos riscos
  for (const d of plan.droplets) {
    for (let i = 0; i < DROPLET_SEGS; i++) {
      const a0 = (i / DROPLET_SEGS) * Math.PI * 2;
      const a1 = ((i + 1) / DROPLET_SEGS) * Math.PI * 2;
      push(d.x, d.z);
      push(d.x + Math.cos(a0) * d.r, d.z + Math.sin(a0) * d.r);
      push(d.x + Math.cos(a1) * d.r, d.z + Math.sin(a1) * d.r);
    }
  }
  const fullVerts = pos.length / 3;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4));
  return { geometry, simpleVerts, fullVerts };
}

// ---------- sistema (pool em ring buffer, 1 mesh por decal) ----------
// acima da sombra de contato (+.02) E do topo das vias/praça (a mancha a
// .045 nascia ENTERRADA sob o asfalto — captura 2026-12-18), abaixo do corpo
const EPS = .13;
const LAYER = .004;  // camadas anti z-fight entre decals sobrepostos
// sangue vive ×6 a vida base do tier (low 20 s → 120 s): seca e vira
// vestígio junto do corpo; scorch/gloo mantêm a vida da Fase 21.
export const BLOOD_LIFE_MULT = 6;

export class DeathDecalSystem {
  constructor(scene, { capacity = null, tier = 'high', life = null, name = 'deathDecals' } = {}) {
    const th = decalThresholds(tier);
    this.scene = scene;
    this.name = name;
    this.th = th;
    this.capacity = Math.max(1, capacity ?? th.capacity);
    this.life = Math.max(1, life ?? th.life);
    this.slots = [];
    this.cursor = 0;
    this.live = 0;
    for (let i = 0; i < this.capacity; i++) {
      const material = new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        vertexColors: true, // RGBA por vértice: feather/absorção da borda
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.visible = false;
      mesh.renderOrder = 2;              // sombra de contato = 1, partículas = 6
      scene.add(mesh);
      this.slots.push({
        mesh, material, alive: false, age: 0, level: 'full', life: this.life,
        baseOpacity: .85, simpleVerts: 0, fullVerts: 0, plan: null, kind: 'blood',
        baseColor: new THREE.Color(1, 1, 1), dryColor: null,
      });
    }
  }

  /**
   * Registra um decal. Recicla o slot mais antigo quando cheio.
   * `kind` escolhe a família ('blood' morte direcional | 'scorch' explosão |
   * 'gloo' base de Gloo Wall). Para 'blood', `angle` é o ângulo LOCAL do tiro
   * (Fase 12) e `yaw` o yaw do ator no snapshot — a orientação mundial é
   * derivada aqui; para 'scorch'/'gloo' a forma é radial e o yaw só gira o
   * padrão (a assimetria vem do seed).
   * @returns {number} índice do slot escrito
   */
  spawn({ kind = 'blood', x = 0, y = 0, z = 0, angle = 0, yaw = 0, power = 1, seed = 0 } = {}) {
    const i = this.cursor;
    const s = this.slots[i];
    const replacing = s.alive;
    const plan = decalPlan({ kind, angle, yaw, power, seed });
    s.kind = plan.kind;
    s.mesh.geometry.dispose();
    const { geometry, simpleVerts, fullVerts } = buildDecalGeometry(plan);
    s.mesh.geometry = geometry;
    s.plan = plan;
    s.simpleVerts = simpleVerts;
    s.fullVerts = fullVerts;
    s.age = 0;
    s.alive = true;
    s.level = 'full';
    s.baseOpacity = plan.opacity;
    s.life = plan.kind === 'blood' ? this.life * BLOOD_LIFE_MULT : this.life;
    const c = decalColor(plan.tint, plan.kind);
    // sRGB → espaço de trabalho (sem isto a mancha lia rosa-choque)
    s.baseColor.setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace);
    const dry = decalDryColor(plan.kind);
    s.dryColor = dry ? new THREE.Color().setRGB(dry.r, dry.g, dry.b, THREE.SRGBColorSpace) : null;
    s.material.color.copy(s.baseColor);
    s.mesh.scale.setScalar(plan.kind === 'blood' ? .55 : 1); // espalha no update
    s.mesh.position.set(x, y + EPS + (i % 6) * LAYER, z);
    s.mesh.rotation.y = plan.yawWorld;
    s.mesh.geometry.setDrawRange(0, fullVerts);
    s.mesh.visible = true;
    if (!replacing) this.live++;
    this.cursor = (this.cursor + 1) % this.capacity;
    return i;
  }

  /** Envelhece, aplica fade de vida e resolve o LOD pela distância à câmera. */
  update(dt, camPos = { x: 0, y: 0, z: 0 }) {
    if (dt > 0) {
      for (const s of this.slots) {
        if (!s.alive) continue;
        s.age += dt;
        if (s.age >= s.life) this.#kill(s);
      }
    }
    for (const s of this.slots) {
      if (!s.alive) continue;
      const m = s.mesh;
      const d = Math.hypot(m.position.x - camPos.x, m.position.y - camPos.y, m.position.z - camPos.z);
      s.level = decalLODDecision(d, s.level, this.th);
      if (s.level === 'hidden') { m.visible = false; continue; }
      m.visible = true;
      m.geometry.setDrawRange(0, s.level === 'full' ? s.fullVerts : s.simpleVerts);
      s.material.opacity = s.baseOpacity * decalEnvelope(s.age, s.life, s.kind);
      if (s.kind === 'blood') {
        // espalhamento/absorção: a mancha abre de 55% → 100% em ~2,8 s
        // (ease-out) enquanto o corpo assenta — não nasce pronta
        const t = Math.min(1, s.age / 2.8);
        m.scale.setScalar(.55 + .45 * (1 - (1 - t) ** 3));
        // secagem: cor caminha p/ o tom seco ao longo da vida longa
        if (s.dryColor) {
          const dryK = Math.min(1, Math.max(0, (s.age - 10) / Math.max(1, s.life * .7)));
          s.material.color.copy(s.baseColor).lerp(s.dryColor, dryK);
        }
      }
    }
  }

  #kill(s) {
    s.alive = false;
    s.mesh.visible = false;
    s.material.opacity = 0;
    this.live--;
  }

  get activeCount() { return this.live; }

  /** Snapshot p/ testes: decals vivos com estado de LOD/fade. */
  snapshot() {
    const out = [];
    for (const s of this.slots) {
      if (!s.alive) continue;
      out.push({
        x: s.mesh.position.x, y: s.mesh.position.y, z: s.mesh.position.z,
        yawWorld: s.mesh.rotation.y, age: s.age, life: s.life, level: s.level,
        opacity: s.material.opacity, poolR: s.plan.poolR, power: s.plan.power,
        kind: s.plan.kind, simpleVerts: s.simpleVerts, fullVerts: s.fullVerts,
      });
    }
    return out;
  }

  clear() {
    for (const s of this.slots) if (s.alive) this.#kill(s);
  }

  dispose() {
    for (const s of this.slots) {
      s.mesh.geometry.dispose();
      s.material.dispose();
      this.scene.remove(s.mesh);
    }
    this.slots.length = 0;
    this.live = 0;
    this.cursor = 0;
  }
}

// ---------- decomposição do corpo (2026-12-18, veredito Lucas) ----------
// "Jogadores mortos NÃO devem desaparecer — devem apodrecer." O corpo já
// permanecia como grupo do ator; o que sumia era a leitura (mancha em 20 s,
// LOD longe) e nada mudava com o tempo. Agora o cadáver atravessa um ciclo
// sóbrio e legível (sem gore gratuito), reusando o MESMO grupo/materiais
// clonados uma vez na morte — zero draw novo, zero textura nova:
//   fresh     0–15 s   corpo assentado, escurecimento leve começa
//   darkening 15–70 s  escurece/dessatura, moscas orbitam (perto da câmera)
//   collapse  70–150 s perde volume (achata) e afunda, tom terroso
//   vestige   ≥150 s   vestígio achatado e escuro PERMANENTE (não some)
// TETO: detalhe completo (moscas + atualização de tint) p/ os N cadáveres
// mais recentes por tier (low 8 / medium 12 / high 16); ao passar do teto,
// os mais antigos são avançados direto ao vestígio — continuam no mundo,
// só param de gastar partícula/CPU. A mancha acompanha (vida ×6, teto do
// pool de decals por tier; reciclagem ring só acima da capacidade).
export const CORPSE_DECAY = {
  cap: { low: 8, medium: 12, high: 16 },
  vestigeAge: 150,
  fliesFrom: 18, fliesUntil: 95, fliesRate: 5, fliesDist: 24,
};
export function corpseCapFor(tier = 'high') {
  return CORPSE_DECAY.cap[tier] ?? CORPSE_DECAY.cap.high;
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function corpseDecayState(age = 0) {
  const a = Math.max(0, Number.isFinite(age) ? age : 0);
  const dark = .15 * smooth(0, 15, a) + .6 * smooth(15, 70, a) + .25 * smooth(70, 150, a);
  const flatten = 1 - .18 * smooth(15, 70, a) - .32 * smooth(70, 150, a) - .05 * smooth(150, 240, a);
  const stage = a < 15 ? 'fresh' : a < 70 ? 'darkening' : a < CORPSE_DECAY.vestigeAge ? 'collapse' : 'vestige';
  return {
    stage, dark: Math.min(1, dark), flatten,
    flies: a >= CORPSE_DECAY.fliesFrom && a < CORPSE_DECAY.fliesUntil,
  };
}

// Clona os materiais do grupo UMA vez (camo/pele são memoizados e
// compartilhados entre operativos — tintar o original pintaria os vivos).
// Mapas/texturas seguem compartilhados por referência: 0 MB novos.
function ensureDecayMats(group) {
  if (group.userData._decayMats) return group.userData._decayMats;
  const list = [];
  group.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    if (o.material.transparent && o.renderOrder === 1) return; // sombra de contato
    const orig = o.material;
    const clone = orig.clone();
    o.material = clone;
    list.push({
      mesh: o, orig, clone,
      color: orig.color ? orig.color.clone() : null,
      emissiveI: orig.emissiveIntensity ?? null,
    });
  });
  group.userData._decayMats = list;
  return list;
}

/** Aplica o estágio de decomposição ao grupo do cadáver. Retorna o estado. */
export function applyCorpseDecay(group, age = 0) {
  const st = corpseDecayState(age);
  if (!group) return st;
  for (const e of ensureDecayMats(group)) {
    if (e.color && e.clone.color) {
      // escurece + dessatura p/ terroso (sóbrio: lê "tempo passou", não gore)
      const { r, g, b } = e.color;
      const lum = .299 * r + .587 * g + .114 * b;
      const desat = st.dark * .55, dim = 1 - st.dark * .62;
      e.clone.color.setRGB(
        (r + (lum - r) * desat) * dim + .012 * st.dark,
        (g + (lum - g) * desat) * dim + .009 * st.dark,
        (b + (lum - b) * desat) * dim + .006 * st.dark,
      );
    }
    if (e.emissiveI != null && e.clone.emissiveIntensity != null) {
      e.clone.emissiveIntensity = e.emissiveI * (1 - st.dark);
    }
  }
  // perda de volume: achata no eixo da altura do corpo deitado (z local) e
  // estreita um pouco — postura colapsada, sem sumir
  group.scale.set(1 - .1 * st.dark, 1 - .04 * st.dark, st.flatten);
  return st;
}

/** Devolve materiais/escala originais (revive/respawn do mesmo grupo). */
export function restoreCorpse(group) {
  if (!group) return;
  const list = group.userData._decayMats;
  if (list) {
    for (const e of list) { e.mesh.material = e.orig; e.clone.dispose(); }
    delete group.userData._decayMats;
  }
  group.scale.set(1, 1, 1);
}

/**
 * Teto de detalhe: com mais cadáveres que o cap, os mais antigos avançam
 * direto ao vestígio (permanecem no mundo; só moscas/tint param de gastar).
 * `deathFX` é o Map id→{age,...} do main3d. Retorna quantos avançaram.
 */
export function enforceCorpseCap(deathFX, cap) {
  if (!deathFX || deathFX.size <= cap) return 0;
  const entries = [...deathFX.values()].sort((a, b) => b.age - a.age);
  let advanced = 0;
  for (const dfx of entries.slice(cap)) {
    if (dfx.age < CORPSE_DECAY.vestigeAge) { dfx.age = CORPSE_DECAY.vestigeAge; advanced++; }
  }
  return advanced;
}

/** Moscas: pontinhos escuros orbitando o cadáver no pool compartilhado. */
export function corpseFlies(pool, dfx, x, y, z, dt, t = 0) {
  if (!pool || !dfx || dt <= 0) return 0;
  dfx.flyAcc = (dfx.flyAcc ?? 0) + dt * CORPSE_DECAY.fliesRate;
  let spawned = 0;
  while (dfx.flyAcc >= 1) {
    dfx.flyAcc -= 1;
    const ph = (dfx.seed ?? 0) * 1.7 + t * 6.3 + spawned * 2.4;
    pool.spawn({
      x: x + Math.cos(ph) * .55, y: y + .45 + Math.sin(ph * 1.3) * .22, z: z + Math.sin(ph) * .55,
      vx: -Math.sin(ph) * 1.6, vy: Math.cos(ph * 1.3) * .5, vz: Math.cos(ph) * 1.6,
      size: .035, growth: 0, life: .55, drag: .25, gravity: 0, alpha: .8,
      color: [.07, .06, .05], endColor: [.07, .06, .05],
    });
    spawned++;
  }
  return spawned;
}
