import assert from "node:assert/strict";
import test from "node:test";

import {
  REWARD_PROTOCOL,
  advanceRewardState,
  assertNoFinancialPayload,
  complianceComplete,
  evaluateRewardOffer,
  freezeChampionLot,
} from "../../server/game/rewardProtocol.ts";

const snapshot = {
  campaignId: "guerra-1",
  accountId: "acc-1",
  position: 1,
  gloryKrc: 1000,
  rulesVersion: "v1",
  matchIds: ["m1"],
};

test("recompensa: nasce lore/gated, sem oferta, conversão, saque ou carteira", () => {
  assert.equal(REWARD_PROTOCOL.mode, "lore");
  assert.equal(REWARD_PROTOCOL.liveOfferEnabled, false);
  assert.equal(REWARD_PROTOCOL.conversionEnabled, false);
  assert.equal(REWARD_PROTOCOL.withdrawalEnabled, false);
  assert.equal(REWARD_PROTOCOL.walletCollectionEnabled, false);
  assert.equal(complianceComplete(REWARD_PROTOCOL.compliance), false);
});

test("recompensa: lote de Glória bloqueado, idempotente e não gastável", () => {
  const a = freezeChampionLot(snapshot);
  const b = freezeChampionLot(snapshot);
  assert.equal(a.lotId, b.lotId);
  assert.equal(a.blocked, true);
  assert.equal(a.spendable, false);
  assert.equal(a.transferable, false);
  assert.equal(a.convertible, false);
  assert.throws(() => freezeChampionLot({ ...snapshot, gloryKrc: -1 }));
});

test("recompensa: trilha interna termina bloqueada, nunca em oferta", () => {
  let s = advanceRewardState("LORE_ONLY");
  s = advanceRewardState(s);
  s = advanceRewardState(s);
  s = advanceRewardState(s);
  assert.equal(s, "OFFER_BLOCKED_NO_COMPLIANCE");
  assert.throws(() => advanceRewardState(s));
});

test("recompensa: oferta recusada sem compliance e sem camada financeira", () => {
  assert.equal(evaluateRewardOffer(REWARD_PROTOCOL.compliance).offerOpen, false);
  const full = {
    legalApproved: true, rulesPublished: true, backingSegregated: true,
    buyerEntityIdentified: true, kycAmlReady: true, custodianApproved: true,
  };
  assert.deepEqual(evaluateRewardOffer(full), {
    offerOpen: false, reason: "FINANCIAL_LAYER_NOT_AUTHORIZED",
  });
});

test("recompensa: payload financeiro ou segredo é recusado", () => {
  assert.equal(assertNoFinancialPayload({ campaignId: "guerra-1" }), true);
  for (const key of ["usd", "usdt", "walletAddress", "seed", "privateKey", "payout"]) {
    assert.throws(() => assertNoFinancialPayload({ [key]: "x" }));
  }
});
