// Khaaos Run — MatchRoom3D: sala autoritativa do Battle Royale 3D (CIGKV).
// Humanos + bots preenchem o ring; o servidor é a única autoridade de movimento,
// balística, zona, loot e eliminação. O cliente 3D (src/game3d) apenas envia inputs
// e interpreta snapshots — mesmo contrato "simulação headless → renderizador burro"
// da simulação local, agora com múltiplos operativos.
//
// Reutiliza os helpers de física exportados de src/game3d/sim3d.js para garantir
// que o comportamento online seja idêntico ao offline (mesmas constantes e colisões).
import { SeededRng } from '../src/shared/rng.js';
import { rollLoot, attachmentsForDrop, weaponSockets, ATTACHMENT_COMPAT } from '../src/shared/weapons.js';
import { matchCapacityFor, matchDurationSecondsFor, resolveScenario } from '../src/game3d/scenarios.js';
// Task 65 — zona no CÂNON de cada mundo (Fase 61): duração derivada do cenário, raio
// projetado da fração oficial e DPS OFICIAL por fase — paridade 1:1 com a
// sim offline (sim3d) e com o SSOT shared/worlds.ts (safeZone.js).
import { scheduleFor, phaseStateAt, centerDrift, arenaRingStartFor, isOutsideSafeZone, linearScaleFor, advanceRingElapsed, ringPaceForAlive } from '../src/game3d/safeZone.js';
import { createExtractionState, extractionTrigger, stepExtraction, inField, extractionOutcomeFor } from '../src/game3d/extraction3d.js'; // Extração por drones (Lucas 2026-12-18) — mesma SSOT da sim
// Fauna de gameplay AUTORITATIVA (dedo-duro/predador/presa): mesma SSOT pura
// da sim offline — a sala spawna pela seed, roda os cérebros por função,
// roteia denúncia/telegrafia/dano e replica no snapshot (cliente interpola).
import {
  createFaunaState, stepFauna, damageGameAnimal, rayAnimalHit, faunaSnapshot,
  queueFaunaSoundStimulus, actorFaunaProfile, faunaDangers, faunaAttractors,
  FAUNA_SIGNAL_HEAR_M,
} from '../src/game3d/faunaGameplay3d.js';
import { floraCoverSpots, floraCoverIndex } from '../src/game3d/naturePlan.js'; // cobertura de flora (prefixo Low) p/ percepção
import { ROOM_STATES } from './room.js';
import {
  WORLD, PLAYER_R, WEAPONS3D, AMMO_CAP, DROP_ENGAGEMENT,
  FRAG, GLOO, DROP_START_Y, DBNO, BOT_COMBAT, DOOR, WINDOW,
  doorHpFor, doorMeleeMultFor,
  getWorldLayout, groundHeightAt, circlePushAabb, rayAabb, rayCharacter, stepActorMovement, botSteerTarget, botWantsClimb,
  throwFragProjectile, stepFragProjectile, explosionDamage, glooCollider, glooDeployPlacement, PACKBAG_MINE,
  knockActor, reviveTargetFor, stepRevive, assignSquads, botAimError, botDamageScale,
  botCanEngage, botTargetModifiers, // Fase 9 — paraquedistas intocáveis (mesma tabela offline)
  SPAWN_PROTECTION, // Reteste 08-12 — proteção de spawn (mesma janela offline)
  windowPaneOnSegment, // Fase 31 — vão de vidro consciente (mira no vão + standoff)
  BOT_SURVIVAL, // Fase 32 — economia de sobrevivência dos bots (mesmos números)
  BOT_SIGHT_3D, bulletDamage, applyVest, applyGearProtection, soakDefense, audibleRangeFor, HEADSHOT_MULT, // Combate: mesma SSOT da sim offline
  ZEX_CHANNEL_SECONDS, ZEX_CHANNEL_CANCEL_DISTANCE, EXTRACT_XP as SIM_EXTRACT_XP,
} from '../src/game3d/sim3d.js';
// Fase 8 — habilidades autoritativas por operativo (mesma tabela da sim offline)
import { OPERATIVE_ABILITIES, getOperativeAbility } from '../src/game3d/operativeAbilities.js';
// Fase 10 — Oficiais de Classe Especial no Ring (7º/9º artigos do POJ)
import { officerDeployment, officerCombatParams, shouldWithdraw } from '../src/game3d/officers.js';
import { SPECIAL_CLASS_OFFICERS } from '../src/game3d/officers.js';
import { PATENTE_HIERARQUIA } from '../src/game3d/poj.js';
// Fase 25 — portas funcionais: geometria do vão + folha dinâmica (MESMA fonte
// da sim offline e do visual) + footprint p/ pathing de bots por portas
// Fase 26 — painéis de vidro (windowBoxCollider/windowPanelsOf) da MESMA fonte
import { doorBoxCollider, footprintHas, localPointToWorld, windowBoxCollider } from '../src/game3d/interiorsPlan.js';
// Fase 12 — anúncio autoritativo do trem do ZU (duração canônica compartilhada)
import { TRAIN_INTRO_DURATION_MS } from '../src/shared/clock.js';
// Task 53 — protocolo OFICIAL de entrada ZU: trem, portas, grace de 15 s e
// trava de combate — SSOT compartilhada entre sim offline e autoridade online.
import { ZU_TRAIN, COMBAT_UNLOCK_MS, LAST_WAGON_STOP_MS, zuTrainPhase, doorWindowOpen, wagonOfIndex, wagonSeatOfIndex, wagonStopMs, wagonJumpWindowOpen, trainRoute, safeJumpPose, platformSlotPose, combatUnlockEpoch, seedHashOf, faceCenterYaw, ZU_ACCIDENTS } from '../src/shared/zuTrain.js';
import { ZU_CONVOY, LAST_TRUCK_STOP_MS, truckOfIndex, truckSeatOfIndex, truckStopMs, truckJumpWindowOpen, convoyDoorWindowOpen, safeConvoyJumpPose, convoySlotPose, convoyEventOf, ZU_CONVOY_ACCIDENTS } from '../src/shared/zuConvoy.js'; // Comboio de caminhões (Ckesalth) — mesmo protocolo do trem, outro veículo
import { ZU_LANDING, landingRoute, LAST_CRAFT_STOP_MS, craftOfIndex, craftSeatOfIndex, craftStopMs, craftJumpWindowOpen, landingDoorWindowOpen, safeLandingJumpPose, landingSlotPose, ZU_LANDING_ACCIDENTS } from '../src/shared/zuLanding.js'; // Desembarque naval (Arukheea) — 10 lanchas × 10
import { ZU_ARMORY, armoryLootInstances, armoryActivate } from '../src/shared/zuArmory.js';
import { zuCounterplayFor, zuCounterplayWindowOpen, zuEventDamageFor } from '../src/shared/zuInterior.js'; // evento/counterplay legados consumidos pelo cliente
// Compatibilidade de replay: o orquestrador encapsula o mesmo stream de drawZuEvent(this.seed)
// antes de publicar occurrenceKind; a sala permanece autoridade única do plano.
import { createZuOccurrencePlan, eventForZuOccurrence, transitionZuOccurrence } from '../src/shared/zuOccurrenceOrchestrator.js';
// Combate (paridade): gear por nível + anexos na sala — mesmas tabelas da sim.
import { GEAR_LIMITS, GEAR_NAMES, GEAR_ARMOR_BONUS, gearFromArmor } from '../src/game3d/gear3d.js';
import { attachmentStats, ATTACHMENTS, attachmentRarityFor, mythicSkinFor, mythicStageFromKills, MYTHIC_STAGE_NAMES } from '../src/game3d/attachments3d.js';
import { PACKBAG_STARTING_AMMO, PACKBAG_ENERGETICO_RECOVERY, packbagMedicineHeal, packbagIsDefense, packbagDefensePoints, packbagDefenseNormalize, packbagDefenseChoose, packbagDefenseNextLevel, packbagDefenseOwnedMax, packbagDefenseTotal, packbagDefenseEffectiveGear } from '../src/game3d/packbagRules3d.js';
// Protocolo Sede/Fome por mundo (Lucas 2026-12-28): mesma SSOT da sim offline.
import { tickHunger, eatFood } from '../src/game3d/hunger3d.js';
import { tickThirst, drinkWater } from '../src/game3d/thirst3d.js';
import { vitalsDrainPerSecond, vitalsStabilized, hungerRecoveryMul, packbagVitalsSelect, packbagVitalsNormalize } from '../src/game3d/vitalsProtocol3d.js';
// Fase 11 — insígnias OCE jogáveis + patente no nametag (hierarquia canônica do POJ)
const OFFICER_IDS = SPECIAL_CLASS_OFFICERS.map((o) => o.id);

// Fase 18 — espelho de hazard p/ a TRANSMISSÃO: evento da sim/servidor →
// vocabulário WORLD_HAZARD { hazard, phase }. O payload autoritativo
// (submergeBelowY/sporeTopY/smokeTopY/anchors/gravityScale) segue intacto — o
// cliente materializa a MESMA regra de dano por altura com o SurvivalFX dele.
const HAZARD_SPECTATOR_MIRROR = Object.freeze({
  tsunamiStart: { hazard: 'tsunami', phase: 'start' },
  tsunamiEnd: { hazard: 'tsunami', phase: 'end' },
  sporeFogStart: { hazard: 'spore', phase: 'start' },
  sporeFogEnd: { hazard: 'spore', phase: 'end' },
  toxicSmokeStart: { hazard: 'smoke', phase: 'start' },
  toxicSmokeEnd: { hazard: 'smoke', phase: 'end' },
  gravityAnomalyStart: { hazard: 'gravity', phase: 'start' },
  gravityAnomalyEnd: { hazard: 'gravity', phase: 'end' },
  acidRain: { hazard: 'acid', phase: 'pulse' },
});

export const OPERATIVE_IDS = Object.keys(OPERATIVE_ABILITIES);
export const ABILITY_TICK_RATE = 30; // convenção de ticks no snapshot (igual à sim offline)

// Fase 11 — distribuição de patentes do efetivo bot (nametag/killfeed):
// base larga nas patências baixas, poucos generais — coerente com a hierarquia.
const BOT_PATENTES = Object.freeze([
  'Recruta', 'Soldado', 'Soldado', 'Cabo', 'Cabo', 'Sargento', 'Sargento',
  'Sargento-Mor', 'Tenente', 'Tenente', 'Capitão', 'Major', 'Coronel', 'General',
]);

// Fase 11 — rótulo de nome com patente (killfeed/feed): "Sargento ZHEERS-03".
// Oficiais OCE já carregam o callsign canônico — não recebem prefixo.
const patenteTag = (a) => (a?.patente && !a.officer ? `${a.patente} ${a.name}` : String(a?.name ?? '—'));

// Parâmetros de combate EFETIVOS dos oficiais: a tabela de elite deriva da
// canônica BOT_COMBAT (mesma curva de decaimento de dano, erro escalado) —
// calculada UMA vez no load, pura e determinística.
const OFFICER_COMBAT_EFFECTIVE = officerCombatParams(BOT_COMBAT);

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export { HEADSHOT_MULT }; // ×2,5 — SSOT combat3d via sim3d (sem segunda fonte)
export const KILL_XP = 120, KILL_XP_HEAD = 180, KILL_KRC = 15;
export const EXTRACT_XP = SIM_EXTRACT_XP;
export const BOT_SIGHT = BOT_SIGHT_3D; // 85 m — paridade com a sim offline (antes 70)

// Fase 3 — netfeel: fila de inputs (predição/reconciliação) e lag compensation.
export const INPUT_DT = 1 / 30;        // cada input cobre 1/30s (cadência do cliente)
export const MAX_INPUTS_PER_TICK = 3;  // 20Hz tick × 3 ≈ 90 inputs/s: drena rajadas sem permitir speedhack
export const INPUT_QUEUE_CAP = 60;     // teto da fila por jogador (~2s de rede degradada)
export const HISTORY_TICKS = 26;       // buffer de posições p/ rewind (~1,3s @ 20Hz)
export const LAG_COMP_MIN_MS = 30, LAG_COMP_MAX_MS = 600;
export const INTERP_DELAY_MS = 110, HALF_TICK_MS = 25; // buffer de interpolação do cliente + meia tick
// M3 — AOI fan-out: raios de interesse com HISTERESE (enter 130m / exit 165m:
// um ator não pisca dentro-fora na borda do raio) + raio maior p/ projéteis
// (tracer visível e hit é autoritativo no servidor, não depende da visão).
export const AOI_ENTER_M = 130, AOI_EXIT_M = 165, AOI_PROJECTILE_M = 180;

export class MatchRoom3D {
  constructor({ id, seed, region = 'sa-east', capacity = 16, botFill, airdrop = false, scenarioId = 'CIGKV', squad = false, isPrivate = false, inviteCode = null, onMatchEnd = null, officerPlanFn = null, aoi = false } = {}) {
    this.id = id;
    this.seed = String(seed);
    this.region = region;
    // Recompensas KRC: callback único por partida com { matchId, reason,
    // winnerId, winnerName, results } (somente humanos). O sub autenticado é
    // mantido fora do actor/snapshot e congelado no resultado interno.
    this.onMatchEnd = typeof onMatchEnd === 'function' ? onMatchEnd : null;
    // Fase 10 — plano dos Oficiais de Classe Especial: função injetada pelo
    // servidor (() => pojService.officerPlan()) consultada no INÍCIO da partida;
    // a sala não importa o POJ — permanece desacoplada e testável.
    this.officerPlanFn = typeof officerPlanFn === 'function' ? officerPlanFn : null;
    this.officerMeta = null; // { count, article, deploySeconds, elapsed }
    this.officerClaims = new Map(); // Fase 11 — insígnia OCE → client-id humano (1 por insígnia)
    // M3 — AOI fan-out (opt-in por sala): snapshot do jogador só carrega atores
    // dentro do raio de interesse (histerese enter/exit evita churn na borda) e
    // projéteis longe do observador. Bandwidth O(AOI) em vez de O(ring inteiro).
    this.aoiEnabled = !!aoi;
    this.aoiState = new Map(); // viewerId → Set(ids incluídos no snapshot anterior)
    this.matchIndex = 0;      // nº da partida nesta sala (salas são single-match hoje)
    this.matchId = null;      // "<roomId>#<matchIndex>" — chave de idempotência das recompensas
    this.matchRewarded = false;
    this.scenario = resolveScenario(scenarioId);
    this.capacity = Math.min(capacity, matchCapacityFor(this.scenario.id));
    this.botFill = Number.isFinite(botFill) ? Math.max(0, Math.min(botFill, this.capacity)) : this.capacity - 1;
    this.worldXp = (base) => Math.round(base * (this.scenario.xpMultiplier ?? 1));
    this.airdrop = !!airdrop; // Compatibilidade explícita; ingresso aéreo legado desativado por padrão.
    // Contrato do ingresso (SSOT scenarios.js): 'train' ou 'convoy' — o
    // fallback do portal foi REMOVIDO (limpeza pós-#473); contrato pino por
    // test/zu-ingress-contract.test.js. zuIngress ausente = bug de config.
    const zuIngress = this.scenario?.zuIngress;
    this.entryProtocol = this.airdrop ? 'legacy_airdrop' : zuIngress.protocol;
    this.zuIngress = { ...zuIngress, synchronized: true, startedAt: null };
    this.squad = !!squad;     // Fase 7: squads com DBNO/revive (salas privadas)
    this.isPrivate = !!isPrivate;
    this.inviteCode = inviteCode ? String(inviteCode).toUpperCase() : null;
    this.mode = '3d';
    this.is3d = true;
    this.rng = new SeededRng(`${this.seed}:room3d`);
    this.world = getWorldLayout(this.seed, this.scenario.id);
    const ringStart = arenaRingStartFor(this.scenario.id);
    this.ring = { x: 0, z: 0, radius: ringStart, target: ringStart, pulse: 0 };
    // Fase 61/Task 65 — CÂNON DO MUNDO: fases com a duração do cenário, nome,
    // raio projetado da fração oficial e DPS OFICIAL (scheduleFor/phaseStateAt) —
    // mesmo contrato da sim offline (sim3d.step).
    this.zone = scheduleFor(this.scenario.id);
    this.zoneElapsed = 0;
    this.ring.phaseName = this.zone[0]?.name ?? null;
    this.ring.dps = this.zone[0]?.dps ?? 1;
    this.humans = new Map();   // id (client-id) -> actor
    this.authenticatedUserIds = new Map(); // id -> sub verificado pelo servidor; nunca serializado em snapshots
    this.players = this.humans; // alias de compatibilidade com o matchmaking/reconexão 2D
    this.bots = [];
    this.bullets = [];
    this.grenades = [];        // Fase 4: granadas FRAG em voo
    this.walls = [];           // Fase 4: Gloo Walls ativas
    this.mines = [];           // Mina terrestre da Packbag plantada (autoritativa)
    this.nextBulletId = 1;
    this.nextThrowableId = 1;
    this.loot = [];
    this.terminals = [];
    this.events = new Map();   // humanId -> [{tick, type, ...}]
    this.tickCount = 0; // contador público no snapshot (método tick(dt) avança a sala)
    this.time = matchDurationSecondsFor(this.scenario.id);
    this.extraction = null; // fase de extração por drones (relógio zero / último sobrevivente)
    this.fauna = null;      // fauna de gameplay autoritativa (nasce no start, pela seed)
    this.gameAnimals = [];  // alias de fauna.animals (contrato sim/snapshot)
    this.floraCover = null; // índice de cobertura de flora p/ percepção da fauna
    // Task 65 — pulseTimer aposentado pelo schedule canônico (zoneElapsed)
    // Task 53 — protocolo do trem: epoch de início da rota, trava de combate
    // (chegada + 15 s) e rota pura compartilhada com o cliente (mesma pose).
    this.trainStartedAtEpoch = null;
    this.combatLockedUntil = 0;
    this.spawnProtectUntil = 0; // Reteste 08-12 — fim da janela de proteção de spawn (epoch ms)
    this.trainRoutePts = null;
    this.lastWagonArrived = -1; // Task 68 — chegada escalonada dos vagões (a cada 5 s)
    this.trainArrived = false;
    // Fase 12 — raio seguro do salto controlado DO MUNDO (anel − 15 m; Ckesalth/Arukheea 155 na escala 1×, 365 após 12.3/12.4).
    this.jumpSafeRadius = arenaRingStartFor(this.scenario?.id ?? 'CIGKV') - 15;
    // Evento do ring online nos DOIS modos (2026-12-20: trem fecha o gap
    // que só o comboio tinha — mesmo sorteio da sim offline).
    this.zuEvent = null; this.zuOccurrencePlan = null; this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
    // F68 — vagão de armamentos com LOOT REAL: instâncias dormentes + trava
    // idempotente do despertar NA CHEGADA (#stepTrainProtocol → armoryActivate).
    this.zuArmoryLoot = null; this.zuArmoryOpen = false;
    this.combatUnlockedAnnounced = false;
    this.acidTimer = 0;
    this.tsunamiTimer = 0;
    this.tsunamiRemaining = 0;
    this.tsunamiActive = false;
    this.sporeTimer = 0;
    this.sporeRemaining = 0;
    this.sporeActive = false;
    this.smokeTimer = 0;
    this.smokeRemaining = 0;
    this.smokeActive = false;
    this.quantumTimer = 0;
    this.quantumRemaining = 0;
    this.quantumActive = false;
    this.state = ROOM_STATES.LOBBY;
    this.started = false;
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
    this.history = [];         // [{tick, at: [{id,x,y,z}]}] — rewind p/ lag compensation
    // Fase 14 — log de eventos p/ ESPECTADORES (não-destrutivo, ao contrário
    // das filas por humano): traduzido já no vocabulário do pipeline
    // (ELIMINATION/RING_PHASE) — o pipeline /ws/spectator mescla no batch.
    this.spectatorLog = [];
    // Fase 28 — DANOs para a transmissão (números flutuantes do espectador
    // FOLLOW). Anel separado do spectatorLog (não deixa ELIMINATION/RING_PHASE
    // afogar em rajada de combate) + rate-limit por vítima (banda sob controle).
    this.spectatorDamageLog = [];
    this._dmgLogAt = new Map(); // victimId -> último timestamp logado (rate-limit)
    // mundo físico da sala: colliders do layout + dinâmicos (Gloo Walls + portas)
    this.physicsWorld = { colliders: this.world.colliders, floors: this.world.floors, size: this.world.size, scenarioId: this.scenario.id }; // Fase 12 — stepActorMovement lê world.size p/ o clamp (CIGKV 894)
    // Fase 25 — folhas de porta (estado autoritativo da sala): FECHADAS/íntegras;
    // hp pelo MATERIAL (hangar/depot = metal 500, madeira 200) — mesma regra da sim
    this.doors = (this.world.doors ?? []).map((d) => ({ ...d, open: false, destroyed: false, hp: doorHpFor(d.kind), cooldown: 0 }));
    // Fase 26 — painéis de vidro (estado autoritativo da sala): ÍNTEGROS
    this.windows = (this.world.windows ?? []).map((w) => ({ ...w, hp: WINDOW.hp, destroyed: false }));
    this.interiorLootSpots = [];
    this.syncPhysicsWorld();
  }
  // Reconcilia o mundo físico da sala (estáticos + gloo + folhas fechadas + vidro).
  syncPhysicsWorld() {
    const active = this.walls.filter((w) => w.active).map(glooCollider);
    // Fase 25 — folhas FECHADAS colidem (movimento/balas/LOS); abertas/destruídas não
    const leafs = [];
    for (const d of this.doors) { if (!d.open && !d.destroyed) { const box = doorBoxCollider(d); if (box) leafs.push(box); } }
    // Fase 26 — VIDRO ÍNTEGRO colide balisticamente; a LOS ignora kind 'window'
    const panes = [];
    for (const w of this.windows) { if (!w.destroyed) { const box = windowBoxCollider(w); if (box) panes.push(box); } }
    const dyn = active.length || leafs.length || panes.length ? active.concat(leafs, panes) : [];
    this.physicsWorld.colliders = dyn.length ? this.world.colliders.concat(dyn) : this.world.colliders;
  }

  // ---------- eventos ----------
  #emitTo(humanId, type, payload = {}) {
    if (!this.events.has(humanId)) this.events.set(humanId, []);
    this.events.get(humanId).push({ tick: this.tickCount, type, ...payload });
  }
  #emitAll(type, payload = {}, exceptId = null) {
    for (const id of this.humans.keys()) if (id !== exceptId) this.#emitTo(id, type, payload);
    // Fase 14 — espelho dos eventos de interesse público para a transmissão
    // (killfeed já sai com patente/nome real; pulse vira RING_PHASE).
    if (type === 'killfeed') {
      this.spectatorLogEvent('ELIMINATION', {
        killer: payload.killer ?? '—', victim: payload.victim ?? '—',
        headshot: !!payload.head, knock: !!payload.knock,
      });
    } else if (type === 'pulse') {
      // Task 65 — espelho leva o NOME CANÔNICO da fase (HUD/espectador "PULSO N · fase")
      this.spectatorLogEvent('RING_PHASE', { phase: payload.pulse, phaseName: payload.phaseName ?? null, dps: payload.dps ?? null, isShrinking: true });
    }
    // Fase 18 — sobrevivências do mundo na TRANSMISSÃO: o espectador vê o
    // tsunami/lava/anomalia com os MESMOS FX (SurvivalFX), áudio e banner.
    // Parâmetros autoritativos (submergeBelowY/lavaBelowY/anchors) vão no
    // payload — o cliente materializa a MESMA regra de dano por altura.
    const mirror = HAZARD_SPECTATOR_MIRROR[type];
    if (mirror) this.spectatorLogEvent('WORLD_HAZARD', { hazard: mirror.hazard, phase: mirror.phase, ...payload });
  }
  // Fase 14 — evento para a transmissão (público: testes/pipeline externo).
  // Ring buffer de 24: batches consomem no máx. 20 eventos por lote.
  spectatorLogEvent(type, data = {}) {
    this.spectatorLog.push({ type, data, timestamp: Date.now() });
    if (this.spectatorLog.length > 24) this.spectatorLog.shift();
  }

  // Fase 28 — dano para a transmissão: anel de 10, rate-limit de 150 ms por
  // vítima (dano contínuo de hazard/tick não inunda a banda) e timestamp
  // ESTRITAMENTE crescente (o cliente deduplica por type:timestamp — dois
  // eventos no mesmo ms nunca se colidem).
  #logSpectatorDamage(actor, dmg, ownerId, kind, knocked) {
    if (!(dmg > 0)) return;
    const now = Date.now();
    const last = this._dmgLogAt.get(actor.id) ?? 0;
    if (now - last < 150) return;
    this._dmgLogAt.set(actor.id, now);
    const ts = this.spectatorDamageLog.length
      ? Math.max(now, this.spectatorDamageLog[this.spectatorDamageLog.length - 1].timestamp + 1)
      : now;
    this.spectatorDamageLog.push({
      type: 'DAMAGE',
      data: {
        x: actor.x, y: (actor.y ?? 0) + 1, z: actor.z,
        victim: actor.id, attacker: ownerId ?? null,
        damage: Math.max(1, Math.round(dmg)),
        head: kind === 'headshot', kind: kind ?? 'flesh',
        knocked: !!knocked,
      },
      timestamp: ts,
    });
    if (this.spectatorDamageLog.length > 10) this.spectatorDamageLog.shift();
  }
  drainEvents(humanId) {
    const list = this.events.get(humanId) || [];
    this.events.set(humanId, []);
    return list;
  }

  // ---------- spawn ----------
  #baseActor(id, name) {
    return {
      id, name, isBot: false,
      x: 0, y: 0, z: 0, vy: 0, yaw: 0, pitch: 0,
      life: 100, armor: 35, xp: 0, krc: 250, kills: 0, extracted: 0,
      speed: 5.2, weapon: 'g19', weaponSkin: null, cooldown: 0, reloadT: 0,
      ammoMag: WEAPONS3D.g19.magazine,
      // Combate (paridade): colete L1 de spawn (armor 35 = durabilidade VD),
      // gear/anexos replicados no snapshot como na sim offline.
      gear: { vest: 1, helmet: 1, pack: 0 }, // Lucas: nível 1 protege 25% cada um
      defenseEquipped: { colete: true, capacete: true }, defenseMax: 50,
      weaponAttachments: [], attachmentRarities: [], attachmentBag: [], attachmentBagRarities: [],
      mythicKills: 0, mythicStage: 0, attachStats: attachmentStats([]),
      inventory: { metal: 0, wood: 0, components: 0, medkit: 1, bandage: 1, adrenaline: 1, energy: 0, mine: 0, food: 2, water: 2, fuel: 0, frag: 1, gloo: 1, ammo: { ...PACKBAG_STARTING_AMMO } }, gasMaskEquipped: false,
      hunger: 100, thirst: 100, packbagSelected: [], // cantil+ração selecionados juntos (Lucas 2026-12-29)
      slots: { 1: 'g19', 3: 'faca', 5: 'kravmaga' }, activeSlot: 1,
      alive: true, onGround: true, moving: false, sprinting: false, ads: false,
      stamina: 100, crouching: false, prone: false, sliding: false, slideT: 0,      dropPhase: null, dropTarget: null, landed: false,
      knocked: false, knockT: 0, reviveProgress: 0, downedCount: 0, lastReviveTick: -1, squad: null,
      // Fase 8 — identidade do operativo + estado de habilidade autoritativo
      operativeId: 'OP_MALE_VANGUARD', temporaryArmor: 0, revealedTicks: 0,
      abilityState: { cooldownT: 0, activeT: 0, effect: null, distanceRemaining: 0, targetIds: [], targetTerminalId: null },
      zexChannel: null, interactLatch: false,
      lastInput: null, lastSeq: 0, lastProcessedSeq: 0,
      inputQueue: [], rtt: null,
    };
  }
  // Fase 4 — infiltração aérea: ator entra caindo com destino de aterrissagem
  #airdropActor(a, idx, lootSpots) {
    const ang = (idx / 17) * Math.PI * 2 + 0.35;
    const r = 120 + (idx % 3) * 14;
    a.x = Math.cos(ang) * r; a.z = Math.sin(ang) * r;
    a.y = DROP_START_Y + (idx % 4) * 6;
    a.vy = 0; a.onGround = false; a.dropPhase = 'sky';
    a.yaw = faceCenterYaw(a.x, a.z); // olhando para o centro (BUG 2: atan2(-x,-z) olhava para fora)
    const spot = lootSpots[(idx * 5) % lootSpots.length];
    a.dropTarget = { x: spot.x, z: spot.z };
  }
  addPlayer(id, name = 'OPERATIVO', operativeId = null, authenticatedUserId = null) {
    if (this.state !== ROOM_STATES.LOBBY || this.humans.size >= this.capacity) return null;
    const actor = this.#baseActor(id, String(name).slice(0, 24));
    // Fase 8 — identidade: operativo validado contra o catálogo (fallback VANGUARD)
    if (operativeId && OPERATIVE_IDS.includes(operativeId)) actor.operativeId = operativeId;
    // Fase 12.1 — mundo com spawn points canônicos (Barburhen: 8, só no
    // Industrial): humanos nascem neles por ordem de entrada; além do 8º,
    // o ponto repete com um anel de deslocamento de 3 m por volta (sala
    // segue 10–16 — capacidade/matchmaking não mudam nesta fase).
    const spawnPoints = this.world.spawnPoints ?? [];
    if (spawnPoints.length) {
      const idx = this.humans.size;
      const spot = spawnPoints[idx % spawnPoints.length];
      const lap = Math.floor(idx / spawnPoints.length);
      const offA = idx * 2.399963; // ângulo áureo — deslocamentos sem colisão
      actor.x = spot.x + Math.cos(offA) * lap * 3;
      actor.z = spot.z + Math.sin(offA) * lap * 3;
    } else {
      // posições humanas distribuídas na borda do ring (determinístico por ordem de entrada)
      const angle = (this.humans.size / this.capacity) * Math.PI * 2;
      // Fase 12.2: raio de spawn humano escala com o mundo (118–142 m em 1×
      // → 264–318 m em 5×, mesma fração do anel inicial).
      const radius = (118 + (this.humans.size % 3) * 12) * linearScaleFor(this.scenario?.id);
      actor.x = Math.cos(angle) * radius;
      actor.z = Math.sin(angle) * radius;
    }
    actor.yaw = faceCenterYaw(actor.x, actor.z); // olhando para o centro (BUG 2: atan2(-x,-z) olhava para fora)
    // Fase 7 — esquadrão humano pela ordem de entrada (grupos de 4, estilo FreeFire)
    if (this.squad) actor.squad = `sq-${Math.floor(this.humans.size / 4) + 1}`;
    this.humans.set(id, actor);
    if (typeof authenticatedUserId === 'string' && authenticatedUserId) {
      this.authenticatedUserIds.set(id, authenticatedUserId);
    } else {
      this.authenticatedUserIds.delete(id);
    }
    this.lastActivity = Date.now();
    return actor;
  }
  // Fase 8 — o cliente declara o operativo escolhido (apenas em LOBBY; validado).
  // Fase 11 — Oficiais de Classe Especial JOGÁVEIS: um humano pode reivindicar
  // uma das 3 insígnias OCE quando o regramento autoriza (officerPlan do POJ).
  // A insígnia é ÚNICA por partida (3 slots) e dá identidade dourada, arma,
  // blindagem e velocidade da tabela canônica (officers.js).
  setOperative(id, operativeId) {
    const actor = this.humans.get(id);
    if (!actor || this.state !== ROOM_STATES.LOBBY) return false;
    if (OFFICER_IDS.includes(operativeId)) return this.#claimOfficer(actor, operativeId);
    if (!OPERATIVE_IDS.includes(operativeId)) return false;
    // trocar para operativo regular libera a insígnia OCE reivindicada
    if (actor.officer) { this.officerClaims.delete(actor.officerId ?? actor.operativeId); actor.officer = false; actor.officerCallsign = null; actor.officerId = null; }
    actor.operativeId = operativeId;
    return true;
  }
  // Reivindicação de insígnia OCE por humano — gated pelo plano do POJ (7º/9º).
  // Online a fonte é sempre officerPlanFn (pojService.officerPlan()) — nunca
  // autoridade local; sala sem plano não autoriza (fail-closed).
  #claimOfficer(actor, officerId) {
    const plan = this.officerPlanFn?.() ?? null;
    if (!plan?.allowed) {
      this.#emitTo(actor.id, 'operative_error', { reason: 'oficiais_fora_da_janela', detail: plan?.reason ?? 'sem_plano_de_oficiais' });
      return false;
    }
    if (this.officerClaims.has(officerId) && this.officerClaims.get(officerId) !== actor.id) {
      this.#emitTo(actor.id, 'operative_error', { reason: 'insignia_ocupada', detail: officerId });
      return false;
    }
    const def = SPECIAL_CLASS_OFFICERS.find((o) => o.id === officerId);
    if (!def) return false;
    // liberar insígnia anterior, se trocando entre OCEs
    if (actor.officer && actor.officerId && actor.officerId !== officerId) this.officerClaims.delete(actor.officerId);
    this.officerClaims.set(officerId, actor.id);
    actor.officer = true;
    actor.officerId = officerId;
    actor.officerCallsign = def.callsign;
    actor.operativeId = officerId; // identidade canônica OCE (paleta dourada no cliente)
    actor.weapon = def.weapon;
    actor.ammoMag = WEAPONS3D[def.weapon].magazine;
    actor.armor = def.armor;
    actor.gear = { vest: 2, helmet: 1, pack: 1 }; // oficiais chegam equipados (paridade offline)
    actor.speed = def.speed;
    return true;
  }
  // Fase 11 — patente do perfil no nametag/killfeed (1º critério do 11º artigo).
  // Resolvida pelo servidor a partir do KRC do perfil; bots derivam por tier.
  // Mudança de patente emite evento ao vivo (snapshot do lobby não streama).
  setPatente(id, patente) {
    const actor = this.humans.get(id);
    if (!actor || !PATENTE_HIERARQUIA.includes(patente)) return false;
    const changed = actor.patente !== patente;
    actor.patente = patente;
    if (changed) this.#emitTo(id, 'patente', { patente });
    return true;
  }
  // Fase 12 — evento externo à sala (ex.: court_verdict do POJ) entra pela
  // MESMA fila dos eventos nativos: viaja no próximo snapshot do alvo, sem
  // canal novo e sem quebrar o contrato snapshot/events do cliente.
  emitExternal(humanId, type, payload = {}) {
    if (!this.humans.has(humanId)) return false;
    this.#emitTo(humanId, type, payload);
    return true;
  }
  // Desconexão de transporte: interrompe ações temporizadas sem remover o
  // operativo da sala, pois o WebSocket pode ser retomado dentro da janela.
  // Além de cancelar o canal, marca o transporte como MORTO e descarta os
  // inputs em voo — quadros enfileirados antes da queda não podem ressuscitar
  // ações temporizadas depois do cancelamento (doutrina MP-ZEX-09: "quadros
  // em voo não ressuscitam o canal"). A retomada (resume) reativa o ator.
  cancelZexChannelForDisconnect(id) {
    const actor = this.humans.get(id);
    if (!actor) return false;
    actor.transportDead = true;
    actor.inputQueue.length = 0;
    // lastInput é o fallback do tick quando a fila esvazia (§stepActor) —
    // um interact=true pré-queda aqui ressuscitaria o canal a cada tick.
    actor.lastInput = null;
    if (!actor.zexChannel) return false;
    return this.#cancelZexChannel(actor, 'disconnect');
  }

  // Retomada de sessão (resume): o transporte volta a valer; latch limpo
  // porque o toque anterior morreu com a conexão antiga.
  reviveTransport(id) {
    const actor = this.humans.get(id);
    if (!actor) return false;
    actor.transportDead = false;
    actor.interactLatch = false;
    return true;
  }
  removePlayer(id) {
    this.aoiState.delete(id); // M3 — estado AOI do observador sai junto
    const actor = this.humans.get(id);
    if (actor?.zexChannel) this.#cancelZexChannel(actor, 'disconnect');
    this.humans.delete(id);
    this.authenticatedUserIds.delete(id);
    this.events.delete(id);
    if (actor && this.state === ROOM_STATES.IN_PROGRESS) {
      this.#emitAll('killfeed', { killer: 'CONEXÃO', victim: patenteTag(actor), head: false });
    }
    this.lastActivity = Date.now();
  }
  #spawnBot(i) {
    const spot = this.world.botSpawns[i % this.world.botSpawns.length];
    const jx = (this.rng.next() - 0.5) * 10, jz = (this.rng.next() - 0.5) * 10;
    const bot = this.#baseActor(`bot-${String(i + 1).padStart(2, '0')}`, `ZHEERS-${String(i + 1).padStart(2, '0')}`);
    bot.isBot = true;
    bot.x = spot.x + jx; bot.z = spot.z + jz;
    bot.yaw = this.rng.next() * Math.PI * 2;
    bot.armor = 0; bot.gear = { vest: 0, helmet: 0, pack: 0 }; // combate: bot nasce sem colete (loot protege)
    bot.speed = 4.55;
    bot.weapon = this.rng.pick(['g19', 'mp5', 'm4', 'm4', 'g19']);
    bot.ammoMag = WEAPONS3D[bot.weapon].magazine;
    bot.cooldown = this.rng.next() * 2;
    bot.krc = 0;
    // Fase 8 — identidade dos bots: operativo determinístico (paleta/acessórios no cliente)
    bot.operativeId = this.rng.pick(OPERATIVE_IDS);
    // Fase 11 — patente dos bots no nametag/killfeed: derivada do tier do bot
    // (determinística por seed — os mesmos soldados, as mesmas patentes)
    bot.patente = BOT_PATENTES[i % BOT_PATENTES.length];
    // Fase 7 — bots formam esquadrões inimigos próprios (sqE-); não resgatam online
    if (this.squad) bot.squad = `sqE-${Math.floor(i / 4) + 1}`;
    bot.ai = { state: 'patrol', lx: 0, lz: 0, think: 0, lostT: 0, strafe: this.rng.next() * 6.28, waypoint: null, reactT: 0, reactTargetId: null };
    return bot;
  }

  // Fase 10 — Oficial de Classe Especial: entidade de elite com identidade
  // canônica (officers.js), blindagem/velocidade próprias e parâmetros de
  // combate efetivos (OFFICER_COMBAT_EFFECTIVE) — o #stepBot preferirá b.combat.
  #spawnOfficer(def) {
    const spot = this.world.botSpawns[(def.slot + 3) % this.world.botSpawns.length];
    const jx = (this.rng.next() - 0.5) * 10, jz = (this.rng.next() - 0.5) * 10;
    const o = this.#baseActor(`oce-${String(def.slot + 1).padStart(2, '0')}`, def.name);
    o.isBot = true;
    o.officer = true;
    o.officerCallsign = def.callsign;
    o.x = spot.x + jx; o.z = spot.z + jz;
    o.yaw = this.rng.next() * Math.PI * 2;
    o.armor = def.armor;
    o.gear = { vest: 2, helmet: 1, pack: 1 };
    o.speed = def.speed;
    o.weapon = def.weapon;
    o.ammoMag = WEAPONS3D[o.weapon].magazine;
    o.cooldown = this.rng.next() * 1.2;
    o.krc = 0;
    o.operativeId = def.operativeId; // identidade visual sincronizada (Fase 8)
    o.combat = OFFICER_COMBAT_EFFECTIVE;
    o.ai = { state: 'patrol', lx: 0, lz: 0, think: 0, lostT: 0, strafe: this.rng.next() * 6.28, waypoint: null, reactT: 0, reactTargetId: null };
    return o;
  }

  // ---------- protocolo ----------
  start(id, entry = 'belt') {
    const actor = this.humans.get(id);
    if (!actor || this.state !== ROOM_STATES.LOBBY) return false;
    if (!['belt', 'rush'].includes(entry)) return false;
    actor.armor = entry === 'belt' ? 60 : 18;
    actor.gear = actor.gear ?? { vest: 1, helmet: 1, pack: 0 };
    actor.gear.vest = Math.max(actor.gear.vest ?? 0, entry === 'belt' ? 2 : 1); // kit de entrada (paridade offline)
    actor.gear.helmet = Math.max(actor.gear.helmet ?? 0, 1);
    actor.speed = entry === 'belt' ? 5.2 : 6.1;
    this.state = ROOM_STATES.IN_PROGRESS;
    this.started = true;
    this.matchIndex += 1;
    this.matchId = `${this.id}#${this.matchIndex}`;
    this.matchRewarded = false;
    this.loot = this.#spawnLoot();
    // Fauna de gameplay: spawn determinístico pela seed (stream `:fauna` —
    // mesmos animais da sim offline com a mesma seed/mundo).
    this.fauna = createFaunaState({ seed: this.seed, scenarioId: this.scenario.id, world: this.world });
    this.gameAnimals = this.fauna.animals;
    this.floraCover = floraCoverIndex(floraCoverSpots(this.world, this.scenario));
    this.terminals = this.world.terminals.map((t, i) => ({ id: `zex-${i}`, ...t, active: true, channelerId: null, channelProgress: 0 }));
    // preenche com bots até a capacidade (botFill limita o máximo de bots)
    const botCount = Math.max(0, Math.min(this.botFill, this.capacity - this.humans.size));
    this.bots = Array.from({ length: botCount }, (_, i) => this.#spawnBot(i));
    // Fase 10 — Oficiais de Classe Especial: implantados ACIMA do botFill quando
    // o regramento autoriza (dia 7 de Arukheea — artigos 7º/9º do POJ)
    const deployment = officerDeployment(this.officerPlanFn?.() ?? null);
    if (deployment.length) {
      for (const off of deployment) this.bots.push(this.#spawnOfficer(off));
      this.officerMeta = {
        count: deployment.length, article: deployment[0].article ?? null,
        deploySeconds: deployment[0].deploySeconds, elapsed: 0,
      };
      this.#emitAll('officers_deployed', {
        count: deployment.length, minutesPerRing: deployment[0].minutesPerRing,
        article: this.officerMeta.article, names: deployment.map((o) => o.name),
      });
    }
    // Zu de entrada: os atores já nascem nos spawns de solo autoritativos.
    // O evento sincroniza a apresentação do portal; não há fase aérea de gameplay.
    if (this.airdrop) {
      let idx = 0;
      for (const h of this.humans.values()) this.#airdropActor(h, idx++, this.world.lootSpots);
      for (const b of this.bots) this.#airdropActor(b, idx++, this.world.lootSpots);
    } else {
      this.zuIngress.startedAt = Date.now();
      // Task 53 — protocolo OFICIAL do trem (mode 'train'): TODOS a bordo;
      // combate travado até CHEGADA + 15 s (grace global do ZU).
      if (this.zuIngress.mode === 'train') {
        this.trainStartedAtEpoch = Date.now();
        this.combatLockedUntil = combatUnlockEpoch(this.trainStartedAtEpoch);
        this.trainRoutePts = trainRoute(this.world.playerSpawn, seedHashOf(this.seed));
        // F68 — vagão de armamentos com LOOT REAL: as 6 instâncias canônicas
        // (loot-zu-<crate>, contrato F33) nascem DORMENTES na faixa de descarga
        // da plataforma e DESPERTAM NA CHEGADA (#stepTrainProtocol →
        // armoryActivate). RNG dedicado <seed>:zu-armory — o stream :room3d
        // permanece bit a bit.
        this.zuArmoryLoot = armoryLootInstances(this.seed, this.trainRoutePts);
        this.loot.push(...this.zuArmoryLoot);
        // Task 68 — alocação canônica nos VAGÕES (10×10 = 100 operativos):
        // humanos na ordem de entrada + bots na sequência. Escudo de pouso
        // zerado no embarque (entra em vigor no pouso — salto/desembarque).
        let zuIdx = 0;
        for (const h of this.humans.values()) { h.wagon = wagonOfIndex(zuIdx); h.zuSeat = wagonSeatOfIndex(zuIdx); h.zuShieldT = 0; zuIdx++; }
        for (const b of this.bots) { b.wagon = wagonOfIndex(zuIdx); b.zuSeat = wagonSeatOfIndex(zuIdx); b.zuShieldT = 0; zuIdx++; }
        this.lastWagonArrived = -1;
        for (const h of this.humans.values()) { h.trainOnboard = true; h.zuBelt = false; h.zuGasMask = false; }
        for (const b of this.bots) b.trainOnboard = true;
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'train', arrivalAtMs: ZU_TRAIN.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      } else if (this.zuIngress.mode === 'convoy') {
        // Comboio de caminhões de guerra (Ckesalth/Arukheea): o MESMO
        // protocolo do trem (relógio, rota, escudo, evento) com o veículo
        // trocado — 5 caminhões × 20 lugares na carroceria aberta. `wagon`
        // é o índice do VEÍCULO (caminhão 0..4); não há vagão de
        // armamentos nem estação.
        this.trainStartedAtEpoch = Date.now();
        this.combatLockedUntil = combatUnlockEpoch(this.trainStartedAtEpoch);
        this.trainRoutePts = trainRoute(this.world.playerSpawn, seedHashOf(this.seed));
        // Alocação canônica nos CAMINHÕES (5×20 = 100 operativos):
        // humanos na ordem de entrada + bots na sequência.
        let zuIdx = 0;
        for (const h of this.humans.values()) { h.wagon = truckOfIndex(zuIdx); h.zuSeat = truckSeatOfIndex(zuIdx); h.zuShieldT = 0; zuIdx++; }
        for (const b of this.bots) { b.wagon = truckOfIndex(zuIdx); b.zuSeat = truckSeatOfIndex(zuIdx); b.zuShieldT = 0; zuIdx++; }
        this.lastWagonArrived = -1;
        for (const h of this.humans.values()) { h.trainOnboard = true; h.zuBelt = false; h.zuGasMask = false; }
        for (const b of this.bots) b.trainOnboard = true;
        // Evento do ring com os TEXTOS do comboio (mesmo sorteio do trem).
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'truck', arrivalAtMs: ZU_CONVOY.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      } else if (this.zuIngress.mode === 'landing') {
        // Desembarque naval (Arukheea): 10 lanchas × 10, duas ondas,
        // encalhe em leque, rampa de proa. `wagon` = lancha (0..9).
        this.trainStartedAtEpoch = Date.now();
        this.combatLockedUntil = combatUnlockEpoch(this.trainStartedAtEpoch);
        this.trainRoutePts = landingRoute(this.world.playerSpawn);
        let zuIdx = 0;
        for (const h of this.humans.values()) { h.wagon = craftOfIndex(zuIdx); h.zuSeat = craftSeatOfIndex(zuIdx); h.zuShieldT = 0; zuIdx++; }
        for (const b of this.bots) { b.wagon = craftOfIndex(zuIdx); b.zuSeat = craftSeatOfIndex(zuIdx); b.zuShieldT = 0; zuIdx++; }
        this.lastWagonArrived = -1;
        for (const h of this.humans.values()) { h.trainOnboard = true; h.zuBelt = false; h.zuGasMask = false; }
        for (const b of this.bots) b.trainOnboard = true;
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'landing-craft', arrivalAtMs: ZU_LANDING.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      }
      this.#emitAll('zuIngress', {
        protocol: this.zuIngress.eventProtocol,
        vehicle: this.zuIngress.vehicle,
        entryProtocol: this.entryProtocol,
        mode: this.zuIngress.mode,
        startedAt: this.zuIngress.startedAt,
        durationMs: this.zuIngress.durationMs,
        world: this.scenario.id,
        spawnCount: this.humans.size + this.bots.length,
        // Task 53 — timeline oficial do trem (SSOT src/shared/zuTrain.js)
        ...(this.zuIngress.mode === 'train' ? {
          doorOpenAtMs: ZU_TRAIN.DOOR_OPEN_MS,
          arrivalAtMs: ZU_TRAIN.ARRIVAL_MS,
          graceS: ZU_TRAIN.GRACE_S,
          combatLockedUntil: this.combatLockedUntil,
          // Task 68 — contrato dos vagões (10×10, chegada a cada 5 s)
          wagons: ZU_TRAIN.WAGONS,
          wagonCapacity: ZU_TRAIN.WAGON_CAPACITY,
          wagonGapMs: ZU_TRAIN.WAGON_GAP_MS,
          lastWagonStopMs: LAST_WAGON_STOP_MS,
          zuEvent: this.zuEvent,
        } : {}),
        // Comboio — mesmo contrato, vocabulário do comboio (SSOT zuConvoy.js)
        ...(this.zuIngress.mode === 'convoy' ? {
          doorOpenAtMs: ZU_CONVOY.DOOR_OPEN_MS,
          arrivalAtMs: ZU_CONVOY.ARRIVAL_MS,
          graceS: ZU_CONVOY.GRACE_S,
          combatLockedUntil: this.combatLockedUntil,
          // Contrato dos caminhões (5×20, chegada a cada 5 s)
          trucks: ZU_CONVOY.TRUCKS,
          truckCapacity: ZU_CONVOY.TRUCK_CAPACITY,
          truckGapMs: ZU_CONVOY.TRUCK_GAP_MS,
          lastTruckStopMs: LAST_TRUCK_STOP_MS,
          // Evento sorteado deste ring (textos do comboio)
          zuEvent: this.zuEvent,
        } : {}),
        ...(this.zuIngress.mode === 'landing' ? {
          doorOpenAtMs: ZU_LANDING.DOOR_OPEN_MS,
          arrivalAtMs: ZU_LANDING.ARRIVAL_MS,
          graceS: ZU_LANDING.GRACE_S,
          combatLockedUntil: this.combatLockedUntil,
          craft: ZU_LANDING.CRAFT, craftCapacity: ZU_LANDING.CRAFT_CAPACITY,
          waves: ZU_LANDING.WAVES, lastCraftStopMs: LAST_CRAFT_STOP_MS,
          zuEvent: this.zuEvent,
        } : {}),
      });
    }
    // Fase 12 — anúncio AUTORITATIVO do trem do ZU: startedAt é o relógio do
    // SERVIDOR; cada cliente reconstrói o mesmo frame da cinemática via offset
    // de relógio (ping/pong). Vai no matchStart e no snapshot (reconexão/late
    // join decidem tocar ou pular pelo elapsed).
    this.trainAnnounce = { startedAt: Date.now(), durationMs: TRAIN_INTRO_DURATION_MS, mode: this.zuIngress.mode, ...(this.combatLockedUntil ? { doorOpenAtMs: ZU_TRAIN.DOOR_OPEN_MS, arrivalAtMs: ZU_TRAIN.ARRIVAL_MS, graceS: ZU_TRAIN.GRACE_S, combatLockedUntil: this.combatLockedUntil, wagons: ZU_TRAIN.WAGONS, wagonCapacity: ZU_TRAIN.WAGON_CAPACITY, wagonGapMs: ZU_TRAIN.WAGON_GAP_MS, lastWagonStopMs: LAST_WAGON_STOP_MS, ...(this.zuIngress.mode === 'convoy' ? { trucks: ZU_CONVOY.TRUCKS, truckCapacity: ZU_CONVOY.TRUCK_CAPACITY, truckGapMs: ZU_CONVOY.TRUCK_GAP_MS, lastTruckStopMs: LAST_TRUCK_STOP_MS } : {}), ...(this.zuIngress.mode === 'landing' ? { craft: ZU_LANDING.CRAFT, craftCapacity: ZU_LANDING.CRAFT_CAPACITY, waves: ZU_LANDING.WAVES, lastCraftStopMs: LAST_CRAFT_STOP_MS } : {}) } : {}) };
    for (const [pid, a] of this.humans) this.#emitTo(pid, 'matchStart', { seed: this.seed, entry, entryProtocol: this.entryProtocol, bots: this.bots.length, train: this.trainAnnounce });
    this.#emitAll('pulse', { pulse: 0, target: this.ring.target });
    this.lastActivity = Date.now();
    return true;
  }
  #spawnLoot() {
    // mesmo gerador da sim offline (catálogo/raridades idênticos), remapeado para
    // o formato serializável da sala: id da instância ≠ id do catálogo.
    // Combate (paridade): attachmentId/consumableId viajam e arma com sockets
    // rola anexos de série como offline — gear/anexo online deixam de ser inertes.
    const zones = ['armory', 'industrial', 'park', 'extraction'];
    const toInstance = (drop, id, x, z, y) => {
      const { id: dropId, weapon, ...rest } = drop;
      return {
        id, x, z, y, ...rest,
        name: drop.kind === 'weapon' ? drop.name : `${dropId}${drop.amount ? ` ×${drop.amount}` : ''}`.toUpperCase(),
        weaponId: drop.kind === 'weapon' ? dropId : undefined,
        ammoId: drop.kind === 'ammo' ? dropId : undefined,
        resourceId: drop.kind === 'resource' ? dropId : undefined,
        attachmentId: drop.kind === 'attachment' ? dropId : undefined,
        consumableId: drop.kind === 'consumable' ? dropId : undefined,
        active: true,
      };
    };
    const roll = (zone) => {
      const drop = rollLoot(this.rng, zone, 1)[0];
      const atts = attachmentsForDrop(this.rng, drop.id, drop.rarity);
      if (atts) drop.attachments = atts;
      return drop;
    };
    const items = Array.from({ length: 24 }, (_, i) => {
      const spot = this.world.lootSpots[i % this.world.lootSpots.length];
      return toInstance(roll(zones[i % zones.length]), `loot-${i}`, spot.x, spot.z, 0.55);
    });
    // Fase 4 — arremessáveis táticos espalhados deterministamente (FRAG/GLOO)
    const bonus = ['frag', 'gloo', 'frag', 'frag', 'gloo', 'frag'];
    for (let i = 0; i < bonus.length; i++) {
      const spot = this.world.lootSpots[(i * 7 + 3) % this.world.lootSpots.length];
      items.push({ id: `loot-t${i}`, x: spot.x + ((i % 2) - 0.5) * 1.6, z: spot.z + ((i % 3) - 1) * 1.4,
        y: 0.55, kind: bonus[i], name: bonus[i] === 'frag' ? 'Granada FRAG' : 'Gloo Wall', active: true });
    }
    // Fase 25 — loot DENTRO dos interiores (térreo na mobília + mezanino) —
    // MESMA regra da sim offline (y=2,95 pegável só de cima)
    const dressing = this.world.dressing;
    if (dressing) {
      let li = 0;
      for (const spec of dressing.structures) {
        const st = this.world.structures[spec.index];
        if (spec.items.length) {
          const it = spec.items[0];
          const p = localPointToWorld(st, it.u, it.v);
          items.push(toInstance(roll('industrial'), `loot-i${li}`, p.x + .45, p.z + .45, .55));
          li++;
        }
        if (spec.stairs) {
          const p = localPointToWorld(st, spec.stairs.x0 + .75, (spec.stairs.mezzZ0 + spec.stairs.mezzZ1) / 2);
          items.push(toInstance(roll('armory'), `loot-m${li}`, p.x, p.z, spec.stairs.height + .55));
          li++;
        }
      }
      this.interiorLootSpots = items.filter((l) => String(l.id).startsWith('loot-i') || String(l.id).startsWith('loot-m')).map((l) => ({ x: l.x, z: l.z }));
    }
    return items;
  }
  input(id, input) {
    const actor = this.humans.get(id);
    if (!actor || actor.transportDead || !actor.alive || this.state !== ROOM_STATES.IN_PROGRESS) return;
    // rtt (reportado pelo cliente no input) alimenta a lag compensation
    if (Number.isFinite(input?.rtt)) actor.rtt = clamp(input.rtt, 0, 600);
    // Equip é comando one-shot; o fallback de tick reutiliza lastInput quando
    // não há pacote novo, portanto não deve replayar a solicitação após o ack.
    actor.lastInput = input?.equip ? { ...input, equip: null } : input;
    if (Number.isFinite(input?.seq)) {
      actor.lastSeq = input.seq;
      // fila em ordem de seq: ignora replays/duplicados, limita rajadas
      if (input.seq > (actor.lastQueuedSeq ?? 0)) {
        actor.lastQueuedSeq = input.seq;
        actor.inputQueue.push(input);
        if (actor.inputQueue.length > INPUT_QUEUE_CAP) actor.inputQueue.shift();
      }
    }
  }

  // ---------- tick ----------
  tick(dt = 1 / 20) {
    if (this.state !== ROOM_STATES.IN_PROGRESS) return;
    this.tickCount++;
    // Task 53 — relógio de PARTIDA e pulso do Ring só correm com o combate
    // liberado (chegada + 15 s): a rota/grace não consomem tempo de jogo.
    if (this.trainStartedAtEpoch) this.#stepTrainProtocol(dt);
    // Task 68 — decaimento do ESCUDO DE POUSO ZU (15 s para adentrar a zona)
    for (const a of this.#actors()) if ((a.zuShieldT ?? 0) > 0) a.zuShieldT = Math.max(0, a.zuShieldT - dt);

    // --- zona segura (Fase 61/Task 65 — CÂNON DO MUNDO: duração oficial por cenário,
    // nome, raio projetado da fração oficial e DPS OFICIAL; encolhimento
    // CONTÍNUO por smoothstep dentro da fase e centro derivando ao setor
    // canônico ringFinal — paridade 1:1 com a sim offline (sim3d.step) ---
    if (!this.#combatLocked() && !this.extraction) {
      const aliveInField = this.#actors().filter((a) => a.alive && !a.extractedOut).length;
      this.ring.pace = ringPaceForAlive(this.scenario.id, aliveInField);
      this.zoneElapsed = advanceRingElapsed(this.scenario.id, this.zoneElapsed, dt, aliveInField);
      this.time = Math.max(0, matchDurationSecondsFor(this.scenario.id) - this.zoneElapsed);
    }
    const zone = phaseStateAt(this.zone, this.zoneElapsed);
    if (zone) {
      if (zone.index !== this.ring.pulse - 1) {
        this.ring.pulse = zone.index + 1;
        const drift = centerDrift(this.scenario, zone.index);
        if (drift) { this.ring.x = drift.x; this.ring.z = drift.z; }
        this.#emitAll('pulse', { pulse: this.ring.pulse, target: zone.radiusTo, phaseName: zone.name, dps: zone.dps, finalName: this.scenario.ringFinal?.name ?? null });
      }
      this.ring.radius = zone.radius;      // diminui sem saltos (smoothstep)
      this.ring.target = zone.radiusTo;
      this.ring.phaseName = zone.name;
      this.ring.dps = zone.dps;
    }
    for (const actor of this.#actors()) {
      // Task 53 — passageiro A BORDO do trem dos Rings é protegido do ring (o
      // "Cinto" da entrada ZU): a física está suspensa a bordo e o ator não
      // pode se mover para escapar do anel — penalizar quem não pode agir é
      // armadilha, não mecânica. Proteção vale até o desembarque (doorJump/
      // trainArrived limpa trainOnboard). Paridade 1:1 com sim3d.
      if (actor.alive && !actor.extractedOut && !actor.trainOnboard && dist2d(actor.x, actor.z, this.ring.x, this.ring.z) > this.ring.radius) {
        // Fase 61/Task 65 — DPS OFICIAL da fase canônica do mundo (1→40; sem
        // multiplicador legado — paridade 1:1 com sim3d).
        this.#damage(actor, (this.ring.dps || 1) * dt, null, 'ring');
      }
    }
    if (this.scenario.id === 'Barburhen') this.#stepAcidRain(dt);
    // Fase 42 — sobrevivência pela CONFIGURAÇÃO do mundo (paridade 1:1 com sim3d).
    // Fase 2.3 — o Pulso Khaaos só corre com o COMBATE LIBERADO, como o relógio
    // do Ring (Task 53) — ver sim3d.js (mesma correção, mesma justificativa).
    const survivalType = this.scenario.survival?.type ?? null;
    if (survivalType === 'TSUNAMI_WAVE') this.#stepTsunami(dt);
    else if (survivalType === 'SPORE_FOG') this.#stepSporeFog(dt);
    else if (survivalType === 'TOXIC_SMOKE') this.#stepToxicSmoke(dt);
    else if (survivalType === 'KHAOS_GRAVITY' && !this.#combatLocked()) this.#stepGravityAnomaly(dt);

    // Fase 25 — cooldown de toggle das folhas (anti-thrash de E/bot)
    for (const d of this.doors) if (d.cooldown > 0) d.cooldown = Math.max(0, d.cooldown - dt);

    // --- atores: humanos (fila de inputs, até 3 por tick) + bots (IA) ---
    for (const actor of this.humans.values()) {
      if (!actor.alive || actor.extractedOut) continue;
      // Task 53 — a bordo do trem: sem física/ação (o salto de porta sai pela
      // porta autoritativa room.doorJump(id) na janela das portas).
      if (actor.trainOnboard) continue;
      const queue = actor.inputQueue;
      if (queue.length > 0) {
        const n = Math.min(MAX_INPUTS_PER_TICK, queue.length);
        for (let i = 0; i < n; i++) {
          const input = queue.shift();
          this.#stepActor(actor, input, INPUT_DT);
          if (Number.isFinite(input.seq)) actor.lastProcessedSeq = input.seq;
        }
      } else {
        // sem inputs novos (jogador inativo/conexão instável): passo padrão
        this.#stepActor(actor, actor.lastInput ?? this.defaultInputFor(actor), dt);
      }
    }
    for (const bot of this.bots) if (bot.alive && !bot.extractedOut) this.#stepBot(bot, dt);

    // Protocolo Sede/Fome por mundo (Lucas 2026-12-28): UMA vez por tick
    // (nunca dentro do #stepActor, que roda até 3 inputs/tick e
    // multiplicaria a taxa). Taxa exata de 25 pontos a cada X minutos do
    // mundo (CIGKV não gasta); cantil/ração selecionados estabilizam o
    // vital. Só humanos vivos em campo, fora do grace — paridade offline.
    if (!this.#combatLocked()) {
      for (const a of this.humans.values()) {
        if (!a.alive || a.extractedOut || a.trainOnboard) continue;
        if ((a.eatCd ?? 0) > 0) a.eatCd = Math.max(0, a.eatCd - dt);
        if ((a.drinkCd ?? 0) > 0) a.drinkCd = Math.max(0, a.drinkCd - dt);
        const hr = tickHunger(a, dt, {
          alive: a.alive,
          drainPerSecond: vitalsDrainPerSecond(this.scenario?.id, 'hunger'),
          stabilized: vitalsStabilized(a.packbagSelected, 'hunger'),
        });
        const tr = tickThirst(a, dt, {
          alive: a.alive,
          drainPerSecond: vitalsDrainPerSecond(this.scenario?.id, 'thirst'),
          stabilized: vitalsStabilized(a.packbagSelected, 'thirst'),
        });
        const vDmg = (hr.vitalityDamage || 0) + (tr.vitalityDamage || 0);
        if (vDmg > 0) this.#damage(a, vDmg, null, hr.vitalityDamage >= tr.vitalityDamage ? 'hunger' : 'thirst');
      }
    }

    // --- fauna de gameplay autoritativa (SSOT faunaGameplay3d, paridade sim) ---
    // Só com combate liberado (mesmo gate da sim): a bordo do trem/comboio
    // ninguém é denunciado nem mordido.
    if (this.fauna && !this.#combatLocked()) this.#stepFauna(dt);

    // --- Fase 7 — DBNO: sangramento, cancelamento de revive e mortes finais ---
    for (const actor of this.#actors()) {
      if (!actor.alive || !actor.knocked) continue;
      if ((actor.reviveProgress ?? 0) > 0 && actor.lastReviveTick !== this.tickCount) actor.reviveProgress = 0;
      actor.knockT -= dt;
      if (actor.knockT <= 0) this.#finalizeDeath(actor, null, 'bleedout');
    }

    // --- Fase 10 — retirada dos Oficiais ao fim da duração autorizada (7º/9º) ---
    // A saída NÃO é morte: eles deixam o Ring sem crédito de kill para ninguém
    // (corpos remanescentes de oficiais caídos saem junto — a intervenção acabou).
    if (this.officerMeta) {
      this.officerMeta.elapsed += dt;
      if (this.bots.some((b) => b.officer) && shouldWithdraw(this.officerMeta.elapsed, this.officerMeta.deploySeconds)) {
        this.bots = this.bots.filter((b) => !b.officer);
        this.#emitAll('officers_departed', { reason: 'duracao_autorizada_encerrada', article: this.officerMeta.article });
        this.officerMeta = null;
      }
    }

    // --- histórico de posições p/ lag compensation (após o movimento do tick) ---
    const positions = this.#actors()
      .filter((a) => a.alive)
      .map((a) => ({ id: a.id, x: a.x, y: a.y, z: a.z }));
    this.history.push({ tick: this.tickCount, at: positions });
    if (this.history.length > HISTORY_TICKS) this.history.shift();

    // --- projéteis e arremessáveis ---
    this.#stepBullets(dt);
    this.#stepThrowables(dt);

    // --- fim de partida → EXTRAÇÃO POR DRONES (Lucas 2026-12-18) ---
    // Relógio zerado OU último sobrevivente NÃO encerram o Rings: abre a
    // extração no último espaço da Safe Zone do mundo (paridade sim3d).
    // Sala vazia (todos desconectaram) segue encerrando p/ liberar recursos.
    const inFieldAll = this.#actors().filter(inField);
    if (!this.extraction && this.humans.size > 0 && !this.#combatLocked()) {
      const reason = extractionTrigger({ time: this.time, aliveInField: inFieldAll.length, hadOpponents: this.humans.size + this.bots.length > 1 });
      if (reason) {
        this.extraction = createExtractionState(this.scenario, reason);
        for (const actor of this.#actors()) if (actor.zexChannel) this.#cancelZexChannel(actor, 'match_end');
        this.#emitAll('extractionOpen', {
          reason, zone: this.extraction.zone,
          remaining: this.extraction.remaining, aliveInField: inFieldAll.length,
        });
      }
    }
    if (this.extraction?.active) {
      for (const ev of stepExtraction(this.extraction, this.#actors(), dt)) this.#emitAll(ev.type, ev);
    }
    const extractionDone = this.extraction?.resolved;
    if (this.humans.size === 0 || extractionDone || inFieldAll.length === 0) {
      for (const actor of this.#actors()) if (actor.zexChannel) this.#cancelZexChannel(actor, 'match_end');
      this.state = ROOM_STATES.FINISHED;
      // Primeiros mundos: resgatado a tempo vence. Arukheea: só os
      // melhores sobreviventes entre os resgatados vencem.
      const outcome = extractionOutcomeFor(this.scenario.id, this.#actors(), this.extraction?.extractedIds);
      const byId = new Map(this.#actors().map((a) => [a.id, a]));
      const extracted = outcome.survivorIds.map((id) => byId.get(id)).filter(Boolean);
      const winners = outcome.winnerIds.map((id) => byId.get(id)).filter(Boolean);
      const winner = winners[0] ?? null;
      for (const a of this.humans.values()) {
        if (outcome.winnerIds.includes(a.id)) this.#emitTo(a.id, 'victory', { kills: a.kills, xp: a.xp, krc: a.krc, extracted: true, survived: true, outcomeMode: outcome.mode, zone: this.extraction?.zone ?? null });
      }
      const reason = this.humans.size === 0 ? 'empty'
        : this.extraction ? this.extraction.reason : 'no_survivors';
      this.#emitAll('matchEnd', {
        reason,
        extraction: this.extraction ? {
          extracted: extracted.map((a) => a.name),
          failed: [...this.extraction.failedIds],
          zone: this.extraction.zone,
        } : null,
        outcomeMode: outcome.mode,
        winner: winner?.name ?? null,
        winners: winners.map((a) => a.name),
      });
      if (!this.matchRewarded && this.onMatchEnd) {
        this.matchRewarded = true;
        try {
          const results = [...this.humans.values()].map((a) => ({
            id: a.id, userId: this.authenticatedUserIds.get(a.id) ?? null,
            name: a.name, kills: a.kills, krc: a.krc, xp: a.xp,
            survived: !!a.extractedOut, winner: outcome.winnerIds.includes(a.id),
          }));
          this.onMatchEnd({
            matchId: this.matchId ?? `${this.id}#0`,
            reason,
            winnerId: winner?.id ?? null, winnerName: winner?.name ?? null,
            results,
          });
        } catch { /* recompensa nunca derruba o fim de partida */ }
      }
    }
    this.lastActivity = Date.now();
  }
  // Fauna autoritativa: cérebros por função percebem o humano vivo mais
  // próximo (postura/ruído/cobertura de flora); denúncia vai ao denunciado
  // (aviso) e aos rivais no raio de audição (intel com a posição); predador
  // telegrafa/morde só o alvo, dano pelo funil #damage da sala.
  #stepFauna(dt) {
    const targets = [...this.humans.values()]
      .filter((a) => a.alive && !a.trainOnboard && !a.extractedOut)
      .map((a) => actorFaunaProfile(a, this.floraCover));
    const events = stepFauna(this.fauna, dt, {
      scenarioId: this.scenario.id,
      ring: this.ring,
      targets,
      dangers: faunaDangers(this.grenades),
      attractors: faunaAttractors(this.loot, this.scenario.id, this.ring),
      groundY: (x, z) => groundHeightAt(this.world, x, z),
    });
    for (const ev of events) {
      if (ev.type === 'predatorDamage') {
        const victim = this.humans.get(ev.targetId);
        if (victim?.alive && !victim.trainOnboard) this.#damage(victim, ev.damage, null, 'predator');
      } else if (ev.type === 'faunaSignal') {
        const target = ev.targetId ? this.humans.get(ev.targetId) : null;
        for (const h of this.humans.values()) {
          if (!h.alive) continue;
          const isTarget = h.id === ev.targetId;
          if (!isTarget && dist2d(h.x, h.z, ev.x, ev.z) > FAUNA_SIGNAL_HEAR_M) continue;
          this.#emitTo(h.id, 'faunaSignal', {
            ...ev, denouncedSelf: isTarget,
            targetName: target?.name ?? null,
          });
        }
      } else if (ev.type === 'predatorTelegraph' || ev.type === 'predatorFear') {
        if (ev.targetId && this.humans.has(ev.targetId)) this.#emitTo(ev.targetId, ev.type, ev);
      }
    }
  }
  #actors() { return [...this.humans.values(), ...this.bots]; }

  defaultInputFor(actor) {
    return { seq: actor.lastSeq, dx: 0, dy: 0, yaw: actor.yaw, pitch: 0, fire: false, ads: false, sprint: false, crouch: false, prone: false, jump: false, interact: false, reload: false, medkit: false, throw: false, gloo: false, ability: false, slot: 0 };  }

  // ---------- passo de ator (idêntico à sim offline) ----------
  #stepActor(a, input, dt) {
    a.cooldown = Math.max(0, a.cooldown - dt);
    // Fase 8 — avanço da habilidade no TEMPO DO ATOR (dt do input), como reloadT/cooldown:
    // 3 inputs/tick × 1/30s = 0,1s por tick — igual à sim offline (1 passo = 1/30s)
    this.#advanceAbilityState(a, dt);
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) this.#finishReload(a); }
    a.yaw = input.yaw; a.pitch = input.pitch ?? 0;
    // Fase 8 — derivadas da habilidade ativa (velocidade/dash/precisão),
    // mesma matemática da sim offline; stepActorMovement consome o orçamento do dash.
    this.#applyAbilityDerivatives(a);
    stepActorMovement(a, input, dt, this.physicsWorld);
    if (a.landed) {
      a.landed = false;
      if (!a.isBot) this.#emitTo(a.id, 'land', { x: a.x, z: a.z });
    }
    const airborne = !!a.dropPhase; // sem combate/coleta no ar (Fase 4)
    if (a.zexChannel) this.#advanceZexChannel(a, dt);
    // Caído: cancela channeling; permite apenas autocuidado com medkit.
    if (a.knocked) {
      if (a.zexChannel) this.#cancelZexChannel(a, 'knocked');
      if (input.medkit) this.#useMedkit(a);
      return;
    }
    // Fase 8 — dash: devolve o orçamento remanescente ao estado e encerra ao esgotar
    this.#syncDashBudget(a);
    // Fase 7 — revive: aliado de pé segura INTERAGIR perto de companheiro caído.
    // Sem squad (solo), a seleção permite ajudar qualquer jogador próximo.
    if (input.interact) this.#tryRevive(a, dt);
    if (!airborne) {
      const w = WEAPONS3D[a.weapon] ?? WEAPONS3D.g19;
      if (input.reload) this.#tryReload(a);
      if (input.medkit) this.#useMedkit(a);
      if (input.interact) this.#interact(a); else a.interactLatch = false; // Fase 25 — soltou E: rearma
      if (input.throw) this.#throwFrag(a);
      if (input.gloo) this.#deployGloo(a);
      if (input.equip) this.#equipWeapon(a, input.equip);
      if (input.useItem) this.#usePackbagItem(a, input.useItem);
      if (input.eat) this.#usePackbagItem(a, 'racao');
      if (input.drink) this.#usePackbagItem(a, 'agua');
      if (input.slot && a.slots[input.slot] && input.slot !== a.activeSlot) this.#switchSlot(a, input.slot);
      // Task 53 — protocolo ZU: nenhum ATAQUE antes do desbloqueio (paridade 1:1)
      if (this.#combatLocked()) { /* sem ataque durante o grace */ }
      else if (input.fire && w.category === 'melee') this.#meleeSwing(a, w);
      else if (input.fire) this.#fire(a, w);
      if (input.ability) this.#activateAbility(a); // Fase 8 — habilidade autoritativa
    }
  }

  // ---------- Fase 8 — habilidades por operativo (autoridade do servidor) ----------
  #applyAbilityDerivatives(a) {
    const ability = getOperativeAbility(a.operativeId);
    const st = a.abilityState;
    const active = st.activeT > 0;
    a.abilitySpeedMultiplier = active && (ability.effect === 'speed' || ability.effect === 'dash')
      ? ability.parameters.speedMultiplier : 1;
    a.abilityDistanceBudget = active && ability.effect === 'dash' ? st.distanceRemaining : undefined;
    a.abilityAccuracyMultiplier = active && ability.effect === 'precision' ? ability.parameters.accuracyMultiplier : 1;
  }
  #syncDashBudget(a) {
    const ability = getOperativeAbility(a.operativeId);
    if (ability.effect !== 'dash' || a.abilityState.activeT <= 0) return;
    a.abilityState.distanceRemaining = a.abilityDistanceBudget ?? 0;
    if (a.abilityState.distanceRemaining <= 0.001) a.abilityState.activeT = 0;
    delete a.abilityDistanceBudget;
  }
  #advanceAbilityState(a, dt) {
    const st = a.abilityState;
    if (!st) return;
    st.cooldownT = Math.max(0, st.cooldownT - dt);
    if (st.activeT > 0) {
      st.activeT -= dt;
      if (st.activeT <= 0) {
        st.activeT = 0;
        if (st.effect === 'temporaryArmor') a.temporaryArmor = 0;
        st.effect = null;
        st.targetTerminalId = null;
        st.targetIds = [];
      }
    }
    // marca de recon expira (apenas alvos recebem revealedTicks)
    if (a.revealedTicks > 0) a.revealedTicks = Math.max(0, a.revealedTicks - dt);
  }
  #activateAbility(a) {
    const ability = getOperativeAbility(a.operativeId);
    const state = a.abilityState;
    if (!this.started || !a.alive || a.knocked || a.dropPhase || state.cooldownT > 0) return false;
    if (ability.effect === 'heal' && a.life >= 100) {
      this.#emitTo(a.id, 'abilityUnavailable', { reason: 'life_full', name: ability.name });
      return false;
    }

    const params = ability.parameters;
    state.effect = ability.effect;
    state.cooldownT = ability.cooldownSeconds;
    state.activeT = ability.durationSeconds;
    state.distanceRemaining = params.maxDistance ?? 0;
    state.originX = a.x; state.originZ = a.z;
    state.targetIds = []; state.targetTerminalId = null;
    let details = {};
    const others = () => this.#actors().filter((o) => o !== a && o.alive && !(this.squad && o.squad && o.squad === a.squad));

    if (ability.effect === 'heal') {
      const healed = Math.min(params.heal, 100 - a.life);
      a.life += healed;
      details.healed = healed;
    } else if (ability.effect === 'recon') {
      const targets = others().filter((o) => o.isBot && dist2d(a.x, a.z, o.x, o.z) <= params.radius);
      for (const bot of targets) bot.revealedTicks = params.revealSeconds;
      state.targetIds = targets.map((bot) => bot.id);
      details.targets = targets.length;
    } else if (ability.effect === 'stun') {
      const targets = others().filter((o) => o.isBot && dist2d(a.x, a.z, o.x, o.z) <= params.radius);
      for (const bot of targets) bot.ai.stunT = Math.max(bot.ai.stunT ?? 0, params.stunSeconds);
      details.targets = targets.length;
    } else if (ability.effect === 'temporaryArmor') {
      a.temporaryArmor = params.armor;
    } else if (ability.effect === 'ringRead' || ability.effect === 'ringForecast') {
      // Fase 61/Task 65 — leitura no CÂNON: segundos até a PRÓXIMA FASE oficial
      // + raio-alvo dela (paridade 1:1 com sim3d).
      const zNow = phaseStateAt(this.zone, this.zoneElapsed);
      const next = this.zone[Math.min(this.zone.length - 1, (zNow?.index ?? 0) + 1)];
      details.nextPulseSeconds = next ? Math.max(0, next.startAt - this.zoneElapsed) / ringPaceForAlive(this.scenario.id, this.#actors().filter((o) => o.alive && !o.extractedOut).length) : 0;
      details.targetRadius = zNow ? (this.ring.radius > (next?.radius ?? 42) ? (next?.radius ?? this.ring.radius) : this.ring.radius) : this.ring.radius;
    } else if (ability.effect === 'terminalScan') {
      const terminal = this.terminals.filter((item) => item.active)
        .sort((x, y) => dist2d(a.x, a.z, x.x, x.z) - dist2d(a.x, a.z, y.x, y.z))[0];
      if (terminal) {
        state.targetTerminalId = terminal.id;
        details.terminalLabel = terminal.label || terminal.id;
        details.terminalDistance = Math.round(dist2d(a.x, a.z, terminal.x, terminal.z));
      }
    }

    // evento para o autor (HUD/feed) e para humanos próximos (feedback de presença)
    for (const h of this.humans.values()) {
      if (!h.alive && h.id !== a.id) continue;
      if (h.id !== a.id && dist2d(h.x, h.z, a.x, a.z) > 90) continue;
      this.#emitTo(h.id, 'ability', {
        operativeId: ability.operativeId, by: a.name, isSelf: h.id === a.id,
        name: ability.name, effect: ability.effect,
        durationSeconds: ability.durationSeconds, cooldownSeconds: ability.cooldownSeconds,
        description: ability.description,
        x: a.x, y: a.y, z: a.z, // Fase 9 — posição p/ VFX/SFX (aura no caster remoto)
        ...details,
      });
    }
    if (ability.durationSeconds === 0) state.effect = null;
    return true;
  }

  // ---------- arremessáveis táticos (Fase 4) ----------
  #throwFrag(a) {
    if ((a.inventory.frag ?? 0) <= 0 || a.reloadT > 0) return;
    a.inventory.frag--;
    const g = throwFragProjectile(a, this.nextThrowableId++);
    this.grenades.push(g);
    if (!a.isBot) this.#emitTo(a.id, 'frag', { owner: a.id, x: g.x, y: g.y, z: g.z });
    for (const h of this.humans.values()) {
      if (h.id === a.id || !h.alive) continue;
      if (dist2d(h.x, h.z, a.x, a.z) < 90) this.#emitTo(h.id, 'frag', { owner: a.id, x: g.x, y: g.y, z: g.z, isBot: a.isBot });
    }
  }
  #deployGloo(a) {
    if ((a.inventory.gloo ?? 0) <= 0) return;
    const place = glooDeployPlacement(a);
    const probe = { ...place, id: 'probe' };
    const box = glooCollider(probe);
    for (const c of this.physicsWorld.colliders) {
      if (c.noBlock) continue;
      const overlap = box.minX < c.maxX && box.maxX > c.minX && box.minZ < c.maxZ && box.maxZ > c.minZ && box.yMin < c.yMax && GLOO.h > c.yMin;
      if (overlap) return;
    }
    a.inventory.gloo--;
    const wall = { id: this.nextThrowableId++, x: place.x, z: place.z, rot: place.rot, hp: GLOO.hp, age: 0, active: true, owner: a.id };
    this.walls.push(wall);
    this.syncPhysicsWorld();
    // deploy é global (a parede é visível/replicada para todos)
    for (const h of this.humans.values()) {
      if (!h.alive) continue;
      this.#emitTo(h.id, 'gloo', { owner: a.id, id: wall.id, x: wall.x, z: wall.z, rot: wall.rot, isBot: a.isBot });
    }
  }
  // Mina terrestre autoritativa (Lucas 2026-12-28, paridade sim offline):
  // toque planta no chão à frente e consome inventory.mine; protocolo 15 s
  // trava plantar e detonar; sem estoque/teto atingido = false honesto.
  #placeMine(a) {
    if (this.#combatLocked()) return false; // protocolo 15 s: sem ataque
    if ((a.inventory.mine ?? 0) <= 0) return false;
    const own = this.mines.filter((m) => m.owner === a.id).length;
    if (own >= PACKBAG_MINE.maxArmed) return false;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    const x = a.x + fx * PACKBAG_MINE.forward, z = a.z + fz * PACKBAG_MINE.forward;
    const gy = groundHeightAt(this.world, x, z);
    const y = Math.abs(gy - (a.y ?? 0)) <= 1.5 ? gy : (a.y ?? 0);
    a.inventory.mine--;
    const mine = { id: this.nextThrowableId++, x, y, z, owner: a.id, armT: PACKBAG_MINE.armSeconds, armed: false };
    this.mines.push(mine);
    if (!a.isBot) this.#emitTo(a.id, 'minePlaced', { id: mine.id, x, y, z, owner: a.id, left: a.inventory.mine, armedCount: own + 1 });
    return true;
  }
  // Gatilho: armada + ator não-dono (fora do esquadrão do dono) no raio
  // detona pelo #detonate da granada — defesa antes da vitalidade (#damage).
  #stepMines(dt) {
    if (!this.mines.length) return;
    const actors = this.#actors();
    for (const m of this.mines) {
      if (!m.armed) {
        m.armT = Math.max(0, (m.armT ?? 0) - dt);
        if (m.armT <= 0) m.armed = true;
        continue;
      }
      if (this.#combatLocked()) continue; // protocolo 15 s: sem detonação
      const owner = actors.find((a) => a.id === m.owner);
      const foe = actors.some((a) => a.alive && !a.extractedOut && !a.trainOnboard
        && a.id !== m.owner
        && !(owner?.squad && a.squad === owner.squad)
        && Math.abs((a.y ?? 0) - m.y) <= 2
        && dist2d(a.x, a.z, m.x, m.z) <= PACKBAG_MINE.triggerRadius);
      if (!foe) continue;
      m.dead = true;
      this.#detonate({ x: m.x, y: m.y + 0.15, z: m.z, owner: m.owner, kind: 'mina' });
    }
    this.mines = this.mines.filter((m) => !m.dead);
  }
  #stepThrowables(dt) {
    this.#stepMines(dt);
    for (const g of this.grenades) {
      stepFragProjectile(g, dt, this.physicsWorld.colliders);
      if (g.fuse <= 0) { g.dead = true; this.#detonate(g); }
    }
    this.grenades = this.grenades.filter((g) => !g.dead);
    let changed = false;
    for (const w of this.walls) {
      if (!w.active) continue;
      w.age += dt;
      if (w.hp <= 0 || w.age >= GLOO.duration) {
        w.active = false; changed = true;
        for (const h of this.humans.values()) {
          if (!h.alive) continue;
          if (dist2d(h.x, h.z, w.x, w.z) < 110) this.#emitTo(h.id, 'glooDown', { id: w.id, destroyed: w.hp <= 0 });
        }
      }
    }
    if (changed) this.syncPhysicsWorld();
    // Fase 25 — sweep de folhas (mesma regra da sim offline): hp ≤ 0 por
    // qualquer caminho => destroyed + doorDown GLOBAL p/ todos os humanos.
    this.#stepDoors();
    // Fase 26 — sweep do VIDRO (hp ≤ 0 => destroyed + windowDown GLOBAL)
    this.#stepWindows();
  }
  #stepDoors() {
    let changed = false;
    for (const d of this.doors) {
      if (d.destroyed) continue;
      if (d.hp <= 0) {
        d.destroyed = true; d.open = false; changed = true;
        this.#emitAll('doorDown', { id: d.id, x: d.x, z: d.z, y: d.yMin, kind: d.kind, rot: d.rot });
      }
    }
    if (changed) this.syncPhysicsWorld();
  }
  // Fase 26 — sweep do vidro: hp ≤ 0 por qualquer caminho (bala/melee/explosão)
  // => destroyed + windowDown GLOBAL p/ todos os humanos.
  #stepWindows() {
    let changed = false;
    for (const w of this.windows) {
      if (w.destroyed) continue;
      if (w.hp <= 0) {
        w.destroyed = true; changed = true;
        this.#emitAll('windowDown', { id: w.id, x: w.x, z: w.z, y: w.y0, kind: w.kind, rot: w.rot });
      }
    }
    if (changed) this.syncPhysicsWorld();
  }
  #detonate(g) {
    // Fauna espanta com a explosão autoritativa (mesmo estímulo da sim)
    if (this.fauna) queueFaunaSoundStimulus(this.fauna, 'explosion', { x: g.x, z: g.z, owner: g.owner });
    const actors = this.#actors();
    for (const a of actors) {
      if (!a.alive) continue;
      const dmg = explosionDamage(g.x, g.y, g.z, a, this.physicsWorld.colliders);
      if (dmg <= 0) continue;
      const finalDmg = this.#damage(a, dmg, g.owner === a.id ? null : g.owner, 'explosion');
      // Fase 27 — número de dano da explosão p/ o DONO da granada (paridade com
      // a sim offline): mesmo contrato do 'hit' de bala (kind distingue o FX —
      // cliente mostra só o número, sem hitmarker/flesh que a explosão já cobre)
      if (g.owner && g.owner !== a.id) {
        const owner = this.humans.get(g.owner);
        if (owner && dist2d(owner.x, owner.z, a.x, a.z) < 110) {
          this.#emitTo(g.owner, 'hit', { x: a.x, y: a.y + 1, z: a.z, victim: a.id, head: false, damage: Math.round(finalDmg ?? dmg), owner: g.owner, kind: 'explosion', zone: 'body' });
        }
      }
    }
    let changed = false;
    for (const w of this.walls) {
      if (!w.active) continue;
      const box = glooCollider(w);
      const cx = clamp(g.x, box.minX, box.maxX), cz = clamp(g.z, box.minZ, box.maxZ);
      const cy = clamp(g.y, box.yMin, box.yMax);
      const d = Math.hypot(g.x - cx, g.y - cy, g.z - cz);
      if (d <= FRAG.radius) { w.hp -= FRAG.damage * (1 - d / FRAG.radius) * 2; changed = true; }
    }
    // Fase 25 — granada desgasta PORTAS no raio: HOTFIX pós-merge #185 — o
    // hunk antigo (vocabulário hw/hd/active em doorways → NaN) foi REMOVIDO;
    // a quebra canônica da explosão vive no bloco de baixo (doorBoxCollider +
    // #damageDoor, mesma atenuação das gloo).
    if (changed) {
      for (const w of this.walls) {
        if (w.active && w.hp <= 0) {
          w.active = false;
          for (const h of this.humans.values()) {
            if (!h.alive) continue;
            if (dist2d(h.x, h.z, w.x, w.z) < 110) this.#emitTo(h.id, 'glooDown', { id: w.id, destroyed: true });
          }
        }
      }
      this.syncPhysicsWorld();
    }
    // Fase 25 — explosão estilhaça folhas no raio (mesma atenuação das gloo)
    for (const d of this.doors) {
      if (d.destroyed) continue;
      const box = doorBoxCollider(d);
      if (!box) continue;
      const cx = clamp(g.x, box.minX, box.maxX), cz = clamp(g.z, box.minZ, box.maxZ);
      const cy = clamp(g.y, box.yMin, box.yMax);
      const dd = Math.hypot(g.x - cx, g.y - cy, g.z - cz);
      if (dd <= FRAG.radius) this.#damageDoor(d, FRAG.damage * (1 - dd / FRAG.radius) * 2, g.owner);
    }
    // Fase 26 — explosão ESTILHAÇA o vidro no raio (mesma atenuação da porta ×2)
    for (const pane of this.windows) {
      if (pane.destroyed) continue;
      const box = windowBoxCollider(pane);
      if (!box) continue;
      const cx = clamp(g.x, box.minX, box.maxX), cz = clamp(g.z, box.minZ, box.maxZ);
      const cy = clamp(g.y, box.yMin, box.yMax);
      const dd = Math.hypot(g.x - cx, g.y - cy, g.z - cz);
      if (dd <= FRAG.radius) this.#damageWindow(pane, FRAG.damage * (1 - dd / FRAG.radius) * 2, g.owner);
    }
    // explosão é evento global próximo (flash/áudio/shake)
    for (const h of this.humans.values()) {
      if (!h.alive) continue;
      if (dist2d(h.x, h.z, g.x, g.z) < 130) this.#emitTo(h.id, 'explosion', { x: g.x, y: g.y, z: g.z, owner: g.owner, kind: g.kind ?? 'frag' });
    }
  }
  #usePackbagItem(a, itemId) {
    if (!a.alive) return false;
    if (packbagIsDefense(itemId)) {
      // Um por tipo, não acumulativo (paridade offline): toque escolhe o
      // próximo nível possuído, substituindo o anterior do mesmo tipo.
      a.defenseLevels = packbagDefenseNormalize(
        a.defenseLevels ?? a.defenseEquipped ?? { colete: true, capacete: true }, a.gear);
      const next = packbagDefenseNextLevel(
        a.defenseLevels[itemId], packbagDefenseOwnedMax(itemId, a.gear));
      const oldMax = a.defenseMax ?? packbagDefenseTotal(a.defenseLevels, a.gear);
      a.defenseLevels = packbagDefenseChoose(a.defenseLevels, itemId, next, a.gear);
      a.defenseEquipped = Object.fromEntries(
        Object.entries(a.defenseLevels).map(([id, lv]) => [id, !!lv]));
      a.defenseMax = packbagDefenseTotal(a.defenseLevels, a.gear);
      a.armor = Math.max(0, Math.min(a.defenseMax, (a.armor ?? 0) + (a.defenseMax - oldMax)));
      if (!a.isBot) this.#emitTo(a.id, 'packbagUse', { item: itemId, equipped: !!next, level: next, defense: a.armor, defenseMax: a.defenseMax });
      return true;
    }
    if (itemId === 'mascara-gas') {
      a.gasMaskEquipped = !a.gasMaskEquipped; a.zuGasMask = a.gasMaskEquipped;
      if (!a.isBot) this.#emitTo(a.id, 'packbagUse', { item: itemId, equipped: a.gasMaskEquipped });
      return true;
    }
    if (itemId === 'granada') { const before=a.inventory.frag ?? 0; this.#throwFrag(a); return (a.inventory.frag ?? 0) < before; }
    if (itemId === 'gloo') { const before=a.inventory.gloo ?? 0; this.#deployGloo(a); return (a.inventory.gloo ?? 0) < before; }
    if (itemId === 'mina') return this.#placeMine(a);
    if (itemId === 'agua' || itemId === 'racao') {
      // Cantil/ração SELECIONÁVEIS (Lucas 2026-12-28, paridade sim offline):
      // seleciona de verdade e restaura abaixo do teto; cheio, continua
      // selecionado com feedback (selected/full) — nunca toque morto.
      // Infinitos no coldre: nada é consumido.
      a.packbagSelected = packbagVitalsSelect(a.packbagSelected, itemId);
      const key = itemId === 'agua' ? 'thirst' : 'hunger';
      const cur = Number.isFinite(a[key]) ? a[key] : 100;
      const full = cur >= 100;
      // Mesma restauração da sim offline (eatFood/drinkWater, coldre
      // infinito): +28 fome / +32 sede com cooldown — sem +35 divergente.
      let restored = 0;
      if (!full) {
        const r = itemId === 'agua' ? drinkWater(a, { infinite: true }) : eatFood(a, { infinite: true });
        restored = r.ok ? r.restored : 0;
      }
      if (!a.isBot) this.#emitTo(a.id, 'packbagUse', { item: itemId, selected: true, full, restored, hunger: a.hunger, thirst: a.thirst, life: a.life, stamina: a.stamina });
      return true;
    }
    if (itemId === 'kit') { const before=a.inventory.medkit; this.#useMedkit(a); return a.inventory.medkit < before; }
    if (itemId === 'bandagem') {
      if ((a.inventory.bandage ?? 0) <= 0 || a.life >= 100) return false;
      a.inventory.bandage--; a.life = Math.min(100, a.life + Math.round(packbagMedicineHeal('bandagem', 100) * hungerRecoveryMul(a.hunger))); // 50% (25% se fome <= 50%)
    } else if (itemId === 'adrenalina') {
      // Kit de medicamentos: recupera 25% da Vitallity, número limitado.
      if ((a.inventory.adrenaline ?? 0) <= 0 || a.life >= 100) return false;
      a.inventory.adrenaline--; a.life = Math.min(100, a.life + Math.round(packbagMedicineHeal('adrenalina', 100) * hungerRecoveryMul(a.hunger))); // 25% (metade se fome <= 50%)
    } else if (itemId === 'energetico') {
      // Como água: constante/infinito, recupera 200 de fôlego até o teto.
      if ((a.stamina ?? 100) >= 100) return false;
      a.stamina = Math.min(100, (a.stamina ?? 0) + PACKBAG_ENERGETICO_RECOVERY);
    } else return false;
    if (!a.isBot) this.#emitTo(a.id, 'packbagUse', { item: itemId, life: a.life, stamina: a.stamina });
    return true;
  }
  // Packbag online: armas do QG + faca do coldre + Kravmaga nata (whitelist).
  #equipWeapon(a, weaponId) {
    if (!['g19', 'm4', 'shotgun', 'faca', 'kravmaga'].includes(weaponId)) {
      this.#emitTo(a.id, 'equipRejected', { weapon: weaponId ?? null, reason: 'not_allowed' });
      return false;
    }
    // Retry com novo seq da arma já equipada é idempotente, sem recontabilizar munição.
    if (a.weapon === weaponId) return true;
    const w = WEAPONS3D[weaponId];
    a.packbagGranted ??= {};
    if (w.ammo !== 'none' && !a.packbagGranted[weaponId] && !(a.inventory.ammo[w.ammo] > 0)) {
      a.inventory.ammo[w.ammo] = Math.max(a.inventory.ammo[w.ammo] || 0, 100); // 100 por arma nível 1
      a.packbagGranted[weaponId] = true;
    }
    let slot = [1, 2, 3, 4, 5].find((s) => a.slots[s] === weaponId);
    if (!slot) { slot = [2, 4].find((s) => !a.slots[s]) ?? (a.activeSlot === 2 ? 1 : 2); a.slots[slot] = weaponId; }
    this.#switchSlot(a, slot);
    return true;
  }
  #switchSlot(a, slot) {
    const old = WEAPONS3D[a.weapon];
    if (old && old.ammo !== 'none') a.inventory.ammo[old.ammo] = (a.inventory.ammo[old.ammo] || 0) + a.ammoMag;
    a.activeSlot = slot; a.weapon = a.slots[slot];
    a.weaponSkin = null; // skin pertence à arma coletada, não ao slot
    // Combate (paridade): anexos da arma guardada voltam ao bolso e
    // re-instalam na arma nova (mesma regra da sim offline).
    if (a.weaponAttachments?.length) {
      for (let i = 0; i < a.weaponAttachments.length; i++) {
        if (a.attachmentBag.length < 4) {
          a.attachmentBag.push(a.weaponAttachments[i]);
          (a.attachmentBagRarities ??= []).push(a.attachmentRarities?.[i] ?? 'INCOMUM');
        }
      }
      a.weaponAttachments = [];
      a.attachmentRarities = [];
    }
    a.mythicKills = 0; a.mythicStage = 0;
    this.#installBagAttachments(a);
    this.#recalcAttachStats(a);
    const w = WEAPONS3D[a.weapon];
    a.ammoMag = Math.min(this.#magCap(a, w), a.inventory.ammo[w.ammo] || 0);
    if (a.inventory.ammo[w.ammo] > 0) a.inventory.ammo[w.ammo] -= a.ammoMag;
    a.reloadT = 0;
    if (!a.isBot) this.#emitTo(a.id, 'weaponSwitch', { weapon: a.weapon });
  }

  // ---------- Fase 32 — economia de sobrevivência dos bots (espelho da sim) ----------
  // MESMOS números (BOT_SURVIVAL) e MESMAS regras da trilha offline — a decisão
  // de "vale a pena" é #botWantsItem; a coleta usa o #pickup autoritativo local.
  #botWantsItem(b, it) {
    // Combate (paridade): #pickup da sala suporta gear/anexos como offline —
    // bot online também sobe de colete e instala anexo.
    switch (it.kind) {
      case 'weapon': {
        // F36 — dano de REFERÊNCIA com chumbo (paridade 1:1 com a sim offline):
        // SG-12 16×7 = 112 ponto-cego — a escopeta é upgrade legítimo p/ o bot.
        const cur = WEAPONS3D[b.weapon], nxt = WEAPONS3D[it.weaponId || it.id];
        const ref = (x) => (x ? x.damage * (x.pellets ?? 1) : 0);
        return !!nxt && (!cur || ref(nxt) > ref(cur)); // anti-rebaixamento (regra do #pickup)
      }
      case 'attachment': return (b.attachmentBag?.length ?? 0) < 4;
      case 'consumable': return (b.inventory.medkit ?? 0) < 5;
      case 'armor': return b.armor < 100;
      case 'helmet': return (b.gear?.helmet ?? 0) < GEAR_LIMITS.helmet;
      case 'vest': return (b.gear?.vest ?? 0) < GEAR_LIMITS.vest;
      case 'pack': return (b.gear?.pack ?? 0) < GEAR_LIMITS.pack;
      case 'frag': return (b.inventory.frag ?? 0) < FRAG.cap;
      case 'gloo': return (b.inventory.gloo ?? 0) < GLOO.cap;
      default: return false; // ammo (reserva infinita), resource e demais — bots não carregam
    }
  }
  #botLootInterest(b) {
    if ((b.ai.lootCd ?? 0) > 0) return null;
    let best = null, bestD = BOT_SURVIVAL.sense;
    for (const it of this.loot) {
      if (!it.active || !this.#botWantsItem(b, it)) continue;
      if (Math.abs(it.y - b.y) > BOT_SURVIVAL.yBand) continue;
      const d = dist2d(it.x, it.z, b.x, b.z);
      if (d < bestD) { bestD = d; best = it; }
    }
    return best ? { x: best.x, z: best.z } : null;
  }
  #botSurvival(b, dt, sees, bestD) {
    for (const k of ['lootCd', 'medkitCd', 'fragCd', 'glooCd']) {
      if ((b.ai[k] ?? 0) > 0) b.ai[k] -= dt;
    }
    // COLETA por proximidade (mesmo alcance do #interact do jogador)
    if ((b.ai.lootCd ?? 0) <= 0) {
      const item = this.loot.find((it) => it.active && dist2d(it.x, it.z, b.x, b.z) < BOT_SURVIVAL.collect
        && Math.abs(it.y - b.y) < BOT_SURVIVAL.yBand && this.#botWantsItem(b, it));
      if (item) {
        item.active = false;
        this.#pickup(b, item);
        b.ai.lootCd = BOT_SURVIVAL.lootCd;
      }
    }
    // CURA: ferido e SEM alvo visível (cura sob fogo é para o jogador)
    if ((b.ai.medkitCd ?? 0) <= 0 && sees === false && b.life > 0 && b.life < BOT_SURVIVAL.medkitBelow
      && (b.inventory.medkit ?? 0) > 0) {
      this.#useMedkit(b);
      b.ai.medkitCd = BOT_SURVIVAL.medkitCd;
    }
    // FRAG: alvo visível na banda útil — cadência humana (rng da seed)
    if (sees && bestD >= BOT_SURVIVAL.fragMin && bestD <= BOT_SURVIVAL.fragMax
      && (b.inventory.frag ?? 0) > 0 && (b.ai.fragCd ?? 0) <= 0
      && this.rng.next() < BOT_SURVIVAL.fragChance) {
      this.#throwFrag(b);
      b.ai.fragCd = BOT_SURVIVAL.fragCdMin + this.rng.next() * BOT_SURVIVAL.fragCdVar;
    }
    // GLOO: defesa quando ferido sob fogo — parede à frente do engajamento
    if (sees && b.life < BOT_SURVIVAL.glooBelow && (b.inventory.gloo ?? 0) > 0
      && (b.ai.glooCd ?? 0) <= 0 && this.rng.next() < BOT_SURVIVAL.glooChance) {
      this.#deployGloo(b);
      b.ai.glooCd = BOT_SURVIVAL.glooCdMin + this.rng.next() * BOT_SURVIVAL.glooCdVar;
    }
  }

  // ---------- IA dos bots (engajar → caçar → patrulhar) ----------
  #stepBot(b, dt) {
    // Task 53 — a bordo do trem: bots não se movem/atacam (desembarcam na porta
    // determinística ou na chegada — #stepTrainProtocol).
    if (b.trainOnboard) { b.moving = false; return; }
    // Fase 8 — atordoado (Pulso de Desarme): bot congelado, sem mover/atirar
    if ((b.ai.stunT ?? 0) > 0) { b.ai.stunT -= dt; b.moving = false; return; }
    // Fase 7 — caído: rasteja rumo ao centro do anel, sem combate
    if (b.knocked) {
      const ang = Math.atan2(b.x, b.z); // yaw apontando para o centro (frente = -Z)
      b.yaw += Math.atan2(Math.sin(ang - b.yaw), Math.cos(ang - b.yaw)) * Math.min(1, dt * 4);
      this.#stepActor(b, { dx: 0, dy: -0.5, yaw: b.yaw, pitch: 0 }, dt);
      return;
    }
    // Fase 4 — na queda: deriva para o destino de aterrissagem, sem combate
    if (b.dropPhase) {
      const tx = b.dropTarget?.x ?? 0, tz = b.dropTarget?.z ?? 0;
      const inAngle = Math.atan2(-(tx - b.x), -(tz - b.z));
      b.yaw += Math.atan2(Math.sin(inAngle - b.yaw), Math.cos(inAngle - b.yaw)) * Math.min(1, dt * 4);
      const dist = dist2d(b.x, b.z, tx, tz);
      this.#stepActor(b, { dx: 0, dy: dist > 6 ? -1 : 0, yaw: b.yaw, pitch: 0 }, dt);
      return;
    }
    // alvo: ator vivo mais próximo com linha de visão
    // Fase 7 — ignora o próprio esquadrão; prioriza alvos de pé (caídos só quando
    // não há ninguém de pé à vista — finalização). Bots online não resgatam.
    let target = null, bestD = BOT_SIGHT;
    // Fase 10 — parâmetros efetivos do ator: oficiais usam a tabela de elite
    const C = b.combat ?? BOT_COMBAT;
    for (const passKnocked of [false, true]) {
      for (const other of this.#actors()) {
        if (other === b || !other.alive || other.extractedOut || !!other.knocked !== passKnocked) continue;
        // Fase 9 — paraquedistas intocáveis: queda livre e chute alto fora da seleção
        if (!botCanEngage(other)) continue;
        // Fase 8 — Véu Crepuscular: alvo ocultado é invisível para a IA
        if (other.abilityState?.effect === 'concealment' && other.abilityState.activeT > 0) continue;
        if (this.squad && other.squad === b.squad) continue;
        const d = dist2d(b.x, b.z, other.x, other.z);
        if (d < bestD && this.#hasLos(b, other)) { bestD = d; target = other; }
      }
      if (target) break;
    }
    b.ai.think -= dt;
    if (target) { b.ai.state = 'engage'; b.ai.lostT = 0; b.ai.lx = target.x; b.ai.lz = target.z; b.ai.targetId = target.id; }
    else if (b.ai.state === 'engage') { b.ai.lostT += dt; if (b.ai.lostT > 5) b.ai.state = 'hunt'; }
    if (b.ai.think <= 0) {
      b.ai.think = 0.4 + this.rng.next() * 0.5;
      if (b.ai.state !== 'engage' && (!b.ai.waypoint || (dist2d(b.x, b.z, b.ai.waypoint.x, b.ai.waypoint.z) < 6 && !this.#doorSeparated(b, b.ai.waypoint)))) {
        // Fase 25 — patrulha INVADE interiores (1/3): spot dentro do anel útil
        const spots = this.interiorLootSpots;
        let picked = false;
        if (spots.length && this.rng.next() < 0.34) {
          const sp = spots[(this.rng.next() * spots.length) | 0];
          if (dist2d(sp.x, sp.z, this.ring.x, this.ring.z) <= this.ring.radius * 0.92) {
            b.ai.waypoint = { x: sp.x, z: sp.z };
            picked = true;
          }
        }
        if (!picked) {
          const ang = this.rng.next() * Math.PI * 2, rr = this.rng.next() * this.ring.radius * 0.85;
          const wlim = Math.round(190 * linearScaleFor(this.scenario.id));
          b.ai.waypoint = { x: clamp(this.ring.x + Math.cos(ang) * rr, -wlim, wlim), z: clamp(this.ring.z + Math.sin(ang) * rr, -wlim, wlim) };
        }
      }
    }
    let tx, tz, run = 0.62;
    // Fase 31 — abertura de JANELA bot↔alvo: `livePane` decide o TIRO; o LATCH
    // segura a APROXIMAÇÃO até a posição de tiro fixa (MESMA regra da sim
    // offline) — solta a <2 m, no timeout de 6 s, se o painel sumiu ou o alvo trocou.
    let paneCross = target ? windowPaneOnSegment(b.x, b.y + 1.6, b.z, target.x, target.y + 1.6, target.z, this.windows) : null;
    if (paneCross) { b.ai.winLatch = paneCross.pane.id; b.ai.winLatchTarget = target.id; b.ai.winLatchT = 0; }
    else if (b.ai.winLatch) {
      b.ai.winLatchT = (b.ai.winLatchT ?? 0) + dt;
      const lp = this.windows.find((w) => w.id === b.ai.winLatch);
      if (!lp || b.ai.winLatchT > 6 || (target && target.id !== b.ai.winLatchTarget)) b.ai.winLatch = null;
      else paneCross = { pane: lp, t: Math.hypot(lp.x - b.x, lp.z - b.z) };
    }
    if (b.ai.state === 'engage' && target && (!this.extraction?.active || bestD < 24)) { // extração é o objetivo; combate só de perto
      // Fase 31 — alvo visível POR UMA JANELA: caminha até a posição de TIRO no
      // vão e fica PLANTADO (run 0) atirando pelo buraco (MESMA regra offline).
      if (paneCross) {
        const pw = paneCross.pane;
        const side = Math.sign((b.x - pw.x) * pw.nx + (b.z - pw.z) * pw.nz) || 1;
        tx = pw.x + pw.nx * side * 2.4;
        tz = pw.z + pw.nz * side * 2.4;
        run = Math.hypot(pw.x - b.x, pw.z - b.z) > 2.0 ? 1 : 0;
      } else {
        const ideal = 16;
        const away = bestD < ideal ? -1 : 1;
        b.ai.strafe += dt * 1.7;
        tx = target.x + Math.cos(b.ai.strafe) * away * 6;
        tz = target.z + Math.sin(b.ai.strafe) * away * 6;
        run = 1;
      }
    } else if (b.ai.state === 'hunt' && !this.extraction?.active) {
      tx = b.ai.lx; tz = b.ai.lz;
      if (dist2d(b.x, b.z, tx, tz) < 5) b.ai.state = 'patrol';
    } else if (this.extraction?.active) {
      const z = this.extraction.zone;
      const slot = (parseInt(String(b.id).replace(/\D/g, ''), 10) || 0) % 8;
      const ang = slot / 8 * Math.PI * 2;
      tx = z.x + Math.cos(ang) * z.padRadius * 0.45;
      tz = z.z + Math.sin(ang) * z.padRadius * 0.45;
      run = 1;
    } else { tx = b.ai.waypoint?.x ?? this.ring.x; tz = b.ai.waypoint?.z ?? this.ring.z; }
    // Fase 32 — loot no chão ATRAI em patrol/hunt (MESMA regra da sim offline:
    // não interrompe engajamento — bots online não resgatam, sem cláusula extra)
    if (b.ai.state !== 'engage' && !this.extraction?.active) {
      const want = this.#botLootInterest(b);
      if (want) { tx = want.x; tz = want.z; }
    }
    // Fase 25 — pathing por portas (destino BRUTO, antes do clamp do anel);
    // EM ENGAGE direto (pressiona o vão), patrulha/caça com standoff anti-canto
    const route = this.#doorRoute(b, tx, tz, b.ai.state === 'engage');
    if (route) {
      tx = route.x; tz = route.z;
      if (!route.door.open && dist2d(b.x, b.z, route.door.x, route.door.z) < 2.0) this.#toggleDoor(route.door, b.id);
    } else if (!this.extraction?.active && dist2d(tx, tz, this.ring.x, this.ring.z) > this.ring.radius * 0.92) {
      const ang = Math.atan2(tz - this.ring.z, tx - this.ring.x);
      tx = this.ring.x + Math.cos(ang) * this.ring.radius * 0.85;
      tz = this.ring.z + Math.sin(ang) * this.ring.radius * 0.85;
    }
    const climbJump = run > 0 && botWantsClimb(b, tx, tz, this.physicsWorld);
    if (run > 0 && !climbJump && (!route || dist2d(b.x, b.z, tx, tz) > 4)) {
      const steer = botSteerTarget(b, tx, tz, this.physicsWorld, dt);
      tx = steer.x; tz = steer.z;
      if (steer.stuck && b.ai.state !== 'engage') { b.ai.waypoint = null; b.ai.think = 0; }
    }
    const ax = tx - b.x, az = tz - b.z;
    const inAngle = Math.atan2(-ax, -az);
    b.yaw += Math.atan2(Math.sin(inAngle - b.yaw), Math.cos(inAngle - b.yaw)) * Math.min(1, dt * 6);
    // frente do ator é -Z: para CAMINHAR na direção do yaw o input é dy negativo
    this.#stepActor(b, { dx: 0, dy: -run, yaw: b.yaw, pitch: 0, jump: climbJump }, dt);
    // Fase 32 — coleta/cura/frag/gloo: economia de sobrevivência no step
    // (paridade 1:1 com a sim offline; alvos ocultos nunca chegam aqui)
    this.#botSurvival(b, dt, !!target, bestD);
    const w = WEAPONS3D[b.weapon];
    // Fase 7 — tempo de reação ao adquirir um NOVO alvo antes do 1º tiro
    if (target) {
      if (b.ai.reactTargetId !== target.id) {
        b.ai.reactTargetId = target.id;
        b.ai.reactT = C.reactionMin + this.rng.next() * (C.reactionMax - C.reactionMin);
      }
      b.ai.reactT -= dt;
    } else b.ai.reactTargetId = null;
    if (target && bestD <= w.range && b.cooldown <= 0 && b.reloadT <= 0 && (b.ai.reactT ?? 0) <= 0) { // combate: só dentro do alcance da arma
      // Fase 9 — modificadores contra alvo no ar / pós-pouso (paraquedista protegido)
      let mods = botTargetModifiers(target);
      // Reteste 08-12 — proteção de spawn: nos primeiros 30 s após o
      // desbloqueio, os bots erram mais e causam menos dano contra HUMANOS.
      if (target && this.humans.has(target.id) && (this.spawnProtectUntil ?? 0) > Date.now()) {
        mods = { errMult: mods.errMult * SPAWN_PROTECTION.errMult, dmgMult: mods.dmgMult * SPAWN_PROTECTION.dmgMult };
      }
      // Fase 10 — erro de elite: mesma forma da curva canônica, parâmetros do ator
      const baseErr = C === BOT_COMBAT ? botAimError(bestD) : Math.min(C.aimErrMax, C.aimErrBase + bestD * C.aimErrPerM);
      const err = baseErr * mods.errMult;
      const dmgScale = botDamageScale(bestD) * mods.dmgMult * (C.dmgMult ?? 1);
      // FIX Fase 5: origem do cano passada explicitamente (sem ela, dir.tx - undefined
      // = NaN — os projéteis dos bots nasciam NaN e nunca acertavam ninguém)
      const m = this.#muzzle(b);
      // Fase 31 — tiro pela JANELA na altura do olho (MESMA regra da sim offline):
      // cruza a parede DENTRO da banda do vão — vidro intacto estilhaça (bala
      // consumida), destruído deixa a bala seguir até o alvo exposto.
      const throughWindow = !!paneCross;
      // Reteste 09-12 — paridade com a sim: o erro de mira agora vive no
      // plano PERPENDICULAR ao tiro (base right/up) — mesma magnitude
      // nominal e MESMA distribuição efetiva (Monte Carlo: P(acerto) a
      // 85 m = 0,31 antes e depois). Consome os mesmos 3 draws de rng
      // (o 3º é descartado) para não deslocar a stream determinística.
      const _ox = throughWindow ? b.x : m.x;
      const _oy = throughWindow ? b.y + 1.6 : m.y;
      const _oz = throughWindow ? b.z : m.z;
      const _ty = throughWindow ? target.y + 1.6 : target.y + 1.2;
      let _dx = target.x - _ox, _dy = _ty - _oy, _dz = target.z - _oz;
      const _dl = Math.hypot(_dx, _dy, _dz) || 1; _dx /= _dl; _dy /= _dl; _dz /= _dl;
      let _rx = -_dz, _rz = _dx; // right = dir × (0,1,0)
      const _rl = Math.hypot(_rx, _rz);
      if (_rl < 1e-6) { _rx = 1; _rz = 0; } else { _rx /= _rl; _rz /= _rl; }
      const _ux = -_rz * _dy, _uy = _rz * _dx - _rx * _dz, _uz = _rx * _dy; // up = right × dir
      const _eR = (this.rng.next() - 0.5) * err * 2;
      const _eU = (this.rng.next() - 0.5) * err;
      this.rng.next(); // descartado: mantém a stream (antes: erro longitudinal)
      this.#spawnBullet(b, {
        ox: _ox,
        oy: _oy,
        oz: _oz,
        tx: target.x + _rx * _eR + _ux * _eU,
        ty: _ty + _uy * _eU,
        tz: target.z + _rz * _eR + _uz * _eU,
      }, 0.012, w, dmgScale);
      b.burst = (b.burst ?? 0) + 1;
      if (b.burst >= ((w.category === 'sniper' || w.category === 'shotgun') ? 1 : C.burstMin + Math.floor(this.rng.next() * (C.burstMax - C.burstMin + 1)))) {
        b.burst = 0; b.cooldown = C.burstCooldownMin + this.rng.next() * (C.burstCooldownMax - C.burstCooldownMin);
        if (this.rng.next() < C.reloadChance) b.reloadT = w.reload;
      } else b.cooldown = 1 / w.fireRate;
      // Combate: som do tiro de bot entregue até o audibleRange da arma
      // (> alcance de dano) p/ todo humano no raio — bot×bot também se ouve.
      {
        const silenced = !!b.attachStats?.silenced;
        const audible = audibleRangeFor(b.weapon, silenced);
        for (const h of this.humans.values()) {
          if (!h.alive) continue;
          if (dist2d(h.x, h.z, b.x, b.z) < audible) this.#emitTo(h.id, 'shot', { owner: b.id, weapon: b.weapon, x: b.x, y: b.y + 1.42, z: b.z, isBot: true, silenced });
        }
      }
    }
  }

  // Fase 7 — canalização de revive; em solo, qualquer aliado próximo pode ajudar.
  #tryRevive(a, dt) {
    const mate = reviveTargetFor(a, this.#actors());
    if (!mate) return;
    mate.lastReviveTick = this.tickCount;
    if (stepRevive(mate, dt)) {
      for (const h of this.humans.values()) {
        this.#emitTo(h.id, 'revived', { by: a.name, target: mate.id, targetName: mate.name, life: mate.life, isSelf: mate.id === h.id });
      }
    }
  }

  #hasLos(a, b) {
    // Fase 31 — olho da LOS ACIMA do peitoril (1,6 > sill 1,55) — MESMA regra
    // da sim offline: de pé enxerga pelo vão da janela; agachado segue escondido.
    const ox = a.x, oy = a.y + 1.6, oz = a.z;
    let dx = b.x - ox, dy = (b.y + 1.6) - oy, dz = b.z - oz;
    const len = Math.hypot(dx, dy, dz); if (len < 0.01) return true;
    dx /= len; dy /= len; dz /= len;
    const minX = Math.min(ox, b.x), maxX = Math.max(ox, b.x);
    const minY = Math.min(oy, b.y + 1.6), maxY = Math.max(oy, b.y + 1.6);
    const minZ = Math.min(oz, b.z), maxZ = Math.max(oz, b.z);
    for (const box of this.physicsWorld.colliders) {
      if (box.noBlock) continue;
      // Fase 26 — vidro é TRANSPARENTE p/ visão (bloqueio só balístico)
      if (box.kind === 'window') continue;
      if (box.maxX < minX || box.minX > maxX || box.maxZ < minZ || box.minZ > maxZ || box.yMax < minY || box.yMin > maxY) continue;
      if (rayAabb(ox, oy, oz, dx, dy, dz, box, len) !== null) return false;
    }
    return true;
  }

  // Fase 25 — waypoint "do outro lado" de uma casca? (supressão de re-sorteio
  // enquanto a travessia pela porta não aconteceu) — MESMA regra da sim offline
  #doorSeparated(b, wp) {
    for (const d of this.doors) {
      if (d.destroyed) continue;
      if (footprintHas(d, b.x, b.z, -0.2) !== footprintHas(d, wp.x, wp.z, 0.4)) return true;
    }
    return false;
  }

  // Fase 25 — rota por porta em DUAS fases (standoff anti-canto + cruzamento);
  // MESMA geometria da sim offline — paridade online/offline do pathing
  #doorRoute(b, tx, tz, direct = false) {
    const APPROACH = 2.6, CROSS = 0.6;
    let best = null, bestD = Infinity;
    for (const d of this.doors) {
      if (d.destroyed) continue;
      const inB = footprintHas(d, b.x, b.z, -0.2);
      const inT = footprintHas(d, tx, tz, 0.4);
      if (inB === inT) continue;
      const dd = dist2d(b.x, b.z, d.x, d.z);
      if (dd < bestD) { bestD = dd; best = d; }
    }
    if (!best) return null;
    const sideB = footprintHas(best, b.x, b.z, -0.2) ? -1 : 1;
    if (!direct && bestD > APPROACH) {
      return { door: best, x: best.x + best.nx * APPROACH * sideB, z: best.z + best.nz * APPROACH * sideB };
    }
    const toward = footprintHas(best, tx, tz, 0.4) ? -1 : 1;
    return { door: best, x: best.x + best.nx * CROSS * toward, z: best.z + best.nz * CROSS * toward };
  }

  // ---------- combate ----------
  #muzzle(a) {
    const sin = Math.sin(a.yaw), cos = Math.cos(a.yaw);
    const fx = -sin, fz = -cos;
    const rx = cos, rz = -sin;
    return { x: a.x + fx * 0.55 + rx * 0.22, y: a.y + 1.42 + Math.sin(a.pitch ?? 0) * 0.3, z: a.z + fz * 0.55 + rz * 0.22 };
  }
  #fire(a, w) {
    if (this.#combatLocked()) return false; // Task 53 — protocolo ZU: sem tiros no grace
    if (a.cooldown > 0 || a.reloadT > 0) return false;
    if (w.category === 'melee') return this.#meleeSwing(a, w);
    if (a.ammoMag <= 0) {
      if (!a.isBot) { this.#emitTo(a.id, 'empty', { weapon: w.name }); this.#tryReload(a); }
      return false;
    }
    a.ammoMag--;
    a.cooldown = 1 / w.fireRate;
    const m = this.#muzzle(a);
    const cp = Math.cos(a.pitch ?? 0);
    const vdx = -Math.sin(a.yaw) * cp, vdy = Math.sin(a.pitch ?? 0), vdz = -Math.cos(a.yaw) * cp;
    const conv = Math.min(w.range, 60);
    const ax = a.x + vdx * conv, ay = a.y + 1.55 + vdy * conv, az = a.z + vdz * conv;
    let dx = ax - m.x, dy = ay - m.y, dz = az - m.z;
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const st = a.attachStats ?? attachmentStats([]); // combate: anexos online (grip/mira/silenciador)
    const spread = a.isBot ? 0
      : w.spread * st.spreadMul * (a.ads ? 0.35 : 1) * (a.sprinting ? 1.8 : 1) * (a.moving ? 1.35 : 1) * (a.prone ? 0.6 : a.crouching ? 0.72 : 1)
        * (a.abilityAccuracyMultiplier ?? 1); // Fase 8 — precisão da habilidade
    // lag compensation: tiro humano é testado contra as posições que o ATIRADOR via
    // (rewind de rtt + buffer de interpolação); bots atiram no estado vivo atual.
    const lagTargets = a.isBot ? null : this.#lagTargetsFor(a);
    this.#spawnBullet(a, { dx, dy, dz, ox: m.x, oy: m.y, oz: m.z }, spread, w, 1, lagTargets);
    // Fauna ouve o tiro autoritativo (raio audível real; silenciador encurta)
    if (this.fauna) queueFaunaSoundStimulus(this.fauna, 'shot', { x: m.x, z: m.z, weapon: a.weapon, silenced: !!st.silenced });
    // Combate: áudio/flash até o audibleRange da arma (silenciador encurta);
    // o atirador sempre recebe o próprio tiro.
    const audible = audibleRangeFor(a.weapon, !!st.silenced);
    for (const h of this.humans.values()) {
      if (!h.alive) continue;
      if (h.id === a.id || dist2d(h.x, h.z, a.x, a.z) < audible) {
        this.#emitTo(h.id, 'shot', { owner: a.id, weapon: a.weapon, x: m.x, y: m.y, z: m.z, isBot: a.isBot, silenced: !!st.silenced });
      }
    }
    return true;
  }
  #spawnBullet(a, dir, spread, w, dmgScale = 1, lagTargets = null) {
    let { dx, dy, dz, ox, oy, oz } = dir;
    if (dir.tx !== undefined) {
      let tx = dir.tx - ox, ty = dir.ty - oy, tz = dir.tz - oz;
      const tl = Math.hypot(tx, ty, tz) || 1;
      dx = tx / tl; dy = ty / tl; dz = tz / tl;
    }
    // Combate (paridade P1): espingarda gera os 7 pellets em leque na sala,
    // cada um com cone próprio — mesma regra da sim offline.
    const pellets = Math.max(1, w.pellets ?? 1);
    for (let p = 0; p < pellets; p++) {
      let pdx = dx, pdy = dy, pdz = dz;
      if (spread > 0) {
        const r1 = (this.rng.next() - 0.5) * 2 * spread, r2 = (this.rng.next() - 0.5) * 2 * spread;
        const rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        pdx += rx * r1; pdz += rz * r1; pdy += r2;
      }
      if (pellets > 1) {
        const cone = (w.spread ?? 0.02) * 0.85;
        const c1 = (this.rng.next() - 0.5) * 2 * cone, c2 = (this.rng.next() - 0.5) * 2 * cone;
        const rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        pdx += rx * c1; pdz += rz * c1; pdy += c2;
      }
      const l = Math.hypot(pdx, pdy, pdz); pdx /= l; pdy /= l; pdz /= l;
      this.bullets.push({
        id: this.nextBulletId++, x: ox, y: oy, z: oz,
        vx: pdx * w.bulletSpeed, vy: pdy * w.bulletSpeed, vz: pdz * w.bulletSpeed,
        owner: a.id, damage: w.damage * dmgScale, baseDamage: w.damage * dmgScale, distance: 0,
        gravity: (w.ballistic?.gravity ?? 0) * 9.81, drag: w.ballistic?.drag ?? 0,
        life: w.range / w.bulletSpeed, weapon: w.id, // teto duro do envelope
        lagTargets,
      });
    }
  }
  // rewind: posições dos outros atores no tick que o atirador estava vendo
  #lagTargetsFor(shooter) {
    if (this.history.length === 0) return null;
    const rtt = Number.isFinite(shooter.rtt) ? shooter.rtt : 90;
    const backMs = clamp(rtt + INTERP_DELAY_MS + HALF_TICK_MS, LAG_COMP_MIN_MS, LAG_COMP_MAX_MS);
    const wantTick = this.tickCount - Math.round(backMs / (1000 / 20));
    let entry = this.history[0];
    for (const h of this.history) {
      if (Math.abs(h.tick - wantTick) < Math.abs(entry.tick - wantTick)) entry = h;
    }
    if (entry.tick >= this.tickCount) return null; // sem rewind disponível ainda
    return entry.at.filter((p) => p.id !== shooter.id).map((p) => ({ ...p }));
  }
  #meleeSwing(a, w) {
    if (a.cooldown > 0) return false;
    a.cooldown = 1 / w.fireRate;
    // Paridade offline: o golpe existe e se vê/ouve mesmo sem alvo.
    // Sem este evento, faca/Kravmaga online liam como "não acionam".
    if (!a.isBot) this.#emitTo(a.id, 'meleeSwing', { owner: a.id, weapon: a.weapon, x: a.x, y: (a.y ?? 0) + 1.4, z: a.z });
    const reach = w.range || 2.4;
    let hitFlesh = false;
    for (const other of this.#actors()) {
      if (other === a || !other.alive) continue;
      if (dist2d(a.x, a.z, other.x, other.z) < reach && Math.abs(a.y - other.y) < 2) {
        const facing = Math.atan2(-Math.sin(a.yaw), -Math.cos(a.yaw));
        const ang = Math.atan2(other.z - a.z, other.x - a.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - facing), Math.cos(ang - facing)));
        // Fase 28 — evento 'melee' com o CONTRATO do número de dano (x/y/z,
        // victim, owner, damage): o atacante humano vê o número flutuante na
        // mesma gramática do hit de bala.
        if (diff < 1.2) {
          // Fase 29 — kind 'melee' no lugar de false: o DAMAGE da transmissão
          // carrega a identidade do golpe (o funil #damage trata igual — só o
          // vocabulário do evento fica honesto).
          const meleeDmg = this.#damage(other, w.damage, a.id, 'melee');
          this.#emitTo(a.id, 'melee', {
            target: other.id, x: other.x, y: (other.y ?? 0) + 1, z: other.z,
            victim: other.id, owner: a.id,
            damage: Math.max(1, Math.round(meleeDmg || w.damage)), head: false, zone: 'body',
          });
          hitFlesh = true; break;
        }
      }
    }
    // Fase 25 — melee arrebenta PORTA (mesma regra da sim offline; ângulo real).
    // HOTFIX pós-merge #185: o bloco antigo lia `d.active`/`d.hw`/`d.hd` —
    // campos que não existem nas folhas (doorways) — e o melee NUNCA mais
    // machucava porta no servidor. AABB canônica via doorBoxCollider + rota
    // #damageDoor (doorDown global + física sincronizada).
    if (!hitFlesh) {
      const forwardAng = Math.atan2(-Math.cos(a.yaw), -Math.sin(a.yaw));
      for (const d of this.doors) {
        const box = doorBoxCollider(d);
        if (!box) continue; // aberta/destruída: não há folha para golpear
        const cx = clamp(a.x, box.minX, box.maxX), cz = clamp(a.z, box.minZ, box.maxZ);
        if (Math.hypot(a.x - cx, a.z - cz) > reach || Math.abs(a.y - d.yMin) > 2.2) continue;
        const ang = Math.atan2(d.z - a.z, d.x - a.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - forwardAng), Math.cos(ang - forwardAng)));
        if (diff < 1.25) {
          // caminho CANÔNICO de dano (mesma regra da sim offline): #damageDoor
          // flipa destroyed, emite doorDown global e re-sincroniza a física
          this.#damageDoor(d, w.damage * doorMeleeMultFor(d.kind), a.id);
          this.#emitTo(a.id, 'doorHit', { id: d.id, x: d.x, z: d.z, kind: d.kind });
          break;
        }
      }
    }
    // Fase 26 — melee ESTILHAÇA vidro no 1º golpe (mesma regra da sim offline:
    // facing real + alcance no AABB do painel íntegro + mult 4× do WINDOW)
    if (!hitFlesh) {
      const forwardAng2 = Math.atan2(-Math.cos(a.yaw), -Math.sin(a.yaw));
      for (const pane of this.windows) {
        const box = windowBoxCollider(pane);
        if (!box) continue; // já estilhaçado
        const cx = clamp(a.x, box.minX, box.maxX), cz = clamp(a.z, box.minZ, box.maxZ);
        if (Math.hypot(a.x - cx, a.z - cz) > reach) continue;
        if (box.yMin > a.y + 2.2 || box.yMax < a.y + .4) continue;
        const ang = Math.atan2(pane.z - a.z, pane.x - a.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - forwardAng2), Math.cos(ang - forwardAng2)));
        if (diff < 1.25) {
          // caminho CANÔNICO de dano (mesma regra da sim offline): #damageWindow
          // flipa destroyed, o sweep emite windowDown global e a física sincroniza
          this.#damageWindow(pane, w.damage * WINDOW.meleeMult, a.id);
          this.#emitTo(a.id, 'windowHit', { id: pane.id, x: pane.x, z: pane.z, y: pane.y0 });
          break;
        }
      }
    }
    return true;
  }
  #stepBullets(dt) {
    const actors = this.#actors();
    const actorById = new Map(actors.map((a) => [a.id, a]));
    for (const b of this.bullets) {
      b.life -= dt;
      const ox = b.x, oy = b.y, oz = b.z;
      const drag = Math.max(0, 1 - (b.drag ?? 0) * dt * 60);
      b.vy -= (b.gravity ?? 0) * dt;
      b.vx *= drag; b.vy *= drag; b.vz *= drag;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0) { b.life = 0; this.#impactEvent(ox + (b.x - ox) * 0.5, 0.02, oz + (b.z - oz) * 0.5, 'ground', actors); continue; }
      const len = Math.hypot(b.x - ox, b.y - oy, b.z - oz);
      b.distance = (b.distance ?? 0) + len;
      if (len <= 0) continue;
      const dx = (b.x - ox) / len, dy = (b.y - oy) / len, dz = (b.z - oz) / len;
      let hitT = Infinity, hitBox = null;
      for (const box of this.physicsWorld.colliders) {
        if (box.noBlock) continue;
        const t = rayAabb(ox, oy, oz, dx, dy, dz, box, len);
        if (t !== null && t < hitT) { hitT = t; hitBox = box; }
      }
      let charHit = null, charT = Infinity;
      if (b.lagTargets) {
        // lag compensation: colide com as posições rebobinadas do tiro;
        // só aplica dano se a vítima ainda estiver viva no presente
        for (const t of b.lagTargets) {
          const real = actorById.get(t.id);
          if (!real || !real.alive || t.id === b.owner) continue;
          const h = rayCharacter(ox, oy, oz, dx, dy, dz, t, len);
          if (h && h.t < charT) { charT = h.t; charHit = { ref: real, head: h.head, zone: h.zone }; }
        }
      } else {
        for (const actor of actors) {
          if (!actor.alive || actor.id === b.owner) continue;
          const h = rayCharacter(ox, oy, oz, dx, dy, dz, actor, len);
          if (h && h.t < charT) { charT = h.t; charHit = { ref: actor, head: h.head, zone: h.zone }; }
        }
      }
      // Caça autoritativa: bala abate animal de gameplay (SSOT — mesma
      // interseção/dano/carne da sim; meat entra no loot da sala e qualquer
      // humano pode coletar pelo caminho normal de consumível).
      const animalHit = rayAnimalHit(this.gameAnimals, ox, oy, oz, dx, dy, dz, len);
      if (animalHit && animalHit.t < hitT && animalHit.t < charT) {
        b.life = 0;
        const dmg = bulletDamage(b.weapon, b.distance, 'body', { baseDamage: b.baseDamage ?? b.damage });
        const owner = actorById.get(b.owner) ?? null;
        const { events, meat } = damageGameAnimal(
          this.fauna, animalHit.animal, dmg, owner,
          (x, z) => groundHeightAt(this.world, x, z),
        );
        if (meat) this.loot.push(meat);
        for (const ev of events) {
          if (ev.type === 'animalKill') {
            for (const h of this.humans.values()) {
              if (h.id === b.owner || dist2d(h.x, h.z, ev.x, ev.z) <= FAUNA_SIGNAL_HEAR_M) {
                this.#emitTo(h.id, 'animalKill', ev);
              }
            }
          } else if (this.humans.has(b.owner)) {
            this.#emitTo(b.owner, ev.type, ev);
          }
        }
        this.#impactEvent(animalHit.animal.x, 0.4, animalHit.animal.z, 'animal', actors);
        continue;
      }
      if (charHit && charT < hitT) {
        b.life = 0;
        // Função única de dano (mesma da sim offline): teto duro + zona.
        const zone = charHit.zone ?? (charHit.head ? 'head' : 'body');
        const dmg = bulletDamage(b.weapon, b.distance, zone, { baseDamage: b.baseDamage ?? b.damage });
        const hx = ox + dx * charT, hy = oy + dy * charT, hz = oz + dz * charT;
        const finalDmg = this.#damage(charHit.ref, dmg, b.owner, zone === 'head' ? 'headshot' : zone);
        this.#impactEvent(hx, hy, hz, 'flesh', actors, charHit.ref, charHit.head, Math.round(finalDmg ?? dmg), b.owner, zone);
        continue;
      }
      if (hitT < len) {
        // Fase 26 — vidro ANTES do consumo da bala: íntegro, a bala PARA nele
        // (racha); ao estilhaçar, a MESMA bala SEGUE com dano cheio (a sala é
        // autoritativa — o continue mantém o projétil em voo no próximo tick).
        if (hitBox?.windowId) {
          const pane = this.windows.find((w) => w.id === hitBox.windowId);
          if (pane && !pane.destroyed) {
            this.#damageWindow(pane, b.damage, b.owner);
            this.#impactEvent(ox + dx * hitT, oy + dy * hitT, oz + dz * hitT, 'glass', actors);
            if (!pane.destroyed) b.life = 0;   // rachou: bala consumida no vidro
            continue;                           // estilhaçou: bala segue em voo
          }
        }
        b.life = 0;
        // Fase 4 — balas desgastam Gloo Walls (cobertura destrutível)
        if (hitBox?.wallId) {
          const w = this.walls.find((wl) => wl.id === hitBox.wallId && wl.active);
          if (w) w.hp -= b.damage;
        }
        // Fase 25 — balas desgastam a FOLHA da porta (madeira estilhaça)
        if (hitBox?.doorId) {
          const d = this.doors.find((dd) => dd.id === hitBox.doorId);
          if (d) this.#damageDoor(d, b.damage, b.owner);
        }
        this.#impactEvent(ox + dx * hitT, oy + dy * hitT, oz + dz * hitT, hitBox?.doorId ? 'wood' : hitBox?.wallId ? 'gloo' : 'wall', actors);
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
  }
  #impactEvent(x, y, z, kind, actors, victim = null, head = false, damage = 0, owner = undefined, zone = 'body') {
    // impactos são entregues apenas a humanos próximos (raio 110m) para economizar banda;
    // humanos MORTOS também recebem (modo espectador: som/FX perto do corpo/alvo)
    for (const h of this.humans.values()) {
      const near = dist2d(h.x, h.z, x, z) < 110;
      if (!near) continue;
      if (kind === 'flesh' && victim) this.#emitTo(h.id, 'hit', { x, y, z, victim: victim.id, head, zone, damage, owner, victimIsSelf: victim.id === h.id });
      else this.#emitTo(h.id, 'impact', { x, y, z, kind });
    }
  }
  #stepAcidRain(dt) {
    this.acidTimer += dt;
    if (this.acidTimer < 10) return;
    const pulses = Math.floor(this.acidTimer / 10);
    this.acidTimer -= pulses * 10;
    for (let i = 0; i < pulses; i++) {
      // Veredito Lucas (#518): chuva ácida só na ÁREA DE RISCO — pulso só
      // fere ator FORA da safe zone (a bordo do trem, protegido como no
      // dano de anel). Paridade 1:1 com sim3d.#stepAcidRain.
      for (const actor of this.#actors()) {
        if (actor.alive && !actor.trainOnboard && isOutsideSafeZone(actor.x, actor.z, this.ring)) {
          this.#damage(actor, 1, null, 'acid');
        }
      }
      this.#emitAll('acidRain', { damage: 1, intervalSeconds: 10 });
    }
  }
  #stepTsunami(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.tsunamiActive) {
      this.tsunamiTimer += dt;
      if (this.tsunamiTimer >= hazard.intervalSeconds) {
        this.tsunamiTimer -= hazard.intervalSeconds;
        this.tsunamiRemaining = hazard.durationSeconds;
        this.tsunamiActive = true;
        this.#emitAll('tsunamiStart', { durationSeconds: hazard.durationSeconds, submergeBelowY: hazard.submergeBelowY });
      }
    }
    if (!this.tsunamiActive) return;
    for (const actor of this.#actors()) {
      if (actor.alive && actor.y < hazard.submergeBelowY) this.#damage(actor, hazard.damagePerSecond * dt, null, 'tsunami');
    }
    this.tsunamiRemaining -= dt;
    if (this.tsunamiRemaining <= 0) {
      this.tsunamiRemaining = 0;
      this.tsunamiActive = false;
      this.#emitAll('tsunamiEnd', {});
    }
  }
  // Fase 42 — "Emboscada Verde" (W2): neblina de esporos (paridade com sim3d).
  #stepSporeFog(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.sporeActive) {
      this.sporeTimer += dt;
      if (this.sporeTimer >= hazard.intervalSeconds) {
        this.sporeTimer -= hazard.intervalSeconds;
        this.sporeRemaining = hazard.durationSeconds;
        this.sporeActive = true;
        this.#emitAll('sporeFogStart', { durationSeconds: hazard.durationSeconds, sporeTopY: hazard.sporeTopY });
      }
    }
    if (!this.sporeActive) return;
    for (const actor of this.#actors()) {
      if (actor.alive && actor.y < hazard.sporeTopY) this.#damage(actor, hazard.damagePerSecond * dt, null, 'spore');
    }
    this.sporeRemaining -= dt;
    if (this.sporeRemaining <= 0) {
      this.sporeRemaining = 0;
      this.sporeActive = false;
      this.#emitAll('sporeFogEnd', {});
    }
  }
  // Fase 42 — "Assassino Silencioso" (W3): fumaça tóxica (paridade com sim3d).
  #stepToxicSmoke(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.smokeActive) {
      this.smokeTimer += dt;
      if (this.smokeTimer >= hazard.intervalSeconds) {
        this.smokeTimer -= hazard.intervalSeconds;
        this.smokeRemaining = hazard.durationSeconds;
        this.smokeActive = true;
        this.#emitAll('toxicSmokeStart', { durationSeconds: hazard.durationSeconds, smokeTopY: hazard.smokeTopY });
      }
    }
    if (!this.smokeActive) return;
    for (const actor of this.#actors()) {
      if (actor.alive && actor.y < hazard.smokeTopY) this.#damage(actor, hazard.damagePerSecond * dt, null, 'smoke');
    }
    this.smokeRemaining -= dt;
    if (this.smokeRemaining <= 0) {
      this.smokeRemaining = 0;
      this.smokeActive = false;
      this.#emitAll('toxicSmokeEnd', {});
    }
  }
  #stepGravityAnomaly(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.quantumActive) {
      this.quantumTimer += dt;
      if (this.quantumTimer >= hazard.intervalSeconds) {
        this.quantumTimer -= hazard.intervalSeconds;
        this.quantumRemaining = hazard.durationSeconds;
        this.quantumActive = true;
        this.#emitAll('gravityAnomalyStart', {
          durationSeconds: hazard.durationSeconds,
          gravityScale: hazard.gravityScale,
          anchorRadius: hazard.anchorRadius,
          anchors: hazard.anchors,
        });
      }
    }
    const actors = this.#actors();
    for (const actor of actors) actor.gravityScale = this.quantumActive ? hazard.gravityScale : 1;
    if (!this.quantumActive) return;
    for (const actor of actors) {
      if (!actor.alive || hazard.anchors.some((anchor) => Math.hypot(actor.x - anchor.x, actor.z - anchor.z) <= hazard.anchorRadius)) continue;
      this.#drainQuantumShield(actor, hazard.damagePerSecond * dt);
    }
    this.quantumRemaining -= dt;
    if (this.quantumRemaining <= 0) {
      this.quantumRemaining = 0;
      this.quantumActive = false;
      for (const actor of actors) actor.gravityScale = 1;
      this.#emitAll('gravityAnomalyEnd', {});
    }
  }
  #drainQuantumShield(actor, amount) {
    let remaining = amount;
    const temporary = Math.min(actor.temporaryArmor ?? 0, remaining);
    actor.temporaryArmor = (actor.temporaryArmor ?? 0) - temporary;
    remaining -= temporary;
    const shield = Math.min(actor.armor ?? 0, remaining);
    actor.armor = Math.max(0, (actor.armor ?? 0) - shield);
    remaining -= shield;
    if (remaining > 0) actor.life = Math.max(0, actor.life - remaining);
    if (!actor.isBot) this.#emitTo(actor.id, 'shieldDrain', { amount, anchored: false, life: actor.life, armor: actor.armor });
    // Fase 29 — dano da ANOMALIA nos números do espectador: o drain pousa fora
    // do funil #damage (poupa blindagem temporária/armor antes da vida), então
    // espelha aqui a VIDA perdida com kind 'quantum' (mesmo anel/rate-limit;
    // sem knocked: morte pela anomalia não passa pelo DBNO deste caminho).
    if (remaining > 0) this.#logSpectatorDamage(actor, remaining, null, 'quantum', actor.life <= 0 && !actor.isBot && !actor.knocked);
    if (actor.life > 0) return;
    if (!actor.isBot) {
      if (!actor.knocked) {
        knockActor(actor, null, 'quantum');
        this.#emitAll('killfeed', { killer: 'ANOMALIA', victim: patenteTag(actor), head: false, knock: true });
        this.#emitTo(actor.id, 'knocked', { by: null, kind: 'quantum', knockT: actor.knockT });
      } else {
        actor.life = 0; // dano ambiental contínuo não antecipa o deadline humano
      }
      return;
    }
    // Bots continuam sujeitos à regra de eliminação ambiental já existente.
    this.#finalizeDeath(actor, null, 'quantum');
  }
  // Retorna o dano FINAL na vida (0 se bloqueado) — paridade com a sim.
  #damage(actor, dmg, ownerId, kind) {
    if (!actor.alive || dmg <= 0) return 0;
    // Task 53 — grace global do trem: NENHUM ataque entre operativos antes do
    // desbloqueio (último vagão + 15 s). Ambiental (ownerId null) segue canônico.
    if (ownerId && this.#combatLocked()) return 0;
    // Task 68 — A BORDO do trem: fora de alcance de ataques MESMO após o
    // desbloqueio global (vagões tardios chegam até 61 s — quem não pode agir
    // não pode ser penalizado; paridade 1:1 com sim3d).
    if (actor.trainOnboard && ownerId) return 0;
    // Task 68 — ESCUDO DE POUSO ZU (15 s): protegido de ATAQUES e da penalidade
    // de estar FORA DA SAFE ZONE (ring) — 15 s para adentrá-la. Dano ambiental
    // do mundo (acid/tsunami/spore/smoke) segue canônico.
    if ((actor.zuShieldT ?? 0) > 0 && (ownerId || kind === 'ring')) return 0;
    // Reteste 09-12 — paridade com a sim: a explosão (frag) respeita a
    // proteção de spawn dos humanos (antes, só a bala a consultava).
    if (kind === 'explosion' && !actor.isBot && (this.spawnProtectUntil ?? 0) > Date.now()) dmg *= SPAWN_PROTECTION.dmgMult;
    if (actor.zexChannel) this.#cancelZexChannel(actor, 'damage');
    // Fase 8 — mitigação por habilidade (espelha a sim offline): resistência ao Ring,
    // redução de dano direto e blindagem temporária (soak antes da armadura fixa).
    const st = actor.abilityState;
    if (st?.activeT > 0) {
      const ability = getOperativeAbility(actor.operativeId);
      if (kind === 'ring' && st.effect === 'ringResistance') {
        dmg *= 1 - (ability.parameters.ringDamageReduction ?? 0);
      } else if (kind !== 'ring' && st.effect === 'damageReduction') {
        dmg *= 1 - (ability.parameters.damageReduction ?? 0);
      }
    }
    if (kind !== 'ring' && kind !== 'acid' && kind !== 'tsunami' && kind !== 'spore' && kind !== 'smoke' && (actor.temporaryArmor ?? 0) > 0) {
      const soakT = Math.min(actor.temporaryArmor, dmg);
      actor.temporaryArmor -= soakT;
      dmg -= soakT;
    }
    // Combate: colete % só no corpo (L1 −25/L2 −40/L3 −55; cabeça/membros
    // sem proteção, capacete não reduz headshot nesta frente). Ring e
    // mantos ambientais furam o colete (paridade 1:1 com a sim). O absorvido
    // desgasta a durabilidade VD (armor); a proteção é o nível do gear.
    if (kind === 'body' || kind === 'headshot' || kind === 'melee' || kind === 'explosion') {
      const v = applyGearProtection(dmg, packbagDefenseEffectiveGear(actor.gear ?? {}, actor.defenseLevels ?? null), kind === 'headshot' ? 'head' : 'body');
      const soak = kind === 'headshot' ? { dmg: v.dmg, defenseLeft: actor.armor ?? 0 } : soakDefense(v.dmg, actor.armor ?? 0); // defesa antes da vitalidade; headshot fura o pool
      actor.armor = soak.defenseLeft;
      dmg = soak.dmg;
    }
    actor.life -= dmg;
    if (ownerId) actor.lastHitBy = ownerId;
    // Fase 28 — dano na TRANSMISSÃO: evento DAMAGE (número flutuante do
    // espectador FOLLOW).knocked = este dano nocauteou (popup NOCAUTE).
    this.#logSpectatorDamage(actor, dmg, ownerId, kind,
      actor.life <= 0 && !actor.knocked && (!actor.isBot || this.squad));
    if (!actor.isBot) {
      this.#emitTo(actor.id, 'hurt', { amount: dmg, from: ownerId, kind, life: Math.max(0, actor.life) });
    }
    if (actor.life <= 0) {
      // Jogadores sempre recebem a janela DBNO; bots só usam DBNO em squad.
      if (!actor.knocked && (!actor.isBot || this.squad)) {
        knockActor(actor, ownerId, kind === 'headshot' ? 'headshot' : kind);
        const knocker = ownerId ? this.#actors().find((a) => a.id === ownerId) : null;
        this.#emitAll('killfeed', { killer: knocker ? patenteTag(knocker) : (kind === 'ring' ? 'RING' : 'CIGKV'), victim: patenteTag(actor), head: kind === 'headshot', knock: true });
        if (!actor.isBot) {
          this.#emitTo(actor.id, 'knocked', { by: knocker?.name ?? null, kind, knockT: actor.knockT });
          // nocaute dá XP/KRC parcial ao caçador humano
          if (knocker && !knocker.isBot && knocker.id !== actor.id) {
            knocker.xp += this.worldXp(kind === 'headshot' ? 60 : 40);
            knocker.krc += Math.round(5 * this.scenario.krcMultiplier);
            this.#emitTo(knocker.id, 'knock', { target: actor.name, head: kind === 'headshot', xp: this.worldXp(kind === 'headshot' ? 60 : 40), krc: Math.round(5 * this.scenario.krcMultiplier) });
          }
        }
        return dmg;
      }
      if (!actor.isBot) {
        actor.life = 0; // o prazo de 7 s continua contando após qualquer dano adicional
        return dmg;
      }
      this.#finalizeDeath(actor, ownerId, kind);
    }
    return dmg;
  }

  // Fase 7 — morte FINAL (finalização, sangramento, ring/caído)
  #finalizeDeath(actor, ownerId, kind) {
    if (actor.zexChannel) this.#cancelZexChannel(actor, 'death');
    actor.life = 0;
    actor.alive = false;
    actor.knocked = false;
    actor.knockT = 0;
    actor.reviveProgress = 0;
    const eliminationKind = kind === 'bleedout' ? (actor.lastKnockKind ?? kind) : kind;
    const killerId = ownerId ?? actor.lastHitBy ?? null;
    const killer = killerId ? this.#actors().find((a) => a.id === killerId) : null;
    if (killer && killer.id !== actor.id) {
      killer.kills++;
      this.#creditMythic(killer); // combate: abate evolui a skin mítica (paridade offline)
      if (!killer.isBot) {
        const head = eliminationKind === 'headshot';
        killer.xp += this.worldXp(head ? KILL_XP_HEAD : KILL_XP);
        killer.krc += Math.round(KILL_KRC * this.scenario.krcMultiplier);
        this.#emitTo(killer.id, 'kill', { target: actor.name, head, xp: this.worldXp(head ? KILL_XP_HEAD : KILL_XP), krc: Math.round(KILL_KRC * this.scenario.krcMultiplier), finish: kind === 'bleedout' });
      }
      this.#emitAll('killfeed', { killer: killer ? patenteTag(killer) : 'CIGKV', victim: patenteTag(actor), head: eliminationKind === 'headshot' });
    } else {
      this.#emitAll('killfeed', { killer: eliminationKind === 'ring' ? 'RING' : eliminationKind === 'quantum' ? 'ANOMALIA' : 'CIGKV', victim: patenteTag(actor), head: false });
    }
    // feedback imediato de eliminação para a vítima humana (o cliente entra em espectador)
    if (!actor.isBot) {
      const placement = this.#actors().filter((a) => a.alive).length + 1;
      this.#emitTo(actor.id, 'eliminated', { kills: actor.kills, placement, by: killer && killer.id !== actor.id ? killer.name : (eliminationKind === 'ring' ? 'RING' : eliminationKind === 'quantum' ? 'ANOMALIA' : 'CIGKV') });
    }
  }

  // ---------- inventário ----------
  #tryReload(a) {
    const w = WEAPONS3D[a.weapon];
    if (!w || w.ammo === 'none' || a.reloadT > 0) return;
    const reserve = a.isBot ? 999 : (a.inventory.ammo[w.ammo] || 0);
    if (reserve <= 0 || a.ammoMag >= this.#magCap(a, w)) return;
    a.reloadT = w.reload;
    if (!a.isBot) this.#emitTo(a.id, 'reload', { weapon: w.name });
  }
  #finishReload(a) {
    const w = WEAPONS3D[a.weapon];
    if (a.isBot) { a.ammoMag = this.#magCap(a, w); return; }
    const reserve = a.inventory.ammo[w.ammo] || 0;
    const need = Math.min(this.#magCap(a, w) - a.ammoMag, reserve);
    a.ammoMag += need; a.inventory.ammo[w.ammo] = reserve - need;
    this.#emitTo(a.id, 'reloaded', { weapon: w.name, mag: a.ammoMag });
  }
  #useMedkit(a) {
    if ((a.inventory.medkit ?? 0) <= 0) return;
    const target = a.knocked ? a : (reviveTargetFor(a, this.#actors()) ?? a);
    if (!target.knocked && target.life >= 100) return;
    a.inventory.medkit--;
    if (target.knocked) {
      target.knocked = false;
      target.knockT = 0;
      target.reviveProgress = 0;
      target.lastReviveTick = -1;
      target.life = 30;
      // Fase 3 — janela de recuperação (paridade com a sim offline): quem se
      // levanta do nocaute com 30 VL não é derrubado de novo no mesmo
      // instante pelo mesmo bot (botTargetModifiers: erro ×1.6, dano ×0.55).
      target.landGraceT = DROP_ENGAGEMENT.landingGraceSeconds;
      this.#emitAll('revived', {
        by: a.name ?? a.id, target: target.id, targetName: target.name ?? target.id,
        life: target.life, isSelf: target === a, item: 'medkit',
      });
    } else target.life = Math.min(100, target.life + Math.round(packbagMedicineHeal('kit', 100) * hungerRecoveryMul(target.hunger))); // Primeiros Socorros: 100% (50% se fome <= 50%)
    if (!a.isBot) this.#emitTo(a.id, 'medkit', { life: a.life, targetId: target.id, targetLife: target.life, isSelf: target === a });
  }
  // Fase 25 — interação CONTEXTUAL (estilo Free Fire): loot/terminal/porta —
  // vence o alvo mais próximo; latch por toque. Toggle é GLOBAL: todos os
  // humanos recebem doorToggle (o visual balança em todo cliente).
  #interact(a) {
    if (a.zexChannel) return;
    const item = this.loot.find((i) => i.active && dist2d(i.x, i.z, a.x, a.z) < 2.6 && Math.abs(i.y - a.y) < 2.2);
    const itemD = item ? dist2d(item.x, item.z, a.x, a.z) : Infinity;
    const t = this.terminals.find((t) => t.active && dist2d(t.x, t.z, a.x, a.z) < 3.4);
    const tD = t ? dist2d(t.x, t.z, a.x, a.z) : Infinity;
    let door = null, doorD = Infinity;
    for (const d of this.doors) {
      if (d.destroyed) continue;
      const dd = dist2d(d.x, d.z, a.x, a.z);
      if (dd < DOOR.interactRange && dd < doorD && Math.abs(a.y - d.yMin) < 3.2) { door = d; doorD = dd; }
    }
    if (door && doorD <= itemD && doorD <= tD) {
      if (a.interactLatch) return;
      a.interactLatch = true;
      this.#toggleDoor(door, a.id);
      return;
    }
    if (item && itemD <= tD) { item.active = false; this.#pickup(a, item); return; }
    const t2 = this.terminals.find((t) => t.active && dist2d(t.x, t.z, a.x, a.z) < 3.4);
    if (t2) this.#startZexChannel(a, t2);
  }

  #startZexChannel(actor, terminal) {
    if (!terminal?.active || actor.zexChannel || actor.interactLatch) return false;
    if (terminal.channelerId && terminal.channelerId !== actor.id) {
      if (!actor.isBot) this.#emitTo(actor.id, 'extractUnavailable', { terminalId: terminal.id });
      actor.interactLatch = true;
      return false;
    }
    terminal.channelerId = actor.id;
    terminal.channelProgress = 0;
    actor.zexChannel = { terminalId: terminal.id, startX: actor.x, startZ: actor.z, elapsed: 0, progress: 0 };
    actor.interactLatch = true;
    if (!actor.isBot) this.#emitTo(actor.id, 'extractStarted', { terminalId: terminal.id, duration: ZEX_CHANNEL_SECONDS });
    return true;
  }
  #cancelZexChannel(actor, reason) {
    const channel = actor.zexChannel;
    if (!channel) return false;
    const terminal = this.terminals.find((t) => t.id === channel.terminalId);
    if (terminal?.channelerId === actor.id) { terminal.channelerId = null; terminal.channelProgress = 0; }
    actor.zexChannel = null;
    if (!actor.isBot) this.#emitTo(actor.id, 'extractCancelled', { terminalId: channel.terminalId, reason });
    return true;
  }
  #advanceZexChannel(actor, dt) {
    const channel = actor.zexChannel;
    if (!channel) return;
    const terminal = this.terminals.find((t) => t.id === channel.terminalId);
    if (!terminal?.active || terminal.channelerId !== actor.id) return this.#cancelZexChannel(actor, 'terminal_unavailable');
    if (!actor.alive || actor.knocked) return this.#cancelZexChannel(actor, 'knocked');
    if (Math.hypot(actor.x - channel.startX, actor.z - channel.startZ) >= ZEX_CHANNEL_CANCEL_DISTANCE) return this.#cancelZexChannel(actor, 'movement');
    if (Math.hypot(actor.x - terminal.x, actor.z - terminal.z) >= 3.4) return this.#cancelZexChannel(actor, 'out_of_range');
    channel.elapsed = Math.min(ZEX_CHANNEL_SECONDS, channel.elapsed + dt);
    channel.progress = channel.elapsed / ZEX_CHANNEL_SECONDS;
    terminal.channelProgress = channel.progress;
    if (channel.elapsed + 1e-9 < ZEX_CHANNEL_SECONDS) return;
    terminal.active = false;
    terminal.channelerId = null;
    terminal.channelProgress = 0;
    actor.zexChannel = null;
    actor.extracted++;
    actor.xp += this.worldXp(EXTRACT_XP);
    if (!actor.isBot) this.#emitTo(actor.id, 'extract', { count: actor.extracted, x: terminal.x, z: terminal.z });
  }

  // Fase 25 — toggle autoritativo da folha (humano via E ou IA de bot)
  #toggleDoor(d, ownerId) {
    if (d.destroyed || (d.cooldown ?? 0) > 0) return false;
    d.open = !d.open;
    d.cooldown = DOOR.toggleCooldown;
    this.#emitAll('doorToggle', { id: d.id, open: d.open, x: d.x, z: d.z, y: d.yMin, kind: d.kind, owner: ownerId });
    this.syncPhysicsWorld();
    return true;
  }
  #damageDoor(d, dmg, ownerId) {
    if (d.destroyed) return;
    d.hp -= dmg;
    if (d.hp <= 0) {
      d.destroyed = true; d.open = false;
      this.#emitAll('doorDown', { id: d.id, x: d.x, z: d.z, y: d.yMin, kind: d.kind, owner: ownerId ?? null });
      this.syncPhysicsWorld();
    }
  }
  // Fase 26 — destruição do painel de vidro (MESMO padrão do #damageDoor:
  // flipa destroyed + windowDown GLOBAL + física sincronizada; o sweep
  // #stepWindows continua como rede de segurança p/ hp ≤ 0 por outro caminho)
  #damageWindow(w, dmg, ownerId) {
    if (w.destroyed) return;
    w.hp -= dmg;
    if (w.hp <= 0) {
      w.destroyed = true;
      this.#emitAll('windowDown', { id: w.id, x: w.x, z: w.z, y: w.y0, kind: w.kind, rot: w.rot, owner: ownerId ?? null });
      this.syncPhysicsWorld();
    }
  }
  // Combate (paridade): pickup completo da sala — arma com anexos de série,
  // anexo avulso, gear por nível (vest/helmet/pack), placa cerâmica e
  // consumível identificado, espelhando a sim offline.
  #pickup(a, item) {
    a.gear = a.gear ?? { vest: 0, helmet: 0, pack: 0 };
    a.weaponAttachments = a.weaponAttachments ?? [];
    a.attachmentRarities = a.attachmentRarities ?? [];
    a.attachmentBag = a.attachmentBag ?? [];
    a.attachmentBagRarities = a.attachmentBagRarities ?? [];
    const loot = (payload) => { if (!a.isBot) this.#emitTo(a.id, 'loot', payload); };
    if (item.kind === 'weapon') {
      const id = item.weaponId || item.id, w = WEAPONS3D[id] || WEAPONS3D.g19;
      if (a.weaponAttachments.length) {
        for (let i = 0; i < a.weaponAttachments.length; i++) {
          if (a.attachmentBag.length < 4) {
            a.attachmentBag.push(a.weaponAttachments[i]);
            a.attachmentBagRarities.push(a.attachmentRarities[i] ?? 'INCOMUM');
          }
        }
      }
      a.slots[a.activeSlot] = id; a.weapon = id;
      a.weaponSkin = item.rarity ?? null;
      a.weaponAttachments = Array.isArray(item.attachments) ? [...item.attachments] : [];
      a.attachmentRarities = (Array.isArray(item.attachmentRarities) && item.attachmentRarities.length === a.weaponAttachments.length)
        ? [...item.attachmentRarities]
        : a.weaponAttachments.map(() => item.rarity ?? 'INCOMUM');
      a.mythicKills = 0;
      a.mythicStage = item.rarity === 'MITICA' && mythicSkinFor(id) ? 1 : 0;
      this.#installBagAttachments(a);
      this.#recalcAttachStats(a);
      a.ammoMag = Math.min(this.#magCap(a, w), a.inventory.ammo[w.ammo] || 0);
      if (a.inventory.ammo[w.ammo] > 0) a.inventory.ammo[w.ammo] -= a.ammoMag;
      a.reloadT = 0;
      loot({ item: item.name || id, rarity: item.rarity, kind: 'weapon', attachments: [...a.weaponAttachments] });
    } else if (item.kind === 'attachment') {
      const att = ATTACHMENTS[item.attachmentId || item.id] ? (item.attachmentId || item.id) : null;
      const sockCap = weaponSockets(a.weapon).length;
      const attRarity = attachmentRarityFor(item.rarity ?? null);
      if (att && sockCap > 0 && this.#weaponTakes(a, att) && !a.weaponAttachments.includes(att) && a.weaponAttachments.length < sockCap) {
        a.weaponAttachments.push(att);
        a.attachmentRarities.push(attRarity);
      } else if (att && a.attachmentBag.length < 4) {
        a.attachmentBag.push(att);
        a.attachmentBagRarities.push(attRarity);
      }
      this.#installBagAttachments(a);
      this.#recalcAttachStats(a);
      loot({ item: item.name ?? att ?? 'Anexo', kind: 'attachment', installed: a.weaponAttachments.length, pocket: a.attachmentBag.length });
    } else if (item.kind === 'ammo') {
      const ammoId = item.ammoId || item.id;
      const cap = AMMO_CAP[ammoId] || 100;
      a.inventory.ammo[ammoId] = Math.min(cap, (a.inventory.ammo[ammoId] || 0) + item.amount);
      loot({ item: `${item.amount}× ${ammoId}`, kind: 'ammo' });
    } else if (item.kind === 'consumable') {
      const id = item.consumableId || item.id_consumable || 'medkit';
      if (id === 'food' || id === 'ration' || id === 'meat') {
        a.inventory.food = (a.inventory.food ?? 0) + (item.amount ?? 1);
        loot({ item: item.name || 'Ração', kind: 'consumable', food: a.inventory.food });
      } else if (id === 'water' || id === 'canteen') {
        a.inventory.water = (a.inventory.water ?? 0) + (item.amount ?? 1);
        loot({ item: 'Água', kind: 'consumable', water: a.inventory.water });
      } else {
        a.inventory.medkit = Math.min(5, (a.inventory.medkit || 0) + 1);
        loot({ item: 'Kit Médico', kind: 'consumable' });
      }
    } else if (item.kind === 'armor') {
      a.armor = Math.min(100, a.armor + (item.amount || 18));
      const lv = gearFromArmor(a.armor);
      if (lv > (a.gear.vest ?? 0)) {
        a.gear.vest = lv;
        if (!a.isBot) this.#emitTo(a.id, 'gear', { kind: 'vest', level: lv, name: GEAR_NAMES.vest[lv] });
      }
      loot({ item: 'Placa Cerâmica', kind: 'armor' });
    } else if (item.kind === 'helmet' || item.kind === 'vest' || item.kind === 'pack') {
      const lv = Math.max(1, Math.min(GEAR_LIMITS[item.kind], item.level || 1));
      const prev = a.gear[item.kind] ?? 0;
      a.gear[item.kind] = Math.max(prev, lv);
      const bonus = GEAR_ARMOR_BONUS[item.kind]?.[a.gear[item.kind]] ?? 0;
      const gained = Math.max(0, bonus - (GEAR_ARMOR_BONUS[item.kind]?.[prev] ?? 0));
      if (gained > 0) a.armor = Math.min(100, a.armor + gained);
      if (!a.isBot) this.#emitTo(a.id, 'gear', { kind: item.kind, level: a.gear[item.kind], name: GEAR_NAMES[item.kind][a.gear[item.kind]] });
      loot({ item: GEAR_NAMES[item.kind][a.gear[item.kind]], kind: item.kind });
    } else if (item.kind === 'resource') {
      const resId = item.resourceId || item.id;
      a.inventory[resId] = (a.inventory[resId] || 0) + (item.amount || 1);
      loot({ item: resId, kind: 'resource' });
    } else if (item.kind === 'frag') {
      a.inventory.frag = Math.min(FRAG.cap, (a.inventory.frag || 0) + 1);
      loot({ item: 'Granada FRAG', kind: 'frag' });
    } else if (item.kind === 'gloo') {
      a.inventory.gloo = Math.min(GLOO.cap, (a.inventory.gloo || 0) + 1);
      loot({ item: 'Gloo Wall', kind: 'gloo' });
    }
  }
  // --- helpers de anexo (mesma regra da sim offline) ---
  #weaponTakes(a, attId) {
    if (!ATTACHMENTS[attId]) return false;
    const sockets = weaponSockets(a.weapon);
    return !!sockets.length && !!ATTACHMENT_COMPAT[attId]?.includes(a.weapon);
  }
  #magCap(a, w) { return w.magazine + (weaponSockets(a.weapon).length ? (a.attachStats?.magBonus ?? 0) : 0); }
  #installBagAttachments(a) {
    const sockCap = weaponSockets(a.weapon).length;
    if (!sockCap || !a.attachmentBag?.length) return;
    for (const att of [...a.attachmentBag]) {
      const bi = a.attachmentBag.indexOf(att);
      if (!ATTACHMENTS[att]) {
        a.attachmentBag.splice(bi, 1);
        a.attachmentBagRarities?.splice(bi, 1);
        continue;
      }
      if (a.weaponAttachments.length >= sockCap || a.weaponAttachments.includes(att) || !this.#weaponTakes(a, att)) continue;
      a.weaponAttachments.push(att);
      (a.attachmentRarities ??= []).push(a.attachmentBagRarities?.[bi] ?? 'INCOMUM');
      a.attachmentBag.splice(bi, 1);
      a.attachmentBagRarities?.splice(bi, 1);
    }
  }
  #recalcAttachStats(a) {
    a.attachStats = attachmentStats(weaponSockets(a.weapon).length ? a.weaponAttachments : [], a.weapon);
  }
  #creditMythic(a) {
    if (a.weaponSkin !== 'MITICA' || !mythicSkinFor(a.weapon)) return;
    a.mythicKills = (a.mythicKills ?? 0) + 1;
    const stage = mythicStageFromKills(a.mythicKills);
    if (stage !== a.mythicStage) {
      a.mythicStage = stage;
      if (!a.isBot) this.#emitTo(a.id, 'mythic', { stage, name: MYTHIC_STAGE_NAMES[stage - 1], weapon: a.weapon });
    }
  }

  // ---------- snapshot ----------
  // M3 — AOI: seleção de atores/projéteis relevantes p/ UM observador, com
  // histerese (ator já visível só sai em AOI_EXIT_M; novo entra em AOI_ENTER_M).
  #aoiFilter(forId, self) {
    const actors = this.#actors();
    const othersAll = actors.filter((a) => a.id !== forId);
    if (!this.aoiEnabled || !self) return { others: othersAll, bullets: this.bullets, grenades: this.grenades };
    const prev = this.aoiState.get(forId) ?? new Set();
    const next = new Set();
    const others = [];
    for (const a of othersAll) {
      // Mesma regra para vivos e cadáveres: a morte acontece onde o ator já
      // estava visível (prev) → o corpo entra pela histerese de saída e o
      // queda direcional (Fase 12) toca inteira antes de cular por distância.
      const d = dist2d(a.x, a.z, self.x, self.z);
      const limit = prev.has(a.id) ? AOI_EXIT_M : AOI_ENTER_M;
      if (d <= limit) { next.add(a.id); others.push(a); }
    }
    this.aoiState.set(forId, next);
    const near = (p) => dist2d(p.x, p.z, self.x, self.z) <= AOI_PROJECTILE_M;
    return { others, bullets: this.bullets.filter(near), grenades: this.grenades.filter(near) };
  }

  // Task 53 — estado do protocolo do trem p/ HUD/câmera (contrato do snapshot).
  #combatLocked() {
    return this.trainStartedAtEpoch !== null && Date.now() < this.combatLockedUntil;
  }
  #trainElapsedMs() {
    return this.trainStartedAtEpoch === null ? null : Date.now() - this.trainStartedAtEpoch;
  }

  // Task 53/68 — transições autoritativas do protocolo: saltos CONTROLADOS
  // determinísticos dos bots (i % 3 === 0, corredor seguro — prevenção de
  // acidentes), chegada ESCALONADA dos vagões (a cada 5 s — desembarque
  // obrigatório em slots anti-colisão) e desbloqueio (último vagão + 15 s).
  // Comboio: o MESMO passo com as funções do caminhão; o EVENTO DO RING
  // roda aqui (só no comboio — o trem online ainda não o envia).
  #stepTrainProtocol(dt = 1 / 20) {
    const elapsedMs = this.#trainElapsedMs();
    const convoy = this.zuIngress.mode === 'convoy';
    const landing = this.zuIngress.mode === 'landing';
    // Evento aleatório do Zu por ring (convoyEventOf — mesmo sorteio do
    // trem, textos do comboio): aviso 1,2 s antes, disparo no atMs, dano
    // LEVE (≤10 VL) só a quem está A BORDO; quem saltou antes escapa.
    // O incêndio é DoT (2 VL/s × 5 s) e PARA quando o operativo sai do
    // caminhão. Idempotente; dano ambiental (kind 'zu-event', sem autor).
    if (this.zuEvent) {
      const ev = this.zuEvent;
      if (this.zuOccurrencePlan) this.zuOccurrencePlan = transitionZuOccurrence(this.zuOccurrencePlan, elapsedMs);
      if (!this.zuEventWarned && elapsedMs >= ev.warnAtMs) {
        this.zuEventWarned = true;
        this.#emitAll('zuEventWarn', { kind: ev.kind, label: ev.label, atMs: ev.atMs, text: ev.warnText });
      }
      if (!this.zuEventFired && elapsedMs >= ev.atMs) {
        this.zuEventFired = true;
        this.zuEventDotT = ev.dotS;
        this.#emitAll('zuEvent', { kind: ev.kind, label: ev.label, atMs: ev.atMs, damageVL: ev.damageVL, dotDps: ev.dotDps, dotS: ev.dotS, text: ev.text });
        if (ev.damageVL > 0) {
          for (const a of this.#actors()) { const dmg = zuEventDamageFor(ev, a, ev.damageVL); if (dmg > 0 && a.alive && a.trainOnboard) this.#damage(a, dmg, null, 'zu-event'); }
        }
      }
      if (this.zuEventDotT > 0 && ev.dotDps > 0) {
        const step = Math.min(this.zuEventDotT, dt);
        this.zuEventDotT = Math.max(0, this.zuEventDotT - dt);
        const tickDmg = step * ev.dotDps;
        if (tickDmg > 0) {
          for (const a of this.#actors()) { const dmg = zuEventDamageFor(ev, a, tickDmg); if (dmg > 0 && a.alive && a.trainOnboard) this.#damage(a, dmg, null, 'zu-event'); }
        }
      }
    }
    const windowOpen = landing ? landingDoorWindowOpen(elapsedMs) : convoy ? convoyDoorWindowOpen(elapsedMs) : doorWindowOpen(elapsedMs);
    if (windowOpen) {
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || !b.trainOnboard || (i % 3) !== 0) continue;
        const jumpAt = ZU_TRAIN.DOOR_OPEN_MS + ((i * 431) % 2400);
        const ownWindowOpen = landing ? craftJumpWindowOpen(elapsedMs, b.wagon ?? 0) : convoy ? truckJumpWindowOpen(elapsedMs, b.wagon ?? 0) : wagonJumpWindowOpen(elapsedMs, b.wagon ?? 0);
        if (elapsedMs >= jumpAt && ownWindowOpen) this.#applyDoorJump(b, elapsedMs);
      }
    }
    // Task 68 — vagões/caminhões chegam a cada 5 s: quem estiver a bordo do
    // veículo w é OBRIGADO a desembarcar (slots determinísticos) e recebe o
    // escudo de pouso (15 s). trainArrived = ÚLTIMO veículo (compat Task 53).
    const vehicleCount = landing ? ZU_LANDING.CRAFT : convoy ? ZU_CONVOY.TRUCKS : ZU_TRAIN.WAGONS;
    const vehicleStopMs = (w) => (landing ? craftStopMs(w) : convoy ? truckStopMs(w) : wagonStopMs(w));
    while (this.lastWagonArrived + 1 < vehicleCount && elapsedMs >= vehicleStopMs(this.lastWagonArrived + 1)) {
      const w = ++this.lastWagonArrived;
      let disembarked = 0;
      for (const a of this.#actors()) {
        if (!a.alive || !a.trainOnboard || (a.wagon ?? 0) !== w) continue;
        // Reteste 09-12 — paridade com a sim: os bots desembarcam com folga
        // de 35 m ao longo da rota; o humano fica no slot canônico.
        const slot = landing
          ? landingSlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
            a.isBot ? ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M : 0)
          : convoy
            ? convoySlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
              a.isBot ? ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M : 0)
            : platformSlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
              a.isBot ? ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M : 0);
        a.x = slot.x; a.z = slot.z; a.y = slot.y; a.yaw = slot.yaw;
        a.vy = 0; a.onGround = true; a.dropPhase = null;
        a.trainOnboard = false;
        a.zuShieldT = ZU_TRAIN.GRACE_S;
        // Reteste 09-12 — paridade com a sim: rearma a proteção de spawn no
        // desembarque do HUMANO (vagões tardios chegam até 61 s, depois do
        // desbloqueio global — sem isso, só ganhavam o escudo).
        if (!a.isBot) this.spawnProtectUntil = Date.now() + SPAWN_PROTECTION.seconds * 1000;
        disembarked++;
      }
      this.#emitAll('wagonArrived', { wagon: w, stopMs: vehicleStopMs(w), disembarked, graceS: ZU_TRAIN.GRACE_S });
    }
    // F68 — NA CHEGADA do comboio (ZU_ARMORY.UNLOCK_MS) o vagão de armamentos
    // DESPERTA o loot REAL (só o trem tem vagão de armamentos — o comboio
    // não; o gate de modo preserva o trem bit a bit).
    if (this.zuIngress.mode === 'train' && !this.zuArmoryOpen && armoryActivate(this.zuArmoryLoot, elapsedMs) > 0) {
      this.zuArmoryOpen = true;
      this.#emitAll('zuArmoryOpen', { crates: ZU_ARMORY.CRATES, unlockMs: ZU_ARMORY.UNLOCK_MS, idPrefix: ZU_ARMORY.ID_PREFIX });
    }
    if (!this.trainArrived && this.lastWagonArrived >= vehicleCount - 1) {
      this.trainArrived = true;
      this.#emitAll('trainArrived', { graceS: ZU_TRAIN.GRACE_S });
    }
    if (!this.combatUnlockedAnnounced && Date.now() >= this.combatLockedUntil) {
      this.combatUnlockedAnnounced = true;
      // Reteste 08-12 — o escudo de pouso expirava EXATAMENTE no desbloqueio:
      // renova por 15 s no desbloqueio e liga a proteção de spawn (30 s).
      for (const a of this.#actors()) if (a.alive && !a.trainOnboard) a.zuShieldT = ZU_TRAIN.GRACE_S;
      this.spawnProtectUntil = Date.now() + SPAWN_PROTECTION.seconds * 1000;
      this.#emitAll('combatUnlocked', { graceS: ZU_TRAIN.GRACE_S });
    }
  }

  // Task 53/68 — salto de porta AUTORITATIVO (jogador via WS 'door_jump' ou bot
  // determinístico): valida janela DO PRÓPRIO VAGÃO (portas abertas e vagão
  // ainda em rota) e aplica a MESMA pose pura que o cliente prediz
  // (safeJumpPose — zero confiança no cliente). O salto antes da parada é
  // CONTROLADO: corredor seguro + prevenção dos prováveis acidentes + escudo
  // de pouso de 15 s (ataques + fora da Safe Zone).
  // Comboio: a mesma regra com a janela/pose/recibo do caminhão
  // (safeConvoyJumpPose — 1,5 m da carroceria; capotamento, colisão,
  // atropelamento, queda) e o raio seguro DO MUNDO.
  #applyDoorJump(actor, elapsedMs) {
    if (!actor.alive || !actor.trainOnboard || !this.trainRoutePts) return false;
    const convoy = this.zuIngress.mode === 'convoy';
    const landing = this.zuIngress.mode === 'landing';
    if (landing) {
      if (!landingDoorWindowOpen(elapsedMs)) return false;
      if (!craftJumpWindowOpen(elapsedMs, actor.wagon ?? 0)) return false;
    } else if (convoy) {
      if (!convoyDoorWindowOpen(elapsedMs)) return false;
      if (!truckJumpWindowOpen(elapsedMs, actor.wagon ?? 0)) return false; // caminhão parou → desembarque obrigatório
    } else {
      if (!doorWindowOpen(elapsedMs)) return false;
      if (!wagonJumpWindowOpen(elapsedMs, actor.wagon ?? 0)) return false; // vagão parou → desembarque obrigatório
    }
    const pose = landing
      ? safeLandingJumpPose(elapsedMs, this.trainRoutePts, actor.wagon ?? 0, this.jumpSafeRadius)
      : convoy
        ? safeConvoyJumpPose(elapsedMs, this.trainRoutePts, actor.wagon ?? 0, this.jumpSafeRadius)
        : safeJumpPose(elapsedMs, this.trainRoutePts, actor.wagon ?? 0, this.jumpSafeRadius); // Fase 12.2: paridade com a sim (era default 155 m)
    actor.x = pose.x; actor.z = pose.z; actor.y = pose.y; actor.yaw = pose.yaw;
    actor.vy = 0; actor.onGround = false; actor.dropPhase = 'chute';
    actor.trainOnboard = false;
    actor.zuShieldT = ZU_TRAIN.GRACE_S; // Task 68 — escudo de pouso (15 s)
    // Reteste 09-12 — paridade com a sim: rearma a proteção de spawn do
    // HUMANO no salto de porta (o desbloqueio global já passou).
    if (!actor.isBot) this.spawnProtectUntil = Date.now() + SPAWN_PROTECTION.seconds * 1000;
    const prevented = landing ? ZU_LANDING_ACCIDENTS : convoy ? ZU_CONVOY_ACCIDENTS : ZU_ACCIDENTS;
    this.#emitAll('doorJump', { id: actor.id, x: pose.x, z: pose.z, y: pose.y, wagon: actor.wagon ?? 0, early: true, shieldS: ZU_TRAIN.GRACE_S, prevented });
    this.#emitAll('zuEarlyJump', { id: actor.id, wagon: actor.wagon ?? 0, shieldS: ZU_TRAIN.GRACE_S, prevented });
    return true;
  }

  // Task 53 — pedido de salto de porta do jogador humano (WS 'door_jump').
  doorJump(id) {
    const actor = this.humans.get(id);
    if (!actor || !actor.alive || !actor.trainOnboard || !this.started) return false;
    return this.#applyDoorJump(actor, this.#trainElapsedMs());
  }

  // Counterplay do Zu AUTORITATIVO (WS 'zu_counterplay'): cinto no aviso
  // do acidente, máscara no aviso/durante o gás — janela da SSOT, zero
  // confiança no cliente. Proteção certa zera o dano do evento.
  zuCounterplay(id, action) {
    const actor = this.humans.get(id);
    if (!actor || !actor.alive || !actor.trainOnboard || !this.started || !this.zuEvent) return false;
    if (!zuCounterplayWindowOpen(this.zuEvent, action, this.#trainElapsedMs())) return false;
    if (action === 'belt') actor.zuBelt = true;
    else if (action === 'mask') actor.zuGasMask = true;
    else return false;
    this.#emitAll('zuCounterplay', { id: actor.id, action, kind: this.zuEvent.kind, label: zuCounterplayFor(this.zuEvent).label });
    return true;
  }

  snapshot(forId) {
    const self = this.humans.get(forId) ?? null;
    const actors = this.#actors();
    // M3 — AOI resolve UMA vez: others/bullets/grenades já filtrados p/ o observador.
    const aoi = this.#aoiFilter(forId, self);
    return {
      mode: '3d', roomId: this.id, region: this.region, seed: this.seed, scenarioId: this.scenario.id,
      tick: this.tickCount, time: this.time,
      state: this.state, started: this.started,
      over: this.state === ROOM_STATES.FINISHED,
      survival: { type: this.scenario.survival?.type ?? null, active: this.quantumActive || this.tsunamiActive || this.sporeActive || this.smokeActive, remaining: this.quantumRemaining || this.tsunamiRemaining || this.sporeRemaining || this.smokeRemaining, anchors: this.world.quantumAnchors ?? [] },
      ring: { ...this.ring },
      extraction: this.extraction ? structuredClone(this.extraction) : null,
      // Fauna de gameplay autoritativa (≤12 animais; global, sem AOI — o
      // bind do cliente precisa da lista inteira p/ amarrar os meshes).
      gameAnimals: faunaSnapshot(this.fauna),
      aliveCount: actors.filter((a) => a.alive).length,
      player: self ? this.#selfView(self) : null,
      others: aoi.others.map((a) => this.#otherView(a)),
      bullets: aoi.bullets.map((b) => ({ id: b.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, owner: b.owner, weapon: b.weapon })),
      grenades: aoi.grenades.map((g) => ({ id: g.id, x: g.x, y: g.y, z: g.z, vx: g.vx, vy: g.vy, vz: g.vz, owner: g.owner })),
      walls: this.walls.filter((w) => w.active).map((w) => ({ id: w.id, x: w.x, z: w.z, rot: w.rot, hp: Math.round(w.hp), owner: w.owner })),
      // Minas plantadas (mesh no cliente + estado na Packbag do dono)
      mines: this.mines.map((m) => ({ id: m.id, x: m.x, y: m.y, z: m.z, owner: m.owner, armed: !!m.armed })),
      // Fase 25 — estado das folhas de porta (global: visual balança em todo cliente)
      doors: this.doors.map((d) => ({ id: d.id, open: d.open, destroyed: d.destroyed, hp: Math.round(d.hp) })),
      // Fase 26 — estado do VIDRO (global: visual estilhaça em todo cliente)
      windows: this.windows.map((w) => ({ id: w.id, destroyed: w.destroyed, hp: Math.round(w.hp) })),
      loot: this.loot.map((i) => ({ id: i.id, x: i.x, y: i.y, z: i.z, name: i.name, kind: i.kind, rarity: i.rarity, level: i.level ?? null, active: i.active })),
      terminals: this.terminals.map((t) => ({ id: t.id, x: t.x, z: t.z, label: t.label, active: t.active, channeling: !!t.channelerId, channelProgress: t.channelProgress ?? 0 })),
      // Fase 12 — anúncio autoritativo do trem (late join/reconexão sincronizam
      // ou pulam a cinemática pelo elapsed; null antes do primeiro start).
      train: this.trainAnnounce ?? null,
      // Task 53 — protocolo do trem: estado consolidado (HUD: fase, janela das
      // portas, countdown do grace a partir do relógio do SERVIDOR).
      // Reteste 09-12 — o `zuTrain` era null no portal (trainStartedAtEpoch
      // null): o cliente nunca recebia o escudo e updateTrainHud retornava
      // antes de exibi-lo. No portal o objeto existe com phase 'portal' e o
      // escudo do próprio jogador; o resto do contrato não muda.
      zuTrain: this.trainStartedAtEpoch === null ? {
        startedAt: null,
        phase: 'portal',
        doorOpen: false,
        arrived: false,
        combatLockedUntil: 0,
        combatLocked: false,
        doorOpenAtMs: ZU_TRAIN.DOOR_OPEN_MS,
        arrivalAtMs: ZU_TRAIN.ARRIVAL_MS,
        graceS: ZU_TRAIN.GRACE_S,
        wagons: ZU_TRAIN.WAGONS,
        wagonCapacity: ZU_TRAIN.WAGON_CAPACITY,
        wagonGapMs: ZU_TRAIN.WAGON_GAP_MS,
        lastWagonStopMs: LAST_WAGON_STOP_MS,
        wagon: self?.wagon ?? null,
        shieldS: Math.round((self?.zuShieldT ?? 0) * 10) / 10,
      } : {
        startedAt: this.trainStartedAtEpoch,
        mode: this.zuIngress.mode,
        phase: zuTrainPhase(this.#trainElapsedMs()),
        doorOpen: this.zuIngress.mode === 'landing' ? landingDoorWindowOpen(this.#trainElapsedMs()) : this.zuIngress.mode === 'convoy' ? convoyDoorWindowOpen(this.#trainElapsedMs()) : doorWindowOpen(this.#trainElapsedMs()),
        arrived: this.trainArrived,
        combatLockedUntil: this.combatLockedUntil,
        combatLocked: this.#combatLocked(),
        doorOpenAtMs: ZU_TRAIN.DOOR_OPEN_MS,
        arrivalAtMs: ZU_TRAIN.ARRIVAL_MS,
        graceS: ZU_TRAIN.GRACE_S,
        // Task 68 — vagões (10×10, chegada a cada 5 s) + escudo de pouso DO PRÓPRIO jogador
        wagons: ZU_TRAIN.WAGONS,
        wagonCapacity: ZU_TRAIN.WAGON_CAPACITY,
        wagonGapMs: ZU_TRAIN.WAGON_GAP_MS,
        lastWagonStopMs: LAST_WAGON_STOP_MS,
        wagon: self?.wagon ?? null,
        // Comboio — contrato dos caminhões (5×20, último aos 36 s) + evento do ring
        ...(this.zuIngress.mode === 'convoy' ? {
          trucks: ZU_CONVOY.TRUCKS, truckCapacity: ZU_CONVOY.TRUCK_CAPACITY,
          truckGapMs: ZU_CONVOY.TRUCK_GAP_MS, lastTruckStopMs: LAST_TRUCK_STOP_MS,
        } : {}),
        ...(this.zuIngress.mode === 'landing' ? {
          craft: ZU_LANDING.CRAFT, craftCapacity: ZU_LANDING.CRAFT_CAPACITY,
          waves: ZU_LANDING.WAVES, lastCraftStopMs: LAST_CRAFT_STOP_MS,
        } : {}),
        zuEvent: this.zuEvent ?? null,
        zuOccurrencePlan: this.zuOccurrencePlan ?? null,
        zuBelt: !!self?.zuBelt, zuGasMask: !!self?.zuGasMask,
        shieldS: Math.round((self?.zuShieldT ?? 0) * 10) / 10,
      },
      events: forId ? this.drainEvents(forId) : [],
      online: true,
    };
  }
  // Fase 14 — payload da TRANSMISSÃO (pipeline /ws/spectator): contrato do
  // espectador com NOMES REAIS (displayName) — o standings do HUD mostra o
  // nome do operative/patente, não o id de conexão. Não-destrutivo: não drena
  // filas de eventos dos jogadores; usa o spectatorLog espelhado no #emitAll.
  spectatorView() {
    const actors = this.#actors();
    return {
      type: 'ROOM_TICK',
      roomId: this.id,
      timestamp: Date.now(),
      tick: this.tickCount,
      state: this.state,
      players: actors.map((a) => ({
        id: a.id,
        displayName: a.name ?? a.id,
        species: a.operativeId ?? null,
        posX: a.x, posY: a.z,
        yaw: a.yaw ?? 0,
        health: Math.max(0, Math.round(a.life ?? 0)),
        shield: Math.max(0, Math.round(a.armor ?? 0)),
        isDowned: !!a.knocked && !!a.alive,
        knockT: a.knocked ? Math.max(0, a.knockT ?? 0) : 0,
        isEliminated: !a.alive,
        kills: a.kills ?? 0,
      })),
      ringState: {
        currentPhase: this.ring.pulse,
        phaseName: this.ring.phaseName ?? null,
        dps: this.ring.dps ?? null,
        currentRadius: Math.round(this.ring.radius),
        ringCenter: [this.ring.x, 0, this.ring.z],
        isShrinking: this.ring.radius > this.ring.target,
        // Fase 61/Task 65 — segundos até a PRÓXIMA FASE canônica do mundo
        nextPhaseIn: Math.round(Math.max(0,
          ((this.zone[Math.min(this.zone.length - 1, (phaseStateAt(this.zone, this.zoneElapsed)?.index ?? 0) + 1)]?.startAt ?? 0)
          - this.zoneElapsed) / (this.ring.pace ?? 1))),
      },
      // Fase 25 — estado das FOLHAS na TRANSMISSÃO (id/open/destroyed/hp;
      // a posição é estática — o cliente busca o vão no layout pela seed)
      doors: this.doors.map((d) => ({ id: d.id, open: !!d.open, destroyed: !!d.destroyed, hp: Math.round(d.hp), active: !d.destroyed })),
      // Fase 26 — estado do VIDRO na TRANSMISSÃO (mesma gramática das folhas)
      windows: this.windows.map((w) => ({ id: w.id, destroyed: !!w.destroyed, hp: Math.round(w.hp), active: !w.destroyed })),
      // Fase 28 — eventos públicos + DANOs da transmissão intercalados por
      // tempo (o cliente deduplica pela chave type:timestamp).
      events: [...this.spectatorLog.slice(-20), ...this.spectatorDamageLog]
        .sort((a, b) => a.timestamp - b.timestamp)
        .map((e) => ({ ...e })),
    };
  }
  #selfView(a) {
    const st = a.abilityState ?? {};
    return {
      id: a.id, name: a.name, x: a.x, y: a.y, z: a.z, vy: a.vy, yaw: a.yaw, pitch: a.pitch,
      life: a.life, armor: a.armor, xp: a.xp, krc: a.krc, kills: a.kills, extracted: a.extracted,
      speed: a.speed, weapon: a.weapon, weaponSkin: a.weaponSkin ?? null, ammoMag: a.ammoMag, reloadT: a.reloadT, activeSlot: a.activeSlot,
      inventory: { ammo: { ...a.inventory.ammo }, medkit: a.inventory.medkit, bandage: a.inventory.bandage ?? 0, adrenaline: a.inventory.adrenaline ?? 0, energy: a.inventory.energy ?? 0, mine: a.inventory.mine ?? 0, food: a.inventory.food ?? 0, water: a.inventory.water ?? 0, frag: a.inventory.frag ?? 0, gloo: a.inventory.gloo ?? 0 }, gasMaskEquipped: !!a.gasMaskEquipped,
      // Combate (paridade): gear/anexos do próprio jogador p/ HUD/silhueta/ADS
      gear: { ...(a.gear ?? { vest: 0, helmet: 0, pack: 0 }) },
      defenseEquipped: { ...(a.defenseEquipped ?? {}) }, defenseLevels: { ...(a.defenseLevels ?? {}) }, defenseMax: a.defenseMax ?? 50,
      weaponAttachments: [...(a.weaponAttachments ?? [])],
      attachmentRarities: [...(a.attachmentRarities ?? [])],
      attachmentBag: [...(a.attachmentBag ?? [])],
      attachmentBagRarities: [...(a.attachmentBagRarities ?? [])],
      mythicKills: a.mythicKills ?? 0, mythicStage: a.mythicStage ?? 0,
      attachStats: a.attachStats ?? attachmentStats([]),
      slots: { ...a.slots }, alive: a.alive, onGround: a.onGround,
      hunger: a.hunger ?? 100, thirst: a.thirst ?? 100, packbagSelected: packbagVitalsNormalize(a.packbagSelected),
      moving: a.moving, sprinting: a.sprinting, ads: a.ads, stamina: a.stamina,
      crouching: a.crouching, prone: !!a.prone, sliding: a.sliding, slideT: a.slideT,      dropPhase: a.dropPhase ?? null,
      climb: a.climb ? { kind: a.climb.kind, phase: a.climbPhase ?? 0 } : null, climbLandT: a.climbLandT ?? 0,
      knocked: !!a.knocked, knockT: a.knockT ?? 0, reviveProgress: a.reviveProgress ?? 0, downedCount: a.downedCount ?? 0,
      extractedOut: !!a.extractedOut, extractT: a.extractT ?? 0, extractionFailed: !!a.extractionFailed,
      squad: a.squad ?? null, zexChannel: a.zexChannel ? { terminalId: a.zexChannel.terminalId, progress: a.zexChannel.progress, duration: ZEX_CHANNEL_SECONDS } : null,
      // Fase 11 — patente do perfil (nametag/HUD) + identidade OCE reivindicada
      patente: a.patente ?? null, officer: !!a.officer, officerCallsign: a.officerCallsign ?? null,
      // Fase 8 — identidade + habilidade (cooldown/duração em ticks @30Hz p/ HUD)
      operativeId: a.operativeId ?? null, temporaryArmor: a.temporaryArmor ?? 0,
      // Task 68 — vagão do protocolo ZU + escudo de pouso (15 s p/ adentrar a zona)
      wagon: a.wagon ?? null, zuShieldS: Math.round((a.zuShieldT ?? 0) * 10) / 10,
      abilityState: {
        cooldownTicks: Math.round((st.cooldownT ?? 0) * ABILITY_TICK_RATE),
        activeTicks: Math.round((st.activeT ?? 0) * ABILITY_TICK_RATE),
        effect: st.effect ?? null,
      },
      ackSeq: a.lastProcessedSeq,
    };
  }
  #otherView(a) {
    return {
      id: a.id, name: a.name, isBot: a.isBot,
      x: a.x, y: a.y, z: a.z, yaw: a.yaw, life: a.life,
      weapon: a.weapon, weaponSkin: a.weaponSkin ?? null, alive: a.alive, onGround: a.onGround,
      gear: { ...(a.gear ?? { vest: 0, helmet: 0, pack: 0 }) },
      weaponAttachments: [...(a.weaponAttachments ?? [])],
      attachmentRarities: [...(a.attachmentRarities ?? [])],
      mythicStage: a.mythicStage ?? 0,
      moving: a.moving, sprinting: a.sprinting, ads: a.ads, crouching: a.crouching, prone: !!a.prone, sliding: a.sliding, kills: a.kills,      dropPhase: a.dropPhase ?? null,
      climb: a.climb ? { kind: a.climb.kind, phase: a.climbPhase ?? 0 } : null, climbLandT: a.climbLandT ?? 0,
      knocked: !!a.knocked, knockT: a.knocked ? Math.max(0, a.knockT ?? 0) : 0, squad: a.squad ?? null,
      extractedOut: !!a.extractedOut, extractT: a.extractT ?? 0,
      // Fase 8 — identidade do operativo + marca de recon p/ minimapa
      op: a.operativeId ?? null, revealed: (a.revealedTicks ?? 0) > 0,
      // Fase 10 — marca de Oficial de Classe Especial (render dourado + nametag)
      officer: !!a.officer, officerCallsign: a.officerCallsign ?? null,
      // Fase 11 — patente no nametag dos remotos/bots
      patente: a.patente ?? null,
      // Task 68 — vagão do protocolo ZU (rótulo/organização dos operativos)
      wagon: a.wagon ?? null,
    };
  }

  metrics() {
    return {
      id: this.id, mode: this.mode, seed: this.seed, region: this.region,
      players: this.humans.size, capacity: this.capacity,
      bots: this.bots.length, botsAlive: this.bots.filter((b) => b.alive).length,
      officers: this.bots.filter((b) => b.officer).length, // Fase 10
      state: this.state, started: this.started,
      private: this.isPrivate, squad: this.squad,
      ageMs: Date.now() - this.createdAt, lastActivityMs: Date.now() - this.lastActivity,
      alive: this.#actors().filter((a) => a.alive).length,
    };
  }
}
