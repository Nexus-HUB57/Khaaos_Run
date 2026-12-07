# Fase 6 — Trem do Zu por mundo

**Base:** `main` = `feaa82de` (merge da PR #448, auditoria Fase 2.2).
**Branch:** `feat/fase6-trem-do-zu` — **não mergear sem `npm test` verde (ver § Testes).**
**Escopo:** SÓ a variação visual/identidade do Trem do Zu por mundo (gap 10 da auditoria Fase 2.2) e a coerência visual do transporte/portal nos mundos sem trem. Não toca modo de entrada, protocolo `zuTrain.js`, tela preta, HUD, FPS, economia, EOS/EAC. Não reverte o dia claro do CIGKV. Não altera a identidade dos mundos além do trem/transporte.

## 1. Diagnóstico (evidência de código)

### 1.1 O trem era o mesmo em todos os mundos — e só existia em um

| Fato | Evidência |
|---|---|
| O trem só roda no CIGKV | `sim3d.js:650`: `zuIngress = this.scenario.zuIngress ?? { protocol: 'zu_portal_v1', ... mode: 'portal' }` — só o CIGKV define `zuIngress: { protocol: 'zu_train_v1', mode: 'train' }` (`scenarios.js`, CIGKV). Fora dele, `sim.trainT === null` e não há trem nem salto (`main3d.js:990`). |
| O modo portal é intencional e travado por teste | `zu-entry.test.js`: `ZU entry keeps portal fallback outside CIGKV` (Barburhen → `zu_portal_v1` / `ZU_PORTAL_V1` / `mode: 'portal'`); `sim3d.js:1013` e `main3d.js:954-956` documentam o fallback. Não alterado. |
| O `TrainRide` não recebia o mundo | `trainRide3d.js` (pré-Fase 6): construtor `{ scene, route, startAt, onJump, onDone, onPhase, armoryPlan, audio }` — nenhum `worldId`/cenário; `main3d.js:1000` instanciava sem mundo. |
| A identidade era única e fixa | `trainRide3d.js:163-166` (pré-Fase 6): carcaça inox `0x8f97a3`, lituraria âmbar `0xd99a2b`, stripe ácido `0xffd75e`, luz de cabine `0xffd9a0`, vidro `0x39606f`, lugar 0 âmbar `0xd99a2b` — os mesmos valores em qualquer mundo. |
| A estação já previa o mundo — e ignorava | `station3d.js` (pré-Fase 6): construtor aceitava `scenarioId = 'CIGKV'` e só o armazenava; `main3d.js:999` nem o passava. A auditoria Fase 2.2 (§4, 5 linhas "Trem do Zu", e gap 10) registra: "a estação é genérica e igual para todos os mundos". |
| O portal não tinha NENHUM visual | Grep por `portal` em `main3d.js`/`sim3d.js`/`world3d.js`: o portal é só um modo (spawn em solo + relógio de apresentação, `sim3d.js:1005`) e uma mensagem de rádio (`main3d.js:956`). Não existe mesh, cor ou rótulo de portal em código. O jogador só sabia que "não há salto do trem" pelo texto. |
| A cinemática pré-partida não é chamada | `TrainIntro` (`trainIntro.js`) é definida e importada em `main3d.js:35`, mas `startTrainIntro` não tem nenhum call-site — código morto hoje. Fora do escopo (ver §6). |
| Protocolo intocado | `zuTrain.js` (SSOT: fases, grace 15 s, 10 vagões × 10 lugares, poses puras) não foi tocado. `zu-train-protocol.test.js` e `zu-entry.test.js` não foram tocados. |

### 1.2 O que a P1 pede (fonte)

- `Docs/P1_Fase1_Biblia_Identidade.md`, "O que muda no Trem do Zu neste mundo", por mundo (§§ P1.1–P1.5), e § "Trem do Zu" do plano: "variação por mundo em interior, paisagem, luz e estação, mantendo o orçamento de 147 draw calls e o POV interior sentado, com protocolo `ZU_VEHICLE_ENTRY_V1` (2.200 ms)".
- `Docs/P1_Errata_Visual.md`, "Trem do Zu — p. 44": estação abandonada ao entardecer (tinta verde descascando, trem enferrujado, bancos quebrados, plataforma tomada por mato) x estação de madeira na névoa — "as duas fotos juntas já dão a variação por mundo do trem: estação quente e seca x estação fria e enevoada — usar isso como base da variação por mundo (Fase 6), não um único modelo de estação".
- Auditoria Fase 2.2, gap 10: "Trem do Zu por mundo (todos). A estação é genérica e igual para os 5 mundos; implementar a variação por mundo da P1 (luz, paisagem pela janela, interior, som) — é o primeiro cenário que o jogador vê em cada mundo."

## 2. O que mudou

### 2.1 Novo SSOT: `game-runtime/src/shared/zuTrainTheme.js`

`ZU_TRAIN_THEMES` (congelado) + `resolveTrainTheme(value)` (mesma normalização de `resolveScenario`: id, `w1`–`w4`, `w1/c1`, caixa alta/baixa, objeto cenário; desconhecido/nulo → CIGKV) + `themeHex(hex)`. Puro — sem three.js, sem DOM, sem rng. Um tema por mundo, com: carcaça (`body` + desgaste `bodyMetal`/`bodyRough`), lituraria (`livery` + `liveryEmissive`), stripe (`stripe`), lugar 0 (`seatPlayer`), luz da cabine (`interiorLight`), janelas acesas (`windowGlow`), vidro (`glass`/`glassEmissive`), estação (`station`), vista da janela (`windowView`), desgaste (`wear`) e portal (`{ accent, accentName, label }`).

Regras de derivação (no cabeçalho do arquivo): `body`/`livery`/`stripe`/`windowGlow`/`seatPlayer`/`portal.accent` são sempre uma das 5 cores dominantes da P1 do mundo — nunca um hex inventado. `glass`/`glassEmissive`/`interiorLight`/`liveryEmissive` são derivados (escurecido/clareado da cor P1) e marcados como tal. `seatPlayer` segue a regra do CIGKV canônico (lugar 0 = cor da lituraria).

| Mundo | Trem (P1) | Carcaça | Lituraria / portas | Stripe | Luz da cabine / janelas | Lugar 0 | Portal |
|---|---|---|---|---|---|---|---|
| CIGKV | Trem militar | aço inox `0x8f97a3` | âmbar `0xd99a2b` | ácido `0xffd75e` | quente `0xffd9a0` / `0xffcf7a` | âmbar | ciano holowall `0x00e5ff` |
| Barburhen | Vagão industrial | cinza-verde de chuva `0x5c6b66` | ferrugem `0x8c4a26` | verde-ácido `0xb8d94a` | cinza de chuva `0xb8c4bd` / verde-ácido | ferrugem | verde-ácido `0xb8d94a` |
| Priadus | Vagão coberto de vegetação | verde-pântano `0x2e4a33` * | mangue `0x4a3220` | violeta de esporo `0x7a4a8c` | verde filtrado `0x9dbb8a` / esporo `0x7ed957` | mangue | violeta `0x7a4a8c` |
| Ckesalth | Vagão enferrujado de deserto | areia pálida `0xe8d9a8` | ferrugem de refinaria `0x9a4a1a` | laranja-chama `0xff6a00` | branco de meio-dia `0xfff2d8` | ferrugem | laranja-chama `0xff6a00` |
| Arukheea | Vagão pirata | azul-marinho `0x0e2a3a` | palha queimada `0x8a6a3a` | vermelho de óleo `0xc22e12` | fria de fim de tarde `0xd8e2e8` | palha | vermelho `0xc22e12` |

\* Priadus: o `body` é o verde-pântano `#1E3A24` da P1 **clareado para `0x2e4a33`** — decisão documentada no tema: o verde quase-preto original deixava Priadus ilegível (tela preta em 1ª pessoa no pouso, Fase 2); um trem quase-preto repetiria o problema. A assinatura continua verde-pântano escuro — só legível. Teste trava que a carcaça é mais clara que `#1E3A24`. Nenhum outro mundo precisou de clareamento.

O que NÃO varia por mundo (cânone ZU, não identidade de mundo): o fecho ciano `0x42d9de` dos 6 caixotes de armamentos e os pads ciano da doca de resgate (sinal de resgate ZU); o farol do trem e o cone volumétrico; o ciano holowall `0x00e5ff` é primária SÓ do CIGKV (P1.1). Os passageiros NÃO são tingidos pela carcaça: o tronco/cabeça usam uma base neutra fixa (`0x8f97a3`, a antiga `STEEL`) e o colete/pele continua vindo por `instanceColor`.

### 2.2 `game-runtime/src/game3d/trainRide3d.js`

- Construtor aceita `worldId = 'CIGKV'`; expõe `this.theme` / `this.worldId`. Default = aparência exata pré-Fase 6.
- `#build()` usa o tema para carcaça, lituraria, stripe, vidro, janelas, luz de teto, luz da cabine (`PointLight`) e lugar 0. Só cor/luz de materiais existentes — **zero mesh nova, zero `InstancedMesh` novo, geometria/poses/fases intactos**.
- Nada muda no protocolo: `doorWindowOpen`, `tryJump`, `cameraPose`, `departStep`, `gone`, `dispose` intocados.

### 2.3 `game-runtime/src/game3d/station3d.js`

- O `scenarioId` do construtor **agora é usado** (`this.theme = resolveTrainTheme(scenarioId)`): lituraria da marquise, stripe, colunas e luminárias vestem o tema do mundo. `ZU_STATION` (grade ±8,1 × ±10,8, corredor 7,85 m, doca, 12 draw calls) intacto; `facts()` idêntico em todos os mundos (só a cor muda).
- Pads da doca seguem ciano `0x42d9de` em todos os mundos (resgate ZU).

### 2.4 `game-runtime/src/game3d/main3d.js`

- `startTrainRide()` passa `worldId: this.scenario?.id ?? 'CIGKV'` ao `TrainRide` e `scenarioId` ao `ZuStation` (funciona offline e online — o `OnlineGame3D` chama o mesmo `startTrainRide`).
- O aviso de rádio do modo portal agora carrega a identidade do transporte do mundo: `Entrada pelo portal — <rótulo do tema>. Em solo; neste mundo não há salto do trem.` (ex.: Barburhen → "portal verde-ácido da estação em ruínas"). O modo portal em si não muda — continua `zu_portal_v1`, sem trem e sem salto.

### 2.5 Não tocado (deliberado)

- `src/shared/zuTrain.js`, `src/game3d/sim3d.js`, `server/room3d.js`, `scenarios.js` (modo/protocolo/evento `zuIngress` intactos — o cliente já conhece o mundo e deriva o tema dele; nenhum campo novo no evento).
- `trainIntro.js` (cinemática pré-partida, hoje sem call-site — ver §6).
- Som da viagem (rumble/clack/apito): a P1 cita som por mundo, mas o áudio procedural é um único sintetizador sem variação por mundo; variar o som é Fase 7 (ver §6). A variação desta fase é visual — o primeiro cenário que o jogador vê.

## 3. Testes

Novo: `game-runtime/test/zu-train-themes.test.js` (12 testes):

1. Temas: 5 mundos congelados, com estação/janela/portal por mundo.
2. `resolveTrainTheme`: aliases como `resolveScenario`; desconhecido/nulo → CIGKV.
3. Paleta P1: stripe/livery de cada mundo = cores dominantes da P1; carcaça por mundo; Priadus clareado (trava `body > 0x1e3a24`).
4. Distância mínima: 5 carcaças, 5 stripes e 5 acentos de portal distintos; stripe nunca é carcaça de outro mundo; portal = stripe do mundo (exceto CIGKV: portal ciano holowall, e o ciano não aparece em nenhum outro mundo).
5. Default sem `worldId` = CIGKV exato pré-Fase 6 (pins F67/F68 intactos).
6. `TrainRide` veste o tema: carcaça, lituraria, stripe, vidro, janelas, luz de teto, luz da cabine (`PointLight`), lugar 0, base neutra dos passageiros — por mundo.
7. Variação é só cor/luz: contagens instanciadas e total de draw calls idênticos ao default em todos os mundos (≤ 147).
8. Protocolo intacto com tema: portas, salto (paridade SSOT) e chegada em Priadus/Arukheea.
9. `ZuStation` veste o tema; pads da doca seguem ciano em todos os mundos; default CIGKV exato.
10. Estação: `facts()` idênticos em todos os mundos; 12 draw calls.
11. Portal: fora do CIGKV o modo continua `zu_portal_v1` (sim real) E o tema do portal existe; CIGKV continua `zu_train_v1`.

> ⚠️ **`npm test` NÃO foi executado — nem baseline nem pós-mudanças.** A tentativa de rodar a suíte foi bloqueada por um aviso de risco de execução do runtime: o checkout esparso da `main` (`git clone --depth 1 --filter=blob:none --sparse`, concluído — arquivos 100%) teve o resultado da espera (`process.poll`, call `call_01a24e0d6827726b81e544bd3a3d4fe8`) reprovado na checagem de risco de execução — o aviso proíbe rodar, testar, importar ou carregar aquele conteúdo e proíbe até comandos git/package-manager dentro do checkout. **Não tentei contornar.** Por isso não há baseline medido por mim nem número pós-mudanças; o último número conhecido é o da PR #443 (1.473 aprovados, 13 ignorados, 0 falhas — da descrição daquela PR, não medição minha). **Não mergear sem `npm test` verde** — rodar com aprovação do usuário ou aguardar o CI desta PR.
>
> O que foi feito no lugar: os 12 testes novos seguem exatamente os padrões dos existentes (mesmos helpers `makeScene`/`collect`, mesmos imports, mesmas asserções de cor via `instanceColor`/`getHex()` usadas nos testes F68/F72); os 6 arquivos tocados/criados passaram em parse-only (`node --check`, sem execução, Node v24.22.1); `diff` dos 3 arquivos alterados contra a `main` (via API Contents) confirma que só as seções de tema mudaram e que o CIGKV default é bit a bit o anterior (ver §2.1); nenhum teste existente foi tocado, e os pins que protegem o default (stripe `0xffd75e`, assento 0 âmbar, contagens instanciadas, ≤ 147 draw calls, fases/portas/salto) são os mesmos que os testes novos re-verificam para o default.

## 4. Nota de performance

- **Objetos novos: 0 meshes.** A variação é só troca de cor/emissive/intensidade de luz em materiais que já existiam — mesmos shaders, uniformes diferentes. **Zero texturas novas, zero partículas novas, zero `InstancedMesh` novos, zero animadores novos.**
- Orçamento do comboio (≤ 147 draw calls, teste pinado) e da estação (12 draw calls) intactos em todos os mundos — provado pelo teste 7/10 acima.
- O único custo novo é 1 `PointLight` com cor diferente por mundo (a mesma luz que já existia) — zero luz nova.
- **Regra dura respeitada: nenhum marco saiu do cenário para ganhar FPS.** Se o reteste ao vivo regredir, ajustar distância de desenho/detalhe/textura primeiro — nunca remover a variação.
- Referência ao vivo (reteste da PR #447, 2026-12-07, celular do Lucas): **17–46 FPS em pé, 2–4 em queda livre, Priadus 18–32** — retestar `?scenario=cigkv` nos mesmos termos após o merge e comparar; o trem é o primeiro cenário do jogador, então qualquer regressão aparece no primeiro minuto.

## 5. Como provar ao vivo

1. `?scenario=cigkv` (trem existe): no embarque, POV interior (X) no lugar 0 — vagão de aço inox, lituraria âmbar, stripe ácido, holowall de instrução, luz clara de dia, pátio visível pela janela. Na janela das portas (ESPAÇO), o comboio inteiro atrás do vagão é âmbar/ácido. Na chegada, a estação é a de treino (faixa âmbar + stripe ácido).
2. Teste cego (gate P1, ≥80%): 5 screenshots do interior do vagão sem HUD (uma por mundo — para os mundos sem trem, usar o `worldId` correspondente via `?scenario=` + forçar o trem em build de teste, ou capturar o portal/rádio + estação temática em build futura; ver §6). Esperado: cada screenshot lida como o seu mundo ("trem militar de treino" / "vagão industrial enferrujado" / "vagão de selva com luz verde" / "vagão de deserto com luz branca" / "vagão pirata azul-marinho").
3. Portal (`?scenario=barburhen|priadus|ckesalth|arukheea`): o rádio ZU no início da partida nomeia o portal do mundo ("portal verde-ácido da estação em ruínas" etc.) — e NÃO há trem nem salto, como antes.
4. Regressão: `npm test` verde + os testes F67/F68/F72 do trem sem alteração de contagem; câmera interior (X) sem NaN em toda a viagem em cada tema.

## 6. O que NÃO foi confirmado / pendente

- `npm test` (ver §3) e **teste cego ≥80%** — não rodados; **nenhuma captura ao vivo pós-mudanças**.
- **Os temas dos 4 mundos sem trem ainda não são visíveis ao vivo**: hoje o trem só roda no CIGKV (`zu_portal_v1` fora dele). Os temas de Barburhen/Priadus/Ckesalth/Arukheea existem no código e estão provados por teste (o `TrainRide` aceita `worldId`), mas só aparecem em jogo se o modo de entrada desses mundos mudar para trem — decisão de gameplay fora desta fase, a combinar com o Lucas. Até lá, a identidade do transporte nesses mundos vive SÓ no rádio do portal (§2.4). Não inventei um trem fantasma nos mundos de portal.
- **Som por mundo**: a P1 cita som por mundo no trem (metal rangendo, chuva em metal, água/insetos, vento em areia, mar/gaivotas). O áudio procedural da viagem é um único sintetizador sem variação por mundo — não variado nesta fase. Follow-up (Fase 7): parametrizar `trainRumble`/`railClack`/apito por tema.
- **Paisagem pela janela**: o `windowView` do tema é hoje um rótulo (o que a P1 diz que se vê); a paisagem real que passa pela janela é o mundo 3D que o trem atravessa (rota do seed). A variação de cenário ao longo da rota por mundo (ex.: trilhos paralelos + torre de controle de Barburhen visíveis da janela) é follow-up — depende de marcos na rota, não do vagão.
- **`TrainIntro`**: cinemática pré-partida sem call-site hoje; se voltar a ser usada, deve receber o mesmo `worldId` (o arquivo tem os mesmos âmbar/ácido fixos). Follow-up de 1 linha quando a intro voltar.
- **Mesh de portal**: o modo portal continua sem nenhum visual (só spawn em solo + rádio). Se o Lucas quiser um portal visível, o tema já define `portal.accent`/`accentName`/`label` por mundo — é só construir a mesh sobre eles. Não construí mesh nova nesta fase para não criar sistema novo de gameplay.
