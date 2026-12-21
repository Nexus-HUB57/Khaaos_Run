// Khaaos Run — IA de comportamento animal (fauna + caça gameplay)
// =============================================================================
// FSM + steering. Usado pelo CLIENT (fauna3d meshes) e pela SIM (gameAnimals).
// Zero THREE.js — puro, determinístico o bastante, headless-safe.
//
// P0: brains ↔ gameAnimals, group flee, LOD por distância, predador→fear/dano
// P1: attractors, dispersion burst, micro-boids leaders, swarm centroid
// Fauna/Flora IA (2026-12-17): papéis de jogo (dedo-duro/predador/presa/
// carniceiro/territorial), percepção por postura+ruído+cobertura, estímulos
// (tiro/explosão/impacto/ferimento), fuga do anel/hazard, sinal de denúncia
// do dedo-duro e telegrafia de predador (stalk→strike). Puro e determinístico:
// o mesmo cérebro roda na sim offline, no visual e (quando a sala online
// ganhar fauna autoritativa) no servidor — sem THREE, sem Math.random.

export const SPECIES_AI = Object.freeze({
  rat: Object.freeze({
    role: 'dedo-duro', hearing: 1.15, signal: 1,
    baseSpeed: 2.4, fleeSpeed: 4.2, fearRadius: 14, homePull: 0.35,
    idleMin: 0.6, idleMax: 2.2, states: ['idle', 'wander', 'flee', 'investigate'],
    boldness: 0.38, huntable: true, groupFlee: true,
  }),
  crab: Object.freeze({
    role: 'prey', hearing: 0.8,
    baseSpeed: 1.2, fleeSpeed: 2.6, fearRadius: 11, homePull: 0.4,
    idleMin: 0.4, idleMax: 1.6, states: ['idle', 'wander', 'flee', 'investigate'],
    boldness: 0.32, sideways: true, huntable: true, groupFlee: true,
    defensive: true, biteDamage: 2, predatorFear: 0.25,
  }),
  scorpion: Object.freeze({
    role: 'prey', hearing: 0.7,
    baseSpeed: 0.7, fleeSpeed: 1.5, fearRadius: 9, homePull: 0.45,
    idleMin: 0.9, idleMax: 2.8, states: ['idle', 'wander', 'flee', 'investigate'],
    boldness: 0.5, huntable: true, groupFlee: true,
    defensive: true, biteDamage: 3, predatorFear: 0.35,
  }),
  croc: Object.freeze({
    role: 'predator', hearing: 0.9, telegraph: 0.9,
    baseSpeed: 0.85, fleeSpeed: 1.1, huntSpeed: 1.9, fearRadius: 0,
    huntRadius: 30, homePull: 0.2, idleMin: 1.5, idleMax: 4,
    states: ['wander', 'stalk', 'strike', 'hunt', 'surface'], boldness: 0.7, aquatic: true,
    huntable: true, predator: true, predatorDamage: 4, predatorFear: 0.55,
  }),
  shark: Object.freeze({
    role: 'predator', hearing: 1.1, telegraph: 1.2,
    baseSpeed: 1.4, fleeSpeed: 1.2, huntSpeed: 2.8, fearRadius: 0,
    huntRadius: 40, homePull: 0.05, idleMin: 0, idleMax: 0,
    states: ['wander', 'stalk', 'strike', 'hunt', 'surface'], boldness: 0.85, aquatic: true,
    ringPatrol: true, huntable: false, predator: true,
    predatorDamage: 0, predatorFear: 0.35,
  }),
  seagull: Object.freeze({
    role: 'dedo-duro', hearing: 1.2, signal: 0.9,
    baseSpeed: 0.18, fleeSpeed: 0.32, fearRadius: 18, homePull: 0.05,
    idleMin: 0, idleMax: 0, states: ['flock', 'flee'], boldness: 0.2,
    airborne: true, huntable: false,
  }),
  mosquito: Object.freeze({
    role: 'dedo-duro', hearing: 0.65, signal: 0.75,
    baseSpeed: 0.55, fleeSpeed: 1.1, fearRadius: 6, homePull: 0.25,
    idleMin: 0, idleMax: 0, states: ['swarm'], boldness: 0.5, airborne: true,
    huntable: false, swarm: true,
  }),
  fly: Object.freeze({
    role: 'scavenger', hearing: 0.6,
    baseSpeed: 0.7, fleeSpeed: 1.4, fearRadius: 5, homePull: 0.3,
    idleMin: 0, idleMax: 0, states: ['swarm'], boldness: 0.4, airborne: true,
    huntable: false, swarm: true,
  }),
  locust: Object.freeze({
    role: 'dedo-duro', hearing: 1.05, signal: 0.85,
    baseSpeed: 0.4, fleeSpeed: 1.0, fearRadius: 10, homePull: 0.3,
    idleMin: 0.2, idleMax: 0.8, states: ['swarm', 'wander'], boldness: 0.25,
    huntable: true, swarm: true, groupFlee: true,
  }),
  // F48 — chacal (W1 Barburhen): canídeo nervoso da carniça urbana — vasculha
  // longe do jogador (investigate/boldness alto) mas foge RÁPIDO em grupo.
  // Barburhen E2E (Lucas 2026-12-20: "animais famintos e perigosos pelo
  // caminho"): o chacal FAMINTO caça — stalk telegrafado longo (observa
  // antes do bote, assombração #620) e mordida real no contato. Tiro perto
  // ou ferimento quebra a caçada (panic → flee): perigoso, não injusto.
  jackal: Object.freeze({
    role: 'scavenger', hearing: 1.15, telegraph: 1.5,
    baseSpeed: 2.9, fleeSpeed: 5.2, huntSpeed: 4.4, fearRadius: 15,
    huntRadius: 26, homePull: 0.3,
    idleMin: 0.4, idleMax: 1.8,
    states: ['idle', 'wander', 'flee', 'investigate', 'stalk', 'strike'],
    boldness: 0.42, huntable: true, groupFlee: true,
    predator: true, biteDamage: 4, predatorFear: 0.35,
  }),
  // F66 — cão raivoso (W1 Barburhen, DOCX "Plus −: cães raivosos"): territorial
  // e OUSADO — boldness acima do chacal (investiga o jogador de longe e manda
  // alerta em vez de fugir; só recua com passada direta bem perto).
  // Barburhen E2E (2026-12-20): raivoso morde — o dano do cão que o doc da
  // cidade fantasma deixou "para fase posterior" entra agora: stalk curto
  // telegrafado + mordida de 6 no contato, denúncia dedo-duro mantida.
  dog: Object.freeze({
    role: 'territorial', hearing: 1.35, signal: 1, telegraph: 1.0,
    baseSpeed: 2.4, fleeSpeed: 5.8, huntSpeed: 4.8, fearRadius: 11,
    huntRadius: 28, homePull: 0.34,
    idleMin: 0.3, idleMax: 1.4,
    states: ['idle', 'wander', 'flee', 'investigate', 'stalk', 'strike'],
    boldness: 0.58, huntable: true, groupFlee: false,
    predator: true, biteDamage: 6, predatorFear: 0.5,
  }),
  // F48 — abutre (W1/W3) e ave carnicenta (W4): termal de carniça — voo em
  // círculo (flock) que ignora o jogador a menos que passe direto por baixo.
  vulture: Object.freeze({
    role: 'scavenger', hearing: 0.8,
    baseSpeed: 0.11, fleeSpeed: 0.3, fearRadius: 9, homePull: 0.02,
    idleMin: 0, idleMax: 0, states: ['flock', 'flee'], boldness: 0.05,
    airborne: true, huntable: false,
  }),
  carrionbird: Object.freeze({
    role: 'scavenger', hearing: 0.85,
    baseSpeed: 0.14, fleeSpeed: 0.36, fearRadius: 10, homePull: 0.02,
    idleMin: 0, idleMax: 0, states: ['flock', 'flee'], boldness: 0.08,
    airborne: true, huntable: false,
  }),
});

/** Distância para AI completa (flee/hunt); além disso só wander barato. */
export const AI_LOD_FULL_RANGE = 55;
export const AI_LOD_MEDIUM_RANGE = 90;

/** Papéis de jogo por espécie (dedo-duro é o quarteto canônico + cão territorial). */
export const FAUNA_ROLES = Object.freeze(Object.fromEntries(
  Object.entries(SPECIES_AI).map(([k, v]) => [k, v.role ?? 'prey']),
));

/**
 * SKILLS ANIMAIS (direção Lucas 2026-12-20 21:00: "animais orquestrados
 * por IA com Skills animais ... selvagens ... destemidos"; 20:59: "quando
 * vi eles fugiam ... devem ser selvagens e instintivos"). Cada espécie
 * tem repertório próprio — nem presa que só foge, nem boneco parado:
 * encara, denuncia, cerca, embosca, defende e só some sob pressão real.
 */
export const FAUNA_SKILLS = Object.freeze({
  rat: Object.freeze(['encarar-e-denunciar', 'espreitar', 'sumir-sob-pressao', 'voltar-e-observar', 'alarme-em-grupo']),
  locust: Object.freeze(['denunciar-em-enxame', 'explodir-e-pousar', 'voltar-ao-capim']),
  mosquito: Object.freeze(['nuvem-dedo-duro', 'perseguir-calor']),
  fly: Object.freeze(['nuvem-de-carnica', 'explodir-no-alerta']),
  seagull: Object.freeze(['denunciar-do-alto', 'circulo-costeiro']),
  vulture: Object.freeze(['termal-da-carcaca', 'descer-sem-bater-asa']),
  carrionbird: Object.freeze(['circulo-baixo-nervoso', 'esperar-a-carcaca']),
  jackal: Object.freeze(['observar', 'cercar', 'emboscar', 'morder', 'seguir-cheiro-de-sangue']),
  dog: Object.freeze(['defender-territorio', 'latir-e-denunciar', 'cercar', 'morder', 'encarar-sem-recuar']),
  croc: Object.freeze(['afundar-e-espreitar', 'emboscada-na-lama', 'bote-telegrafado']),
  shark: Object.freeze(['patrulha-do-anel', 'perseguir-na-agua']),
  scorpion: Object.freeze(['cauda-erguida', 'encarar', 'ferrao-encurralado']),
  crab: Object.freeze(['pinca-erguida', 'andar-de-lado', 'beliscar-encurralado', 'voltar-a-toca']),
});

/**
 * Pressão do anel normalizada pelo raio INICIAL do mundo (Fase 12: 380 m).
 * A fórmula legada 1−r/170 ficava em 0 até o anel cair abaixo de 170 m —
 * o dedo-duro só acordava no fim da partida nos mundos 5×.
 */
export function ringAgitation(radius, initialRadius) {
  const r0 = Number.isFinite(initialRadius) && initialRadius > 0 ? initialRadius : 170;
  const r = Number.isFinite(radius) ? radius : r0;
  return Math.max(0, Math.min(1, 1 - r / r0));
}

/**
 * Fator de percepção do jogador (0..~1.6): sprint/ruído expõe; agachar,
 * deitar, ficar parado e cobertura de flora escondem. ctx.player pode
 * trazer { noise, concealment, posture, speed, firing } ou os campos
 * soltos playerNoise/playerConcealment/playerPosture (compat).
 */
export function playerPerceptionFactor(ctx = {}) {
  const pl = ctx.player ?? {};
  const noise = clamp(pl.noise ?? ctx.playerNoise ?? 1, 0, 2);
  const conceal = clamp(pl.concealment ?? ctx.playerConcealment ?? 0, 0, 1);
  const posture = pl.posture ?? ctx.playerPosture ?? 'stand';
  const postureMul = posture === 'prone' ? 0.45 : posture === 'crouch' ? 0.68 : 1;
  const firingMul = pl.firing || ctx.playerFiring ? 1.5 : 1;
  return clamp(noise * postureMul * firingMul * (1 - conceal * 0.72), 0.08, 1.8);
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function len2(x, z) { return Math.hypot(x, z); }
function norm(x, z) {
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
}
function n2(t, ax, az) {
  return Math.abs((Math.sin(t * 12.9898 + ax * 0.17) * 43758.5453) % 1);
}

export function createBrain(species, opts = {}) {
  const profile = SPECIES_AI[species] ?? SPECIES_AI.rat;
  const seed = opts.seed ?? 0;
  const brain = {
    id: opts.id ?? null,
    species,
    profile,
    state: profile.states.includes('wander') ? 'wander' : profile.states[0],
    x: opts.x ?? 0,
    z: opts.z ?? 0,
    homeX: opts.homeX ?? opts.x ?? 0,
    homeZ: opts.homeZ ?? opts.z ?? 0,
    homeR: opts.homeR ?? 20,
    yaw: opts.yaw ?? 0,
    yOffset: 0,
    dir: opts.dir ?? 1,
    tx: opts.x ?? 0,
    tz: opts.z ?? 0,
    wait: 0,
    stateT: 0,
    submerged: 0,
    nextDive: 8 + (seed % 7),
    angle: opts.angle ?? seed * 1.7,
    energy: 1,
    ringMin: opts.ringMin ?? 205,
    ringMax: opts.ringMax ?? 268,
    r: opts.r ?? (opts.ringMin != null ? (opts.ringMin + opts.ringMax) * 0.5 : 0),
    seed,
    speed: 0,
    alert: 0,
    alive: opts.alive !== false,
    // P1 dispersion burst
    dispersion: 0,
    // LOD
    lod: 'full',
    // group flee pulse
    groupAlert: 0,
    // swarm leaders (micro-boids) — preenchidos sob demanda
    leaders: null,
    // Fauna/Flora IA: denúncia dedo-duro + telegrafia + pânico por estímulo
    signal: null,        // último sinal emitido (consumido pela sim/HUD)
    signalCd: 0,         // cooldown anti-spam do sinal (s)
    panic: 0,            // 0..1 — espanto por tiro/ferimento (decai)
    panicX: null, panicZ: null, // origem do espanto (fugir DELA)
    telegraphT: 0,       // tempo em stalk antes do strike (predador justo)
    strikeCd: 0,         // cooldown entre botes
    lastStimulusAt: -Infinity,
    // migração p/ dentro do ring (alvo no setor do animal, ver applyDanger)
    migrateX: null, migrateZ: null,
  };
  brain.step = (dt, t, ctx = {}) => stepBrain(brain, dt, t, ctx);
  return brain;
}

function pickWanderTarget(brain, t) {
  const a = n2(t + brain.seed, brain.homeX, brain.homeZ) * Math.PI * 2;
  const r = Math.sqrt(n2(t * 1.3 + brain.seed, brain.homeZ, brain.homeX)) * brain.homeR;
  brain.tx = brain.homeX + Math.cos(a) * r;
  brain.tz = brain.homeZ + Math.sin(a) * r;
}

function playerPos(ctx) {
  const x = ctx.player?.x ?? ctx.playerX;
  const z = ctx.player?.z ?? ctx.playerZ;
  return x == null || z == null ? null : { x, z };
}
function distToPlayer(brain, ctx) {
  const pl = playerPos(ctx);
  if (!pl) return Infinity;
  return Math.hypot(brain.x - pl.x, brain.z - pl.z);
}

/** Emite o sinal de denúncia (dedo-duro/territorial) com cooldown anti-spam. */
function emitSignal(brain, t, target, strength, cause) {
  const P = brain.profile;
  if (!(P.signal > 0) || brain.signalCd > 0 || !target) return false;
  brain.signal = {
    kind: 'dedo-duro', cause, species: brain.species, role: P.role,
    x: brain.x, z: brain.z, targetX: target.x, targetZ: target.z,
    strength: clamp(strength * P.signal, 0, 1), at: t,
  };
  brain.signalCd = 6;
  return true;
}

/**
 * Estímulos do mundo: tiro/explosão/impacto/ferimento. ctx.stimuli =
 * [{ kind, x, z, radius?, strength?, at?, silenced? }]. Presa/dedo-duro/
 * carniceiro espanta e foge da ORIGEM; territorial investiga de longe;
 * predador é atraído (stalk) se o estímulo for de combate próximo.
 */
function applyStimuli(brain, t, ctx) {
  const list = ctx.stimuli;
  if (!list?.length) return;
  const P = brain.profile;
  for (const st of list) {
    if (st == null || st.x == null || st.z == null) continue;
    const at = st.at ?? t;
    if (at <= brain.lastStimulusAt && st.at != null) continue;
    const baseR = st.radius ?? (st.kind === 'explosion' ? 130
      : st.kind === 'shot' ? (st.silenced ? 28 : 85)
      : st.kind === 'wound' ? 16 : 22);
    const R = baseR * (P.hearing ?? 1);
    const d = Math.hypot(brain.x - st.x, brain.z - st.z);
    if (d > R) continue;
    brain.lastStimulusAt = Math.max(brain.lastStimulusAt, at);
    const fall = clamp(1 - d / (R + 0.01), 0.08, 1);
    const strength = clamp((st.strength ?? 1) * fall, 0, 1);
    if (P.predator && (st.kind === 'wound' || d >= 10)) {
      // DESTEMIDO (Lucas 2026-12-20): tiro longe não espanta predador
      // faminto — ele segura, encara e cerca; tiro a <10 m quebra a
      // caçada (perigoso, não injusto) e ferimento atrai pelo sangue.
      // combate próximo atrai o predador: ele entra em stalk rumo ao som.
      // Canídeo faminto (chacal/cão) é atraído por FERIMENTO — o cheiro de
      // sangue puxa a matilha; tiro espanta e quebra a caçada (fallthrough
      // p/ pânico/fuga: perigoso, não injusto).
      if (d < (P.huntRadius ?? 24) * 1.6 || st.kind === 'wound') {
        brain.panic = Math.max(brain.panic, strength * 0.4);
        brain.panicX = st.x; brain.panicZ = st.z;
        brain.alert = Math.max(brain.alert, 0.55 + strength * 0.4);
        if (brain.state === 'wander' || brain.state === 'idle') enter(brain, 'stalk', t);
      } else {
        brain.panic = Math.max(brain.panic, 0.3);
        brain.panicX = st.x; brain.panicZ = st.z;
        brain.alert = Math.max(brain.alert, 0.7);
        if (P.states.includes('investigate')
            && (brain.state === 'wander' || brain.state === 'idle')) {
          enter(brain, 'investigate', t); // segura o chão e encara a origem
        }
      }
      continue;
    }
    brain.panic = Math.max(brain.panic, 0.35 + strength * 0.65);
    brain.panicX = st.x; brain.panicZ = st.z;
    brain.groupAlert = Math.max(brain.groupAlert, strength * 0.8);
    brain.dispersion = 1;
    brain.alert = Math.max(brain.alert, 0.5 + strength * 0.5);
    emitSignal(brain, t, { x: st.x, z: st.z }, strength, st.kind ?? 'stimulus');
    if (P.states.includes('flee') && brain.lod !== 'far') {
      if (P.role === 'territorial' && d > (P.fearRadius ?? 10) * 1.2 && st.kind !== 'wound') {
        enter(brain, 'investigate', t); // cão late e investiga o tiro de longe
      } else {
        enter(brain, 'flee', t);
      }
    }
  }
}

/**
 * Perigo posicional + MIGRAÇÃO ANTECIPADA p/ dentro do ring.
 * Veredito Lucas 2026-12-19 ("quase não vi animais no ring"): antes o
 * animal só reagia já FORA do anel (d > raio−6), em LOD far nem fugia
 * (enter flee bloqueado + clamp de homeR prendia no território) e o lar
 * "migrava" 2%/tick rumo ao centro — arrasto dependente de frame-rate
 * que empilhava a fauna na borda, longe da rota do jogador.
 * Agora: a partir de 78% do raio o animal ganha alvo de migração DENTRO
 * do anel (32–55% do raio, mesmo setor — não empilha no centro), o lar
 * vira esse alvo e ele VIAJA até lá à velocidade própria (steering em
 * stepBrain, inclusive LOD far). Fora do anel = pânico/fuga como antes.
 * (78%/32–55 desde 2026-12-20: com 85%/45–70 a fauna assentava a
 * 65–90 m do jogador no miolo e sumia da tela retrato — veredito
 * "Fauna ausente" mesmo com ≥80% dentro do anel.)
 */
function applyDanger(brain, t, ctx) {
  const P = brain.profile;
  if (P.ringPatrol) return; // tubarão vive fora do anel por cânone
  let danger = 0, safeX = null, safeZ = null, ringDanger = 0;
  const ring = ctx.ring;
  if (ring && ring.radius > 0) {
    const d = Math.hypot(brain.x - ring.x, brain.z - ring.z);
    if (d > ring.radius * 0.78) {
      const outside = d > ring.radius - 6;
      ringDanger = outside
        ? clamp((d - (ring.radius - 6)) / 30, 0.25, 1)
        : clamp((d - ring.radius * 0.78) / (ring.radius * 0.3), 0.08, 0.4);
      danger = Math.max(danger, ringDanger);
      // alvo no setor do animal, bem dentro do anel (fração por seed:
      // fauna espalha em profundidade, não numa linha só)
      const frac = 0.32 + n2(brain.seed, 3, 7) * 0.23;
      const dir = d > 1 ? { x: (brain.x - ring.x) / d, z: (brain.z - ring.z) / d }
        : { x: Math.cos(brain.seed), z: Math.sin(brain.seed) };
      const tx = ring.x + dir.x * ring.radius * frac;
      const tz = ring.z + dir.z * ring.radius * frac;
      // histerese: alvo só muda se o anel andou de verdade (sem jitter)
      if (brain.migrateX == null
          || Math.hypot(tx - brain.migrateX, tz - brain.migrateZ) > 25) {
        brain.migrateX = tx; brain.migrateZ = tz;
        brain.homeX = tx; brain.homeZ = tz;
      }
      safeX = brain.migrateX; safeZ = brain.migrateZ;
    }
  }
  for (const hz of ctx.dangers ?? []) {
    if (hz?.x == null || hz?.z == null) continue;
    const d = Math.hypot(brain.x - hz.x, brain.z - hz.z);
    const R = hz.radius ?? 18;
    if (d < R) {
      danger = Math.max(danger, clamp((hz.strength ?? 0.8) * (1 - d / (R + 0.01)) + 0.25, 0, 1));
      const away = norm(brain.x - hz.x, brain.z - hz.z);
      safeX = brain.x + away.x * (R + 14); safeZ = brain.z + away.z * (R + 14);
    }
  }
  if (danger <= 0) return;
  // migração antecipada (ainda dentro) é calma; fora do anel/hazard é pânico
  const calmMigration = ringDanger > 0 && ringDanger === danger && danger < 0.45;
  brain.panic = Math.max(brain.panic, calmMigration ? danger * 0.5 : danger);
  // fugir DA origem do perigo = rumo ao ponto seguro: panicX/Z guarda a
  // origem virtual oposta, para o steering de flee apontar ao seguro.
  if (safeX != null) {
    brain.panicX = brain.x - (safeX - brain.x);
    brain.panicZ = brain.z - (safeZ - brain.z);
  }
  brain.alert = Math.max(brain.alert, 0.45 + danger * 0.5);
  if (!calmMigration && P.states.includes('flee') && P.role !== 'predator') {
    enter(brain, 'flee', t); // inclusive LOD far: fora do anel, foge p/ dentro
  }
}

function enter(brain, state, t) {
  if (brain.state === state) return;
  brain.state = state;
  brain.stateT = 0;
  if (state === 'idle') {
    brain.wait = brain.profile.idleMin + n2(t, brain.x, brain.z) * (brain.profile.idleMax - brain.profile.idleMin);
  }
  if (state === 'wander') pickWanderTarget(brain, t);
}

/** Attractors no ctx: [{ x, z, strength, radius }] */
function attractorForce(brain, ctx) {
  let fx = 0, fz = 0;
  const list = ctx.attractors;
  if (!list || !list.length) return { x: 0, z: 0 };
  for (const a of list) {
    const dx = a.x - brain.x, dz = a.z - brain.z;
    const d = Math.hypot(dx, dz) || 1;
    const R = a.radius ?? 25;
    if (d > R) continue;
    const w = (a.strength ?? 1) * (1 - d / R);
    fx += (dx / d) * w;
    fz += (dz / d) * w;
  }
  return { x: fx, z: fz };
}

function stepBrain(brain, dt, t, ctx) {
  if (!brain.alive) {
    brain.speed = 0;
    brain.alert = 0;
    return brain;
  }
  const P = brain.profile;
  const agit = clamp(ctx.agitation ?? 0, 0, 1);
  const pl = playerPos(ctx);
  const dPlayer = distToPlayer(brain, ctx);
  const perception = playerPerceptionFactor(ctx);
  brain.stateT += dt;
  if (brain.signalCd > 0) brain.signalCd = Math.max(0, brain.signalCd - dt);
  if (brain.strikeCd > 0) brain.strikeCd = Math.max(0, brain.strikeCd - dt);
  if (brain.panic > 0) brain.panic = Math.max(0, brain.panic - dt * 0.45);

  // LOD: far = only wander integration
  const camDist = ctx.camX != null
    ? Math.hypot(brain.x - ctx.camX, brain.z - (ctx.camZ ?? 0))
    : dPlayer;
  brain.lod = camDist > AI_LOD_MEDIUM_RANGE ? 'far'
    : camDist > AI_LOD_FULL_RANGE ? 'medium' : 'full';

  // group flee pulse decay
  if (brain.groupAlert > 0) brain.groupAlert = Math.max(0, brain.groupAlert - dt * 0.8);
  // dispersion burst decay
  if (brain.dispersion > 0) brain.dispersion = Math.max(0, brain.dispersion - dt * 1.2);

  if (brain.lod === 'far' && brain.migrateX == null) {
    // cheap wander only (migrando p/ o ring mantém flee/steering barato)
    if (brain.state !== 'wander' && brain.state !== 'swarm' && brain.state !== 'flock') {
      enter(brain, P.swarm ? 'swarm' : 'wander', t);
    }
  }

  applyStimuli(brain, t, ctx);
  applyDanger(brain, t, ctx);

  // percepção: sprint/tiro expõe, postura+cobertura de flora esconde
  const fearR = (P.fearRadius ?? 0) * (1 - agit * 0.25) * perception;
  const huntR = (P.huntRadius ?? 0) * (1 + agit * 0.35) * clamp(perception, 0.35, 1.35);

  // group flee: vizinho em pânico eleva alerta
  const effectiveFear = fearR * (1 + brain.groupAlert * 0.5 + brain.panic * 0.6);

  // dedo-duro/territorial denuncia quem detecta (alerta + exposição)
  if (pl && P.signal > 0 && brain.lod !== 'far'
      && dPlayer < Math.max(effectiveFear * 1.35, (P.fearRadius ?? 0) * 0.9)) {
    emitSignal(brain, t, pl, clamp(1 - dPlayer / (effectiveFear * 1.6 + 0.01), 0.3, 1), 'player');
  }

  if (brain.lod !== 'far') {
    if (P.predator && P.states.includes('stalk') && brain.panic <= 0.65) {
      // predador por FLAG (jacaré/tubarão role predator; chacal/cão de
      // Barburhen caçam famintos sem perder o papel canônico). Pânico alto
      // (tiro perto, ferimento, fora do anel) quebra a caçada → flee abaixo.
      if (dPlayer < huntR) {
        if (brain.state !== 'stalk' && brain.state !== 'strike') {
          enter(brain, 'stalk', t);
          brain.telegraphT = 0;
        }
        if (brain.state === 'stalk') {
          brain.telegraphT += dt;
          // bote justo: só após telegrafia visível, ou contato inevitável
          if ((dPlayer <= 7 && brain.telegraphT >= (P.telegraph ?? 0.9)) || dPlayer < 2.6) {
            enter(brain, 'strike', t);
          }
        } else if (brain.state === 'strike' && brain.stateT > 0.85) {
          enter(brain, 'stalk', t);
          brain.telegraphT = 0;
        }
      } else if (brain.state === 'stalk' || brain.state === 'strike' || brain.state === 'hunt') {
        if (dPlayer > huntR * 1.3 && brain.panic < 0.2) {
          enter(brain, 'wander', t);
          brain.telegraphT = 0;
        }
      }
    } else if (P.states.includes('flee')
        && (dPlayer < effectiveFear || brain.groupAlert > 0.4 || brain.panic > 0.45)) {
      // SELVAGEM/DESTEMIDO (Lucas 2026-12-20 "quando vi eles fugiam"):
      // dedo-duro e presa NÃO fogem ao avistar — param, encaram com a
      // quietude errada, denunciam e espreitam (investigate). Só somem
      // sob pressão real: jogador muito perto, sprintando p/ cima,
      // pânico de tiro/ferimento ou alarme de grupo forte.
      const fearlessHold = P.states.includes('investigate')
        && ['dedo-duro', 'prey', 'territorial'].includes(P.role)
        && dPlayer > effectiveFear * 0.45
        && brain.panic < 0.45 && brain.groupAlert < 0.4
        && perception < 1.25;
      // histerese: quem já investiga não oscila flee↔investigate por tick
      const keepInvestigating = brain.state === 'investigate'
        && dPlayer > effectiveFear * 0.45 && brain.panic < 0.55;
      if (fearlessHold || keepInvestigating) {
        enter(brain, 'investigate', t); // encara, denuncia, espreita
      } else if (P.states.includes('investigate') && dPlayer > effectiveFear * 0.55
          && dPlayer < effectiveFear * 1.5
          && brain.groupAlert < 0.3 && brain.panic < 0.45
          && n2(Math.floor(t / 2.5), brain.seed, 7) < P.boldness * (1 - agit * 0.5)) {
        enter(brain, 'investigate', t);
      } else {
        const was = brain.state;
        enter(brain, 'flee', t);
        if (was !== 'flee' && (dPlayer < fearR || brain.panic > 0.45)) brain.dispersion = 1;
      }
    } else if (brain.state === 'flee' || brain.state === 'investigate') {
      if (brain.migrateX == null && dPlayer > effectiveFear * 1.4 && brain.groupAlert < 0.15 && brain.panic < 0.2) {
        // instinto: quem fugiu VOLTA e espreita o jogador de longe
        // (dedo-duro/presa destemidos) em vez de sumir do mapa
        const peekBack = brain.state === 'flee'
          && P.states.includes('investigate')
          && ['dedo-duro', 'prey', 'territorial'].includes(P.role)
          && dPlayer < effectiveFear * 2.6;
        enter(brain, peekBack ? 'investigate'
          : (P.states.includes('wander') ? 'wander' : P.states[0]), t);
      }
    }
  }

  let vx = 0, vz = 0;
  const speedMul = 1 + agit * (['flee', 'hunt', 'strike'].includes(brain.state) ? 1.3 : 0.7) + brain.panic * 0.35;
  brain.alert = Math.max(brain.alert * 0.9, brain.groupAlert * 0.5);

  // predator contact pressure (reportado via ctx callback / flag)
  brain.predatorContact = 0;
  // ENCARRALADO REAGE: presa defensiva (escorpião/caranguejo) não é
  // boneco — jogador colado nela leva ferrão/beliscão com cooldown.
  if (P.defensive && pl && dPlayer < 1.9 && brain.strikeCd <= 0) {
    brain.predatorContact = 1;
    brain.strikeCd = 1.4;
    brain.alert = 1;
  }

  switch (brain.state) {
    case 'idle': {
      brain.wait -= dt;
      brain.speed = 0;
      if (brain.wait <= 0) enter(brain, 'wander', t);
      break;
    }
    case 'wander': {
      if (P.ringPatrol) {
        brain.angle += dt * P.baseSpeed * 0.08 * speedMul * brain.dir;
        brain.r += Math.sin(t * 0.13 + brain.seed) * dt * 1.1;
        brain.r = clamp(brain.r, brain.ringMin, brain.ringMax);
        brain.x = Math.cos(brain.angle) * brain.r;
        brain.z = Math.sin(brain.angle) * brain.r;
        brain.yaw = -brain.angle + (brain.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        brain.speed = P.baseSpeed * speedMul;
      } else {
        const dx = brain.tx - brain.x, dz = brain.tz - brain.z;
        const dist = len2(dx, dz);
        if (dist < 0.35) {
          enter(brain, P.idleMax > 0 ? 'idle' : 'wander', t);
          if (brain.state === 'wander') pickWanderTarget(brain, t);
        } else {
          const n = norm(dx, dz);
          const sp = P.baseSpeed * speedMul;
          vx = n.x * sp; vz = n.z * sp;
          brain.speed = sp;
        }
      }
      break;
    }
    case 'flee': {
      const origin = brain.panic > 0.25 && brain.panicX != null
        ? { x: brain.panicX, z: brain.panicZ } : pl;
      if (origin) {
        const away = norm(brain.x - origin.x, brain.z - origin.z);
        const sp = P.fleeSpeed * speedMul;
        vx = away.x * sp; vz = away.z * sp;
        brain.speed = sp;
        brain.alert = clamp(Math.max(brain.panic, 1 - dPlayer / (effectiveFear + 0.01)), 0.4, 1);
        const hx = brain.homeX - brain.x, hz = brain.homeZ - brain.z;
        const hd = len2(hx, hz);
        if (hd > brain.homeR * 0.85 && brain.panic < 0.35) {
          const hn = norm(hx, hz);
          vx += hn.x * P.baseSpeed * P.homePull * 2;
          vz += hn.z * P.baseSpeed * P.homePull * 2;
        }
      }
      break;
    }
    case 'investigate': {
      const target = brain.panic > 0.2 && brain.panicX != null
        ? { x: brain.panicX, z: brain.panicZ } : pl;
      if (target) {
        const dT = Math.hypot(target.x - brain.x, target.z - brain.z);
        const toward = norm(target.x - brain.x, target.z - brain.z);
        const sp = P.baseSpeed * 0.55 * speedMul;
        const desired = Math.max(4, fearR * 0.45);
        if (dT > desired + 1) { vx = toward.x * sp; vz = toward.z * sp; }
        else if (dT < desired - 1) { vx = -toward.x * sp; vz = -toward.z * sp; }
        brain.speed = sp;
        brain.alert = 0.55;
        brain.yaw = Math.atan2(toward.x, toward.z);
      }
      break;
    }
    case 'stalk':
    case 'strike':
    case 'hunt': {
      // alvo: jogador detectado, ou origem do som que atraiu o predador
      const target = pl && dPlayer < huntR * 1.3 ? pl
        : (brain.panicX != null ? { x: brain.panicX, z: brain.panicZ } : pl);
      if (target) {
        const toward = norm(target.x - brain.x, target.z - brain.z);
        const huntSp = (P.huntSpeed ?? P.baseSpeed * 1.6) * speedMul;
        // stalk = aproximação lenta e legível (telegrafia); strike = bote.
        // CERCAR: no stalk longe o predador orbita (tangencial por seed —
        // matilha cerca de ângulos diferentes); perto, fecha reto p/ o bote.
        const sp = brain.state === 'stalk' ? huntSp * 0.75
          : brain.state === 'strike' ? huntSp * 1.6 : huntSp;
        const circle = brain.state === 'stalk' && dPlayer > 9
          ? (brain.seed % 2 < 1 ? 0.62 : -0.62) : 0;
        vx = (toward.x - toward.z * circle) * sp;
        vz = (toward.z + toward.x * circle) * sp;
        const vl = len2(vx, vz) || 1;
        vx = vx / vl * sp; vz = vz / vl * sp;
        brain.speed = sp;
        brain.alert = brain.state === 'stalk'
          ? clamp(0.45 + brain.telegraphT / Math.max(0.01, P.telegraph ?? 0.9) * 0.4, 0, 0.9)
          : clamp(1 - dPlayer / (huntR + 0.01), 0.5, 1);
        brain.yaw = Math.atan2(toward.x, toward.z);
        // contato só no bote (ou hunt legado), com cooldown entre mordidas
        if (dPlayer < 2.2 && P.predator && brain.state !== 'stalk' && brain.strikeCd <= 0) {
          brain.predatorContact = 1;
          brain.strikeCd = 1.1;
        }
        if (P.ringPatrol) {
          // tubarão persegue DENTRO do anel marítimo — nunca congela nem
          // entra na arena: integra rumo ao alvo e re-projeta no anel.
          brain.x += vx * dt; brain.z += vz * dt;
          const rr = Math.hypot(brain.x, brain.z) || 1;
          brain.r = clamp(rr, brain.ringMin, brain.ringMax);
          brain.angle = Math.atan2(brain.z, brain.x);
          brain.x = Math.cos(brain.angle) * brain.r;
          brain.z = Math.sin(brain.angle) * brain.r;
        }
      }
      break;
    }
    case 'surface': {
      enter(brain, 'wander', t);
      break;
    }
    case 'flock': {
      // gaivotas: órbita + flee se perto
      if ((dPlayer < fearR || brain.panic > 0.4) && pl && brain.lod !== 'far') {
        const origin = brain.panic > 0.25 && brain.panicX != null ? { x: brain.panicX, z: brain.panicZ } : pl;
        const away = norm(brain.x - origin.x, brain.z - origin.z);
        brain.x += away.x * P.fleeSpeed * speedMul * dt * 8;
        brain.z += away.z * P.fleeSpeed * speedMul * dt * 8;
        brain.alert = 0.7;
        brain.speed = P.fleeSpeed * speedMul;
      } else {
        brain.angle += dt * (P.baseSpeed + agit * 0.12) * brain.dir;
        brain.x = brain.homeX + Math.cos(brain.angle) * (brain.homeR || 12);
        brain.z = brain.homeZ + Math.sin(brain.angle) * (brain.homeR || 12);
        brain.yaw = brain.angle + (brain.dir > 0 ? -Math.PI / 2 : Math.PI / 2);
        brain.speed = P.baseSpeed * speedMul;
      }
      break;
    }
    case 'swarm': {
      const drift = P.baseSpeed * speedMul;
      vx = Math.sin(t * 0.55 + brain.seed) * drift;
      vz = Math.cos(t * 0.41 + brain.seed * 1.3) * drift;
      if ((dPlayer < fearR || brain.panic > 0.35) && (pl || brain.panicX != null)) {
        const origin = brain.panic > 0.25 && brain.panicX != null ? { x: brain.panicX, z: brain.panicZ } : pl;
        const away = norm(brain.x - origin.x, brain.z - origin.z);
        vx += away.x * P.fleeSpeed * 0.6;
        vz += away.z * P.fleeSpeed * 0.6;
        brain.alert = 0.6;
        if (brain.dispersion < 0.1) brain.dispersion = 1; // burst
      }
      // P1 attractors (poça, corpse)
      const att = attractorForce(brain, ctx);
      vx += att.x * P.baseSpeed * 0.8;
      vz += att.z * P.baseSpeed * 0.8;
      vx += (brain.homeX - brain.x) * P.homePull * 0.15;
      vz += (brain.homeZ - brain.z) * P.homePull * 0.15;
      brain.speed = len2(vx, vz);
      // micro-boids leaders (opcional)
      if (ctx.microBoids && brain.lod === 'full') {
        stepLeaders(brain, dt, t);
      }
      break;
    }
    default:
      enter(brain, 'wander', t);
  }

  // MIGRAÇÃO p/ dentro do ring: viaja ao alvo à velocidade própria
  // (flee×1,25; predador em wander usa huntSpeed). Não atropela fuga do
  // jogador próximo nem stalk/strike — nesses casos o estado manda e a
  // migração retoma depois. Bandas (flock): o centro da órbita migra.
  if (brain.migrateX != null && !P.ringPatrol) {
    const mdx = brain.migrateX - brain.x, mdz = brain.migrateZ - brain.z;
    const md = len2(mdx, mdz);
    if (md <= Math.max(6, brain.homeR * 0.7)) {
      brain.migrateX = null; brain.migrateZ = null;
      if (brain.state === 'wander') pickWanderTarget(brain, t);
    } else if (brain.state === 'flock') {
      const step = Math.min(md, 7 * dt);
      brain.homeX += (mdx / md) * step;
      brain.homeZ += (mdz / md) * step;
    } else if (!['stalk', 'strike', 'investigate'].includes(brain.state)
        && dPlayer > Math.max(effectiveFear * 1.2, 12)) {
      const sp = (P.role === 'predator' ? (P.huntSpeed ?? P.baseSpeed * 1.6)
        : P.fleeSpeed) * 1.25 * speedMul;
      vx = (mdx / md) * sp; vz = (mdz / md) * sp;
      brain.speed = sp;
      if (brain.state === 'idle') enter(brain, 'wander', t);
    }
  }

  if (!P.ringPatrol && brain.state !== 'flock') {
    brain.x += vx * dt;
    brain.z += vz * dt;
    if (Math.abs(vx) + Math.abs(vz) > 1e-4) {
      let yaw = Math.atan2(vx, vz);
      if (P.sideways) yaw += Math.PI / 2;
      let dy = yaw - brain.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      brain.yaw += dy * Math.min(1, dt * 8);
    }
    const hx = brain.x - brain.homeX, hz = brain.z - brain.homeZ;
    const hd = len2(hx, hz);
    // pânico (tiro/anel/hazard) pode sair do homeR — fuga direcionada real;
    // sem pânico, o clamp mantém o animal no território.
    const homeLimit = brain.homeR * (brain.panic > 0.3 ? 2.4 : 1.15);
    // migrando: sem clamp — o animal VIAJA ao novo lar (antes o clamp
    // teleportava/arrastava o bicho atrás do lar que se movia 2%/tick)
    if (brain.migrateX == null && hd > homeLimit) {
      const n = norm(hx, hz);
      brain.x = brain.homeX + n.x * homeLimit;
      brain.z = brain.homeZ + n.z * homeLimit;
    }
  }

  if (P.aquatic) {
    brain.nextDive -= dt;
    if (brain.nextDive <= 0) {
      brain.submerged = brain.submerged > 0 ? 0 : 2.4 + n2(t, brain.seed, 1) * 1.5;
      brain.nextDive = (10 + n2(t, brain.x, brain.z) * 12) / (1 + agit * 1.5);
    }
    if (brain.submerged > 0) brain.submerged -= dt;
    brain.yOffset = brain.submerged > 0 ? (P.ringPatrol ? -0.4 : -0.22) : (P.ringPatrol ? 0.12 : 0.05);
    if (P.ringPatrol) brain.yOffset += Math.sin(t * 0.4 + brain.seed) * 0.35;
  } else if (P.airborne) {
    brain.yOffset = 0;
  } else {
    brain.yOffset = brain.speed > 0.2 ? Math.abs(Math.sin(t * (10 + brain.speed))) * 0.03 : 0;
  }

  return brain;
}

/** 3–5 leaders com separation leve (espaço local do swarm). */
function stepLeaders(brain, dt, t) {
  if (!brain.leaders) {
    const n = 3 + (Math.floor(brain.seed) % 3);
    brain.leaders = Array.from({ length: n }, (_, i) => ({
      x: Math.cos(i * 2.1 + brain.seed) * 1.2,
      z: Math.sin(i * 2.1 + brain.seed) * 1.2,
      vx: 0, vz: 0,
      phase: i * 1.7,
    }));
  }
  const sepR = 0.85;
  for (let i = 0; i < brain.leaders.length; i++) {
    const L = brain.leaders[i];
    let sx = 0, sz = 0;
    for (let j = 0; j < brain.leaders.length; j++) {
      if (i === j) continue;
      const O = brain.leaders[j];
      const dx = L.x - O.x, dz = L.z - O.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < sepR) {
        sx += (dx / d) * (sepR - d);
        sz += (dz / d) * (sepR - d);
      }
    }
    L.vx = Math.sin(t * 1.3 + L.phase) * 0.8 + sx * 2;
    L.vz = Math.cos(t * 1.1 + L.phase) * 0.8 + sz * 2;
    L.x = clamp(L.x + L.vx * dt, -2.5, 2.5);
    L.z = clamp(L.z + L.vz * dt, -2.5, 2.5);
  }
}

/**
 * Propaga group-flee: qualquer brain em `flee` com alert alto eleva vizinhos
 * da mesma espécie (ou groupFlee) dentro de radius.
 */
export function propagateGroupFlee(brains, radius = 18) {
  if (!brains?.length) return;
  const sources = brains.filter((b) => b.alive
    && (b.state === 'flee' || b.panic > 0.5 || b.signal != null)
    && (b.profile.groupFlee || b.species === 'rat' || b.profile.role === 'dedo-duro'));
  if (!sources.length) return;
  for (const dst of brains) {
    if (!dst.alive) continue;
    for (const src of sources) {
      if (src === dst) continue;
      // alarme cruza espécies entre dedo-duro/presa/carniceiro/territorial:
      // rato denuncia, gafanhoto explode, cão late — o bairro inteiro sabe.
      const crossOk = dst.species === src.species
        || ['dedo-duro', 'prey', 'scavenger', 'territorial'].includes(dst.profile.role);
      if (!crossOk) continue;
      const d = Math.hypot(dst.x - src.x, dst.z - src.z);
      if (d >= radius) continue;
      dst.groupAlert = Math.max(dst.groupAlert, Math.max(src.alert, 0.6) * (1 - d / radius));
      if (src.panicX != null && dst.panic < 0.4) {
        dst.panic = Math.max(dst.panic, 0.45 * (1 - d / radius));
        dst.panicX = src.panicX; dst.panicZ = src.panicZ;
      }
    }
  }
}

/**
 * Contexto canônico do cérebro (sim, visual e futura sala online usam o
 * MESMO formato): jogador com postura/ruído/cobertura, anel, hazards e
 * estímulos do tick. Orçamento: O(animais × (estímulos+hazards)) por tick.
 */
export function createFaunaContext(overrides = {}) {
  const player = overrides.player ?? null;
  return {
    player,
    playerX: player?.x ?? overrides.playerX ?? null,
    playerZ: player?.z ?? overrides.playerZ ?? null,
    agitation: overrides.agitation ?? 0,
    camX: overrides.camX ?? null, camZ: overrides.camZ ?? null,
    ring: overrides.ring ?? null,
    dangers: overrides.dangers ?? [],
    stimuli: overrides.stimuli ?? [],
    attractors: overrides.attractors ?? [],
    microBoids: overrides.microBoids ?? true,
  };
}
export const faunaContext = createFaunaContext;

/** Snapshot serializável do brain p/ net / debug. */
export function brainSnapshot(brain) {
  return {
    id: brain.id, species: brain.species, role: brain.profile.role,
    state: brain.state,
    x: brain.x, z: brain.z, yaw: brain.yaw, alert: brain.alert,
    alive: brain.alive, lod: brain.lod, dispersion: brain.dispersion,
    predatorContact: brain.predatorContact || 0,
    panic: brain.panic, telegraphT: brain.telegraphT,
    signal: brain.signal ? { ...brain.signal } : null,
  };
}
