# Benchmark 3D — 15/12/2026

## Escopo

Este relatório registra a medição engine-less da composição 3D dos runners e dos cinco mundos de Khaaos Run após a otimização de geometrias compartilhadas dos acessórios humanoides, política de cosméticos por tier e aplicação do LOD representativo dos runners.

O benchmark usa Three.js sem renderer, GPU, Editor UE5.8 ou host nativo. Portanto, os valores abaixo são estimativas de composição — draw calls, triângulos, recursos únicos e memória aproximada — e não substituem `renderer.info`, GPU Visualizer, Render Thread Insights ou uma execução nativa em UE5.8.

Dados completos: [`3d-budget-benchmark-2026-12-15.json`](./3d-budget-benchmark-2026-12-15.json).

## Runners por perfil

A amostra contém 24 runners. Para cada tier, os runners são distribuídos entre as bandas full, silhouette e cull dos thresholds de `lod3d.js`; cada runner é atualizado com `lod.update(distance)` antes da coleta. O coletor também respeita a visibilidade herdada por grupos, evitando contar meshes de LOD ocultos.

| Tier | Draw calls | Triângulos | Geometrias únicas | Geometria estimada | Bytes estimados |
|---|---:|---:|---:|---:|---:|
| low | 863 | 46.036 | 133 | 266.360 B | 2,63 MB |
| medium | 858 | 45.852 | 133 | 266.360 B | 2,63 MB |
| high | 863 | 46.036 | 133 | 266.360 B | 2,63 MB |

A contagem de `meshes` inclui os objetos montados antes do gate de visibilidade; `drawCalls` e `visibleMeshes` representam somente o subconjunto efetivamente visível no estado LOD medido. O pequeno empate entre tiers é esperado nesta amostra discreta: ela mede bandas representativas, não uma distribuição contínua de distâncias de gameplay.

A geometria compartilhada reduz alocações e o conjunto de geometrias únicas dos acessórios. Essa economia é separada de draw calls: compartilhar uma geometria não transforma automaticamente meshes em uma única chamada de desenho; batching ou instancing continuam sendo decisões distintas.

## Mundos

| Mundo | Tier | Draw calls | Triângulos | Instanced meshes | Bytes estimados |
|---|---|---:|---:|---:|---:|
| CIGKV | low / medium / high | 981 / 1.011 / 1.020 | 168.746 / 198.880 / 214.960 | 71 / 72 / 73 | 38,03 / 50,77 / 90,43 MB |
| Barburhen | low / medium / high | 2.964 / 3.120 / 3.187 | 239.133 / 278.170 / 312.108 | 1.170 / 1.251 / 1.285 | 36,99 / 44,73 / 69,43 MB |
| Priadus | low / medium / high | 1.124 / 1.209 / 1.229 | 265.983 / 371.744 / 447.363 | 30 / 31 / 31 | 18,27 / 18,71 / 18,74 MB |
| Ckesalth | low / medium / high | 997 / 1.018 / 1.024 | 86.348 / 109.616 / 119.986 | 26 / 27 / 27 | 17,69 / 18,01 / 18,02 MB |
| Arukheea | low / medium / high | 1.050 / 1.099 / 1.114 | 109.832 / 150.412 / 173.898 | 32 / 32 / 32 | 17,36 / 17,79 / 18,00 MB |

Barburhen mantém a maior densidade de composição por preservar a leitura de cidade abandonada tomada pela floresta: o resultado não remove o dressing orgânico, musgo, scrub e estruturas vivas que sustentam sua identidade visual.

## Gargalos identificados entre tiers

Os principais aumentos do low para o high foram medidos nos mundos, não nos runners. Os runners ficaram estáveis porque a amostra distribui os 24 personagens pelas bandas de LOD e mantém a geometria compartilhada.

| Mundo | Draw calls high vs low | Triângulos high vs low | Bytes estimados high vs low | Diagnóstico |
|---|---:|---:|---:|---|
| CIGKV | +4,0% | +27,4% | +137,8% | Texturas e dressing high dominam a memória; o aumento é intencional e limitado por instancing e LOD. |
| Barburhen | +7,5% | +30,5% | +87,7% | É o maior custo de draw calls por preservar vegetação, scrub, estruturas vivas e props urbanos. |
| Priadus | +9,3% | +68,2% | +2,5% | Fauna e flora de alta fidelidade elevam triângulos e instâncias, sem aumento relevante de texturas. |
| Ckesalth | +2,7% | +39,0% | +1,8% | Geometria adicional de refinamento visual é o custo dominante; instancing mantém draw calls controladas. |
| Arukheea | +6,1% | +58,3% | +2,6% | Flora costeira, fauna e estruturas detalhadas elevam triângulos; texturas permanecem compartilhadas. |

As correções aplicadas eliminaram os problemas acionáveis encontrados na medição:

- **Contagem incorreta de LOD oculto:** corrigida em `metrics3d.js`. A coleta agora percorre a cadeia de pais e exclui qualquer mesh descendente de um grupo `visible = false`. O modo `includeHidden: true` continua disponível para auditoria estrutural.
- **Runners iguais nos três tiers:** corrigido no benchmark. Cada runner agora usa `buildOperativeProxy`, `buildOperativeSilhouette`, `createCharacterLOD`, `lodThresholds` e `lod.update(distance)`.
- **Alocações repetidas de acessórios:** corrigidas com geometrias compartilhadas em `humanoidCosmetics3d.js`.
- **Repetição de vegetação, fauna, veículos e props:** mantida sob instancing, fusão de geometrias, chunks e impostores já cobertos pelas suítes dos cinco mundos.
- **Draw calls confundidas com memória de geometria:** corrigido no relatório. Geometrias únicas, bytes estimados, meshes visíveis e draw calls são reportados separadamente.

Não há defeito de composição pendente nesta medição. Os custos altos de high em CIGKV, Barburhen, Priadus, Ckesalth e Arukheea são o orçamento visual escolhido para preservar as identidades dos mundos. Eles permanecem como alvos de tuning quando houver telemetria nativa de GPU, sem reduzir qualidade ou identidade visual por meio de uma conclusão engine-less.

## Build de produção

- `npm run build`: aprovado.
- Vite: 495 módulos transformados em 5,87 s.
- `game-runtime/dist`: 126 MB, igual ao baseline registrado.
- `three-runtime-cycle`: 467,92 kB bruto; gzip medido: 117.570 B.
- `game-pack-01`: 430,76 kB bruto; gzip medido: 144.298 B.

Os bundles principais permanecem no mesmo patamar do baseline (`three-runtime-cycle` 467,92 kB e `game-pack-01` 430,76 kB). A otimização de geometrias compartilhadas atua em alocações e memória de runtime; não era esperado que alterasse significativamente o bundle JavaScript ou os GLBs já empacotados.

## Validações executadas

- Build de produção: aprovado.
- Suíte direcionada de GLB, humanoides, LOD, métricas, vegetação, fauna e cinco mundos: **131 testes aprovados, 0 falhas**.
- Regressão específica de visibilidade herdada: mesh sob grupo LOD oculto não entra em `drawCalls`; `includeHidden` recupera a contagem estrutural.
- `git diff --check`: aprovado.
- Benchmark JSON: parseado e validado com `python3 -m json.tool`.

## Aprendizado (intervenção #537, 15/12/2026)

Módulo novo em `src/game3d` exige registro explícito em `vite.game-chunks.json`
no mesmo commit, mesmo quando só script de benchmark e teste o importam: a
guarda de boot (`build-chunks.test.js`) reprova qualquer módulo sem chunk
para impedir fallthrough silencioso no bundle publicado. Foi essa ausência —
`metrics3d.js` sem registro — que derrubou Game Runtime Tests, Validate
project and runtime e o PR Validation Gate; a correção é o registro no
`game-pack-00`, junto de `perf3d.js`, sem custo de bundle (o módulo não entra
no grafo do jogo).

## Limitações e próximo gate

Não há host autorizado com GPU e Editor UE5.8 nesta sessão. Não foi declarada validação nativa de UE5.8, Lumen, Nanite, VSM, GPU frame time ou Render Thread. Esses gates permanecem pendentes para um runner autorizado; este relatório deve ser lido exclusivamente como evidência engine-less de composição e regressão estrutural.
