# Roadmap técnico — qualidade visual de Ckesalth

**Status:** proposta executável; baseline visual atual ainda precisa ser capturado no runtime atualizado.
**Escopo:** elevar a qualidade de apresentação do mundo Ckesalth, preservando a identidade já registrada e sem modificar gameplay, outros mundos ou a branch `main`.
**Base de trabalho:** `origin/main` em `33a3e3ff5740a9425fb5d9c08810813fa8929bfc`; branch local `feat/ckesalth-visual-quality-20261227`.
**Referências canônicas:** `README.md` (identidade/setores), `Docs/P1_Fase1_Biblia_Identidade.md` §P1.4, `Docs/P1_Errata_Visual.md` §Ckesalth e `Docs/Fase4b_Ckesalth.md`.

## 1. Objetivo e princípio de execução

Transformar Ckesalth de um conjunto de formas procedurais reconhecíveis em um mundo com leitura autoral, materiais convincentes, silhuetas distintas e apresentação consistente entre presets. O trabalho será incremental, mensurável e reversível. Um resultado não será declarado “aprovado” apenas por compilar, passar testes headless ou parecer melhor ao autor.

A prioridade é **provar a identidade antes de aumentar a quantidade de conteúdo**. Primeiro se mede e compara o que existe; depois se ajustam luz, materiais e marcos em uma fatia vertical; só então se expande para o restante do mundo. Gameplay, layout canônico e orçamento de performance permanecem invariantes salvo decisão explícita e documentada.

## 2. Contrato visual congelado

### Decisões canônicas já documentadas

- Identidade: deserto de petróleo em chamas, areia pálida, refinaria central, fogo como elemento hero e palmeiras caídas como lápides.
- Paleta dominante: areia `#E8D9A8`, chama `#FF6A00`, óleo `#1A1512`, ferrugem `#9A4A1A`, branco-osso `#F2EAD8`.
- Assinatura atmosférica: meio-dia, sol alto e branco, exposição alta, calor tremeluzente, névoa de calor no horizonte e fumaça tóxica laranja-escura.
- Marcos nomeáveis: refinaria central; mesa estratificada maior com chaminé; resort abandonado no deserto plano.
- Resort: concreto curvo em ruína, ferrugem, piscina verde estagnada, entulho e palmeiras caídas. A piscina verde não pode ser confundida com óleo.
- Refinaria: tanques, tubulações, pumpjack e flare. Lagoa de óleo em chamas e palmeira arrancada são elementos assinatura.
- Exclusões rígidas: nenhum mar, nenhuma montanha/mesa no fundo de resort ou refinaria, nenhuma leitura de erupção vulcânica; quicksand e elementos visuais não autorizam mudança de mecânica.
- Os marcos e seus nomes/posições atuais são contratos existentes. Este roadmap não altera bounds, setores, spawns, POIs, loot, ZEX, colliders ou regras de anel.

### Hipóteses e evidências ainda insuficientes

- As capturas `f42`, `f43` e `f49` registradas no repositório mostram possíveis defeitos (cena escura/flat, chama cônica sobre disco, materiais e silhuetas low-poly), mas não foi demonstrado que sejam capturas do código de `origin/main` atual.
- `docs/assets/world-references/ckesalth-desert-settlement.png` é uma referência pequena de assentamento, não uma aprovação completa nem um asset final; a licença não está registrada.
- O concept Unreal listado em Git LFS ainda precisa ser materializado e inspecionado. Sua existência não prova, por si só, que cada imagem/variação seja a aprovação editorial atual.
- Até que a pessoa responsável pela aprovação forneça/aponte o material aprovado, o time pode implementar o contrato escrito e propor uma direção, mas não deve alegar correspondência visual literal com uma imagem não disponível.

## 3. Fases, dependências e Definition of Done

### Fase 0 — Baseline reproduzível e proveniência

**Objetivo:** estabelecer uma comparação válida antes de qualquer ajuste visual amplo.

**Entregáveis:** versão/commit, seed fixa, câmera e coordenadas, resolução, preset, plataforma, estado do HUD, lista de marcos enquadrados e capturas originais sem pós-processamento; inventário das referências aprovadas e sua proveniência/licença; métricas de CPU/GPU disponíveis.

**Protocolo mínimo:** capturar cada um dos três marcos em aproximação e em vista aberta, incluindo leitura a 100 m; capturar o spawn e a lagoa/flare; repetir Low/Medium/High. Para comparações A/B, manter o mesmo estado de câmera, exposição, resolução e hora simulada. Preservar PNG original e metadados; não usar imagem comprimida como único registro.

**DoD:** baseline versionado; todas as imagens ligadas a commit/seed/preset; limitações do dispositivo registradas; lista de referências com origem e aprovação explícitas. Nenhuma pontuação estética é inventada nesta fase.

### Fase 1 — Contrato de arte e orçamento técnico

**Objetivo:** traduzir o cânone escrito em especificação verificável para runtime web e UE5.

**Entregáveis:** matriz de material (areia, metal queimado, ferrugem, óleo, concreto, tecido/palha, água estagnada e fogo), resposta PBR pretendida, escala de detalhe, regras de variação, hierarquia de silhuetas, exposição/white balance, paleta de fumaça e lista de “não fazer”. Registrar as decisões pendentes como hipóteses, nunca como cânone implícito.

**DoD:** cada material assinatura tem referência aprovada ou indicação de “proposta”; cada landmark tem enquadramento e faixa de distância; os limites de draw calls, triângulos, memória de textura e efeitos por preset estão publicados antes de subir fidelidade.

### Fase 2 — Vertical slice da refinaria

**Objetivo:** corrigir primeiro o marco central, pois concentra a identidade e permite validar materiais, luz, fogo e leitura à distância em uma área limitada.

**Escopo permitido:** apresentação do flare/chaminé, superfície da lagoa, materiais do conjunto de refinaria e variações determinísticas de acabamento. Substituir uma forma procedural por outra é preferível a acumular meshes sem benefício mensurável. Não deslocar nem criar POIs de gameplay.

**Gates:** (a) leitura inequívoca como refinaria e fogo a 100 m, sem HUD; (b) fogo distinguível de uma forma cônica simples em capturas antes/depois; (c) óleo reconhecível como superfície distinta da areia e da piscina; (d) paleta canônica preservada; (e) sem mar/montanhas; (f) mesmos marcos e contagens de objetos estruturais; (g) sem regressão de teste ou estouro do orçamento Low.

**DoD:** capturas A/B reproduzíveis; teste de regressão das propriedades visuais e invariantes; contagem de meshes/triângulos por preset; inspeção humana registrada; caminho de rollback claro.

### Fase 3 — Resort e vilarejo beduíno

**Objetivo:** estabelecer contraste de materiais/silhuetas sem converter o cenário em coleção genérica de primitivas.

**Escopo:** ruína brutalista com quebra de contorno e manchas coerentes; piscina estagnada com leitura cromática/reflectância separada do óleo; vilarejo com tecido/palha/madeira legíveis; palmeiras tombadas com raízes e frondes visíveis. Toda variação é determinística por seed ou índice de instância e não modifica o layout.

**DoD:** resort nomeável sem mar/montanhas; piscina verde nunca classificada visualmente como óleo nos testes de leitura; tenda, palmeira e concreto têm resposta/material distinto; cobertura de landmarks mantida em Low/High.

### Fase 4 — Terreno, repetição e perigos

**Objetivo:** refinar textura/escala de areia, dunas e mesas e remover repetição perceptível sem perder as vantagens de instancing.

**Escopo:** material procedural multi-escala com repetição controlada; variação de tonalidade/rotação/escala limitada pelo cânone; mesas do anel continuam quatro; lava visual permanece visual; quicksand continua visual-only salvo implementação de gameplay separada e autorizada.

**DoD:** escala texel/métrica validada em close e vista de 100 m; repetição registrada no baseline e reduzida; não há montanhas/mar proibidos; orçamento de geometria e memória dentro dos limites; testes de variação determinística.

### Fase 5 — Atmosfera, apresentação e legibilidade

**Objetivo:** alinhar luz branca de meio-dia, calor, fogo, fumaça e exposição sem lavar a paleta nem esconder o jogo.

**Escopo:** validar exposição e color management, haze/heat shimmer de custo controlado, emissividade do fogo e densidade/cor de fumaça; criar protocolo de captura sem HUD para regressões. Não usar pós-processamento para mascarar falta de forma/material.

**DoD:** visual distinto de Barburhen/Priadus; fog transmittance e landmark legibility mantidos; cenários de combate continuam legíveis; captura A/B validada no navegador real e nos tamanhos de tela-alvo.

### Fase 6 — Avaliação cega e aceitação de arte

**Objetivo:** substituir opinião isolada por critério de leitura independente.

**Protocolo:** 10 screenshots por mundo, no mesmo trajeto de câmera, sem HUD/nome/minimapa; avaliadores sem participação na produção identificam mundo e landmark. Registrar mundo real, resposta, marco usado e confusão. Usar o critério canônico de identificação correta em pelo menos 80% por mundo e no conjunto. O conjunto de Ckesalth precisa incluir os três landmarks e pelo menos uma imagem de hazard.

**DoD:** resultados brutos anexos, taxa calculada, comentários de confusão e decisão assinada por responsável de arte/produto. Abaixo da meta, corrigir paleta, luz ou silhueta antes de adicionar assets.

### Fase 7 — Performance real e compatibilidade

**Objetivo:** comprovar que o ganho visual atende às plataformas reais.

**Medições:** frame time/FPS reais, p50/p95, draw calls, triângulos, memória de texturas e carga inicial em Low/Medium/High; registrar dispositivo, navegador, GPU/driver, resolução e build. Medir em pelo menos um aparelho Android de entrada/médio e um desktop representativo antes de definir promessas de compatibilidade.

**DoD:** nenhum benchmark headless é apresentado como FPS; metas por dispositivo são acordadas a partir da matriz de hardware. O limite de 16,67 ms p95 em Medium no UE5 permanece gate de produção, mas só pode ser alegado após captura/medição em runner com GPU real. A melhoria não pode ultrapassar o teto atual do Low nem degradar mundos não relacionados.

### Fase 8 — Portabilidade e validação UE5.8

**Objetivo:** transferir a identidade validada no runtime web para o alvo final sem equiparar fidelidade entre renderizadores.

**Entregáveis:** material master PBR, parâmetros de exposição e atmosfera, correspondência dos landmarks, capturas no Editor e lista explícita de divergências. Validar combinações de preset/iluminação/câmera previstas na Bíblia e perfil de performance com GPU.

**DoD:** capturas reais do UE5.8, 24 combinações conforme o plano canônico quando infraestrutura permitir, frame-time p95 atendido no Medium, teste de estabilidade/soak e sign-off. Sem Editor/runner GPU, esta fase fica “não validada”, não “passou”.

## 4. Gates permanentes de engenharia

1. Branch dedicada baseada em `origin/main` atual; não editar nem fazer commit direto em `main`.
2. Cada PR altera somente o escopo visual aprovado. Nenhuma edição em gameplay, economia, servidores, autenticação, assets de outros mundos ou configuração de deploy.
3. Testes de invariantes: nomes e presença de landmarks, posição/layout, limites de densidade/mesh/triângulos por preset, skyline sem mar/montanhas e ausência de consumo acidental do RNG compartilhado.
4. Testes visuais: capturas sem HUD no seed/câmera fixos, diff por região e revisão humana. Diferenças de screenshot não são aceitas/rejeitadas apenas por threshold automático de pixels.
5. Performance real separada de métricas estáticas/headless; hardware e condições publicados.
6. Novos assets externos requerem proveniência, licença, permissão de redistribuição e aprovação visual. Na ausência disso, usar protótipos procedurais claramente marcados.
7. Nenhum push, PR, merge ou deploy deste escopo é presumido por autorizações de tarefas anteriores; solicitar autorização específica antes de publicar alterações.

## 5. Prioridade imediata

1. Obter ou localizar as imagens/renderizações realmente aprovadas e confirmar a plataforma-alvo/hardware prioritário.
2. Inspecionar o concept Unreal em LFS e validar proveniência/licença, sem tratá-lo automaticamente como arte final.
3. Capturar baseline atualizado da branch de trabalho no runtime, não reutilizar capturas antigas como estado atual.
4. Executar a vertical slice da refinaria com alterações restritas a materiais/silhuetas de fogo e óleo, acompanhadas de teste e comparação A/B.
5. Rever o resultado antes de prosseguir para resort, vilarejo, terreno e migração UE5.

## 6. Registro de evidência e aprovação

Para cada fase, guardar: commit, seed, preset, device, resolução, câmera, HUD on/off, capturas antes/depois, métricas, comandos de teste, resultado, limitações e pessoa responsável pela aprovação. A aprovação deve distinguir: “passou teste técnico”, “passou revisão visual” e “foi aprovado contra referência”. São três estados diferentes.
