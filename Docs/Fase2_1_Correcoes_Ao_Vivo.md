# Fase 2.1 — Correções do reteste ao vivo (Fase 2)

> **STATUS 2026-12-15 (pós-#473/#524):** o modo portal descrito neste registro
> foi APOSENTADO — decisão do Lucas (09-12): os 5 mundos entram de
> trem/comboio (`zu_train_v1`/`zu_convoy_v1`); o fallback `zu_portal_v1` foi
> removido do runtime (PR #524) e o ingresso é pino por
> `test/zu-ingress-contract.test.js`. O texto abaixo permanece como registro
> histórico da época, sem valor de comportamento atual.


Data: 2026-12-06. Base: `main` após a PR #446 (clima do CIGKV travado em dia
claro com poças e lama, opção A do Lucas). Branch:
`feat/fase2-1-correcoes-ao-vivo`. **Não reverte a PR #446.**

Este documento registra o diagnóstico de cada um dos 7 problemas do reteste
ao vivo de 2026-12-06 20:23–20:34 (gcodegames.top, após o merge da PR #445,
antes do merge da PR #446), com a evidência de código, a correção aplicada
quando a causa foi confirmada, e o que segue sem confirmação. Regra seguida:
**só se corrige o que tem causa confirmada em código ou em reprodução
empírica** (`node` com a `KhaaosSim3D` real, seed `CIGKV-3D-01`).

## 1. Tela preta após o salto — causa NÃO confirmada em código

**Observado:** em CIGKV a visão 3D ficou totalmente preta (só HUD/minimapa)
durante toda a queda; a visibilidade só voltou após o pouso.

**Verificado e descartado:**
- O céu começa em modo dia: `nightnessFor(pulse)` (`skyPhase.js`) vale 0 em
  pulso 0, e o uniforme de noite do domo começa em 0 (`world3d.js`
  `createSky`, domo de 900 m). Não há transição dia→noite durante a queda.
- A névoa em 140 m é fraca: `FogExp2` 0.0026 atenua ~12% a 140 m — não apaga
  a cena.
- Não há nenhum `webglcontextlost`/`contextrestored` em `main3d.js`,
  `world3d.js` ou `index.html`: uma perda de contexto sob renderização por
  software ficaria preta sem recuperação e sem deixar rastro — **não
  confirmado** como causa.
- O raycast da câmera TPS exclui o vagão (`noCamBlock` em `trainRide3d.js`
  154, 666–667) — descartado como causa da tela preta (ver item 7).
- A câmera da viagem (`trainRide.cameraPose`) entrega o controle à câmera do
  jogador assim que `trainOnboard` cai (`main3d.js` ~1763); não há caminho de
  código que deixe a câmera sem pose durante a queda.
- A diagnose da Fase 2 já apontava o gargalo não confirmado: renderização por
  software no navegador da captura ou CPU por frame.

**Nenhuma correção de código aplicada.** Próximo passo: reteste ao vivo com
hardware GPU (não o navegador em nuvem), e, se reproduzir, capturar o log do
console/WebGL no momento do salto. Não se deve afirmar causa sem esse dado.

## 2. FPS travado em 10 e painel GFX inalcançável — causa CONFIRMADA (painel)

**Observado:** só 2 amostras de FPS, ambas 10, após o `splitFrameDt` da Fase 2;
o botão GFX não abriu o painel em 6 tentativas (nenhum elemento do painel no
DOM).

**Verificado:**
- `splitFrameDt` está ligado corretamente (`main3d.js` ~2544–2551:
  `splitFrameDt(this.clock.getDelta())`, `updatePerf(dt, perfDt)`) e nenhum
  outro clamp sobre o texto de FPS existe (`perf3d.js` `FrametimeMonitor.push`
  descarta apenas dt > 500 ms; `updatePerf` alimenta o monitor com `perfDt`,
  o dt real). As 2 amostras de 10 **não confirmam nem descartam** o fix da
  Fase 2 — o piso antigo era exatamente 10.
- **Painel GFX — causa confirmada:** `startMatch` (`main3d.js` ~920) chama
  `canvas.requestPointerLock()` imediatamente; com o ponteiro travado, cliques
  não alcançam botões DOM como `#gfxBtn` no topbar — a única saída é ESC
  (~687 sai do pointer lock). `initGfxPanel` em si liga corretamente (o
  construtor roda após o parse do DOM; `#gfxBtn`/`#gfxPanel` existem em
  `index.html`), mas o botão é inalcançável enquanto o ponteiro está travado.
  Além disso `GFX_DEFAULTS.fps = false`: a leitura de performance (`hud3d.js`
  `setPerf`, chamada a 2 Hz por `updatePerf` só quando `gfx.fps` é true) vem
  desligada por padrão e só pode ser ligada por esse painel.
- Discrepância não resolvida: o `.perf-readout` é pequeno, fixo no canto
  inferior direito (`right: 14px; bottom: 12px`), o que não corresponde ao
  "FPS 10" grande e translúcido no centro-inferior descrito no reteste. É o
  único texto de FPS em código; a origem daquele texto grande não foi
  identificada.

**Correção aplicada (`main3d.js`, `index.html`):**
- Atalho **F3** (tecla livre — em uso: r/e/q/h/n/b/c/g/f/v/x/m, setas, 1/2,
  Escape, Espaço) alterna o painel GFX **mesmo com o ponteiro travado**:
  ao abrir, sai do pointer lock para que os checkboxes sejam clicáveis; ao
  fechar, o ponteiro volta a ser travado no próximo clique no canvas. O
  título do botão GFX passa a anunciar o atalho.
- Com o painel alcançável, a telemetria de FPS pode ser ligada em jogo e o
  `splitFrameDt` pode enfim ser validado ao vivo (amostras abaixo de 10
  provam o fix; 10 fixo com resolução variando aponta gargalo de CPU/render
  por software, como já diagnosticado na Fase 2).

## 3. Anel ciano, holowall e casas dos oficiais invisíveis — causa CONFIRMADA (culling + geometria)

**Observado:** na área da estação ZHEERS jogada, o anel ciano `#00E5FF`, a
holowall e as 3 casas dos oficiais não foram vistos; a névoa parecia âmbar,
não azul-acinzentada `#5d6f78`.

**Verificado:**
- Os marcos ficam em `RING_MIN = 205`, `RING_MAX = 340` m do centro
  (`worldmarks3d.js` `ringSpot`). O grupo de marcos chama-se
  `world-marks:<cenario>` — não começa com `shell:` — e os meshes dos marcos
  ficam abaixo de `landmarkY = 18`, logo `cullRadiusFor` (`cull3d.js`)
  devolve `propM = 110` m; o passe de culling a 4 Hz (`main3d.js` `#cullPass`,
  `CULL.passMs = 250`) define `o.visible = false` sempre que a câmera está a
  mais de 110 m. Da estação/área de spawn, os marcos estão quase sempre a
  mais de 110 m — **existem no grafo da cena, mas são invisíveis em jogo**.
  É exatamente o que o reteste observou.
- Defeitos adicionais de visibilidade: o anel do pátio é um
  `TorusGeometry(10, .55)` DEITADO no chão (`rotation.x = π/2`, y = 1.4) —
  visto de perfil a partir do solo, é uma linha; a holowall é um plano de
  12×7 m a y = 3.5 com opacidade 0.32, tênue sob `FogExp2` 0.0026 a 200–340 m.
- Sobre a névoa "âmbar": o reteste rodou **antes** do merge da PR #446, com o
  clima antigo de fim de tarde âmbar; o `#5d6f78` da Fase 2 não pode ser
  medido em hex a partir de captura. Com a PR #446 o CIGKV é dia claro com
  névoa `#b8ccd9` — a cor percebida deve ser revalidada ao vivo.

**Correção aplicada (`worldmarks3d.js`):**
- Marcos heróis do CIGKV isentos de culling via `propagateNoCull` (anel,
  holowall, 3 casas, rua de terra, manchas de lama e poças). Posições
  mantidas em r ≥ 190 m — preserva o contrato "fora da área jogável, zero
  impacto em colliders/sim" e o teste de marcos fora da área.
- Anel do pátio agora **em pé**, como um portal no horizonte: sem
  `rotation.x = π/2`, `rotation.y` voltada para o centro da arena, centro a
  y = 10 (base no chão, topo a 20 m) — legível a 100 m, como exige a bíblia P1.
- Holowall: opacidade 0.32 → 0.55.
- Testes novos em `worldmarks.test.js`: marcos heróis têm `userData.noCull`,
  anel em pé e holowall opaca.

## 4. Altímetro preso em 001 m — sim VERIFICADA correta; guarda defensiva

**Observado:** após o pouso, o altímetro ficou em `PARAQUEDAS 001 m` por ~4
min, nunca zerando (antes, na Fase 0, ficava em 140 m).

**Verificado (reprodução empírica, sim real, seed `CIGKV-3D-01`):**
- Salto de porta (`doorJump` em `trainT` 9 s → y = 5.5, `dropPhase =
  'chute'`) pousa limpo: `dropPhase` vira `null`, y = 0, `onGround = true`.
- Airdrop legado (y = 140, `dropPhase = 'sky'`): `sky → chute` em y ≈ 43.7,
  `chute → null` em y = 0. O pouso é limpo nos dois caminhos.
- O fix da Fase 2 em `hud3d.js` escreve `'000'` quando não há queda, e o CSS
  (`#altimeter { opacity: 0 }`, `.visible { opacity: 1 }`) esconde o
  altímetro fora da queda. Um `PARAQUEDAS 001 m` visível por ~4 min exigiria
  `dropPhase = 'chute'` com `p.y ≈ 1` — estado que o ramo de queda de
  `stepActorMovement` (`sim3d.js`) não produz: ele diminui `y`
  estritamente e pousa quando `a.y <= landingHeight(...)`. O evento `land`
  (visto no reteste como "Aterrissagem confirmada") só dispara quando esse
  ramo pousa o jogador e limpa `dropPhase`.
- O 140 inicial era o valor fixo do HTML (`<span id="altValue">140</span>`
  em `index.html`); a sequência 004 → 001 observada é compatível com o salto
  de porta (`JUMP_HEIGHT = 5.5` m, `zuTrain.js`), não com o airdrop de 140 m.

**Conclusão:** o pouso da sim está correto; o 001 preso **não foi
reproduzido** com a sim real. Hipóteses restantes (não confirmadas): build
servida no reteste diferente da `main` mergeada, ou leitura do momento da
queda. Correção aplicada como **guarda defensiva em duas camadas**
(`sim3d.js` + `hud3d.js`), sem mudar o comportamento do caminho normal:
- `sim3d.js` `stepActorMovement`: estado contraditório (`dropPhase` setado
  com `onGround = true`) limpa `dropPhase` antes do ramo de queda.
- `hud3d.js`: o altímetro só mostra queda quando `dropPhase` **e** o jogador
  não está no chão (`dropping = !!p.dropPhase && !p.onGround`); em solo,
  mostra `000`.
- Testes de regressão em `zu-train-protocol.test.js` (salto → pouso limpa
  `dropPhase`; airdrop → pouso limpa `dropPhase`; guarda de estado
  contraditório) e em `hud3d.test.js` (em solo com `dropPhase` residual, o
  HUD mostra `000` e esconde o altímetro).

## 5. Dano de anel "dentro do transporte" — causa CONFIRMADA (spawn fora do anel)

**Observado:** VL caiu 100→86 em CIGKV e 100→66 em Priadus antes de qualquer
salto, com "Você está fora da zona segura" repetido no rádio.

**Verificado (reprodução empírica, sim real):**
- O cheque de dano de anel (`sim3d.js` ~1204) já exclui quem está a bordo
  (`!p.trainOnboard`), e `#hurtPlayer` respeita o escudo de pouso para dano
  de anel (`zuShieldT > 0` bloqueia `kind === 'ring'`). O cheque em si está
  correto.
- **A causa é o spawn fora do anel inicial:** os spawns de Barburhen,
  Priadus, Ckesalth e Arukheea estão a **174.9 m** do centro do anel
  (`(±90, ±150)` / `(±150, ∓90)`), enquanto o raio inicial do anel é
  **170 m** (`WORLD.ring.radius`). Em Priadus a sim registra dano já no
  primeiro segundo (VL 98.5 após 1 s; jogador morto parado em 120 s se não
  se mover). Em CIGKV o spawn `(0, 150)` está dentro (150 < 170) e não há
  dano em 120 s parado — coerente com o reteste (14 de dano em CIGKV, 34 em
  Priadus: Priadus começa fora do anel; CIGKV só sofre dano se o jogador
  pousar/mover-se para fora dele, ou quando o anel encolhe).
- Os hazards de sobrevivência (`#stepGravityAnomaly` 12 dps após 120 s em
  CIGKV; `#stepSporeFog` 7 dps após 150 s em Priadus) rodam por timers da
  sim e são tardios demais para explicar o dano inicial.
- A percepção de "dentro do transporte" é leitura do momento do desembarque:
  a câmera assume o jogador assim que `!trainOnboard` (`main3d.js` ~1763).

**Correção aplicada (`scenarios.js`):** spawns dos 4 mundos trazidos para
dentro do anel inicial, mantendo a direção e a simetria — distância 174.9 →
148.7 m: Barburhen `(90,150)` → `(80,125)`; Priadus `(-90,150)` → `(-80,125)`;
Ckesalth `(150,-90)` → `(125,-80)`; Arukheea `(-150,-90)` → `(-125,-80)`.
CIGKV `(0,150)` não muda (já estava dentro). O layout não depende da posição
exata do spawn (`layout3d.js` só copia `playerSpawn`; distritos e spawns de
bots são centrados na origem; a rota do trem usa o spawn como P1 — só o
CIGKV usa trem). Teste novo em `zu-entry.test.js`: todo spawn de jogador
nasce dentro do raio inicial do anel.

## 6. Salto não disparou em Priadus — causa CONFIRMADA (modo portal, sem salto)

**Observado:** ~4 min no transporte de Priadus, Espaço ×4, E ×1, sem a
mensagem "PORTAS ABERTAS"; `QUEDA LIVRE` ficou em 140 m.

**Verificado (reprodução empírica, sim real):**
- **Fora do CIGKV não há trem nem salto.** Os 4 mundos usam o fallback de
  portal (`entryProtocol = 'zu_portal_v1'`, `trainT = null`,
  `trainOnboard = undefined` — `scenarios.js` só define `zuIngress` modo
  `train` para o CIGKV). O jogador nasce **em solo**, no spawn, sem janela
  de porta e sem salto de trem. Isso é comportamento intencional e travado
  por teste (`zu-entry.test.js`: "ZU entry keeps portal fallback outside
  CIGKV") — **o modo de entrada não foi alterado**.
- A janela de salto do trem, quando existe, dura só 8 s: `doorJump`
  (`sim3d.js`) exige `doorWindowOpen(trainT)` E `wagonJumpWindowOpen(trainT,
  wagon)`; `ZU_TRAIN.DOOR_OPEN_MS = 8000`, o vagão 0 para em
  `wagonStopMs(0) = 16000` (`zuTrain.js`, SSOT compartilhado com o servidor
  — semântica de protocolo não tocada). O jogador é sempre o vagão 0, logo
  sempre a janela mais curta. Em reprodução, `doorJump` em `trainT` 9 s
  retorna `true` (y = 5.5, `dropPhase = 'chute'`) — o gatilho funciona no
  CIGKV.
- Detalhe de precisão (menor, sem correção): `trainT` acumula `dt = 1/30` e
  após 240 passos vale `7.999999999999981`, logo `doorWindowOpen(7999.999…)`
  é falso por **um frame** (33 ms) antes de abrir. Irrelevante em jogo — o
  jogador pressiona de novo no frame seguinte.
- **O que de fato travava o jogador:** os botões do modal do Zu (`#beltBtn`,
  `#rushBtn` em `hud3d.js`) são só de clique, sem atalho de teclado, e o
  Espaço no lobby não faz nada (o handler de Espaço do `main3d.js` só
  dispara o salto de porta quando já se está a bordo). Quem abre
  `?scenario=priadus` e aperta Espaço esperando começar a partida espera
  para sempre.

**Correção aplicada (`main3d.js`, `index.html`):**
- Espaço ou Enter com o modal do Zu aberto inicia a partida com a entrada
  agressiva ("SALTAR NO CAOS" / `rush`), o CTA primário do modal. Dica
  visível adicionada ao modal: "ESPAÇO / ENTER = SALTAR NO CAOS".
- Ao iniciar em modo portal (`sim.trainT === null`), o rádio informa:
  "Entrada pelo portal — em solo; neste mundo não há salto do trem." O
  jogador não fica mais esperando portas que não existem.
- O modo portal em si e o protocolo `zuTrain.js` não foram alterados.

## 7. Câmera TPS grudada na cabeça + pistola como bloco preto — causa PARCIALMENTE confirmada

**Observado:** câmera de 3ª pessoa grudada na cabeça do avatar, bloqueando a
maior parte da visão; pistola em 1ª pessoa como um bloco preto gigante no
canto inferior direito.

**Verificado:**
- **Câmera TPS — mecanismo confirmado:** o raycast da câmera (`main3d.js`
  ~1877) parte do olho (y do jogador + 1.62) e puxa a câmera para
  `max(.5, blocked.distance − .3)` ao atingir qualquer mesh
  `BoxGeometry`/`CylinderGeometry`. O corpo do próprio operativo contém
  essas peças atrás (bolsos do torso, caixa de rádio, mochila em
  `entities3d.js` `createOperative`; torso em y = 1.22, cilindro do peito
  y 1.14–1.50, topo da mochila ~1.475). Só os meshes do trem carregam
  `noCamBlock`; **os meshes do próprio jogador não eram excluídos**. O raio
  em altura de cabeça com pitch ≈ 0 passa acima do torso/mochila, então o
  auto-acerto exige olhar para cima (a câmera desce atrás do jogador até o
  torso/mochila) — gatilho exato não confirmado em reprodução, mas o
  mecanismo de auto-colisão é real.
- **Pistola — modelo pequeno, não confirmado como causa única:** o modelo
  g19 tem 0.07×0.12×0.3 m, em (.15, −.16, −.66) relativo à câmera
  (`createWeaponModel`, `main3d.js` ~620) — não é um modelo gigante. O
  "bloco preto" é plausivelmente o viewmodel escuro (aço `#23262b`,
  metalness .8) muito próximo da câmera em cena escura, ocupando o quadrante
  inferior direito. A luz de preenchimento do viewmodel já existe (Task 59).

**Correção aplicada:**
- `entities3d.js` `createOperative`: todos os meshes do operativo recebem
  `userData.noCamBlock = true` ao serem criados — jogador, bots e o alvo
  espectado deixam de colidir com a própria câmera. O padrão já existia no
  código (trem, em `trainRide3d.js`); a exclusão vale só para os raycasts de
  câmera (TPS e espectador) — combate usa `rayAabb` contra colliders físicos,
  não meshes de cena.
- `main3d.js`: viewmodel da 1ª pessoa afastado da câmera nos dois pontos que
  o posicionam (init e troca de arma): (.15, −.16, −.66) → (.17, −.19, −.80).
  Ajuste de sensação (~20% menor na tela), **a validar ao vivo** — não é
  apresentado como correção de causa confirmada.

## O que segue sem confirmação (para o próximo reteste ao vivo)

1. **Tela preta após o salto (item 1):** sem causa em código. Retestar com
   GPU; se reproduzir, capturar log do console/WebGL no salto.
2. **Fix `splitFrameDt` (item 2):** 2 amostras de 10 não provam nem refutam.
   Com o painel GFX alcançável (F3), medir FPS em jogo com a telemetria
   ligada.
3. **Cor da névoa do CIGKV (item 3):** o reteste viu o clima antigo (âmbar);
   o dia claro da PR #446 (`#b8ccd9`) precisa de confirmação visual.
4. **Altímetro 001 (item 4):** pouso verificado correto em reprodução; o
   001 preso não foi reproduzido — observar no próximo reteste.
5. **Sensação do viewmodel (item 7):** o afastamento da pistola é ajuste de
   sensação; validar ao vivo se o "bloco preto" some.
6. **Texto "FPS 10" grande no centro-inferior (item 2):** único texto de FPS
   em código é o `.perf-readout` pequeno no canto inferior direito; a origem
   do texto grande não foi identificada.

## Arquivos alterados

- `game-runtime/src/game3d/scenarios.js` — spawns dos 4 mundos para dentro do anel inicial.
- `game-runtime/src/game3d/worldmarks3d.js` — marcos heróis do CIGKV isentos de culling; anel do pátio em pé; holowall mais opaca.
- `game-runtime/src/game3d/main3d.js` — F3 alterna o painel GFX; Espaço/Enter inicia a partida no lobby; mensagem de entrada por portal; viewmodel afastado.
- `game-runtime/src/game3d/hud3d.js` — altímetro só mostra queda fora do chão.
- `game-runtime/src/game3d/sim3d.js` — guarda: `dropPhase` contraditório com `onGround` é limpo.
- `game-runtime/src/game3d/entities3d.js` — meshes do operativo com `noCamBlock`.
- `game-runtime/index.html` — dica de teclado no modal do Zu; título do botão GFX anuncia F3.
- `game-runtime/test/worldmarks.test.js` — marcos heróis isentos de culling; anel em pé; holowall opaca.
- `game-runtime/test/zu-entry.test.js` — spawns dentro do anel inicial.
- `game-runtime/test/zu-train-protocol.test.js` — salto/airdrop → pouso limpa `dropPhase`; guarda de estado contraditório.
- `game-runtime/test/hud3d.test.js` — HUD mostra `000` em solo mesmo com `dropPhase` residual; fixture do teste grande ajustado (queda real tem `onGround = false`).
- `game-runtime/test/scenarios.test.js` — valor travado do spawn de Barburhen atualizado para o novo spawn dentro do anel.
- `Docs/Fase2_1_Correcoes_Ao_Vivo.md` — este documento.

## Testes

- Reprodução empírica (sim real, seed `CIGKV-3D-01`, `node`): salto de porta
  e airdrop pousam limpos; Priadus perdia VL já no 1º segundo por spawn fora
  do anel; `doorJump` funciona em `trainT` 9 s; modo portal confirmado nos 4
  mundos.
- `npm test` em `game-runtime/` (checkout esparso da `main` + arquivos da
  branch, com `server/` presente): **1399 testes, 1371 passaram, 15
  falharam**. Baseline na mesma `main` sem as mudanças: 1394 testes, 1366
  passaram, 15 falharam — **sem regressão**: os 15 falhos são os mesmos 12
  arquivos pré-existentes de ambiente (faltam arquivos fora de
  `game-runtime/`, ex. `Content/Avatars/avatar_catalog.json`). 5 testes
  novos, todos passando; suítes-alvo (`worldmarks`, `zu-entry`,
  `zu-train-protocol`, `hud3d`, `cull-t70`, `world-identity-t71`,
  `realism-f41`, `hero3d`): **98/98**. `node --check` OK nos 6 módulos
  alterados. Sem `vite build` e sem captura ao vivo neste ambiente — o
  reteste ao vivo após o merge é o passo seguinte (ver item 1 e 2 acima).
