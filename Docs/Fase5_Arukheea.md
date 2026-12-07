# Fase 5 — Arukheea: Ilha dos Gritos Calados

**Base:** `main` = `feaa82de` (merge da PR #448, auditoria Fase 2.2).
**Branch:** `feat/fase5-arukheea`. **Não mergear sem revisão do Lucas.**
**Não duplica:** #443 (lazy-load GLTFLoader), #449 (tela preta/HUD), #450 (Barburhen P1.2), #451 (CIGKV vitrine Fase 2.3).
**Método:** leitura da P1 (`Docs/P1_Fase1_Biblia_Identidade.md`), da errata (`Docs/P1_Errata_Visual.md`) e do texto do PDF, confrontadas com o código do runtime via API Contents — sem clone completo, sem execução do jogo para o diagnóstico. Os testes rodaram localmente em checkout esparso (ver §6).

**Veredito da auditoria Fase 2.2 (base desta fase):** "o mais completo em itens e o mais divergente em identidade — 8/10 existem, mas a arena é plana e genérica e restos da identidade 'quantum' contradizem a ilha pirata". Ao vivo (contexto da tarefa): areia bege, céu azul-escuro com faixa de pôr-do-sol, colinas brancas, árvores de tronco escuro com folhagem roxa/verde — sem nenhum marco nomeável; um frame mostrou uma grande parede preta de textura ruidosa cobrindo metade da tela.

---

## 1. Diagnóstico (evidência de código)

### 1.1. Os marcos EXISTEM — mas são dressing pequeno, espalhado por rng, longe do olhar inicial

O kit de distrito de Arukheea (`districts3d.js:112-124`) tem todos os itens da P1.5, em escala de **dressing** (1–4 m), espalhados por rng dentro dos distritos:

| Elemento | Estado | Evidência |
|---|---|---|
| Cabanas de palha arruinadas/queimadas | EXISTE | `strawhut` (variantes 0 intacta / 1 meio queimada / 2 colapsada) + `burnthut` (brasas pulsantes), `districts3d.js:1270-1462` |
| Prisão do Sol da Noite | PARCIAL — modesta | `prisonkeep`: torre cilíndrica de pedra `#5e5a52`, corpo **3,4 m** + coroa + 6 ameias (`:1464-1491`); `prisonwall` 2,6×2,0 m com barras em `m.steel` (`#4c4f55`, aço limpo — não ferrugem). "Monumental" só no comentário |
| Arame farpado | EXISTE | `barbwire` d1×3, builder `:1765` (2 postes tortos enferrujados, 3 fios, 9 farpas) |
| Cercas em curto-circuito com faíscas | EXISTE | mesmo `barbwire` + emissor real de faíscas na ponta em curto (rate 2,2, cor `[1, .82, .3]`, `:1939-1951`) |
| Helicóptero de fuga | EXISTE | `heli` d1×1 (`:1494-1513`); corpo ~0,85 m, rotor 2,6 m; rotor gira no registry `spinners` |
| Fábrica de óleo de baleia | EXISTE | `whalefactory`: galpão 3,0×1,5 m + chaminé **1,5 m** inclinada + tanque tombado (`:1515-1530`); fumaça real na boca da chaminé (rate 2,6) |
| Barris de óleo em chamas | EXISTE | `oilbarrel` d3×3; variante 1 = aberto com óleo negro + cone de chama; ~1/3 nasce em chamas |
| Tubarões (hero) | EXISTE | fauna `shark: { count: 4, ringMin: 205, ringMax: 268 }` (`fauna3d.js:105`) + 3 `sharkfin` em patrulha no mar (`worldmarks3d.js:683-745`) |
| Aves carniceiras sobre o Cemitério das Baleias | EXISTE | `carrionbird` (1 banda, 4 aves, círculo baixo, d2, órbita 12 m, altura 17 m, `fauna3d.js:113`); cemitério: `whaleribs` (4 costelas + espinha) + `bones` + `whaleSkeleton` ×2 |
| Trem do Zu — estação portuária | PARCIAL | estação genérica igual para todos os mundos (`station3d.js`); variação por mundo não implementada (gap 10 da auditoria, Fase 6) |

**Por que nada disso é visto ao vivo:** os itens do kit são sorteados por distrito (d0 Bosque, d1 Prisão, d2 Fábrica/Cemitério, d3 Marina), cada um com 1–3 unidades em ~4.000 m² de distrito, e os marcos do anel (`worldmarks3d.js`) vivem em r 205–340 m. Nenhum marco está no corredor do olhar inicial. É o gap 1 da auditoria, igual ao do CIGKV antes da Fase 2.3.

### 1.2. A identidade "quantum" residual — CONFIRMADO

`worldmarks3d.js:595-797` (main) ainda rotulava o mundo "Singularidade Dimensional" e construía, no anel: fragmentos flutuantes ×14 (icosaedros 3–10 m a 26–84 m de altura), espira astral de cristal 26 m, pilões ×4 nos **anchors do CIGKV** (o `scenario.survival` de Arukheea é `TSUNAMI_WAVE` e não tem anchors — o código usava o fallback NEXUS/NORTH/EAST/WEST do CIGKV) e fendas do vazio ×4 (planos verticais 0,8×10–18 m). `districts3d.js:313-316` espalhava ainda `voidscorch` (mancha preta `#120c22`, op. 0,62) nos 4 distritos. Tudo isso contradiz a ilha pirata e o próprio `districts3d.js:115-118` (T74, canon-puro). Removido nesta fase (ver §2).

### 1.3. O clima estava errado — CONFIRMADO

O runtime usava pôr do sol quente de deserto para Arukheea: `world3d.js` `LIGHTING_PROFILES.Arukheea` ("pôr do sol de deserto — sol alto e quente, rebatida de areia": sol `#ffd9a0` 2,55, hemi `#d8b894`, **exposição 1,3 — a maior do jogo**) e `scenarios.js` céu azul-escuro `#0e1526/#2a4258/#a8c3c9` + névoa `#243648` + `groundTint '#b5c2bb'`. É exatamente o ao vivo: céu azul-escuro com faixa de pôr-do-sol + areia bege (o bege vem da luz âmbar sobre o chão cinza-esverdeado, não do `groundTint`). O clima correto, pela errata (item 6), é o **porto cinza nublado da foto 2 da p. 38** — não a costa clara da foto 1. Corrigido nesta fase (ver §2).

### 1.4. A "parede preta de textura ruidosa" — HIPÓTESE PRINCIPAL CONFIRMADA EM CÓDIGO (não em captura)

O spawn de Arukheea era `(-125,-80)` (`scenarios.js`). O layout genérico (`layout3d.js:32-33`) coloca uma torre fixa em `(-125,-77)`, **10×10×9 m** de concreto (`world3d.js:1101-1130`, `mats.tower = concrete` + tampa + antena → ~13,7 m no total). O spawn caía **DENTRO da pegada 10×10 da torre** (x −130..−120, z −82..−72; spawn −125,−80 dentro dos dois intervalos) — o jogador nascia embutido numa caixa de concreto de 9 m, no eixo do olhar inicial (`yaw: 0` → −Z, `sim3d.js:717`). O concreto é procedural ruidoso (`textures3d.js:85-106`: base `#8d8a84` + 900 manchas + rachaduras + `noise()`), e a face em sombra sob o céu azul-marinho escuro lê quase preta no celular. É o único mundo cujo spawn cai dentro de uma estrutura: CIGKV (0,150), Barburhen (80,125), Priadus (−80,125) e Ckesalth (125,−80) estão todos longe da torre. **Suspeitos secundários, eliminados nesta fase:** `voidscorch` (mancha quase preta `#120c22` no chão dos 4 distritos) e as fendas do vazio (planos verticais) — ambos removidos; a névoa `#243648` (que tingia de azul-marinho escuro o domo abaixo do horizonte) virou cinza `#5f6e78`. A torre continua existindo — só o spawn saiu de dentro dela. **Prova ao vivo pendente:** primeiro quadro após o desembarque do trem, sem girar a câmera.

### 1.5. O que NÃO foi problema

- **Solar/horta/eólica:** zero ocorrências em todos os arquivos (auditoria) — proibição já cumprida; nenhum painel, estufa ou turbina foi construído. A fase só garante que continua assim (teste de ausência).
- **Arena plana:** o terreno é 100% plano até chebyshev 197 (`terrain3d.js:25`, clamp do sim ±198); as "colinas brancas" do ao vivo são a rampa além da borda (197→211) e os cantos do plano. Massa insular real dentro da arena exigiria mexer no terreno/sim — fora desta fase; a "colina" da prisão é um morro de pedra visual (sem collider).
- **Trem do Zu por mundo:** fora de escopo (gap 10, Fase 6).

---

## 2. O que mudou

### `game-runtime/src/game3d/worldmarks3d.js` — vitrine fixa + remoção do quantum
- `marksArukheea` reescrita. **Removido:** fragmentos ×14, espira astral, pilões ×4, fendas ×4 (+ emissores de motos do vazio) e os animadores `fragmentDrift`/`riftPulse`/`pylonAwakening`. **Mantido:** mar em anel (`buildArukheeaSea`, agora retorna `{ sharks, sea }`) + 3 `sharkfin` em patrulha.
- **Vitrine fixa** (posições fixas, zero rng, sem colliders, paleta P1.5), no corredor spawn→centro, cone de ±25° do olhar inicial (o salto do trem olha para o centro — `safeJumpPose`, `zuTrain.js:201`):
  - **Prisão do Sol da Noite** (`arukheea-vitrine-prison`, 62 m do spawn, 0° do eixo): morro de pedra (base r 13 m, 4,5 m de altura) + platô, keep de pedra `#5A5A58` (corpo 11 m, coroa + **8 ameias**, altura total ~19 m com o mastro da bandeira — era 3,4 m no dressing), **3 grades enferrujadas `#6B2E1A`** na face do spawn, bandeira esfarrapada, **2 torres de vigia** de pedra no platô, **2 muros do portão** ladeando a subida.
  - **Helicóptero de fuga** (`arukheea-vitrine-heli`, no heliporto do morro, ao lado do keep): escala ×1,8 (rotor 4,7 m), **rotor girando** (animador `rotorSpin`).
  - **Fábrica de óleo de baleia** (`arukheea-vitrine-factory`, 72 m, 14°): galpão enferrujado 7,5×3,8 m + chaminé 5,5 m com **fumaça real** (emissor, rate 2,6, mesma gramática das chaminés de Barburhen) + tanque tombado + **3 barris** (1 aberto com óleo negro + **chama tremulando**, 1 fechado, 1 tombado).
  - **Cemitério das Baleias** (`arukheea-vitrine-cemetery`, 78 m, 12°): costelas ×4 + espinha + ossos cruzados, escala ×2,4 (as aves carniceiras seguem sendo a fauna sobre ele).
  - **Chalés de palha em ruínas** (`arukheea-vitrine-hut` ×2, 34 m e 46 m): 1 meio queimado (telhado de palha carbonizada tombado) + 1 colapsado (telhado caído + brasas).
  - **Arame farpado** (`arukheea-vitrine-barbwire`): 6 postes enferrujados + 2 anéis de fio em volta do morro da prisão + **faíscas reais** de curto-circuito (emissor, rate 2,2, cor `[1, .82, .3]`, como o `barbwire` do distrito).
  - **Reação ao tsunami (Fase 26):** o mar do anel SOBE com o boost (`seaSurge`, kind `'tsunami'` — o que o `SurvivalFX` empurra via `applyHazard`) e recua ao idle; `gravity` passa a ser ignorado com elegância (não há mais pilões nem fendas).
  - `propagateNoCull(group)` — a vitrine nunca é cullada (Fase 2.1, item 3; antes só o CIGKV chamava).
  - Cabeçalho do arquivo atualizado (a "Singularidade Dimensional" saiu da lista de mundos e da lista de reações da Fase 26).

### `game-runtime/src/game3d/scenarios.js` — spawn + clima
- `ARUKHEEA.playerSpawn`: `(-125,-80)` → **`(-100,-60)`** — fora da pegada da torre (§1.4), 116,6 m do centro (dentro do anel inicial de 170 m). A rota do trem (`trainRoute`) e o corredor de salto passam a terminar aqui (o `safeJumpPose` da Fase 2.3 já trava o pouso a ≤155 m do centro).
- Clima: `sky` → `{ top: '#5d6b78', mid: '#828f9a', horizon: '#b9c2c7' }`, `fogColor` → `'#5f6e78'` (cinza-azulado encoberto). `groundTint '#b5c2bb'` mantido (o bege era a luz, não o chão).

### `game-runtime/src/game3d/world3d.js` — luz
- `LIGHTING_PROFILES.Arukheea`: de pôr do sol de deserto para **porto cinza encoberto** — sol `'#d5dce0'` 1,9 (era `'#ffd9a0'` 2,55), hemi `'#9aa7b0'/'#565b60'` (era `'#d8b894'/'#6a4a30'`), exposição 1,18 (era 1,3). O dia claro do CIGKV (opção A, decisão travada do Lucas) **não foi tocado**.

### `game-runtime/src/game3d/districts3d.js`
- Removido o `scatterPatch` de `voidscorch` em Arukheea (o tipo segue no `PATCH_TYPES`/material por compatibilidade, sem uso).
- **Grades enferrujadas (gap 8):** `prisonwall` — barras `m.steel` → `m.rust`; `prisonkeep` — grilhões `m.steel` → `m.rust`. O mastro da bandeira e o corpo do helicóptero seguem em aço (não são grades).

### Testes
- Novo `game-runtime/test/fase5-arukheea.test.js` — 9 testes (vitrine: contagens, distâncias/ângulos, altura da prisão, custo, proibições, clima, spawn + varredura 200 seeds, animadores/tsunami, determinismo).
- `game-runtime/test/worldmarks.test.js` — identidade de Arukheea atualizada; teste dos pilões substituído por teste de ausência do quantum; teste dos marcos fora da área jogável revisto (exceção nomeada `*-vitrine-*`, mesmo padrão da Fase 2.3); os 2 testes de reação `gravity` removidos (a reação ao tsunami vive no teste da Fase 5).
- `game-runtime/test/district-dressing.test.js` — `voidscorch` removido de `SIGNATURES.Arukheea`; o teste de presença virou teste de **ausência**.

---

## 3. Nota de performance

- **Vitrine: +67 meshes** (prisão 30 + fábrica 9 + cemitério 7 + chalés 13 + arame 8), contados por travessia no teste. Removidos: 22 meshes do quantum (1 instanced + 21) — **saldo líquido nos marcos: +45 meshes**.
- Base ao vivo (reteste PR #447, celular do Lucas): ~3.759 meshes na cena → **+1,2% de meshes** (67 novos, 22 removidos). Zero texturas novas (só primitivas + materiais da paleta P1.5), zero colliders novos, zero sistemas novos. Emissores: +2 (fumaça da chaminé rate 2,6 + faíscas rate 2,2), no mesmo pool compartilhado de partículas (1 draw call, ticker idempotente — verificado pelo teste de idempotência da Fase 26).
- **Regra dura da trilha de otimização respeitada: nenhum marco saiu do cenário para ganhar FPS** — o anel (mar + tubarões) segue intacto; a vitrine SOMA. O quantum removido saiu por fidelidade (auditoria gap 7), não por FPS.
- Não medido: FPS ao vivo (só o Lucas no celular dele), `vite build` não executado neste ambiente.

---

## 4. Como provar ao vivo

Checklist (partida em Arukheea, `?scenario=arukheea`):
1. **Primeiro quadro, sem girar a câmera** (após o salto do trem): a Prisão do Sol da Noite domina o centro do quadro — morro de pedra, keep ameado, bandeira; helicóptero ao lado no heliporto. Sem parede preta.
2. **Teste cego, sem HUD:** a captura lê "ilha pirata com prisão" (prisão + helicóptero + fábrica com chaminé fumegando + chalés queimados + barris em chamas, todos no mesmo quadro a ≤100 m).
3. **Fábrica:** chaminé fumegando de verdade + barril em chamas tremulando; **cemitério:** costelas de baleia + aves carniceiras circulando baixo sobre ele.
4. **Clima:** céu cinza encoberto, luz fria e difusa — sem faixa de pôr-do-sol âmbar, sem areia bege.
5. **Mar:** tubarões (barbatanas) patrulhando o anel; no tsunami, o mar do anel sobe.
6. **FPS** via painel GFX (F3) — comparar com o baseline ao vivo (17–46 em pé, 18–32 em Priadus).
7. **Proibições:** nenhuma placa solar, horta ou turbina eólica em lugar nenhum do mapa.

---

## 5. Pendências / o que ficou sem confirmação

- **Visibilidade real em tela** (tudo acima é código + geometria; nenhuma captura ao vivo foi feita neste ambiente).
- **A parede preta:** a hipótese principal (spawn dentro da pegada da torre) é evidência de código forte, mas só a captura do primeiro quadro após o desembarque confirma que era ela — e que o novo spawn resolveu. Se a parede reaparecer, os suspeitos restantes são o domo do céu abaixo do horizonte (agora cinza, não azul-marinho) e o interior da estação do trem.
- **FPS ao vivo** com a vitrine (+67 meshes) — medir no celular do Lucas.
- **Trem do Zu por mundo** (gap 10): estação continua genérica — Fase 6.
- **Massa insular na arena:** o terreno segue plano até r 197 (decisão de sim); a "colina" da prisão é visual. Relevo real de ilha (costão, enseada) segue pendente de decisão — exigiria mexer em `terrain3d.js` + sim.
- **Conflito P1 (auditoria §9, item 2):** Arukheea tem 2 faunas hero (tubarão E ave carnicenta) contra a regra global 5 ("no máximo 1 fauna hero por mundo") — não resolvido nesta fase; ambas foram mantidas como estavam.
- **Merge:** a PR #450 (Barburhen) também toca `worldmarks3d.js`, mas mantém `marksArukheea` idêntica à main (verificado via API) — sem conflito funcional; se #450 mergear antes, esta branch pode precisar de rebase trivial no cabeçalho do arquivo. A PR #451 (Fase 2.3) edita o mesmo teste de bounds (`worldmarks.test.js`) — mesmo caso.

---

## 6. Testes

## 6. Testes

**O bloqueio de runtime NÃO atingiu esta fase** — a suíte executou localmente em checkout esparso da main + arquivos da branch (`node --test`, `npm test` em `game-runtime/`; `npm ci` com o `package-lock.json` da main). Sem `vite build`, sem captura ao vivo.

| Rodada | Testes | Passaram | Falharam |
|---|---|---|---|
| Baseline (main `feaa82de`, mesmo checkout) | 1.495 | 1.478 | 4 |
| Branch `feat/fase5-arukheea` | 1.502 | 1.485 | 4 (os mesmos 4) |

- **Saldo: +7 testes (9 novos da Fase 5 − 2 de reação `gravity` removidos), +7 passes, 0 regressões.** Os 4 falhos são os mesmos nas duas rodadas — todos preflight UE58 (`ue58-preflight.test.js` / `ue58-worlds-eac.test.js`: `UE1001` em `KhaaosRun.uproject`, projeto UE ausente neste checkout; pré-existentes, sem relação com Arukheea).
- **Novo `test/fase5-arukheea.test.js`: 9/9** — contagens pinadas, distâncias/ângulos da vitrine, altura da prisão (~19 m), custo (67 meshes), proibições (solar/horta/eólica + grades enferrujadas), clima, spawn + varredura de 200 seeds (nenhuma estrutura h>6 a <10 m do spawn nem a <8 m da vitrine), animadores + tsunami, determinismo.
- **Arquivos afetados: 76/76** — `worldmarks.test.js` + `district-dressing.test.js` + `mundos-detalhes.test.js` + `fidelity-audit.test.js` + `mundos-fidelidade.test.js`.
- **`realism-f41.test.js`: 18/18** — após corrigir a asserção de ordenação de exposição: o teste prendia "Arukheea (deserto) > CIGKV", premissa que a errata desmente (o deserto é Ckesalth; Arukheea é porto cinza, menos exposta que o dia claro). A ordenação nova é Priadus (1,12) < Arukheea (1,18) = Barburhen (1,18) < CIGKV (1,26) < Ckesalth (1,28).
- `node --check` OK nos 8 arquivos JS alterados/criados.
- Primeira rodada intermediária (antes da correção do `realism-f41`) foi 1.502 / 1.484 / 5 — o 5º falho era só o `realism-f41`, corrigido no teste, não no runtime.
