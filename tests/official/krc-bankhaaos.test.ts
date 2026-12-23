import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  KRC_ACCOUNTS,
  KRC_COIN,
  KRC_RULES,
  formatKrcAmount,
  formatKrcMinorUnits,
  sumKrcAmounts,
} from "../../shared/krc";
import { fromMinorUnits, toMinorUnits } from "../../shared/money";

test("KRC é a moeda exclusiva do jogo, sem promessa de dinheiro real", () => {
  assert.equal(KRC_COIN.name, "Khaaos Run Coin");
  assert.equal(KRC_COIN.code, "KRC");
  assert.equal(KRC_COIN.house, "Bankhaaos");
  assert.equal(KRC_COIN.internalOnly, true);
  assert.equal(KRC_COIN.redeemable, false);
  assert.equal(KRC_COIN.externalQuote, false);
  assert.equal(KRC_COIN.realMoneyPromise, false);
  assert.match(KRC_COIN.emblemAsset, /kr-emblem-official\.jpg$/);
});

test("1 KRC = 100 centi-KRC e a escala é a mesma de shared/money", () => {
  assert.equal(KRC_COIN.minorPerUnit, 100n);
  assert.equal(toMinorUnits("1.00"), KRC_COIN.minorPerUnit);
  assert.equal(fromMinorUnits(KRC_COIN.minorPerUnit), "1.00");
  assert.throws(() => toMinorUnits("0.001"), /duas casas decimais/);
});

test("três cofres da mesma moeda, com códigos de ledger do SSOT", () => {
  assert.deepEqual(KRC_ACCOUNTS.map((a) => a.ledgerCode),
    ["wallet.weapons", "wallet.bonus", "wallet.fbm"]);
  assert.match(KRC_ACCOUNTS[2].name, /Fundo Battle Million/);
  assert.ok(KRC_RULES.some((r) => /Idempotency-Key/.test(r)));
});

test("formatação pt-BR exata, sem float e sem zero fake", () => {
  assert.equal(formatKrcMinorUnits(123456n), "1.234,56");
  assert.equal(formatKrcMinorUnits(5n), "0,05");
  assert.equal(formatKrcMinorUnits(-100n), "-1,00");
  assert.equal(formatKrcAmount("1234.5"), "1.234,50");
  assert.equal(formatKrcAmount("0"), "0,00");
  assert.equal(formatKrcAmount(undefined), null);
  assert.equal(formatKrcAmount("lixo"), null);
  assert.equal(formatKrcAmount("1.005"), null);
  assert.equal(sumKrcAmounts(["100.10", "0.20", "999.70"]), "1.100,00");
  assert.equal(sumKrcAmounts(["100.10", undefined]), null);
});

test("Bankhaaos exibe a moeda e o cofre, sem inventar saldo", () => {
  const page = readFileSync(new URL("../../client/src/pages/bank.tsx", import.meta.url), "utf8");
  assert.match(page, /bk-vault/);
  assert.match(page, /KRC_COIN\.emblemAsset/);
  assert.match(page, /moeda exclusiva do Khaaos Run/);
  assert.match(page, /EXTRATO DO COFRE/);
  assert.match(page, /Nenhum valor é exibido sem confirmação/);
  assert.doesNotMatch(page, /balance \|\| "0"/);
  assert.doesNotMatch(page, /U\$1,?000,?000|prêmio em dinheiro|saque disponível/i);
  const css = readFileSync(new URL("../../client/src/pages/bank.css", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width:760px\)/);
  assert.match(css, /\.bk-coin/);
});
