# Runtime da cie_outbox e salas CIE — 2026-12-26

## Implementação

O consumer da `cie_outbox` usa PostgreSQL como fila durável. O claim é feito por linha com `FOR UPDATE SKIP LOCKED`, lease, token de fencing e entrega at-least-once. O handler roda fora da transação do claim. Cada efeito precisa aceitar repetição, pois uma queda entre o efeito e o ack pode causar nova entrega.

Falhas transitórias retornam a mensagem para `PENDING` com backoff exponencial. O limite padrão é de 12 tentativas. Payload inválido, tipo sem handler e erros marcados permanentes vão para `DEAD`. O lease renova enquanto o handler está ativo. Um token perdido impede ack ou retry de uma reivindicação antiga.

O runtime está ligado em `registerRoutes()` após `roomManager.attach()` e antes do scheduler CIE. Na inicialização, ele valida as colunas da fila, processa um lote e reconstrói salas de eventos ainda `LOCKED`. `SIGTERM` e `SIGINT` param o scheduler e aguardam o worker CIE e o worker de campanha.

## Provisionamento e partida

`CIE_ROSTER_LOCKED` aciona `RoomManager.ensureCieRoom()`. O payload do outbox é uma asserção. A seleção oficial vem de `cie_participants.selected` dentro de transação PostgreSQL.

A sala usa `cie-<event_id>` como identificador estável, salvo quando `cie_events.room_id` já foi persistido. O método verifica evento e dia, confirma 90 sobreviventes e de 1 a 10 eliminados, confere o participante que disparou o evento e rejeita roster divergente. Redis controla ownership entre nós. Chamadas repetidas no mesmo processo compartilham a mesma promessa de provisionamento.

A sala CIE mantém contexto próprio e não chama `ensureCampaignRoom()`. A entrada de novos jogadores e a saída voluntária ficam bloqueadas após o roster ser fechado. Os selecionados podem reconectar. O evento só passa de `LOCKED` a `IN_PROGRESS` no início autoritativo da partida, depois de reler e comparar o roster.

O encerramento ocorre quando resta um sobrevivente ou no cutoff de 10 minutos. No cutoff, o resultado é calculado com jogadores vivos primeiro, maior vida, kills e ID como desempate estável. O settlement chama `resolveEvent()` com retry e é idempotente pelo hash dos resultados. CIE não aplica payout KRC nem o ranking de Ring regular.

## Notificações e retorno

A abertura e o resultado são publicados por mensagens direcionadas aos sockets dos nós via control bus. Cada publicação contém até 250 IDs. O outbox confirma que a publicação foi aceita pelo barramento; ele não prova que um dispositivo recebeu ou exibiu a mensagem. O banco continua sendo a fonte de estado.

O repositório não expõe um endpoint autenticado de inscrição CIE integrado ao cliente. A publicação de abertura, portanto, ainda não completa o fluxo de adesão: a integração de intake/registro produtivo permanece pendente e não é entregue por este consumer.

`returnSealAtFinish` permanece `false`. Ainda não há uma fonte autoritativa integrada para validar esse item no inventário ou no loot da partida. A decisão de retorno por Selo fica fechada até essa integração existir.

## Configuração

- `CIE_OUTBOX_WORKER_ENABLED=true` liga o consumer explicitamente.
- `CIE_SCHEDULER_ENABLED=true` também habilita o consumer para acompanhar o scheduler CIE.
- `CIE_OUTBOX_WORKER_ENABLED=false` desliga o consumer mesmo quando o scheduler está ativo.
- O scheduler continua opt-in. Em produção, as migrations precisam ser aplicadas antes de habilitar o runtime.

A migration `0018_cie_outbox_worker_leases.sql` adiciona token, prazo de lease, erro limitado e os estados/checks necessários. Ela foi gerada com Drizzle e reduzida às mudanças exclusivas de `cie_outbox`. Nenhuma migration foi executada contra banco de produção nesta alteração.

## Validação e limites

A validação executada neste branch: `npx tsc --noEmit --pretty false` passou; `npm run build` passou; `git diff --check` passou; e `npm test` passou com 643 testes, 9 ignorados e 0 falhas. Para essa execução foi definido `DATABASE_URL=postgresql://127.0.0.1:1/khaaos` somente para satisfazer a inicialização de módulos que exigem a variável; isso não representa conexão nem teste de banco real. Os testes unitários CIE de resiliência estão incluídos na suíte.

O teste `tests/integration/cie.postgres.test.ts` foi ampliado para cobrir claim concorrente, retry/ack, dead-letter e idempotência de `beginEvent()` em PostgreSQL real. Não foi executado: `TEST_DATABASE_URL` não está disponível, e nenhum banco descartável foi migrado. A validação da migration 0018 nesta alteração foi estática; nenhuma migration foi aplicada.

O processo mantém o estado de combate em memória. Um evento que já chegou a `IN_PROGRESS` não tem snapshot durável de posição, vida, loot e estado dos jogadores. Após reinício, o sistema não reconstrói fielmente essa partida. A recuperação implementada cobre eventos `LOCKED`, não partidas `IN_PROGRESS`.

A notificação é WebSocket, sem push durável nem confirmação de leitura. A validação neste branch também não cobre cliente nativo Unreal Engine 5.8, Android ou iOS, integração de inscrição/intake, recuperação durável de partidas `IN_PROGRESS` nem operação multi-nó com Redis real. Portanto, esta mudança não fecha o end-to-end do produto.
