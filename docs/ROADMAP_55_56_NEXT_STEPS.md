# Próximos passos — issues #55 e #56

**Estado consultado em 11/12/2026:** #52 está mesclada; #54, #55 e #56 continuam abertas. A #55 depende diretamente de #54 e #52. A #56 depende da #55. O código atual já contém parte da infraestrutura distribuída e operacional, mas as issues não estão concluídas.

Referências: [#54](https://github.com/Nexus-HUB57/Khaaos_Run/issues/54), [#55](https://github.com/Nexus-HUB57/Khaaos_Run/issues/55) e [#56](https://github.com/Nexus-HUB57/Khaaos_Run/issues/56).

## #55 — ownership distribuído e replay de reconexão

### Incremento concluído

O `RedisRelay` aplica `XADD` com `MAXLEN = maxlen` e mantém o TTL dos streams. Um teste unitário verifica a opção de retenção. O teste opt-in com Redis real cobre retenção, lacuna de sequência e deduplicação, mas não foi executado neste ambiente. Esse incremento não implementa migração do estado autoritativo nem fecha a issue.

### Etapas seguintes

1. **Fechar pré-requisitos da #54.** Confirmar revogação de sessão/token, rate limit compartilhado e origem WebSocket. Critério: testes de integração demonstram que sessão revogada não reconecta e que limites se mantêm entre réplicas.
2. **Publicar presença com sequência.** Emitir eventos limitados e sem PII para `join` e `leave`; depois acrescentar eventos de snapshot e migração quando houver um contrato de payload versionado. Critério: teste com duas réplicas comprova ordem monotônica, deduplicação, reconhecimento do cursor e backpressure.
3. **Implementar retomada do estado.** Persistir snapshot autoritativo suficiente e retomar a mesma sala após perda do owner. Aplicar fencing antes de qualquer mutação. Definir o comportamento quando o stream retido já não cobre o cursor: reinicialização controlada ou erro explícito, nunca replay parcial apresentado como completo.
4. **Provar falha de owner em processos distintos.** Executar duas instâncias contra Redis de teste, encerrar o owner, confirmar takeover com fence maior, recuperar sessão sem duplicar jogador e descartar snapshots fora de ordem. O teste deve produzir p50/p95/p99 e taxa de erro.
5. **Promover o cenário a gate.** Manter o smoke multi-processo reproduzível no CI de integração com infraestrutura Redis; anexar os limites de backpressure e a evidência de recuperação ao PR.

**Gate de aceite:** reconexão retoma a mesma sala sem duplicidade; snapshots fora de ordem e fences antigos são rejeitados; lease expirado não aceita mutação; fan-out limita backpressure; teste de duas instâncias e falha real do owner reporta latência e erros. Enquanto #54 ou esses testes faltarem, #55 permanece aberta.

## #56 — readiness, métricas, SLOs e playbooks

### Incrementos concluídos

`/readyz` inclui `distributedLayer.ready()` no modo distribuído; a sonda executa `PING` e respeita o TTL de cinco segundos. Testes verificam 503 quando o Redis falha, liveness independente e uma sonda por janela de cache. `/health/live` e `/health/ready` agora são aliases compatíveis de `/healthz` e `/readyz`, cobertos em respostas normais e sob overload. Esses incrementos não fecham a dependência #55 nem a issue #56.

### Etapas seguintes

1. **Completar o contrato de probes.** Os aliases `/health/live` e `/health/ready` já estão implementados e testados. Verificar DB, Redis de sessões/rate-limit e Redis de ownership que sejam críticos para o processo. Cobrir healthy, falha, timeout, saturação e payload sem segredo.
2. **Instrumentar HTTP e matchmaking.** Exportar contadores e histogramas de requisição com método/status limitados e rotas-template allowlisted. Medir matchmaking, filas, partidas, sockets e motivos finitos de desconexão, com dimensão de região e sala de cardinalidade controlada. Não usar usuário, IP, token, request ID ou URL com identificador como label.
3. **Alinhar métricas e SLOs.** Fazer `docs/SLO.md`, exporter e recording rules usarem nomes iguais; remover ou implementar cada SLI sem fonte real, incluindo HTTP e DB. Validar queries com fixture e `promtool`.
4. **Completar alertas acionáveis.** Definir threshold, `for`, severity, equipe responsável e URL do playbook para dependências, owner perdido e idade/fila travada. Validar roteamento e recuperação em ambiente de teste.
5. **Fechar playbooks e painel.** Documentar diagnóstico, mitigação, rollback e verificação pós-incidente para Redis indisponível, DB lento, réplica perdida e fila travada. Alinhar dashboard às séries presentes no runtime.
6. **Executar smoke e drill de staging.** Verificar endpoints e nomes de métricas ponta a ponta; simular dependência indisponível, falha de réplica e fila presa; guardar evidências antes de declarar SLOs prontos para produção.

**Gate de aceite:** readiness falha com dependência crítica indisponível; dashboard e alertas identificam impacto e causa sem cardinalidade individual; cada alerta tem responsável e playbook; smoke valida endpoints e métricas; a dependência #55 está aceita.

## Validação deste incremento

`npm test` passou: 1.695 testes aprovados, 13 ignorados e nenhuma falha, em 87,7 s. `npm run build` passou sem avisos de chunks acima de 500 kB ou ciclos. A saída contém 19 assets JavaScript; o maior mede 467,66 kB. O total JavaScript é 1.566,72 kB sem compressão e 464,74 kB gzip.

O maior chunk caiu de 1.415,83 kB para 467,66 kB, uma redução de 66,97%. O gzip somado de todos os assets JavaScript, inclusive os lazy, subiu de cerca de 447,9 kB para 464,74 kB (+16,84 kB; 3,76%). Os chunks `online3d` e `spectator3d` permanecem separados e sob demanda; o total gzip não representa o download inicial.

No smoke de preview, `/` e `/classic.html` retornaram HTTP 200. Os 21 assets CSS/JS também retornaram HTTP 200. No navegador, a página 3D carregou, o botão de início foi acionado e o canvas manteve WebGL2 sem erros no console. Uma partida completa não foi exercitada.

A paridade real do Redis e a recuperação de owner em duas réplicas não rodaram: `redis-server`, `REDIS_URL`, `KR_REDIS_URL` e `KR_REDIS_TEST_URL` não estão disponíveis. O smoke multi-processo com p50/p95/p99 e taxa de erro, assim como o drill de staging da #56, continuam pendentes.
