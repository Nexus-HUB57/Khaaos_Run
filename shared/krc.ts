/**
 * KRC — moeda oficial e exclusiva do Khaaos Run.
 *
 * Esta é a definição canônica consumida por cliente e servidor. KRC é
 * saldo interno de jogo: não é criptomoeda, não tem cotação externa, não
 * é resgatável e não promete dinheiro real. O Bankhaaos é a casa da KRC;
 * o livro financeiro é o ledger double-entry do servidor
 * (`economy_ledger_entries`, ver docs/ECONOMY_LEDGER_SSOT.md).
 */
export const KRC_COIN = Object.freeze({
  name: "Khaaos Run Coin",
  code: "KRC",
  symbol: "KRC",
  emblemAsset: "/brand/kr-emblem-official.jpg",
  house: "Bankhaaos",
  /** 1 KRC = 100 centi-KRC; toda aritmética usa minor units inteiros. */
  minorScale: 2,
  minorPerUnit: 100n,
  minorName: "centi-KRC",
  internalOnly: true,
  redeemable: false,
  externalQuote: false,
  realMoneyPromise: false,
} as const);

export const KRC_MINOR_SCALE = KRC_COIN.minorScale;
export const KRC_MINOR_PER_UNIT = KRC_COIN.minorPerUnit;

/** Contas do Bankhaaos: três cofres da mesma moeda, nunca moedas distintas. */
export const KRC_ACCOUNTS = Object.freeze([
  Object.freeze({
    id: "weapons",
    ledgerCode: "wallet.weapons",
    name: "Conta Principal",
    role: "Saldo de operação: arsenal, forja, reparos e empréstimos.",
  }),
  Object.freeze({
    id: "bonus",
    ledgerCode: "wallet.bonus",
    name: "Conta Bônus",
    role: "Recompensas internas de progressão e eventos.",
  }),
  Object.freeze({
    id: "fbm",
    ledgerCode: "wallet.fbm",
    name: "FBM — Fundo Battle Million",
    role: "Registro interno protegido do fundo; sem valor ou prêmio externo.",
  }),
] as const);

export type KrcAccountId = (typeof KRC_ACCOUNTS)[number]["id"];

/** Fontes oficiais: KRC só nasce por operação balanceada no servidor. */
export const KRC_SOURCES = Object.freeze([
  "recompensa de partida liquidada pelo servidor",
  "salário diário e recompensas de progressão",
  "bônus de alistamento/evento registrado no ledger",
  "empréstimo do Bankhaaos (cria recebível, não emissão livre)",
  "pacote interno confirmado server-side, somente com checkout habilitado",
] as const);

/** Sumidouros oficiais: KRC sai de circulação por gasto interno registrado. */
export const KRC_SINKS = Object.freeze([
  "arsenal, forja e reparos",
  "taxas e serviços internos do jogo",
  "pagamento de empréstimo (principal + juros)",
  "transferência entre cofres do próprio jogador não emite nem queima KRC",
] as const);

/** Regras anti-abuso que o servidor impõe; o cliente nunca decide saldo. */
export const KRC_RULES = Object.freeze([
  "servidor é a única autoridade de saldo, preço e concessão",
  "toda mutação exige Idempotency-Key e grava operação double-entry balanceada",
  "replay da mesma chave não credita nem debita duas vezes",
  "saldo nunca fica negativo; débito sem fundo é recusado sem escrita parcial",
  "valores são minor units inteiros (centi-KRC), nunca float",
  "sem saque, sem conversão, sem transferência para fora do jogo",
] as const);

function groupThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Formata minor units como pt-BR exato: 123456n -> "1.234,56". */
export function formatKrcMinorUnits(minor: bigint): string {
  const sign = minor < 0n ? "-" : "";
  const absolute = minor < 0n ? -minor : minor;
  const whole = groupThousands(String(absolute / KRC_MINOR_PER_UNIT));
  const fraction = String(absolute % KRC_MINOR_PER_UNIT).padStart(KRC_MINOR_SCALE, "0");
  return `${sign}${whole},${fraction}`;
}

/**
 * Formata um valor decimal vindo da API ("1234.56") sem passar por float.
 * Entrada inválida retorna null para a UI mostrar estado honesto, nunca 0 fake.
 */
export function formatKrcAmount(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const minor = BigInt(match[2]) * KRC_MINOR_PER_UNIT
    + BigInt((match[3] ?? "").padEnd(KRC_MINOR_SCALE, "0") || "0");
  return formatKrcMinorUnits(match[1] === "-" ? -minor : minor);
}

/** Soma saldos decimais da API em minor units; null se algum for inválido. */
export function sumKrcAmounts(values: Array<string | number | null | undefined>): string | null {
  let total = 0n;
  for (const value of values) {
    const formatted = formatKrcAmount(value);
    if (formatted === null) return null;
    const match = /^(-?)([\d.]+),(\d{2})$/.exec(formatted);
    if (!match) return null;
    const minor = BigInt(match[2].replace(/\./g, "")) * KRC_MINOR_PER_UNIT + BigInt(match[3]);
    total += match[1] === "-" ? -minor : minor;
  }
  return formatKrcMinorUnits(total);
}
