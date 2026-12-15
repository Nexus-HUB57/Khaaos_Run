# Análise de logs UE5.8 — 14/12/2026

## Veredito de evidência

Não há no workspace nem nos artefatos consultados um `replay-result.json`, CSV de `Stat Unit`, GPU Visualizer ou trace `.utrace` produzido por `UnrealEditor-Cmd`. O artefato mais recente relacionado à performance é `ue58-performance-1f708d4ee030a1e45b8a0b64add269e67d58101e`, da execução [49358594581](https://github.com/Nexus-HUB57/Khaaos_Run/actions/runs/49358594581). Ele contém o stress proxy de cinco mundos:

- `engine.status = not_requested`;
- `proxy.mode = deterministic_runtime_proxy`;
- `renderFps = null` em todos os mundos;
- observação explícita: não representa FPS de renderização UE5.8.

Portanto, esta análise identifica gargalos de simulação/servidor no proxy, mas não identifica custo real de Lumen, Nanite, VSM, GPU, Render Thread ou shaders UE5.8.

## Dados do artefato

Carga: 300 operadores, 60 por mundo, 30 segundos simulados, 900 ticks por mundo. Wall time total: 2.991,902 ms. O proxy marcou todos os mundos como `budgetPass=true` contra o alvo de 33,333 ms por tick.

| Mundo | Wall time | Participação | p50 | p95 | p99 | Máximo | Eventos |
|---|---:|---:|---:|---:|---:|---:|---:|
| CIGKV | 462,682 ms | 15,46% | 0,525 ms | 1,051 ms | 1,598 ms | 4,313 ms | 1.326 |
| Barburhen | 841,720 ms | **28,13%** | 0,998 ms | **1,836 ms** | **2,653 ms** | 4,516 ms | 1.313 |
| Priadus | 482,883 ms | 16,14% | 0,554 ms | 1,085 ms | 1,477 ms | 3,152 ms | 1.289 |
| Ckesalth | 610,007 ms | 20,39% | 0,631 ms | 1,444 ms | 2,048 ms | 3,223 ms | 1.624 |
| Arukheea | 592,203 ms | 19,79% | 0,613 ms | 1,386 ms | 2,163 ms | 4,572 ms | 1.654 |

## Possíveis gargalos observados no proxy

**Barburhen é o primeiro alvo de investigação.** Tem a maior participação no wall time, maior p50, p95 e p99. A carga de eventos não é a maior, então o custo parece estar mais associado ao processamento estrutural do cenário/simulação do que apenas à contagem bruta de eventos. Isso é uma hipótese de runtime, não uma conclusão sobre renderização.

**Arukheea apresenta o maior pico isolado.** O máximo de 4,572 ms supera Barburhen, embora seu p95 seja menor. Isso sugere spike episódico; deve ser correlacionado com eventos de tsunami, fauna, streaming lógico ou mudanças de estado no replay nativo.

**Ckesalth tem a maior contagem de eventos.** São 1.624 eventos, mas o p95 permanece abaixo de Barburhen. A densidade de eventos não explica sozinha o maior custo; o próximo perfil deve separar custo por tipo de evento e por fase do ring.

**Nenhum gargalo de orçamento de servidor aparece neste proxy.** O pior p95 observado, 1,836 ms, é aproximadamente 5,5% do orçamento de 33,333 ms. Esse resultado é confortável para a simulação, mas não deve ser extrapolado para um servidor UE5.8 real nem para o frame renderizado.

## O que não foi possível diagnosticar

Não existem amostras para:

- Game Thread e Render Thread nativos;
- GPU/frame;
- GPU do Lumen;
- fallback Nanite;
- VSM page faults/cache hit rate;
- memória durante 600 segundos;
- hitch persistente;
- shader/PSO compilation;
- Unreal Insights ou GPU Visualizer.

O relatório anterior de dry-run também registra apenas 20 amostras simuladas, não uma execução UE5.8. O job gráfico depende de runner com labels `self-hosted,linux,x64,ue5.8,gpu`; a API consultada anteriormente reportou zero runners self-hosted.

## Próximo diagnóstico nativo recomendado

1. Executar o replay fixo de 600 segundos com o mesmo cook, seed, resolução e driver.
2. Gerar CSV contendo as colunas do contrato: Game Thread, Render Thread, GPU, Lumen GPU, Nanite Fallback Percent, Server Tick, Client Render, Memory Growth MB e Persistent Hitch.
3. Capturar Unreal Insights, GPU Visualizer, Stat Unit Graph e shader pipeline cache.
4. Correlacionar os spikes de Barburhen e Arukheea com mundo, fase do ring e eventos.
5. Comparar média, p50, p95 e máximo contra `baseline-metrics.json`; qualquer regressão acima de 5% deve reprovar o comparativo.
6. Investigar primeiro Barburhen no Render Thread/GPU e Arukheea em spikes episódicos, sem otimizar assets cegamente antes da captura.

**Conclusão:** o artefato disponível passa o orçamento do proxy autoritativo, mas não há log nativo UE5.8 suficiente para afirmar ou localizar gargalos gráficos.
