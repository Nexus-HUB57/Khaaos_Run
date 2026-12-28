import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ARUKHEEA_FLOW,
  CKESALTH_FLOW,
  WAR_CONTENT_MANIFEST,
  WAR_PROTOCOL,
  assignArukheeaRings,
  assignCkesalthRings,
  countEligibleEnlistments,
  createArukheeaSchedule,
  createCkesalthSchedule,
  evaluateArukheeaFinalQualification,
  evaluateCkesalthAdvancement,
  createWarSchedule,
  dueWarMilestones,
  evaluateDeserterReturn,
  evaluateEnlistmentEntitlement,
  evaluateLiveMonetization,
  evaluateWorldObligation,
  milestoneReached,
  verifyWarContent,
} from "../../server/game/warProtocol.ts";

const root = new URL("../../", import.meta.url);

test("guerra: cânone novo supersede POJ 500k/24h e campanha 1 tentativa/dia sem apagar histórico", () => {
  assert.equal(WAR_PROTOCOL.eligibleTarget, 1_000_000);
  assert.equal(WAR_PROTOCOL.warStartDelayHours, 72);
  assert.equal(WAR_PROTOCOL.cigkvAccess, "AFTER_CONFIRMED_ENLISTMENT_PAYMENT");
  assert.deepEqual(WAR_PROTOCOL.supersededForOfficialWar, [
    "POJ_CIGKV_AT_500K",
    "POJ_WAR_24H_AFTER_1M",
    "CAMPAIGN_ONE_RANKED_ATTEMPT_PER_DAY",
  ]);
  assert.equal(WAR_PROTOCOL.historicalRulesPreserved, true);
  assert.equal(WAR_PROTOCOL.liveChargeEnabled, false);
  assert.equal(WAR_PROTOCOL.prizePromiseEnabled, false);
});

test("guerra: CIGKV só após pagamento confirmado test-only; redirect/pendente/revertido não libera", () => {
  const base = {
    accountId: "acc-1",
    seasonId: "war-1",
    purpose: "ENLISTMENT_FEE" as const,
    providerEventId: "evt-1",
    mode: "test" as const,
  };
  assert.deepEqual(
    evaluateEnlistmentEntitlement({ ...base, status: "pending" }),
    { cigkvAccess: false, scope: null, eligibleForCounter: false, reason: "PAYMENT_NOT_CONFIRMED" },
  );
  assert.equal(evaluateEnlistmentEntitlement({ ...base, status: "reversed" }).cigkvAccess, false);
  assert.equal(evaluateEnlistmentEntitlement({ ...base, status: "refunded" }).cigkvAccess, false);
  assert.deepEqual(
    evaluateEnlistmentEntitlement({ ...base, status: "confirmed" }),
    { cigkvAccess: true, scope: "test", eligibleForCounter: false, reason: "TEST_PAYMENT_CONFIRMED" },
  );
  // Cobrança live com compliance desligado é recusada, mesmo "confirmada".
  assert.deepEqual(
    evaluateEnlistmentEntitlement({ ...base, mode: "live", status: "confirmed" }),
    { cigkvAccess: false, scope: null, eligibleForCounter: false, reason: "LIVE_COMPLIANCE_DISABLED" },
  );
});

test("guerra: contador elegível deduplica conta/temporada e exclui test/revertido/duplicado", () => {
  const rec = (accountId: string, over: Record<string, unknown> = {}) => ({
    accountId,
    seasonId: "war-1",
    purpose: "ENLISTMENT_FEE" as const,
    providerEventId: `evt-${accountId}`,
    mode: "live" as const,
    status: "confirmed" as const,
    ...over,
  });
  const compliance = {
    legalApproved: true,
    termsPublished: true,
    paymentProviderLive: true,
    prizeFundedSegregated: true,
    kycAmlReady: true,
  };
  const records = [
    rec("a"),
    rec("a", { providerEventId: "evt-a-replay" }),
    rec("b"),
    rec("c", { mode: "test" }),
    rec("d", { status: "reversed" }),
    rec("e", { seasonId: "war-2" }),
    rec("f", { purpose: "DESERTER_MERCY_FEE" }),
  ];
  assert.equal(countEligibleEnlistments(records, { seasonId: "war-1", compliance }), 2);
  // Sem compliance live, nada conta para o marco real.
  assert.equal(countEligibleEnlistments(records, { seasonId: "war-1" }), 0);
  assert.equal(milestoneReached(999_999), false);
  assert.equal(milestoneReached(1_000_000), true);
});

test("guerra: cronograma +72h idempotente com marcos 48/24/60min", () => {
  const milestoneAt = "2027-01-01T00:00:00.000Z";
  const first = createWarSchedule({ seasonId: "war-1", milestoneReachedAt: milestoneAt });
  assert.equal(first.created, true);
  assert.equal(first.schedule.startsAt, "2027-01-04T00:00:00.000Z");
  assert.deepEqual(
    first.schedule.milestones.map((m) => [m.type, m.scheduledAt]),
    [
      ["MANUAL_DO_ZHEERS", "2027-01-02T00:00:00.000Z"],
      ["BARBURHEN_MANUSCRIPT", "2027-01-03T00:00:00.000Z"],
      ["WAITLIST_OPENS", "2027-01-03T23:00:00.000Z"],
      ["WAR_STARTS", "2027-01-04T00:00:00.000Z"],
    ],
  );
  // Retry/reinício com relógio posterior não desloca o cronograma publicado.
  const retry = createWarSchedule({
    seasonId: "war-1",
    milestoneReachedAt: "2027-01-02T12:00:00.000Z",
    existingSchedule: first.schedule,
  });
  assert.equal(retry.created, false);
  assert.deepEqual(retry.schedule, first.schedule);
  assert.throws(
    () => createWarSchedule({ seasonId: "war-2", milestoneReachedAt: "not-a-date" }),
    /INVALID_MILESTONE_TIME/,
  );

  const due = dueWarMilestones(first.schedule, "2027-01-03T00:00:00.000Z", new Set());
  assert.deepEqual(due.map((m) => m.type), ["MANUAL_DO_ZHEERS", "BARBURHEN_MANUSCRIPT"]);
  const afterFire = dueWarMilestones(
    first.schedule,
    "2027-01-03T00:00:00.000Z",
    new Set(due.map((m) => m.idempotencyKey)),
  );
  assert.deepEqual(afterFire, []);
});

test("guerra: Manual e manuscrito versionados com hash conferível no repo", () => {
  assert.equal(WAR_CONTENT_MANIFEST.length, 2);
  for (const entry of WAR_CONTENT_MANIFEST) {
    const content = readFileSync(new URL(entry.path, root), "utf8");
    assert.equal(createHash("sha256").update(content).digest("hex"), entry.sha256, entry.path);
    assert.equal(verifyWarContent(entry.id, content), true);
    assert.equal(verifyWarContent(entry.id, `${content}\nadulterado`), false);
    assert.ok(entry.version.length > 0);
    assert.equal(entry.language, "pt-BR");
  }
  const manual = readFileSync(new URL("Docs/guerra/Manual_do_Zheers_v1.md", root), "utf8");
  for (const section of ["Hierarquia de combate", "Arsenal", "Especializações", "Mundos", "Dicas de combate"]) {
    assert.match(manual, new RegExp(section));
  }
  const manuscript = readFileSync(new URL("Docs/guerra/Manuscrito_Barburhen_v1.md", root), "utf8");
  assert.match(manuscript, /sem armas de fogo utilizáveis/i);
  assert.match(manuscript, /2 kits médicos/);
  assert.match(manuscript, /faca no coldre/i);
});

test("guerra: obrigações 1/2/3/5 e deserção só sem cumprimento, sem excuse e sem eliminação", () => {
  assert.deepEqual(WAR_PROTOCOL.worldMinimums, {
    Barburhen: 1,
    Priadus: 2,
    Ckesalth: 3,
    Arukheea: 5,
  });
  const pending = evaluateWorldObligation({ world: "Priadus", realParticipations: 1, deadlinePassed: false });
  assert.deepEqual(pending, { world: "Priadus", minimum: 2, remaining: 1, status: "PENDING" });
  assert.equal(
    evaluateWorldObligation({ world: "Priadus", realParticipations: 2, deadlinePassed: true }).status,
    "FULFILLED",
  );
  assert.equal(
    evaluateWorldObligation({ world: "Arukheea", realParticipations: 4, deadlinePassed: true }).status,
    "DESERTER",
  );
  assert.equal(
    evaluateWorldObligation({
      world: "Arukheea",
      realParticipations: 0,
      deadlinePassed: true,
      platformExcused: true,
    }).status,
    "EXCUSED",
  );
  assert.equal(
    evaluateWorldObligation({
      world: "Ckesalth",
      realParticipations: 0,
      deadlinePassed: true,
      eliminated: true,
    }).status,
    "ELIMINATED",
  );
});

test("guerra: retorno do desertor US$1+US$5 gated, só próxima Guerra e após 4 semanas", () => {
  const input = {
    desertedSeasonId: "war-1",
    targetSeasonId: "war-2",
    desertedAt: "2027-02-01T00:00:00.000Z",
    targetStartsAt: "2027-03-05T00:00:00.000Z",
  };
  const gated = evaluateDeserterReturn(input);
  assert.equal(gated.chargeAllowed, false);
  assert.equal(gated.reason, "LIVE_COMPLIANCE_DISABLED");
  assert.equal(gated.totalUsdCents, 600);
  assert.equal(evaluateDeserterReturn({ ...input, targetSeasonId: "war-1" }).reason, "SAME_SEASON");
  assert.equal(
    evaluateDeserterReturn({ ...input, targetStartsAt: "2027-02-20T00:00:00.000Z" }).reason,
    "NEXT_WAR_TOO_SOON",
  );
});

test("guerra: nenhuma cobrança ou promessa de prêmio live com compliance desligado", () => {
  for (const kind of ["ENLISTMENT_FEE", "DESERTER_RETURN", "PRIZE_PROMISE"] as const) {
    const decision = evaluateLiveMonetization({ kind });
    assert.equal(decision.allowed, false, kind);
    assert.ok(decision.missing.length > 0, kind);
  }
  const allReady = {
    legalApproved: true,
    termsPublished: true,
    paymentProviderLive: true,
    prizeFundedSegregated: true,
    kycAmlReady: true,
  };
  assert.equal(evaluateLiveMonetization({ kind: "PRIZE_PROMISE", compliance: allReady }).allowed, true);
  assert.equal(
    evaluateLiveMonetization({
      kind: "PRIZE_PROMISE",
      compliance: { ...allReady, prizeFundedSegregated: false },
    }).allowed,
    false,
  );
});

test("guerra: documento canônico registra supersessão, gates e pendências sem promessa", () => {
  const doc = readFileSync(new URL("Docs/Protocolo_Guerra_KR.md", root), "utf8");
  assert.match(doc, /supersede/i);
  assert.match(doc, /500\.000/);
  assert.match(doc, /1 tentativa ranqueada por dia/);
  assert.match(doc, /72 horas/);
  assert.match(doc, /nenhuma cobrança real/i);
  assert.match(doc, /não é promessa de prêmio/i);
  assert.match(doc, /vídeo\/áudio.*não.*pront/i);
});

test("ckesalth: fluxo gated/spec-only, sem produção nem live action pronto", () => {
  assert.equal(CKESALTH_FLOW.state, "gated_spec_only");
  assert.equal(CKESALTH_FLOW.productionEnabled, false);
  assert.equal(CKESALTH_FLOW.kingLiveActionReady, false);
  assert.equal(CKESALTH_FLOW.startsAfterPriadusLastRingMinutes, 30);
  assert.equal(CKESALTH_FLOW.scheduleScreenFlashSeconds, 2);
  assert.equal(CKESALTH_FLOW.kingMessageEveryMinutes, 3);
  assert.equal(CKESALTH_FLOW.waitlistOpensMinutesBeforeStart, 4);
  assert.equal(CKESALTH_FLOW.waitlistCapacity, 300);
  assert.equal(CKESALTH_FLOW.ringCapacity, 100);
  assert.equal(CKESALTH_FLOW.tourRingOrdinal, 4);
  assert.equal(CKESALTH_FLOW.tourBattle, false);
  assert.equal(CKESALTH_FLOW.exclusiveChestLevel, 5);
  assert.equal(CKESALTH_FLOW.cardAIsArukheeaPassport, true);
  assert.equal(WAR_PROTOCOL.liveChargeEnabled, false);
  assert.equal(WAR_PROTOCOL.prizePromiseEnabled, false);
});

test("ckesalth: cronograma 30 min após Priadus, lista abre faltando 4 min", () => {
  const schedule = createCkesalthSchedule({
    seasonId: "war-1",
    priadusLastRingEndsAt: "2027-01-10T20:00:00.000Z",
  });
  assert.equal(schedule.startsAt, "2027-01-10T20:30:00.000Z");
  assert.equal(schedule.waitlistOpensAt, "2027-01-10T20:26:00.000Z");
  assert.deepEqual(
    schedule.milestones.map((m) => [m.type, m.idempotencyKey]),
    [
      ["CKESALTH_WAITLIST_OPENS", "war-1:CKESALTH_WAITLIST_OPENS"],
      ["CKESALTH_STARTS", "war-1:CKESALTH_STARTS"],
    ],
  );
  assert.throws(
    () => createCkesalthSchedule({ seasonId: "war-1", priadusLastRingEndsAt: "x" }),
    /INVALID_PRIADUS_END_TIME/,
  );
});

test("ckesalth: 300 da lista nos Rings 1-3, 4º Ring tour com Baú nível 5 e Card A", () => {
  const ids = Array.from({ length: 450 }, (_, i) => `acc-${i}`);
  const assigned = assignCkesalthRings([...ids, "acc-0"]);
  assert.equal(assigned.length, 450);
  assert.equal(assigned.filter((a) => a.kind === "WAITLIST_BATTLE").length, 300);
  assert.deepEqual(
    [0, 99, 100, 299].map((i) => assigned[i].ringOrdinal),
    [1, 1, 2, 3],
  );
  const tour = assigned.filter((a) => a.kind === "TOUR");
  assert.equal(tour.length, 100);
  assert.ok(tour.every((a) => a.ringOrdinal === 4 && a.cardA && a.qualifiedForArukheea));
  assert.ok(tour.every((a) => a.exclusiveChestLevel === 5 && a.qualifiesLevel === 5));
  const mio = assigned.filter((a) => a.kind === "MIO_BATTLE");
  assert.equal(mio.length, 50);
  assert.ok(mio.every((a) => a.ringOrdinal === 5 && !a.cardA));
  assert.ok(assigned.slice(0, 300).every((a) => !a.cardA && a.exclusiveChestLevel === null));
});

test("ckesalth: avanço a Arukheea por 3 Rings ou Card A com 1 Ring", () => {
  assert.deepEqual(evaluateCkesalthAdvancement({ realParticipations: 3 }), {
    qualifiedForArukheea: true,
    reason: "MINIMUM_3_RINGS",
    cardAChoice: null,
    cardAUsed: false,
  });
  assert.deepEqual(evaluateCkesalthAdvancement({ realParticipations: 1, hasCardA: true }), {
    qualifiedForArukheea: true,
    reason: "CARD_A",
    cardAChoice: "USE_PASSPORT",
    cardAUsed: true,
  });
  // Card A opcional: recusar o passaporte e insistir nas incursões não
  // qualifica com 1 Ring; a escolha fica registrada e nada é consumido.
  assert.deepEqual(
    evaluateCkesalthAdvancement({
      realParticipations: 1,
      hasCardA: true,
      cardAChoice: "DECLINE_AND_INSIST_INCURSIONS",
    }),
    {
      qualifiedForArukheea: false,
      reason: "NOT_QUALIFIED",
      cardAChoice: "DECLINE_AND_INSIST_INCURSIONS",
      cardAUsed: false,
    },
  );
  assert.equal(CKESALTH_FLOW.cardAOptional, true);
  assert.equal(CKESALTH_FLOW.cardAGrantsXp, false);
  assert.equal(CKESALTH_FLOW.cardAGrantsGlory, false);
  assert.equal(CKESALTH_FLOW.cardAGrantsGuildBenefit, false);
  assert.equal(
    evaluateCkesalthAdvancement({ realParticipations: 2 }).qualifiedForArukheea,
    false,
  );
  assert.equal(
    evaluateCkesalthAdvancement({ realParticipations: 0, hasCardA: true }).qualifiedForArukheea,
    false,
  );
});

test("ckesalth: documento do fluxo em inteiro teor, gated", () => {
  const flow = readFileSync(new URL("Docs/guerra/Fluxo_Ckesalth_v1.md", root), "utf8");
  assert.match(flow, /30 minutos após o último Ring de Priadus/);
  assert.match(flow, /NÃO PERCAM A INCURSÃO/);
  assert.match(flow, /Declaro aberto a lista de Espera das 3 primeiras incursões em Ckesalth/);
  assert.match(flow, /Baú Exclusivo de Ckesalth Nível 5/);
  assert.match(flow, /Card A/);
  assert.match(flow, /passaporte\s+para Arukheea/);
  assert.match(flow, /exceção expressa à regra do mínimo de 3/);
  assert.match(flow, /Card A é opcional/);
  assert.match(flow, /não concede XP, glória nem benefício de guilda/);
  assert.match(flow, /gated\/spec-only/);
  assert.match(flow, /vídeo\/áudio do King ou da Embaixadora pronto/);
  const doc = readFileSync(new URL("Docs/Protocolo_Guerra_KR.md", root), "utf8");
  assert.match(doc, /Fluxo_Ckesalth_v1\.md/);
  assert.match(doc, /Fluxo_Arukheea_v1\.md/);
});

test("arukheea: fluxo gated/spec-only, guildas desfeitas, sem produção nem live action pronto", () => {
  assert.equal(ARUKHEEA_FLOW.state, "gated_spec_only");
  assert.equal(ARUKHEEA_FLOW.productionEnabled, false);
  assert.equal(ARUKHEEA_FLOW.marechalLiveActionReady, false);
  assert.equal(ARUKHEEA_FLOW.startsAfterCkesalthLastRingMinutes, 30);
  assert.equal(ARUKHEEA_FLOW.scheduleScreenFlashSeconds, 2);
  assert.equal(ARUKHEEA_FLOW.marechalMessageEveryMinutes, 3);
  assert.equal(ARUKHEEA_FLOW.guildsDissolvedAtOpening, true);
  assert.equal(ARUKHEEA_FLOW.alliesAllowed, false);
  assert.equal(ARUKHEEA_FLOW.friendlyFireProtection, false);
  assert.equal(ARUKHEEA_FLOW.soloOnly, true);
  assert.equal(ARUKHEEA_FLOW.singleSurvivor, true);
  assert.equal(ARUKHEEA_FLOW.waitlistOpensMinutesBeforeStart, 3);
  assert.equal(ARUKHEEA_FLOW.waitlistCapacity, 700);
  assert.equal(ARUKHEEA_FLOW.ringCapacity, 100);
  assert.equal(ARUKHEEA_FLOW.tourRingOrdinal, 7);
  assert.equal(ARUKHEEA_FLOW.tourHost, "MARECHAL");
  assert.equal(ARUKHEEA_FLOW.tourBattle, false);
  assert.equal(ARUKHEEA_FLOW.exclusiveChestLevel, 7);
  assert.equal(ARUKHEEA_FLOW.marechalCardAdditionalRings, 2);
  assert.equal(ARUKHEEA_FLOW.marechalCardIsOnlyExceptionToOfficialArukheeaRule, true);
  assert.equal(WAR_PROTOCOL.liveChargeEnabled, false);
  assert.equal(WAR_PROTOCOL.prizePromiseEnabled, false);
});

test("arukheea: cronograma 30 min após Ckesalth, lista abre faltando 3 min", () => {
  const schedule = createArukheeaSchedule({
    seasonId: "war-1",
    ckesalthLastRingEndsAt: "2027-01-17T20:00:00.000Z",
  });
  assert.equal(schedule.startsAt, "2027-01-17T20:30:00.000Z");
  assert.equal(schedule.waitlistOpensAt, "2027-01-17T20:27:00.000Z");
  assert.deepEqual(
    schedule.milestones.map((m) => [m.type, m.idempotencyKey]),
    [
      ["ARUKHEEA_WAITLIST_OPENS", "war-1:ARUKHEEA_WAITLIST_OPENS"],
      ["ARUKHEEA_STARTS", "war-1:ARUKHEEA_STARTS"],
    ],
  );
  assert.throws(
    () => createArukheeaSchedule({ seasonId: "war-1", ckesalthLastRingEndsAt: "x" }),
    /INVALID_CKESALTH_END_TIME/,
  );
});

test("arukheea: 600 de batalha na lista, 7ª incursão tour com Baú nível 7 e Card do Marechal", () => {
  const ids = Array.from({ length: 750 }, (_, i) => `acc-${i}`);
  const assigned = assignArukheeaRings([...ids, "acc-0"]);
  assert.equal(assigned.length, 750);
  assert.equal(assigned.filter((a) => a.kind === "WAITLIST_BATTLE").length, 600);
  assert.deepEqual(
    [0, 99, 100, 599, 600, 699, 700].map((i) => assigned[i].ringOrdinal),
    [1, 1, 2, 6, 7, 7, 8],
  );
  const tour = assigned.filter((a) => a.kind === "TOUR");
  assert.equal(tour.length, 100);
  assert.ok(tour.every((a) => a.ringOrdinal === 7 && a.marechalCard));
  assert.ok(tour.every((a) => a.exclusiveChestLevel === 7 && a.qualifiesLevel === 7));
  assert.ok(tour.every((a) => a.marechalCardAdditionalRings === 2));
  const mio = assigned.filter((a) => a.kind === "MIO_BATTLE");
  assert.equal(mio.length, 50);
  assert.ok(mio.every((a) => a.ringOrdinal === 8 && !a.marechalCard));
  assert.ok(assigned.every((a) => a.guildsDissolved && a.soloOnly));
  assert.ok(assigned.slice(0, 600).every((a) => !a.marechalCard && a.exclusiveChestLevel === null));
});

test("arukheea: último Ring por 5 Rings ou Card do Marechal sobrevivendo a 2", () => {
  assert.deepEqual(evaluateArukheeaFinalQualification({ realParticipations: 5 }), {
    qualifiedForFinalRing: true,
    reason: "MINIMUM_5_RINGS",
    marechalCardUsed: false,
  });
  assert.deepEqual(
    evaluateArukheeaFinalQualification({
      realParticipations: 1,
      hasMarechalCard: true,
      survivedAdditionalRings: 2,
    }),
    { qualifiedForFinalRing: true, reason: "MARECHAL_CARD", marechalCardUsed: true },
  );
  assert.equal(
    evaluateArukheeaFinalQualification({
      realParticipations: 1,
      hasMarechalCard: true,
      survivedAdditionalRings: 1,
    }).qualifiedForFinalRing,
    false,
  );
  assert.equal(
    evaluateArukheeaFinalQualification({ realParticipations: 4 }).qualifiedForFinalRing,
    false,
  );
  assert.equal(
    evaluateArukheeaFinalQualification({
      realParticipations: 0,
      survivedAdditionalRings: 2,
    }).qualifiedForFinalRing,
    false,
  );
});

test("arukheea: documento do fluxo em inteiro teor, gated, Marechal dissolve na abertura governa", () => {
  const flow = readFileSync(new URL("Docs/guerra/Fluxo_Arukheea_v1.md", root), "utf8");
  assert.match(flow, /30 minutos após o último Ring de Ckesalth/);
  assert.match(flow, /VENCI PORQUE FUI O MAIS PREPARADO PARA VENCER O CAOS/);
  assert.match(flow, /declaro que as Guildas sejam desfeitas/);
  assert.match(flow, /VOCÊ ESTÁ SOZINHO/);
  assert.match(flow, /Declaro aberto a lista de Espera das 7 primeiras incursões em Arukhea/);
  assert.match(flow, /700 primeiras inscrições/);
  assert.match(flow, /Baú Exclusivo de Arukheea Nível 7/);
  assert.match(flow, /Card do Marechal/);
  assert.match(flow, /apenas outros 2 Rings/);
  assert.match(flow, /única exceção à regra\s+oficial de Arukheea/);
  assert.match(flow, /apenas um sobrevivente/);
  assert.match(flow, /gated\/spec-only/);
  assert.match(flow, /vídeo\/áudio do Marechal pronto/);
  assert.match(flow, /Marechal dissolve na abertura\s+governa/);
  assert.doesNotMatch(flow, /Reconciliação pendente de Lucas/);
  const doc = readFileSync(new URL("Docs/Protocolo_Guerra_KR.md", root), "utf8");
  assert.match(doc, /Fluxo_Arukheea_v1\.md/);
  assert.match(doc, /Guildas desfeitas/);
  assert.match(doc, /quatro fluxos de mundo/);
});

test("cards: referência oficial dos Cards de exceção, gated, Arukheea e Marechal preservados", () => {
  const cards = readFileSync(
    new URL("Docs/guerra/Cards_Excecao_Referencia_Oficial_v1.md", root),
    "utf8",
  );
  assert.match(cards, /Card A/);
  assert.match(cards, /Card do Marechal/);
  assert.match(cards, /única exceção à Regra Oficial de Arukheea/);
  assert.match(cards, /gated\/spec-only/);
  assert.match(cards, /5eca6abd14e4747bfa668285c81edbb08ee6a1d1e7cc0631f975cd73dd395f88/);
  assert.match(cards, /Fluxo_Arukheea_v1\.md/);
  assert.match(cards, /Marechal dissolve na abertura governa/);
  assert.doesNotMatch(cards, /ainda\s+não na main/);
  const doc = readFileSync(new URL("Docs/Protocolo_Guerra_KR.md", root), "utf8");
  assert.match(doc, /Cards_Excecao_Referencia_Oficial_v1\.md/);
  assert.match(doc, /Fluxo_Arukheea_v1\.md/);
  assert.match(doc, /Marechal dissolve na abertura governa/);
  const ckesalth = readFileSync(new URL("Docs/guerra/Fluxo_Ckesalth_v1.md", root), "utf8");
  assert.match(ckesalth, /Cards_Excecao_Referencia_Oficial_v1\.md/);
  assert.match(ckesalth, /Fluxo_Arukheea_v1\.md/);
});
