# CIGKV — aceite visual e performance das trincheiras (P0)

## Escopo e autoridade técnica

Este gate cobre as trincheiras do runtime JavaScript/Three.js em `game-runtime`, executado em navegador no Moto G100. O pacote é independente e **não integra automaticamente o servidor ou o projeto Unreal Engine** (`game-runtime/README.md`). Portanto, abrir o Unreal Editor ou importar o GLB do slice não renderiza esta implementação JS: o gate UE é N/A para este código e qualquer aceite de assets/import no UE é separado.

O slice vertical canônico continua **Armory Hub → Proving Grounds**. O Parque Abandonado permanece fora dele; medi-lo como parte do mundo/runtime completo não amplia o blockout nem altera placement ou IA. A referência visual canônica é `Unreal/KhaaosRun/Docs/Worlds/README.md` e o manifest CIGKV. Este gate manual verifica rasterização/renderização real no navegador, não prova integração UE nem oclusão por z-buffer além do que a imagem capturada permite observar.

## Gate automatizado portátil (já executável no sandbox)

Na raiz do repositório:

```bash
node --test game-runtime/test/cigkv-trincheiras-visual-e2e.test.js game-runtime/test/cigkv-trincheiras.test.js
npm ci --prefix game-runtime   # somente se node_modules/ não estiver instalado
npm --prefix game-runtime run build
```

Com seed fixa `CIGKV-3D-01`, os testes exercitam Low e High, seis grupos/18 meshes (três por linha), bounding boxes world-space finitas e não degeneradas e orçamento da família >1.500 e ≤2.200 triângulos. Verificam draws nas poses de spawn, acesso sul, aproximação ao Proving Grounds e centro; chegada/acesso devem observar as linhas esperadas e o centro não deve pagar draws da família. Os limites de cena e draws por pose permanecem os definidos em `game-runtime/test/cigkv-trincheiras.test.js`. São contratos de geometria/culling calculado; **não** equivalem a pixels renderizados, GPU/CPU do G100 ou oclusão real.

## Alternativa end-to-end sem G100

Quando não houver o aparelho, execute no checkout/commit-alvo a bateria automatizada CIGKV, incluindo os contratos das trincheiras, solo, concertina, entrada live-action e orçamento; rode também o teste de materiais em Chromium, o build de produção e o smoke HTTP do `preview` (HTTP 200):

```bash
cd game-runtime
node --test --test-concurrency=1 test/cigkv-*.test.js test/live-action-entry.test.js test/live-action-pipeline.test.js test/footstep-surface.test.js test/cull-t70.test.js test/terreno-encosta-identidade.test.js
node --test test/priadus-pbr-browser.test.js  # Chromium/PBR auxiliar, não é teste de trincheiras
npm run build
npm run preview -- --host 127.0.0.1 --port 4190 --strictPort  # outro terminal
curl -f 'http://127.0.0.1:4190/?scenario=CIGKV&q=low&perf=1#CIGKV-3D-01'
```

Isso verifica o código integrado e os artefatos servidos end-to-end no sandbox, mas a parte visual dos testes continua baseada em contratos/headless e não é evidência de rasterização do jogo em GPU móvel.

O repositório também tem `test/priadus-pbr-browser.test.js`, que abre Chromium real para verificar geração e rasterização de mapas de material **de Priadus**. Esse teste é útil como infraestrutura de navegador, mas não valida as trincheiras CIGKV nem uma partida. Uma tentativa de abrir o runtime do jogo em Chromium headless neste ambiente chegou à tela de confirmação “18 anos ou mais”; como essa é uma declaração que cabe ao operador, não a confirme automaticamente nem contorne a tela. Logo, sem um operador autorizado para prosseguir, o browser não iniciou gameplay e não gerou captura válida das trincheiras.

Esta é a alternativa completa executável sem hardware, não um substituto de aceite manual: marque o gate automatizado/build como PASS apenas se as verificações passarem e mantenha o gate visual/performance no G100 como **PENDENTE**. Não converter HTTP 200, screenshot do consentimento, teste de textura de outro mundo ou contadores estáticos em alegação de render/performance no aparelho.

## Runbook do gate manual no G100

### 1. Build e disponibilização segura

Em um desktop autorizado com o checkout/commit que será avaliado, registre `git rev-parse HEAD` e `git status --short`, instale pelo lockfile e gere build fresco:

```bash
npm ci --prefix game-runtime
npm --prefix game-runtime run build
npm --prefix game-runtime run preview -- --port 4173 --strictPort
```

O script `preview` já vincula o Vite a `0.0.0.0`. Sirva somente em rede privada/confiável, com firewall apropriado; não exponha a porta publicamente. No G100, use Chrome estável e abra o IP LAN do desktop. Alternativamente, com depuração USB autorizada no desktop: `adb reverse tcp:4173 tcp:4173` e use `http://127.0.0.1:4173/`. Não use o servidor de desenvolvimento como evidência do build de produção.

Use URLs determinísticas (seed lida do fragmento `#...`, cenário da query):

```text
http://<host>:4173/?scenario=CIGKV&q=low&perf=1#CIGKV-3D-01
http://<host>:4173/?scenario=CIGKV&q=high&perf=1#CIGKV-3D-01
```

`?perf=1` ativa as fases de medição e `?q=` solicita o tier. A preferência gráfica salva no navegador pode prevalecer sobre a query; faça o teste em perfil de navegador limpo/de teste ou selecione o tier no menu e confirme o tier efetivo reportado. Não apague dados do perfil pessoal sem autorização. Registre também o tier/escala efetivos durante a execução; DRS/auto-tier podem mudá-los.

### 2. Condições e percurso

Antes de cada tier: aparelho frio/estabilizado, bateria e estado de carga anotados, brilho fixo, orientação fixa, sem gravação de tela ou apps pesados em segundo plano, Chrome em primeiro plano e rede estável. Registre modelo exato, versão Android/Chrome, resolução, orientação, taxa de atualização disponível, brilho, bateria/carga, temperatura/estado térmico, URL, SHA do build e tier solicitado/efetivo. Feche e reabra a partida entre Low e High; mantenha a mesma seed `CIGKV-3D-01`, percurso e condições.

Em cada tier, inspecione e capture: (1) spawn/visão inicial; (2) acesso sul e chegada, conferindo a leitura/observabilidade das linhas; (3) aproximação e flanco do Proving Grounds, conferindo cobertura/silhueta; (4) centro do cenário, verificando que a família não fica visualmente/custosamente ativa sem necessidade. Percorra ainda os seis grupos de trincheiras que o teste lista — acesso sul, flanco/perímetro do Proving Grounds, perímetros do pátio, parque e setor urbano — e faça captura legível de cada trecho visível. Não trate o Parque como parte do slice vertical.

Em cada uma das quatro poses de medição, aguarde 30 s após estabilizar a câmera e colete uma janela contínua de 60 s com a aba visível; anote interrupções, combate/atores, queda de foco, aquecimento ou mudança automática de tier/DRS. Refaça a amostra se o foco sair ou houver interferência externa, preservando e anotando a amostra descartada. Recomendado: três repetições por tier se houver variação térmica ou resultado marginal.

### 3. Evidência de render e coleta de frametime

Faça screenshots no próprio G100 (sem redimensionar nem editar; nomeie `low|high_<pose>_<n>.png`). Para telemetria, conecte o Chrome do aparelho ao Chrome DevTools de um desktop autorizado via USB/Remote Devices. Na Console, após 30 s de aquecimento e ao final de cada janela, execute e salve o objeto retornado:

```js
(() => {
  const g = window.KhaaosReplay3D?.game;
  if (!g) throw new Error('Partida 3D ainda não está pronta');
  const r = g.renderer?.info?.render;
  return {
    capturedAt: new Date().toISOString(),
    scenario: new URLSearchParams(location.search).get('scenario') || 'CIGKV (default)',
    seed: decodeURIComponent(location.hash.slice(1)) || 'CIGKV-3D-01 (default)',
    requestedTier: new URLSearchParams(location.search).get('q'),
    effectiveTier: g.quality,
    drsScale: g.drsScale,
    frame: { emaMs: g.perfMon?.ema, emaFps: g.perfMon?.fps(), samples: g.perfMon?.samples, spikes: g.perfMon?.spikes },
    lastRendererFrame: r ? { calls: r.calls, triangles: r.triangles } : null,
    phasesLast120Samples: g.framePhases?.snapshot?.() ?? null
  };
})()
```

A leitura `frame.emaMs`/`emaFps` é EMA do monitor do runtime; `spikes` conta quadros acima de 1,5× do budget após o reset interno. `phasesLast120Samples` traz média e p95 por fase na janela móvel disponível. `lastRendererFrame` é somente o quadro mais recente do `renderer.info`, não média de 60 s; anote-o como diagnóstico, não como contagem representativa de toda a pose. Se algum campo não estiver disponível, registre `N/A` e não o substitua por estimativa.

### 4. Critério e relatório

Use os budgets já definidos em `game-runtime/src/game3d/perf3d.js` como referência de runtime: Low = 22 ms (~45 fps); Medium/High = 15 ms (~60 fps). Para cada pose/tier, compare a EMA estabilizada ao budget correspondente e registre fps/EMA, contagem de spikes, fases, tier e DRS efetivos, calls/triângulos diagnósticos, captura e condição térmica. EMA acima do budget ou queda sustentada de tier é **FAIL/PENDENTE de investigação**; não invente tolerância para spikes. Capturas devem permitir identificar pop-in/culling indevido, clipping, cintilação/z-fighting, ausência de geometria/material, sombras/contraste que ocultem a silhueta e diferença Low/High. Uma captura sem defeitos não comprova FPS.

Salve um relatório em `artifacts/manual-gates/cigkv-g100/<data>-<sha>/` contendo ambiente, build/SHA, navegador, configuração, percurso, tabela de amostras, arquivos de captura, ocorrências e conclusão `PASS`, `FAIL` ou `PENDENTE`. Tabela mínima por amostra: `tier solicitado/efetivo | pose | duração | EMA ms/fps | spikes | DRS | fases (avg/p95) | calls/tris (último frame) | térmica | captura | observações`. Compare com revisão anterior no mesmo aparelho/configuração se a conclusão alegar regressão ou melhoria. Mantenha as evidências locais/na PR conforme a política do time; não comite dados pessoais do aparelho.

`PASS` manual requer todas as poses e tiers planejados, evidência verificável do G100 e resultados dentro dos budgets; falha ou evidência ausente mantém o gate não aprovado. A aceitação de UE permanece separada e só é pertinente após existir implementação/asset integrado ao projeto Unreal.

## Estado desta execução

Validação em `origin/main` `500891f2` (2026-12-31): bateria focada **141/141 passou**; Chromium PBR auxiliar **1/1 passou**; build de produção passou, com o aviso existente de chunk acima de 500 kB; smoke do `preview` respondeu HTTP 200. Chromium headless no checkout-base `a08ae8a6` abriu a tela de confirmação de maioridade, que não foi aceita/contornada automaticamente; não houve sessão de gameplay nem captura válida das trincheiras. Neste ambiente não há Moto G100 nem desktop autorizado com Chrome DevTools/Unreal Editor. Portanto, **capturas reais e medições no G100 estão BLOQUEADAS por falta de dispositivo/acesso**; resultado do gate manual: **PENDENTE — não aprovado**. Não marcar Unreal, rasterização no G100 ou performance real como PASS.
