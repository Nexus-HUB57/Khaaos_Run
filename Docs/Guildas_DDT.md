# Guildas — DDT (Decreto Desertor/Traidor)

Alto Líder decreta `desertor` ou `traidor` contra um membro
(`POST /guilds/me/decree`): o membro sai da guilda, o decreto fica
registrado e ativo, e a reentrada nesta guilda é recusada
(`ddt_active`) enquanto ativo. Revogação só do Alto Líder
(`POST /guilds/me/decree/revoke`), liberando a reentrada.

Dinheiro **gated**: nenhuma multa, recompensa ou KRC é cobrada,
debitada ou prometida pelo decreto; pedido com campo monetário é
recusado com `ddt_money_gated`. Economia da guilda segue gated até
compliance.
