// Khaaos Run — FAUNA DE GAMEPLAY autoritativa (paridade online/offline).
// =============================================================================
// SSOT pura e headless (zero THREE, zero Math.random) da fauna que JOGA:
// dedo-duro que denuncia, predador que telegrafa e morde, presa caçável que
// vira carne. A sim offline (sim3d) e a sala autoritativa online (room3d)
// consomem ESTA fonte — nenhuma segunda cópia da regra (mesmo padrão da
// extração por drones, extraction3d.js).
//
// Antes desta frente a fauna de gameplay só existia offline: online cada
// cliente rodava cérebros visuais locais (fauna3d) sem autoridade — o rato
// de um jogador não era o rato do outro, ninguém era denunciado de verdade
// e o jacaré não mordia ninguém. Agora a sala é a autoridade: spawn
// determinístico pela seed (stream dedicado `:fauna`, sem deslocar o RNG da
// partida), cérebro por função (faunaAI3d) reagindo ao humano vivo mais
// próximo, estímulos de tiro/explosão/ferimento, caça por bala e snapshot
// serializável que o cliente só interpola e amarra nos meshes existentes
// (bind/sync do fauna3d — nenhum mesh novo, Low intacto).
//
// Paridade por construção: mesma seed + mesmo mundo ⇒ mesmos animais (id,
// espécie, posição, vida) na sim e na sala; mesmos passos (dt, alvos,
// estímulos) ⇒ mesma trajetória. A sala roda a 20 Hz e a sim a 30 Hz, então
// a trajetória online não é lockstep com a offline — a autoridade é a sala
// e o cliente interpola o snapshot (como atores/granadas).
import { SeededRng } from '../shared/rng.js';
import {
  createBrain, propagateGroupFlee, SPECIES_AI, createFaunaContext, ringAgitation,
} from './faunaAI3d.js';
import { ANIMAL_MEAT, huntSpeciesForScenario } from './hunger3d.js';
import { arenaRingStartFor } from './safeZone.js';
import { floraCoverAt } from './naturePlan.js';
import { audibleRangeFor } from './combat3d.js';

/** Raio (m) em que um rival ouve a denúncia do dedo-duro / vê a caça. */
export const FAUNA_SIGNAL_HEAR_M = 140;

/**
 * Estado da fauna de uma partida. `world` é o layout determinístico do
 * mundo (botSpawns/lootSpots) — sim e sala derivam o MESMO layout da seed,
 * logo o spawn é idêntico nos dois lados.
 */
export function createFaunaState({ seed, scenarioId, world } = {}) {
  return {
    animals: spawnGameAnimals({ seed, scenarioId, world }),
    stimuli: [],
    signalCd: 0,      // anti-spam global do sinal dedo-duro (s)
    stimulusSeq: 0,   // sequência monotônica dos estímulos (dedupe no cérebro)
    elapsed: 0,       // relógio da fauna (s) — tempo determinístico dos cérebros
  };
}

/**
 * Animais de caça com brain de AI. RNG DEDICADO (`:fauna`): não consome o
 * stream da sim nem o da sala — o determinismo das partidas existentes
 * (loot, spread, IA dos bots) permanece bit a bit.
 */
export function spawnGameAnimals({ seed, scenarioId, world } = {}) {
  const speciesList = huntSpeciesForScenario(scenarioId);
  const spots = world?.botSpawns?.length
    ? world.botSpawns
    : (world?.lootSpots ?? []).map((s) => ({ x: s.x, z: s.z }));
  const faunaRng = new SeededRng(`${seed}:fauna`);
  const animals = [];
  let n = 0;
  // Contagens até o limite do bind caça↔visual no Low (density .75,
  // vitrine não bindável) — veredito Lucas 2026-12-19 "quase não vi
  // animais no ring": eram 3–9 animais de gameplay por mundo, agrupados.
  const COUNTS = {
    CIGKV: { rat: 7, locust: 4 },
    Barburhen: { rat: 8, jackal: 3, dog: 2 },
    Priadus: { croc: 3, jackal: 2 },
    Ckesalth: { scorpion: 5, locust: 4 },
    Arukheea: { crab: 6 },
  };
  for (const species of speciesList) {
    const def = ANIMAL_MEAT[species];
    const profile = SPECIES_AI[species];
    if (!def || !profile?.huntable) continue;
    const count = COUNTS[scenarioId]?.[species] ?? 4;
    for (let i = 0; i < count; i++) {
      // stride 7 (coprimo com 16 botSpawns): espalha pelos 16 pontos em
      // vez de agrupar em 2 (fórmula antiga (n*5+i*3) caía sempre nos
      // mesmos spots leste/oeste ~130 m do centro)
      const spot = spots[(n * 7 + 3) % Math.max(1, spots.length)] ?? { x: 0, z: 0 };
      const jx = (faunaRng.next() - 0.5) * 14;
      const jz = (faunaRng.next() - 0.5) * 14;
      const x = spot.x + jx, z = spot.z + jz;
      const id = `game-${species}-${n}`;
      const brain = createBrain(species, {
        id, x, z, homeX: x, homeZ: z,
        homeR: species === 'croc' ? 22 : species === 'locust' ? 28
          : (species === 'jackal' || species === 'dog') ? 30 : 16,
        seed: faunaRng.next() * 10000,
      });
      animals.push({
        id, species, x, y: 0, z,
        life: def.hp, maxLife: def.hp, alive: true,
        r: species === 'croc' ? 0.9 : species === 'locust' ? 0.6
          : (species === 'jackal' || species === 'dog') ? 0.55 : 0.35,
        brain,
        // swarm visual: membros restantes (locust)
        swarmMembers: species === 'locust' ? 8 : 1,
      });
      n++;
    }
  }
  return animals;
}

/** Enfileira estímulo p/ a fauna (tiro/explosão/impacto/ferimento). */
export function queueFaunaStimulus(state, stimulus) {
  if (!state || !stimulus || stimulus.x == null || stimulus.z == null) return;
  state.stimuli.push({ ...stimulus, at: ++state.stimulusSeq });
  if (state.stimuli.length > 24) state.stimuli.splice(0, state.stimuli.length - 24);
}

/**
 * Tiro/explosão viram estímulo sonoro (raio = alcance audível real da arma;
 * silenciador encurta). Mesma regra que a sim aplicava no emit — agora a
 * sala chama a mesma função no #fire/#detonate autoritativos.
 */
export function queueFaunaSoundStimulus(state, type, payload = {}) {
  if ((type !== 'shot' && type !== 'explosion') || payload.x == null || payload.z == null) return;
  queueFaunaStimulus(state, {
    kind: type, x: payload.x, z: payload.z,
    radius: type === 'explosion' ? 150
      : audibleRangeFor(payload.weapon, !!payload.silenced),
    strength: type === 'explosion' ? 1 : 0.9,
    silenced: !!payload.silenced,
  });
}

/**
 * Perfil de percepção de um ator: postura + ruído + cobertura de flora
 * (prefixo Low). Aceita o ator da sim (abilityState.activeTicks) e o da
 * sala (abilityState.activeT) — mesma leitura nos dois lados.
 */
export function actorFaunaProfile(actor, floraCover = null) {
  if (!actor?.alive) return null;
  const posture = actor.prone ? 'prone' : actor.crouching ? 'crouch' : 'stand';
  const noise = actor.sprinting ? 1.55 : actor.sliding ? 1.3 : actor.moving ? 1 : 0.55;
  const cover = floraCoverAt(floraCover, actor.x, actor.z, { posture, noise });
  const st = actor.abilityState;
  const concealmentAbility = st?.effect === 'concealment'
    && ((st.activeTicks ?? 0) > 0 || (st.activeT ?? 0) > 0) ? 0.6 : 0;
  return {
    id: actor.id, x: actor.x, z: actor.z, posture, noise,
    concealment: Math.min(1, cover + concealmentAbility),
    floraCover: cover,
  };
}

/** Hazards posicionais que a fauna evita (granada em voo). */
export function faunaDangers(grenades = []) {
  const list = [];
  for (const g of grenades ?? []) {
    if (g?.active !== false && g.x != null) {
      list.push({ x: g.x, z: g.z, radius: 14, strength: 0.7 });
    }
  }
  return list;
}

/** Attractors: carne no chão puxa swarms; água fraca no centro (Barburhen/Priadus). */
export function faunaAttractors(loot = [], scenarioId = null, ring = null) {
  const list = [];
  for (const it of loot ?? []) {
    if (!it.active) continue;
    if (it.kind === 'consumable' && (it.consumableId === 'food' || it.id_consumable === 'food' || String(it.id).startsWith('meat-'))) {
      list.push({ x: it.x, z: it.z, strength: 1.2, radius: 18 });
    }
  }
  if (scenarioId === 'Barburhen' || scenarioId === 'Priadus') {
    list.push({ x: ring?.x ?? 0, z: ring?.z ?? 0, strength: 0.35, radius: 40 });
  }
  return list;
}

/**
 * Avança a fauna um tick e devolve os eventos do tick (o chamador roteia:
 * sim emite p/ o jogador; sala emite p/ o denunciado + rivais no raio):
 *   { type:'faunaSignal', id, species, x, z, targetX, targetZ, targetId, ... }
 *   { type:'predatorTelegraph', id, species, x, z, targetId }
 *   { type:'predatorFear', id, species, fear, x, z, targetId }
 *   { type:'predatorDamage', id, species, damage, x, z, targetId } — o
 *     chamador aplica no funil de dano dele (#hurtPlayer / #damage).
 *
 * `targets` = perfis (actorFaunaProfile) dos humanos vivos em campo; cada
 * animal percebe o MAIS PRÓXIMO (offline: o jogador; online: o humano mais
 * perto — bots não denunciam nem são mordidos, paridade com a sim, onde a
 * fauna só reage ao jogador). `groundY(x,z)` assenta o animal no relevo.
 */
export function stepFauna(state, dt, {
  scenarioId = 'CIGKV', ring = null, targets = [],
  dangers = [], attractors = [], groundY = null,
} = {}) {
  const events = [];
  if (!state?.animals?.length) {
    if (state) state.stimuli.length = 0;
    return events;
  }
  state.elapsed += dt;
  const t = state.elapsed;
  // agitação normalizada pelo anel inicial DO MUNDO (380 nos 5×)
  const agitation = ringAgitation(ring?.radius, arenaRingStartFor(scenarioId));
  const stimuli = state.stimuli.splice(0, state.stimuli.length);
  if (state.signalCd > 0) state.signalCd = Math.max(0, state.signalCd - dt);
  const profiles = (targets ?? []).filter(Boolean);
  const brains = [];
  for (const ga of state.animals) {
    if (!ga.alive || !ga.brain) continue;
    // humano vivo mais próximo é quem este animal percebe/denuncia/morde
    let target = null, targetD = Infinity;
    for (const p of profiles) {
      const d = Math.hypot(ga.x - p.x, ga.z - p.z);
      if (d < targetD) { targetD = d; target = p; }
    }
    const ctx = createFaunaContext({
      player: target,
      agitation,
      camX: target?.x, camZ: target?.z,
      ring: ring ? { x: ring.x, z: ring.z, radius: ring.radius } : null,
      dangers,
      stimuli,
      attractors,
      microBoids: true,
    });
    ga.brain.alive = true;
    ga.brain.step(dt, t, ctx);
    ga.x = ga.brain.x;
    ga.z = ga.brain.z;
    ga.y = groundY ? groundY(ga.x, ga.z) : (ga.y ?? 0);
    ga.yaw = ga.brain.yaw;
    ga.yOffset = ga.brain.yOffset || 0;
    ga.state = ga.brain.state;
    ga.alert = ga.brain.alert;
    ga.panic = ga.brain.panic;
    brains.push(ga.brain);
    // dedo-duro denuncia: sinal vira evento com anti-spam global
    if (ga.brain.signal) {
      if (state.signalCd <= 0) {
        events.push({
          type: 'faunaSignal', ...ga.brain.signal,
          id: ga.id, targetId: target?.id ?? null,
        });
        state.signalCd = 4;
      }
      ga.brain.signal = null;
    }
    // predador telegrafa antes do bote (justiça: dá tempo de reagir)
    if (ga.brain.state === 'stalk' && ga.brain.telegraphT > 0 && (ga._telegraphCd ?? 0) <= 0) {
      events.push({
        type: 'predatorTelegraph', id: ga.id, species: ga.species,
        x: ga.x, z: ga.z, targetId: target?.id ?? null,
      });
      ga._telegraphCd = 3;
    }
    if ((ga._telegraphCd ?? 0) > 0) ga._telegraphCd -= dt;
    // predador: mordida por contato (biteDamage, canídeos de Barburhen) ou
    // micro-dano contínuo legado (predatorDamage×dt, jacaré) + fear
    if (ga.brain.predatorContact && target && ga.brain.profile.predator) {
      const dmg = ga.brain.profile.biteDamage
        ?? (ga.brain.profile.predatorDamage ?? 0) * dt;
      if (dmg > 0) {
        events.push({
          type: 'predatorDamage', id: ga.id, species: ga.species,
          damage: dmg, x: ga.x, z: ga.z, targetId: target.id,
        });
      }
      if ((ga._fearCd ?? 0) <= 0) {
        events.push({
          type: 'predatorFear', id: ga.id, species: ga.species,
          fear: ga.brain.profile.predatorFear ?? 0.4,
          x: ga.x, z: ga.z, targetId: target.id,
        });
        ga._fearCd = 1.2;
      }
    }
    if ((ga._fearCd ?? 0) > 0) ga._fearCd -= dt;
  }
  propagateGroupFlee(brains, 16);
  return events;
}

/**
 * Dano num animal de caça (bala). Devolve { events, meat } — meat é o item
 * de loot consumível que o chamador põe no chão (null se sobreviveu).
 * `owner` = ator que atirou (origem do pânico) ou null.
 */
export function damageGameAnimal(state, animal, dmg, owner = null, groundY = null) {
  const events = [];
  if (!animal?.alive) return { events, meat: null };
  animal.life -= dmg;
  // ferido espanta (presa foge, predador vira p/ o agressor) e o bairro
  // inteiro ouve: estímulo de ferimento na posição do animal.
  queueFaunaStimulus(state, { kind: 'wound', x: animal.x, z: animal.z, radius: 30, strength: 1 });
  if (animal.brain && animal.life > 0) {
    animal.brain.panic = 1;
    if (owner) { animal.brain.panicX = owner.x; animal.brain.panicZ = owner.z; }
  }
  events.push({
    type: 'animalHit', id: animal.id, species: animal.species,
    life: Math.max(0, animal.life), owner: owner?.id ?? null,
  });
  // locust swarm: cada hit reduz membros visuais
  if (animal.species === 'locust' && animal.swarmMembers > 1) {
    animal.swarmMembers = Math.max(0, animal.swarmMembers - 1);
    events.push({ type: 'swarmShrink', id: animal.id, members: animal.swarmMembers });
  }
  if (animal.life > 0) return { events, meat: null };
  animal.alive = false;
  if (animal.brain) animal.brain.alive = false;
  const def = ANIMAL_MEAT[animal.species] ?? { food: 1, label: 'Carne' };
  const meat = {
    id: `meat-${animal.id}`,
    kind: 'consumable',
    consumableId: 'food',
    amount: def.food,
    name: def.label,
    x: animal.x,
    y: (groundY ? groundY(animal.x, animal.z) : (animal.y ?? 0)) + 0.4,
    z: animal.z,
    active: true,
  };
  events.push({
    type: 'animalKill', id: animal.id, species: animal.species,
    food: def.food, label: def.label,
    x: animal.x, z: animal.z, owner: owner?.id ?? null,
  });
  return { events, meat };
}

/**
 * Interseção esférica bala×animal (mesma fórmula da sim): segmento
 * (ox,oy,oz)+t·(dx,dy,dz), t∈[0,len]. Devolve { animal, t } ou null.
 */
export function rayAnimalHit(animals, ox, oy, oz, dx, dy, dz, len) {
  let hit = null, hitT = Infinity;
  for (const ga of animals ?? []) {
    if (!ga.alive) continue;
    const hx = ga.x - ox, hy = (ga.y + 0.3) - oy, hz = ga.z - oz;
    const proj = hx * dx + hy * dy + hz * dz;
    if (proj < 0 || proj > len) continue;
    const cx = ox + dx * proj, cy = oy + dy * proj, cz = oz + dz * proj;
    const dist = Math.hypot(ga.x - cx, (ga.y + 0.3) - cy, ga.z - cz);
    if (dist <= (ga.r ?? 0.4) && proj < hitT) {
      hitT = proj;
      hit = ga;
    }
  }
  return hit ? { animal: hit, t: hitT } : null;
}

const r2 = (v) => Math.round((v ?? 0) * 100) / 100;

/**
 * Snapshot serializável da fauna p/ a rede (≤13 animais, campos mínimos p/
 * bind/sync/interpolação do cliente — sem brain, sem duplicar regra).
 * Mortos viajam com alive:false p/ o mesh sumir em todos os clientes.
 */
export function faunaSnapshot(state) {
  if (!state?.animals) return [];
  return state.animals.map((ga) => ({
    id: ga.id, species: ga.species,
    x: r2(ga.x), y: r2(ga.y), z: r2(ga.z),
    yaw: r2(ga.yaw ?? ga.brain?.yaw ?? 0),
    yOffset: r2(ga.yOffset ?? 0),
    state: ga.state ?? ga.brain?.state ?? 'wander',
    alert: r2(ga.alert ?? ga.brain?.alert ?? 0),
    speed: r2(ga.brain?.speed ?? 0),
    life: Math.max(0, Math.round(ga.life)),
    alive: !!ga.alive,
    swarmMembers: ga.swarmMembers ?? 1,
  }));
}
