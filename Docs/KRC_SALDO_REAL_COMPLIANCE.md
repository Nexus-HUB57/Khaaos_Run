# Saldo real → KRC com compliance

**Decisão do Lucas (2026-12-23):** ligar saldo real → KRC agora, com
compliance. O código fica pronto atrás de flags **desligadas por padrão**;
nenhuma cobrança real ocorre sem conta, credenciais, provedor KYC, termos
aprovados e limites do titular.

## O que a compra é — e o que não é

- Pacote fixo de **KRC interno** em BRL, via checkout hospedado Stripe
  (Pix ou cartão, conforme elegibilidade da conta).
- KRC continua moeda exclusiva do jogo: **sem saque, sem conversão de
  volta, sem cotação, sem transferência para fora e sem prêmio externo**.
  Não é depósito, investimento nem criptomoeda.
- `POST /api/bank/deposit` continua 503: não existe depósito livre; só
  pacote server-priced confirmado por webhook assinado credita a Conta
  Principal.
- Pix é o caminho natural no Brasil e já está no allowlist, mas depende de
  elegibilidade/convite da conta Stripe do titular. Sem confirmação no
  Dashboard, usar só cartão ou não ligar.

## Travas para live (todas, ao mesmo tempo)

Faltar qualquer item retorna 503 e nenhum checkout abre:

1. `KRC_CHECKOUT_ENABLED=true`
2. `KRC_REAL_MONEY_ENABLED=true`
3. `KRC_PAYMENT_MODE=live`
4. `STRIPE_SECRET_KEY` live e `STRIPE_WEBHOOK_SECRET` live, somente nos
   Secrets do ambiente — nunca no repo, frontend ou chat.
5. `PUBLIC_ORIGIN` HTTPS exata.
6. `STRIPE_KRC_PACKS_JSON` com SKUs/preços/quantidades aprovados.
7. `STRIPE_PAYMENT_METHOD_TYPES` só com métodos ativados na conta
   (`pix,card` apenas após confirmar Pix no Dashboard).
8. `KRC_KYC_PROVIDER` nomeando o provedor contratado.
9. `KRC_PURCHASE_TERMS_APPROVED_VERSION` igual à versão no código
   (`shared/krcPurchase.ts`), após aprovação do titular/jurídico.
10. `KRC_SELLER_LEGAL_NAME`, `KRC_SELLER_TAX_ID` (empresa/CNPJ) e
    `KRC_SUPPORT_EMAIL`, exibidos antes da compra.
11. `KRC_PURCHASE_DAILY_LIMIT_BRL_MINOR` e
    `KRC_PURCHASE_MONTHLY_LIMIT_BRL_MINOR` explícitos, em centavos.

## Gate por jogador (KYC/AML)

Perfil em `payment_compliance_profiles` com país `BR`, maioridade
verificada, identidade `verified` pelo provedor configurado (hash da
referência externa — **sem CPF/documento/data de nascimento aqui**), risco
AML não alto/bloqueado, aceite dos termos vigentes com confirmação de KRC
interno sem saque, e nenhum bloqueio vigente. Sem isso: 403
`KRC_COMPLIANCE_REQUIRED`, nenhum pagamento iniciado. Autodeclaração de
idade não é KYC; quem escreve a verificação é o provedor contratado.

Limites contam ordens live criadas/pendentes/cumpridas em 24h/30 dias, com
lock por jogador. Antifraude: preço server-side, endereço de cobrança,
país BR no webhook, idempotência checkout/webhook/ledger, Radar do
provedor e bloqueio após chargeback.

## Ledger, estorno e chargeback

- Crédito: `wallet.weapons` CREDIT × `external.deposit` DEBIT, mesma
  transação que cumpre a ordem e registra o evento único.
- `charge.refunded`: reversão proporcional exata; integral devolve o resto.
- `charge.dispute.created`: reverte o restante e bloqueia compras.
  Disputa ganha recredita e desbloqueia; perdida mantém reversão/bloqueio.
- KRC já gasto: carteira debitada até o saldo e o restante vira
  `system.payment_receivable` — nunca saldo negativo, nunca apagar o
  lançamento original. Ajustes em `payment_adjustments`.

## O que falta do Lucas para ligar de verdade

1. Conta Stripe da empresa com cobrança live aprovada e Pix confirmado no
   Dashboard (ou começar só com cartão).
2. Empresa/CNPJ, razão social, suporte e conta de recebimento no provedor;
   chaves live e webhook secret nos Secrets do ambiente.
3. Provedor KYC/AML contratado e integração gravando o resultado em
   `payment_compliance_profiles`.
4. Termos de compra, reembolso/arrependimento, privacidade/LGPD, fiscal e
   suporte aprovados; SKUs, preços e limites aprovados.
5. Migration `0017_krc_real_money_compliance.sql` no banco de produção,
   webhook live em `/webhooks/stripe` e teste controlado de compra, Pix
   pendente, estorno e disputa antes de abrir para jogadores.

Até lá, o estado honesto é: **código pronto, cobrança real desligada**.
