// Khaaos Run — Passo 3 (auditoria de mundos): HAZARDS AMBIENTES VISÍVEIS.
// ==============================================================================
// Até aqui os hazards canônicos existiam como SIMULAÇÃO + parede do Ring +
// áudio + FX de EVENTO (survivalfx3d.js): a chuva ácida de Barburhen só
// caía no pulse de 1,6 s do evento 'acidRain', a névoa de esporos de Priadus
// só subia no 'sporeFogStart', a fumaça tóxica de Ckesalth só no
// 'toxicSmokeStart' e o tsunami de Arukheea só no 'tsunamiStart'. Fora dos
// eventos, o céu não chovia, o ar não tinha volume e o mar não se mexia —
// foi exatamente o que o jogador relatou ("cenários sem as características
// e especificações dos mundos").
//
// Este módulo materializa os MESMOS hazards como AMBIENTE — sempre visíveis,
// do primeiro quadro, sem esperar o evento (o evento continua existindo e
// INTENSIFICA o ambiente: drizzle + chuva, motes + bancos, colunas + véu,
// tempestade + maré). Gramática F33 existente (particles3d.js: Emitter
// sobre o pool compartilhado, 1 draw call), sem asset novo, sem collider
// novo, determinístico por seed (SeededRng — nada de Math.random) e
// ESCALADO POR PRESET (tabela HAZARD_PLANS por tier — nunca densidade flat;
// o Low, que vence no celular fraco, usa contagens e taxas reduzidas).
//
//   Barburhen — chuva ácida: 1 emitter de precipitação sobre a arena, gotas
//                verdes caindo (mesma receita do drizzle do SurvivalFX).
//   Priadus   — bancos de névoa de esporos com volume: emissores de puffs
//                lentos, esverdeados, densos perto do chão/pântano (lago
//                herói + matadouro + posições por seed).
//   Ckesalth  — fumaça tóxica: coluna DENSA na chaminé da refinaria herói
//                (flare stack, -108/114) + véu de fumaça subindo no ar da
//                arena (mesma receita da fumaça do SurvivalFX).
//   Arukheea  — maré subindo: o anel oceânico respira em ciclo determinístico
//                (ambientTideY — +2,4 m em 150 s) + espuma na linha d'água
//                que acompanha a maré. O mar em si é animado pelo seaSurge
//                de worldmarks3d.js (dono único do mesh); a maré ambiente é
//                um termo dele, e o tsunami do evento soma por cima.
//   CIGKV     — sem hazard ambiente: o Pulso Khaaos já é evento (domos +
//                motes do SurvivalFX). Plano vazio, por decisão explícita.
//
// Orçamento do pool compartilhado (capacidade 2048, particles3d.js): o
// pior caso por mundo em high, COM o evento ativo, fica abaixo de ~1100
// vivos (chuva 160/s × ~2,9 s ≈ 465; bancos 60/s × ~8,5 s ≈ 510; véu +
// coluna ≈ 230; espuma ≈ 77; resto = dressing + marcos + evento). O teste
// test/hazards-visiveis.test.js pina o teto por mundo/tier — se o número
// subir, o teste quebra antes do jogador sentir.
import { SeededRng } from '../shared/rng.js';
import { Emitter, getSharedParticles, bindParticleTicker } from './particles3d.js';
import { linearScaleFor } from './safeZone.js'; // Fase 12.2 — âncoras de esporo escalam com o mundo

// ---------- maré ambiente de Arukheea (pura, determinística) ----------
// Ciclo de 150 s: sobe 0 → +2,4 m em 60 s (smoothstep), segura 15 s, desce
// em 60 s, descansa 15 s. Em t=0 vale 0 (os testes de recuo da Fase 5
// leem a base antes de qualquer tick — a maré não pode deslocar a base).
export const TIDE_PERIOD_S = 150;
export const TIDE_RISE_M = 2.4;

const _smooth = (k) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/** Altura da maré ambiente (m) no instante t (s) — pura e periódica. */
export function ambientTideY(t = 0) {
  const phase = (((Number(t) || 0) % TIDE_PERIOD_S) + TIDE_PERIOD_S) % TIDE_PERIOD_S;
  if (phase < 60) return TIDE_RISE_M * _smooth(phase / 60);
  if (phase < 75) return TIDE_RISE_M;
  if (phase < 135) return TIDE_RISE_M * (1 - _smooth((phase - 75) / 60));
  return 0;
}

// ---------- plano por mundo × preset (puro, testável headless) ----------
// Taxas em partículas/s; contagens de emissores por tier. Low usa MENOS
// emissores E taxas menores (nunca a mesma densidade do high).
//   Barburhen chuva:  60 / 110 / 160 por s  (~175 / ~320 / ~465 vivos)
//   Priadus bancos:   3×6 / 5×8 / 6×10 por s (~145 / ~320 / ~480 vivos)
//   Ckesalth véu:     12 / 22 / 34 por s; coluna: 6 / 10 / 16 por s
//   Arukheea espuma:  6 emissores × 3 / 5 / 8 por s (~30 / ~50 / ~77 vivos)
export const HAZARD_PLANS = Object.freeze({
  Barburhen: Object.freeze({
    low: Object.freeze({ rainRate: 90, splashRate: 36, mistRate: 5 }),
    medium: Object.freeze({ rainRate: 150, splashRate: 60, mistRate: 8 }),
    high: Object.freeze({ rainRate: 220, splashRate: 90, mistRate: 12 }),
  }),
  Priadus: Object.freeze({
    low: Object.freeze({ bankCount: 3, bankRate: 6 }),
    medium: Object.freeze({ bankCount: 5, bankRate: 8 }),
    high: Object.freeze({ bankCount: 6, bankRate: 10 }),
  }),
  Ckesalth: Object.freeze({
    low: Object.freeze({ veilRate: 12, columnRate: 6 }),
    medium: Object.freeze({ veilRate: 22, columnRate: 10 }),
    high: Object.freeze({ veilRate: 34, columnRate: 16 }),
  }),
  Arukheea: Object.freeze({
    low: Object.freeze({ foamEmitters: 6, foamRate: 3 }),
    medium: Object.freeze({ foamEmitters: 6, foamRate: 5 }),
    high: Object.freeze({ foamEmitters: 6, foamRate: 8 }),
  }),
});

// Âncoras canônicas dos bancos de esporos de Priadus (posições fixas dos
// marcos heróis em worldmarks3d.js, escala 1× — multiplicadas por
// linearScaleFor no uso, Fase 12.2): lago herói (-125,-125) e matadouro
// (-100,45). Os demais bancos caem por seed no disco da arena.
const SPORE_ANCHORS = Object.freeze([
  Object.freeze({ x: -125, z: -125, y: 1.6 }),
  Object.freeze({ x: -100, z: 45, y: 1.4 }),
]);

// Chaminé da refinaria herói de Ckesalth (worldmarks3d.js: flare stack
// local (10,6,6) do grupo herói; Fase 12.3 o grupo escala ×√5 —
// (-118,108) → (-118√5-9,108√5) (-9 m de colisão, ver worldmarks3d) — e
// o offset local fica intacto, geometria não escala: boca em
// (-118√5+1, 13, 108√5+6) ≈ (-262,9, 13, 247,5)). Guardado na escala 1×
// do CENTRO + local, multiplicado no uso (padrão SPORE_ANCHORS 12.2).
const REFINERY_FLARE = Object.freeze({ cx: -118, cz: 108, lx: 1, lz: 6, y: 13 });

// Nome canônico do tier (mesmos nomes de quality3d.js: low/medium/high;
// desconhecido → high, mesmo fallback de qualityTier()).
const _tierName = (quality) => {
  const q = String(quality ?? '').trim().toLowerCase();
  return q === 'low' || q === 'medium' ? q : 'high';
};

/**
 * Exposição à chuva ácida de Barburhen (veredito Lucas 2026-12-14): a chuva
 * cai SÓ na área de risco — fora da Safe Zone (anel/Pulso). Dentro do
 * círculo: 0 (nem gota, nem som, nem dano). Na borda, transição legível:
 * de dentro, vê-se a cortina caindo fora do círculo ao se aproximar
 * (fator sobe nos últimos 45 m internos); fora, exposição cheia.
 * Pura e determinística — mesma função p/ visual, áudio e teste.
 * @returns {number} 0..1
 */
export function acidRainExposureAt(x = 0, z = 0, ring = null) {
  if (!ring || !Number.isFinite(ring.radius)) return 0;
  const d = Math.hypot(x - (ring.x ?? 0), z - (ring.z ?? 0));
  const over = d - ring.radius; // >0 = fora da Safe Zone (área de risco)
  if (over >= 6) return 1;
  if (over <= -45) return 0;
  return _smooth((over + 45) / 51);
}

/** Ponto de queda da gota está na área de risco (fora da Safe Zone)? */
export function acidRainDropOutside(x = 0, z = 0, ring = null) {
  if (!ring || !Number.isFinite(ring.radius)) return false;
  return Math.hypot(x - (ring.x ?? 0), z - (ring.z ?? 0)) > ring.radius + .5;
}

/**
 * Plano de hazards ambientes p/ (mundo, preset, seed) — puro.
 * @returns {{ world: string, tier: string, seed: string, emitters: Array<object> }}
 *   emitters: descritores { kind, rate, origin? , angle?, radius? }.
 *   Mundo desconhecido ou CIGKV → plano vazio (sem emissores).
 */
export function hazardPlanFor(worldId = 'CIGKV', quality = 'high', seed = 'CIGKV') {
  const world = String(worldId ?? 'CIGKV');
  const tier = _tierName(quality);
  const spec = HAZARD_PLANS[world]?.[tier];
  const plan = { world, tier, seed: String(seed ?? 'CIGKV'), emitters: [] };
  if (!spec) return plan; // CIGKV / desconhecido: sem hazard ambiente
  const rng = new SeededRng(`${plan.seed}:${world}:hazards`);
  if (world === 'Barburhen') {
    plan.emitters.push({ kind: 'rain', rate: spec.rainRate, origin: { x: 0, y: 0, z: 0 }, local: true });
    plan.emitters.push({ kind: 'rainSplash', rate: spec.splashRate, origin: { x: 0, y: 0, z: 0 }, local: true });
    plan.emitters.push({ kind: 'acidMist', rate: spec.mistRate, origin: { x: 0, y: 0, z: 0 }, local: true });
  } else if (world === 'Priadus') {
    const S = linearScaleFor(world); // Fase 12.2: âncoras/disco ×√5
    for (let i = 0; i < spec.bankCount; i++) {
      const anchor = SPORE_ANCHORS[i];
      const origin = anchor
        ? { x: anchor.x * S, y: anchor.y, z: anchor.z * S }
        : (() => {
          const a = rng.next() * Math.PI * 2;
          const r = (30 + rng.next() * 120) * S;
          return { x: Math.cos(a) * r, y: 1 + rng.next() * 2, z: Math.sin(a) * r };
        })();
      plan.emitters.push({ kind: 'sporeBank', rate: spec.bankRate, origin });
    }
  } else if (world === 'Ckesalth') {
    const S = linearScaleFor(world); // Fase 12.3: centro do herói ×√5, offset local intacto
    plan.emitters.push({ kind: 'smokeVeil', rate: spec.veilRate, origin: { x: 0, y: 0, z: 0 } });
    plan.emitters.push({
      kind: 'smokeColumn', rate: spec.columnRate,
      origin: { x: REFINERY_FLARE.cx * S + REFINERY_FLARE.lx, y: REFINERY_FLARE.y, z: REFINERY_FLARE.cz * S + REFINERY_FLARE.lz },
    });
  } else if (world === 'Arukheea') {
    const S = linearScaleFor(world); // Fase 12.4: linha da arrebentação ×√5 (193 → 432 m, junto ao anel do mar)
    for (let i = 0; i < spec.foamEmitters; i++) {
      const angle = (i / spec.foamEmitters) * Math.PI * 2 + 0.12;
      plan.emitters.push({ kind: 'tideFoam', rate: spec.foamRate, angle, radius: (193 + (i % 2) * 4) * S });
    }
  }
  return plan;
}

// ---------- receitas de spawn por kind (mesma paleta dos FX de evento) ----------
// Chuva ácida = drizzle do SurvivalFX ('acidRain'): mesma queda (-34..-42,
// gravidade 6) e mesmo verde-ácido — o ambiente É a chuva, o evento é a
// intensificação. Fumaça = spawn 'toxicSmoke' do SurvivalFX. Espuma = spawn
// 'foam' do SurvivalFX (deriva para dentro, como a arrebentação).
function _paramsFor(kind, rng, desc, ctx = null) {
  switch (kind) {
    case 'rain': return () => {
      // Volume LOCAL ao redor do jogador, forma de GOTA (shape 1) — mas a
      // queda é REJEITADA dentro da Safe Zone: amostra até cair fora do
      // círculo (área de risco), p/ a cortina desenhar a borda do anel.
      let dx = 0, dz = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        const a = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * 42;
        dx = Math.cos(a) * r; dz = Math.sin(a) * r;
        const o = ctx?.focus?.() ?? { x: 0, z: 0 };
        if (!ctx?.ring || acidRainDropOutside(o.x + dx, o.z + dz, ctx.ring())) break;
        if (attempt === 7) { // empurra radialmente p/ fora da borda
          const ring = ctx.ring();
          const px = o.x + dx - ring.x, pz = o.z + dz - ring.z;
          const len = Math.hypot(px, pz) || 1;
          const target = ring.radius + 1.5 + rng.next() * 10;
          dx = ring.x + (px / len) * target - o.x;
          dz = ring.z + (pz / len) * target - o.z;
        }
      }
      return {
        dx, dy: 14 + rng.next() * 10, dz,
        // queda quase vertical (vento leve): diagonal forte lia risco
        vx: .7 + rng.next() * .7, vy: -15 - rng.next() * 5, vz: .2 + rng.next() * .5,
        size: .2 + rng.next() * .13, growth: 0, life: 1.15,
        drag: 0, gravity: 2, alpha: .5, shape: 1,
        // verde-acido luminoso nos dois extremos: nunca escurece p/ preto
        color: [.66, .96, .4], endColor: [.45, .82, .3],
      };
    };
    case 'rainSplash': return () => {
      // respingo só onde a gota pode cair: fora da Safe Zone
      let dx = 0, dz = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        const a = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * 30;
        dx = Math.cos(a) * r; dz = Math.sin(a) * r;
        const o = ctx?.focus?.() ?? { x: 0, z: 0 };
        if (!ctx?.ring || acidRainDropOutside(o.x + dx, o.z + dz, ctx.ring())) break;
        if (attempt === 7) {
          const ring = ctx.ring();
          const px = o.x + dx - ring.x, pz = o.z + dz - ring.z;
          const len = Math.hypot(px, pz) || 1;
          const target = ring.radius + 1.5 + rng.next() * 8;
          dx = ring.x + (px / len) * target - o.x;
          dz = ring.z + (pz / len) * target - o.z;
        }
      }
      return {
        dx, dy: .07, dz,
        vx: 0, vy: 0, vz: 0,
        size: .26 + rng.next() * .2, growth: 2.2, life: .5,
        drag: 0, gravity: 0, alpha: .55, shape: 2,
        color: [.7, .97, .45], endColor: [.48, .85, .32],
      };
    };
    case 'acidMist': return () => {
      // nevoa corrosiva baixa sobre a area de risco: volume, nao risco
      let dx = 0, dz = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        const a = rng.next() * Math.PI * 2;
        const r = 6 + Math.sqrt(rng.next()) * 34;
        dx = Math.cos(a) * r; dz = Math.sin(a) * r;
        const o = ctx?.focus?.() ?? { x: 0, z: 0 };
        if (!ctx?.ring || acidRainDropOutside(o.x + dx, o.z + dz, ctx.ring())) break;
        if (attempt === 7) return null;
      }
      return {
        dx, dy: .5 + rng.next() * 1.6, dz,
        vx: .5 + rng.next() * .6, vy: .12 + rng.next() * .2, vz: .15 + rng.next() * .3,
        size: 2.6 + rng.next() * 2.4, growth: 1.1, life: 3.2 + rng.next() * 1.8,
        drag: .35, gravity: -.06, alpha: .13, shape: 0,
        color: [.58, .86, .38], endColor: [.42, .7, .3],
      };
    };
    case 'sporeBank': return () => ({
      dx: (rng.next() - .5) * 14, dy: (rng.next() - .5) * 2, dz: (rng.next() - .5) * 14,
      vx: (rng.next() - .5) * 1, vy: .15 + rng.next() * .4, vz: (rng.next() - .5) * 1,
      size: 3 + rng.next() * 3, growth: .9, life: 7 + rng.next() * 3,
      drag: .4, gravity: -0.15, alpha: .2,
      color: [.45, .68, .28], endColor: [.28, .45, .18],
    });
    case 'smokeVeil': return () => {
      const a = rng.next() * Math.PI * 2;
      const r = 20 + rng.next() * 140;
      return {
        dx: Math.cos(a) * r, dy: .6, dz: Math.sin(a) * r,
        vx: (rng.next() - .5) * 1.4, vy: 2.5 + rng.next() * 2.5, vz: (rng.next() - .5) * 1.4,
        size: 2.5 + rng.next() * 2, growth: 1.6, life: 3.5 + rng.next() * 2,
        drag: .5, gravity: -0.9, alpha: .35,
        color: [.22, .2, .18], endColor: [.42, .4, .37],
      };
    };
    case 'smokeColumn': return () => ({
      dx: (rng.next() - .5) * 1.6, dy: 0, dz: (rng.next() - .5) * 1.6,
      vx: .8 + rng.next() * 1.2, vy: 3 + rng.next() * 2, vz: (rng.next() - .5) * .8,
      size: 2 + rng.next() * 1.5, growth: 1.8, life: 5 + rng.next() * 2,
      drag: .4, gravity: -0.6, alpha: .42,
      color: [.16, .15, .14], endColor: [.38, .36, .34],
    });
    case 'tideFoam': return () => ({
      dx: (rng.next() - .5) * 4, dy: 0, dz: (rng.next() - .5) * 4,
      vx: -Math.cos(desc.angle) * (1 + rng.next()) + (rng.next() - .5),
      vy: 2 + rng.next() * 2,
      vz: -Math.sin(desc.angle) * (1 + rng.next()) + (rng.next() - .5),
      size: .8 + rng.next() * .8, growth: .6, life: 1.2 + rng.next() * .8,
      drag: .3, gravity: 2.5, alpha: .5,
      color: [.85, .93, .95], endColor: [.6, .8, .85],
    });
    default: return () => ({});
  }
}

/**
 * Constrói os hazards ambientes do cenário na cena (chamado por buildScene,
 * logo após buildWorldMarks). Registra em scene.userData.ambientHazards
 * { id, plan, counts, animators, emitters } — main3d ticka `animators`
 * 1×/frame, na mesma cadência dos marcos. O tick do pool é idempotente
 * (bindParticleTicker — districts já registrou em buildScene).
 * @returns {{ id: string, plan: object, counts: object, animators: Function[], emitters: import('./particles3d.js').Emitter[] }}
 */
export function buildAmbientHazards(scene, layout, scenario, quality = 'high') {
  const id = scenario?.id ?? 'CIGKV';
  const plan = hazardPlanFor(id, quality, layout?.seed);
  const registry = { id, plan, counts: {}, animators: [], emitters: [] };
  scene.userData.ambientHazards = registry;
  if (!plan.emitters.length) return registry; // CIGKV / desconhecido
  const system = getSharedParticles(scene);
  if (!system) return registry;
  // Stream PRÓPRIO p/ os params de spawn (mesma seed do plano): a posição
  // dos bancos já consumiu o stream do plano — os params não dependem
  // disso. Determinístico por (seed, mundo, tier).
  const rng = new SeededRng(`${plan.seed}:${id}:hazards`);
  for (const desc of plan.emitters) {
    const origin = desc.local
      ? () => {
        const f = scene.userData.playerFocus ?? layout?.playerSpawn ?? { x: 0, z: 0 };
        return { x: f.x ?? 0, y: 0, z: f.z ?? 0 };
      }
      : desc.kind === 'tideFoam'
      ? (t) => ({
        x: Math.cos(desc.angle) * desc.radius,
        y: .3 + ambientTideY(t) + .6, // espuma na linha d'água — sobe com a maré
        z: Math.sin(desc.angle) * desc.radius,
      })
      : { ...desc.origin };
    const rainCtx = desc.local ? {
      focus: () => scene.userData.playerFocus ?? layout?.playerSpawn ?? { x: 0, z: 0 },
      ring: () => scene.userData.ringState ?? null,
    } : null;
    const emitter = new Emitter(system, {
      origin,
      rate: desc.rate,
      params: _paramsFor(desc.kind, rng, desc, rainCtx),
    });
    emitter.userData = { kind: desc.kind, baseRate: desc.rate };
    registry.emitters.push(emitter);
    registry.counts[desc.kind] = (registry.counts[desc.kind] ?? 0) + 1;
  }
  registry.counts.emitters = registry.emitters.length;
  registry.animators.push(...registry.emitters.map((e) => (dt, t) => {
    // Chuva ácida só na área de risco: taxa escala pela exposição do
    // jogador (0 dentro da Safe Zone, cortina na borda, cheia fora).
    if (e.userData?.kind === 'rain' || e.userData?.kind === 'rainSplash' || e.userData?.kind === 'acidMist') {
      const f = scene.userData.playerFocus ?? layout?.playerSpawn ?? { x: 0, z: 0 };
      const exposure = acidRainExposureAt(f.x ?? 0, f.z ?? 0, scene.userData.ringState ?? null);
      e.rate = e.userData.baseRate * exposure;
      registry.rainExposure = exposure;
    }
    return e.update(dt, t);
  }));
  bindParticleTicker(scene, system, registry.animators);
  return registry;
}
