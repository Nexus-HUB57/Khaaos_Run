# Fase 2 — CIGKV como vitrine (gráficos muito reais)

> Principal Dev PhD — Khaaos Run. Base: P0 (auditoria) + P1 (bíblia de
> identidade), PR #444 mergeada. Runtime web em `gcodegames.top`.

## Diagnóstico de performance (com evidência de código)

### 1. O HUD de FPS tinha piso artificial em 10 — corrigido

O loop do `main3d.js` clampava o dt em 0,1 s (`Math.min(.1, clock.getDelta())`)
e alimentava o monitor de frametime com o valor clampado. A EMA do
`FrametimeMonitor` (perf3d.js) saturava em 100 ms, então o FPS do HUD nunca
lia menos que 10 — e o DRS/auto-tier não enxergavam o custo real do frame:
100 ms e 250 ms pareciam o mesmo "10 FPS".

A captura ao vivo da Fase 0 (2026-12-06, 18:33–19:10 -03) mediu 10 FPS em
todas as amostras, nos 5 mundos, com resolução dinâmica de 55% a 88% e
qualidade LOW/MEDIUM/HIGH alternando. Esse valor era compatível com um
frame real de 100 ms OU PIOR — a telemetria não distinguia.

**Correção:** `splitFrameDt(rawSeconds)` em `perf3d.js` (puro, testado):
a simulação segue com o dt clampado em 0,1 s (estabilidade), mas o monitor
de frametime, o DRS e o auto-tier recebem o dt real (até o descarte de
500 ms de aba em background). O HUD passa a mostrar o FPS verdadeiro
(ex.: frame de 200 ms lê 5 FPS, não 10).

### 2. Por que 10 FPS não subia ao baixar a resolução

O DRS/auto-tier JÁ estava ligado no código (`updatePerf` em `main3d.js`,
orçamentos de 15 ms high/medium e 22 ms low, piso DRS 0,55, downgrade de
tier só no piso + 6 s de overload + dwell de 10 s). Cada entrada de cenário
recomeça no tier resolvido (`resolveQuality`: `high` para não-touch com
> 4 GB de RAM — pixelRatio 1,75, sombras 2048, SSR + SSAO), então o rótulo
de qualidade alternando entre partidas é o comportamento esperado, não
ping-pong dentro da partida.

FPS fixo em 10 com a escala de resolução variando de 55% a 88% aponta
para um gargalo que NÃO é fill-rate: ou renderização por software
(SwiftShader) no navegador da captura, ou CPU por frame (o loop executa
simulação, culling, sync de portas/janelas/loot/entidades, animadores de
marcos/fauna/interiores, DamageNumbers com re-projeção DOM a cada frame e
HUD a cada frame). **Não confirmado** qual dos dois — não há
`failIfMajorPerformanceCaveat` nem detecção de renderizador por software
no código, e a captura não registrou o backend WebGL. Próximo passo:
medir o FPS real em um dispositivo com GPU dedicada e registrar o
`WEBGL_debug_renderer_info`.

### 3. Bugs da Fase 0 ao vivo

| Bug | Causa confirmada no código | Status |
|---|---|---|
| `QUEDA LIVRE 140m` travado após o pouso | Sim. `hud3d.js` só escrevia o texto do altímetro DURANTE a queda; ao pousar (`dropPhase = null`) o elemento sumia por opacidade, mas o texto `140` (altitude de inserção `DROP_START_Y = 140`, sim3d.js) ficava congelado no DOM e podia reaparecer. | **Corrigido**: sem queda, o altímetro volta a `000` / `0%`. |
| Tela preta após o salto e em Priadus em 1ª pessoa | Não confirmada. O handover de câmera (trem → jogador) não tem falha visível no código estático; em Priadus, o fog `#2a2f45` (azul-marinho quase preto) + céu `#0a0f1c` + densidade de árvores ×7 deixavam o mundo ilegível por design. | **Mitigado, não corrigido**: fog de Priadus trocado para verde-esporo visível `#42584a` (P1). A causa da tela preta pós-salto segue sem confirmação. |
| `NOCAUTEADO` persistiu após medkit +30 | Não investigada nesta fase (lógica DBNO fora do escopo de gráficos). | Não corrigido. |
| `SEM MUNIÇÃO — [R]` com `Pistola 9MM 15/45` | Não investigada nesta fase (HUD de recarga fora do escopo de gráficos). | Não corrigido. |

## O que mudou visualmente em CIGKV

Aplicação da bíblia P1 (cores, marcos, luz) no runtime web:

- **Pátio de Armamento**: anel de energia CIANO `#00E5FF` (toro emissivo) no
  horizonte do CIGKV, fora da área jogável (anel ≥ 190 m, zero impacto em
  gameplay).
- **Holowall**: parede holográfica ciano translúcida voltada para o centro
  da arena, com pulso de brilho (animador).
- **Casas dos Oficiais**: 3 casas em ruína (concreto militar `#8A8F98` +
  madeira velha `#6B4A2F`), uma com telhado tombado — a Khaaos Ville do
  PDF de referência.
- **Névoa do CIGKV**: de marrom `#57382f` para azul-acinzentada `#5d6f78`,
  para o contraste sol âmbar × tecnologia fria dominar a cena.
- **Névoa de Priadus**: de azul-marinho quase preto `#2a2f45` para
  verde-esporo `#42584a` — densa, mas legível, nunca preta.
- **Variação por instância** (anti-repetição): matiz determinística por
  instância (`setColorAt`, seed do cenário) em domos/tubos de coral,
  troncos/copas de mangue (Priadus), mesas/colunas/bandejas/dunas
  (Ckesalth). Contagens e posições não mudam; nenhum marco hero é
  compartilhado entre mundos.

## Testes

Comando canônico do repo: `npm test` (`node --test test/*.test.js` em
`game-runtime/`).

- `test/perf3d.test.js`: novo teste de `splitFrameDt` (sim clampada em
  0,1 s, telemetria com dt real, descarte de aba em background, entrada
  inválida).
- `test/worldmarks.test.js`: novos testes Fase 2 (Pátio/Holowall/Casas
  presentes com emissivo `#00e5ff`; variação de matiz em copas e dunas;
  contagens pinadas de Priadus/Ckesalth preservadas).
- `test/world-identity-t71.test.js`: novo teste de névoa com assinatura
  por mundo (CIGKV `#5d6f78`, Priadus `#42584a`, distintas e nunca pretas).

Resultado local (2026-12-06, `node --test` em `game-runtime/`, three
0.169.0): testes-alvo `perf3d` + `world-identity-t71` = 28/28 e
`worldmarks` = 18/18 (incluindo os 4 testes novos da Fase 2). Suíte
completa: 988 testes, 927 passaram, 61 falharam — as 61 falhas são
pré-existentes na main pura (984 testes, 923 passaram, 61 falharam, com a
mesma lista de arquivos: ambiente local sem `server/` e sem os GLBs no
disco, ex.: `ERR_MODULE_NOT_FOUND: server/room3d.js`). Nenhuma regressão.

## O que não foi confirmado

- FPS real após a correção em dispositivo com GPU dedicada; draw calls
  (sem contador visível no painel GFX); tempo de carregamento exato.
- Causa da tela preta após o salto (mitigação de Priadus aplicada, causa
  raiz sem confirmação).
- Se o modelo de Khael Vance no runtime web é o hero do Vertical Slice
  ou um placeholder procedural.
- Nenhum build UE5 executado; nenhuma captura ao vivo após estas mudanças.

## Próximo passo recomendado

Medir o FPS real no navegador com GPU dedicada após esta PR (o HUD agora
mostra o valor verdadeiro), confirmar ou descartar o gargalo de
renderização por software, e só então decidir entre otimizar o loop por
frame ou aceitar o piso de hardware.
