/**
 * Contrato de compra de KRC com saldo real. A compra entrega saldo interno:
 * não é depósito, investimento, criptomoeda, saque/conversão ou prêmio.
 */
export const KRC_PURCHASE_TERMS_VERSION = "2026-12-23.v1";

export const KRC_PURCHASE_DISCLOSURES = Object.freeze([
  "KRC é moeda interna do Khaaos Run, utilizável somente dentro do jogo.",
  "KRC não é depósito, investimento ou criptomoeda e não tem cotação externa.",
  "Não há saque, conversão de volta para reais, transferência para fora do jogo ou prêmio externo.",
  "O crédito ocorre somente após confirmação assinada do provedor de pagamento; retorno do navegador não credita saldo.",
  "Estorno, disputa ou chargeback confirmado reverte o KRC correspondente; se já tiver sido gasto, a diferença fica registrada como recebível e novas compras podem ser bloqueadas.",
  "Compra real exige maioridade, identidade verificada, aceite dos termos vigentes e respeito aos limites antifraude/AML configurados.",
] as const);

export const KRC_PURCHASE_ACKNOWLEDGEMENT =
  "Entendo que estou comprando KRC interno, sem saque, sem conversão de volta e sem prêmio externo.";
