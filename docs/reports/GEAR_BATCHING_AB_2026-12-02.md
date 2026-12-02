# Relatório A/B — batching estático de gear e mochila

**Projeto:** Khaaos Run
**Data:** 2 de dezembro de 2026
**Branch:** `feat/gear-material-batching-packbag`
**Cena:** 33 operativos do catálogo CANON, loadout colete Nv4 / capacete Nv3 / mochila Nv3

## Resumo executivo

Foi implementado batching estático de geometrias para colete Nv4, capacete Nv3 e mochila Nv2/Nv3, com agrupamento por papel/material e cache de geometria reutilizável entre operativos. No A/B com as 33 identidades reais, o número contabilizado de chamadas no passe de cor caiu **495 (4.181 → 3.686; −11,84%)**. O passe de sombra também caiu **495 (3.273 → 2.778; −15,12%)**. Somando cor e sombra, a redução foi **990 chamadas (7.454 → 6.464; −13,28%)**.

O número de triângulos permaneceu idêntico, e as capturas do compositor mostram os operativos e suas sombras nos dois modos sem perda visual evidente. O payload estimado de atributos/índices de geometrias únicas caiu **33,22%**. Os tempos de CPU/GPU não permitem concluir ganho de FPS: o ambiente usou SwiftShader por software, amostras pequenas e tempos p95 dominados por outliers.

## O que foi alterado

- `gear3d.js` consolida as malhas estáticas selecionadas, mantendo materiais por função e reutilizando buffers geométricos entre instâncias mesmo quando a cor do colete muda.
- A aplicação do batching é padrão no runtime. A opção `batchStatic: false` mantém o caminho mesh-a-mesh para referência e comparação.
- Ao trocar o equipamento, geometrias exclusivas removidas são liberadas; geometrias compartilhadas/cached não são descartadas prematuramente.
- O mesmo tratamento visual cobre mochila Nv2/Nv3 (packbag). Não houve alteração nas regras/capacidade do inventário; “packbag” aqui é a mochila visual do operativo.
- Não foi alterada a geometria-base dos avatares nem a contagem de triângulos do personagem; o escopo de otimização é o gear estático anexado aos avatares.

## Resultado estrutural

| Métrica (33 operativos) | Baseline | Batching | Variação |
|---|---:|---:|---:|
| Chamadas no passe de cor | 4.181 | 3.686 | −495 (−11,84%) |
| Chamadas no passe de sombra | 3.273 | 2.778 | −495 (−15,12%) |
| Chamadas cor + sombra | 7.454 | 6.464 | −990 (−13,28%) |
| Meshes de gear contabilizadas | 858 | 363 | −495 (−57,69%) |
| Triângulos no passe de cor | 211.586 | 211.586 | sem alteração |
| Triângulos incluindo sombra | 386.162 | 386.162 | sem alteração |
| Geometrias GPU rastreadas pelo Three.js | 1.924 | 1.141 | −783 (−40,70%) |
| Objetos de geometria únicos na cena | 2.064 | 1.281 | −783 (−37,94%) |
| Payload de atributos + índices | 1.941.676 B | 1.296.556 B | −645.120 B (−33,22%) |
| Texturas únicas / estimativa RGBA8 | 111 / 8.847.360 B | 111 / 8.847.360 B | sem alteração |
| Texturas rastreadas pelo renderer | 112 | 112 | sem alteração |

O ganho de meshes corresponde a **15 meshes a menos por operativo** neste loadout (colete 12→4, capacete 6→4, mochila 8→3). A invariância de triângulos foi verificada no teste unitário e no benchmark.

## Tempos e interpretação

Duas execuções sequenciais de oito amostras de CPU e cinco consultas de timer GPU por variante mostraram medianas menores no modo otimizado, mas p95 maiores:

| Execução | CPU p50 (A → B) | CPU p95 (A → B) | Timer GPU p50 (A → B) | Timer GPU p95 (A → B) |
|---|---:|---:|---:|---:|
| A/B inicial | 197,6 → 71,6 ms | 1.539,6 → 3.633,5 ms | 167,327 → 152,007 ms | 175,332 → 197,998 ms |
| Repetição | 190,7 → 50,7 ms | 1.707,3 → 3.423,1 ms | 158,991 → 149,695 ms | 164,948 → 179,612 ms |

A tendência das medianas não é evidência suficiente de melhoria sustentada. Há outliers de vários segundos no tempo de submissão e os p95 pioram em ambas as repetições; os timers GPU também têm poucas amostras e p95 desfavorável. Portanto, **não se declara ganho de FPS nem melhora conclusiva de frame time**. Os dados brutos da segunda execução estão no JSON de resultados.

## Validação visual e sombras

A captura foi corrigida para usar `Page.captureScreenshot` do compositor Chromium; a tentativa anterior via `canvas.toDataURL()` capturava um drawing buffer WebGL não preservado e produzia imagens pretas. Nas imagens corrigidas, os 33 operativos e as sombras projetadas são visíveis nos dois modos. Não há perda evidente de silhueta, gear ou sombras na resolução de inspeção.

- [Captura baseline — malhas individuais](./GEAR_BATCHING_AB_2026-12-02_baseline.png)
- [Captura otimizada — geometrias agrupadas](./GEAR_BATCHING_AB_2026-12-02_optimized.png)

## Método e limitações

O benchmark instancia os operativos pelas factories reais `createOperative(CANON)` e aplica gear pelo runtime com `applyOperativeGear`. A variante A usa `batchStatic: false`; a B usa o batching padrão. O passe de sombra usa DirectionalLight, PCFSoftShadowMap e `castShadow`; `renderer.info.render.calls` é lido com sombras desabilitadas e habilitadas para separar os passes. Os triângulos são medidos pelo mesmo renderer.

O Chromium reportou **ANGLE/Vulkan/SwiftShader**, isto é, renderização WebGL por software, não uma GPU física. As contagens representam chamadas de draw reportadas pelo renderer Three.js nesse contexto e são adequadas à comparação A/B controlada; não são um contador de hardware independente do driver. O valor de payload soma arrays tipados e índices das geometrias únicas alcançáveis — **não é uma leitura de VRAM**. `renderer.info.memory.geometries` é uma contagem de objetos por contexto.

A cena é um laboratório estático com todos os 33 operativos visíveis, sem mapa completo, animação, pós-processamento ou carga de uma partida. A validação final de performance deve ser repetida em GPU física/hardware-alvo e em cena representativa do jogo, com amostragem intercalada e maior duração.

## Verificações de código

- Suíte completa do game-runtime: **1.433 testes; 1.420 passaram, 0 falharam, 13 ignorados; 17 suites**.
- `npm run build`: concluído com sucesso. O Vite apresentou avisos de particionamento do `GLTFLoader` e de chunk acima de 500 kB; não impediram o build.
- `git diff --check`: sem erros de whitespace.
- O diretório de build `game-runtime/dist/` permanece ignorado pelo Git.

## Artefatos

- [Resultados brutos A/B (JSON)](./GEAR_BATCHING_AB_2026-12-02.json)
- Runner: `game-runtime/scripts/run-gear-batching-ab.mjs`
- Cena/medição: `game-runtime/scripts/gear-batching-benchmark.js`
- Testes de invariância, cache, sombras e troca de gear: `game-runtime/test/gear3d.test.js`
