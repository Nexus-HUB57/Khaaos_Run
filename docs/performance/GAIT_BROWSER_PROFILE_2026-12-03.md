# Perfil de gait no navegador — 2026-12-03

## Objetivo

Comparar a versão imediatamente anterior à otimização da lista vazia com a implementação atual de `advanceGait()`, executando o módulo JavaScript real no Chromium e amostrando cada atualização dentro de `requestAnimationFrame`.

## Ambiente e procedimento

- Navegador: Headless Chromium 156.0.0.0 em Linux, via Playwright Core e `/usr/bin/chromium`.
- Os dois módulos foram servidos por HTTP local e importados como ES modules pelo navegador.
- “Antes” é a cópia do branch imediatamente antes desta mudança: já continha a escrita direta de heel strikes, mas ainda criava um array vazio por update. “Depois” é a versão com singleton vazio congelado e alocação de lista apenas quando há strikes.
- Cada perfil executou primeiro 90 frames de aquecimento e depois mediu 240 callbacks de `requestAnimationFrame`; foram feitas 2 rodadas por versão e quantidade de atores.
- Uma chamada de `advanceGait()` por ator/frame, posições avançando a velocidade de caminhada/sprint. Foram perfilados 160 atores (carga de referência) e 1.000 atores (stress). Os eventos foram contabilizados para confirmar resultados equivalentes.
- `cpuMs` mede o tempo de CPU do callback enquanto percorre os atores e chama `advanceGait()`. `rafIntervalMs` mede o intervalo entre callbacks RAF. Não inclui renderização do jogo, GPU, DOM/React, rede ou outras tarefas do runtime.

## Resultados

| Atores | Variante | Tempo médio do callback por rodada | P50 por frame | P95 por frame | P99 por frame | P95 intervalo RAF | RAF > 20 ms | Heel strikes/rodada |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 160 | Antes, rodada 1 | 0,0629 ms | 0,10 ms | 0,20 ms | 0,20 ms | 16,80 ms | 0 | 3.025 |
| 160 | Depois, rodada 1 | 0,0558 ms | 0,10 ms | 0,10 ms | 0,20 ms | 16,80 ms | 0 | 3.025 |
| 160 | Antes, rodada 2 | 0,0671 ms | 0,10 ms | 0,10 ms | 0,20 ms | 16,80 ms | 0 | 3.025 |
| 160 | Depois, rodada 2 | 0,0538 ms | 0,10 ms | 0,10 ms | 0,20 ms | 16,70 ms | 0 | 3.025 |
| 1.000 | Antes, rodada 1 | 0,2488 ms | 0,20 ms | 0,30 ms | 0,40 ms | 16,70 ms | 0 | 18.909 |
| 1.000 | Depois, rodada 1 | 0,2425 ms | 0,20 ms | 0,30 ms | 0,40 ms | 16,70 ms | 0 | 18.909 |
| 1.000 | Antes, rodada 2 | 0,2542 ms | 0,30 ms | 0,30 ms | 0,40 ms | 16,80 ms | 0 | 18.909 |
| 1.000 | Depois, rodada 2 | 0,2283 ms | 0,20 ms | 0,30 ms | 0,30 ms | 16,80 ms | 0 | 18.909 |

## Interpretação

A mediana do tempo médio por callback no stress de 1.000 atores foi 0,2515 ms antes e 0,2354 ms depois (diferença observada de aproximadamente 0,016 ms, ou 6,4%). No perfil de 160 atores, o callback ficou abaixo de 0,1 ms em média nas duas versões. O Chromium reportou a mesma cadência RAF, aproximadamente 16,7 ms, e nenhum callback acima de 20 ms em ambos os casos. Portanto, a mudança diminuiu o custo medido da rotina no microbenchmark, mas não produziu alteração detectável no intervalo de frame nesta carga.

A granularidade observada de `performance.now()` ficou em torno de 0,1 ms; cada amostra de callback curto é quantizada. As médias foram calculadas sobre 240 frames, porém há apenas duas rodadas independentes. A melhoria é consistente com a redução de alocações, mas não deve ser interpretada como prova de ganho de FPS ou como medição fim a fim do jogo. É necessária validação num build integrado e em hardware/plataforma-alvo, idealmente com Chrome Performance trace e Unreal Insights para o runtime UE5.8.

## Regressões funcionais

As duas variantes emitiram a mesma quantidade de heel strikes por rodada em cada nível de carga. Os testes JS também comparam a sequência contra `gaitEvents()` e verificam que o helper público segue retornando listas mutáveis e independentes, enquanto `advanceGait()` só compartilha o array vazio congelado.