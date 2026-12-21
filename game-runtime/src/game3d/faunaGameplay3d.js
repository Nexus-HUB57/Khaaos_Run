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
  const faunaRng = new SeededRng(`${seed}:fauna`);
  const animals = [];
  let n = 0;
  // ENCONTRO NA TELA (veredito Lucas 2026-12-20 20:50: "Fauna ausente",
  // depois de #622/#620/#616/#627): a causa medida NÃO era contagem nem
  // presença no anel — era ONDE o animal de gameplay nascia. O spawn era
  // o anel de botSpawns (134–322 m do centro, metade no setor oposto ao
  // desembarque): 200–650 m do jogador, vários FORA do anel inicial de
  // 380 m. E o bind caça↔visual amarra TODOS os meshes não-vitrine
  // nesses animais — o plano visual que punha 60% da fauna no corredor
  // desembarque→centro era anulado pelo sync teleportando o mesh p/ o
  // botSpawn. Sobrava só a vitrine (rato/inseto pequeno) no primeiro
  // quadro e minutos 2–4 com ZERO animal reconhecível na tela retrato
  // (sonda seed 555/CIGKV-3D-01, rota spawn→centro a 5 m/s).
  // Correção: estações de encontro determinísticas — corredor
  // desembarque→centro (encontro nos primeiros minutos, espécie a
  // espécie: presa cedo, predador no meio/caminho do centro), miolo do
  // anel (ring final) e setores laterais (exploração/online). Mesma
  // SSOT sim↔sala: mesmo layout ⇒ mesmo spawn nos dois lados.
  const spawn = world?.playerSpawn ?? { x: 0, z: 335 };
  const spawnDist = Math.hypot(spawn.x, spawn.z) || 335;
  const ux = -spawn.x / spawnDist, uz = -spawn.z / spawnDist; // rumo ao centro
  const vx = -uz, vz = ux;                                    // lateral
  const colliders = world?.placementColliders ?? world?.colliders ?? [];
  const freeAt = (x, z) => !colliders.some((c) =>
    x > c.minX - 2 && x < c.maxX + 2 && z > c.minZ - 2 && z < c.maxZ + 2);
  // [along m a partir do desembarque, lateral m] — além do corredor, o
  // along vira fração do caminho (miolo) e os últimos são setores.
  const STATIONS = [
    [48, -9], [78, 12], [115, -16], [155, 18], [195, -20],
    [-70, 24], [-45, -28], // along negativo = metros ANTES do centro
    [95, -26], [175, 8], [-95, -14],
  ];
  const SECTORS = [[70, 130], [-70, 150], [140, 110], [-140, 95]];
  // permutação por stride: mesmo mundo com poucas espécies (Priadus 5)
  // ganha corredor + miolo, e predador (último na lista) não cai só em
  // setor distante — n=0..12 cobre as 13 estações sem repetir.
  const stationFor = (nIdx) => {
    const idx = (nIdx * 5) % 13;
    // 2026-12-21: ate 20 animais/mundo — segundo ciclo desloca a estacao
    // (nenhum par nasce agrupado a <8 m)
    const cycle = Math.floor(nIdx / 13);
    let bx, bz;
    if (idx < STATIONS.length) {
      const [alongRaw, lateral] = STATIONS[idx];
      const along = alongRaw < 0
        ? Math.max(40, spawnDist + alongRaw)
        : Math.min(alongRaw, spawnDist - 35);
      bx = spawn.x + ux * (along + cycle * 26) + vx * (lateral + cycle * 30);
      bz = spawn.z + uz * (along + cycle * 26) + vz * (lateral + cycle * 30);
    } else {
      const [deg, r] = SECTORS[(idx - STATIONS.length) % SECTORS.length];
      const a = Math.atan2(spawn.z, spawn.x) + deg * Math.PI / 180;
      bx = Math.cos(a) * (r + cycle * 34); bz = Math.sin(a) * (r + cycle * 34);
    }
    // jitter determinístico + desvio de collider (lateral/along): animal
    // não nasce dentro de estrutura nem na praça central (r < 50)
    const jx = (faunaRng.next() - 0.5) * 10;
    const jz = (faunaRng.next() - 0.5) * 10;
    for (const [da, dl] of [[0, 0], [0, 9], [0, -9], [10, 0], [-10, 0], [0, 18], [0, -18], [18, 12], [-18, -12], [24, -20], [-24, 20], [0, 30], [30, 0]]) {
      const x = bx + jx + ux * da + vx * dl;
      const z = bz + jz + uz * da + vz * dl;
      if (Math.hypot(x, z) < 50) continue;
      if (animals.some((a) => Math.hypot(a.x - x, a.z - z) < 9)) continue;
      if (freeAt(x, z)) return { x, z };
    }
    return { x: bx + jx, z: bz + jz };
  };
  // Contagens até o limite do bind caça↔visual no Low (density .75,
  // vitrine não bindável) — veredito Lucas 2026-12-19 "quase não vi
  // animais no ring": eram 3–9 animais de gameplay por mundo, agrupados.
  // ATINGIVEL (Lucas 2026-12-21): contagem = total visual no Low
  // (density .75) — todo animal terrestre que o jogador ve no celular
  // e de gameplay, sofre dano e pode ser afugentado; vitrine incluida
  // (bind amarra vitrine primeiro). Antes sobravam 3-5 fakes visuais
  // por mundo: atirar neles nao fazia nada.
  const COUNTS = {
    CIGKV: { rat: 10, locust: 5 },
    Barburhen: { rat: 12, jackal: 5, dog: 3 },
    Priadus: { croc: 5, jackal: 4 },
    Ckesalth: { scorpion: 7, locust: 5 },
    Arukheea: { crab: 8 },
  };
  for (const species of speciesList) {
    const def = ANIMAL_MEAT[species];
    const profile = SPECIES_AI[species];
    if (!def || !profile?.huntable) continue;
    const count = COUNTS[scenarioId]?.[species] ?? 4;
    for (let i = 0; i < count; i++) {
      const { x, z } = stationFor(n);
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
        // raio/altura do hit pelo tamanho REAL reconstruido (2026-12-21)
        r: species === 'croc' ? 0.95 : species === 'locust' ? 0.6
          : species === 'dog' ? 0.62 : species === 'jackal' ? 0.55
          : species === 'rat' ? 0.34 : species === 'crab' ? 0.3 : 0.22,
        hitY: species === 'dog' ? 0.45 : species === 'jackal' ? 0.38
          : species === 'croc' ? 0.25 : species === 'rat' ? 0.12 : 0.1,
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
    if (ga.brain.predatorContact && target && (ga.brain.profile.predator || ga.brain.profile.defensive)) {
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
  animal.wounded = animal.life > 0 && animal.life < (animal.maxLife ?? animal.life);
  // FERIDO = AFUGENTAVEL (Lucas 2026-12-21), instinto por especie:
  // presa/dedo-duro foge na hora; predador levemente ferido fica mais
  // perigoso (cerca o agressor), gravemente ferido (<40%) recua e foge
  // — da p/ afugentar sem precisar matar, sem massacre facil.
  queueFaunaStimulus(state, { kind: 'wound', x: animal.x, z: animal.z, radius: 30, strength: 1 });
  if (animal.brain && animal.life > 0) {
    const frac = animal.life / (animal.maxLife || animal.life);
    const predator = !!animal.brain.profile?.predator;
    if (predator && frac >= .4) {
      animal.brain.alert = 1;
      animal.brain.panic = Math.max(animal.brain.panic, .35);
      if (owner) { animal.brain.panicX = owner.x; animal.brain.panicZ = owner.z; }
    } else {
      animal.brain.panic = 1;
      animal.brain.alert = 1;
      if (owner) { animal.brain.panicX = owner.x; animal.brain.panicZ = owner.z; }
      if (animal.brain.profile?.states?.includes('flee')) {
        animal.brain.state = 'flee'; animal.brain.stateT = 0;
      }
    }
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
    const hx = ga.x - ox, hy = (ga.y + (ga.hitY ?? 0.3)) - oy, hz = ga.z - oz;
    const proj = hx * dx + hy * dy + hz * dz;
    if (proj < 0 || proj > len) continue;
    const cx = ox + dx * proj, cy = oy + dy * proj, cz = oz + dz * proj;
    const dist = Math.hypot(ga.x - cx, (ga.y + (ga.hitY ?? 0.3)) - cy, ga.z - cz);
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
    maxLife: Math.round(ga.maxLife ?? ga.life),
    wounded: !!ga.wounded,
    alive: !!ga.alive,
    swarmMembers: ga.swarmMembers ?? 1,
  }));
}
