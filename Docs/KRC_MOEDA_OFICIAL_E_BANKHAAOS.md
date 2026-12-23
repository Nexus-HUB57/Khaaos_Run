# KRC — moeda oficial do Khaaos Run e Bankhaaos, sua casa

**Decisão do Lucas (2026-12-23):** primeiro a KRC, nossa coin, moeda
exclusiva do jogo; o Bankhaaos é a casa dela.

## A moeda

- **Nome:** Khaaos Run Coin. **Código/símbolo:** KRC, com o emblema oficial
  KR em círculo de fogo como face da moeda (`/brand/kr-emblem-official.jpg`,
  mesmo asset das bandeiras e placas).
- **Unidade e fração:** 1 KRC = 100 centi-KRC. Toda aritmética é em minor
  units inteiros (`shared/krc.ts` + `shared/money.ts`), nunca float.
- **Natureza:** saldo interno de jogo. Não é criptomoeda, não tem cotação
  externa, não é conversível nem resgatável, não promete dinheiro real.
  Compra com saldo real só abre com compliance/KYC/AML e as travas de Docs/KRC_SALDO_REAL_COMPLIANCE.md; desligada por padrão.
- **Definição canônica em código:** `shared/krc.ts` (`KRC_COIN`,
  `KRC_ACCOUNTS`, `KRC_SOURCES`, `KRC_SINKS`, `KRC_RULES`) — cliente e
  servidor consomem a mesma definição; `shared/money.ts` deriva a escala dela.

## Os três cofres (mesma moeda)

| Cofre | Ledger | Papel |
|---|---|---|
| Conta Principal | `wallet.weapons` | operação: arsenal, forja, reparos, empréstimos |
| Conta Bônus | `wallet.bonus` | recompensas internas de progressão e eventos |
| FBM — Fundo Battle Million | `wallet.fbm` | registro interno protegido do fundo; sem valor ou prêmio externo |

Transferir entre cofres não emite nem queima KRC: é a mesma moeda mudando
de cofre, em operação double-entry balanceada.

## Como a KRC entra e sai

**Fontes (só por operação balanceada no servidor):** recompensa de partida
liquidada pelo servidor; salário diário e progressão; bônus de
alistamento/evento; empréstimo do Bankhaaos (cria recebível, não emissão
livre); pacote interno confirmado server-side, somente com checkout
habilitado (sandbox ou live com compliance; desligado por padrão).

**Sumidouros:** arsenal, forja e reparos; taxas e serviços internos;
pagamento de empréstimo (principal + juros).

## Anti-abuso / anti-duplicação

- Servidor é a única autoridade de saldo, preço e concessão; o cliente só
  solicita e exibe o que o servidor confirma — sem confirmação, a tela não
  inventa saldo (nada de zero fake em loading/erro).
- Ledger double-entry PostgreSQL `economy_ledger_entries` é a fonte da
  verdade (docs/ECONOMY_LEDGER_SSOT.md); `bank_accounts` é projeção
  verificável contra ele (auditoria de drift).
- Toda mutação exige `Idempotency-Key`; replay não credita nem debita duas
  vezes, inclusive após expirar a janela de replay (o ledger barra).
- Saldo nunca fica negativo (check no banco + débito condicional);
  débito sem fundo é recusado sem escrita parcial.
- Sem saque, sem conversão, sem transferência para fora do jogo.
  `POST /api/bank/deposit` segue 503: não há depósito livre; compra é pacote fixo via provedor, com webhook assinado.

## O Bankhaaos (a casa)

Rota `/bank`: cofre forjado no padrão oficial (ferro, pedra, fogo, emblema
KR), moeda KRC em destaque, total no cofre, os três cofres com saldo real
da API, extrato com tipo/descrição/valor/operação do ledger, transferência
entre cofres e empréstimos com preview canônico (`computeLoanTerms`, a
mesma função da cobrança). Responsivo: no celular os cofres e o extrato
empilham em cartões tocáveis. Pacotes Stripe ficam abaixo do cofre, rotulados por modo
(teste ou compra real) — nunca acima da moeda nem como promessa.
