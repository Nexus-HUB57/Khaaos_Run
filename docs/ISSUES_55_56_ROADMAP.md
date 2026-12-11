# Roadmap das issues #55 e #56

## Estado de partida

A branch parte de `origin/main` após o merge da PR #476. A correção de `server/game/discordApiV1.ts` já está presente na main. Ela usa `roomManagerSingleton`, `WORLD_IDS`, telemetria por mundo, `storage.getBankAccount()` e o contrato atual de `playerStats`.

A issue #55 já possui índice distribuído de salas, leases, epoch de fencing, eventos de controle, convites associados ao jogador, reconciliação, registro de nós e relay WebSocket cross-node. A issue #56 já possui `/readyz`, métricas Prometheus, request correlation em partes do servidor e testes oficiais de readiness e métricas.

A PR #476 está `MERGED`. Não há ação pendente para desbloqueá-la.

## Issue #55 — reconexão e ownership horizontal

### Entregue na main

- Descoberta cross-node por `RoomEventMesh`.
- Lease com aquisição e renovação.
- Epoch monotônico para fencing de ownership.
- Reconciliador de salas órfãs e leases expirados.
- Relay cross-node em `NodeWsGateway`.
- Sessões com origem, host e túnel remoto.
- Convite privado vinculado ao jogador e resposta uniforme para convite inválido.
- Testes de contrato para mesh, convite, relay e ownership.

### Implementação concluída nesta branch

`server/game/RoomEventReplay.ts` fornece a janela limitada de eventos autoritativos. Cada evento recebe uma sequência monotônica. `RoomManager` registra revisões de snapshot e eventos broadcast, aceita `resume.lastSeq`, envia `room_event` para a janela disponível e usa `room_replay_complete` para informar se houve fallback para snapshot. O comando `room_ack` atualiza o ACK monotônico da sala.

O comportamento tem testes para replay dentro da janela, perda além da janela, ACK integrado, validação da capacidade do buffer e execução em dois processos locais.

### Próximos incrementos

1. Separar a sequência de replay por epoch de ownership no snapshot e rejeitar cursores de epoch antigo.
2. Tornar `resume` idempotente por `(roomId, userId, connectionAttemptId)`.
3. Substituir o smoke multi-processo local por um teste com Redis e dois workers, incluindo perda do dono e aquisição pelo sobrevivente.
4. Medir p50, p95 e p99 do tempo entre reconnect e snapshot ou replay.

### Critérios de aceite

- Um reconnect dentro da janela recebe somente os eventos ausentes.
- Um reconnect fora da janela recebe snapshot e retoma a sequência atual.
- Eventos de epoch antigo não alteram o estado autoritativo.
- Duas tentativas concorrentes de resume não duplicam o jogador.
- O teste multi-processo cobre morte do dono, fencing e recuperação.

## Issue #56 — observabilidade e operação

### Entregue na main

- `/readyz` com probes de PostgreSQL e Redis.
- Distinção entre Redis obrigatório, opcional e não configurado.
- Timeout de probe e resposta sem vazamento de detalhes de conexão.
- Registro Prometheus para métricas de servidor e realtime.
- Testes oficiais para readiness e métricas.

### Próximos incrementos

1. Padronizar `X-Request-ID` de entrada e geração segura quando ausente.
2. Propagar o request ID para logs HTTP, WebSocket e relay.
3. Separar `/livez` de `/readyz`; liveness não deve depender de PostgreSQL ou Redis.
4. Publicar histogramas de latência para join, resume, relay e snapshot.
5. Remover labels com usuário, room ID ou token das métricas.
6. Definir SLOs: disponibilidade de readiness, sucesso de resume e p99 de relay.
7. Criar alertas para erro de readiness, aumento de fencing e replay fora da janela.
8. Documentar runbooks para Redis indisponível, nó isolado e crescimento da fila de relay.

### Critérios de aceite

- Cada requisição possui request ID retornado no response header.
- Logs correlacionam request ID entre HTTP e relay.
- `/livez` permanece simples e barato; `/readyz` decide tráfego.
- Métricas não carregam identificadores de usuário ou sala.
- SLOs têm janela, alvo, consulta PromQL e ação de resposta.
- Cada alerta aponta para um runbook versionado.

## Validação da branch

- `npm run check`
- `npm run test:official`
- `npm run build`
- `git diff --check`

O build do client usa chunks nomeados para React, Radix, TanStack Query, ícones, contratos de API, schema e catálogos. A validação deve falhar se algum arquivo `dist/public/assets/*.js` ultrapassar 500 kB.
