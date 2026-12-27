# Próxima etapa de performance do runtime Three.js

## Decisão

A próxima etapa deve atacar o custo de CPU do loop por frame e melhorar a atribuição de custo GPU/CPU antes de aplicar novas reduções visuais. O runtime já possui DRS, auto-tier, LOD de personagens, frustum gate, instancing, culling de distância, fusão estática, LOD de vegetação e planos de pós-FX por tier.

O próximo ganho provável está no trabalho repetido do `main3d.loop()`. O loop atual atualiza, a cada frame, sincronização de loot e portas, entidades, grama, barris, sombras em bandas, áudio de ambiência, animadores de marcos, hazards, dressing, fauna, interiores, efeitos, decals, números de dano e HUD. Parte dessas rotinas tem custo O(n) e não precisa executar a 60 Hz.

## Escopo da etapa

### 1. Instrumentação de fases do frame

Adicionar um monitor headless-testável para medir fases do loop sem habilitar medição cara em produção. O monitor deve registrar somente quando a telemetria estiver ativa ou em modo de diagnóstico.

Fases mínimas:

- `simulation`: acumulador e passos da simulação;
- `sync`: loot, portas, entidades e gear;
- `lod-culling`: culling global, grama, barris e bandas de sombra;
- `world-animation`: Ring, céu, marcos, hazards, dressing, fauna, flora e interiores;
- `actors-fx`: atores, sobrevivência, efeitos, decals, dano e queda;
- `hud-audio`: HUD, prompts e ambiência;
- `render`: `post.render()` ou `renderer.render()`.

O resultado deve expor tempo total, média móvel, p95 e número de amostras. A coleta deve usar `performance.now()` e aceitar um relógio injetável nos testes.

### 2. Cadência adaptativa para trabalho não visualmente crítico

Criar um scheduler de cadência simples, determinístico e reutilizável. Ele deve preservar o último estado entre atualizações e nunca atrasar gameplay autoritativo.

Cadências iniciais propostas:

| Grupo | Cadência inicial | Regra |
|---|---:|---|
| culling global | 4 Hz | manter o passe atual e medir antes de alterar |
| grama, barris e bandas de sombra | 15–30 Hz | atualizar imediatamente quando a câmera mudar além do limiar espacial |
| ambiência | 10–15 Hz | preservar eventos de proximidade e estado de chuva/fauna |
| animadores de dressing distante | 30 Hz | manter 60 Hz apenas para itens próximos ou interativos |
| HUD não crítico | 30 Hz | telemetria continua limitada pelo `RateLimiter` |
| números de dano e decals | 60 Hz | manter para evitar quebra perceptível de leitura |

A câmera e os objetos próximos devem permanecer em atualização integral. O scheduler não deve alterar `syncEntities`, o passo fixo da simulação, colisão, input, eventos autoritativos ou animação do jogador local.

### 3. Remover alocações do caminho quente

Priorizar alterações de baixo risco:

- reutilizar o vetor e os valores de câmera usados pelas rotinas de LOD;
- evitar a criação do array `animals` em `ambienceTick()` a cada frame;
- guardar referências de `beacon`, `flare` e `clasp` no momento da criação do loot, evitando `getObjectByName()` no loop;
- guardar `performance.now()` uma vez por frame para pulsos visuais;
- substituir `filter()` recorrente de descidas de supply drop por compactação in-place ou por uma fila reaproveitada;
- reutilizar objetos temporários em qualquer nova medição de fase.

Essas mudanças não devem alterar nomes de nós, contratos de cena, identidade visual ou APIs públicas.

### 4. Métricas de renderização mais fiéis

Estender `collect3dMetrics()` com um modo opcional de detalhamento por categoria e material. O modo atual continua sendo o padrão.

O detalhamento deve incluir:

- draws e triângulos por categoria `terrain`, `actors`, `vegetation`, `worldmarks`, `dressing`, `fx`, `hud` e `other`;
- meshes com múltiplos grupos de material, para não subcontar submits;
- contagem de meshes visíveis e instâncias por categoria;
- distinção entre custo submetido e custo estrutural oculto.

Quando houver renderer real, o diagnóstico deve aceitar um snapshot de `renderer.info.render` e `renderer.info.memory`. O teste engine-less não deve fingir que mede GPU.

## Ordem de implementação

1. Criar o monitor de fases e testes puros.
2. Instrumentar o loop com coleta desligada por padrão.
3. Medir um cenário fixo em `CIGKV`, `Barburhen`, `Priadus`, `Ckesalth` e `Arukheea`, nos tiers `low`, `medium` e `high`.
4. Implementar somente a primeira redução comprovada no p95 do monitor.
5. Adicionar o scheduler de cadência para rotinas não críticas.
6. Remover alocações verificadas por perfil antes/depois.
7. Estender as métricas estruturais e atualizar os gates sem aumentar os tetos por conveniência.

## Critérios de aceite

- `npm test` permanece verde.
- Os quatro testes de terreno e realismo permanecem verdes.
- O build de produção permanece verde.
- A simulação, input, colisão, eventos, atores próximos e HUD de combate continuam em 60 Hz.
- O modo padrão não cria objetos temporários adicionais por frame.
- O overhead da instrumentação desligada fica abaixo de 0,1 ms por frame em teste local.
- Em modo de diagnóstico, cada fase apresenta média e p95 separados.
- Nenhum orçamento de draw calls, triângulos, textura ou colisores é relaxado.
- A validação GPU/UE5.8 só será registrada em runner autorizado; o Sandbox cobre apenas testes headless, build e medições locais do runtime.

## Arquivos candidatos

- `src/game3d/main3d.js`: integração do monitor, scheduler e referências quentes.
- `src/game3d/perf3d.js`: monitor puro, scheduler e funções de decisão.
- `src/game3d/metrics3d.js`: breakdown estrutural opcional.
- `src/game3d/perfBudget3d.js`: gates por categoria somente após baseline medido.
- `test/perf3d.test.js`: testes do monitor e scheduler.
- `test/metrics3d.test.js`: testes de grupos, categorias e custo submetido.
- `docs/gfx-ux-perf.md`: registro dos resultados da etapa.

## Fora do escopo

- Remover fauna, marcos, interiores ou colisores para atingir números.
- Reduzir a identidade visual dos cinco mundos sem baseline comparável.
- Trocar Three.js ou reescrever o renderer.
- Declarar FPS de GPU a partir de `collect3dMetrics()`.
- Alterar contratos de gameplay ou APIs de criação de cena.

## Implementação desta etapa

Esta primeira fatia foi implementada no runtime:

- `FramePhaseMonitor` mede média, p95, último valor e número de amostras por fase. O caminho padrão fica desligado e não chama o relógio.
- `CadenceScheduler` libera a primeira execução e controla intervalos determinísticos por chave.
- `main3d.loop()` aceita `?perf=1` para habilitar o diagnóstico. O snapshot fica disponível em `window.__kr.framePhases.snapshot()`.
- grama, barris e sombras em bandas passaram a atualizar a 30 Hz;
- a ambiência passou a atualizar a 10 Hz e reutiliza o array de animais;
- a simulação fixa, input, sincronização de entidades, atores próximos e combate não foram desacelerados;
- `collect3dMetrics()` ganhou breakdown opcional por categoria e grupos de material, mantendo o formato padrão e os tetos existentes;
- testes direcionados passaram em 33 casos após a integração;
- o build Vite foi concluído com 522 módulos transformados.

A suíte completa foi executada novamente após preservar o contrato textual do LOD de barris. O resultado final da execução deve ser usado como gate antes do commit. Não há medição GPU/UE5.8 neste ambiente.

## Análise de runtime real e segunda fatia

Com `?scenario=CIGKV&q=low&perf=1`, o `FramePhaseMonitor` foi habilitado no navegador Sandbox e confirmou a execução real do loop. Em duas coletas, o FPS observado ficou aproximadamente entre 55,5 e 59,3. O snapshot estrutural observado foi: `lod-culling` em ~0,102 ms de média; `simulation` em ~0,001–0,003 ms; `sync` em ~0,55–0,64 ms; `audio-ambience` em ~0,05–0,09 ms; `world-animation` em ~0,178–0,205 ms; `actors-fx` em ~15,17 ms; `hud-audio` em ~0,004–0,005 ms; e `render` em ~0,033–0,039 ms. O renderer reportou 642 geometrias, 177 texturas, 1 draw call e 1 triângulo no estado observado. Esses dados são diagnóstico do browser e não representam um benchmark de GPU.

A decomposição temporária de `actors-fx` mediu `updateCamera` em ~15,29 ms de média por chamada, enquanto `survivalFX`, efeitos, decals, números de dano e queda ficaram individualmente abaixo de ~0,006 ms em média. Uma sonda nos métodos de raycast confirmou a causa: em aproximadamente quatro segundos houve 960.323 chamadas de `raycast` sobre 5.552 nós, totalizando ~2,87 s de CPU medida; um `SkinnedMesh` chegou a 24,5 ms em uma chamada. `lookAt` e `updateProjectionMatrix` somaram aproximadamente 3 ms e 1 ms, respectivamente, na mesma janela.

Como correção de baixo risco, `main3d.js` agora mantém um cache renovado fora do caminho crítico com os meshes que não possuem `userData.noCamBlock`, passa essa lista ao `Raycaster` sem recursão e mantém a filtragem existente de visibilidade, `noCamBlock`, distância mínima e `cameraBlockDistance`. O cache é reconstruído quando a quantidade de raízes muda ou, no máximo, a cada 1 s, para acompanhar adições dinâmicas sem cadenciar a colisão da câmera. TPS e espectador usam a mesma rotina; input, simulação, colisão autoritativa, gameplay e identidade visual não foram alterados.

Após o hot reload da alteração, o navegador Sandbox perdeu o contexto WebGL e passou a reportar `Error creating WebGL context`. Isso impede uma nova coleta comparável pós-otimização neste ambiente; o fato é uma limitação de ambiente, não uma conclusão de regressão do runtime. A confirmação pós-alteração fica restrita a `node --check`, testes automatizados e build local até haver navegador/runner autorizado com WebGL. Não há validação nativa UE5.8/GPU nesta etapa.
