# Perfil de alocação de heap — gait de avatares

- **Perfil executado:** 6 de dezembro de 2026.
- **Análise complementar:** 7 de dezembro de 2026.
- **Escopo medido:** amostragem de alocações cumulativas no caminho real de `advanceGait()` em Chromium; comparação do código imediatamente anterior e posterior ao PR #433.
- **Não é:** uma medida de heap retido, memória máxima do jogo, FPS, nem perfil integrado de todo o runtime.

## Resultado do perfil isolado

No microbenchmark isolado, o Chromium estimou **94,92 MB** de alocações amostradas antes e **51,37 MB** depois, por 1,2 milhão de atualizações de ator. A redução mediana foi **43,56 MB (45,9%)**, ou aproximadamente **36,30 bytes amostrados por atualização**. Cada rodada emitiu a mesma sequência funcional de eventos (**69.000 heel strikes**). O resultado é coerente com a remoção da lista vazia criada em atualizações sem passada, mas não demonstra redução equivalente no heap retido nem no runtime completo.

## Metodologia e limites

- Chromium headless **156.0.8078.73**; Chromium DevTools Protocol `HeapProfiler.startSampling`, intervalo de amostragem de 256 bytes.
- O harness importa o módulo real `game-runtime/src/game3d/gait.js` como ES module. A variante anterior foi extraída de `e372812^`; a posterior é `e372812`, commit do PR #433, agora ancestral de `main`.
- Carga por rodada: 1.000 estados de gait pré-criados × 1.200 frames = **1.200.000 chamadas**; 60 frames de aquecimento antes da coleta. Foram feitas três rodadas por variante, cada qual em uma instância Chromium nova.
- A lista de estados, posições e parâmetros de carga fica pré-alocada. Cada chamada cria `{ x, z, dt }`, como os call sites do PR #433. Eventos são contados como verificação funcional; os bytes são a estimativa do sampler V8, não um contador exato nem um snapshot de objetos vivos.
- No `main` atual usado como base desta revisão (`38ff5c0`), `main3d.js` também passa `cadenceScale` aos call sites locais e remotos (`main3d.js:1476, 1694`). O harness usa o valor padrão `1` e representa o padrão de alocação do experimento do PR #433, não o caminho completo e atualizado do jogo.
- A atribuição por stack é aproximada: V8 pode atribuir alocações otimizadas ou inlined ao chamador. O topo do perfil está no batch do harness, seguido por `hypot`; portanto, a queda observada não deve ser descrita como bytes exatos de um tipo de objeto específico.

| Variante | HeapProfiler amostrado (3 rodadas) | Mediana | Bytes amostrados/atualização | Eventos por rodada |
|---|---:|---:|---:|---:|
| Antes | 94,72 / 95,10 / 94,92 MB | 94,92 MB | 79,10 B | 69.000 |
| Depois | 51,37 / 51,39 / 51,24 MB | 51,37 MB | 42,80 B | 69.000 |
| Diferença mediana | — | **−43,56 MB (−45,9%)** | **−36,30 B** | **sem diferença** |

A dispersão entre as três rodadas foi baixa no harness (desvio-padrão de aproximadamente 0,2% antes e 0,16% depois). Isso indica repetibilidade local da medição, não uma margem de confiança para outros dispositivos ou cargas. As listas de eventos não vazias, necessárias para heel strikes, permanecem alocadas.

## Candidatos remanescentes no código atual

Os itens abaixo são uma **análise estática dos call sites e da cadência**, não novos resultados do HeapProfiler. A ordem prioriza frequência e multiplicação por atores/clientes; nenhum candidato foi alterado neste PR.

1. **Snapshot da simulação local: retorno materializado e descartado no loop.** `main3d.js:2611–2615` chama `this.sim.step(input, SIM_DT)` dentro do acumulador de passo fixo e não usa o valor retornado. `KhaaosSim3D.step()` termina com `return this.snapshot()` (`sim3d.js:1289`); o snapshot faz `structuredClone(this.player)` e cria mapas/cópias para bots, projéteis, loot, granadas, paredes, portas, janelas e terminais (`sim3d.js:2768–2789`). Assim, a cena pode construir uma cópia ampla por passo mesmo quando esse call site a descarta. É o primeiro alvo para medir; antes de mudar, preserve o contrato público de `step()` e confirme se outros chamadores usam o retorno.
2. **Snapshot autoritativo do servidor por cliente.** `server.js:1263–1267` percorre os clientes da sala e envia `room.snapshot(client.id)` a cada 50 ms (**20 Hz por cliente**); `send()` serializa cada mensagem com `JSON.stringify` (`server.js:274–282`). `MatchRoom3D.snapshot()` constrói coleções filtradas/mapeadas por observador (`room3d.js:2174–2221`). Além disso, `#actors()` cria uma lista em `snapshot()`, e `#aoiFilter()` cria outra lista e um `filter()` de remotos (`room3d.js:813, 2070–2088, 2174–2189`); `aliveCount` também materializa um `filter()`. O custo escala com frequência × clientes × elementos visíveis, além da string JSON por envio. Isso é evidência estática de churn potencial, não uma medição de bytes.
3. **Argumentos de animação por ator e por atualização renderizada.** `main3d.js` cria objetos de opções para `animateOperative()`/`animateHumanoid()` no jogador e nos bots ativos (`main3d.js:1506, 1578, 1666, 1670, 1702, 1714`), e para `updateHumanoidWeaponPose()` quando aplicável (`main3d.js:1587, 1717`). O custo acompanha o número de atores animados e o ritmo do render; o perfil anterior não os executou. O fato de serem objetos pequenos não basta para justificar mudança sem contagem em cena real.
4. **Objeto de opções de gait por ator.** `advanceGait()` recebe um literal a cada atualização local ou de remoto ativo (`main3d.js:1476, 1694`); no HEAD atual ele contém também `cadenceScale`. Isso é alocação recorrente potencialmente multiplicada pelo número de avatares animados. O harness anterior já cria o literal, mas sem `cadenceScale`, e não isola seu custo do helper nem mede uma cena integrada.
5. **Arrays de eventos de passada.** `gait.js` compartilha a lista vazia e só produz eventos quando a fase cruza heel strikes. O custo restante é proporcional a frames que contêm um ou mais cruzamentos, não a todas as chamadas; arrays de eventos preservam a ordem L/R e cruzamentos múltiplos. A otimização só deve ser considerada se o perfil integrado atribuir custo relevante a esse caminho.

## Próxima sequência recomendada

1. Fazer experimento separado no loop local: preservar o retorno de `step()` para a API existente, mas testar uma variante interna/opcional que não materialize snapshot quando o chamador renderizador o descarta. Medir tempo, bytes alocados por passo, pausas de GC e equivalência determinística; cobrir simulação parada, encerrada e em andamento.
2. Medir o caminho de rede com salas e números representativos de clientes/atores. Separar montagem de `snapshot()` de `JSON.stringify`/envio, registrar bytes por cliente e por segundo, CPU p95 e pausas de GC. Avaliar uma única lista de atores por ciclo e atualizações incrementais somente com testes de contrato, AOI e isolamento entre clientes.
3. Fazer profile no navegador com a cena real, separando jogador local, bots remotos, gait e animação; comparar carga de referência (160) e stress (1.000), registrar bytes/ator/frame, p95 de CPU e GC. Testar API escalar/in-place para gait em alteração isolada, mantendo a API pública e compatibilidade.
4. Para cada experimento, executar testes determinísticos de movimento e eventos, equivalência visual A/B (caminhada, sprint, curva, idle, agachado, knocked, ar, teleporte, morte/revive), áudio sincronizado e regressão de CPU. Não declarar ganho de FPS sem replay integrado e hardware/plataforma-alvo.

## Sincronização do PR e plataforma

- PR [#433](https://github.com/Nexus-HUB57/Khaaos_Run/pull/433): **MERGED** em 3 de dezembro; commit da branch `e3728127d94109734666c4737117b87005e8bc70`; merge `3470eacd8811836427b1ef1e96f8249fca3b98e5`.
- O perfil de CPU/RAF de 3 de dezembro observou, em 1.000 atores, redução do callback mediano de 0,2515 ms para 0,2354 ms (aprox. 6,4%), sem mudança detectável na cadência RAF (~16,7 ms). O HeapProfiler acrescenta evidência de menor alocação no helper isolado; **nenhum dos dois perfis prova ganho de FPS no jogo integrado**.
- A publicação estática automática em `gcodegames.top` não é o deploy do runtime da VPS de staging. O workflow manual de staging consultado na revisão anterior terminou com sucesso no SHA então testado; essa evidência histórica não substitui a validação desta branch.
- A migração das actions para Node 24 está documentada em [NODE24_ACTIONS_MIGRATION_2026-12-07.md](../ci/NODE24_ACTIONS_MIGRATION_2026-12-07.md).

## Artefatos

- `gait_heap_profile_2026-12-06.json` — dados resumidos das seis rodadas.
- `gait-heap-profile.mjs` — harness pontual Chromium/CDP; requer Puppeteer Core e Chromium disponíveis no ambiente.
