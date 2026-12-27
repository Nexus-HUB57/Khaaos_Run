import { createHash } from "node:crypto";

/**
 * Khaaos Run — Protocolo de Guerra KR (regras oficiais da Guerra do Khaaos).
 *
 * Cânone de Lucas (2026-12-26), fatia 1 gated/test-only. Este módulo é puro:
 * o chamador confiável (servidor) fornece confirmações de pagamento vindas do
 * provedor/webhook, relógio do servidor e participações reais persistidas.
 * Cliente nunca decide marco, pagamento, vaga, participação ou deserção.
 *
 * Reconciliação de cânone: para a Guerra oficial, esta regra SUPEREDE
 *  - POJ: CIGKV só aos 500.000 inscritos e Guerra 24 h após 1.000.000
 *    (`game-runtime/src/game3d/poj.js`, histórico preservado, não apagado);
 *  - campanha protótipo: 1 tentativa ranqueada por dia com avanço top 10
 *    (`server/game/campaignProgression.ts`, protótipo preservado).
 * Na regra vigente: CIGKV libera por Zheers após Taxa de Alistamento
 * confirmada; 1.000.000 de inscritos ativos (taxa efetivada) publica o
 * cronograma e os Rings oficiais começam 72 h depois.
 *
 * Gates: nenhuma cobrança real e nenhuma promessa de prêmio nascem daqui.
 * Pagamento `live` é recusado enquanto o compliance não estiver completo;
 * pagamento `test` confirmado libera entitlement de teste ao CIGKV e NUNCA
 * conta para o marco de 1.000.000.
 */

export const WAR_PROTOCOL = Object.freeze({
  version: "1.2.0",
  state: "gated_test_only",
  eligibleTarget: 1_000_000,
  warStartDelayHours: 72,
  cigkvAccess: "AFTER_CONFIRMED_ENLISTMENT_PAYMENT",
  supersededForOfficialWar: Object.freeze([
    "POJ_CIGKV_AT_500K",
    "POJ_WAR_24H_AFTER_1M",
    "CAMPAIGN_ONE_RANKED_ATTEMPT_PER_DAY",
  ] as const),
  historicalRulesPreserved: true,
  liveChargeEnabled: false,
  prizePromiseEnabled: false,
  worldMinimums: Object.freeze({
    Barburhen: 1,
    Priadus: 2,
    Ckesalth: 3,
    Arukheea: 5,
  }),
  deserterReturn: Object.freeze({
    registrationFeeUsdCents: 100,
    mercyFeeUsdCents: 500,
    minWeeksBeforeNextWar: 4,
  }),
});

export type WarWorld = keyof typeof WAR_PROTOCOL.worldMinimums;

/** Flags de compliance; todas nascem desligadas e só o processo jurídico/
 * operacional as liga — nunca uma flag de cliente ou de ambiente isolada. */
export interface WarCompliance {
  legalApproved: boolean;
  termsPublished: boolean;
  paymentProviderLive: boolean;
  prizeFundedSegregated: boolean;
  kycAmlReady: boolean;
}

export const WAR_COMPLIANCE_DISABLED: WarCompliance = Object.freeze({
  legalApproved: false,
  termsPublished: false,
  paymentProviderLive: false,
  prizeFundedSegregated: false,
  kycAmlReady: false,
});

function missingCompliance(
  compliance: WarCompliance | undefined,
  required: readonly (keyof WarCompliance)[],
): (keyof WarCompliance)[] {
  const flags = compliance ?? WAR_COMPLIANCE_DISABLED;
  return required.filter((key) => flags[key] !== true);
}

export type LiveMonetizationKind = "ENLISTMENT_FEE" | "DESERTER_RETURN" | "PRIZE_PROMISE";

const LIVE_REQUIREMENTS: Record<LiveMonetizationKind, readonly (keyof WarCompliance)[]> = {
  ENLISTMENT_FEE: ["legalApproved", "termsPublished", "paymentProviderLive", "kycAmlReady"],
  DESERTER_RETURN: ["legalApproved", "termsPublished", "paymentProviderLive", "kycAmlReady"],
  PRIZE_PROMISE: [
    "legalApproved",
    "termsPublished",
    "paymentProviderLive",
    "prizeFundedSegregated",
    "kycAmlReady",
  ],
};

/** Guarda fail-closed: cobrança/prêmio live só com compliance completo. */
export function evaluateLiveMonetization(input: {
  kind: LiveMonetizationKind;
  compliance?: WarCompliance;
}): { allowed: boolean; missing: (keyof WarCompliance)[] } {
  const missing = missingCompliance(input.compliance, LIVE_REQUIREMENTS[input.kind]);
  return { allowed: missing.length === 0, missing };
}

export type WarPaymentPurpose = "ENLISTMENT_FEE" | "DESERTER_REGISTRATION_FEE" | "DESERTER_MERCY_FEE";
export type WarPaymentMode = "test" | "live";
export type WarPaymentStatus = "pending" | "confirmed" | "failed" | "reversed" | "refunded";

/** Confirmação como o servidor a conhece: origem é o provedor/webhook,
 * nunca o redirect ou o clique do cliente. */
export interface WarPaymentConfirmation {
  accountId: string;
  seasonId: string;
  purpose: WarPaymentPurpose;
  providerEventId: string;
  mode: WarPaymentMode;
  status: WarPaymentStatus;
}

export interface EnlistmentEntitlement {
  cigkvAccess: boolean;
  scope: "test" | "live" | null;
  eligibleForCounter: boolean;
  reason:
    | "TEST_PAYMENT_CONFIRMED"
    | "LIVE_PAYMENT_CONFIRMED"
    | "PAYMENT_NOT_CONFIRMED"
    | "LIVE_COMPLIANCE_DISABLED"
    | "WRONG_PURPOSE";
}

/**
 * Entitlement do CIGKV: somente Taxa de Alistamento confirmada pelo provedor.
 * Test confirmado = acesso de teste, fora do contador. Live confirmado com
 * compliance desligado = recusado por inteiro (sem acesso, sem contagem).
 */
export function evaluateEnlistmentEntitlement(
  payment: WarPaymentConfirmation,
  compliance?: WarCompliance,
): EnlistmentEntitlement {
  if (payment.purpose !== "ENLISTMENT_FEE") {
    return { cigkvAccess: false, scope: null, eligibleForCounter: false, reason: "WRONG_PURPOSE" };
  }
  if (payment.status !== "confirmed") {
    return {
      cigkvAccess: false,
      scope: null,
      eligibleForCounter: false,
      reason: "PAYMENT_NOT_CONFIRMED",
    };
  }
  if (payment.mode === "test") {
    return {
      cigkvAccess: true,
      scope: "test",
      eligibleForCounter: false,
      reason: "TEST_PAYMENT_CONFIRMED",
    };
  }
  if (!evaluateLiveMonetization({ kind: "ENLISTMENT_FEE", compliance }).allowed) {
    return {
      cigkvAccess: false,
      scope: null,
      eligibleForCounter: false,
      reason: "LIVE_COMPLIANCE_DISABLED",
    };
  }
  return {
    cigkvAccess: true,
    scope: "live",
    eligibleForCounter: true,
    reason: "LIVE_PAYMENT_CONFIRMED",
  };
}

/**
 * Contador elegível do marco: uma conta conta uma vez por temporada, só com
 * taxa live confirmada e compliance completo. Test/sandbox, reversão,
 * reembolso, outra temporada e outra finalidade nunca contam.
 */
export function countEligibleEnlistments(
  payments: readonly WarPaymentConfirmation[],
  options: { seasonId: string; compliance?: WarCompliance },
): number {
  const counted = new Set<string>();
  for (const payment of payments) {
    if (payment.seasonId !== options.seasonId) continue;
    const entitlement = evaluateEnlistmentEntitlement(payment, options.compliance);
    if (entitlement.eligibleForCounter) counted.add(payment.accountId);
  }
  return counted.size;
}

export function milestoneReached(eligibleCount: number): boolean {
  return Number.isSafeInteger(eligibleCount) && eligibleCount >= WAR_PROTOCOL.eligibleTarget;
}

export type WarMilestoneType =
  | "MANUAL_DO_ZHEERS"
  | "BARBURHEN_MANUSCRIPT"
  | "WAITLIST_OPENS"
  | "WAR_STARTS"
  | "CKESALTH_WAITLIST_OPENS"
  | "CKESALTH_STARTS"
  | "ARUKHEEA_WAITLIST_OPENS"
  | "ARUKHEEA_STARTS";

export interface WarMilestone {
  type: WarMilestoneType;
  scheduledAt: string;
  idempotencyKey: string;
}

export interface WarSchedule {
  seasonId: string;
  protocolVersion: string;
  milestoneReachedAt: string;
  startsAt: string;
  milestones: WarMilestone[];
}

const HOUR_MS = 60 * 60 * 1000;

function parseTime(value: string, code: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new RangeError(code);
  return ms;
}

/**
 * Cronograma +72 h idempotente: o primeiro marco publicado manda. Retry,
 * reinício de servidor ou relógio posterior devolvem o cronograma existente
 * sem deslocar Manual (48 h), manuscrito (24 h), Lista de Espera (60 min)
 * nem o início dos Rings.
 */
export function createWarSchedule(input: {
  seasonId: string;
  milestoneReachedAt: string;
  existingSchedule?: WarSchedule | null;
}): { created: boolean; schedule: WarSchedule } {
  if (input.existingSchedule && input.existingSchedule.seasonId === input.seasonId) {
    return { created: false, schedule: input.existingSchedule };
  }
  const milestoneMs = parseTime(input.milestoneReachedAt, "INVALID_MILESTONE_TIME");
  const startsMs = milestoneMs + WAR_PROTOCOL.warStartDelayHours * HOUR_MS;
  const at = (ms: number) => new Date(ms).toISOString();
  const milestone = (type: WarMilestoneType, ms: number): WarMilestone => ({
    type,
    scheduledAt: at(ms),
    idempotencyKey: `${input.seasonId}:${type}`,
  });
  return {
    created: true,
    schedule: {
      seasonId: input.seasonId,
      protocolVersion: WAR_PROTOCOL.version,
      milestoneReachedAt: at(milestoneMs),
      startsAt: at(startsMs),
      milestones: [
        milestone("MANUAL_DO_ZHEERS", startsMs - 48 * HOUR_MS),
        milestone("BARBURHEN_MANUSCRIPT", startsMs - 24 * HOUR_MS),
        milestone("WAITLIST_OPENS", startsMs - HOUR_MS),
        milestone("WAR_STARTS", startsMs),
      ],
    },
  };
}

/** Marcos vencidos ainda não disparados; disparar = persistir a
 * idempotencyKey no outbox. Repetir a chamada não redispara. */
export function dueWarMilestones(
  schedule: WarSchedule,
  now: string,
  alreadyFiredKeys: ReadonlySet<string>,
): WarMilestone[] {
  const nowMs = parseTime(now, "INVALID_NOW_TIME");
  return schedule.milestones.filter(
    (m) => Date.parse(m.scheduledAt) <= nowMs && !alreadyFiredKeys.has(m.idempotencyKey),
  );
}

/** Conteúdo versionado entregue por entitlement nos marcos de 48 h/24 h.
 * O hash é do arquivo no repo; divergência = conteúdo adulterado/errado. */
export const WAR_CONTENT_MANIFEST = Object.freeze([
  Object.freeze({
    id: "MANUAL_DO_ZHEERS",
    version: "1.0.0",
    language: "pt-BR",
    path: "Docs/guerra/Manual_do_Zheers_v1.md",
    sha256: "3d0832b4ad75a1d528c391c07f58e281c02cc6e9dcba45f3839921f7c8e0a089",
    deliverAt: "WAR_START_MINUS_48H",
  }),
  Object.freeze({
    id: "BARBURHEN_MANUSCRIPT",
    version: "1.0.0",
    language: "pt-BR",
    path: "Docs/guerra/Manuscrito_Barburhen_v1.md",
    sha256: "4dafed6461410df15d63927360da1dba6f5a60009c6d870cc341eae004d21c06",
    deliverAt: "WAR_START_MINUS_24H",
  }),
] as const);

export function verifyWarContent(id: string, content: string): boolean {
  const entry = WAR_CONTENT_MANIFEST.find((item) => item.id === id);
  if (!entry) return false;
  return createHash("sha256").update(content).digest("hex") === entry.sha256;
}

export type WorldObligationStatus = "PENDING" | "FULFILLED" | "DESERTER" | "EXCUSED" | "ELIMINATED";

/**
 * Obrigação mínima por mundo (Barburhen 1, Priadus 2, Ckesalth 3,
 * Arukheea 5). Participação = entrada real no Ring registrada pelo servidor;
 * inscrição sem presença não cumpre. Deserção só no fechamento da janela,
 * sem cumprimento, sem excuse da plataforma e sem eliminação prévia —
 * morte é Game Over, não deserção.
 */
export function evaluateWorldObligation(input: {
  world: WarWorld;
  realParticipations: number;
  deadlinePassed: boolean;
  platformExcused?: boolean;
  eliminated?: boolean;
}): { world: WarWorld; minimum: number; remaining: number; status: WorldObligationStatus } {
  const minimum = WAR_PROTOCOL.worldMinimums[input.world];
  const done =
    Number.isSafeInteger(input.realParticipations) && input.realParticipations > 0
      ? input.realParticipations
      : 0;
  const remaining = Math.max(0, minimum - done);
  let status: WorldObligationStatus;
  if (remaining === 0) status = "FULFILLED";
  else if (input.eliminated) status = "ELIMINATED";
  else if (input.platformExcused) status = "EXCUSED";
  else if (input.deadlinePassed) status = "DESERTER";
  else status = "PENDING";
  return { world: input.world, minimum, remaining, status };
}

/**
 * Retorno do desertor: US$1 de inscrição + US$5 de Taxa de Misericórdia,
 * somente em outra Guerra, no mínimo 4 semanas após a deserção — e a
 * cobrança segue gated até o compliance fechar. A cotação é regra pura;
 * ela não cobra, não promete vaga nem prêmio.
 */
export function evaluateDeserterReturn(input: {
  desertedSeasonId: string;
  targetSeasonId: string;
  desertedAt: string;
  targetStartsAt: string;
  compliance?: WarCompliance;
}): {
  chargeAllowed: boolean;
  reason: "OK" | "SAME_SEASON" | "NEXT_WAR_TOO_SOON" | "LIVE_COMPLIANCE_DISABLED";
  registrationFeeUsdCents: number;
  mercyFeeUsdCents: number;
  totalUsdCents: number;
  earliestTargetStartsAt: string;
} {
  const desertedMs = parseTime(input.desertedAt, "INVALID_DESERTED_TIME");
  const targetMs = parseTime(input.targetStartsAt, "INVALID_TARGET_TIME");
  const earliestMs =
    desertedMs + WAR_PROTOCOL.deserterReturn.minWeeksBeforeNextWar * 7 * 24 * HOUR_MS;
  const fees = {
    registrationFeeUsdCents: WAR_PROTOCOL.deserterReturn.registrationFeeUsdCents,
    mercyFeeUsdCents: WAR_PROTOCOL.deserterReturn.mercyFeeUsdCents,
    totalUsdCents:
      WAR_PROTOCOL.deserterReturn.registrationFeeUsdCents +
      WAR_PROTOCOL.deserterReturn.mercyFeeUsdCents,
    earliestTargetStartsAt: new Date(earliestMs).toISOString(),
  };
  if (input.targetSeasonId === input.desertedSeasonId) {
    return { chargeAllowed: false, reason: "SAME_SEASON", ...fees };
  }
  if (targetMs < earliestMs) {
    return { chargeAllowed: false, reason: "NEXT_WAR_TOO_SOON", ...fees };
  }
  if (!evaluateLiveMonetization({ kind: "DESERTER_RETURN", compliance: input.compliance }).allowed) {
    return { chargeAllowed: false, reason: "LIVE_COMPLIANCE_DISABLED", ...fees };
  }
  return { chargeAllowed: true, reason: "OK", ...fees };
}

/**
 * Fluxo de Ckesalth — cânone de Lucas (2026-12-27), inteiro teor em
 * `Docs/guerra/Fluxo_Ckesalth_v1.md`. Spec pura gated: nenhum cronograma ao
 * vivo, lista em produção, vídeo/áudio do King/Embaixadora, baú ou Card A
 * nasce daqui.
 */
export const CKESALTH_FLOW = Object.freeze({
  state: "gated_spec_only",
  canonDate: "2026-12-27",
  startsAfterPriadusLastRingMinutes: 30,
  scheduleScreenFlashSeconds: 2,
  kingMessageEveryMinutes: 3,
  kingLiveActionReady: false,
  waitlistOpensMinutesBeforeStart: 4,
  waitlistIncursions: 3,
  waitlistCapacity: 300,
  ringCapacity: 100,
  tourRingOrdinal: 4,
  tourHost: "EMBAIXADORA",
  tourSparedBy: "MARECHAL",
  tourBattle: false,
  exclusiveChestLevel: 5,
  chestQualifiesLevel: 5,
  chestUsableNextIncursion: true,
  cardAQualifiesForArukheea: true,
  cardAIsArukheeaPassport: true,
  cardAOptional: true,
  cardAGrantsXp: false,
  cardAGrantsGlory: false,
  cardAGrantsGuildBenefit: false,
  cardAMinimumCkesalthRings: 1,
  productionEnabled: false,
});

export interface CkesalthSchedule {
  seasonId: string;
  protocolVersion: string;
  priadusLastRingEndsAt: string;
  startsAt: string;
  waitlistOpensAt: string;
  milestones: WarMilestone[];
}

/** Cronograma de Ckesalth: início 30 min após o último Ring de Priadus;
 * Lista de Espera das 3 primeiras incursões abre faltando 4 min. */
export function createCkesalthSchedule(input: {
  seasonId: string;
  priadusLastRingEndsAt: string;
}): CkesalthSchedule {
  const priadusEndMs = parseTime(input.priadusLastRingEndsAt, "INVALID_PRIADUS_END_TIME");
  const startsMs = priadusEndMs + CKESALTH_FLOW.startsAfterPriadusLastRingMinutes * 60 * 1000;
  const waitlistMs = startsMs - CKESALTH_FLOW.waitlistOpensMinutesBeforeStart * 60 * 1000;
  const at = (ms: number) => new Date(ms).toISOString();
  return {
    seasonId: input.seasonId,
    protocolVersion: WAR_PROTOCOL.version,
    priadusLastRingEndsAt: at(priadusEndMs),
    startsAt: at(startsMs),
    waitlistOpensAt: at(waitlistMs),
    milestones: [
      {
        type: "CKESALTH_WAITLIST_OPENS",
        scheduledAt: at(waitlistMs),
        idempotencyKey: `${input.seasonId}:CKESALTH_WAITLIST_OPENS`,
      },
      {
        type: "CKESALTH_STARTS",
        scheduledAt: at(startsMs),
        idempotencyKey: `${input.seasonId}:CKESALTH_STARTS`,
      },
    ],
  };
}

export interface CkesalthAssignment {
  accountId: string;
  ringOrdinal: number;
  kind: "WAITLIST_BATTLE" | "MIO_BATTLE" | "TOUR";
  exclusiveChestLevel: number | null;
  qualifiesLevel: number | null;
  cardA: boolean;
  qualifiedForArukheea: boolean;
}

/**
 * Atribuição por ordem de chegada (servidor é a autoridade da ordem):
 * 300 primeiros = Lista de Espera dos Rings 1–3; demais = MIO 100/Ring.
 * O 4º Ring é tour sem batalha: Baú Exclusivo nível 5, qualificação nível 5
 * e Card A — passaporte para Arukheea, exceção expressa ao mínimo de
 * 3 Rings. Conta duplicada ocupa uma vaga só.
 */
export function assignCkesalthRings(
  registrationsInArrivalOrder: readonly string[],
): CkesalthAssignment[] {
  const seen = new Set<string>();
  const assignments: CkesalthAssignment[] = [];
  for (const accountId of registrationsInArrivalOrder) {
    if (seen.has(accountId)) continue;
    seen.add(accountId);
    const seat = assignments.length;
    const ringOrdinal = Math.floor(seat / CKESALTH_FLOW.ringCapacity) + 1;
    const isTour = ringOrdinal === CKESALTH_FLOW.tourRingOrdinal;
    assignments.push({
      accountId,
      ringOrdinal,
      kind: isTour ? "TOUR" : seat < CKESALTH_FLOW.waitlistCapacity ? "WAITLIST_BATTLE" : "MIO_BATTLE",
      exclusiveChestLevel: isTour ? CKESALTH_FLOW.exclusiveChestLevel : null,
      qualifiesLevel: isTour ? CKESALTH_FLOW.chestQualifiesLevel : null,
      cardA: isTour,
      qualifiedForArukheea: isTour,
    });
  }
  return assignments;
}

/**
 * Avanço Ckesalth → Arukheea: mínimo de 3 Rings reais, OU Card A do tour do
 * 4º Ring — passaporte para Arukheea, que qualifica mesmo com apenas
 * 1 Ring (exceção expressa de Lucas à regra dos 3). Sem um dos dois, não avança; deserção segue `evaluateWorldObligation`.
 */
export type CardAChoice = "USE_PASSPORT" | "DECLINE_AND_INSIST_INCURSIONS";

export function evaluateCkesalthAdvancement(input: {
  realParticipations: number;
  hasCardA?: boolean;
  /** Card A é opcional: recusar o passaporte e insistir nas incursões é
   * escolha registrada do jogador; nesse caminho só os 3 Rings reais
   * qualificam. O Card A em si não concede XP, glória nem benefício de
   * guilda — é passaporte, não recompensa de progressão. */
  cardAChoice?: CardAChoice;
}): {
  qualifiedForArukheea: boolean;
  reason: "MINIMUM_3_RINGS" | "CARD_A" | "NOT_QUALIFIED";
  cardAChoice: CardAChoice | null;
  cardAUsed: boolean;
} {
  const done =
    Number.isSafeInteger(input.realParticipations) && input.realParticipations > 0
      ? input.realParticipations
      : 0;
  const choice = input.hasCardA === true ? (input.cardAChoice ?? "USE_PASSPORT") : null;
  if (done >= WAR_PROTOCOL.worldMinimums.Ckesalth) {
    return {
      qualifiedForArukheea: true,
      reason: "MINIMUM_3_RINGS",
      cardAChoice: choice,
      cardAUsed: false,
    };
  }
  if (
    input.hasCardA === true &&
    choice === "USE_PASSPORT" &&
    done >= CKESALTH_FLOW.cardAMinimumCkesalthRings
  ) {
    return { qualifiedForArukheea: true, reason: "CARD_A", cardAChoice: choice, cardAUsed: true };
  }
  return {
    qualifiedForArukheea: false,
    reason: "NOT_QUALIFIED",
    cardAChoice: choice,
    cardAUsed: false,
  };
}

/**
 * Fluxo de Arukheea — cânone de Lucas (2026-12-27), inteiro teor em
 * `Docs/guerra/Fluxo_Arukheea_v1.md`. Spec pura gated: nenhum cronograma ao
 * vivo, lista em produção, vídeo/áudio do Marechal, guildas desfeitas em
 * produção, baú ou Card do Marechal nasce daqui.
 *
 * Reconciliação pendente de Lucas: este fluxo declara as guildas desfeitas
 * já na abertura de Arukheea (cada um por si, sem aliados, sem proteção de
 * fogo amigo); o DDT registrado antes dissolve alianças na entrada e
 * encerra a proteção no dia 5/7. Qual marco governa a produção é decisão
 * de Lucas — esta spec registra o cânone novo sem alterar o DDT.
 */
export const ARUKHEEA_FLOW = Object.freeze({
  state: "gated_spec_only",
  canonDate: "2026-12-27",
  startsAfterCkesalthLastRingMinutes: 30,
  scheduleScreenFlashSeconds: 2,
  marechalMessageEveryMinutes: 3,
  marechalLiveActionReady: false,
  guildsDissolvedAtOpening: true,
  alliesAllowed: false,
  friendlyFireProtection: false,
  soloOnly: true,
  singleSurvivor: true,
  waitlistOpensMinutesBeforeStart: 3,
  waitlistIncursions: 7,
  waitlistCapacity: 700,
  ringCapacity: 100,
  tourRingOrdinal: 7,
  tourHost: "MARECHAL",
  tourSparedBy: "MARECHAL",
  tourBattle: false,
  exclusiveChestLevel: 7,
  chestQualifiesLevel: 7,
  chestUsableNextIncursion: true,
  marechalCardAdditionalRings: 2,
  marechalCardIsOnlyExceptionToOfficialArukheeaRule: true,
  marechalCardQualifiesForFinalRingAfterSurviving: true,
  productionEnabled: false,
});

export interface ArukheeaSchedule {
  seasonId: string;
  protocolVersion: string;
  ckesalthLastRingEndsAt: string;
  startsAt: string;
  waitlistOpensAt: string;
  milestones: WarMilestone[];
}

/** Cronograma de Arukheea: início 30 min após o último Ring de Ckesalth;
 * Lista de Espera das 7 primeiras incursões abre faltando 3 min. */
export function createArukheeaSchedule(input: {
  seasonId: string;
  ckesalthLastRingEndsAt: string;
}): ArukheeaSchedule {
  const ckesalthEndMs = parseTime(input.ckesalthLastRingEndsAt, "INVALID_CKESALTH_END_TIME");
  const startsMs = ckesalthEndMs + ARUKHEEA_FLOW.startsAfterCkesalthLastRingMinutes * 60 * 1000;
  const waitlistMs = startsMs - ARUKHEEA_FLOW.waitlistOpensMinutesBeforeStart * 60 * 1000;
  const at = (ms: number) => new Date(ms).toISOString();
  return {
    seasonId: input.seasonId,
    protocolVersion: WAR_PROTOCOL.version,
    ckesalthLastRingEndsAt: at(ckesalthEndMs),
    startsAt: at(startsMs),
    waitlistOpensAt: at(waitlistMs),
    milestones: [
      {
        type: "ARUKHEEA_WAITLIST_OPENS",
        scheduledAt: at(waitlistMs),
        idempotencyKey: `${input.seasonId}:ARUKHEEA_WAITLIST_OPENS`,
      },
      {
        type: "ARUKHEEA_STARTS",
        scheduledAt: at(startsMs),
        idempotencyKey: `${input.seasonId}:ARUKHEEA_STARTS`,
      },
    ],
  };
}

export interface ArukheeaAssignment {
  accountId: string;
  ringOrdinal: number;
  kind: "WAITLIST_BATTLE" | "MIO_BATTLE" | "TOUR";
  guildsDissolved: boolean;
  soloOnly: boolean;
  exclusiveChestLevel: number | null;
  qualifiesLevel: number | null;
  marechalCard: boolean;
  marechalCardAdditionalRings: number;
}

/**
 * Atribuição por ordem de chegada (servidor é a autoridade da ordem):
 * 700 primeiros = Lista de Espera das 7 primeiras incursões; demais = MIO
 * 100/Ring. A 7ª incursão é tour sem batalha conduzido pelo Marechal: Baú
 * Exclusivo nível 7, qualificação nível 7 e Card do Marechal. Guildas
 * desfeitas valem para todos: cada um por si. Conta duplicada ocupa uma
 * vaga só.
 */
export function assignArukheeaRings(
  registrationsInArrivalOrder: readonly string[],
): ArukheeaAssignment[] {
  const seen = new Set<string>();
  const assignments: ArukheeaAssignment[] = [];
  for (const accountId of registrationsInArrivalOrder) {
    if (seen.has(accountId)) continue;
    seen.add(accountId);
    const seat = assignments.length;
    const ringOrdinal = Math.floor(seat / ARUKHEEA_FLOW.ringCapacity) + 1;
    const isTour = ringOrdinal === ARUKHEEA_FLOW.tourRingOrdinal;
    assignments.push({
      accountId,
      ringOrdinal,
      kind: isTour ? "TOUR" : seat < ARUKHEEA_FLOW.waitlistCapacity ? "WAITLIST_BATTLE" : "MIO_BATTLE",
      guildsDissolved: ARUKHEEA_FLOW.guildsDissolvedAtOpening,
      soloOnly: ARUKHEEA_FLOW.soloOnly,
      exclusiveChestLevel: isTour ? ARUKHEEA_FLOW.exclusiveChestLevel : null,
      qualifiesLevel: isTour ? ARUKHEEA_FLOW.chestQualifiesLevel : null,
      marechalCard: isTour,
      marechalCardAdditionalRings: isTour ? ARUKHEEA_FLOW.marechalCardAdditionalRings : 0,
    });
  }
  return assignments;
}

/**
 * Classificação ao último Ring de Arukheea: mínimo geral de 5 Rings reais,
 * OU Card do Marechal com sobrevivência aos apenas outros 2 Rings que o
 * Card qualifica — sobrevivendo aos dois, classificação automática ao
 * último Ring, onde haverá apenas um sobrevivente. O Card do Marechal é
 * a ÚNICA exceção à regra oficial de Arukheea (cânone de Lucas,
 * 2026-12-27): nenhuma outra exceção qualifica ao último Ring. A
 * qualificação normal ao último Ring além do mínimo segue decisão de Lucas.
 */
export function evaluateArukheeaFinalQualification(input: {
  realParticipations: number;
  hasMarechalCard?: boolean;
  survivedAdditionalRings?: number;
}): {
  qualifiedForFinalRing: boolean;
  reason: "MINIMUM_5_RINGS" | "MARECHAL_CARD" | "NOT_QUALIFIED";
  marechalCardUsed: boolean;
} {
  const done =
    Number.isSafeInteger(input.realParticipations) && input.realParticipations > 0
      ? input.realParticipations
      : 0;
  const survived =
    Number.isSafeInteger(input.survivedAdditionalRings) &&
    (input.survivedAdditionalRings as number) > 0
      ? (input.survivedAdditionalRings as number)
      : 0;
  if (done >= WAR_PROTOCOL.worldMinimums.Arukheea) {
    return { qualifiedForFinalRing: true, reason: "MINIMUM_5_RINGS", marechalCardUsed: false };
  }
  if (
    input.hasMarechalCard === true &&
    survived >= ARUKHEEA_FLOW.marechalCardAdditionalRings
  ) {
    return { qualifiedForFinalRing: true, reason: "MARECHAL_CARD", marechalCardUsed: true };
  }
  return { qualifiedForFinalRing: false, reason: "NOT_QUALIFIED", marechalCardUsed: false };
}
