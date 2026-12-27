# Protocolo KR de Recompensa — camada interna gated

Cânone de Lucas (2026-12-26): o vencedor não recebe chave privada. Ele é
orientado a criar a própria carteira, recebe a oferta de compra dos KRC do
King Krapulla, aceita a venda, confirma o endereço três vezes e recebe.

**Esta fatia implementa só a camada interna.** KRC é moeda de Glória, sem
conversão, saque, carteira, USDT ou promessa de pagamento. Nenhum KYC,
endereço, seed ou chave é coletado. A oferta real só nasce com lastro
segregado, regulamento publicado, entidade compradora identificada, parecer
jurídico, KYC/AML e custodiante aprovados — e autorização separada.

Frase pública segura: "Recompensa canônica de Glória. KRC é moeda interna,
sem conversão ou saque ativos. Nenhuma oferta real está aberta nesta campanha."

Implementação: `server/game/rewardProtocol.ts` (snapshot do campeão, lote de
Glória bloqueado e idempotente, trilha de estados interna, guardas
fail-closed contra payload financeiro). Testes:
`tests/official/reward-protocol.test.ts`.
