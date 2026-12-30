// Khaaos Run — Simulação 3D headless determinística (CIGKV / Battle Royale TPS)
// Autoridade total da partida: movimento, tiro, zona, loot e eliminação vivem aqui.
// O renderizador (main3d/world3d) apenas interpreta o estado — mesmo contrato da
// simulação 2D (shared/simulation.js), em espaço y-up, unidades em metros.
import { SeededRng } from '../shared/rng.js';
import { WEAPONS, rollLoot, weaponSockets, ATTACHMENT_COMPAT } from '../shared/weapons.js';
import { buildWorldLayout } from './layout3d.js';
import { valeSurfaceHeightAt } from './valeMirantePlan.js'; // Vale F1 — altura única do CIGKV (pack-02, como layout3d)
import { deriveSolidColliders, relocateStructuresFromSlots, relocateOverlappingStructures } from './colliders3d.js'; // colisão sólida SSOT (dressing/props/heróis/estação/mobília)
// Fase 24 — interiores acessíveis: colliders ocos + floors pisáveis vêm do MESMO
// plano determinístico da casca visual (interiors3d) — porta que se atravessa é
// o vão que se vê; janelas deixam balas/LOS passarem
// Fase 25 — portas FUNCIONAIS: folha dinâmica no vão (abre/fecha com E,
// destrutível por balas/explosão) + pathing de bots por portas + loot interior
import {
  hollowAccess, doorwaysOf, doorBoxCollider, footprintHas,
  localPointToWorld, MEZZ, DOOR_MECH, doorMaterialOf,
  windowPanelsOf, windowBoxCollider, WINDOW_MECH,
} from './interiorsPlan.js';
import { matchDurationSecondsFor, resolveScenario } from './scenarios.js';
import { getOperativeAbility } from './operativeAbilities.js';
// Fase 10 — Oficiais de Classe Especial (7º/9º artigos do POJ): identidade e
// combate de elite compartilhados com a MatchRoom3D (mesma tabela canônica)
import { SPECIAL_CLASS_OFFICERS, officerCombatParams, shouldWithdraw } from './officers.js';
// Fase 28 — Arsenal & Equipamento FF: níveis de gear, caixa de morte e airdrop
import { GEAR_LIMITS, GEAR_NAMES, GEAR_ARMOR_BONUS, gearFromArmor, deathBoxContents, supplyDropEvent, SUPPLY_DROP } from './gear3d.js';
// Fase 30/31/32 — anexos generalizados, skins míticas por arma e raridade dos anexos
import { attachmentStats, mythicStageFromKills, MYTHIC_STAGE_NAMES, ATTACHMENTS, mythicSkinFor, attachmentRarityFor } from './attachments3d.js';
import { ZU_TRAIN, COMBAT_UNLOCK_MS, LAST_WAGON_STOP_MS, zuTrainPhase, doorWindowOpen, wagonOfIndex, wagonSeatOfIndex, wagonStopMs, wagonJumpWindowOpen, trainRoute, safeJumpPose, platformSlotPose, seedHashOf, faceCenterYaw, ZU_ACCIDENTS } from '../shared/zuTrain.js'; // Task 53/68 — protocolo oficial de entrada ZU (vagões + salto controlado + escudo)
import { zuCounterplayFor, zuCounterplayWindowOpen, zuEventDamageFor } from '../shared/zuInterior.js'; // Fase 9a — compatibilidade visual/counterplay
import { createZuOccurrencePlan, eventForZuOccurrence, transitionZuOccurrence } from '../shared/zuOccurrenceOrchestrator.js';
import { ZU_CONVOY, LAST_TRUCK_STOP_MS, truckOfIndex, truckSeatOfIndex, truckStopMs, truckJumpWindowOpen, convoyDoorWindowOpen, safeConvoyJumpPose, convoySlotPose, convoyEventOf, ZU_CONVOY_ACCIDENTS } from '../shared/zuConvoy.js'; // Comboio de caminhões de guerra do Zu (Ckesalth/Arukheea) — mesmo protocolo do trem, outro veículo
import { ZU_LANDING, landingRoute, LAST_CRAFT_STOP_MS, craftOfIndex, craftSeatOfIndex, craftStopMs, craftJumpWindowOpen, landingDoorWindowOpen, safeLandingJumpPose, landingSlotPose, ZU_LANDING_ACCIDENTS } from '../shared/zuLanding.js'; // Desembarque naval do Zu (Arukheea) — 10 lanchas × 10, rampa de proa
import { ZU_ARMORY, armoryLootInstances, armoryActivate } from '../shared/zuArmory.js'; // F68 — vagão de armamentos com LOOT REAL na chegada
import { scheduleFor, phaseStateAt, centerDrift, linearScaleFor, arenaRingStartFor, advanceRingElapsed, ringPaceForAlive } from './safeZone.js';
import { createExtractionState, extractionTrigger, stepExtraction, inField, extractionOutcomeFor } from './extraction3d.js'; // Extração por drones (Lucas 2026-12-18) // Fase 61 — zona segura no cânon de cada mundo; Fase 12 — escala do mundo
import { attachmentsForDrop } from '../shared/weapons.js';
import { tickHunger, eatFood, pickupFood, hungerEffects, HUNGER, SAFE_PACK } from './hunger3d.js';
import { tickThirst, drinkWater, pickupWater, thirstEffects, THIRST } from './thirst3d.js';
import { vitalsDrainPerSecond, vitalsStabilized, thirstBlocksSprint, hungerRecoveryMul } from './vitalsProtocol3d.js'; // Protocolo Sede/Fome por mundo (Lucas 2026-12-28)
// Fauna de gameplay (dedo-duro/predador/presa): SSOT pura compartilhada com
// a sala online (room3d) — spawn/cérebro/estímulos/caça idênticos nos dois.
import {
  createFaunaState, stepFauna, damageGameAnimal, rayAnimalHit, faunaSnapshot,
  queueFaunaStimulus as queueFaunaStimulusSSOT, queueFaunaSoundStimulus,
  actorFaunaProfile, faunaDangers, faunaAttractors,
} from './faunaGameplay3d.js';
import { floraCoverSpots, floraCoverIndex } from './naturePlan.js'; // flora funcional: cobertura do prefixo Low
import { PACKBAG_MEDICINE, PACKBAG_STARTING_AMMO, PACKBAG_ENERGETICO_RECOVERY, packbagGearLevelForRing, packbagMedicineHeal, packbagOccupiesSpace, packbagIsDefense, packbagDefensePoints, packbagDefenseNormalize, packbagDefenseChoose, packbagDefenseNextLevel, packbagDefenseOwnedMax, packbagDefenseTotal, packbagDefenseEffectiveGear, PACKBAG_MINE, normalizeLootPersist } from './packbagRules3d.js';
// Sistema de combate (design aprovado): envelopes por arma, zonas ×2,5/×1/×0,7
// e colete % só no corpo — SSOT pura em combat3d.js, consumida aqui (offline),
// pela sala online (room3d.js) e pelo áudio (audibleRange).
import {
  COMBAT_ENVELOPES, ZONE_MULT, VEST_REDUCTION, HEADSHOT_MULT,
  vestReductionFor, helmetReductionFor, applyVest, applyGearProtection, soakDefense, bulletDamageFor, audibleRangeFor,
} from './combat3d.js';
export { COMBAT_ENVELOPES, ZONE_MULT, VEST_REDUCTION, HEADSHOT_MULT, vestReductionFor, helmetReductionFor, applyVest, applyGearProtection, soakDefense, audibleRangeFor };

export const WORLD = { size: 400, ring: { x: 0, z: 0, radius: 170 }, gravity: -22, jumpVel: 7.4 }; // Fase 12 — defaults da escala 1×; por mundo: layout.size (clamp) e arenaRingStartFor (anel inicial)
export const PLAYER_R = 0.45, PLAYER_H = 1.8, HEAD_Y = 1.5, LIMBS_Y = 0.75; // zonas: cabeça >1,5 · corpo 0,75–1,5 · membros <0,75
export const MATCH_TIME = 420, PULSE_INTERVAL = 45;
// MATCH_TIME permanece como default legado de W1–W4; sim3d e salas resolvem
// explicitamente a duração do cenário. PULSE_INTERVAL é legado sem uso.
export const BOT_SIGHT_3D = 85; // alcance de visão da IA (m) — sim offline (igual ao da sala online)

// Fase 25 — portas funcionais/destrutíveis: MESMOS números na sim offline,
// MatchRoom3D e predição (folha fechada colide; aberta balança sem colidir).
// CALIBRAÇÃO 25.1 (gameplay real): madeira hp 200 — g19 (22 dmg) ~10 balas,
// m4 (31) ~7 balas, sucata 72/hit = 3 golpes (melee é a entrada silenciosa).
// METAL (hangar): hp 500 e melee relativamente menos eficaz — a folha metálica
// range e amassa, mas cobra munição (g19 ~23 balas).
export const DOOR = Object.freeze({ ...DOOR_MECH, meleeMult: 3.0, hpMetal: 500, meleeMultMetal: 2.0 });

// hp/mult da folha pelo MATERIAL (hangar/depot = metal, resto = madeira) — fonte
// única usada por sim offline, MatchRoom3D e testes
export function doorHpFor(kind) { return doorMaterialOf(kind) === 'metal' ? DOOR.hpMetal : DOOR.hp; }
export function doorMeleeMultFor(kind) { return doorMaterialOf(kind) === 'metal' ? DOOR.meleeMultMetal : DOOR.meleeMult; }

// Fase 26 — janelas destrutíveis (vidro): MESMOS números na sim offline,
// MatchRoom3D e visual. Intacto: bala RACHA (para no vidro); a quebra libera
// a passagem (a bala que estilhaça SEGUE com dano cheio). Melee sempre
// estilhaça no 1º golpe (72×4 ≫ 30) e granada no raio idem porta (×2).
export const WINDOW = Object.freeze({ ...WINDOW_MECH, meleeMult: 4.0 });

// ---- Fase 4 — Infiltração Aérea (assinatura BR/FreeFire) ----
// A partida começa com os operativos caindo do céu: queda livre (SKY) até a
// altitude de abertura automática do paraquedas, depois descida lenta (CHUTE).
// A física vive em stepActorMovement — sim offline, MatchRoom3D e predição do
// cliente replicam EXATAMENTE o mesmo comportamento.
export const DROP_START_Y = 140;       // altitude de inserção (m)
export const DROP_OPEN_Y = 45;         // abertura automática do paraquedas (m)
export const DROP_SKY_GRAVITY = -34;   // gravidade da queda livre
export const DROP_SKY_MAX_FALL = -52;  // terminal velocity da queda livre
export const DROP_CHUTE_GRAVITY = -6.5;// gravidade com paraquedas aberto
export const DROP_CHUTE_MAX_FALL = -9; // terminal velocity com paraquedas
// Salto de porta do transporte (Lucas, 2026-12-27/29): NUNCA paraquedas.
// Fase 'door' é queda curta da porta/rampa (5,5 m) com gravidade do
// mundo, sem dossel — o render só desenha paraquedas na fase 'chute'
// (infiltração aérea legada). Escudo de 15 s segue no salto/desembarque.
export const DROP_DOOR_GRAVITY = -22; // gravidade do mundo na queda de porta
export const DROP_DOOR_MAX_FALL = -16; // terminal da queda curta de porta
export const DROP_SPEED_MULT = 2.6;    // deriva horizontal no ar (× velocidade base)

// ---- Fase 4 — Arremessáveis táticos (granada FRAG + Gloo Wall) ----
export const FRAG = {
  fuse: 2.2,            // s até detonar após o arremesso
  speed: 21,            // m/s de saída da mão
  loft: 0.42,           // fração da velocidade aplicada para cima
  bounce: 0.38,         // energia conservada no quique (XZ e Y)
  gravity: -19,
  damage: 110,          // dano no epicentro
  radius: 9,            // raio letal (m)
  wallAttenuation: 0.25,// fração do dano se a parede está entre epicentro e alvo
  cap: 3,               // máximo carregado
};
export const GLOO = {
  w: 4, h: 3, d: 0.4,   // dimensões da parede (m) — rot 0 (ao longo de X) ou 90°
  hp: 220,              // pontos de vida (balas/granada desgastam)
  duration: 60,         // s até se dissolver
  forward: 2.2,         // distância à frente do jogador
  cap: 2,               // máximo carregado
};
// Mina terrestre da Packbag (Lucas 2026-12-28: "mina estático" — ocupava
// espaço e não fazia nada). Ocupa espaço, número limitado (inventory.mine);
// toque arma no chão à frente, arma em armSeconds e detona por proximidade
// de inimigo pelo MESMO caminho de explosão da granada (#detonate).
export { PACKBAG_MINE }; // SSOT em packbagRules3d.js

// Fase 32 — ECONOMIA DE SOBREVIVÊNCIA dos bots: MESMOS números em sim offline,
// MatchRoom3D e testes. Bots eram 'ocos': a F25 fazia a patrulha mirar pontos
// de loot, mas a coleta (#interact) era exclusiva do input do jogador — o bot
// chegava, não pegava NADA e lutava com o loadout do spawn até morrer; os
// medkit/frag/gloo do spawn nunca eram usados. Agora: coleta por proximidade
// (mesmo alcance do #interact), cura fora de combate e frag/gloo no engajamento
// com cadência humana (rng determinístico pela seed).
export const BOT_SURVIVAL = Object.freeze({
  sense: 9,          // raio de interesse pelo loot (atração em patrol/hunt)
  collect: 2.6,      // alcance de coleta (= #interact do jogador)
  yBand: 2.2,        // banda vertical da coleta (= #interact)
  lootCd: 0.5,       // respiro entre coletas (não varre a sala num tick)
  medkitBelow: 45,   // vida que dispara a cura
  medkitCd: 5,       // respiro pós-cura (evita re-uso imediato)
  fragMin: 8,        // banda de distância útil do frag (m)
  fragMax: 30,
  fragChance: 0.34,  // chance por oportunidade (rng — determinístico pela seed)
  fragCdMin: 9, fragCdVar: 5, // cadência humana entre frags (s)
  glooBelow: 60,     // vida que dispara a defesa
  glooChance: 0.5,
  glooCdMin: 14, glooCdVar: 6,
});
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Conversão do catálogo 2D (px) para métricas 3D (m): velocidade do projétil
// pela escala documentada; gravidade/drag por categoria. Alcance máximo,
// dano base, falloff e alcance audível vêm do ENVELOPE por arma do sistema
// de combate (combat3d.js) — teto duro: pistola 30 m, espingarda 40 m,
// fuzil 100 m, zero de dano além. O catálogo shared (2D legado) não muda.
const SCALE = { bullet: 1 / 2.2 };
export const WEAPONS3D = {};
for (const [id, w] of Object.entries(WEAPONS)) {
  const env = COMBAT_ENVELOPES[id];
  const phys = {
    sidearm: { gravity: 0.85, drag: 0.002 },
    smg: { gravity: 0.72, drag: 0.003 },
    rifle: { gravity: 0.48, drag: 0.0015 },
    sniper: { gravity: 0.22, drag: 0.0005 },
    energy: { gravity: 0.12, drag: 0.0008 },
    melee: { gravity: 0, drag: 0 },
    // F36 — SG-12: chumbo grosso cai rápido; MG-6: cano longo sustenta o 7.62.
    shotgun: { gravity: 1.05, drag: 0.005 },
    lmg: { gravity: 0.5, drag: 0.0018 },
  }[w.category] ?? { gravity: 0.8, drag: 0.002 };
  WEAPONS3D[id] = {
    ...w,
    damage: env?.damage ?? w.damage,
    range: env?.range ?? Math.round(w.range / 2.2),
    bulletSpeed: Math.round(w.projectileSpeed * SCALE.bullet) || 0,
    spread: { melee: 0, sidearm: 0.014, smg: 0.024, rifle: 0.013, sniper: 0.003, energy: 0.007, shotgun: 0.05, lmg: 0.019 }[w.category] ?? 0.02,
    reload: { sidearm: 1.4, smg: 1.9, rifle: 2.1, sniper: 2.8, energy: 2.2, melee: 0, shotgun: 2.6, lmg: 3.6 }[w.category] ?? 2,
    combatClass: env?.combatClass ?? w.category,
    audibleRange: env?.audibleRange ?? 90,
    silencedAudibleRange: env?.silencedAudibleRange ?? 40,
    ballistic: {
      ...phys,
      falloffStart: env?.falloffStart ?? 24,
      falloffEnd: env?.falloffEnd ?? 100,
      minDamage: env?.minDamage ?? 0.6,
    },
  };
}
// Função ÚNICA de dano de projétil (sim offline + sala online): base ×
// falloff(distância, zero além do teto) × zona (cabeça ×2,5/corpo ×1/
// membros ×0,7) × colete (só corpo). opts: { baseDamage, vestLevel }.
export function bulletDamage(weaponId, distance, zone = 'body', opts = {}) {
  return bulletDamageFor(WEAPONS3D[weaponId], distance, zone, opts);
}
export const AMMO_CAP = { '9MM': 120, '5.56': 150, '7.62': 120, '.338': 25, CELL: 60, SHELL: 100 }; // F28: 7.62 (AR-47) · F36: SHELL (SG-12)

// Rastejar voluntário (deitado): fração da velocidade base. Abaixo do
// agachado (0.58) e do rastejo DBNO (0.42 é nocaute; aqui o corpo está
// íntegro e mira estável — spread ×0.6 compensa a exposição ao se mover).
export const PRONE_CRAWL_MULT = 0.38;
export const ZEX_CHANNEL_SECONDS = 4;
export const ZEX_CHANNEL_CANCEL_DISTANCE = 0.75;
export const EXTRACT_XP = 250;

export const DEFAULT_INPUT = Object.freeze({
  seq: 0, dx: 0, dy: 0, yaw: 0, pitch: 0, fire: false, ads: false, sprint: false,
  crouch: false, prone: false, jump: false, interact: false, reload: false, medkit: false, throw: false, gloo: false, ability: false,
  eat: false,   // fome — consumir ração / carne
  drink: false, // sede — beber cantil / água de Safe Pack
});

// Fase 5 — Espectador: após a eliminação do jogador, a partida CONTINUA (bots
// lutam entre si) e o cliente acompanha outro operativo. Com `spectate: false`
// (padrão legado/testes) a morte encerra a partida imediatamente.
export const SPECTATE_MIN_ALIVE = 2;

// ---------- Fase 7 — Squad & protocolo DBNO de 7 s ----------
// O primeiro dano letal coloca o jogador em estado caído por no máximo sete
// segundos. H/medkit pode recuperar o próprio jogador ou um aliado do squad;
// E ainda canaliza o revive. Dano letal recebido já caído confirma eliminação.
export const DBNO = {
  bleedOutSeconds: 7,      // janela máxima para autocuidado ou socorro
  bleedOutDecay: 1,        // cada novo nocaute conserva o prazo acordado de 7 s
  reviveSeconds: 3.2,      // canalização de revive (segure E)
  reviveDistance: 2.4,     // alcance do revive (m)
  reviveLifeFraction: 0.3, // vida restaurada no revive — 30 HP fixos, acordo
                           // UE5.8 (Heal(30.0f)) / raiz (@shared/dbno.reviveHealFlatHp)
  crawlSpeedMult: 0.42,    // velocidade rastejando
};

// Esquadrões determinísticos: ids na ordem recebida → grupos de `size` (sq-1..)
export function assignSquads(actorIds, size = 4) {
  const squads = {};
  actorIds.forEach((id, i) => { squads[id] = `sq-${Math.floor(i / size) + 1}`; });
  return squads;
}

// Aplica o estado de nocaute em um ator (vida já <= 0). Retorna o próprio ator.
export function knockActor(a, ownerId, kind = 'body') {
  a.knocked = true;
  a.alive = true;
  a.life = 0;
  a.knockT = DBNO.bleedOutSeconds * Math.pow(DBNO.bleedOutDecay, a.downedCount ?? 0);
  a.downedCount = (a.downedCount ?? 0) + 1;
  a.reviveProgress = 0;
  a.lastReviveTick = -1;
  if (ownerId) a.lastHitBy = ownerId;
  a.lastKnockKind = kind;
  return a;
}

// Melhor alvo de revive: exige mesmo esquadrão quando o ator pertence a um;
// sem squad (solo), permite qualquer jogador caído e vivo dentro do alcance.
export function reviveTargetFor(actor, candidates) {
  let best = null, bestD = DBNO.reviveDistance;
  for (const c of candidates) {
    if (c === actor || !c.alive || !c.knocked) continue;
    if (actor.squad && c.squad !== actor.squad) continue;
    const d = Math.hypot(c.x - actor.x, c.z - actor.z);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

// Um passo de canalização de revive. Retorna true quando concluído.
export function stepRevive(target, dt) {
  target.reviveProgress = (target.reviveProgress ?? 0) + dt;
  if (target.reviveProgress >= DBNO.reviveSeconds) {
    target.knocked = false;
    target.reviveProgress = 0;
    target.life = Math.round(100 * DBNO.reviveLifeFraction);
    return true;
  }
  return false;
}

// ---------- Fase 7 — balanceamento da letalidade dos bots ----------
// Constantes CENTRALIZADAS (sim offline e MatchRoom3D consomem as MESMAS fórmulas).
// Após o fix NaN da Fase 5, os bots finalmente acertam — o tuning reintroduz
// tempo de reação, erro por distância e rajadas mais curtas, além de dano que
// decai com a distância (bots continuam letais de perto, toleráveis de longe).
export const BOT_COMBAT = {
  // Recalibrado no sistema de combate: o soak de pool (60%) saiu e o dano
  // base do fuzil subiu (44/48) — manter 0,55→0,34 dobraria a letalidade
  // do bot contra o jogador. 0,42→0,26 preserva a ordem de grandeza do
  // dano na vida de quem tem colete, sem apagar o bot de perto.
  dmgScaleClose: 0.42,  // dano boca do cano (fração do dano da arma)
  dmgScaleFar: 0.26,    // dano no limite do decaimento
  dmgFarStart: 14,      // m — início do decaimento de dano
  dmgFarEnd: 64,        // m — fim do decaimento
  aimErrBase: 0.5,      // erro humano base (m no ponto alvo)
  aimErrPerM: 0.014,    // erro adicional por metro de distância
  aimErrMax: 1.35,      // teto do erro
  reactionMin: 0.38,    // s de reação ao adquirir alvo
  reactionMax: 0.8,
  burstMin: 2,          // tiros por rajada (antes: 3)
  burstMax: 5,          // (antes: 6)
  burstCooldownMin: 1.25, // pausa entre rajadas (antes: 1.1)
  burstCooldownMax: 2.7,  // (antes: 2.5)
  reloadChance: 0.25,
};
export function botAimError(d) {
  return BOT_COMBAT.aimErrBase + Math.min(BOT_COMBAT.aimErrMax - BOT_COMBAT.aimErrBase, d * BOT_COMBAT.aimErrPerM);
}
export function botDamageScale(d) {
  const t = clamp((d - BOT_COMBAT.dmgFarStart) / (BOT_COMBAT.dmgFarEnd - BOT_COMBAT.dmgFarStart), 0, 1);
  return BOT_COMBAT.dmgScaleClose + (BOT_COMBAT.dmgScaleFar - BOT_COMBAT.dmgScaleClose) * t;
}

// ---------- Fase 9 — rebalance da letalidade contra PARAQUEDISTAS ----------
// A infiltração aérea é o cartão de visita do Khaaos Run: nenhum operativo deve
// morrer no céu antes de tocar o solo. Regras aplicadas IGUALMENTE pela sim
// offline e pela MatchRoom3D (mesma tabela, mesmo contrato determinístico):
//  1) queda livre ('sky') NUNCA é engajada;
//  2) paraquedas aberto ('chute') só é engajável nos metros finais da descida
//     (abaixo de chuteEngageMaxY), com erro dobrado e dano reduzido;
//  3) pós-pouso existe uma janela de "impacto de pouso" (landingGraceSeconds)
//     em que o alvo recém-aterrissado sofre menos dano e é mais difícil de acertar.
export const DROP_ENGAGEMENT = Object.freeze({
  chuteEngageMaxY: 18,       // m — teto de engajamento com paraquedas aberto
  airborneErrMult: 2.0,      // erro humano ×2 contra alvo no ar
  airborneDmgScale: 0.45,    // dano de bot ×0.45 contra alvo no ar
  landingGraceSeconds: 1.5,  // janela de impacto de pouso (s)
  graceErrMult: 1.6,         // erro ×1.6 durante a janela de pouso
  graceDmgScale: 0.55,       // dano ×0.55 durante a janela de pouso
});

// ---------- Reteste 08-12 — PROTEÇÃO DE SPAWN ----------
// O reteste ao vivo (10 partidas, 08/12) provou que o jogador morre em 8–27 s
// em campo aberto, dentro da zona segura: o escudo de pouso (15 s) expira
// exatamente no desbloqueio do combate (trem: vagão 0 pousa aos 16 s + 15 s
// = 31 s = desbloqueio) ou nem existe (portal: bots engajam no tick 0), e os
// 12 bots desembarcam na mesma plataforma (bot mais próximo a 3 m do spawn).
// Nos primeiros 30 s após o desbloqueio (ou do início, no portal), os bots
// erram mais e causam menos dano contra o jogador HUMANO — tempo de chegar
// a uma cobertura e lootear. Não afeta bot-vs-bot nem o dano do ring.
export const SPAWN_PROTECTION = Object.freeze({
  seconds: 30,       // janela de proteção após o desbloqueio de combate
  errMult: 1.5,      // erro humano ×1,5 contra o jogador humano
  dmgMult: 0.5,      // dano de bot ×0,5 contra o jogador humano
});

// Um bot pode ADQUIRIR este ator como alvo? (queda livre e chute alto são intocáveis)
export function botCanEngage(target) {
  if (!target) return false;
  if (target.dropPhase === 'sky') return false;
  if (target.dropPhase === 'chute' && (target.y ?? 0) > DROP_ENGAGEMENT.chuteEngageMaxY) return false;
  return true;
}

// Modificadores de tiro do bot contra este alvo (erro e dano).
export function botTargetModifiers(target) {
  if (target?.dropPhase === 'chute') {
    return { errMult: DROP_ENGAGEMENT.airborneErrMult, dmgMult: DROP_ENGAGEMENT.airborneDmgScale };
  }
  if ((target?.landGraceT ?? 0) > 0) {
    return { errMult: DROP_ENGAGEMENT.graceErrMult, dmgMult: DROP_ENGAGEMENT.graceDmgScale };
  }
  return { errMult: 1, dmgMult: 1 };
}

// ---------- utilitários de colisão ----------
// Exportados para reuso pela MatchRoom3D autoritativa (server/room3d.js).
export function circlePushAabb(px, pz, r, b) {
  const cx = clamp(px, b.minX, b.maxX), cz = clamp(pz, b.minZ, b.maxZ);
  const dx = px - cx, dz = pz - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) { const d = Math.sqrt(d2), push = r - d; return { x: px + (dx / d) * push, z: pz + (dz / d) * push }; }
  const l = px - b.minX, rt = b.maxX - px, t = pz - b.minZ, bt = b.maxZ - pz;
  const m = Math.min(l, rt, t, bt);
  if (m === l) return { x: b.minX - r, z: pz };
  if (m === rt) return { x: b.maxX + r, z: pz };
  if (m === t) return { x: px, z: b.minZ - r };
  return { x: px, z: b.maxZ + r };
}
export function rayAabb(ox, oy, oz, dx, dy, dz, box, maxT) {
  let tmin = 0, tmax = maxT;
  // Caminho quente: não criar arrays, destructuring ou pares temporários para
  // cada raio. A forma escalar preserva o slab test original e reduz pressão
  // no GC durante LOS, projéteis e explosões.
  if (Math.abs(dx) < 1e-9) { if (ox < box.minX || ox > box.maxX) return null; }
  else {
    let t1 = (box.minX - ox) / dx, t2 = (box.maxX - ox) / dx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null;
  }
  if (Math.abs(dy) < 1e-9) { if (oy < box.yMin || oy > box.yMax) return null; }
  else {
    let t1 = (box.yMin - oy) / dy, t2 = (box.yMax - oy) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null;
  }
  if (Math.abs(dz) < 1e-9) { if (oz < box.minZ || oz > box.maxZ) return null; }
  else {
    let t1 = (box.minZ - oz) / dz, t2 = (box.maxZ - oz) / dz;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return null;
  }
  return tmin;
}

// ============================================================================
// Fase 31 — VÃOS DE VIDRO CONSCIENTES (pura/determinística): o painel define a
// ABERTURA da janela MESMO com o vidro destruído (a fresta segue útil — balas
// passam); com o vidro íntegro ele é também o alvo balístico (racha/estilhaça).
// Consumido por sim3d/room3d (#stepBot: mira no vão + standoff de aproximação)
// e pelo HUD (barra de HP da janela ao mirar — raio da crosshair).
// ============================================================================
export function windowPaneOnSegment(ox, oy, oz, tx, ty, tz, windows) {
  let dx = tx - ox, dy = ty - oy, dz = tz - oz;
  const len = Math.hypot(dx, dy, dz);
  if (!(len > 0.01)) return null;
  dx /= len; dy /= len; dz /= len;
  let best = null, bestT = Infinity;
  for (const p of windows ?? []) {
    const box = windowBoxCollider(p, true); // abertura persiste mesmo após estilhaçar
    if (!box) continue;
    const t = rayAabb(ox, oy, oz, dx, dy, dz, box, len);
    if (t !== null && t < bestT) { best = p; bestT = t; }
  }
  return best ? { pane: best, t: bestT } : null;
}
export function rayCharacter(ox, oy, oz, dx, dy, dz, ch, maxT) {
  // cápsula aproximada: cilindro vertical r=PLAYER_R, y∈[ch.y, ch.y+PLAYER_H]
  // (ch.y é a base do ator; 0 no chão — suporte a salto/lag compensation)
  const base = ch.y ?? 0;
  // Postura (comandos mobile 2026-12-15): deitado/agachado abaixam a
  // cápsula de verdade — cobertura baixa protege quem deita, como no
  // FreeFire; a zona de cabeça acompanha a altura real do corpo.
  const height = ch.prone ? 0.55 : (ch.crouching ? 1.15 : PLAYER_H);
  const headY = ch.prone ? 0.42 : (ch.crouching ? 0.95 : HEAD_Y);
  const mx = ox - ch.x, mz = oz - ch.z;
  const a = dx * dx + dz * dz;
  if (a < 1e-9) return null;
  const b = 2 * (mx * dx + mz * dz), c = mx * mx + mz * mz - PLAYER_R * PLAYER_R;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t < 0 || t > maxT) return null;
  const hy = oy + dy * t;
  if (hy < base || hy > base + height) return null;
  const zone = hy > base + headY ? 'head' : (hy < base + LIMBS_Y ? 'limbs' : 'body');
  return { t, head: zone === 'head', zone };
}

// ---------- movimento compartilhado (servidor autoritativo + predição do cliente) ----------
// Extraído do #stepActor para que a predição client-side replique EXATAMENTE a
// física da MatchRoom3D: mesma velocidade, colisão AABB e integração vertical.
// Aplica APENAS cinemática — combate/timers ficam na responsabilidade de quem chama.

// Fase 24 — superfícies pisáveis (degraus, mezaninos). STEP_UP = degrau que o
// ator sobe andando; STEP_DOWN = desnível que desce "grudado" ao chão (sem
// virar queda). Mundo SEM floors => supportAt = 0 (comportamento legado).

// ---------- broadphase espacial (colisão 2026-12-14) ----------
// Grade uniforme de 16 m sobre colliders/floors, cache por identidade do
// array (WeakMap). Arrays dinâmicos (concat com gloo/portas) ganham grade
// própria; mutação no lugar (testes zeram length) é detectada por
// length+pontas e reconstrói. Candidatos voltam em ORDEM ORIGINAL do array
// — a resolução sequencial do circlePushAabb fica bit a bit determinística
// e idêntica sim/servidor/predição.
const GRID_CELL = 16;
const gridCache = new WeakMap();
function gridFor(boxes) {
  if (!boxes || !boxes.length) return null;
  const sig = [boxes.length, boxes[0], boxes[boxes.length >> 1], boxes[boxes.length - 1]];
  let g = gridCache.get(boxes);
  if (g && g.sig[0] === sig[0] && g.sig[1] === sig[1] && g.sig[2] === sig[2] && g.sig[3] === sig[3]) return g;
  const cells = new Map();
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const x0 = Math.floor(b.minX / GRID_CELL), x1 = Math.floor(b.maxX / GRID_CELL);
    const z0 = Math.floor(b.minZ / GRID_CELL), z1 = Math.floor(b.maxZ / GRID_CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const key = cx * 4096 + cz;
      let arr = cells.get(key);
      if (!arr) cells.set(key, arr = []);
      arr.push(i);
    }
  }
  g = { sig, cells };
  gridCache.set(boxes, g);
  return g;
}
function boxesNear(boxes, minX, maxX, minZ, maxZ) {
  const g = gridFor(boxes);
  if (!g) return boxes ?? [];
  const found = new Set();
  const x0 = Math.floor(minX / GRID_CELL), x1 = Math.floor(maxX / GRID_CELL);
  const z0 = Math.floor(minZ / GRID_CELL), z1 = Math.floor(maxZ / GRID_CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    const arr = g.cells.get(cx * 4096 + cz);
    if (arr) for (const i of arr) found.add(i);
  }
  return [...found].sort((a, b) => a - b).map((i) => boxes[i]);
}
/** Colliders perto de um ponto (broadphase) — bots/LOS/testes. */
export function collidersNear(world, x, z, r = 4) {
  return boxesNear(world?.colliders ?? [], x - r, x + r, z - r, z + r);
}

export const STEP_UP = 0.55, STEP_DOWN = 0.36;

// ---------- vault + mantle (proposta do Lucas, 2026-12-14) ----------
// "Ao saltar, se o avatar estiver sobre algo baixo, ele saltará sobre ou
// subirá em cima; se apertar o botão de salto em um obstáculo mais alto,
// até da sua altura ou um pouco mais, ele escala e consegue subir —
// inclusive em árvores, carros e caminhões."
// Gramática ÚNICA e determinística (sim offline = MatchRoom3D = predição,
// pois todos chamam stepActorMovement): detecção sobre a colisão sólida
// SSOT, trajetória com peso (impulso → apoio → passagem → absorção) e
// estado `a.climb` sincronizado p/ animação humanizada em todos os rigs.
// Faixas (altura do topo acima dos pés): ≤ STEP_UP sobe andando (degrau);
// STEP_UP..VAULT_MAX = vault (sobre ou por cima); VAULT_MAX..MANTLE_MAX =
// mantle/escalada com mãos no apoio; acima = parede, não escala.
// MANTLE_MAX 2,70 cobre teto de van/caminhão (2,60) e container baixo
// (2,27) medidos no layout; prédio/ruína/torre ficam fora por altura.
export const VAULT_MAX = 1.25, MANTLE_MAX = 2.7;
export const CLIMB_REACH = 1.2; // distância máx. do centro à face p/ agarrar
const TREE_PERCH_Y = 2.35; // galho/forquilha: topo útil da árvore p/ subir
// Kinds que NÃO são superfície de apoio (vidro, porta, poste, terminal…).
const NON_STANDABLE = /(^|:)(window|door|lamp|billboard|skeleton|smokecolumn|leaningPole|zex|terminal|railing|stringer|parapet|canopy|bandstandColumn|vitrineStationPost|railwayZex|vitrineStationZex|menuboard|targetboard|rebar|lanternpost|lightPost|dockColumn|valeFlag|valeFlagPole)$/i;
const TREE_KIND = /(^|:)(tree|deadtree)$/i;
/** Topo pisável de um collider (null = não é apoio). Árvore = forquilha. */
export function standableTop(box) {
  if (!box || box.noBlock) return null;
  const kind = box.kind ?? '';
  if (kind === 'window' || kind === 'door' || NON_STANDABLE.test(kind)) return null;
  if (TREE_KIND.test(kind)) return Math.min(box.yMax, TREE_PERCH_Y);
  return box.yMax;
}
/**
 * Altura do SOLO do mundo (Vale F1): no CIGKV é valeSurfaceHeightAt —
 * a triangulação exata do patch visual; nos demais mundos, y=0.
 * Jogador, bots, predição e sala autoritativa leem daqui via
 * supportAt/landingHeight/stepActorMovement (paridade por construção).
 */
export function groundHeightAt(world, x, z) {
  return world?.scenarioId === 'CIGKV' ? valeSurfaceHeightAt(x, z) : 0;
}
function colliderSupportAt(world, x, z, y) {
  let sup = groundHeightAt(world, x, z);
  for (const box of boxesNear(world.colliders ?? [], x, x, z, z)) {
    const top = standableTop(box);
    if (top === null || top <= sup || top > y + STEP_UP) continue;
    // centro sobre a pegada (folga de meia largura do corpo na borda)
    const pad = PLAYER_R * 0.5;
    if (x >= box.minX - pad && x <= box.maxX + pad && z >= box.minZ - pad && z <= box.maxZ + pad) sup = top;
  }
  return sup;
}
export function supportAt(world, x, z, y) {
  let sup = groundHeightAt(world, x, z);
  const floors = world.floors;
  if (floors) {
    for (const f of boxesNear(floors, x, x, z, z)) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ && f.yMax <= y + STEP_UP && f.yMax > sup) sup = f.yMax;
    }
  }
  // topo de prop/veículo/cerca também sustenta (subiu, fica em cima)
  return Math.max(sup, colliderSupportAt(world, x, z, y));
}

// Altura de POUSO durante uma queda de yFrom → yTo: o maior topo de floor
// CRUZADO neste tick (anti-tunneling em quedas rápidas — ex.: infiltração
// aérea) ou o suporte de repouso de onde partiu (quique no mesmo piso).
function landingHeight(world, x, z, yFrom, yTo) {
  let best = groundHeightAt(world, x, z); // chão do mundo (vale no CIGKV)
  const floors = world.floors;
  if (floors) {
    for (const f of boxesNear(floors, x, x, z, z)) {
      if (x < f.minX || x > f.maxX || z < f.minZ || z > f.maxZ) continue;
      const crossed = yFrom >= f.yMax && yTo <= f.yMax;
      if (crossed && f.yMax > best) best = f.yMax;
    }
  }
  for (const box of boxesNear(world.colliders ?? [], x, x, z, z)) {
    const top = standableTop(box);
    if (top === null || top <= best) continue;
    const pad = PLAYER_R * 0.5;
    if (x < box.minX - pad || x > box.maxX + pad || z < box.minZ - pad || z > box.maxZ + pad) continue;
    if (yFrom >= top && yTo <= top) best = top; // pousa no teto do carro/caixa
  }
  return Math.max(best, supportAt(world, x, z, yFrom));
}

/**
 * Detecção determinística de vault/mantle: obstáculo sólido à frente, na
 * faixa de altura, com pouso livre (topo ou outro lado). Retorna o plano
 * { kind, top, height, toX, toY, toZ, dur, box } ou null (salto normal).
 * `dirX/dirZ` = direção desejada (movimento ou frente do ator), normalizada
 * aqui dentro. Sem rng: mesma entrada = mesmo plano em sim/servidor/cliente.
 */
export function findClimb(world, a, dirX, dirZ) {
  const dl = Math.hypot(dirX, dirZ);
  if (!(dl > 1e-6) || !world?.colliders) return null;
  const ux = dirX / dl, uz = dirZ / dl;
  const lim = (world.size ?? WORLD.size) / 2 - 2;
  let best = null;
  for (const box of boxesNear(world.colliders, a.x - 3, a.x + 3, a.z - 3, a.z + 3)) {
    const top = standableTop(box);
    if (top === null) continue;
    const height = top - a.y;
    if (height <= STEP_UP + 0.05 || height > MANTLE_MAX) continue;
    if (box.yMin > a.y + 0.4 && box.yMin > 1.2) continue; // estrutura aérea
    // ponto mais próximo da pegada e distância da face
    const cx = clamp(a.x, box.minX, box.maxX), cz = clamp(a.z, box.minZ, box.maxZ);
    const fx = cx - a.x, fz = cz - a.z;
    const faceDist = Math.hypot(fx, fz);
    if (faceDist > PLAYER_R + CLIMB_REACH) continue;
    if (faceDist < 1e-6) continue; // centro dentro da pegada: já está sobre/dentro
    if ((fx * ux + fz * uz) / faceDist < 0.45) continue; // obstáculo não está à frente
    // profundidade do obstáculo ao longo da direção (p/ vault por cima)
    const corners = [[box.minX, box.minZ], [box.maxX, box.minZ], [box.minX, box.maxZ], [box.maxX, box.maxZ]];
    let dMin = Infinity, dMax = -Infinity;
    for (const [px, pz] of corners) {
      const d = (px - a.x) * ux + (pz - a.z) * uz;
      if (d < dMin) dMin = d;
      if (d > dMax) dMax = d;
    }
    const depth = dMax - Math.max(0, dMin);
    const kind = height <= VAULT_MAX ? 'vault' : 'mantle';
    // pouso: por cima (vault em obstáculo fino/baixo) ou em cima do topo
    let toX, toY, toZ, over = false;
    if (kind === 'vault' && depth <= 1.0) {
      over = true;
      toX = a.x + ux * (dMax + PLAYER_R + 0.25);
      toZ = a.z + uz * (dMax + PLAYER_R + 0.25);
      toY = supportAt(world, toX, toZ, a.y + height);
      if (toY > a.y + STEP_UP) over = false; // outro lado é alto: sobe em cima
    }
    if (!over) {
      // ponto sobre o topo, recuado da borda o quanto a pegada permite
      const insetX = Math.min(0.32, (box.maxX - box.minX) * 0.32);
      const insetZ = Math.min(0.32, (box.maxZ - box.minZ) * 0.32);
      toX = clamp(a.x + ux * (faceDist + PLAYER_R + 0.3), box.minX + insetX, box.maxX - insetX);
      toZ = clamp(a.z + uz * (faceDist + PLAYER_R + 0.3), box.minZ + insetZ, box.maxZ - insetZ);
      toY = top;
    }
    if (Math.abs(toX) > lim || Math.abs(toZ) > lim) continue; // nunca sai do mundo
    // espaço livre p/ o corpo no pouso (cabeça não entra em laje/parede)
    let blocked = false;
    for (const o of boxesNear(world.colliders, toX - 1, toX + 1, toZ - 1, toZ + 1)) {
      if (o === box || o.noBlock || o.kind === 'window') continue;
      const oTop = standableTop(o) ?? o.yMax;
      if (oTop <= toY + 0.05) continue; // apoio vizinho na mesma altura
      if (o.yMin >= toY + PLAYER_H - 0.1) continue; // passa por baixo
      const ox = clamp(toX, o.minX, o.maxX) - toX, oz = clamp(toZ, o.minZ, o.maxZ) - toZ;
      if (Math.hypot(ox, oz) < PLAYER_R * 0.85) { blocked = true; break; }
    }
    if (blocked) continue;
    const dur = kind === 'vault' ? 0.44 : 0.58 + height * 0.14;
    const cand = { kind, top, height, toX, toY, toZ, dur, over, box, faceDist };
    if (!best || faceDist < best.faceDist - 1e-6 ||
        (Math.abs(faceDist - best.faceDist) <= 1e-6 && height < best.height)) best = cand;
  }
  return best;
}

/** Bots: mesma gramática — pula p/ escalar quando o destino está além do
 *  obstáculo escalável à frente (senão o steering contorna como antes). */
export function botWantsClimb(b, tx, tz, world) {
  if (b.climb || b.knocked || b.dropPhase || !b.onGround) return false;
  const dx = tx - b.x, dz = tz - b.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1.2) return false;
  const plan = findClimb(world, b, dx / dist, dz / dist);
  if (!plan) return false;
  // destino além do pouso (não escala à toa p/ loot ao lado do carro)
  const beyond = (tx - plan.toX) * (dx / dist) + (tz - plan.toZ) * (dz / dist);
  return beyond > 0.4;
}

// Trajetória com PESO (humanizada, sem deslize de boneco): impulso carrega
// o corpo, apoio transfere o peso p/ as mãos, passagem leva o quadril sobre
// a borda e a aterrissagem absorve. Easing por segmento, determinístico.
const seg = (p, a, b) => { const k = clamp((p - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function climbPoseAt(c, phase) {
  const p = clamp(phase, 0, 1);
  let hk, yk;
  if (c.kind === 'vault') {
    hk = seg(p, 0.08, 0.92);                       // impulso curto, voo contínuo
    yk = seg(p, 0.05, 0.62);                       // sobe cedo (mãos empurram)
  } else {
    hk = seg(p, 0.3, 0.95) * 0.85 + seg(p, 0, 0.3) * 0.15; // primeiro sobe, depois avança
    yk = seg(p, 0.12, 0.78);                       // puxada longa com os braços
  }
  const arc = c.over ? Math.sin(Math.PI * clamp(p, 0, 1)) * 0.3
    : Math.sin(Math.PI * seg(p, 0.35, 1)) * 0.1;   // quadril passa acima da borda
  return {
    x: c.fromX + (c.toX - c.fromX) * hk,
    z: c.fromZ + (c.toZ - c.fromZ) * hk,
    y: c.fromY + (c.toY - c.fromY) * yk + arc,
  };
}

export function stepActorMovement(a, input, dt, world) {
  // Fase 9 — janela de impacto de pouso (contagem regressiva compartilhada)
  if ((a.landGraceT ?? 0) > 0) a.landGraceT = Math.max(0, a.landGraceT - dt);
  if ((a.climbLandT ?? 0) > 0) a.climbLandT = Math.max(0, a.climbLandT - dt);
  // Vault/mantle em curso: a trajetória manda (input não desvia no meio da
  // escalada); caído/queda cancela. Estado sincronizado p/ animação/rede.
  if (a.climb) {
    if (a.knocked || a.dropPhase || a.alive === false) { a.climb = null; a.climbPhase = 0; }
    else {
      const c = a.climb;
      c.t += dt;
      const phase = clamp(c.t / c.dur, 0, 1);
      const pos = climbPoseAt(c, phase);
      a.x = pos.x; a.y = pos.y; a.z = pos.z;
      a.vy = 0; a.onGround = false; a.moving = true; a.sprinting = false;
      a.climbPhase = phase;
      if (phase >= 1) {
        a.x = c.toX; a.y = c.toY; a.z = c.toZ;
        a.onGround = true; a.climb = null; a.climbPhase = 0;
        a.climbLandT = 0.3; // absorção da aterrissagem (pose + câmera)
      }
      return a;
    }
  }
  const hasMove = Math.abs(input.dx) + Math.abs(input.dy) > 0.01;
  // Protocolo Lucas 2026-12-28: sede em 50% ou abaixo impede correr.
  const sprintIntent = !!(input.sprint && !input.ads && hasMove) && !thirstBlocksSprint(a.thirst);
  const stamH = Number.isFinite(a.hunger) ? hungerEffects(a.hunger).staminaRegenMul : 1;
  const stamT = Number.isFinite(a.thirst) ? thirstEffects(a.thirst).staminaRegenMul : 1;
  const stamRegenMul = Math.min(stamH, stamT);
  a.stamina = clamp((a.stamina ?? 100) + (sprintIntent ? -28 : 20 * stamRegenMul) * dt, 0, 100);
  // Fase 7 — caído não corre, não desliza e não salta: só rasteja
  // Postura deitado (botão único mobile: 1 toque agacha, 2 deita): deitado
  // não corre, não desliza, não salta nem escala — movimentar é RASTEJAR.
  a.prone = !!input.prone && !a.knocked && !a.dropPhase && a.onGround;
  a.sprinting = sprintIntent && !input.crouch && !a.prone && a.stamina > 0.1 && !a.knocked;  a.ads = !!input.ads;
  if (a.knocked || a.prone) a.sliding = false;
  if (!a.sliding && a.onGround && sprintIntent && input.crouch && !a.prone && a.stamina > 0.1) {
    a.sliding = true;
    a.slideT = 0.68;
  }
  if (a.sliding) {
    a.slideT = Math.max(0, (a.slideT ?? 0) - dt);
    if (a.slideT <= 0 || !a.onGround) a.sliding = false;
  }
  a.crouching = (!!input.crouch && !a.prone) || !!a.sliding;
  const w = WEAPONS3D[a.weapon] ?? WEAPONS3D.g19;
  // Fome + sede: multiplica velocidade (usa o pior dos dois)
  const hungerMul = Number.isFinite(a.hunger) ? hungerEffects(a.hunger).speedMul : 1;
  const thirstMul = Number.isFinite(a.thirst) ? thirstEffects(a.thirst).speedMul : 1;
  const needMul = Math.min(hungerMul, thirstMul);
  let sp = a.speed * (a.abilitySpeedMultiplier ?? 1) * (a.sprinting ? 1.42 : 1) * (a.ads ? 0.55 : 1) * needMul;
  if (a.crouching) sp *= a.sliding ? 1.2 : 0.58;
  if (a.prone) sp *= PRONE_CRAWL_MULT; // rastejar voluntário (mais lento que agachar, estável p/ mirar)
  if (w.category === 'sniper' && !a.ads) sp *= 0.9;
  if (a.knocked) sp *= DBNO.crawlSpeedMult; // rastejar (DBNO)
  // Fase 4 — queda/infiltração: deriva horizontal ampliada, sem sprint/ADS no ar
  if (a.dropPhase) { a.sprinting = false; a.ads = false; a.crouching = false; a.prone = false; sp = a.speed * DROP_SPEED_MULT; }
  if (Number.isFinite(a.abilityDistanceBudget)) sp = Math.min(sp, a.abilityDistanceBudget / Math.max(dt, 1e-6));
  const len = Math.hypot(input.dx, input.dy) || 1;
  const mx = (input.dx / len) * sp * dt, mz = (input.dy / len) * sp * dt;
  const sin = Math.sin(a.yaw), cos = Math.cos(a.yaw);
  a.moving = hasMove;
  // frente do ator: -Z quando yaw=0 (convenção Three.js)
  // rotação local→mundo em torno de Y: [x' = x·cosθ + z·sinθ; z' = -x·sinθ + z·cosθ]
  const oldX = a.x, oldZ = a.z;
  const wantX = a.x + (mx * cos + mz * sin), wantZ = a.z + (-mx * sin + mz * cos);
  let nx = wantX, nz = wantZ;
  // colisão XZ com o mundo (no ar: só a borda do mundo — paredes altas não alcançam)
  if (!a.dropPhase) {
    // broadphase: candidatos ao redor do segmento old->new (+folga do push-out)
    const cand = boxesNear(world.colliders,
      Math.min(oldX, nx) - 2.2, Math.max(oldX, nx) + 2.2,
      Math.min(oldZ, nz) - 2.2, Math.max(oldZ, nz) + 2.2);
    const resolve = (px, pz) => {
      let x = px, z = pz;
      for (const box of cand) {
        if (box.yMin > a.y + 0.4 && box.yMin > 1.2) continue; // estruturas aéreas não bloqueiam no chão
        // Fase 24 — lajes/degraus FINOS abaixo dos pés não empurram: o ator
        // ESTÁ sobre eles (mezanino/laje); paredes/peitoris finos continuam sólidos
        if (box.yMin > 0.01 && box.yMax <= a.y + STEP_UP && box.yMax - box.yMin <= 0.6) continue; // laje ELEVADA; prop baixo no chão (saco de areia/toco) é sólido
        // IDENTIDADE 2026-12-13 (torre de sniper) — caixa com o TOPO abaixo dos
        // pés não colide horizontalmente, qualquer espessura: o guarda-corpo do
        // lance térreo (y≤3,3) empurrava o ator no TELHADO (y=11) e travava a
        // travessia da plataforma. Fisicamente: pés acima do topo = sem contato.
        if (box.yMax <= a.y) continue;
        const hit = circlePushAabb(x, z, PLAYER_R, box);
        if (hit) { x = hit.x; z = hit.z; }
      }
      return { x, z };
    };
    const full = resolve(nx, nz);
    nx = full.x; nz = full.z;
    // Intervenção #522 (MP-ZEX-09): retângulo rotacionado vira grade de
    // AABBs em escada; o push-out diagonal cai numa armadilha côncava e o
    // ator fica preso empurrando a casa de oficiais (medido: conta A parada
    // em (17.8,304.7) no CIGKV). Se o passo cheio quase não progride,
    // tenta deslizar por um eixo de cada vez e fica com o maior progresso
    // na direção desejada — determinístico, mesmo resultado sim/servidor.
    const wantDx = wantX - oldX, wantDz = wantZ - oldZ;
    const wantLen = Math.hypot(wantDx, wantDz);
    if (wantLen > 1e-6) {
      const progress = (p) => ((p.x - oldX) * wantDx + (p.z - oldZ) * wantDz) / wantLen;
      if (progress(full) < wantLen * 0.5) {
        // eixo a eixo + tangente à face (deslizar ao longo da parede até o
        // canto, como um jogador faria; só eixo a eixo ainda prende no
        // canto côncavo da grade de AABBs)
        const tx = -wantDz / wantLen, tz = wantDx / wantLen;
        const cands = [
          resolve(wantX, oldZ), resolve(oldX, wantZ),
          resolve(oldX + tx * wantLen, oldZ + tz * wantLen),
          resolve(oldX - tx * wantLen, oldZ - tz * wantLen),
        ];
        for (const candPos of cands) {
          if (progress(candPos) > progress({ x: nx, z: nz })) { nx = candPos.x; nz = candPos.z; }
        }
      }
    }
  }
  const lim = (world?.size ?? WORLD.size) / 2 - 2; // Fase 12 — clamp do mundo (CIGKV ±445); `world` é o parâmetro — `stepActorMovement` é função avulsa, `this` é undefined em ESM
  a.x = clamp(nx, -lim, lim); a.z = clamp(nz, -lim, lim);
  // Vale F1 — penhasco honesto por INCLINAÇÃO (correção areia-movediça):
  // no chão, o ator não sobe relevo mais íngreme que 0,55 (≈29°) em
  // NENHUMA velocidade — a regra antiga (>STEP_UP por passo) deixava
  // subir a face Norte/Oeste agachado, em passos curtos. Rotas Sul/
  // Leste sobem ≤0,34; faces Norte/Oeste ≥0,76. Sem parede invisível:
  // é a própria encosta que barra. Vault/mantle seguem só sobre
  // colliders (sem terceira rota).
  if (a.onGround && !a.dropPhase) {
    const stepDist = Math.hypot(a.x - oldX, a.z - oldZ);
    const rise = groundHeightAt(world, a.x, a.z) - a.y;
    if (rise > stepDist * 0.55 + 0.005) { a.x = oldX; a.z = oldZ; }
  }
  if (Number.isFinite(a.abilityDistanceBudget)) {
    a.abilityDistanceBudget = Math.max(0, a.abilityDistanceBudget - Math.hypot(a.x - oldX, a.z - oldZ));
  }
  // Fase 2.1 (item 4) — guarda defensiva: dropPhase com onGround é estado
  // contraditório (o ramo de queda limpa dropPhase ao pousar, e o `land`
  // forçado também); se chegar aqui, limpa — o HUD nunca mais mostra
  // "PARAQUEDAS 001 m" em solo. O caminho normal de pouso não muda.
  if (a.dropPhase && a.onGround) a.dropPhase = null;
  // vertical: fase de queda própria (Fase 4) OU salto normal
  if (a.dropPhase) {
    const phase = a.dropPhase;
    const g = phase === 'sky' ? DROP_SKY_GRAVITY : phase === 'door' ? DROP_DOOR_GRAVITY : DROP_CHUTE_GRAVITY;
    const cap = phase === 'sky' ? DROP_SKY_MAX_FALL : phase === 'door' ? DROP_DOOR_MAX_FALL : DROP_CHUTE_MAX_FALL;
    if (a.vy > cap) a.vy = Math.max(cap, a.vy + g * dt); else a.vy = cap;
    const prevY = a.y;
    a.y += a.vy * dt;
    if (phase === 'sky' && a.y <= DROP_OPEN_Y) { a.dropPhase = 'chute'; a.vy = Math.max(a.vy, DROP_CHUTE_MAX_FALL); }
    // Fase 24 — pouso também em degraus/mezaninos/refúgios (pouso varrido)
    const supDrop = landingHeight(world, a.x, a.z, prevY, a.y);
    if (a.y <= supDrop) {
      a.y = supDrop; a.vy = 0; a.onGround = true; a.dropPhase = null;
      a.landed = true; // consumido pelo dono do step para emitir 'land'
      a.landGraceT = DROP_ENGAGEMENT.landingGraceSeconds; // Fase 9 — impacto de pouso
    }
    return a;
  }
  // Fase 24 — suporte vertical: sobe degrau grudado, desce degrau grudado e
  // CAI ao pisar fora do mezanino (a.y > sup além da tolerância)
  const sup = supportAt(world, a.x, a.z, a.y);
  if (a.onGround) {
    if (a.y < sup) a.y = sup;                                   // sobe degrau
    else if (a.y - sup <= STEP_DOWN) a.y = sup;                 // desce degrau
    else a.onGround = false;                                     // pisou no vazio
  }
  // vertical (caído não salta — Fase 7)
  const wantJump = !!input.jump && !a.knocked && !a.prone; // deitado: salto primeiro levanta (botão de postura)
  // Vault/mantle: salto encostado em obstáculo escalável vira escalada
  // (direção do movimento; parado, a frente do ator). Sem plano = salto
  // normal. Agachado/deslizando não escala; a bordo/queda nunca chega aqui.
  if (a.onGround && wantJump && !input.crouch && !a.prone && !a.sliding && !a.dropPhase) {
    let dirX, dirZ;
    if (hasMove) {
      const ml = Math.hypot(input.dx, input.dy) || 1;
      const lx = input.dx / ml, lz = input.dy / ml;
      dirX = lx * cos + lz * sin; dirZ = -lx * sin + lz * cos;
    } else { dirX = -sin; dirZ = -cos; }
    const plan = findClimb(world, a, dirX, dirZ);
    if (plan) {
      a.climb = {
        kind: plan.kind, t: 0, dur: plan.dur, over: plan.over, top: plan.top,
        fromX: a.x, fromY: a.y, fromZ: a.z, toX: plan.toX, toY: plan.toY, toZ: plan.toZ,
      };
      a.climbPhase = 0;
      a.vy = 0; a.onGround = false; a.moving = true; a.sprinting = false;
      return a;
    }
  }
  if (!a.onGround || wantJump) {
    if (a.onGround && wantJump) { a.vy = WORLD.jumpVel; a.onGround = false; }
    const prevY = a.y;
    a.vy += WORLD.gravity * (a.gravityScale ?? 1) * dt; a.y += a.vy * dt;
    const supLand = landingHeight(world, a.x, a.z, prevY, a.y);
    if (a.y <= supLand) { a.y = supLand; a.vy = 0; a.onGround = true; }
  }
  return a;
}


// ---------- desvio de obstáculos dos bots (colisão 2026-12-14) ----------
// Com colliders sólidos em todo o dressing, bot em linha reta empurraria a
// parede para sempre (waypoint do outro lado). Helper ÚNICO sim+room:
// sonda à frente; se bloqueado, desvia ±65° com lado travado (latch) até
// liberar; detecção de preso por deslocamento em janela de 1,2 s inverte o
// lado e sinaliza `stuck` p/ o chamador re-sortear waypoint fora de engage.
// Determinístico: sem rng, só geometria + estado em b.ai.
export function botSteerTarget(b, tx, tz, world, dt) {
  const ai = b.ai ?? (b.ai = {});
  const dx = tx - b.x, dz = tz - b.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.6 || !(dt > 0)) return { x: tx, z: tz, stuck: false };
  const ux = dx / dist, uz = dz / dist;
  const y = b.y ?? 0;
  const blockingBoxAt = (px, pz) => collidersNear(world, px, pz, 1.2).find((box) =>
    !box.noBlock && box.kind !== 'window' && box.kind !== 'door' &&
    box.yMin < y + 1.25 && box.yMax > y + STEP_UP &&
    px > box.minX - PLAYER_R - 0.1 && px < box.maxX + PLAYER_R + 0.1 &&
    pz > box.minZ - PLAYER_R - 0.1 && pz < box.maxZ + PLAYER_R + 0.1);
  const probeBox = (vx, vz) => {
    for (const d of [1.3, 2.3, 3.3]) {
      if (d >= dist + 0.5) break;
      const box = blockingBoxAt(b.x + vx * d, b.z + vz * d);
      if (box) return box;
    }
    return null;
  };
  // janela de preso
  ai.avoidAnchor ??= { x: b.x, z: b.z, t: 0 };
  ai.avoidAnchor.t += dt;
  let stuck = false;
  if (ai.avoidAnchor.t >= 1.2) {
    const moved = Math.hypot(b.x - ai.avoidAnchor.x, b.z - ai.avoidAnchor.z);
    if (moved < 0.35 && dist > 3) {
      stuck = true;
      ai.avoidSide = -(ai.avoidSide || 1);
      ai.avoidT = 1.6;
    }
    ai.avoidAnchor = { x: b.x, z: b.z, t: 0 };
  }
  ai.avoidT = Math.max(0, (ai.avoidT ?? 0) - dt);
  const frontBox = probeBox(ux, uz);
  if (!frontBox && ai.avoidT <= 0) return { x: tx, z: tz, stuck };
  if (frontBox) {
    // tangente à face bloqueadora (normal do ponto mais próximo da caixa):
    // desliza ao longo da parede em vez de empurrá-la; lado travado até
    // liberar, com viés leve rumo ao alvo p/ sair do canto.
    const cx = clamp(b.x, frontBox.minX, frontBox.maxX);
    const cz = clamp(b.z, frontBox.minZ, frontBox.maxZ);
    let nx = b.x - cx, nz = b.z - cz;
    const nl = Math.hypot(nx, nz);
    if (nl < 1e-6) { nx = -ux; nz = -uz; } else { nx /= nl; nz /= nl; }
    if (ai.avoidT <= 0) {
      const dot = (-nz) * ux + nx * uz; // tangente +1 alinhada ao alvo?
      ai.avoidSide = dot > 0.05 ? 1 : dot < -0.05 ? -1 : (ai.avoidSide || 1);
    }
    ai.avoidT = Math.max(ai.avoidT, 0.45);
    ai.avoidTangent = { x: -nz * ai.avoidSide, z: nx * ai.avoidSide };
  }
  const t = ai.avoidTangent ?? { x: -uz * (ai.avoidSide || 1), z: ux * (ai.avoidSide || 1) };
  let vx = t.x + ux * 0.3, vz = t.z + uz * 0.3;
  const vl = Math.hypot(vx, vz) || 1;
  vx /= vl; vz /= vl;
  return { x: b.x + vx * 7, z: b.z + vz * 7, stuck };
}

// ---------- arremessáveis táticos (Fase 4) ----------
// Helpers puros compartilhados pela sim offline e pela MatchRoom3D autoritativa.
// Direção de arremesso: mira do ator (yaw/pitch) com loft fixo; física com
// gravidade, quique amortecido em AABBs/chão e pavio temporizado.
export function throwFragProjectile(a, id) {
  const cp = Math.cos(a.pitch ?? 0);
  const fx = -Math.sin(a.yaw) * cp, fy = Math.sin(a.pitch ?? 0), fz = -Math.cos(a.yaw) * cp;
  return {
    id, owner: a.id,
    x: a.x + fx * 0.6, y: a.y + 1.5, z: a.z + fz * 0.6,
    vx: fx * FRAG.speed, vy: fy * FRAG.speed + FRAG.speed * FRAG.loft, vz: fz * FRAG.speed,
    fuse: FRAG.fuse, born: -1,
  };
}

// Um passo de física da granada; retorna evento de impacto p/ FX ou null.
export function stepFragProjectile(g, dt, colliders, world = null) {
  g.fuse -= dt;
  const ox = g.x, oy = g.y, oz = g.z;
  g.vy += FRAG.gravity * dt;
  g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
  // chão (Vale F1: relevo do CIGKV quando o mundo é passado)
  const floorY = groundHeightAt(world, g.x, g.z) + 0.12;
  if (g.y <= floorY) {
    g.y = floorY;
    if (Math.abs(g.vy) > 2.2) {
      g.vy = -g.vy * FRAG.bounce; g.vx *= FRAG.bounce; g.vz *= FRAG.bounce;
      return { kind: 'bounce', x: g.x, y: g.y, z: g.z };
    }
    g.vy = 0; g.vx *= 0.86; g.vz *= 0.86; // rola e atrita
  }
  // AABBs: resolve pela menor penetração (granada é pequena — aproximação de ponto)
  for (const box of colliders) {
    if (box.noBlock) continue;
    if (g.x < box.minX || g.x > box.maxX || g.z < box.minZ || g.z > box.maxZ) continue;
    if (g.y < box.yMin || g.y > box.yMax) continue;
    // recua para a posição anterior e reflete no eixo dominante
    const pen = [
      { axis: 'x', v: Math.min(Math.abs(g.x - box.minX), Math.abs(g.x - box.maxX)) },
      { axis: 'z', v: Math.min(Math.abs(g.z - box.minZ), Math.abs(g.z - box.maxZ)) },
      { axis: 'y', v: Math.min(Math.abs(g.y - box.yMin), Math.abs(g.y - box.yMax)) },
    ].sort((p, q) => p.v - q.v)[0].axis;
    g.x = ox; g.y = oy; g.z = oz;
    if (pen === 'x') { g.vx = -g.vx * FRAG.bounce; g.vz *= FRAG.bounce; }
    else if (pen === 'z') { g.vz = -g.vz * FRAG.bounce; g.vx *= FRAG.bounce; }
    else g.vy = Math.abs(g.vy) > 2.2 ? -g.vy * FRAG.bounce : 0;
    return { kind: 'bounce', x: g.x, y: g.y, z: g.z };
  }
  return null;
}

// Dano radial da explosão: decai linear do epicentro até o raio; paredes entre o
// epicentro e o alvo atenuam (linha epicentro→alvo testada por rayAabb — robusto
// para paredes finas como a Gloo Wall).
export function explosionDamage(ex, ey, ez, target, colliders) {
  const d = Math.hypot(target.x - ex, target.y + 0.9 - ey, target.z - ez);
  if (d > FRAG.radius) return 0;
  let dmg = FRAG.damage * (1 - d / FRAG.radius);
  let dx = target.x - ex, dy = (target.y + 0.9) - ey, dz = target.z - ez;
  const len = Math.hypot(dx, dy, dz);
  if (len > 1e-6) {
    dx /= len; dy /= len; dz /= len;
    for (const box of colliders) {
      if (box.noBlock) continue;
      if (rayAabb(ex, ey, ez, dx, dy, dz, box, len) !== null) { dmg *= FRAG.wallAttenuation; break; }
    }
  }
  return Math.max(0, dmg);
}

// AABB da Gloo Wall: rot 0 → parede estendida em X; rot 90° → estendida em Z.
export function glooCollider(wall) {
  const alongX = (wall.rot ?? 0) === 0;
  const w = alongX ? GLOO.w : GLOO.d, d = alongX ? GLOO.d : GLOO.w;
  return { minX: wall.x - w / 2, maxX: wall.x + w / 2, minZ: wall.z - d / 2, maxZ: wall.z + d / 2, yMin: 0, yMax: GLOO.h, kind: 'gloo', wallId: wall.id };
}

// ---------- Fase 25 — PORTA DESTRUTÍVEL ----------
// AABB do PAINEL legado (formato hw/hd de interiorsPlan.doorPanelFor — ainda
// usado pelos testes de geometria). O collider DINÂMICO da folha funcional da
// Fase 25 é interiorsPlan.doorBoxCollider (nasce do vão de doorwaysOf).
export function doorCollider(door) {
  return { minX: door.x - door.hw, maxX: door.x + door.hw, minZ: door.z - door.hd, maxZ: door.z + door.hd, yMin: door.yMin, yMax: door.yMax, kind: 'door', doorId: door.id };
}

// Posição/rotação de deploy: à frente do ator, alinhada à direção de visão (0/90°).
export function glooDeployPlacement(a) {
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
  const alongX = Math.abs(fx) < Math.abs(fz); // parede perpendicular à visão
  return {
    x: a.x + fx * GLOO.forward, z: a.z + fz * GLOO.forward,
    rot: alongX ? 0 : Math.PI / 2,
  };
}

// ---------- mundo ----------
const layoutCache = new Map();
export function getWorldLayout(seed, scenarioId = 'CIGKV') {
  const scenario = resolveScenario(scenarioId);
  const key = `${scenario.id}:${String(seed)}`;
  if (!layoutCache.has(key)) {
    const layout = buildWorldLayout(String(seed), scenario.id);
    // desembarque livre: estrutura sobre a grade de slots muda de lugar
    // (visual+collider+interior juntos) antes de qualquer derivação
    layout.collisionStructureRelocated = relocateStructuresFromSlots(layout, scenario);
    // acesso total (2026-12-20): estrutura sobre casca habitável (container
    // no galpão, pavilhão/ruína dentro de outra casca) muda de lugar antes
    // do ocamento — porta/escada/mezanino nunca nascem selados
    layout.collisionOverlapRelocated = relocateOverlappingStructures(layout, scenario);
    // Fase 24 — COLLIDERS OCOS: estruturas-casca viram paredes com vão de porta
    // REAL e faixas de janela; degraus/mezaninos viram floors pisáveis. Estruturas
    // fora do conjunto de cascas preservam o collider sólido bit a bit.
    // baseColliders guarda os sólidos originais p/ hollowAccess ser idempotente.
    layout.baseColliders = layout.colliders;
    const access = hollowAccess(layout, scenario);
    layout.colliders = access.colliders;
    layout.floors = access.floors;
    // Fase 25 — loot interior (térreo + mezanino); as FOLHAS ficam em
    // layout.doors = doorwaysOf(...) logo abaixo (fonte única dos vãos)
    layout.interiorSpots = access.lootSpots;
    layout.access = { replaced: access.replaced, windows: access.windows, mezzanines: access.mezzanines };
    // Fase 25 — VÃOS DE PORTA em mundo (folha dinâmica fechada/aberta/destruída)
    // + plano de interiores anexado (loot interior/mezanino e pathing da IA)
    layout.dressing = access.dressing;
    layout.doors = doorwaysOf(layout, access.dressing);
    // Fase 26 — PAINÉIS DE VIDRO das janelas (mesma fonte do vão visual)
    layout.windows = windowPanelsOf(layout, access.dressing);
    // COLISÃO SÓLIDA (2026-12-14): snapshot pré-derivação p/ os placements
    // visuais continuarem evitando só as estruturas (não os próprios
    // colliders derivados — senão o dressing fugiria de si mesmo), e a
    // lista física final = cascas/sólidos base + derivados SSOT.
    layout.placementColliders = access.colliders;
    // ACESSO TOTAL (2026-12-20): as paredes ocas sozinhas faziam o INTERIOR
    // da casca parecer livre p/ os placements externos — boulder de dressing
    // e crate de props nasciam dentro da porta selando a entrada (medido em
    // CIGKV/Arukheea). Guardas de placement (NÃO são física): pegada inteira
    // de cada casca + corredor da porta; os planos puros somam as guardas à
    // lista de avoidance, então visual e collider derivado movem juntos.
    layout.placementGuards = [];
    for (const spec of access.dressing.structures) {
      const s = layout.structures[spec.index];
      const fw = Math.abs(Math.sin(s.rot ?? 0)) > .5 ? s.d : s.w;
      const fd = Math.abs(Math.sin(s.rot ?? 0)) > .5 ? s.w : s.d;
      layout.placementGuards.push({
        minX: s.x - fw / 2, maxX: s.x + fw / 2,
        minZ: s.z - fd / 2, maxZ: s.z + fd / 2,
        yMin: 0, yMax: s.h, kind: 'shell-guard',
      });
    }
    for (const d of layout.doors) {
      const cx = d.x + d.nx * 1.7, cz = d.z + d.nz * 1.7;
      const hw = Math.abs(d.nx) > .5 ? 1.7 : d.w / 2 + .5;
      const hd = Math.abs(d.nz) > .5 ? 1.7 : d.w / 2 + .5;
      layout.placementGuards.push({
        minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd,
        yMin: 0, yMax: 2.2, kind: 'door-guard',
      });
    }
    const solid = deriveSolidColliders(layout, scenario);
    layout.solidColliders = solid.colliders;
    layout.collisionCounts = solid.counts;
    layout.collisionExcluded = solid.excluded;
    layout.collisionRelocated = solid.relocated;
    layout.colliders = access.colliders.concat(solid.colliders);
    layout.floors = access.floors.concat(solid.floors);
    layoutCache.set(key, layout);
  }
  return layoutCache.get(key);
}

export class KhaaosSim3D {
  constructor({ seed = 'CIGKV-3D', botCount = 12, tickRate = 30, airdrop = false, scenarioId = 'CIGKV', spectate = false, squad = false, officers = false } = {}) {
    this.seed = String(seed);
    this.seedHash = seedHashOf(this.seed); // Task 53 — paridade sim ↔ servidor (rota do trem)
    this.scenario = resolveScenario(scenarioId);
    this.rng = new SeededRng(`${this.seed}:sim`);
    this.matchDurationSeconds = matchDurationSecondsFor(this.scenario.id);
    this.tickRate = tickRate; this.tick = 0; this.time = this.matchDurationSeconds; this.pulseTimer = 0; this.acidTimer = 0;
    // Fase 61 — schedule canônico da zona segura DO MUNDO (duração do contrato)
    this.zone = scheduleFor(this.scenario.id); this.zoneElapsed = 0;
    // Fase 12 — raio seguro do salto controlado DO MUNDO (anel − 15 m; CIGKV 365).
    this.jumpSafeRadius = arenaRingStartFor(this.scenario.id) - 15;
    this._ringOutsideLogged = false; // Hotfix spawn/altímetro — diagnóstico do primeiro dano de anel
    this.tsunamiTimer = 0; this.tsunamiRemaining = 0; this.tsunamiActive = false;
    this.sporeTimer = 0; this.sporeRemaining = 0; this.sporeActive = false;
    this.smokeTimer = 0; this.smokeRemaining = 0; this.smokeActive = false;
    this.quantumTimer = 0; this.quantumRemaining = 0; this.quantumActive = false;
    this.events = []; this.replay = []; this.over = false; this.started = false;
    this.extraction = null; // fase de extração por drones (abre no relógio zero / último sobrevivente)
    // Task 53 — protocolo do trem do ZU: elapsed desde o start (s), rota pura e
    // trava global de combate (chegada + 15 s). `trainT === null` = entrada
    // sem trem (fixture legado do airdrop) — nenhum gate ativo.
    this.trainT = null; this.trainRoutePts = null; this.trainArrived = false;
    this.lastWagonArrived = -1; // Task 68 — chegada escalonada dos vagões (a cada 5 s)
    // F68 — vagão de armamentos com LOOT REAL: instâncias dormentes (active:false)
    // + trava idempotente do despertar NA CHEGADA (stepTrain → armoryActivate).
    this.zuArmoryLoot = null; this.zuArmoryOpen = false;
    // Fase 9a — EVENTO ALEATÓRIO DO ZU por ring: sorteado no start() a partir
    // da seed (drawZuEvent — determinístico); warn/fired idempotentes; dotT =
    // segundos restantes do DoT do incêndio (só a bordo).
    this.zuEvent = null; this.zuOccurrencePlan = null; this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
    this.combatLockedUntil = 0; this.combatUnlockedAnnounced = false;
    this.spawnProtectT = 0; // Reteste 08-12 — janela de proteção de spawn (s de jogo desde o desbloqueio)
    this.airdrop = !!airdrop; // Compatibilidade explícita; ingresso aéreo legado desativado por padrão.
    // Contrato do ingresso (SSOT scenarios.js): 'train' ou 'convoy' — o
    // fallback do portal foi REMOVIDO (limpeza pós-#473); contrato pino por
    // test/zu-ingress-contract.test.js. zuIngress ausente = bug de config.
    const zuIngress = this.scenario.zuIngress;
    this.entryProtocol = this.airdrop ? 'legacy_airdrop' : zuIngress.protocol;
    this.zuIngress = { ...zuIngress, synchronized: true, startedAt: null };
    this.spectate = !!spectate; // Fase 5: partida continua após a eliminação do jogador
    this.squad = !!squad;      // Fase 7: squads com DBNO/revive
    this.world = getWorldLayout(this.seed, this.scenario.id);
    // Fase 61 — dps/phaseName do cânon alimentados por frame pelo schedule
    this.ring = { x: 0, z: 0, radius: arenaRingStartFor(this.scenario.id), target: arenaRingStartFor(this.scenario.id), pulse: 0, phaseName: '', dps: 1 }; // Fase 12 — anel inicial DO MUNDO (CIGKV 380)
    this.player = this.#spawnPlayer();
    this.bots = Array.from({ length: botCount }, (_, i) => this.#spawnBot(i));
    // Fase 7 — esquadrões determinísticos: jogador lidera o sq-1 (3 aliados)
    if (this.squad) {
      const squads = assignSquads(['player', ...this.bots.map((b) => b.id)], 4);
      this.player.squad = squads.player;
      for (const b of this.bots) b.squad = squads[b.id];
    }
    // Fase 10 — prévia offline dos Oficiais de Classe Especial (?officers=1):
    // plano demonstrativo canônico (artigo 9º — faixa de 5 min por Ring)
    this.officerMeta = null;
    if (officers) {
      for (let i = 0; i < SPECIAL_CLASS_OFFICERS.length; i++) this.bots.push(this.#spawnOfficer(i));
      this.officerMeta = { deploySeconds: 5 * 60, elapsed: 0 };
    }
    this.bullets = []; this.nextBulletId = 1;
    this.grenades = []; this.walls = []; this.mines = []; this.nextThrowableId = 1; // Fase 4 + mina Packbag
    // Fase 25 — folhas de porta (estado autoritativo): todas FECHADAS e íntegras
    this.doors = (this.world.doors ?? []).map((d) => ({ ...d, open: false, destroyed: false, hp: doorHpFor(d.kind), cooldown: 0 }));
    // Fase 26 — painéis de vidro (estado autoritativo): todos ÍNTEGROS
    this.windows = (this.world.windows ?? []).map((w) => ({ ...w, hp: WINDOW.hp, destroyed: false }));
    this.loot = this.#spawnLoot();
    this.interiorLootSpots = this.loot.filter((l) => l.sectorId === 'interior').map((l) => ({ x: l.x, z: l.z }));
    this.terminals = this.world.terminals.map((t, i) => ({ id: `zex-${i}`, ...t, active: true, channelerId: null, channelProgress: 0 }));
    // Caça/fauna de gameplay — SSOT faunaGameplay3d (mesma da sala online):
    // spawn determinístico pela seed, estímulos e anti-spam vivem no estado.
    this.fauna = createFaunaState({ seed: this.seed, scenarioId: this.scenario.id, world: this.world });
    this.gameAnimals = this.fauna.animals;
    this.faunaStimuli = this.fauna.stimuli;
    // Fauna/Flora IA: cobertura de flora (prefixo Low, índice em grade).
    this.floraCover = floraCoverIndex(floraCoverSpots(this.world, this.scenario));
    // Fase 28 — airdrop de suprimento / Safe Pack: agendado por seed a ~38% da partida
    this.supplyDropState = { scheduledTick: null, done: false };
    this.supplyDropItem = null; // item de loot da caixa após o pouso
    // mundo físico da sim: colliders do layout + dinâmicos (Gloo Walls + portas).
    // ALIAS da lista do layout quando não há dinâmicos — mutações externas no
    // layout (ex.: testes que removem colliders) continuam valendo para
    // balas/LOS/movimento (os testes unitários que zeram o mundo também zeram
    // s.doors e re-sincronizam via syncPhysicsWorld()).
    this.physicsWorld = { colliders: this.world.colliders, losColliders: this.world.colliders, losSource: this.world.colliders, floors: this.world.floors, size: this.world.size, scenarioId: this.scenario.id }; // Fase 12 — stepActorMovement lê world.size p/ o clamp (CIGKV 894)
    // Fase 25 — folhas fechadas entram no mundo físico desde o 1º tick
    this.syncPhysicsWorld();
  }
  // Reconcilia o mundo físico (colliders estáticos + gloo + folhas fechadas).
  // PÚBLICO de propósito: testes e harness re-sincronizam após mutar o mundo.
  syncPhysicsWorld() {
    const active = this.walls.filter(w => w.active).map(glooCollider);
    // Fase 25 — folhas FECHADAS colidem (movimento/balas/LOS); abertas/destruídas não
    const leafs = [];
    for (const d of this.doors) { if (!d.open && !d.destroyed) { const box = doorBoxCollider(d); if (box) leafs.push(box); } }
    // Fase 26 — VIDRO ÍNTEGRO colide BALISTICAMENTE (movimento/balas); a LOS
    // ignora colliders kind 'window' (#hasLos) — vidro é transparente p/ visão.
    const panes = [];
    for (const w of this.windows) { if (!w.destroyed) { const box = windowBoxCollider(w); if (box) panes.push(box); } }
    const dyn = active.length || leafs.length || panes.length ? active.concat(leafs, panes) : [];
    this.physicsWorld.colliders = dyn.length ? this.world.colliders.concat(dyn) : this.world.colliders;
    // Vidro é balístico, mas transparente para LOS. Evita testar cada painel
    // em cada candidato de IA sem alterar a lista usada por movimento/balas.
    this.physicsWorld.losColliders = this.physicsWorld.colliders.filter((box) => box.kind !== 'window' && !box.noBlock);
    this.physicsWorld.losSource = this.physicsWorld.colliders;
  }

  // ---------- spawn ----------
  #spawnPlayer() {
    return { id: 'player', name: 'ZHEERS-07', x: this.world.playerSpawn.x, y: 0, z: this.world.playerSpawn.z, vy: 0, yaw: faceCenterYaw(this.world.playerSpawn.x, this.world.playerSpawn.z), pitch: 0,
      life: 100, armor: 35, xp: 0, krc: 250, kills: 0, speed: 5.2, weapon: 'g19', weaponSkin: null,
      // Combate: nasce de colete L1 (−25% corpo) — os 35 de armor são a
      // durabilidade VD do colete (feedback/reparo), não pool de soak.
      gear: { vest: 1, helmet: 1, pack: 0 }, // Lucas: colete/capacete nível 1, 25% cada um
      defenseEquipped: { colete: true, capacete: true }, defenseMax: 50, // defesa antes da vitalidade (Lucas 2026-12-28)
      knocked: false, knockT: 0, reviveProgress: 0, downedCount: 0, lastReviveTick: -1, squad: null,
      operativeId: 'OP_MALE_VANGUARD',
      temporaryArmor: 0,
      abilityState: { cooldownTicks: 0, activeTicks: 0, effect: null, distanceRemaining: 0, targetIds: [], targetTerminalId: null },
      cooldown: 0, reloadT: 0, ammoMag: WEAPONS3D.g19.magazine,
      // Fase 30 — anexos da arma em mão + bolso (máx 4) + evolução mítica
      // Fase 32 — raridade por anexo (gasto→dourado) viaja em paralelo
      weaponAttachments: [], attachmentRarities: [], attachmentBag: [], attachmentBagRarities: [],
      mythicKills: 0, mythicStage: 0, attachStats: attachmentStats([]),
      inventory: { metal: 0, wood: 0, components: 0, medkit: 1, bandage: 1, adrenaline: 1, energy: 0, mine: 0, food: 2, water: 2, fuel: 0, frag: 1, gloo: 1, ammo: { ...PACKBAG_STARTING_AMMO } }, gasMaskEquipped: false,
      slots: { 1: 'g19', 3: 'faca', 5: 'kravmaga' }, activeSlot: 1, extracted: 0, zexChannel: null, interactLatch: false, alive: true, onGround: true, moving: false, sprinting: false, ads: false,
      packbagSelected: null, // cantil/ração selecionados na Packbag ('agua'|'racao'|null)
      stamina: 100, crouching: false, prone: false, sliding: false, slideT: 0,      dropPhase: null, dropTarget: null,
      // Vitalidade — fome + sede (parity UKhaaosVitalityComponent)
      hunger: HUNGER.MAX, hungerTier: 'ok', eatCd: 0,
      thirst: THIRST.MAX, thirstTier: 'ok', drinkCd: 0 };
  }
  #spawnBot(i) {
    const spot = this.world.botSpawns[i % this.world.botSpawns.length];
    const jx = (this.rng.next() - .5) * 10, jz = (this.rng.next() - .5) * 10;
    // Fase 32 — consts hoisted na MESMA ordem de consumo do rng (jx, jz, yaw,
    // arma, cooldown): a sequência determinística por seed fica INTACTA.
    const yaw = this.rng.next() * Math.PI * 2;
    const weapon = this.rng.pick(['g19', 'mp5', 'm4', 'm4', 'g19']);
    const cooldown = this.rng.next() * 2;
    return { id: `bot-${String(i + 1).padStart(2, '0')}`, name: `ZHEERS-${String(i + 1).padStart(2, '0')}`,
      x: spot.x + jx, y: 0, z: spot.z + jz, vy: 0, yaw, pitch: 0,
      life: 100, armor: 0, alive: true, onGround: true, moving: false, sprinting: false, ads: false, // combate: bot nasce sem colete (loot de vest protege)
      gear: { vest: 0, helmet: 0, pack: 0 }, // Fase 28
      // Fase 30/32 — paridade de anexos/mítica/raridade entre TODOS os atores
      weaponAttachments: [], attachmentRarities: [], attachmentBag: [], attachmentBagRarities: [],
      mythicKills: 0, mythicStage: 0, attachStats: attachmentStats([]),
      // Fase 32 (economia de sobrevivência) — paridade de inventário/slots com
      // oficiais e jogador: bots agora COLETEM loot (#botSurvival → #pickup
      // exige slots/inventory/anexos). Consts hoisted consomem o rng na MESMA
      // ordem de antes (jx, jz, yaw, arma, cooldown) — determinismo intacto.
      inventory: { metal: 0, wood: 0, components: 0, medkit: 1, fuel: 0, frag: 1, gloo: 1, ammo: { '9MM': 45 } },
      slots: { 1: weapon }, activeSlot: 1, extracted: 0,
      stamina: 100, crouching: false, prone: false, sliding: false, slideT: 0, revealedTicks: 0, speed: 4.55, weapon, weaponSkin: null,
      cooldown, reloadT: 0, burst: 0,
      knocked: false, knockT: 0, reviveProgress: 0, downedCount: 0, lastReviveTick: -1, squad: null,
      dropPhase: null, dropTarget: null,
      ai: { state: 'patrol', lx: 0, lz: 0, think: 0, lostT: 0, strafe: this.rng.next() * 6.28, waypoint: null, reactT: 0, reactTargetId: null } };
  }

  // Fase 10 — Oficial de Classe Especial offline: identidade canônica + combate
  // de elite (OFFICER_COMBAT via combatParams derivados de BOT_COMBAT)
  #spawnOfficer(i) {
    const def = SPECIAL_CLASS_OFFICERS[i];
    const spot = this.world.botSpawns[(i + 3) % this.world.botSpawns.length];
    const jx = (this.rng.next() - .5) * 10, jz = (this.rng.next() - .5) * 10;
    return { id: `oce-${String(i + 1).padStart(2, '0')}`, name: def.name,
      x: spot.x + jx, y: 0, z: spot.z + jz, vy: 0, yaw: this.rng.next() * Math.PI * 2, pitch: 0,
      life: 100, armor: def.armor, alive: true, onGround: true, moving: false, sprinting: false, ads: false,
      gear: { vest: 2, helmet: 1, pack: 1 }, // Fase 28 — oficiais chegam equipados
      stamina: 100, crouching: false, prone: false, sliding: false, slideT: 0, revealedTicks: 0, speed: def.speed,
      weapon: def.weapon, weaponSkin: null, operativeId: def.operativeId, officer: true,
      officerCallsign: def.callsign, combat: officerCombatParams(BOT_COMBAT),
      cooldown: this.rng.next() * 1.2, reloadT: 0, burst: 0,
      // Fase 30/32 — paridade de anexos/mítica/raridade entre TODOS os atores
      weaponAttachments: [], attachmentRarities: [], attachmentBag: [], attachmentBagRarities: [],
      mythicKills: 0, mythicStage: 0, attachStats: attachmentStats([]),
      // Fase 32 — paridade de inventário/slots (a economia de sobrevivência
      // coleta/usa consumíveis; #pickup exige slots + inventory)
      inventory: { metal: 0, wood: 0, components: 0, medkit: 2, fuel: 0, frag: 2, gloo: 2, ammo: { '9MM': 45 } },
      slots: { 1: def.weapon }, activeSlot: 1, extracted: 0,
      knocked: false, knockT: 0, reviveProgress: 0, downedCount: 0, lastReviveTick: -1, squad: null,
      dropPhase: null, dropTarget: null,
      ai: { state: 'patrol', lx: 0, lz: 0, think: 0, lostT: 0, strafe: this.rng.next() * 6.28, waypoint: null, reactT: 0, reactTargetId: null } };
  }
  #spawnLoot() {
    const zones = ['armory', 'industrial', 'park', 'extraction'];
    // WART reparado (registrado no Task 12) — id canônico loot-N em TODA a sim:
    // o spread do drop NÃO vence mais o id da instância (o `...drop` depois do
    // `id:` deixava o prefixo loot-* MORTO — o id vira o de catálogo, colidindo
    // no syncLoot quando 2 drops iguais nascem). Mesmo contrato serializável do
    // room3d: a referência de catálogo migra p/ weaponId/ammoId/resourceId/
    // attachmentId e o nome de não-arma é composto ('5.56 ×20').
    const toInstance = (drop, id, x, z, y, sectorId) => {
      const { id: dropId, weapon, ...rest } = drop;
      return {
        id, x, z, y, sectorId, ...rest,
        name: drop.kind === 'weapon' ? drop.name : `${dropId}${drop.amount ? ` ×${drop.amount}` : ''}`.toUpperCase(),
        weaponId: drop.kind === 'weapon' ? dropId : undefined,
        ammoId: drop.kind === 'ammo' ? dropId : undefined,
        resourceId: drop.kind === 'resource' ? dropId : undefined,
        attachmentId: drop.kind === 'attachment' ? dropId : undefined,
        active: true,
      };
    };
    const items = Array.from({ length: 24 }, (_, i) => {
      const spot = this.world.lootSpots[i % this.world.lootSpots.length];
      const drop = rollLoot(this.rng, spot.lootZone ?? zones[i % zones.length], 1)[0];
      // Fase 30 — AR-47 LENDÁRIA/MÍTICA nasce com anexos de série (determinístico)
      const atts = attachmentsForDrop(this.rng, drop.id, drop.rarity);
      if (atts) drop.attachments = atts;
      return toInstance(drop, `loot-${i}`, spot.x, spot.z, groundHeightAt(this.world, spot.x, spot.z) + 0.55, spot.sectorId); // Vale F1: loot assenta no relevo
    });
    // Fase 4 — arremessáveis táticos espalhados deterministamente (FRAG/GLOO)
    const bonus = ['frag', 'gloo', 'frag', 'frag', 'gloo', 'frag'];
    for (let i = 0; i < bonus.length; i++) {
      const spot = this.world.lootSpots[(i * 7 + 3) % this.world.lootSpots.length];
      const bx = spot.x + ((i % 2) - .5) * 1.6, bz = spot.z + ((i % 3) - 1) * 1.4;
      items.push({ id: `loot-t${i}`, x: bx, z: bz,
        y: groundHeightAt(this.world, bx, bz) + 0.55, kind: bonus[i], name: bonus[i] === 'frag' ? 'Granada FRAG' : 'Gloo Wall', active: true });
    }
    // Fase 25 — loot DENTRO dos interiores (motivo p/ invadir casas): 1 item
    // ancorado na mobília do térreo + 1 NO MEZANINO quando há escada (y=2,95 —
    // pegável só de CIMA: |y ator − y item| < 2,2 exclui quem está no chão)
    const dressing = this.world.dressing;
    if (dressing) {
      let li = 0;
      // IDENTIDADE 2026-12-13 — loot das torres de sniper em stream DEDICADO
      // (padrão fauna): não desloca o RNG da sim nem a partida determinística
      // existente; térreo + TELHADO (y=11,55, recompensa da subida).
      const towerRng = new SeededRng(`${this.seed}:tower-loot`);
      for (const spec of dressing.structures) {
        const s = this.world.structures[spec.index];
        const rng = spec.tower ? towerRng : this.rng;
        if (spec.items.length) {
          const it = spec.items[0];
          const p = localPointToWorld(s, it.u, it.v);
          const drop = rollLoot(rng, 'industrial', 1)[0];
          const atts = attachmentsForDrop(rng, drop.id, drop.rarity);
          if (atts) drop.attachments = atts;
          // F33 — MESMO contrato do loot geral: id canônico loot-i* + referência
          // de catálogo em weaponId/ammoId/resourceId/attachmentId (o spread
          // cru deixava o #pickup caindo no fallback g19 p/ armas interiores)
          items.push(toInstance(drop, `loot-i${li}`, p.x + .45, p.z + .45, .55, 'interior'));
          li++;
        }
        if (spec.stairs) {
          const st = spec.stairs;
          const p = localPointToWorld(s, st.x0 + .75, (st.mezzZ0 + st.mezzZ1) / 2);
          const drop = rollLoot(this.rng, 'armory', 1)[0];
          const atts2 = attachmentsForDrop(this.rng, drop.id, drop.rarity);
          if (atts2) drop.attachments = atts2;
          items.push(toInstance(drop, `loot-m${li}`, p.x, p.z, st.height + .55, 'interior'));
          li++;
        }
        if (spec.towerStairs) {
          const p = localPointToWorld(s, .6, .6);
          const drop = rollLoot(towerRng, 'armory', 1)[0];
          const atts3 = attachmentsForDrop(towerRng, drop.id, drop.rarity);
          if (atts3) drop.attachments = atts3;
          items.push(toInstance(drop, `loot-t${li}`, p.x, p.z, spec.towerStairs.roofY + .55, 'interior'));
          li++;
        }
      }
    }
    return items;
  }
  #interiorLootCount(items) {
    let n = 0;
    for (const it of items) if (String(it.id).startsWith('loot-i')) n++;
    return n;
  }

  /**
   * Fauna de gameplay (dedo-duro/predador/presa) — SSOT faunaGameplay3d,
   * a MESMA da sala online: a sim só fornece o alvo (jogador), o anel, os
   * hazards/attractors e o relevo, e roteia os eventos (dano do predador
   * entra no funil #hurtPlayer; denúncia/telegrafia/fear viram emit).
   */
  #stepGameAnimals(dt) {
    const p = this.player;
    const events = stepFauna(this.fauna, dt, {
      scenarioId: this.scenario.id,
      ring: this.ring,
      targets: [this.playerFaunaProfile()],
      dangers: faunaDangers(this.grenades),
      attractors: faunaAttractors(this.loot, this.scenario.id, this.ring),
      groundY: (x, z) => groundHeightAt(this.world, x, z),
    });
    for (const ev of events) {
      if (ev.type === 'predatorDamage') {
        if (p?.alive) this.#hurtPlayer(ev.damage, null, 'predator');
      } else {
        const { targetId, ...payload } = ev;
        this.emit(ev.type, payload);
      }
    }
  }

  #damageGameAnimal(animal, dmg, ownerId) {
    if (ownerId && this.#combatLocked()) return; // protocolo 15 s: sem ataque
    const owner = ownerId === 'player' ? this.player
      : this.bots.find((b) => b.id === ownerId) ?? null;
    const { events, meat } = damageGameAnimal(
      this.fauna, animal, dmg, owner,
      (x, z) => groundHeightAt(this.world, x, z),
    );
    if (meat) this.loot.push(meat);
    for (const ev of events) {
      const { type, ...payload } = ev;
      this.emit(type, payload);
    }
  }
  // ---------- protocolo ----------
  start(entry = 'belt') {
    this.started = true;
    const p = this.player;
    p.armor = entry === 'belt' ? 60 : 18;
    // Combate: kit de entrada = colete (belt L2 −40% corpo / rush L1 −25%);
    // nunca rebaixa um colete já equipado (insígnia OCE nasce L2).
    p.gear = p.gear ?? { vest: 1, helmet: 1, pack: 0 };
    p.gear.vest = Math.max(p.gear.vest ?? 0, entry === 'belt' ? 2 : 1);
    p.gear.helmet = Math.max(p.gear.helmet ?? 0, 1); // nível 1 protege 25% na cabeça
    p.speed = entry === 'belt' ? 5.2 : 6.1;
    // Zu de entrada: os operativos já estão no spawn autoritativo de solo.
    // O relógio compartilhado serve apenas para a apresentação do portal.
    if (this.airdrop) {
      this.#airdropActor(p, 0, this.world.lootSpots);
      this.bots.forEach((b, i) => this.#airdropActor(b, i + 1, this.world.lootSpots));
      this.emit('airdrop', { altitude: DROP_START_Y, deprecated: true });
    } else {
      this.zuIngress.startedAt = this.time;
      // Task 53 — protocolo OFICIAL do trem (mode 'train'): todos a bordo, combate
      // travado até CHEGADA + 15 s (grace global). Portal (fallback fora do CIGKV)
      // preserva o contrato canônico anterior.
      if (this.zuIngress.mode === 'train') {
        this.trainT = 0;
        this.trainRoutePts = trainRoute(this.world.playerSpawn, this.seedHash);
        // F68 — vagão de armamentos com LOOT REAL: as 6 instâncias canônicas
        // (loot-zu-<crate>, contrato F33) nascem DORMENTES na faixa de descarga
        // da plataforma e DESPERTAM NA CHEGADA (stepTrain → armoryActivate).
        // RNG dedicado <seed>:zu-armory — o stream :sim permanece bit a bit.
        this.zuArmoryLoot = armoryLootInstances(this.seed, this.trainRoutePts);
        this.loot.push(...this.zuArmoryLoot);
        this.player.trainOnboard = true;
        for (const b of this.bots) b.trainOnboard = true;
        this.combatLockedUntil = COMBAT_UNLOCK_MS / 1000;
        // Task 68 — alocação canônica nos VAGÕES (10×10 = 100 operativos):
        // jogador é o índice 0, bots seguem na ordem de spawn. Escudo de pouso
        // zerado no embarque (só entra em vigor no pouso — salto/desembarque).
        this.player.wagon = wagonOfIndex(0);
        this.player.zuSeat = wagonSeatOfIndex(0);
        this.player.zuShieldT = 0;
        this.player.zuBelt = false; this.player.zuGasMask = false;
        for (let i = 0; i < this.bots.length; i++) {
          this.bots[i].wagon = wagonOfIndex(i + 1);
          this.bots[i].zuSeat = wagonSeatOfIndex(i + 1);
          this.bots[i].zuShieldT = 0;
        }
        this.lastWagonArrived = -1;
        // Fase 9a — sorteio do EVENTO DO ZU deste ring (seed determinística —
        // cliente e autoridade chegam ao MESMO evento sem trocar mensagem).
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'train', arrivalAtMs: ZU_TRAIN.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      } else if (this.zuIngress.mode === 'convoy') {
        // Comboio de caminhões de guerra (Ckesalth/Arukheea): o MESMO
        // protocolo do trem (relógio, rota, escudo, evento) com o veículo
        // trocado — 5 caminhões × 20 lugares na carroceria aberta. `trainT`
        // é o relógio do TRANSPORTE (reusado); `wagon` é o índice do VEÍCULO
        // (caminhão 0..4); não há vagão de armamentos nem estação.
        this.trainT = 0;
        this.trainRoutePts = trainRoute(this.world.playerSpawn, this.seedHash);
        this.player.trainOnboard = true;
        for (const b of this.bots) b.trainOnboard = true;
        this.combatLockedUntil = COMBAT_UNLOCK_MS / 1000;
        // Alocação canônica nos CAMINHÕES (5×20 = 100 operativos):
        // jogador é o índice 0, bots seguem na ordem de spawn.
        this.player.wagon = truckOfIndex(0);
        this.player.zuSeat = truckSeatOfIndex(0);
        this.player.zuShieldT = 0;
        this.player.zuBelt = false; this.player.zuGasMask = false;
        for (let i = 0; i < this.bots.length; i++) {
          this.bots[i].wagon = truckOfIndex(i + 1);
          this.bots[i].zuSeat = truckSeatOfIndex(i + 1);
          this.bots[i].zuShieldT = 0;
        }
        this.lastWagonArrived = -1;
        // Fase 9a — evento do ring com os TEXTOS do comboio (mesmo sorteio
        // determinístico do trem — convoyEventOf só troca a encenação).
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'truck', arrivalAtMs: ZU_CONVOY.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      } else if (this.zuIngress.mode === 'landing') {
        // Desembarque naval (Arukheea): mesmo relógio/evento, frota de
        // 10 lanchas × 10 em pé de frente pra rampa, duas ondas, encalhe
        // em leque. `wagon` = índice da lancha (0..9).
        this.trainT = 0;
        this.trainRoutePts = landingRoute(this.world.playerSpawn);
        this.player.trainOnboard = true;
        for (const b of this.bots) b.trainOnboard = true;
        this.combatLockedUntil = COMBAT_UNLOCK_MS / 1000;
        this.player.wagon = craftOfIndex(0);
        this.player.zuSeat = craftSeatOfIndex(0);
        this.player.zuShieldT = 0;
        this.player.zuBelt = false; this.player.zuGasMask = false;
        for (let i = 0; i < this.bots.length; i++) {
          this.bots[i].wagon = craftOfIndex(i + 1);
          this.bots[i].zuSeat = craftSeatOfIndex(i + 1);
          this.bots[i].zuShieldT = 0;
        }
        this.lastWagonArrived = -1;
        this.zuOccurrencePlan = createZuOccurrencePlan({ seed: this.seed, worldId: this.scenario.id, vehicle: 'landing-craft', arrivalAtMs: ZU_LANDING.ARRIVAL_MS });
        this.zuEvent = eventForZuOccurrence(this.zuOccurrencePlan);
        this.zuEventWarned = false; this.zuEventFired = false; this.zuEventDotT = 0;
      }
      this.emit('zuIngress', {
        protocol: this.zuIngress.eventProtocol,
        vehicle: this.zuIngress.vehicle,
        entryProtocol: this.entryProtocol,
        mode: this.zuIngress.mode,
        startedAt: this.zuIngress.startedAt,
        durationMs: this.zuIngress.durationMs,
        world: this.scenario.id,
        spawn: this.world.playerSpawn,
        // Task 53 — timeline oficial do trem (SSOT src/shared/zuTrain.js)
        ...(this.zuIngress.mode === 'train' ? {
          doorOpenAtMs: ZU_TRAIN.DOOR_OPEN_MS,
          arrivalAtMs: ZU_TRAIN.ARRIVAL_MS,
          graceS: ZU_TRAIN.GRACE_S,
          combatLockedAfterS: COMBAT_UNLOCK_MS / 1000,
          // Task 68 — contrato dos vagões (10×10, chegada a cada 5 s)
          wagons: ZU_TRAIN.WAGONS,
          wagonCapacity: ZU_TRAIN.WAGON_CAPACITY,
          wagonGapMs: ZU_TRAIN.WAGON_GAP_MS,
          lastWagonStopMs: LAST_WAGON_STOP_MS,
          // Fase 9a — evento sorteado deste ring (a apresentação lê daqui)
          zuEvent: this.zuEvent,
        } : {}),
        // Comboio — mesmo contrato, vocabulário do comboio (SSOT zuConvoy.js)
        ...(this.zuIngress.mode === 'convoy' ? {
          doorOpenAtMs: ZU_CONVOY.DOOR_OPEN_MS,
          arrivalAtMs: ZU_CONVOY.ARRIVAL_MS,
          graceS: ZU_CONVOY.GRACE_S,
          combatLockedAfterS: COMBAT_UNLOCK_MS / 1000,
          // Contrato dos caminhões (5×20, chegada a cada 5 s)
          trucks: ZU_CONVOY.TRUCKS,
          truckCapacity: ZU_CONVOY.TRUCK_CAPACITY,
          truckGapMs: ZU_CONVOY.TRUCK_GAP_MS,
          lastTruckStopMs: LAST_TRUCK_STOP_MS,
          // Fase 9a — evento sorteado deste ring (textos do comboio)
          zuEvent: this.zuEvent,
        } : {}),
        // Desembarque naval — contrato das lanchas (10×10, 2 ondas)
        ...(this.zuIngress.mode === 'landing' ? {
          doorOpenAtMs: ZU_LANDING.DOOR_OPEN_MS,
          arrivalAtMs: ZU_LANDING.ARRIVAL_MS,
          graceS: ZU_LANDING.GRACE_S,
          combatLockedAfterS: COMBAT_UNLOCK_MS / 1000,
          craft: ZU_LANDING.CRAFT, craftCapacity: ZU_LANDING.CRAFT_CAPACITY,
          waves: ZU_LANDING.WAVES, lastCraftStopMs: LAST_CRAFT_STOP_MS,
          zuEvent: this.zuEvent,
        } : {}),
      });
    }
    this.emit('entry', { entry, entryProtocol: this.entryProtocol });
  }
  #airdropActor(a, idx, lootSpots) {
    // espalha na borda do anel com jitter determinístico; bots escolhem loot spot como destino
    const ang = (idx / 17) * Math.PI * 2 + 0.35;
    const r = 120 + (idx % 3) * 14;
    a.x = Math.cos(ang) * r; a.z = Math.sin(ang) * r;
    a.y = DROP_START_Y + (idx % 4) * 6;
    a.vy = 0; a.onGround = false; a.dropPhase = 'sky';
    a.yaw = faceCenterYaw(a.x, a.z); // olhando para o centro (BUG 2: atan2(-x,-z) olhava para fora)
    const spot = lootSpots[(idx * 5) % lootSpots.length];
    a.dropTarget = { x: spot.x, z: spot.z };
  }
  emit(type, payload = {}) {
    this.events.push({ tick: this.tick, type, ...payload });
    // Fauna de gameplay: tiro/explosão viram estímulo sonoro (SSOT — a sala
    // online enfileira o mesmo estímulo no #fire/#detonate autoritativos).
    queueFaunaSoundStimulus(this.fauna, type, payload);
  }
  /** Enfileira estímulo p/ a fauna (tiro/explosão/impacto/ferimento). */
  queueFaunaStimulus(stimulus) {
    queueFaunaStimulusSSOT(this.fauna, stimulus);
  }
  /** Perfil de percepção do jogador: postura + ruído + cobertura de flora. */
  playerFaunaProfile() {
    return actorFaunaProfile(this.player, this.floraCover);
  }
  consumeEvents() { const e = this.events; this.events = []; return e; }
  record(input) { this.replay.push({ tick: this.tick, input: { ...DEFAULT_INPUT, ...input } }); }

  #advanceAbility() {
    const p = this.player, state = p.abilityState;
    state.cooldownTicks = Math.max(0, state.cooldownTicks - 1);
    if (state.activeTicks > 0) {
      state.activeTicks--;
      if (state.activeTicks === 0) {
        if (state.effect === 'temporaryArmor') p.temporaryArmor = 0;
        state.effect = null;
        state.targetTerminalId = null;
        state.targetIds = [];
      }
    }
    for (const bot of this.bots) if (bot.revealedTicks > 0) bot.revealedTicks--;
  }

  #activateAbility() {
    const p = this.player;
    const ability = getOperativeAbility(p.operativeId);
    const state = p.abilityState;
    // Fase 9 — paridade com a sala online: sem habilidade caído ou no ar (infiltração)
    if (!this.started || !p.alive || p.knocked || p.dropPhase || state.cooldownTicks > 0) return false;
    if (ability.effect === 'heal' && p.life >= 100) {
      this.emit('abilityUnavailable', { reason: 'life_full', name: ability.name });
      return false;
    }

    const params = ability.parameters;
    state.effect = ability.effect;
    state.cooldownTicks = Math.ceil(ability.cooldownSeconds * this.tickRate);
    state.activeTicks = Math.ceil(ability.durationSeconds * this.tickRate);
    state.distanceRemaining = params.maxDistance ?? 0;
    state.originX = p.x; state.originZ = p.z;
    state.targetIds = []; state.targetTerminalId = null;
    let details = {};

    if (ability.effect === 'heal') {
      const healed = Math.min(params.heal, 100 - p.life);
      p.life += healed;
      details.healed = healed;
    } else if (ability.effect === 'recon') {
      const radius = params.radius;
      const targets = this.bots.filter((bot) => bot.alive && dist2d(p.x, p.z, bot.x, bot.z) <= radius);
      for (const bot of targets) bot.revealedTicks = Math.ceil(params.revealSeconds * this.tickRate);
      state.targetIds = targets.map((bot) => bot.id);
      details.targets = targets.length;
    } else if (ability.effect === 'fieldScan') {
      // Fase 26 — Invasão de Campo (Talon): o pulso ATRAVESSA cobertura — sem
      // checagem de LOS (paredes/construções/Gloo não protegem da varredura).
      // revealedTicks alimenta minimapa (hud3d) e silhueta laranja 3D (main3d).
      const targets = this.bots.filter((bot) => bot.alive && dist2d(p.x, p.z, bot.x, bot.z) <= params.radius);
      for (const bot of targets) bot.revealedTicks = Math.ceil(params.revealSeconds * this.tickRate);
      state.targetIds = targets.map((bot) => bot.id);
      details.targets = targets.length;
      details.radius = params.radius;
    } else if (ability.effect === 'stun') {
      const targets = this.bots.filter((bot) => bot.alive && dist2d(p.x, p.z, bot.x, bot.z) <= params.radius);
      for (const bot of targets) bot.ai.stunTicks = Math.ceil(params.stunSeconds * this.tickRate);
      details.targets = targets.length;
    } else if (ability.effect === 'temporaryArmor') {
      p.temporaryArmor = params.armor;
    } else if (ability.effect === 'ringRead' || ability.effect === 'ringForecast') {
      // Fase 61 — leitura no cânon: segundos até a PRÓXIMA FASE oficial + raio-alvo dela
      const zNow = phaseStateAt(this.zone, this.zoneElapsed);
      const next = this.zone[Math.min(this.zone.length - 1, (zNow?.index ?? 0) + 1)];
      const aliveNow = [this.player, ...this.bots].filter((a) => a.alive && !a.extractedOut).length;
      const nextIn = next ? Math.max(0, next.startAt - this.zoneElapsed) / ringPaceForAlive(this.scenario.id, aliveNow) : 0;
      details.nextPulseSeconds = nextIn;
      details.targetRadius = zNow ? (this.ring.radius > (next?.radius ?? 42) ? (next?.radius ?? this.ring.radius) : this.ring.radius) : this.ring.radius;
    } else if (ability.effect === 'terminalScan') {
      const terminal = this.terminals.filter((item) => item.active)
        .sort((a, b) => dist2d(p.x, p.z, a.x, a.z) - dist2d(p.x, p.z, b.x, b.z))[0];
      if (terminal) {
        state.targetTerminalId = terminal.id;
        details.terminalLabel = terminal.label || terminal.id;
        details.terminalDistance = Math.round(dist2d(p.x, p.z, terminal.x, terminal.z));
      }
    }

    this.emit('ability', {
      operativeId: p.operativeId,
      name: ability.name,
      effect: ability.effect,
      durationSeconds: ability.durationSeconds,
      cooldownSeconds: ability.cooldownSeconds,
      description: ability.description,
      x: p.x, y: p.y, z: p.z, isSelf: true, // Fase 9 — posição p/ VFX/SFX (aura no caster)
      ...details,
    });
    if (ability.durationSeconds === 0) state.effect = null;
    return true;
  }

  step(rawInput = DEFAULT_INPUT, dt = 1 / 30) {
    const input = { ...DEFAULT_INPUT, ...rawInput };
    this.record(input);
    if (this.over || !this.started) return this.snapshot();
    this.tick++;
    // Task 53 — relógio de PARTIDA e pulso do Ring só correm com o combate
    // liberado: rota/portas/grace não consomem tempo de jogo (o Ring começa a
    // contar APÓS o desbloqueio — protocolo oficial do ZU).
    if (this.trainT !== null) { this.trainT += dt; this.#stepTrainProtocol(dt); }
    this.#stepZuShields(dt); // Task 68 — decaimento do escudo de pouso (15 s)
    // Reteste 08-12 — decaimento da proteção de spawn (30 s após o desbloqueio)
    if ((this.spawnProtectT ?? 0) > 0) this.spawnProtectT = Math.max(0, this.spawnProtectT - dt);
    this.#advanceAbility();
    if (input.ability && !this.player.trainOnboard) this.#activateAbility();

    // --- zona segura (Fase 61 — CÂNON DO MUNDO: fases com duração oficial por cenário,
    // raio projetado da fração oficial e dps oficial; encolhimento CONTÍNUO
    // dentro da fase e centro derivando ao setor canônico ringFinal).
    // Como o relógio da partida, o schedule só corre com o COMBATE LIBERADO
    // (Task 53 — rota/portas/grace não consomem zona nem pulso do Ring) ---
    if (!this.#combatLocked() && !this.extraction) {
      const aliveInField = [this.player, ...this.bots].filter((a) => a.alive && !a.extractedOut).length;
      this.ring.pace = ringPaceForAlive(this.scenario.id, aliveInField);
      this.zoneElapsed = advanceRingElapsed(this.scenario.id, this.zoneElapsed, dt, aliveInField);
      this.time = Math.max(0, this.matchDurationSeconds - this.zoneElapsed);
      const zone = phaseStateAt(this.zone, this.zoneElapsed);
      if (zone) {
        if (zone.index !== this.ring.pulse - 1) {
          this.ring.pulse = zone.index + 1;
          const drift = centerDrift(this.scenario, zone.index);
          if (drift) { this.ring.x = drift.x; this.ring.z = drift.z; }
          this.emit('pulse', { pulse: this.ring.pulse, target: zone.radiusTo, phaseName: zone.name, dps: zone.dps, finalName: this.scenario.ringFinal?.name ?? null });
        }
        this.ring.radius = zone.radius;      // diminui sem saltos (smoothstep)
        this.ring.target = zone.radiusTo;
        this.ring.phaseName = zone.name;
        this.ring.dps = zone.dps;
      }
    }
    const p = this.player;
    // Task 53 — a bordo do trem dos Rings: imune ao ring (o "Cinto" da entrada
    // ZU protege quem não pode se mover; quem salta pela porta volta a responder
    // ao anel). Paridade 1:1 com room3d (dano de ring server-side).
    if (p.alive && !p.trainOnboard && dist2d(p.x, p.z, this.ring.x, this.ring.z) > this.ring.radius) {
      // Hotfix spawn/altímetro — diagnóstico do "nasce fora da zona segura":
      // a sim (seed CIGKV-3D-01) pousa o jogador a 99–152 m do centro, DENTRO
      // do anel inicial de 170 m, e o Pulso só corre após o desbloqueio de
      // combate — o dano de anel nos primeiros 30 s NÃO se reproduz em main
      // atual. Quando ele ocorrer ao vivo, este evento registra a pose real,
      // o centro/raio do anel e o tempo, para fechar o diagnóstico sem
      // inventar causa. (1ª ocorrência por partida.)
      if (!this._ringOutsideLogged) {
        this._ringOutsideLogged = true;
        this.emit('ringOutside', {
          x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10,
          dist: Math.round(dist2d(p.x, p.z, this.ring.x, this.ring.z) * 10) / 10,
          ringX: this.ring.x, ringZ: this.ring.z,
          ringR: Math.round(this.ring.radius * 10) / 10, ringDps: this.ring.dps,
          trainT: Math.round(this.trainT * 10) / 10,
          zoneElapsed: Math.round(this.zoneElapsed * 10) / 10,
          shieldS: Math.round((p.zuShieldT ?? 0) * 10) / 10,
        });
      }
      // Fase 61 — DPS OFICIAL da fase canônica do mundo (1→40; sem multiplicador
      // legado — o contraste entre mundos já vem do cânon safeZone.js)
      this.#hurtPlayer((this.ring.dps || 1) * dt, null, 'ring');
    }
    if (this.scenario.id === 'Barburhen') this.#stepAcidRain(dt);
    // Fase 42 — sobrevivência dirigida pela CONFIGURAÇÃO do mundo (scenarios.js),
    // 1:1 com a dinâmica canônica de cada Ring no README.
    // Fase 2.3 — o Pulso Khaaos (CIGKV) é o PULSO do campo (Fase 42) e, como o
    // relógio do Ring, só corre com o COMBATE LIBERADO (Task 53: "o Ring
    // começa a contar APÓS o desbloqueio"). Antes, o timer acumulava durante
    // a viagem de trem (31 s de embarque/rota/grace), antecipando o Pulso.
    // O intervalo oficial CIGKV de 600 s começa após liberar o combate. Os
    // demais hazards seguem sem gate (fora do escopo CIGKV;
    // mundos de portal não têm trava de combate — trainT null — e o gate
    // não os afeta). Paridade 1:1 com room3d.js.
    const survivalType = this.scenario.survival?.type ?? null;
    if (survivalType === 'TSUNAMI_WAVE') this.#stepTsunami(dt);
    else if (survivalType === 'SPORE_FOG') this.#stepSporeFog(dt);
    else if (survivalType === 'TOXIC_SMOKE') this.#stepToxicSmoke(dt);
    else if (survivalType === 'KHAOS_GRAVITY' && !this.#combatLocked()) this.#stepGravityAnomaly(dt);

    // --- Fase 28 — airdrop de suprimento (caixa blindada com AR-47 LENDÁRIO) ---
    if (!this.supplyDropItem) {
      const ev = supplyDropEvent(this.supplyDropState, {
        tick: this.tick, tickRate: this.tickRate, durationS: this.matchDurationSeconds,
        ringX: this.ring.x, ringZ: this.ring.z, ringR: this.ring.radius, seed: this.seedHash,
      });
      if (ev) this.#spawnSupplyDrop(ev);
    }

    // --- jogador ---
    // Task 53 — a bordo do trem: sem movimento/ação (a viagem é a entrada oficial;
    // o salto de porta sai por sim.doorJump() na janela das portas).
    if (p.alive && !p.extractedOut && !p.trainOnboard) this.#stepActor(p, input, dt, true);
    // --- bots ---
    for (const b of this.bots) if (b.alive && !b.extractedOut) this.#stepBot(b, dt);
    // --- Fase 10 — retirada dos oficiais ao fim da duração autorizada ---
    if (this.officerMeta && this.bots.some((b) => b.officer)) {
      this.officerMeta.elapsed += dt;
      if (shouldWithdraw(this.officerMeta.elapsed, this.officerMeta.deploySeconds)) {
        this.bots = this.bots.filter((b) => !b.officer);
        this.emit('officers_departed', { reason: 'duracao_autorizada_encerrada' });
        this.officerMeta = null;
      }
    }
    // --- Fase 7 — DBNO: sangramento, cancelamento de revive e mortes finais ---
    for (const a of [p, ...this.bots]) {
      if (!a.alive || !a.knocked) continue;
      // revive interrompido (o revivador soltou E / saiu do alcance / morreu)
      if ((a.reviveProgress ?? 0) > 0 && a.lastReviveTick !== this.tick) a.reviveProgress = 0;
      a.knockT -= dt;
      if (a.knockT <= 0) this.#finalizeDeath(a, null, 'bleedout');
    }
    // --- caça AI (brains ↔ gameAnimals) ---
    if (!this.#combatLocked()) this.#stepGameAnimals(dt);
    // --- projéteis e arremessáveis ---
    this.#stepBullets(dt);
    this.#stepThrowables(dt);
    // --- fim de partida → EXTRAÇÃO POR DRONES (Lucas 2026-12-18) ---
    // Relógio zerado OU último sobrevivente NÃO encerram o Rings: abre a
    // fase de extração no último espaço da Safe Zone do mundo. Primeiros
    // mundos: resgatado a tempo vence. Arukheea: só os melhores
    // sobreviventes entre os resgatados vencem (ver extraction3d).
    const aliveAfter = [p, ...this.bots].filter(a => a.alive).length;
    const inFieldAfter = [p, ...this.bots].filter(inField).length;
    if (!this.extraction && !this.over && !this.#combatLocked() && (p.alive || this.spectate)) {
      const reason = extractionTrigger({ time: this.time, aliveInField: inFieldAfter, hadOpponents: this.bots.length > 0 });
      if (reason) {
        this.extraction = createExtractionState(this.scenario, reason);
        for (const a of [p, ...this.bots]) if (a.zexChannel) this.#cancelZexChannel(a, 'match_end');
        this.emit('extractionOpen', {
          reason, zone: this.extraction.zone,
          remaining: this.extraction.remaining, aliveInField: inFieldAfter,
        });
      }
    }
    if (this.extraction?.active) {
      for (const ev of stepExtraction(this.extraction, [p, ...this.bots], dt)) this.emit(ev.type, ev);
      const outcome = extractionOutcomeFor(this.scenario.id, [p, ...this.bots], this.extraction.extractedIds);
      const playerWon = outcome.winnerIds.includes(p.id);
      if (p.extractedOut && playerWon && this.extraction.outcomeMode !== 'best_survivors' && !this.over) {
        this.over = true;
        this.emit('victory', { kills: p.kills, xp: p.xp, krc: p.krc, extracted: true, survived: true, outcomeMode: outcome.mode, zone: this.extraction.zone });
      } else if (this.extraction.resolved && !this.over && (this.spectate || p.alive)) {
        this.over = true;
        const byId = new Map([p, ...this.bots].map((a) => [a.id, a]));
        const winners = outcome.winnerIds.map((id) => byId.get(id)).filter(Boolean);
        if (playerWon) {
          this.emit('victory', { kills: p.kills, xp: p.xp, krc: p.krc, extracted: true, survived: true, outcomeMode: outcome.mode, zone: this.extraction.zone });
        }
        const extractedNames = outcome.survivorIds.map((id) => byId.get(id)?.name).filter(Boolean);
        this.emit('matchEnd', {
          // Ninguém resgatado e jogador morto: não é "extração completa"
          // sem vencedor — é no_survivors (defesa antes da vitalidade,
          // Lucas 2026-12-28, alongou o TTK e o último pode cair no Ring).
          reason: extractedNames.length === 0 && !p.alive ? 'no_survivors'
            : p.alive && !p.extractedOut ? 'extraction_failed' : 'extraction_complete',
          trigger: this.extraction.reason,
          outcomeMode: outcome.mode,
          survived: !!p.extractedOut,
          winner: winners[0]?.name ?? null,
          winners: winners.map((a) => a.name),
          extracted: extractedNames,
          placement: playerWon ? outcome.winnerIds.indexOf(p.id) + 1
            : p.extractedOut ? outcome.winnerIds.length + 1
              : p.alive ? outcome.survivorIds.length + 1 : (this.placement ?? aliveAfter + 1),
          kills: p.kills, xp: p.xp, krc: p.krc,
        });
      }
    }
    // Reteste 08-12 — este SEGUNDO emit 'eliminated' (fim de partida) não
    // carregava `by` nem `placement`: se o primeiro emit (#finalizeDeath)
    // fosse perdido ou processado fora de ordem, a tela de eliminação nunca
    // nomearia o assassino. Paridade com #finalizeDeath (mesmo payload).
    if (!p.alive && !this.spectate && !this.over) {
      this.over = true;
      const placement = [p, ...this.bots].filter((x) => x.alive).length + 1;
      this.emit('eliminated', { kills: p.kills, by: p.lastHitBy ?? null, placement });
    }
    // Fase 5 — espectador: sem ninguém em campo (todos mortos) encerra;
    // com sobrevivente, quem encerra é a resolução da extração (acima).
    if (this.spectate && !this.over && inFieldAfter === 0) {
      this.over = true;
      const winner = [p, ...this.bots].filter(a => a.alive).sort((a, b) => b.kills - a.kills)[0];
      this.emit('matchEnd', {
        reason: 'no_survivors',
        winner: winner?.name ?? 'CIGKV',
        placement: p.alive ? 1 : (this.placement ?? aliveAfter + 1),
        kills: p.kills, xp: p.xp, krc: p.krc,
      });
    }
    return this.snapshot();
  }

  #worldXp(base) {
    return Math.round(base * (this.scenario.xpMultiplier ?? 1));
  }

  // ---------- atores ----------
  #stepActor(a, input, dt, isPlayer) {
    a.cooldown = Math.max(0, a.cooldown - dt);
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) this.#finishReload(a); }
    a.yaw = input.yaw; a.pitch = input.pitch ?? 0;
    if (isPlayer) {
      const ability = getOperativeAbility(a.operativeId);
      const active = a.abilityState.activeTicks > 0;
      a.abilitySpeedMultiplier = active && (ability.effect === 'speed' || ability.effect === 'dash')
        ? ability.parameters.speedMultiplier : 1;
      // Fase 26 — Talon: salto/escala (vault) +15% enquanto o pulso está ativo
      // (aplica só no ar — a.y > 0.05 — para não virar buff de corrida plano).
      if (active && ability.effect === 'fieldScan' && a.y > 0.05) {
        a.abilitySpeedMultiplier = Math.max(a.abilitySpeedMultiplier, ability.parameters.vaultSpeedMultiplier);
      }
      a.abilityDistanceBudget = active && ability.effect === 'dash' ? a.abilityState.distanceRemaining : undefined;
      a.abilityAccuracyMultiplier = active && ability.effect === 'precision' ? ability.parameters.accuracyMultiplier : 1;
    }
    stepActorMovement(a, input, dt, this.physicsWorld);
    if (isPlayer && a.zexChannel) this.#advanceZexChannel(a, dt);
    if (a.landed) { a.landed = false; if (isPlayer) this.emit('land', { x: a.x, z: a.z }); }
    const airborne = !!a.dropPhase; // sem combate/coleta no ar (Fase 4)
    // Vitalidade — fome + sede: drenam com esforço; limiares causam dano
    if (isPlayer && a.alive && !this.#combatLocked()) {
      if ((a.eatCd ?? 0) > 0) a.eatCd = Math.max(0, a.eatCd - dt);
      if ((a.drinkCd ?? 0) > 0) a.drinkCd = Math.max(0, a.drinkCd - dt);
      // Protocolo Sede/Fome por mundo (Lucas 2026-12-28): taxa exata de
      // 25 pontos a cada X minutos do mundo (CIGKV não gasta); cantil/
      // ração selecionados na Packbag estabilizam o vital correspondente.
      const worldId = this.scenario?.id;
      const hr = tickHunger(a, dt, {
        alive: a.alive,
        drainPerSecond: vitalsDrainPerSecond(worldId, 'hunger'),
        stabilized: vitalsStabilized(a.packbagSelected, 'hunger'),
      });
      const tr = tickThirst(a, dt, {
        alive: a.alive,
        drainPerSecond: vitalsDrainPerSecond(worldId, 'thirst'),
        stabilized: vitalsStabilized(a.packbagSelected, 'thirst'),
      });
      const vDmg = (hr.vitalityDamage || 0) + (tr.vitalityDamage || 0);
      if (vDmg > 0) this.#hurtPlayer(vDmg, null, hr.vitalityDamage >= tr.vitalityDamage ? 'hunger' : 'thirst');
      if (hr.tier !== (a._lastHungerTier ?? 'ok') && hr.effects.label) {
        this.emit('hunger', { tier: hr.tier, label: hr.effects.label, hunger: a.hunger });
      }
      a._lastHungerTier = hr.tier;
      if (tr.tier !== (a._lastThirstTier ?? 'ok') && tr.effects.label) {
        this.emit('thirst', { tier: tr.tier, label: tr.effects.label, thirst: a.thirst });
      }
      a._lastThirstTier = tr.tier;
    }
    // Caído: rasteja e pode usar um medkit em si mesmo; não combate/coleta.
    if (a.knocked) {
      if (a.zexChannel) this.#cancelZexChannel(a, 'knocked');
      if (isPlayer && input.medkit) this.#useMedkit(a);
      return;
    }
    // Fase 7 — revive: aliado próximo segura INTERAGIR; em solo, sem squad lock.
    if (input.interact) this.#tryRevive(a, dt);
    if (isPlayer && getOperativeAbility(a.operativeId).effect === 'dash' && a.abilityState.activeTicks > 0) {
      a.abilityState.distanceRemaining = a.abilityDistanceBudget;
      if (a.abilityState.distanceRemaining <= 0.001) a.abilityState.activeTicks = 0;
      delete a.abilityDistanceBudget;
    }
    if (isPlayer) {
      const w = WEAPONS3D[a.weapon] ?? WEAPONS3D.g19;
      if (!airborne) {
        if (input.reload) this.#tryReload(a);
        if (input.medkit) this.#useMedkit(a);
        if (input.eat) { a.packbagSelected = 'racao'; this.#useFood(a); }
        if (input.drink) { a.packbagSelected = 'agua'; this.#useWater(a); }
        if (input.interact) this.#interact(a); else a.interactLatch = false; // Fase 25 — soltou E: rearma
        if (input.throw) this.#throwFrag(a);
        if (input.gloo) this.#deployGloo(a);
        // Task 53 — protocolo ZU: nenhum ATAQUE (tiro/corpo-a-corpo) antes do
        // desbloqueio (chegada + 15 s) — o gatilho fica sem efeito.
        if (this.#combatLocked()) { /* sem ataque durante o grace */ }
        else if (input.fire && w.category === 'melee') this.#meleeSwing(a, w);
        else if (input.fire) this.#fire(a, w);
      }
    }
  }

  #startZexChannel(a, terminal) {
    if (!terminal?.active || a.zexChannel || a.interactLatch) return false;
    if (terminal.channelerId && terminal.channelerId !== a.id) {
      this.emit('extractUnavailable', { terminalId: terminal.id });
      a.interactLatch = true;
      return false;
    }
    terminal.channelerId = a.id;
    terminal.channelProgress = 0;
    a.zexChannel = { terminalId: terminal.id, startX: a.x, startZ: a.z, elapsed: 0, progress: 0 };
    a.interactLatch = true;
    this.emit('extractStarted', { terminalId: terminal.id, duration: ZEX_CHANNEL_SECONDS });
    return true;
  }
  #cancelZexChannel(a, reason) {
    const channel = a.zexChannel;
    if (!channel) return false;
    const terminal = this.terminals.find(t => t.id === channel.terminalId);
    if (terminal?.channelerId === a.id) { terminal.channelerId = null; terminal.channelProgress = 0; }
    a.zexChannel = null;
    this.emit('extractCancelled', { terminalId: channel.terminalId, reason });
    return true;
  }
  #advanceZexChannel(a, dt) {
    const channel = a.zexChannel;
    if (!channel) return;
    const terminal = this.terminals.find(t => t.id === channel.terminalId);
    if (!terminal?.active || terminal.channelerId !== a.id) return this.#cancelZexChannel(a, 'terminal_unavailable');
    if (!a.alive || a.knocked) return this.#cancelZexChannel(a, 'knocked');
    if (Math.hypot(a.x - channel.startX, a.z - channel.startZ) >= ZEX_CHANNEL_CANCEL_DISTANCE) return this.#cancelZexChannel(a, 'movement');
    if (Math.hypot(a.x - terminal.x, a.z - terminal.z) >= 3.4) return this.#cancelZexChannel(a, 'out_of_range');
    channel.elapsed = Math.min(ZEX_CHANNEL_SECONDS, channel.elapsed + dt);
    channel.progress = channel.elapsed / ZEX_CHANNEL_SECONDS;
    terminal.channelProgress = channel.progress;
    if (channel.elapsed + 1e-9 < ZEX_CHANNEL_SECONDS) return;
    terminal.active = false;
    terminal.channelerId = null;
    terminal.channelProgress = 0;
    a.zexChannel = null;
    a.extracted++;
    a.xp += this.#worldXp(EXTRACT_XP);
    this.emit('extract', { count: a.extracted, x: terminal.x, z: terminal.z });
  }

  // Fase 7 — canalização de revive (aliado de pé, mesmo esquadrão, no alcance)
  #tryRevive(a, dt) {
    const mate = reviveTargetFor(a, [this.player, ...this.bots]);
    if (!mate) return;
    mate.lastReviveTick = this.tick;
    if (stepRevive(mate, dt)) {
      this.emit('revived', { by: a.name, target: mate.id, targetName: mate.name, life: mate.life });
    }
  }

  
  // ---------- arremessáveis táticos (Fase 4) ----------
  #throwFrag(a) {
    if (this.#combatLocked()) return; // protocolo 15 s: sem arremesso
    if ((a.inventory.frag ?? 0) <= 0 || a.reloadT > 0) return;
    a.inventory.frag--;
    const g = throwFragProjectile(a, this.nextThrowableId++);
    this.grenades.push(g);
    this.emit('frag', { owner: a.id, x: g.x, y: g.y, z: g.z });
  }
  #deployGloo(a) {
    if ((a.inventory.gloo ?? 0) <= 0) return;
    const place = glooDeployPlacement(a);
    // não empilha dentro de collider existente (inclusive outras paredes)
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
    this.emit('gloo', { owner: a.id, id: wall.id, x: wall.x, z: wall.z, rot: wall.rot });
  }
  // Mina terrestre (Lucas 2026-12-28): toque planta no chão à frente e
  // consome inventory.mine. Respeita o protocolo 15 s como a granada
  // (#throwFrag): sem plantar durante o grace. Sem estoque ou com o teto
  // de minas plantadas atingido retorna false honesto, sem consumir.
  #placeMine(a) {
    if (this.#combatLocked()) return false; // protocolo 15 s: sem ataque
    if ((a.inventory.mine ?? 0) <= 0) return false;
    const own = this.mines.filter((m) => m.owner === a.id).length;
    if (own >= PACKBAG_MINE.maxArmed) return false;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    const x = a.x + fx * PACKBAG_MINE.forward, z = a.z + fz * PACKBAG_MINE.forward;
    const gy = groundHeightAt(this.world, x, z);
    // assenta no relevo; em piso/estrutura (diferença grande) fica nos pés
    const y = Math.abs(gy - (a.y ?? 0)) <= 1.5 ? gy : (a.y ?? 0);
    a.inventory.mine--;
    const mine = { id: this.nextThrowableId++, x, y, z, owner: a.id, armT: PACKBAG_MINE.armSeconds, armed: false };
    this.mines.push(mine);
    this.emit('minePlaced', { id: mine.id, x, y, z, owner: a.id, left: a.inventory.mine, armedCount: own + 1 });
    return true;
  }
  // Gatilho da mina: armada + inimigo (não-dono, fora do próprio esquadrão)
  // dentro do raio e em altura compatível detona pelo #detonate da granada
  // — dano defesa-antes-da-vitalidade pelo funil existente. O dono pisar
  // não dispara; a explosão em si fere quem estiver no raio, como a frag.
  #stepMines(dt) {
    if (!this.mines.length) return;
    const actors = [this.player, ...this.bots];
    const ownerOf = (id) => actors.find((a) => a.id === id);
    for (const m of this.mines) {
      if (!m.armed) {
        m.armT = Math.max(0, (m.armT ?? 0) - dt);
        if (m.armT <= 0) m.armed = true;
        continue; // só dispara a partir do próximo passo, já armada
      }
      if (this.#combatLocked()) continue; // protocolo 15 s: sem detonação
      const owner = ownerOf(m.owner);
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
    // granadas: física + detonação
    for (const g of this.grenades) {
      stepFragProjectile(g, dt, this.physicsWorld.colliders, this.physicsWorld);
      if (g.fuse <= 0) {
        g.dead = true;
        this.#detonate(g);
      }
    }
    this.grenades = this.grenades.filter(g => !g.dead);
    // gloo walls: dano persistido, expiração e queda de hp
    let changed = false;
    for (const w of this.walls) {
      if (!w.active) continue;
      w.age += dt;
      if (w.hp <= 0 || w.age >= GLOO.duration) { w.active = false; changed = true; this.emit('glooDown', { id: w.id, destroyed: w.hp <= 0 }); }
    }
    if (changed) this.syncPhysicsWorld();
    // Fase 25 — varredura defensiva das folhas: hp esgotado (por qualquer via —
    // dano direto, snapshot aplicado, hazard futuro) => destruída + doorDown +
    // collider fora do mundo. Idempotente com #damageDoor (que já materializa
    // a quebra no caminho de bala/melee/explosão).
    let leafChanged = false;
    for (const d of this.doors) {
      if (d.destroyed || d.active === false) continue;
      if (d.hp <= 0) {
        d.destroyed = true; d.open = false; d.active = false; leafChanged = true;
        this.emit('doorDown', { id: d.id, x: d.x, z: d.z, y: d.yMin });
      }
    }
    if (leafChanged) this.syncPhysicsWorld();
  }
  #detonate(g) {
    const actors = [this.player, ...this.bots].filter(a => a.alive);
    for (const a of actors) {
      const dmg = explosionDamage(g.x, g.y, g.z, a, this.physicsWorld.colliders);
      if (dmg <= 0) continue;
      if (a.id === 'player') this.#hurtPlayer(dmg, g.owner, 'explosion');
      else {
        this.#damageBot(a, dmg, g.owner, false);
        // Fase 27 — número de dano da explosão (mesma gramática do hit de bala;
        // o FX/áudio da explosão cobre o impacto — o consumo decide o que mostrar)
        this.emit('hit', { x: a.x, y: a.y + 1, z: a.z, victim: a.id, head: false, damage: Math.round(dmg), owner: g.owner, kind: 'explosion' });
      }
    }
    // granada desgasta gloo walls e PORTAS no raio
    let changed = false;
    for (const w of this.walls) {
      if (!w.active) continue;
      const box = glooCollider(w);
      const cx = clamp(g.x, box.minX, box.maxX), cz = clamp(g.z, box.minZ, box.maxZ);
      const cy = clamp(g.y, box.yMin, box.yMax);
      const d = Math.hypot(g.x - cx, g.y - cy, g.z - cz);
      if (d <= FRAG.radius) { w.hp -= FRAG.damage * (1 - d / FRAG.radius) * 2; changed = true; }
    }
    if (changed) { for (const w of this.walls) if (w.active && w.hp <= 0) { w.active = false; this.emit('glooDown', { id: w.id, destroyed: true }); } this.syncPhysicsWorld(); }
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
    this.emit('explosion', { x: g.x, y: g.y, z: g.z, owner: g.owner, kind: g.kind ?? 'frag' });
  }

  #stepBot(b, dt) {
    const p = this.player;
    // Task 53 — a bordo do trem: bots não se movem/atacam (desembarcam na porta
    // determinística ou na chegada — #stepTrainProtocol).
    if (b.trainOnboard) { b.moving = false; return; }
    // Fase 7 — caído: rasteja rumo ao centro do anel, sem combate
    if (b.knocked) {
      const ang = Math.atan2(b.x, b.z); // yaw apontando para o centro (frente = -Z)
      b.yaw += Math.atan2(Math.sin(ang - b.yaw), Math.cos(ang - b.yaw)) * Math.min(1, dt * 4);
      this.#stepActor(b, { ...DEFAULT_INPUT, dy: -0.5, yaw: b.yaw }, dt, false);
      return;
    }
    // Fase 5 — alvo: ator vivo mais próximo com LOS (jogador OU outros bots —
    // combate bot-vs-bot dá vida ao ring e sustenta o modo espectador)
    // Fase 7 — squads: ignora o próprio esquadrão; prioriza alvos de pé
    // (caídos são finalizados só quando não há ninguém de pé à vista)
    let target = null, bestD = BOT_SIGHT_3D;
    for (const passKnocked of [false, true]) {
      for (const other of [p, ...this.bots]) {
        if (other === b || !other.alive || other.extractedOut || !!other.knocked !== passKnocked) continue;
        // Task 53 — a bordo do trem: fora de seleção (grace global do ZU)
        if (other.trainOnboard) continue;
        // Fase 9 — paraquedistas intocáveis: queda livre e chute alto fora da seleção
        if (!botCanEngage(other)) continue;
        if (this.squad && other.squad === b.squad) continue;
        const d = dist2d(b.x, b.z, other.x, other.z);
        // flora funcional: jogador no mato (prefixo Low) só é visto de
        // perto — cobertura reduz o alcance efetivo; sprint/tiro anulam.
        let sightLimit = bestD;
        if (other === p && d > 10) {
          const prof = this.playerFaunaProfile();
          const cover = prof?.floraCover ?? 0;
          if (cover > 0.25) sightLimit = Math.min(bestD, BOT_SIGHT_3D * (1 - cover * 0.62));
        }
        if (d < sightLimit && this.#hasLos(b, other)) { bestD = d; target = other; }
      }
      if (target) break;
    }
    // Fase 4 — na queda: deriva para o destino de aterrissagem, sem combate
    if (b.dropPhase) {
      const tx = b.dropTarget?.x ?? 0, tz = b.dropTarget?.z ?? 0;
      const inAngle = Math.atan2(-(tx - b.x), -(tz - b.z));
      b.yaw += Math.atan2(Math.sin(inAngle - b.yaw), Math.cos(inAngle - b.yaw)) * Math.min(1, dt * 4);
      const dist = dist2d(b.x, b.z, tx, tz);
      const dy = dist > 6 ? -1 : 0; // anda para frente enquanto longe do alvo
      this.#stepActor(b, { ...DEFAULT_INPUT, dx: 0, dy, yaw: b.yaw }, dt, false);
      if (b.landed) { b.landed = false; b.ai.state = 'patrol'; b.ai.think = 0; }
      return;
    }
    if ((b.ai.stunTicks ?? 0) > 0) { b.ai.stunTicks--; b.moving = false; return; }
    b.ai.think -= dt;
    const concealed = p.abilityState?.effect === 'concealment' && p.abilityState.activeTicks > 0;
    // alvos ocultos pela habilidade de camuflagem são ignorados na seleção
    const sees = !!target && !(target === p && concealed);
    if (sees) { b.ai.state = 'engage'; b.ai.lostT = 0; b.ai.lx = target.x; b.ai.lz = target.z; }
    else if (b.ai.state === 'engage') {
      if (concealed && target === p) { b.ai.state = 'hunt'; b.ai.lostT = 5; }
      else { b.ai.lostT += dt; if (b.ai.lostT > 5) b.ai.state = 'hunt'; }
    }
    if (b.ai.think <= 0) {
      b.ai.think = 0.4 + this.rng.next() * 0.5;
      if (b.ai.state !== 'engage' && (!b.ai.waypoint || (dist2d(b.x, b.z, b.ai.waypoint.x, b.ai.waypoint.z) < 6 && !this.#doorSeparated(b, b.ai.waypoint)))) {
        // Fase 25 — patrulha INVADE interiores: 1/3 dos novos waypoints miram
        // pontos de loot dentro das cascas (bots entram por portas de verdade).
        // Enquanto o waypoint estiver do OUTRO LADO de uma casca (#doorSeparated),
        // não re-sorteia: o bot ainda deve abrir a porta e cruzar. Spot fora do
        // anel útil (0,92·R) é descartado — o clamp projetaria o alvo pra fora.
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
          // Fase 12 — o limite de patrulha dos bots escala com o mundo (±190 na escala 1×; ±425 no CIGKV).
          const wlim = Math.round(190 * linearScaleFor(this.scenario.id));
          b.ai.waypoint = { x: clamp(this.ring.x + Math.cos(ang) * rr, -wlim, wlim), z: clamp(this.ring.z + Math.sin(ang) * rr, -wlim, wlim) };
        }
      }
    }
    let tx, tz, run = 0.62;
    // Fase 7 — resgate: sem inimigo de pé próximo, busca e revive companheiro caído
    let rescuing = null;
    if (this.squad) {
      const mate = [p, ...this.bots].find((o) => o !== b && o.alive && o.knocked && o.squad === b.squad && dist2d(b.x, b.z, o.x, o.z) < 40);
      if (mate && !(target && bestD < 24)) rescuing = mate;
    }
    // Fase 31 — abertura de JANELA bot↔alvo: `livePane` (raio ATUAL) decide o
    // TIRO pelo vão; o LATCH segura a APROXIMAÇÃO até a posição de tiro fixa
    // (2,4 m do vidro, no eixo do painel) mesmo se o raio oscilar no percurso
    // (curva de yaw) — solta a <2 m (plantado no vão), no timeout de 6 s sem
    // raio, se o painel sumiu ou se o alvo trocou.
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
      // vão (2,4 m do vidro, no lado dele) e fica PLANTADO (run 0) atirando pelo
      // buraco — estilhaça o vidro e pressiona — em vez de orbitar a parede (FF).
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
        tx = target.x + Math.cos(b.ai.strafe) * away * 6; tz = target.z + Math.sin(b.ai.strafe) * away * 6;
        run = 1;
      }
    } else if (rescuing) {
      tx = rescuing.x; tz = rescuing.z; run = 1;
    } else if (b.ai.state === 'hunt' && !this.extraction?.active) {
      tx = b.ai.lx ?? p.x; tz = b.ai.lz ?? p.z;
      if (dist2d(b.x, b.z, tx, tz) < 5) b.ai.state = 'patrol';
    } else if (this.extraction?.active) {
      // Extração: bot busca o pátio do círculo final (slot próprio no disco
      // para não empilhar todo mundo no mesmo ponto); combate próximo segue.
      const z = this.extraction.zone;
      const slot = (parseInt(String(b.id).replace(/\D/g, ''), 10) || 0) % 8;
      const ang = slot / 8 * Math.PI * 2;
      tx = z.x + Math.cos(ang) * z.padRadius * 0.45;
      tz = z.z + Math.sin(ang) * z.padRadius * 0.45;
      run = 1;
    } else { tx = b.ai.waypoint?.x ?? this.ring.x; tz = b.ai.waypoint?.z ?? this.ring.z; }
    // Fase 32 — loot no chão ATRAI em patrol/hunt (não interrompe engajamento
    // nem resgate): o item vivo mais próximo vale mais que o waypoint sorteado —
    // o bot desvia da rota, vai até o chão de loot e coleta (#botSurvival).
    if (!rescuing && b.ai.state !== 'engage' && !this.extraction?.active) {
      const want = this.#botLootInterest(b);
      if (want) { tx = want.x; tz = want.z; }
    }
    // Fase 25 — pathing por portas USA O DESTINO BRUTO (antes do clamp do anel:
    // o alvo real pode estar dentro de uma casca cujo centro o clamp projetaria
    // para fora — aí a rota morria e o bot orbitava a borda do anel). Folha
    // fechada no caminho é ABERTA pela IA (com cooldown). EM ENGAGE a rota é
    // DIRETA (pressiona o vão); patrulha/caça usam standoff anti-canto.
    const route = this.#doorRoute(b, tx, tz, b.ai.state === 'engage');
    if (route) {
      tx = route.x; tz = route.z;
      if (!route.door.open && dist2d(b.x, b.z, route.door.x, route.door.z) < 2.0) this.#toggleDoor(route.door, b.id);
    } else if (!this.extraction?.active && dist2d(tx, tz, this.ring.x, this.ring.z) > this.ring.radius * 0.92) {
      const ang = Math.atan2(tz - this.ring.z, tx - this.ring.x);
      tx = this.ring.x + Math.cos(ang) * this.ring.radius * 0.85; tz = this.ring.z + Math.sin(ang) * this.ring.radius * 0.85;
    }
    // colisão sólida: desvia de estrutura/dressing no caminho (não na rota
    // de porta curta — o standoff da porta manda); preso fora de engage
    // re-sorteia waypoint em vez de empurrar a parede para sempre.
    // Vault/mantle do bot: obstáculo escalável entre ele e o destino vira
    // escalada (mesma gramática do jogador) em vez de contorno.
    const climbJump = run > 0 && botWantsClimb(b, tx, tz, this.physicsWorld);
    if (run > 0 && !climbJump && (!route || dist2d(b.x, b.z, tx, tz) > 4)) {
      const steer = botSteerTarget(b, tx, tz, this.physicsWorld, dt);
      tx = steer.x; tz = steer.z;
      if (steer.stuck && b.ai.state !== 'engage') { b.ai.waypoint = null; b.ai.think = 0; }
    }
    const ax = tx - b.x, az = tz - b.z;
    const inAngle = Math.atan2(-ax, -az); // yaw apontando para o destino
    b.yaw += Math.atan2(Math.sin(inAngle - b.yaw), Math.cos(inAngle - b.yaw)) * Math.min(1, dt * 6);
    // frente do ator é -Z: para CAMINHAR na direção do yaw o input é dy negativo
    const inReviveRange = rescuing && dist2d(b.x, b.z, rescuing.x, rescuing.z) < DBNO.reviveDistance;
    const input = { ...DEFAULT_INPUT, dx: 0, dy: inReviveRange ? 0 : -run, yaw: b.yaw, pitch: 0, interact: inReviveRange, jump: climbJump };
    this.#stepActor(b, input, dt, false); // #tryRevive (via input.interact) canaliza o revive
    if (inReviveRange) return; // canalizando: não atira
    // Fase 32 — coleta/cura/frag/gloo: economia de sobrevivência no step
    this.#botSurvival(b, dt, sees, bestD);
    // disparo — erro humano: espalha o ponto alvo em vez do cone de saída
    // Fase 7 — tempo de reação ao adquirir um NOVO alvo antes do 1º tiro
    const w = WEAPONS3D[b.weapon];
    // Fase 10 — parâmetros efetivos do ator (oficiais = tabela de elite)
    const C = b.combat ?? BOT_COMBAT;
    if (sees && target) {
      if (b.ai.reactTargetId !== target.id) {
        b.ai.reactTargetId = target.id;
        b.ai.reactT = C.reactionMin + this.rng.next() * (C.reactionMax - C.reactionMin);
      }
      b.ai.reactT -= dt;
    } else b.ai.reactTargetId = null;
    // Combate: bot só dispara dentro do alcance da arma (pistola 30 m não
    // atira a 85 m de visão — aproxima primeiro); visão 85 m < fuzil 100 m é
    // vantagem de quem tem mira de precisão, decisão de IA registrada.
    if (sees && target && bestD <= w.range && b.cooldown <= 0 && b.reloadT <= 0 && (b.ai.reactT ?? 0) <= 0) {
      // Fase 9 — modificadores contra alvo no ar / pós-pouso (paraquedista protegido)
      let mods = botTargetModifiers(target);
      // Reteste 08-12 — proteção de spawn: nos primeiros 30 s após o
      // desbloqueio, os bots erram mais e causam menos dano contra o jogador
      // HUMANO (não afeta bot-vs-bot) — tempo de chegar a uma cobertura.
      if (target === p && (this.spawnProtectT ?? 0) > 0) {
        mods = { errMult: mods.errMult * SPAWN_PROTECTION.errMult, dmgMult: mods.dmgMult * SPAWN_PROTECTION.dmgMult };
      }
      const baseErr = C === BOT_COMBAT ? botAimError(bestD) : Math.min(C.aimErrMax, C.aimErrBase + bestD * C.aimErrPerM);
      const err = baseErr * mods.errMult;
      const dmgScale = botDamageScale(bestD) * mods.dmgMult * (C.dmgMult ?? 1);
      // FIX Fase 5: origem do cano passada explicitamente (sem ela, dir.tx - undefined
      // = NaN — os projéteis dos bots nasciam NaN e nunca acertavam ninguém)
      const m = this.#muzzle(b);
      // Fase 31 — tiro pela JANELA: quando a LOS cruza um vão de vidro, o bot
      // dispara NA ALTURA DO OLHO (raio plano ~1,6 m) — única geometria que
      // cruza a parede DENTRO da banda do vão (peitoril 1,55 > focinho 1,42):
      // vidro intacto RACHA/ESTILHAÇA (bala consumida), destruído deixa a bala
      // seguir até o alvo (zona de cabeça — só a cabeça fica exposta acima do
      // peitoril). Tiros sem vão seguem no peito (canônico).
      const throughWindow = !!paneCross;
      // Reteste 09-12 — o erro de mira era aplicado nos eixos do MUNDO
      // (tx/ty/tz): a componente ao longo do eixo do tiro é erro morto (o
      // raio passa pelo ponto de mira de qualquer forma). O erro agora vive
      // no plano PERPENDICULAR ao tiro (base right/up) — mesma magnitude
      // nominal e MESMA distribuição efetiva: Monte Carlo mede P(acerto) a
      // 85 m = 0,31 antes e depois (o erro antigo já era efetivamente 1D).
      // É clareza de código, não mudança de dificuldade. Consome os mesmos
      // 3 draws de rng (o 3º é descartado) para não deslocar a stream
      // determinística das seeds.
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
      // Combate (paridade): tiro de bot EMITE 'shot' — som posicional por
      // audibleRange + muzzle flash no cliente (antes: bot offline era mudo).
      this.emit('shot', { owner: b.id, weapon: b.weapon, x: _ox, y: _oy, z: _oz, silenced: !!b.attachStats?.silenced, isBot: true });
      b.burst++;
      if (b.burst >= ((w.category === 'sniper' || w.category === 'shotgun') ? 1 : C.burstMin + Math.floor(this.rng.next() * (C.burstMax - C.burstMin + 1)))) {
        // F36 — shotgun: a SALVA inteira conta como 1 estouro (recarga da bomba)
        b.burst = 0; b.cooldown = C.burstCooldownMin + this.rng.next() * (C.burstCooldownMax - C.burstCooldownMin);
        if (this.rng.next() < C.reloadChance) b.reloadT = w.reload;
      } else b.cooldown = 1 / w.fireRate;
    }
  }

  #hasLos(a, b) {
    // Fase 31 — olho da LOS ACIMA do peitoril (1,6 > sill 1,55): ator DE PÉ
    // enxerga pelo vão da janela (a F24 cortou a parede e a F26 deixou o vidro
    // transparente p/ visão, mas o olho a 1,5 ainda batia na parede SOB o vão).
    // Agachado (y baixo) segue escondido — o peitoril continua sendo cobertura.
    const ox = a.x, oy = a.y + 1.6, oz = a.z;
    let dx = b.x - ox, dy = (b.y + 1.6) - oy, dz = b.z - oz;
    const len = Math.hypot(dx, dy, dz); if (len < 0.01) return true;
    dx /= len; dy /= len; dz /= len;
    const minX = Math.min(ox, b.x), maxX = Math.max(ox, b.x);
    const minY = Math.min(oy, b.y + 1.6), maxY = Math.max(oy, b.y + 1.6);
    const minZ = Math.min(oz, b.z), maxZ = Math.max(oz, b.z);
    const colliders = this.physicsWorld.losSource === this.physicsWorld.colliders ? this.physicsWorld.losColliders : this.physicsWorld.colliders;
    for (const box of colliders) {
      if (box.noBlock || box.kind === 'window') continue;
      if (box.maxX < minX || box.minX > maxX || box.maxZ < minZ || box.minZ > maxZ || box.yMax < minY || box.yMin > maxY) continue;
      if (rayAabb(ox, oy, oz, dx, dy, dz, box, len) !== null) return false;
    }
    return true;
  }

  // Fase 25 — waypoint "do outro lado" de uma casca? (supressão de re-sorteio
  // enquanto a travessia pela porta não aconteceu)
  #doorSeparated(b, wp) {
    for (const d of this.doors) {
      if (d.destroyed) continue;
      if (footprintHas(d, b.x, b.z, -0.2) !== footprintHas(d, wp.x, wp.z, 0.4)) return true;
    }
    return false;
  }

  // Fase 25 — rota por porta em DUAS fases: longe da porta, mira o STANDOFF
  // (ponto 2,6m do vão, no lado do bot — corredor perpendicular à parede, evita
  // raspar nos cantos da casca); perto, mira o CRUZAMENTO (0,6m do vão no lado
  // do destino — o bot atravessa andando para o alvo). Histerese de 0,2m na
  // pegada evita oscilar na borda; porta mais próxima do bot vence.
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
    const sideB = footprintHas(best, b.x, b.z, -0.2) ? -1 : 1;  // −1: bot dentro
    if (!direct && bestD > APPROACH) {
      return { door: best, x: best.x + best.nx * APPROACH * sideB, z: best.z + best.nz * APPROACH * sideB };
    }
    const toward = footprintHas(best, tx, tz, 0.4) ? -1 : 1;    // destino dentro => cruza pra dentro
    return { door: best, x: best.x + best.nx * CROSS * toward, z: best.z + best.nz * CROSS * toward };
  }

  // ---------- combate ----------
  #muzzle(a) {
    const sin = Math.sin(a.yaw), cos = Math.cos(a.yaw);
    const fx = -sin, fz = -cos; // frente
    const rx = cos, rz = -sin;  // direita
    return { x: a.x + fx * 0.55 + rx * 0.22, y: a.y + 1.42 + Math.sin(a.pitch ?? 0) * 0.3, z: a.z + fz * 0.55 + rz * 0.22 };
  }
  #fire(a, w) {
    if (this.#combatLocked()) return false; // Task 53 — protocolo ZU: sem tiros no grace
    if (a.cooldown > 0 || a.reloadT > 0) return false;
    if (a.weapon === 'sucata') return this.#meleeSwing(a, w);
    const isPlayer = a.id === 'player';
    if (isPlayer ? a.ammoMag <= 0 : false) { this.emit('empty', { weapon: w.name }); this.#tryReload(a); return false; }
    if (isPlayer) a.ammoMag--;
    a.cooldown = 1 / w.fireRate;
    const st = a.attachStats ?? attachmentStats([]);   // Fase 30 — anexos
    const m = this.#muzzle(a);
    const cp = Math.cos(a.pitch ?? 0);
    const vdx = -Math.sin(a.yaw) * cp, vdy = Math.sin(a.pitch ?? 0), vdz = -Math.cos(a.yaw) * cp;
    // convergência: o projétil parte do cano em direção ao ponto visado pelo crosshair
    const conv = Math.min(w.range, 60);
    const ax = a.x + vdx * conv, ay = a.y + 1.55 + vdy * conv, az = a.z + vdz * conv;
    let dx = ax - m.x, dy = ay - m.y, dz = az - m.z;
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const accuracy = isPlayer ? (a.abilityAccuracyMultiplier ?? 1) : 1;
    const spread = isPlayer
      ? (w.spread * st.spreadMul / accuracy) * (a.ads ? 0.35 : 1) * (a.sprinting ? 1.8 : 1) * (a.moving ? 1.35 : 1) * (a.prone ? 0.6 : a.crouching ? 0.72 : 1)
      : 0;
    this.#spawnBullet(a, { dx, dy, dz, ox: m.x, oy: m.y, oz: m.z }, spread, w, isPlayer ? 1 : BOT_COMBAT.dmgScaleClose, st);
    this.emit('shot', { owner: a.id, weapon: a.weapon, x: m.x, y: m.y, z: m.z, silenced: !!st.silenced });
    return true;
  }
  #spawnBullet(a, dir, spread, w, dmgScale = 1, st = null) {
    let { dx, dy, dz, ox, oy, oz } = dir;
    if (dir.tx !== undefined) { // bot: mira a partir do cano no ponto alvo
      let tx = dir.tx - ox, ty = dir.ty - oy, tz = dir.tz - oz;
      const tl = Math.hypot(tx, ty, tz) || 1;
      dx = tx / tl; dy = ty / tl; dz = tz / tl;
    }
    // F36 — CHUMBO (SG-12): 1 gatilho = `pellets` projéteis, cada um com
    // dispersão PRÓPRIA (rng determinístico da seed) ao redor da direção-mãe —
    // cobre jogador E bots (bots somam o cone da categoria ao erro de mira).
    const pellets = Math.max(1, w.pellets ?? 1);
    for (let p = 0; p < pellets; p++) {
      let pdx = dx, pdy = dy, pdz = dz;
      if (spread > 0) {
        const r1 = (this.rng.next() - 0.5) * 2 * spread, r2 = (this.rng.next() - 0.5) * 2 * spread;
        const rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        pdx += rx * r1; pdz += rz * r1; pdy += r2;
      }
      if (pellets > 1) {
        // cone do chumbo: fração da dispersão da categoria por pellet
        const cone = (w.spread ?? 0.02) * 0.85;
        const c1 = (this.rng.next() - 0.5) * 2 * cone, c2 = (this.rng.next() - 0.5) * 2 * cone;
        const rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        pdx += rx * c1; pdz += rz * c1; pdy += c2;
      }
      const l = Math.hypot(pdx, pdy, pdz); pdx /= l; pdy /= l; pdz /= l;
      this.bullets.push({ id: this.nextBulletId++, x: ox, y: oy, z: oz, vx: pdx * w.bulletSpeed, vy: pdy * w.bulletSpeed, vz: pdz * w.bulletSpeed,
        owner: a.id, damage: w.damage * dmgScale, baseDamage: w.damage * dmgScale, distance: 0,
        gravity: (w.ballistic?.gravity ?? 0) * 9.81, drag: w.ballistic?.drag ?? 0,
        // Combate: teto DURO do envelope — a Mira 4x é precisão (ADS zoom),
        // não estende o alcance aprovado (pistola 30 m / fuzil 100 m).
        life: w.range / w.bulletSpeed, weapon: w.id });
    }
  }
  #aimDir(a, tx, ty, tz) {
    let dx = tx - a.x, dy = ty - (a.y + 1.55), dz = tz - a.z;
    const len = Math.hypot(dx, dy, dz) || 1; return { dx: dx / len, dy: dy / len, dz: dz / len };
  }
  #meleeSwing(a, w) {
    if (this.#combatLocked()) return false; // protocolo 15 s: sem corpo-a-corpo
    if (a.cooldown > 0) return false;
    a.cooldown = 1 / w.fireRate;
    this.emit('meleeSwing', { owner: a.id, weapon: a.weapon, x: a.x, y: (a.y ?? 0) + 1.4, z: a.z });
    const reach = w.range || 2.4;
    let hitFlesh = false;
    for (const b of this.bots) {
      if (!b.alive) continue;
      if (dist2d(a.x, a.z, b.x, b.z) < reach && Math.abs(a.y - b.y) < 2) {
        const facing = Math.atan2(-Math.sin(a.yaw), -Math.cos(a.yaw));
        const ang = Math.atan2(b.z - a.z, b.x - a.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - facing), Math.cos(ang - facing)));
        if (diff < 1.2) {
          const meleeDmg = this.#damageBot(b, w.damage, a.id, false, 'melee');
          // Fase 28 — evento 'melee' com o CONTRATO do número de dano: o
          // atacante vê o número flutuante na mesma gramática do hit de bala.
          this.emit('melee', {
            target: b.id, x: b.x, y: (b.y ?? 0) + 1, z: b.z,
            victim: b.id, owner: a.id,
            damage: Math.max(1, Math.round(meleeDmg || w.damage)), head: false, zone: 'body',
          });
          hitFlesh = true; break;
        }
      }
    }
    // Fase 25 — melee arrebenta PORTA (a pá/cano é a ferramenta clássica de
    // entrada silenciosa: sem o estrondo de tiro nem o custo de granada).
    // Ângulo de frente REAL (atan2(fz, fx)) — não usa a convenção trocada do
    // ramo de bots acima (paridade legada preservada lá).
    // HOTFIX pós-merge #185: o bloco antigo lia `d.active`/`d.hw`/`d.hd` —
    // campos que não existem nas folhas (doorways) — e o melee NUNCA mais
    // machucava porta. AABB canônica via doorBoxCollider + rota #damageDoor
    // (doorDown + física sincronizada no mesmo caminho das balas/explosão).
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
          // caminho CANÔNICO de dano: #damageDoor flipa destroyed, emite
          // doorDown e re-sincroniza o mundo físico (hp direto vaza estado)
          this.#damageDoor(d, w.damage * doorMeleeMultFor(d.kind), a.id);
          this.emit('doorHit', { id: d.id, x: d.x, z: d.z });
          break;
        }
      }
    }
    // Fase 26 — melee ESTILHAÇA vidro no 1º golpe (a coturnada/cano na janela
    // é a entrada silenciosa clássica). Mesma gramática da porta: facing real
    // + alcance no AABB do painel íntegro + caminho canônico #damageWindow.
    if (!hitFlesh) {
      const forwardAng2 = Math.atan2(-Math.cos(a.yaw), -Math.sin(a.yaw));
      for (const pane of this.windows) {
        const box = windowBoxCollider(pane);
        if (!box) continue; // já estilhaçado
        const cx = clamp(a.x, box.minX, box.maxX), cz = clamp(a.z, box.minZ, box.maxZ);
        if (Math.hypot(a.x - cx, a.z - cz) > reach) continue;
        // banda vertical: ator alcança o vidro (pés no chão, braço até ~2,2 m)
        if (box.yMin > a.y + 2.2 || box.yMax < a.y + .4) continue;
        const ang = Math.atan2(pane.z - a.z, pane.x - a.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - forwardAng2), Math.cos(ang - forwardAng2)));
        if (diff < 1.25) {
          // caminho CANÔNICO de dano: #damageWindow flipa destroyed, emite
          // windowDown e re-sincroniza o mundo físico (mult 4× estilhaça no 1º)
          this.#damageWindow(pane, w.damage * WINDOW.meleeMult, a.id);
          this.emit('windowHit', { id: pane.id, x: pane.x, z: pane.z, y: pane.y0 });
          break;
        }
      }
    }
    this.emit('swing', { owner: a.id });
    return true;
  }
  #stepBullets(dt) {
    const p = this.player;
    for (const b of this.bullets) {
      b.life -= dt;
      const ox = b.x, oy = b.y, oz = b.z;
      const drag = Math.max(0, 1 - (b.drag ?? 0) * dt * 60);
      b.vy -= (b.gravity ?? 0) * dt;
      b.vx *= drag; b.vy *= drag; b.vz *= drag;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0) { b.life = 0; this.emit('impact', { x: b.x, y: 0.02, z: b.z, kind: 'ground' }); continue; }
      const len = Math.hypot(b.x - ox, b.y - oy, b.z - oz);
      b.distance = (b.distance ?? 0) + len;
      if (len <= 0) continue;
      const dx = (b.x - ox) / len, dy = (b.y - oy) / len, dz = (b.z - oz) / len;
      const segMinX = Math.min(ox, b.x), segMaxX = Math.max(ox, b.x);
      const segMinY = Math.min(oy, b.y), segMaxY = Math.max(oy, b.y);
      const segMinZ = Math.min(oz, b.z), segMaxZ = Math.max(oz, b.z);
      let hitT = Infinity, hitBox = null;
      for (const box of this.physicsWorld.colliders) {
        if (box.noBlock) continue;
        if (box.maxX < segMinX || box.minX > segMaxX || box.maxZ < segMinZ || box.minZ > segMaxZ || box.yMax < segMinY || box.yMin > segMaxY) continue;
        const t = rayAabb(ox, oy, oz, dx, dy, dz, box, len);
        if (t !== null && t < hitT) { hitT = t; hitBox = box; }
      }
      let charHit = null, charT = Infinity;
      if (b.owner !== 'player' && p.alive) {
        const h = rayCharacter(ox, oy, oz, dx, dy, dz, p, len);
        if (h && h.t < charT) { charT = h.t; charHit = { ref: p, head: h.head, zone: h.zone, isPlayer: true }; }
      }
      for (const bot of this.bots) {
        if (!bot.alive || bot.id === b.owner) continue;
        const h = rayCharacter(ox, oy, oz, dx, dy, dz, bot, len);
        if (h && h.t < charT) { charT = h.t; charHit = { ref: bot, head: h.head, zone: h.zone, isPlayer: false }; }
      }
      // Caça — interseção esférica com animais abatíveis (SSOT, mesma da sala)
      const animalHit = rayAnimalHit(this.gameAnimals, ox, oy, oz, dx, dy, dz, len);
      if (animalHit && animalHit.t < hitT && animalHit.t < charT) {
        b.life = 0;
        const dmg = bulletDamage(b.weapon, b.distance, 'body', { baseDamage: b.baseDamage ?? b.damage });
        this.#damageGameAnimal(animalHit.animal, dmg, b.owner);
        this.emit('impact', { x: animalHit.animal.x, y: 0.4, z: animalHit.animal.z, kind: 'animal' });
        continue;
      }
      if (charHit && charT < hitT) {
        b.life = 0;
        // Função única de dano (combat3d via bulletDamage): falloff com teto
        // duro + zona ×2,5/×1/×0,7. O colete (% só corpo) entra no funil
        // #hurtPlayer/#damageBot, que devolve o dano FINAL p/ o número.
        const zone = charHit.zone ?? (charHit.head ? 'head' : 'body');
        const dmg = bulletDamage(b.weapon, b.distance, zone, { baseDamage: b.baseDamage ?? b.damage });
        const kind = zone === 'head' ? 'headshot' : zone;
        const finalDmg = charHit.isPlayer
          ? this.#hurtPlayer(dmg, b.owner, kind)
          : this.#damageBot(charHit.ref, dmg, b.owner, charHit.head, kind);
        // Fase 27 — `owner` identifica o atirador (números de dano/hitmarker
        // só para acertos PRÓPRIOS; bot×bot deixa de vazar no marker).
        this.emit('hit', { x: ox + dx * charT, y: oy + dy * charT, z: oz + dz * charT, victim: charHit.ref.id, head: charHit.head, zone, damage: Math.round(finalDmg ?? dmg), owner: b.owner });
        continue;
      }
      if (hitT < len) {
        // Fase 26 — vidro ANTES do consumo da bala: íntegro, a bala PARA nele
        // (racha); ao estilhaçar, a MESMA bala SEGUE com dano cheio (life não
        // é zerada) — vidro não segura projétil, estilo Free Fire.
        if (hitBox?.windowId) {
          const pane = this.windows.find(w => w.id === hitBox.windowId);
          if (pane && !pane.destroyed) {
            this.#damageWindow(pane, b.damage, b.owner);
            this.emit('impact', { x: ox + dx * hitT, y: oy + dy * hitT, z: oz + dz * hitT, kind: 'glass' });
            if (!pane.destroyed) b.life = 0;   // rachou: bala consumida no vidro
            continue;                           // estilhaçou: bala segue em voo
          }
        }
        b.life = 0;
        // Fase 4 — balas desgastam Gloo Walls (cobertura destrutível)
        if (hitBox?.wallId) {
          const w = this.walls.find(wl => wl.id === hitBox.wallId && wl.active);
          if (w) w.hp -= b.damage;
        }
        // Fase 25 — balas desgastam a FOLHA da porta (madeira estilhaça;
        // metal amassa — kind do impacto diferencia o FX: lascas vs faíscas)
        let impactKind = hitBox?.wallId ? 'gloo' : 'wall';
        if (hitBox?.doorId) {
          const d = this.doors.find(dd => dd.id === hitBox.doorId);
          if (d) { this.#damageDoor(d, b.damage, b.owner); impactKind = doorMaterialOf(d.kind) === 'metal' ? 'metal' : 'wood'; }
        }
        this.emit('impact', { x: ox + dx * hitT, y: oy + dy * hitT, z: oz + dz * hitT, kind: impactKind });
      }
    }
    this.bullets = this.bullets.filter(b => b.life > 0);
  }
  #stepAcidRain(dt) {
    this.acidTimer += dt;
    if (this.acidTimer < 10) return;
    const pulses = Math.floor(this.acidTimer / 10);
    this.acidTimer -= pulses * 10;
    for (let i = 0; i < pulses; i++) {
      // Chuva ácida só na ÁREA DE RISCO (veredito Lucas 2026-12-14): fora
      // da Safe Zone. Dentro do círculo não chove — nem dano, nem evento
      // p/ quem está seguro. A bordo do trem, imune (mesma regra do ring).
      const inRisk = (a) => a.alive && !a.trainOnboard
        && dist2d(a.x, a.z, this.ring.x, this.ring.z) > this.ring.radius;
      let hit = 0;
      if (inRisk(this.player)) { this.#hurtPlayer(1, null, 'acid'); hit++; }
      for (const bot of this.bots) if (inRisk(bot)) { this.#damageBot(bot, 1, null, false, 'acid'); hit++; }
      if (hit) this.emit('acidRain', { damage: 1, intervalSeconds: 10, exposed: hit });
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
        this.emit('tsunamiStart', { durationSeconds: hazard.durationSeconds, submergeBelowY: hazard.submergeBelowY });
      }
    }
    if (!this.tsunamiActive) return;
    if (this.player.alive && this.player.y < hazard.submergeBelowY) this.#hurtPlayer(hazard.damagePerSecond * dt, null, 'tsunami');
    for (const bot of this.bots) if (bot.alive && bot.y < hazard.submergeBelowY) this.#damageBot(bot, hazard.damagePerSecond * dt, null, false, 'tsunami');
    this.tsunamiRemaining -= dt;
    if (this.tsunamiRemaining <= 0) {
      this.tsunamiRemaining = 0;
      this.tsunamiActive = false;
      this.emit('tsunamiEnd', {});
    }
  }
  // Fase 42 — "Emboscada Verde" (README W2): a neblina com esporos tóxicos desce
  // como um teto que sobe até sporeTopY — quem fica no baixo é punido pelo atraso.
  #stepSporeFog(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.sporeActive) {
      this.sporeTimer += dt;
      if (this.sporeTimer >= hazard.intervalSeconds) {
        this.sporeTimer -= hazard.intervalSeconds;
        this.sporeRemaining = hazard.durationSeconds;
        this.sporeActive = true;
        this.emit('sporeFogStart', { durationSeconds: hazard.durationSeconds, sporeTopY: hazard.sporeTopY });
      }
    }
    if (!this.sporeActive) return;
    if (this.player.alive && this.player.y < hazard.sporeTopY) this.#hurtPlayer(hazard.damagePerSecond * dt, null, 'spore');
    for (const bot of this.bots) if (bot.alive && bot.y < hazard.sporeTopY) this.#damageBot(bot, hazard.damagePerSecond * dt, null, false, 'spore');
    this.sporeRemaining -= dt;
    if (this.sporeRemaining <= 0) {
      this.sporeRemaining = 0;
      this.sporeActive = false;
      this.emit('sporeFogEnd', {});
    }
  }
  // Fase 42 — "Assassino Silencioso" (README W3): a fumaça tóxica inunda o terreno
  // baixo até smokeTopY — o anel fecha na Vila Sombria sob a fumaça.
  #stepToxicSmoke(dt) {
    const hazard = this.scenario.survival;
    if (!hazard) return;
    if (!this.smokeActive) {
      this.smokeTimer += dt;
      if (this.smokeTimer >= hazard.intervalSeconds) {
        this.smokeTimer -= hazard.intervalSeconds;
        this.smokeRemaining = hazard.durationSeconds;
        this.smokeActive = true;
        this.emit('toxicSmokeStart', { durationSeconds: hazard.durationSeconds, smokeTopY: hazard.smokeTopY });
      }
    }
    if (!this.smokeActive) return;
    if (this.player.alive && this.player.y < hazard.smokeTopY) this.#hurtPlayer(hazard.damagePerSecond * dt, null, 'smoke');
    for (const bot of this.bots) if (bot.alive && bot.y < hazard.smokeTopY) this.#damageBot(bot, hazard.damagePerSecond * dt, null, false, 'smoke');
    this.smokeRemaining -= dt;
    if (this.smokeRemaining <= 0) {
      this.smokeRemaining = 0;
      this.smokeActive = false;
      this.emit('toxicSmokeEnd', {});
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
        this.emit('gravityAnomalyStart', {
          durationSeconds: hazard.durationSeconds,
          gravityScale: hazard.gravityScale,
          anchorRadius: hazard.anchorRadius,
          anchors: hazard.anchors,
        });
      }
    }
    const actors = [this.player, ...this.bots];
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
      this.emit('gravityAnomalyEnd', {});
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
    if (actor.id === 'player') this.emit('shieldDrain', { amount, anchored: false, life: actor.life, armor: actor.armor });
    if (actor.life > 0) return;
    if (actor.id === 'player') {
      if (!actor.knocked) {
        knockActor(actor, actor.lastHitBy ?? null, 'quantum');
        this.emit('knocked', { by: null, kind: 'quantum', knockT: actor.knockT });
      } else {
        actor.life = 0; // dano contínuo não antecipa o prazo de recuperação
      }
      return;
    }
    // Bots sem DBNO de jogador continuam finalizados diretamente pela anomalia.
    this.#finalizeDeath(actor, null, 'quantum');
  }
  // Retorna o dano FINAL na vida (0 se bloqueado) p/ número de dano honesto.
  #damageBot(bot, dmg, ownerId, head, kind = 'flesh') {
    if (!bot.alive) return 0;
    // Task 53 — grace global do trem: NENHUM ataque entre operativos antes do
    // desbloqueio (último vagão + 15 s). Dano ambiental (ownerId null) segue canônico.
    if (ownerId && this.#combatLocked()) return 0;
    // Task 68 — A BORDO do trem: fora de alcance de ataques MESMO após o
    // desbloqueio global (vagões tardios chegam até 61 s; penalizar quem não
    // pode agir é armadilha, não mecânica — paridade 1:1 com room3d).
    if (bot.trainOnboard && ownerId) return 0;
    // Task 68 — ESCUDO DE POUSO ZU (15 s): quem pousou está protegido de ATAQUES
    // e da penalidade de estar FORA DA SAFE ZONE (ring) — 15 s para adentrá-la.
    // Dano ambiental do mundo (acid/tsunami/spore/smoke) segue canônico.
    if ((bot.zuShieldT ?? 0) > 0 && (ownerId || kind === 'ring')) return 0;
    // Combate: colete reduz % SÓ no corpo (L1 −25/L2 −40/L3 −55; cabeça e
    // membros sem proteção; capacete não reduz headshot nesta frente —
    // pendência registrada). Ambiental fura o colete. O absorvido desgasta
    // a durabilidade VD (armor) como feedback; proteção é o nível.
    if (kind === 'body' || kind === 'flesh' || kind === 'headshot' || kind === 'melee' || kind === 'explosion') {
      const v = applyGearProtection(dmg, bot.gear ?? {}, head ? 'head' : 'body');
      const soak = head ? { dmg: v.dmg, defenseLeft: bot.armor ?? 0 } : soakDefense(v.dmg, bot.armor ?? 0); // defesa antes da vitalidade; headshot fura o pool
      bot.armor = soak.defenseLeft;
      dmg = soak.dmg;
    }
    bot.life -= dmg;
    if (ownerId) bot.lastHitBy = ownerId;
    if (bot.life <= 0) {
      // Fase 7 — squads: primeiro dano letal NOCAUTEIA (finalização mata de vez)
      if (this.squad && !bot.knocked) {
        knockActor(bot, ownerId, head ? 'headshot' : kind);
        if (ownerId === 'player') {
          this.player.xp += this.#worldXp(head ? 60 : 40); this.player.krc += Math.round(5 * this.scenario.krcMultiplier);
          // Fase 27 — `victim` (id) ancora o popup de NOCAUTE no mesmo ponto do hit
          this.emit('botKnocked', { target: bot.name, victim: bot.id, head, xp: this.#worldXp(head ? 60 : 40), krc: Math.round(5 * this.scenario.krcMultiplier) });
        } else this.emit('botKnockFeed', { target: bot.name,
          // Hotfix spawn/altímetro — o feed rotulava TODA queda de bot
          // como "RING": o autor vinha como id (e main3d comparava com
          // 'player', que nunca batia). Agora o autor é o nome ('VOCÊ'
          // para o jogador; null quando é o mundo) e o kind viaja junto.
          by: this.bots.find((b) => b.id === ownerId)?.name ?? null, kind });
        return dmg;
      }
      bot.alive = false;
      bot.knocked = false;
      this.#dropDeathBox(bot); // Fase 28 — onde o operativo cai, o espólio fica
      if (ownerId === 'player') {
        const krc = Math.round(15 * this.scenario.krcMultiplier);
        this.player.kills++; this.player.xp += this.#worldXp(head ? 180 : 120); this.player.krc += krc;
        this.#creditMythic(this.player); // Fase 30 — abate evolui a skin mítica
        this.emit('kill', { target: bot.name, head, xp: this.#worldXp(head ? 180 : 120), krc });
      } else this.emit('botKill', { target: bot.name, kind,
        // Hotfix spawn/altímetro — abate bot-vs-bot era rotulado "RING"
        // no feed: o autor não chegava ao HUD. Agora o autor é o nome
        // do bot (null quando é o mundo) e o kind viaja junto.
        by: this.bots.find((b) => b.id === ownerId)?.name ?? null });
    }
    return dmg;
  }
  // Retorna o dano FINAL na vida (0 se bloqueado).
  #hurtPlayer(dmg, ownerId, kind) {
    const p = this.player;
    if (!p.alive) return 0;
    // Task 53 — grace global do trem (mesmo contrato do #damageBot)
    if (ownerId && this.#combatLocked()) return 0;
    // Task 68 — A BORDO: fora de alcance de ataques mesmo após o desbloqueio
    // (vagões tardios até 61 s — quem não pode agir não pode ser penalizado).
    if (p.trainOnboard && ownerId) return 0;
    // Task 68 — ESCUDO DE POUSO ZU (15 s): protegido de ataques E da penalidade
    // de estar fora da Safe Zone (ring) — tempo de adentrar a zona.
    if ((p.zuShieldT ?? 0) > 0 && (ownerId || kind === 'ring')) return 0;
    // Reteste 09-12 — a proteção de spawn só era consultada no ramo de bala:
    // a explosão (frag) ignorava os 30 s e o jogador tomava a frag cheia
    // (até 37 de dano/partida) sem atirador visível. Paridade com a bala.
    if (kind === 'explosion' && (this.spawnProtectT ?? 0) > 0) dmg *= SPAWN_PROTECTION.dmgMult;
    if (dmg > 0 && p.zexChannel) this.#cancelZexChannel(p, 'damage');
    const ability = getOperativeAbility(p.operativeId);
    if (kind === 'ring' && p.abilityState.activeTicks > 0 && ability.effect === 'ringResistance') {
      dmg *= 1 - ability.parameters.ringDamageReduction;
    } else if (kind !== 'ring' && p.abilityState.activeTicks > 0 && ability.effect === 'damageReduction') {
      dmg *= 1 - ability.parameters.damageReduction;
    }
    if (kind !== 'ring' && p.temporaryArmor > 0) {
      const soak = Math.min(p.temporaryArmor, dmg);
      p.temporaryArmor -= soak; dmg -= soak;
    }
    // Combate: colete % só no corpo (bala no corpo/melee/explosão); cabeça,
    // membros, ring e mantos ambientais (ácido/tsunami/esporos/fumaça/Zu)
    // furam o colete — valores ambientais exatos pinados em teste seguem.
    if (kind === 'body' || kind === 'headshot' || kind === 'melee' || kind === 'explosion') {
      const v = applyGearProtection(dmg, packbagDefenseEffectiveGear(p.gear ?? {}, p.defenseLevels ?? null), kind === 'headshot' ? 'head' : 'body');
      const soak = kind === 'headshot' ? { dmg: v.dmg, defenseLeft: p.armor ?? 0 } : soakDefense(v.dmg, p.armor ?? 0); // defesa antes da vitalidade (Lucas 2026-12-28); headshot fura o pool
      p.armor = soak.defenseLeft;
      dmg = soak.dmg;
    }
    // Reteste 09-12 — o assassino só era ancorado no golpe do nocaute
    // (knockActor): quem feria o jogador sem nocautear e depois o ring ou o
    // mundo dava o golpe final morria "sem assassino" (by: null). Paridade
    // com #damageBot e com a sala (room3d.js): todo dano de bot ancora o autor.
    if (ownerId) p.lastHitBy = ownerId;
    p.life -= dmg;
    this.emit('hurt', { amount: dmg, from: ownerId, kind, life: Math.max(0, p.life) });
    if (p.life <= 0) {
      // Protocolo DBNO: todo jogador mantém a janela fixa mesmo sob dano contínuo.
      if (!p.knocked) {
        knockActor(p, ownerId, kind);
        this.emit('knocked', { by: ownerId, kind, knockT: p.knockT });
        return dmg;
      }
      p.life = 0;
    }
    return dmg;
  }
  // Fase 7 — morte final (sangramento no DBNO)
  #finalizeDeath(a, ownerId, kind) {
    if (a.zexChannel) this.#cancelZexChannel(a, 'death');
    a.life = 0;
    a.alive = false;
    a.knocked = false;
    a.knockT = 0;
    a.reviveProgress = 0;
    this.#dropDeathBox(a); // Fase 28 — espólios na posição da morte
    if (a.id === 'player') {
      const placement = [this.player, ...this.bots].filter((x) => x.alive).length + 1;
      this.placement = placement; // matchEnd (spectate) preserva a posição da eliminação
      this.emit('eliminated', { kills: a.kills, by: a.lastHitBy ?? null, placement });
    } else {
      const killerId = ownerId ?? a.lastHitBy ?? null;
      if (killerId === 'player') {
        const krc = Math.round(15 * this.scenario.krcMultiplier);
        this.player.kills++; this.player.xp += this.#worldXp(120); this.player.krc += krc;
        this.#creditMythic(this.player); // Fase 30 — finalização também evolui
        this.emit('kill', { target: a.name, head: false, xp: this.#worldXp(120), krc, finish: true });
      } else this.emit('botKill', { target: a.name, kind });
    }
  }

  // ---------- Fase 28 — caixa de morte + airdrop de suprimento ----------
  // Onde um operativo morre, fica a CAIXA DE MORTE: um item de loot em
  // 'this.loot' (contrato existente de #interact/#pickup — zero código novo
  // de coleta) cujo bundle carrega a arma do caído + munição + consumíveis
  // + o gear em níveis. O visual (farol de time) é renderizado pelo main3d
  // a partir do evento 'deathBox'. Determinístico pela seed + posição.
  #dropDeathBox(a) {
    const bundle = deathBoxContents(this.rng, {
      weapon: a.weapon, weaponSkin: a.weaponSkin, attachments: a.weaponAttachments ?? [],
      attachmentRarities: a.attachmentRarities ?? [],
      ammoId: WEAPONS3D[a.weapon]?.ammo ?? '9MM',
      ammoReserve: a.id === 'player' ? (a.inventory.ammo[WEAPONS3D[a.weapon]?.ammo] || 0) : 40,
      medkit: a.inventory?.medkit ?? 0, frag: a.inventory?.frag ?? 0, gloo: a.inventory?.gloo ?? 0,
      gear: a.gear ?? {},
    });
    const id = `deathbox-${this.loot.length}`;
    this.loot.push({ id, kind: 'deathBox', x: a.x, y: (a.y ?? 0) + 0.35, z: a.z, active: true,
      bundle, victimName: a.name, accent: a.id === 'player' ? '#ffb52e' : '#ff4633',
      seed: (this.seedHash ^ Math.round(a.x * 131.7 + a.z * 57.31)) >>> 0 });
    this.emit('deathBox', { id, x: a.x, y: 0.35, z: a.z, victim: a.name, accent: a.id === 'player' ? '#ffb52e' : '#ff4633', seed: (this.seedHash ^ Math.round(a.x * 131.7 + a.z * 57.31)) >>> 0 });
  }
  #spawnSupplyDrop(ev) {
    // caixa blindada desce no raio do ring; vira item de loot no pouso
    const id = `supplydrop-${this.loot.length}`;
    this.supplyDropItem = { id, kind: 'supplyDrop', x: ev.x, y: 0.35, z: ev.z, active: true, landedT: 0 };
    this.loot.push(this.supplyDropItem);
    this.emit('supplyDrop', { ...ev, y: 0.35 });
  }
  #grantBundle(a, bundle) {
    // aplica cada drop pelo MESMO caminho de #pickup (arma só troca se for
    // upgrade de dano — herança sem rebaixar o loadout do sobrevivente)
    for (const drop of bundle) {
      if (drop.kind === 'weapon') {
        const cur = WEAPONS3D[a.weapon], nxt = WEAPONS3D[drop.id];
        if (nxt && (!cur || nxt.damage > cur.damage)) this.#pickup(a, { ...drop, name: nxt.name });
      } else this.#pickup(a, drop);
    }
  }

  // ---------- inventário ----------
  #tryReload(a) {
    const w = WEAPONS3D[a.weapon];
    if (!w || w.ammo === 'none' || a.reloadT > 0) return;
    const reserve = a.id === 'player' ? (a.inventory.ammo[w.ammo] || 0) : 999;
    if (reserve <= 0 || a.ammoMag >= this.#magCap(a, w)) return;
    a.reloadT = w.reload;
    if (a.id === 'player') this.emit('reload', { weapon: w.name });
  }
  #finishReload(a) {
    const w = WEAPONS3D[a.weapon];
    if (a.id === 'player') {
      const reserve = a.inventory.ammo[w.ammo] || 0;
      const need = Math.min(this.#magCap(a, w) - a.ammoMag, reserve);
      a.ammoMag += need; a.inventory.ammo[w.ammo] = reserve - need;
      this.emit('reloaded', { weapon: w.name, mag: a.ammoMag });
    } else a.ammoMag = this.#magCap(a, w);
  }
  #useMedkit(a) {
    if ((a.inventory.medkit ?? 0) <= 0) return;
    const target = a.knocked ? a : (reviveTargetFor(a, [this.player, ...this.bots]) ?? a);
    if (!target.knocked && target.life >= 100) return;
    a.inventory.medkit--;
    if (target.knocked) {
      target.knocked = false;
      target.knockT = 0;
      target.reviveProgress = 0;
      target.lastReviveTick = -1;
      target.life = 30;
      // Fase 3 — janela de recuperação: quem se levanta do nocaute com 30 VL
      // era derrubado de novo no mesmo instante pelo mesmo bot — o overlay
      // "NOCAUTEADO" parecia nunca limpar. Reusa a proteção do pós-pouso
      // (botTargetModifiers: erro ×1.6, dano ×0.55 por 1,5 s) para o
      // revivido respirar e rastejar até a cobertura.
      target.landGraceT = DROP_ENGAGEMENT.landingGraceSeconds;
      this.emit('revived', {
        by: a.name ?? a.id, target: target.id, targetName: target.name ?? target.id,
        life: target.life, isSelf: target === a, item: 'medkit',
      });
    } else target.life = Math.min(100, target.life + Math.round(packbagMedicineHeal('kit', 100) * hungerRecoveryMul(target.hunger))); // Primeiros Socorros: 100% (50% se fome <= 50%)
    this.emit('medkit', { life: a.life, targetId: target.id, targetLife: target.life, isSelf: target === a });
  }
  /** Consome 1 ration / carne do inventário (input.eat). */
  #useFood(a) {
    const result = eatFood(a, { infinite: a.id === 'player' });
    if (!result.ok) return;
    this.emit('eat', { hunger: result.hunger, restored: result.restored, food: a.inventory.food ?? 0 });
  }
  /** Consome 1 cantil / água de Safe Pack (input.drink). */
  #useWater(a) {
    const result = drinkWater(a, { infinite: a.id === 'player' });
    if (!result.ok) return;
    this.emit('drink', { thirst: result.thirst, restored: result.restored, water: a.inventory.water ?? 0 });
  }
  // ---------- Fase 32 — economia de sobrevivência dos bots ----------
  // Coleta por proximidade, cura fora de combate e utilitários no engajamento.
  // MESMOS números e ordem nas duas trilhas (sim offline / MatchRoom3D) —
  // números em BOT_SURVIVAL; o que vale a pena é decisão de #botWantsItem.
  #botWantsItem(b, it) {
    switch (it.kind) {
      case 'weapon': {
        // Fase 32 — contrato weaponId || id (loot interior preserva catálogo)
        // F36 — dano de REFERÊNCIA com chumbo (SG-12: 16×7 = 112 ponto-cego):
        // sem o pellet, a escopeta nunca seria "upgrade" para o bot (13 < 22).
        const cur = WEAPONS3D[b.weapon], nxt = WEAPONS3D[it.weaponId || it.id];
        const ref = (x) => (x ? x.damage * (x.pellets ?? 1) : 0);
        return !!nxt && (!cur || ref(nxt) > ref(cur)); // anti-rebaixamento (regra do #grantBundle)
      }
      case 'deathBox': case 'supplyDrop': return true;     // o prêmio — sempre
      case 'attachment': return (b.attachmentBag?.length ?? 0) < 4;
      case 'consumable': return (b.inventory.medkit ?? 0) < 5;
      case 'armor': return b.armor < 100;
      case 'helmet': return (b.gear.helmet ?? 0) < GEAR_LIMITS.helmet;
      case 'vest': return (b.gear.vest ?? 0) < GEAR_LIMITS.vest;
      case 'pack': return (b.gear.pack ?? 0) < GEAR_LIMITS.pack;
      case 'frag': return (b.inventory.frag ?? 0) < FRAG.cap;
      case 'gloo': return (b.inventory.gloo ?? 0) < GLOO.cap;
      default: return false; // ammo (reserva infinita), resource — bots não carregam
    }
  }
  // interesse de LOOT: item ativo mais próximo que VALE a pena, na banda
  // vertical do #interact. NÃO consome — a coleta acontece por proximidade.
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
  // ações no step: decrementa respiros, coleta por proximidade, cura SEM
  // inimigo à vista (cura sob fogo é para o jogador), frag/gloo no engage.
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
    // CURA: ferido e SEM alvo visível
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

  // Fase 25 — interação CONTEXTUAL (estilo Free Fire): E escolhe o ALVO MAIS
  // PRÓXIMO entre loot/terminal/porta — colado na folha, a porta domina;
  // latch p/ abrir/fechar por TOQUE (segurar não fica alternando)
  #interact(a) {
    if (a.zexChannel) return;
    const item = this.loot.find(i => i.active && dist2d(i.x, i.z, a.x, a.z) < 2.6 && Math.abs(i.y - a.y) < 2.2);
    const itemD = item ? dist2d(item.x, item.z, a.x, a.z) : Infinity;
    const t = this.terminals.find(t => t.active && dist2d(t.x, t.z, a.x, a.z) < 3.4);
    const tD = t ? dist2d(t.x, t.z, a.x, a.z) : Infinity;
    let door = null, doorD = Infinity;
    for (const d of this.doors) {
      if (d.destroyed) continue;
      const dd = dist2d(d.x, d.z, a.x, a.z);
      if (dd < DOOR.interactRange && dd < doorD && Math.abs(a.y - d.yMin) < 3.2) { door = d; doorD = dd; }
    }
    if (door && doorD <= itemD && doorD <= tD) {
      if (a.interactLatch) return;            // E seguro: um toggle por toque
      a.interactLatch = true;
      this.#toggleDoor(door, a.id);
      return;
    }
    if (item && itemD <= tD) { item.active = false; this.#pickup(a, item); return; }
    if (t) this.#startZexChannel(a, t);
  }

  // Fase 25 — toggle autoritativo da folha (jogador E ou IA de bot)
  #toggleDoor(d, ownerId) {
    if (d.destroyed || (d.cooldown ?? 0) > 0) return false;
    d.open = !d.open;
    d.cooldown = DOOR.toggleCooldown;
    this.emit('doorToggle', { id: d.id, open: d.open, x: d.x, z: d.z, y: d.yMin, kind: d.kind, owner: ownerId });
    this.syncPhysicsWorld();
    return true;
  }
  #damageDoor(d, dmg, ownerId) {
    if (ownerId && this.#combatLocked()) return; // protocolo 15 s
    if (d.destroyed) return;
    d.hp -= dmg;
    if (d.hp <= 0) {
      d.destroyed = true; d.open = false;
      this.emit('doorDown', { id: d.id, x: d.x, z: d.z, y: d.yMin, kind: d.kind, owner: ownerId ?? null });
      this.syncPhysicsWorld();
    }
  }
  // Fase 26 — destruição do painel de vidro (caminho canônico: flipa
  // destroyed, emite windowDown e re-sincroniza o mundo físico)
  #damageWindow(w, dmg, ownerId) {
    if (ownerId && this.#combatLocked()) return; // protocolo 15 s
    if (w.destroyed) return;
    w.hp -= dmg;
    if (w.hp <= 0) {
      w.destroyed = true;
      this.emit('windowDown', { id: w.id, x: w.x, z: w.z, y: w.y0, kind: w.kind, owner: ownerId ?? null });
      this.syncPhysicsWorld();
    }
  }
  #pickup(a, item) {
    // F33 — contrato de ids: a INSTÂNCIA carrega id canônico loot-*; a
    // referência de catálogo vive em weaponId/ammoId/resourceId/attachmentId.
    // O fallback `|| item.id` mantém bundles crus (deathBox/supplyDrop) e loot
    // sintético de testes (id = catálogo) funcionando pelo MESMO caminho.
    if (item.kind === 'weapon') {
      const id = item.weaponId || item.id, w = WEAPONS3D[id] || WEAPONS3D.g19;
      // F33 — contrato de ids: a INSTÂNCIA carrega id canônico loot-*; a
      // referência de catálogo vive em weaponId (fallback || item.id mantém
      // bundles crus e loot sintético de testes no MESMO caminho).
      // Fase 30 — anexos da arma TROCADA vão para o bolso (nada se perde);
      // Fase 32 — a raridade de cada anexo viaja em paralelo (gasto→dourado)
      if (a.weaponAttachments?.length) {
        for (let i = 0; i < a.weaponAttachments.length; i++) {
          if (a.attachmentBag.length < 4) {
            a.attachmentBag.push(a.weaponAttachments[i]);
            (a.attachmentBagRarities ??= []).push(a.attachmentRarities?.[i] ?? 'INCOMUM');
          }
        }
      }
      a.slots[a.activeSlot] = id; a.weapon = id;
      a.weaponSkin = item.rarity ?? null; // Fase 7 — skin por raridade do loot
      // Fase 30/31 — anexos de série acompanham QUALQUER arma com sockets.
      // Fase 32 — cada anexo de série HERDA a raridade da arma (kit de arma
      // MÍTICA nasce dourado); caixa de morte preserva as raridades originais.
      a.weaponAttachments = Array.isArray(item.attachments) ? [...item.attachments] : [];
      a.attachmentRarities = (Array.isArray(item.attachmentRarities) && item.attachmentRarities.length === a.weaponAttachments.length)
        ? [...item.attachmentRarities]
        : a.weaponAttachments.map(() => item.rarity ?? 'INCOMUM');
      a.mythicKills = 0;
      // Fase 32 — skin mítica evolutiva em TODO o arsenal com sockets
      a.mythicStage = item.rarity === 'MITICA' && mythicSkinFor(id) ? 1 : 0;
      this.#installBagAttachments(a);    // bolso preenche sockets livres
      this.#recalcAttachStats(a);
      a.ammoMag = Math.min(this.#magCap(a, w), a.inventory.ammo[w.ammo] || 0);
      if (a.inventory.ammo[w.ammo] > 0) a.inventory.ammo[w.ammo] -= a.ammoMag;
      a.reloadT = 0;
      this.emit('loot', { item: item.name || id, rarity: item.rarity, kind: 'weapon', attachments: [...a.weaponAttachments] });
    } else if (item.kind === 'attachment') {
      // Fase 30/31 — anexo avulso: instala no socket livre da arma em mão
      // (qualquer arma com sockets e compatível) ou vai para o bolso (máx 4)
      const att = ATTACHMENTS[item.attachmentId || item.id] ? (item.attachmentId || item.id) : null;   // ref = id do catálogo
      const sockCap = weaponSockets(a.weapon).length;
      // Fase 32 — anexo avulso nasce com raridade própria (loot rolou a tier)
      const attRarity = attachmentRarityFor(item.rarity ?? null);
      if (att && sockCap > 0 && this.#weaponTakes(a, att) && !a.weaponAttachments.includes(att) && a.weaponAttachments.length < sockCap) {
        a.weaponAttachments.push(att);
        (a.attachmentRarities ??= []).push(attRarity);
      } else if (att && a.attachmentBag.length < 4) {
        a.attachmentBag.push(att);
        (a.attachmentBagRarities ??= []).push(attRarity);
      }
      this.#installBagAttachments(a);
      this.#recalcAttachStats(a);
      this.emit('loot', { item: item.name ?? att ?? 'Anexo', kind: 'attachment', installed: a.weaponAttachments.length, pocket: a.attachmentBag.length });
    } else if (item.kind === 'ammo') {
      const ammoId = item.ammoId || item.id;
      const cap = AMMO_CAP[ammoId] || 100;
      a.inventory.ammo[ammoId] = Math.min(cap, (a.inventory.ammo[ammoId] || 0) + item.amount);
      this.emit('loot', { item: `${item.amount}× ${ammoId}`, kind: 'ammo' });
    } else if (item.kind === 'consumable') {
      const id = item.consumableId || item.id_consumable || item.id || 'medkit';
      if (id === 'food' || id === 'ration' || id === 'meat') {
        const added = pickupFood(a, item.amount ?? 1);
        if (added > 0) this.emit('loot', { item: item.name || 'Ração', kind: 'consumable', food: a.inventory.food });
      } else if (id === 'water' || id === 'canteen') {
        const added = pickupWater(a, item.amount ?? 1);
        if (added > 0) this.emit('loot', { item: 'Água', kind: 'consumable', water: a.inventory.water });
      } else {
        a.inventory.medkit = Math.min(5, (a.inventory.medkit || 0) + 1);
        this.emit('loot', { item: 'Kit Médico', kind: 'consumable' });
      }
    } else if (item.kind === 'armor') {
      a.armor = Math.min(100, a.armor + (item.amount || 18));
      // Combate: placa cerâmica repara a durabilidade VD e pode subir o nível do colete (silhueta + %)
      const lv = gearFromArmor(a.armor);
      if (lv > (a.gear.vest ?? 0)) { a.gear.vest = lv; this.emit('gear', { kind: 'vest', level: lv, name: GEAR_NAMES.vest[lv] }); }
      this.emit('loot', { item: 'Placa Cerâmica', kind: 'armor' });
    } else if (item.kind === 'helmet' || item.kind === 'vest' || item.kind === 'pack') {
      // Fase 28 — equipamento por NÍVEL (capacete 1-3 / colete 1-4 / mochila 1-3):
      // sobe o nível (nunca desce), concede durabilidade VD e vira silhueta.
      // Combate: colete L1/L2/L3 = −25/−40/−55% no corpo (Nv4 = teto L3);
      // capacete é silhueta nesta frente (não reduz headshot — pendência).
      const lv = Math.max(1, Math.min(GEAR_LIMITS[item.kind], item.level || 1));
      const prev = a.gear[item.kind] ?? 0;
      a.gear[item.kind] = Math.max(prev, lv);
      const bonus = GEAR_ARMOR_BONUS[item.kind]?.[a.gear[item.kind]] ?? 0;
      const gained = Math.max(0, bonus - (GEAR_ARMOR_BONUS[item.kind]?.[prev] ?? 0));
      if (gained > 0) a.armor = Math.min(100, a.armor + gained);
      this.emit('gear', { kind: item.kind, level: a.gear[item.kind], name: GEAR_NAMES[item.kind][a.gear[item.kind]] });
      this.emit('loot', { item: GEAR_NAMES[item.kind][a.gear[item.kind]], kind: item.kind });
    } else if (item.kind === 'deathBox') {
      // Fase 28 — caixa de morte: herda o arsenal do caído (bundle).
      this.#grantBundle(a, item.bundle ?? []);
      this.emit('loot', { item: `Espólios de ${item.victimName ?? 'operativo'}`, kind: 'deathBox' });
    } else if (item.kind === 'supplyDrop') {
      // Safe Pack (ração humana + água + medkit) + airdrop lendário
      const safePack = [
        { kind: 'consumable', id: 'food', amount: SAFE_PACK.food },
        { kind: 'consumable', id: 'water', amount: SAFE_PACK.water },
        { kind: 'consumable', id: 'medkit', amount: SAFE_PACK.medkit },
      ];
      this.#grantBundle(a, safePack);
      const drops = rollLoot(this.rng, 'supplyDrop', 3);
      // Fase 30 — assinatura do airdrop: a AR-47 vermelha desce COMPLETA
      for (const d of drops) if (d.kind === 'weapon' && d.id === 'ar47') d.attachments = ['mira4x', 'silenciador', 'magestendida', 'gripvertical'];
      this.#grantBundle(a, drops);
      this.emit('loot', { item: `${SAFE_PACK.label} + Airdrop`, kind: 'supplyDrop', food: SAFE_PACK.food, water: SAFE_PACK.water });
    } else if (item.kind === 'resource') {
      const resId = item.resourceId || item.id;
      a.inventory[resId] = (a.inventory[resId] || 0) + (item.amount || 1);
      this.emit('loot', { item: resId, kind: 'resource' });
    } else if (item.kind === 'frag') {
      a.inventory.frag = Math.min(FRAG.cap, (a.inventory.frag || 0) + 1);
      this.emit('loot', { item: 'Granada FRAG', kind: 'frag' });
    } else if (item.kind === 'gloo') {
      a.inventory.gloo = Math.min(GLOO.cap, (a.inventory.gloo || 0) + 1);
      this.emit('loot', { item: 'Gloo Wall', kind: 'gloo' });
    }
  }
  // Packbag (Lucas 2026-12-25): tocar numa arma da PackBack/faca do
  // coldre EQUIPA de verdade — entra no slot livre/inativo e vira a arma
  // ativa (HUD/munição leem player.weapon/ammoMag, sincronizam sozinhos).
  // Arma do QG sem reserva ganha 2 carregadores uma vez por partida.
  // Loadout do QG consumido na partida (Lucas fulltime 2026-12-25):
  // PackBack salva vira slots reais ao nascer — pistola 1, arma longa 2,
  // faca do coldre 3, segunda arma longa 4. Consumíveis somam inventário.
  applyPackbagLoadout(items = [], opts = {}) {
    const a = this.player; if (!a) return false;
    const map = { pistola: 'g19', rifle: 'm4', escopeta: 'shotgun' };
    const inv = { granada: 'frag', mina: 'mine' }; // só explosivos dos espaços
    a.slots = { 1: 'g19', 3: 'faca', 5: 'kravmaga' }; a.packbagGranted = {};
    for (const [key, qty] of Object.entries(a.packbagConsumables ?? {})) {
      a.inventory[key] = Math.max(0, (a.inventory[key] || 0) - qty);
    }
    a.packbagConsumables = {};
    let longSlot = 2;
    for (const entry of Array.isArray(items) ? items : []) {
      if (!packbagOccupiesSpace(entry?.id)) continue; // constante não ocupa nem duplica
      const qty = Math.max(1, Math.min(99, Math.floor(Number(entry?.qty) || 1)));
      if (map[entry.id] && entry.id !== 'pistola') { a.slots[longSlot] = map[entry.id]; longSlot = 4; }
      if (inv[entry.id]) {
        a.inventory[inv[entry.id]] = (a.inventory[inv[entry.id]] || 0) + qty;
        a.packbagConsumables[inv[entry.id]] = (a.packbagConsumables[inv[entry.id]] || 0) + qty;
      }
      const wid = map[entry.id]; const w = wid && WEAPONS3D[wid];
      if (w && w.ammo !== 'none') a.packbagGranted[wid] = true;
    }
    // Constantes (Lucas 2026-12-27): 3 kits de medicamentos iniciais
    // (Primeiros Socorros 100%, bandagem 50%, adrenalina 25%), energético
    // como água (infinito, recupera 200), muro 1/Ring, 100 munições de
    // cada arma nível 1, máscara sempre no coldre e colete/capacete
    // atualizando a cada Ring sem se perder.
    for (const med of Object.values(PACKBAG_MEDICINE)) a.inventory[med.inventoryKey] = med.start;
    a.inventory.gloo = 1;
    for (const [ammoId, qty] of Object.entries(PACKBAG_STARTING_AMMO)) {
      a.inventory.ammo[ammoId] = Math.max(a.inventory.ammo[ammoId] || 0, qty);
    }
    a.gear = a.gear ?? { vest: 1, helmet: 1, pack: 0 };
    const ringNumber = opts.ringNumber ?? a.packbagRingNumber ?? 1;
    a.packbagRingNumber = Math.max(1, Math.floor(Number(ringNumber) || 1));
    a.gear.vest = packbagGearLevelForRing(a.packbagRingNumber, 'vest', a.gear.vest);
    a.gear.helmet = packbagGearLevelForRing(a.packbagRingNumber, 'helmet', a.gear.helmet);
    // Um nível por tipo, não acumulativo (Lucas 2026-12-28): a escolha
    // existente é preservada (presa ao possuído); sem escolha, colete e
    // capacete equipam no nível máximo possuído.
    a.defenseLevels = packbagDefenseNormalize(
      a.defenseLevels ?? a.defenseEquipped ?? { colete: true, capacete: true }, a.gear);
    a.defenseEquipped = Object.fromEntries(
      Object.entries(a.defenseLevels).map(([id, lv]) => [id, !!lv]));
    a.defenseMax = packbagDefenseTotal(a.defenseLevels, a.gear);
    a.armor = Math.max(a.armor ?? 0, Math.min(a.defenseMax, 35));
    a.gasMaskEquipped = !!a.gasMaskEquipped;
    a.activeSlot = 1; a.weapon = 'g19'; a.ammoMag = WEAPONS3D.g19.magazine;
    // Pilhagem persistente (Lucas, 2026-12-29): tudo que foi pilhado
    // continua com o jogador até o GAME OVER — restaura por cima do
    // loadout do QG com valores absolutos (sem duplicar consumível),
    // inclusive arma fora do Arsenal, munição restante e gear pilhado.
    const loot = normalizeLootPersist(opts.loot);
    if (loot) {
      for (const [slot, weaponId] of Object.entries(loot.slots)) {
        if (WEAPONS3D[weaponId]) a.slots[slot] = weaponId;
      }
      a.slots[3] = 'faca'; a.slots[5] = 'kravmaga'; // coldre/nata nunca somem
      for (const [key, qty] of Object.entries(loot.inventory)) {
        if (key !== 'ammo') a.inventory[key] = qty;
      }
      for (const [ammoId, qty] of Object.entries(loot.inventory.ammo)) {
        a.inventory.ammo[ammoId] = qty;
      }
      a.packbagConsumables = {}; // absoluto já inclui o QG: reaplicar não subtrai
      a.gear.vest = Math.max(a.gear.vest, loot.gear.vest);
      a.gear.helmet = Math.max(a.gear.helmet, loot.gear.helmet);
      a.gear.pack = Math.max(a.gear.pack ?? 0, loot.gear.pack);
      a.defenseLevels = packbagDefenseNormalize(loot.defenseLevels, a.gear);
      a.defenseEquipped = Object.fromEntries(
        Object.entries(a.defenseLevels).map(([id, lv]) => [id, !!lv]));
      a.defenseMax = packbagDefenseTotal(a.defenseLevels, a.gear);
      a.armor = Math.min(a.defenseMax, loot.armor);
      a.weaponAttachments = [...loot.weaponAttachments];
      a.attachmentRarities = [...loot.attachmentRarities];
      a.attachmentBag = [...loot.attachmentBag];
      a.attachmentBagRarities = [...loot.attachmentBagRarities];
      a.weaponSkin = loot.weaponSkin;
      a.mythicKills = loot.mythicKills; a.mythicStage = loot.mythicStage;
      a.gasMaskEquipped = loot.gasMaskEquipped; a.zuGasMask = loot.gasMaskEquipped;
      for (const weaponId of Object.values(a.slots)) a.packbagGranted[weaponId] = true;
      a.activeSlot = a.slots[loot.activeSlot] ? loot.activeSlot : 1;
      a.weapon = a.slots[a.activeSlot];
      const w = WEAPONS3D[a.weapon];
      a.ammoMag = w && w.ammo !== 'none'
        ? Math.min(this.#magCap(a, w), loot.ammoMag) : 0;
      this.#recalcAttachStats(a);
    }
    return { ...a.slots };
  }
  equipWeapon(weaponId) {
    const a = this.player;
    const w = WEAPONS3D[weaponId];
    if (!w || !a?.alive) return false;
    if (a.weapon === weaponId) return true;
    a.packbagGranted ??= {};
    if (w.ammo !== 'none' && !a.packbagGranted[weaponId] && !(a.inventory.ammo[w.ammo] > 0)) {
      a.inventory.ammo[w.ammo] = Math.max(a.inventory.ammo[w.ammo] || 0, 100); // 100 por arma nível 1
      a.packbagGranted[weaponId] = true;
    }
    let slot = [1, 2, 3, 4, 5].find((s) => a.slots[s] === weaponId);
    if (!slot) slot = [2, 4, 1].find((s) => !a.slots[s]);
    if (!slot) { slot = a.activeSlot === 1 ? 2 : 1; }
    a.slots[slot] = weaponId;
    return this.switchSlot(slot);
  }
  switchSlot(slot) {
    const a = this.player;
    if (!a.slots[slot]) return false;
    const old = WEAPONS3D[a.weapon];
    if (old && old.ammo !== 'none') a.inventory.ammo[old.ammo] = (a.inventory.ammo[old.ammo] || 0) + a.ammoMag;
    a.activeSlot = slot; a.weapon = a.slots[slot];
    a.weaponSkin = null; // skin pertence à arma coletada, não ao slot
    // Fase 30 — anexos da arma guardada voltam ao BOLSO (re-instalam na volta);
    // Fase 32 — raridades viajam em paralelo; evolução mítica pertence à
    // instância coletada (reinicia)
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
    this.emit('weaponSwitch', { weapon: a.weapon });
    return true;
  }

  // Toque num consumível da Packbag usa o item de verdade (Lucas
  // 2026-12-27): figura sem ação é enfeite. Retorna false sem consumir
  // quando não há estoque ou o efeito não se aplica agora.
  usePackbagItem(itemId) {
    const a = this.player;
    if (!a?.alive) return false;
    const before = { ...a.inventory };
    if (packbagIsDefense(itemId)) {
      // Defesa equipa TODAS ao mesmo tempo (Lucas 2026-12-28): toque
      // equipa/retira a peça; equipar soma defesa (VD), retirar subtrai.
      // Um por tipo, não acumulativo: o toque escolhe o próximo nível
      // possuído (máx -> ... -> 1 -> retirado), substituindo o anterior.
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
      this.emit('packbagUse', { item: itemId, equipped: !!next, level: next, defense: a.armor, defenseMax: a.defenseMax });
      return true;
    }
    if (itemId === 'mascara-gas') {
      a.gasMaskEquipped = !a.gasMaskEquipped; a.zuGasMask = a.gasMaskEquipped;
      this.emit('packbagUse', { item: itemId, equipped: a.gasMaskEquipped });
      return true;
    }
    if (itemId === 'granada') { const beforeFrag = a.inventory.frag ?? 0; this.#throwFrag(a); return (a.inventory.frag ?? 0) < beforeFrag; }
    if (itemId === 'gloo') { const beforeGloo = a.inventory.gloo ?? 0; this.#deployGloo(a); return (a.inventory.gloo ?? 0) < beforeGloo; }
    if (itemId === 'mina') return this.#placeMine(a);
    if (itemId === 'agua' || itemId === 'racao') {
      // Cantil/ração SELECIONÁVEIS (Lucas 2026-12-28: "estáticos e não
      // selecionados"): o toque seleciona de verdade (borda no HUD) e usa
      // — restaura sede/fome abaixo do teto; cheio, continua selecionado
      // com feedback (selected/full) em vez de toque morto. Infinitos no
      // coldre: nada é consumido do inventário.
      a.packbagSelected = itemId;
      const isWater = itemId === 'agua';
      const cur = isWater ? a.thirst : a.hunger;
      const max = isWater ? THIRST.MAX : HUNGER.MAX;
      const full = !(cur < max);
      let restored = 0;
      if (!full) {
        if (isWater) this.#useWater(a); else this.#useFood(a);
        restored = Math.max(0, (isWater ? a.thirst : a.hunger) - cur);
      }
      this.emit('packbagUse', { item: itemId, selected: true, full, restored, hunger: a.hunger, thirst: a.thirst });
      return true;
    }
    if (itemId === 'kit') this.#useMedkit(a);
    else if (itemId === 'bandagem') {
      if ((a.inventory.bandage ?? 0) <= 0 || a.life >= 100) return false;
      a.inventory.bandage--; a.life = Math.min(100, a.life + Math.round(packbagMedicineHeal('bandagem', 100) * hungerRecoveryMul(a.hunger))); // 50% (25% se fome <= 50%)
      this.emit('packbagUse', { item: itemId, life: a.life, left: a.inventory.bandage });
      return true;
    } else if (itemId === 'adrenalina') {
      // Kit de medicamentos: recupera 25% da Vitallity, número limitado.
      if ((a.inventory.adrenaline ?? 0) <= 0 || a.life >= 100) return false;
      a.inventory.adrenaline--; a.life = Math.min(100, a.life + Math.round(packbagMedicineHeal('adrenalina', 100) * hungerRecoveryMul(a.hunger))); // 25% (metade se fome <= 50%)
      this.emit('packbagUse', { item: itemId, life: a.life, left: a.inventory.adrenaline });
      return true;
    } else if (itemId === 'energetico') {
      // Como água: constante/infinito, recupera 200 de fôlego até o teto.
      if ((a.stamina ?? 100) >= 100) return false;
      a.stamina = Math.min(100, (a.stamina ?? 0) + PACKBAG_ENERGETICO_RECOVERY);
      this.emit('packbagUse', { item: itemId, stamina: a.stamina, recovered: PACKBAG_ENERGETICO_RECOVERY });
      return true;
    } else return false;
    const used = Object.keys(before).some((k) => typeof before[k] === 'number' && a.inventory[k] < before[k]);
    if (used) this.emit('packbagUse', { item: itemId, life: a.life });
    return used;
  }

  // ---------- Fase 30/31 — anexos: helpers de estado ----------
  // Arma em mão aceita anexos? (qualquer arma com sockets — AR-47, M4, MP5,
  // G19, Barrett). O anexo ainda precisa ser COMPATÍVEL com a arma.
  #weaponTakes(a, attId) {
    if (!ATTACHMENTS[attId]) return false;
    const sockets = weaponSockets(a.weapon);
    if (!sockets.length || !ATTACHMENT_COMPAT[attId]?.includes(a.weapon)) return false;
    return true;
  }
  // Capacidade do pente com Mag Estendida (arma sem anexos = tabela base).
  #magCap(a, w) { return w.magazine + (weaponSockets(a.weapon).length ? (a.attachStats?.magBonus ?? 0) : 0); }
  // Move anexos do bolso para sockets livres da arma em mão (um por socket,
  // respeitando compat por arma — Fase 31 generaliza da AR-47 p/ todo o arsenal).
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
  // Deriva os stats de combate do anexo (PURO via attachmentStats).
  #recalcAttachStats(a) {
    a.attachStats = attachmentStats(weaponSockets(a.weapon).length ? a.weaponAttachments : [], a.weapon);
  }
  // Fase 30/32 — evolução da skin mítica por abate (4 estágios FF) — em
  // TODO o arsenal com skin mítica (AR-47, M4, MP5, Barrett, G19)
  #creditMythic(a) {
    if (a.weaponSkin !== 'MITICA' || !mythicSkinFor(a.weapon)) return;
    a.mythicKills = (a.mythicKills ?? 0) + 1;
    const stage = mythicStageFromKills(a.mythicKills);
    if (stage !== a.mythicStage) {
      a.mythicStage = stage;
      this.emit('mythic', { stage, name: MYTHIC_STAGE_NAMES[stage - 1], weapon: a.weapon });
    }
  }

  // ---------- snapshot / replay ----------
  // Task 53 — protocolo do trem: estado consolidado p/ HUD/câmera/cliente.
  #combatLocked() {
    return this.trainT !== null && this.trainT < this.combatLockedUntil;
  }

  // Task 53/68 — salto de porta do jogador (entrada oficial): só a bordo e
  // dentro da janela do PRÓPRIO vagão (portas abertas e vagão ainda em rota).
  // O salto ANTES da parada do vagão é CONTROLADO pelo protocolo: pose no
  // corredor seguro (safeJumpPose — pureza compartilhada com o servidor),
  // PREVENÇÃO dos prováveis acidentes (batida, descarrilamento, incêndio,
  // colisão) e ESCUDO DE POUSO de 15 s (ataques + fora da Safe Zone).
  // Comboio: a mesma regra com a janela/pose/recibo do caminhão
  // (safeConvoyJumpPose — 1,5 m da carroceria; capotamento, colisão,
  // atropelamento, queda).
  // Counterplay do Zu por evento (Lucas, 2026-12-20): cinto no aviso do
  // acidente, máscara no aviso/durante o gás. Valida a bordo + janela na
  // SSOT; proteção certa zera o dano (zuEventDamageFor). Salto segue
  // doorJump(). Idempotente.
  zuCounterplay(action) {
    const p = this.player;
    if (!this.started || this.over || !p.alive || !p.trainOnboard || !this.zuEvent) return false;
    if (this.trainT === null) return false;
    if (!zuCounterplayWindowOpen(this.zuEvent, action, this.trainT * 1000)) return false;
    if (action === 'belt') p.zuBelt = true;
    else if (action === 'mask') p.zuGasMask = true;
    else return false;
    this.emit('zuCounterplay', { action, kind: this.zuEvent.kind, label: zuCounterplayFor(this.zuEvent).label });
    return true;
  }

  doorJump() {
    const p = this.player;
    if (!this.started || this.over || !p.alive || !p.trainOnboard) return false;
    const convoy = this.zuIngress.mode === 'convoy';
    const landing = this.zuIngress.mode === 'landing';
    if (this.trainT === null) return false;
    if (landing) {
      if (!landingDoorWindowOpen(this.trainT * 1000)) return false;
      if (!craftJumpWindowOpen(this.trainT * 1000, p.wagon ?? 0)) return false; // encalhou → desembarque pela rampa
    } else if (convoy) {
      if (!convoyDoorWindowOpen(this.trainT * 1000)) return false;
      if (!truckJumpWindowOpen(this.trainT * 1000, p.wagon ?? 0)) return false; // caminhão parou → desembarque obrigatório
    } else {
      if (!doorWindowOpen(this.trainT * 1000)) return false;
      if (!wagonJumpWindowOpen(this.trainT * 1000, p.wagon ?? 0)) return false; // vagão parou → desembarque obrigatório
    }
    const pose = landing
      ? safeLandingJumpPose(this.trainT * 1000, this.trainRoutePts, p.wagon ?? 0, this.jumpSafeRadius)
      : convoy
        ? safeConvoyJumpPose(this.trainT * 1000, this.trainRoutePts, p.wagon ?? 0, this.jumpSafeRadius)
        : safeJumpPose(this.trainT * 1000, this.trainRoutePts, p.wagon ?? 0, this.jumpSafeRadius);
    p.x = pose.x; p.z = pose.z; p.y = pose.y; p.yaw = pose.yaw; p.pitch = 0;
    p.vy = 0; p.onGround = false; p.dropPhase = 'door'; // queda de porta, sem paraquedas (Lucas, 2026-12-29)
    p.trainOnboard = false;
    p.zuShieldT = ZU_TRAIN.GRACE_S; // Task 68 — escudo de pouso (15 s para adentrar a zona)
    // Reteste 09-12 — quem salta de porta depois do desbloqueio (31 s) já
    // não ganha a proteção global: rearma aqui, como no desembarque.
    this.spawnProtectT = SPAWN_PROTECTION.seconds;
    const prevented = landing ? ZU_LANDING_ACCIDENTS : convoy ? ZU_CONVOY_ACCIDENTS : ZU_ACCIDENTS;
    this.emit('doorJump', { x: p.x, z: p.z, y: p.y, wagon: p.wagon ?? 0, early: true, shieldS: ZU_TRAIN.GRACE_S, prevented });
    this.emit('zuEarlyJump', { id: p.id, wagon: p.wagon ?? 0, shieldS: ZU_TRAIN.GRACE_S, prevented });
    return true;
  }

  // Task 68 — decaimento do ESCUDO DE POUSO (15 s): conta em tempo de partida
  // (a bordo ou não — quem pousou dentro da zona também carrega o escudo de
  // ataques; o de zona só tem efeito fora do anel).
  #stepZuShields(dt) {
    if ((this.player.zuShieldT ?? 0) > 0) this.player.zuShieldT = Math.max(0, this.player.zuShieldT - dt);
    for (const b of this.bots) if ((b.zuShieldT ?? 0) > 0) b.zuShieldT = Math.max(0, b.zuShieldT - dt);
  }

  // Task 53/68 — transições do protocolo: saltos controlados determinísticos
  // dos bots, chegada ESCALONADA dos vagões (a cada 5 s — desembarque
  // obrigatório daquele vagão em slots anti-colisão da plataforma) e
  // desbloqueio de combate (último vagão + 15 s).
  #stepTrainProtocol(dt = 0) {
    const elapsedMs = this.trainT * 1000;
    // Comboio: o MESMO passo do trem com as funções do caminhão (janela,
    // pose, grade, escalonagem, recibo) — a autoridade offline e a online
    // chegam ao MESMO desembarque sem trocar mensagem.
    const convoy = this.zuIngress.mode === 'convoy';
    const landing = this.zuIngress.mode === 'landing';
    const vehicleCount = landing ? ZU_LANDING.CRAFT : convoy ? ZU_CONVOY.TRUCKS : ZU_TRAIN.WAGONS;
    const vehicleStopMs = (w) => (landing ? craftStopMs(w) : convoy ? truckStopMs(w) : wagonStopMs(w));
    const prevented = landing ? ZU_LANDING_ACCIDENTS : convoy ? ZU_CONVOY_ACCIDENTS : ZU_ACCIDENTS;
    // Fase 9a — EVENTO ALEATÓRIO DO ZU (sorteio por ring, seed determinística):
    // aviso 1,2 s antes, disparo no atMs, dano LEVE (≤10 VL no total) só a
    // quem está A BORDO; quem saltou antes escapa (counterplay). Nunca mata
    // sozinho (100 VL de partida), nunca trava portas/salto/desembarque/
    // combate — o jogador joga normalmente depois do evento. Idempotente.
    const ev = this.zuEvent;
    if (this.zuOccurrencePlan) this.zuOccurrencePlan = transitionZuOccurrence(this.zuOccurrencePlan, elapsedMs);
    if (ev) {
      if (!this.zuEventWarned && elapsedMs >= ev.warnAtMs) {
        this.zuEventWarned = true;
        this.emit('zuEventWarn', { kind: ev.kind, label: ev.label, atMs: ev.atMs, text: ev.warnText });
      }
      if (!this.zuEventFired && elapsedMs >= ev.atMs) {
        this.zuEventFired = true;
        this.zuEventDotT = ev.dotS;
        this.emit('zuEvent', { kind: ev.kind, label: ev.label, atMs: ev.atMs, damageVL: ev.damageVL, dotDps: ev.dotDps, dotS: ev.dotS, text: ev.text });
        // dano instantâneo (acidente 5 / bomba 8) — ambiental, sem autor
        if (ev.damageVL > 0) {
          { const dmg = zuEventDamageFor(ev, this.player, ev.damageVL); if (dmg > 0 && this.player.alive && this.player.trainOnboard) this.#hurtPlayer(dmg, null, 'zu-event'); }
          for (const b of this.bots) if (b.alive && b.trainOnboard) this.#damageBot(b, ev.damageVL, null, false, 'zu-event');
        }
      }
      // DoT do incêndio: 2 VL/s por 5 s, só enquanto a bordo (saltar = escapar)
      if (this.zuEventDotT > 0 && ev.dotDps > 0) {
        const step = Math.min(this.zuEventDotT, dt);
        this.zuEventDotT = Math.max(0, this.zuEventDotT - dt);
        const tick = step * ev.dotDps;
        if (tick > 0) {
          { const dmg = zuEventDamageFor(ev, this.player, tick); if (dmg > 0 && this.player.alive && this.player.trainOnboard) this.#hurtPlayer(dmg, null, 'zu-event'); }
          for (const b of this.bots) if (b.alive && b.trainOnboard) this.#damageBot(b, tick, null, false, 'zu-event');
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
        if (elapsedMs >= jumpAt && ownWindowOpen) {
          const pose = landing
            ? safeLandingJumpPose(elapsedMs, this.trainRoutePts, b.wagon ?? 0, this.jumpSafeRadius)
            : convoy
              ? safeConvoyJumpPose(elapsedMs, this.trainRoutePts, b.wagon ?? 0, this.jumpSafeRadius)
              : safeJumpPose(elapsedMs, this.trainRoutePts, b.wagon ?? 0, this.jumpSafeRadius);
          b.x = pose.x; b.z = pose.z; b.y = pose.y; b.yaw = pose.yaw;
          b.vy = 0; b.onGround = false; b.dropPhase = 'door'; // queda de porta, sem paraquedas
          b.trainOnboard = false;
          b.zuShieldT = ZU_TRAIN.GRACE_S; // Task 68 — escudo de pouso do salto controlado
          b.dropTarget = { x: pose.x + Math.cos(b.yaw) * 6, z: pose.z + Math.sin(b.yaw) * 6 };
          this.emit('botDoorJump', { id: b.id, x: b.x, z: b.z, wagon: b.wagon ?? 0, early: true, prevented });
        }
      }
    }
    // Task 68 — vagões/caminhões chegam a cada 5 s: quem estiver a bordo do
    // veículo w é OBRIGADO a desembarcar (slots determinísticos — 100
    // operativos pousam sem sobreposição) e recebe o escudo de pouso (15 s).
    while (this.lastWagonArrived + 1 < vehicleCount && elapsedMs >= vehicleStopMs(this.lastWagonArrived + 1)) {
      const w = ++this.lastWagonArrived;
      let disembarked = 0;
      const land = (a) => {
        // Reteste 09-12 — os bots desembarcam com folga de 35 m ao longo da
        // rota (PLATFORM_BOT_CLEARANCE_M); o jogador fica no slot canônico.
        // Antes, o bot mais próximo pousava a 1,8–3 m do jogador e o nocaute
        // chegava em 39–46 s ao vivo, muitas vezes sem atirador visível.
        const slot = landing
          ? landingSlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
            a.id === 'player' ? 0 : ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M)
          : convoy
            ? convoySlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
              a.id === 'player' ? 0 : ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M)
            : platformSlotPose(this.trainRoutePts, a.wagon ?? w, a.zuSeat ?? 0,
              a.id === 'player' ? 0 : ZU_TRAIN.PLATFORM_BOT_CLEARANCE_M);
        a.x = slot.x; a.z = slot.z; a.y = slot.y; a.yaw = slot.yaw;
        a.vy = 0; a.onGround = true; a.dropPhase = null;
        a.trainOnboard = false;
        a.zuShieldT = ZU_TRAIN.GRACE_S;
        // Reteste 09-12 — a proteção de spawn era um evento global único no
        // desbloqueio (31 s): quem desembarcava de vagão tardio (até 61 s)
        // ganhava o escudo mas nunca a proteção. Rearma no desembarque do
        // JOGADOR (o desbloqueio continua rearmando para todos).
        if (a.id === 'player') this.spawnProtectT = SPAWN_PROTECTION.seconds;
        disembarked++;
      };
      if (this.player.alive && this.player.trainOnboard && (this.player.wagon ?? 0) === w) land(this.player);
      for (const b of this.bots) if (b.alive && b.trainOnboard && (b.wagon ?? 0) === w) land(b);
      this.emit('wagonArrived', { wagon: w, stopMs: vehicleStopMs(w), disembarked, graceS: ZU_TRAIN.GRACE_S });
    }
    // F68 — NA CHEGADA do comboio (ZU_ARMORY.UNLOCK_MS) o vagão de armamentos
    // DESPERTA o loot REAL (só o trem tem vagão de armamentos — o comboio
    // não; o gate de modo preserva o trem bit a bit).
    if (this.zuIngress.mode === 'train' && !this.zuArmoryOpen && armoryActivate(this.zuArmoryLoot, elapsedMs) > 0) {
      this.zuArmoryOpen = true;
      this.emit('zuArmoryOpen', { crates: ZU_ARMORY.CRATES, unlockMs: ZU_ARMORY.UNLOCK_MS, idPrefix: ZU_ARMORY.ID_PREFIX });
    }
    if (!this.trainArrived && this.lastWagonArrived >= vehicleCount - 1) {
      this.trainArrived = true;
      this.emit('trainArrived', { x: this.world.playerSpawn.x, z: this.world.playerSpawn.z, graceS: ZU_TRAIN.GRACE_S });
    }
    if (!this.combatUnlockedAnnounced && this.trainT >= this.combatLockedUntil) {
      this.combatUnlockedAnnounced = true;
      // Reteste 08-12 — o escudo de pouso expirava EXATAMENTE no desbloqueio
      // (vagão 0: 16 s + 15 s = 31 s): o jogador entrava no combate com ZERO
      // proteção, com os 12 bots desembarcados na mesma plataforma (bot mais
      // próximo a 3 m do spawn). Renova o escudo por 15 s no desbloqueio e
      // liga a proteção de spawn (30 s) — tempo de chegar a uma cobertura.
      if (this.player.alive && !this.player.trainOnboard) this.player.zuShieldT = ZU_TRAIN.GRACE_S;
      for (const b of this.bots) if (b.alive && !b.trainOnboard) b.zuShieldT = ZU_TRAIN.GRACE_S;
      this.spawnProtectT = SPAWN_PROTECTION.seconds;
      this.emit('combatUnlocked', { graceS: ZU_TRAIN.GRACE_S });
    }
  }

  snapshot() {
    return { seed: this.seed, scenarioId: this.scenario.id, tick: this.tick, time: this.time, over: this.over, started: this.started,
      // Task 53 — protocolo do trem (HUD: fase da rota, countdown do grace)
      train: this.trainT !== null ? {
        mode: this.zuIngress.mode,
        phase: zuTrainPhase(this.trainT * 1000), elapsedS: this.trainT,
        playerOnboard: !!this.player.trainOnboard,
        doorOpen: this.zuIngress.mode === 'landing' ? landingDoorWindowOpen(this.trainT * 1000) : this.zuIngress.mode === 'convoy' ? convoyDoorWindowOpen(this.trainT * 1000) : doorWindowOpen(this.trainT * 1000),
        arrived: this.trainArrived, combatLockedRemainingS: Math.max(0, this.combatLockedUntil - this.trainT),
        // Task 68 — vagões (10×10, chegada a cada 5 s) + escudo de pouso do jogador
        wagons: ZU_TRAIN.WAGONS, wagonCapacity: ZU_TRAIN.WAGON_CAPACITY, wagonGapMs: ZU_TRAIN.WAGON_GAP_MS,
        lastWagonStopMs: LAST_WAGON_STOP_MS, wagon: this.player.wagon ?? null,
        // Comboio — contrato dos caminhões (5×20, último aos 36 s)
        ...(this.zuIngress.mode === 'convoy' ? {
          trucks: ZU_CONVOY.TRUCKS, truckCapacity: ZU_CONVOY.TRUCK_CAPACITY,
          truckGapMs: ZU_CONVOY.TRUCK_GAP_MS, lastTruckStopMs: LAST_TRUCK_STOP_MS,
        } : {}),
        ...(this.zuIngress.mode === 'landing' ? {
          craft: ZU_LANDING.CRAFT, craftCapacity: ZU_LANDING.CRAFT_CAPACITY,
          waves: ZU_LANDING.WAVES, lastCraftStopMs: LAST_CRAFT_STOP_MS,
        } : {}),
        shieldS: Math.round((this.player.zuShieldT ?? 0) * 10) / 10,
        // Fase 9a — evento sorteado deste ring (autoridade online lê daqui)
        zuEvent: this.zuEvent ?? null,
        zuOccurrencePlan: this.zuOccurrencePlan ?? null,
      } : null,
      survival: { type: this.scenario.survival?.type ?? null, active: this.quantumActive || this.tsunamiActive || this.sporeActive || this.smokeActive, remaining: this.quantumRemaining || this.tsunamiRemaining || this.sporeRemaining || this.smokeRemaining, anchors: this.world.quantumAnchors ?? [] },
      ring: { ...this.ring }, extraction: this.extraction ? structuredClone(this.extraction) : null, player: structuredClone(this.player),
      bots: this.bots.map(b => { const { ai, ...rest } = b; return rest; }),
      bullets: this.bullets.map(b => ({ ...b })), loot: this.loot.map(i => ({ ...i })),
      grenades: this.grenades.map(g => ({ ...g })), walls: this.walls.map(w => ({ ...w })),
      mines: this.mines.map(m => ({ id: m.id, x: m.x, y: m.y, z: m.z, owner: m.owner, armT: m.armT, armed: !!m.armed })),
      // Fase 25 — estado das folhas de porta (aberta/fechada/destruída + hp)
      doors: this.doors.map(d => ({ id: d.id, open: d.open, destroyed: d.destroyed, hp: Math.round(d.hp) })),
      // Fase 26 — estado do vidro (hp + quebrado) p/ HUD e visual
      windows: this.windows.map(w => ({ id: w.id, destroyed: w.destroyed, hp: Math.round(w.hp) })),
      terminals: this.terminals.map(t => ({ ...t })),
      // Fauna de gameplay serializável (mesmo contrato do snapshot online)
      gameAnimals: faunaSnapshot(this.fauna), replayLength: this.replay.length };
  }
  applySnapshot(s) {
    if (!s) return;
    this.seed = s.seed ?? this.seed; this.tick = s.tick ?? this.tick; this.time = s.time ?? this.time;
    this.over = s.over ?? this.over; this.started = s.started ?? this.started;
    this.ring = { ...this.ring, ...s.ring };
    this.extraction = s.extraction ? structuredClone(s.extraction) : null;
    if (s.player) this.player = structuredClone(s.player);
    this.bots = (s.bots ?? []).map(b => ({ ...b, ai: b.ai ?? { state: 'patrol', think: 0, lostT: 0, strafe: 0, waypoint: null } }));
    this.bullets = (s.bullets ?? []).map(b => ({ ...b }));
    this.loot = (s.loot ?? this.loot).map(i => ({ ...i }));
    this.grenades = (s.grenades ?? this.grenades).map(g => ({ ...g }));
    this.walls = (s.walls ?? this.walls).map(w => ({ ...w }));
    this.mines = (s.mines ?? this.mines ?? []).map(m => ({ ...m, armed: !!m.armed, armT: m.armT ?? 0 }));
    // ids restaurados não colidem com o próximo arremessável/mina
    for (const m of this.mines) if (m.id >= this.nextThrowableId) this.nextThrowableId = m.id + 1;
    // Fase 25 — estado das folhas de porta (idempotente p/ snapshots antigos)
    if (s.doors) {
      for (const sd of s.doors) {
        const d = this.doors.find(x => x.id === sd.id);
        if (d) { d.open = !!sd.open; d.destroyed = !!sd.destroyed; d.hp = sd.hp ?? d.hp; d.cooldown = 0; }
      }
    }
    // Fase 26 — estado do vidro (idempotente p/ snapshots antigos)
    if (s.windows) {
      for (const sw of s.windows) {
        const w = this.windows.find(x => x.id === sw.id);
        if (w) { w.destroyed = !!sw.destroyed; w.hp = sw.hp ?? w.hp; }
      }
    }
    this.syncPhysicsWorld();
    this.terminals = (s.terminals ?? this.terminals).map(t => ({ ...t }));
  }
  exportReplay() { return { version: 3, mode: '3d', seed: this.seed, scenarioId: this.scenario.id, operativeId: this.player.operativeId, tickRate: this.tickRate, inputs: this.replay }; }
}
