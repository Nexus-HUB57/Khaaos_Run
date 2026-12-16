# Fase 3 — Barburhen: Mundo da Destruição (identidade visual)

> **STATUS 2026-12-15 (pós-#473/#524):** o modo portal descrito neste registro
> foi APOSENTADO — decisão do Lucas (09-12): os 5 mundos entram de
> trem/comboio (`zu_train_v1`/`zu_convoy_v1`); o fallback `zu_portal_v1` foi
> removido do runtime (PR #524) e o ingresso é pino por
> `test/zu-ingress-contract.test.js`. O texto abaixo permanece como registro
> histórico da época, sem valor de comportamento atual.


**Base:** `main` = `feaa82de` (merge da PR #448, auditoria Fase 2.2, 2026-12-07). O trabalho foi desenvolvido sobre `3fce53e1` (merge da PR #447) e re-verificado contra a `main` atual antes da abertura: nenhum dos 5 arquivos tocados mudou entre as duas bases (o merge da #448 só trouxe o doc de auditoria) — diff limpo, só as mudanças desta fase.
**Branch:** `feat/fase3-barburhen` → PR para `main` (sem merge).
**Escopo:** SÓ identidade visual/cenário de Barburhen no runtime web
(`game-runtime/`). Não mexe em tela preta, HUD, FPS, painel GFX, NOCAUTEADO,
SEM MUNIÇÃO ou altímetro (PR #449, outro chat), nem em economia/dinheiro
real, EOS/EAC. Não reverte o dia claro do CIGKV (opção A, travada pelo Lucas).
Não altera outros mundos além do necessário compartilhado (nada aqui toca
CIGKV, Priadus, Ckesalth ou Arukheea — só valores de Barburhen).

**Referências:** `Docs/P1_Fase1_Biblia_Identidade.md` (§ P1.2),
`Docs/P1_Errata_Visual.md`, `Docs/Fase2_2_Auditoria_Fidelidade_Mundos.md`
(PR #448, vereditos de Barburhen usados abaixo) e o texto do PDF
`Khaaos_Ville___Ref._Mundos_1_2bgf.pdf` (cânone; imagens só clima/massa).

---

## 1. Diagnóstico — o que existe hoje de Barburhen no runtime

A auditoria F2.2 classificou Barburhen como **7 EXISTE / 3 PARCIAL /
7 AUSENTE**. O diagnóstico desta fase confirma cada item em código
(arquivos lidos via API Contents, sem execução do jogo):

| Item (P1.2 / PDF) | Estado | Evidência de código |
|---|---|---|
| Cidade em ruínas; setores Urbano/Comercial, Industrial, Parque Abandonado | EXISTE (parcial) | `scenarios.js`: `sectorNames` com os 3 setores + Zona de Extração; `districts3d.js:69-82` kits distintos por distrito; ruína por `rubble`, `collapse`, `skeleton`, `burntcar`, `deadtree`, `crater`, `smokecolumn` |
| Coreto central, 1 coluna tombada | EXISTE (só como prop) | `districts3d.js:1563-1593` (`gazebo`): base octogonal, banda de musgo, 6 colunas, `i === 2` "tombada" — mas só **encurtada (1,0 m) e inclinada a ~46°**, não caída; ~3,5 m de largura, posição **espalhada por rng** no Parque. Invisível a 100 m |
| Lago seco de lama rachada | EXISTE (só como patch) | `districts3d.js:80` `drylake: 1`, raio 4,4–6,2 m, posição por rng; material "barro claro rachado" (`textures3d.js:1363-1403`) |
| Estação Ferroviária de extração ao norte | PARCIAL | Distrito norte tem `rail: 2` (trilhos de aço) + `depot` 18×8 (`layout3d.js`, bloco Barburhen). **Não existe nenhum edifício/terminal chamado "Estação Ferroviária"** em `layout3d.js`, `districts3d.js` ou `station3d.js` (`station3d.js` é a `ZuStation` genérica de chegada, igual para os 5 mundos) |
| Anel "Água da Morte" 250 m → 40 m em 10 min | PARCIAL | Duração e destino confirmados: `safeZone.js` 5 fases × 120 s = 600 s, centro deriva até `ringFinal: Parque Abandonado`; parede do anel = cortina de chuva ácida verde (`world3d.js:204`). **Raios literais não:** a arena projeta 170 → ~46,3 m (não 250→40 m); `sim3d.js:35` raio inicial 170 m |
| Chuva ácida −1% Vitalidade/10 s | EXISTE | Mecânica: `sim3d.js:1214,2014-2023` pulso a cada 10 s, 1 de dano ignorando armadura (`test/barburhen.test.js` prova); visual: `survivalfx3d.js:340-372` drizzle verde (90 partículas/s); `scenarios.js` não tem campo `survival` — o ácido é id-gated no sim (não criar um: a auditoria de fidelidade F44 quebra se Barburhen ganhar `survival`) |
| 8 spawns (só no Industrial) | AUSENTE | 1 `playerSpawn { x: 80, z: 125 }` e 16 `botSpawns` genéricos em anel, idênticos para todos os mundos |
| 2 bunkers | AUSENTE | Zero ocorrências de `bunker` em todo o código lido |
| 5 tanques | AUSENTE | Nenhum tanque de guerra/veículo (só `oiltank` de Ckesalth) |
| 10 snipers | AUSENTE | Zero ocorrências de `sniper` como posto/entidade (só a arma `barrett` e a operativa `OP_FEMALE_SNIPER` — catálogo, não postos) |
| 2 hospitais | AUSENTE | Zero ocorrências de `hospital` |
| 3 delegacias | AUSENTE | Zero ocorrências de `police`/`delegacia`/`precinct` (há `building` genéricos sem rótulo) |
| 15 terminais ZEX | AUSENTE | Terminais ZEX são **3**, iguais para todos os mundos (`layout3d.js`: CENTRO, OESTE, LESTE) |
| Musgo/grama tomando a cidade | EXISTE | `moss` 12 patches + `grasstuft` 24 tufos; `crackasphalt` (asfalto rachado com musgo nas juntas); musgo em coreto, bancos e casas |
| Pouco concreto/asfalto | PARCIAL | Intenção no dressing, mas a rede viária asfaltada permanece estrutural: 4 radiais + anel de perímetro, largura 7,5 m (`world3d.js:352-398`), praça central de asfalto |
| Corpos estáticos que não despawnam | EXISTE | `rotcorpse: 1` em cada um dos 4 distritos = 4 corpos; builder `districts3d.js:1722-1750` ("mesh ESTÁTICO que não despawnam") |
| Fauna: chacal (hero), cão raivoso, rato; abutre só fundo | EXISTE (confirmado nesta fase) | `fauna3d.js` `FAUNA_PLAN.Barburhen`: `rat: 8`, `vulture: 1 banda × 3`, `jackal: 3` (hero), `dog: 2` (cão raivoso), + `mosquito: 2`, `fly: 2` enxames, `seagull: 1` banda. A F2.2 deixou como "verificar na Fase 3" — verificado: existe, nenhum trabalho de fauna nesta PR |
| Trem do Zu por mundo | PARCIAL | Estação genérica igual para os 5 mundos; variação por mundo não implementada (Fase 6) |

**Por que ao vivo Barburhen lia "concreto cinza, containers enferrujados e
prédios industriais escuros, sem nenhum marco nomeável" (Fase 0):**

1. **Paleta errada** — `scenarios.js` BARBURHEN: `groundTint '#d9d4ca'`
   (concreto pálido, não barro rachado `#6E5138`), `fogColor '#a89e92'`
   (bege quente, não verde-ácida `#5C6B66`), céu com horizonte de areia
   quente `'#d8b894'`; `world3d.js` perfil de luz "golden hour urbano"
   (sol âmbar `'#f0c7a2'`, exposição 1.18) — o oposto da P1.2 ("fim de manhã
   nublada, sol difuso frio, exposição levemente subexposta; a luz é fria e
   doente; o musgo é a única coisa viva"). Vegetação "verde morto":
   copas "pinhais frios" `[0x3f5f4a…]`, "capim gélido" `#a8c0b4/#94b0a4`,
   mato `#82958a/#6d8179` — a P1.2 pede musgo vivo `#3E7A34` dominante.
2. **Marcos fora da área jogável** — `worldmarks3d.js` `marksBarburhen`
   só tinha 2 torres de resfriamento, 3 chaminés e 1 ponte de dutos, todos
   no anel 205–340 m. Gap nº 1 da F2.2 ("o que precisa ser revisto é a
   regra, não só a posição"): dentro da arena (r ≤ 194 m) só havia dressing
   de distrito. A F2.2 §10 registra que **nenhum marco foi visto em nenhuma
   captura ao vivo** — consistente.
3. **Chuva ácida sem reação nos marcos** — o comentário dizia "Barburhen —
   sem sobrevivência no cenário — reação nula", embora o sim já emitisse
   `'acidRain'` e o `SurvivalFX` já empurrasse `kind: 'acid'` aos marcos
   (`survivalfx3d.js`, drizzle + `#pushLandmarks`).

---

## 2. O que mudou (por arquivo)

### `game-runtime/src/game3d/scenarios.js` — paleta P1.2
- `groundTint`: `'#d9d4ca'` → `'#6e5138'` (barro rachado).
- `fogColor`: `'#a89e92'` → `'#5c6b66'` (cinza-verde de chuva).
- `sky.horizon`: `'#d8b894'` → `'#a9b3a4'` (frio, verde-acinzentado);
  `sky.top '#4e5a64'` / `mid '#8e958f'` mantidos (já eram cinza).
- Novo `sunDir: { x: -0.25, y: 0.65, z: -0.55 }` (fim de manhã nublada,
  sol difuso alto — o padrão baixo dos outros mundos não servia).
- Intocados: `sectorNames`, `ringFinal { x: -100, z: 95, 'Parque
  Abandonado' }`, `playerSpawn`, multiplicadores. **Sem `survival`** (o
  ácido continua id-gated no sim; a F44 quebra se Barburhen ganhar um).

### `game-runtime/src/game3d/world3d.js` — luz e vegetação
- Perfil `LIGHTING_PROFILES.Barburhen`: golden hour → **fim de manhã
  nublada**: sol `'#e6ede8'` 1.8 (difuso frio, não âmbar 2.05),
  `hemiSky '#9fb3a8'`, `hemiGround '#5c6b66'`, `exposure 1.08`
  (levemente subexposta, era 1.18). Chave mantida (Q1 da auditoria).
- Copas de Barburhen: `[0x3f5f4a…]` ("pinhais frios") →
  `[0x3e7a34, 0x355e2f, 0x4a7a3a, 0x5d7a44]` (**musgo vivo** `#3E7A34`).
- Capim: `['#a8c0b4', '#94b0a4']` → `['#8aa864', '#7a9a52']`.
- Mato rasteiro (scrub): `['#82958a', '#6d8179']` →
  `['#5d7a34', '#4a6b2f']`.
- CIGKV intacto (dia claro, opção A): perfil `CLEAR_DAY_CIGKV` e
  `groundTint/fogColor/sky` sem nenhuma alteração.

### `game-runtime/src/game3d/worldmarks3d.js` — marcos heróis
`marksBarburhen` reescrita. O anel industrial foi **preservado**
(2 torres de resfriamento, 3 chaminés com fumaça real, 1 ponte de dutos;
ferrugem `'#7a4a2b'` → `'#8c4a26'`, a da P1.2) e ganhou o grupo
**`barburhen-heroes`** (visual puro, sem colliders), isento do bounds test
como os pilões de Arukheea (`'anchor-pylons'`) e com `propagateNoCull`
(Fase 2.1 — heróis nunca são cullados). Posições **fixas e canônicas**
(não espalhadas por rng — o jogador tem que aprender o mapa):

| Marco | Posição (m) | Escala / leitura |
|---|---|---|
| **Coreto central** (`barburhen-bandstand`) | (-98, 97) — centro do Parque, 2,8 m do `ringFinal` | Base octogonal r 4,8 m + banda de musgo `#3E7A34` + 6 colunas + cúpula de ferrugem `#8C4A26`, ~9 m de altura. **1 coluna TOMBADA de verdade:** toco quebrado no lugar + fuste **deitado no chão** (`barburhen-bandstand-fallen-column`, y 0,24 m, eixo horizontal) + 2 lajes de entulho |
| **Lago seco** (`barburhen-dry-lake`) | (-68, 122) — Parque, a leste do coreto | Disco de barro rachado `#6E5138`, **r 11 m** (o patch do dressing tem 4,4–6,2 m), 7 grietas, anel de musgo na borda, 4 tufos tomando a lama |
| **Estação Ferroviária** (`barburhen-railway-station`) | (0, -195) — borda NORTE | Torre de controle ~19 m (fuste + cabine + telhado de ferrugem + antena + farol verde-ácido `#B8D94A`), plataforma 36×6 m, edifício da estação, caixa d'água enferrujada, **2 linhas de trilhos paralelos** (4 trilhos + 2 lastros + 24 dormentes em 1 lote instanciado), farol de extração ZEX (`barburhen-station-zex`) |
| **5 tanques** (`barburhen-tank`) | T1 (75,-135) e T2 (115,-120) Industrial; T3 (-60,-135) Urbano; T4 (-135,55) Parque; T5 (25,-185) Estação | Casco de ferrugem `#8C4A26` + torre + cano + musgo no casco; cada um aponta para um lado (rotação por rng) |
| **2 bunkers** (`barburhen-bunker`) | (55,-90) Industrial; (-125,-110) Urbano | Caixa de concreto 8×5,5 m + laje + entrada escura + musgo na borda do teto |

**Geografia — ler antes de verificar:** o runtime web usa **um template
de 5 distritos compartilhado pelos 5 mundos** (só `sectorNames` e um bloco
extra mudam). Ele **não transpõe o PDF/UE literalmente**: no template, o
Parque fica a sudoeste (-100,95), não no centro do mapa; o "Setor
Industrial" de Barburhen é o distrito do Proving Grounds (hangar/torre,
95,-95) e os galpões/silos/containers ficam no distrito 3 ("Zona de
Extração", 100,95). As posições acima são **por setor no runtime web**,
não conversão de centímetros do PDF — por isso T1/T2/T3/T4/T5 e os bunkers
usam os centros de distrito do template. As coordenadas do PDF/UE
(`DT_Barburhen_MapPoints.csv`) continuam valendo para o UE5 (Fase 7).

**Chuva ácida (hook existente, sem sistema novo):** o farol da estação
agora **estroboscopia em verde-ácido** enquanto o drizzle vive e a fumaça
das chaminés engrossa (`acidPulse`, mesma gramática do `beaconPulse` do
CIGKV; `SurvivalFX` já empurra `kind: 'acid'`). O dano continua só no sim.

### `game-runtime/test/worldmarks.test.js` — atualizado
- Contagens esperadas de Barburhen: `coolingTowers 2, smokestacks 3,
  pipeBridges 1, bandstand 1, dryLake 1, railwayStation 1, tanks 5,
  bunkers 2`.
- Bounds test: `'barburhen-heroes'` isento como `'anchor-pylons'`
  (F2.2 gap 1: "o que precisa ser revisto é a regra, não só a posição").
  Os marcos do anel continuam validados (r ≥ 190 m, ≥ 5 checados).
- Teste de hazard substituído: "reação nula" → o farol estroboscopia com
  `'acid'` (amostra em fase equivalente, recuo ao idle, hazard alheio
  ignorado sem erro).

### `game-runtime/test/barburhen-fase3.test.js` — novo (13 testes)
Paleta P1.2 + guards de regressão do CIGKV; perfil de luz; contagens
exatas; coreto (posição, coluna deitada, cúpula de ferrugem, musgo);
lago seco (posição, raio 11 m, grietas, musgo); estação (norte, torre
~19 m, farol verde-ácido, ZEX, 24 dormentes, 4 trilhos); tanques e
bunkers (posições por setor, materiais); heróis livres das estruturas
fixas dos distritos (AABBs copiadas de `layout3d.js` — ver §6);
`noCull` em todos os nós de herói; posições canônicas (iguais em toda
seed) com rotações variando; outros 4 mundos intactos (contagens
pinadas); scrub de musgo vivo; animadores sem erro e com estado finito.

### `game-runtime/test/realism-f41.test.js` — atualizado (Fase 3 quebra o pin F7)
O teste de baseline histórica fixava o golden hour F7 de Barburhen
(`sunIntensity 2.05`, `sunColor '#f0c7a2'`, etc.) — a Fase 3 troca
deliberadamente esses valores pelo nublado frio P1.2, então o teste
foi atualizado para os novos valores (`sunIntensity 1.8`,
`hemiIntensity 1.05`, `fillIntensity 0.55`, `backIntensity 0.4`,
`sunColor '#e6ede8'`, `exposure 1.08`). Atenção: `sunIntensity` foi
fixado em **1.8** (não 1.7) porque o próprio F41 exige
`1.8 ≤ sunIntensity ≤ 2.8` como faixa plausível — 1.8 é o piso, o sol
difuso mais fraco que a régua aceita. As asserções do CIGKV dia claro
e do `default` violeta histórico foram preservadas. Verificação
adicional: nenhum outro teste fixa valores de Barburhen
(`scenarios.test.js`, `mundos-fidelidade`, `mundos-detalhes`,
`mundos-vias-canon`, `vegetation3d`, `survival-fx`, `perf3d`,
`cull-t70`, `frustum-lod` checados por grep — só F41 fixava paleta/luz
de Barburhen).

---

## 3. Como provar ao vivo (`?scenario=barburhen`, sem HUD)

1. **Spawn → olhar para o Parque:** o coreto tem que ler como "coreto
   tombado" a 100 m (cúpula de ferrugem + coluna caída no chão), sem
   precisar do nome do mundo. O lago seco tem que ler como "bacia de
   barro rachado com musgo na borda" ao lado dele.
2. **Olhar para o norte:** a torre de controle da estação (~19 m) tem que
   ser o marco vertical dominante da borda norte, com trilhos paralelos
   e plataforma à frente.
3. **Percorrer os setores:** Industrial = hangar/torre + T1/T2 +
   bunker; Urbano = prédios + T3 + bunker; Parque = coreto + lago + T4;
   Estação = torre + trilhos + T5. Cada setor tem que ler diferente
   sem HUD.
4. **Chuva ácida:** a cada ~10 s o drizzle verde cai e o farol da estação
   acelera o pulso; a parede do anel segue cortina verde (`RING_WALL_THEMES`).
5. **Teste cego (gate P1, ≥80%):** 10 screenshots por mundo, mesmo trajeto
   de câmera, sem HUD/nome/minimapa; registrar mundo real, identificado,
   marco que decidiu e o que confundiu. **Não foi rodado nesta fase**
   (precisa de captura ao vivo).
6. **FPS/frame time:** registrar via **painel GFX com F3** (PR #447) em
   cada captura — ver §4.

## 4. Nota de performance (guarda da Fase 3)

- **Objetos novos:** 72 meshes + 1 `InstancedMesh` (24 dormentes):
  coreto 13, lago seco 13, estação 18 + 1 lote, tanques 5×4 = 20,
  bunkers 2×4 = 8. Geometrias compartilhadas onde se repetem (casco/
  torre/cano dos 5 tanques, colunas do coreto). **Zero texturas novas**
  (só cores planas `MeshStandardMaterial`), **zero sistemas novos de
  partículas** (os emissores de fumaça já existiam), **1 animador novo**
  (`acidPulse`; Barburhen passa de 3 para 4 animadores). As mudanças de
  paleta/luz/névoa têm custo zero (mesmos shaders, outros uniforms).
- **Impacto estimado:** a sonda real citada em `cull3d.js` mede a cena em
  **~3.759 meshes / ~1.100 draw calls** (a cena já é draw-call bound).
  +72 meshes ≈ **+2% de meshes, ~+6% de draw calls** no pior caso
  (cada mesh = 1 draw call). É o custo da identidade que a F2.2 pediu;
  **nenhum marco sai do cenário para ganhar FPS (regra dura)** — se o
  reteste ao vivo mostrar regressão, ajustar primeiro distância de
  desenho, detalhe e textura (ex.: dormentes e grietas em LOD, coreto
  sem sombra), nunca remover um herói.
- **Baseline ao vivo (referência, medido no reteste da PR #447 com
  telemetria F3, preset LOW, RES 55%):** 17–46 FPS em pé, **2–4 FPS na
  queda livre**, Priadus 18–32. O jogo já é lento no pior caso (queda
  livre) antes desta PR — a comparação válida é **mesmo preset, mesmo
  trajeto, antes/depois**, com FPS + tempo de frame registrados via
  painel GFX (F3) em cada captura. Não há número de FPS desta PR ainda:
  **nenhuma captura ao vivo foi feita após estas mudanças**.
- **Checagem automática de performance no CI: NÃO EXISTE.** Não há gate
  de draw calls/FPS no `npm test` nem no CI — a verificação é manual
  (captura + F3) até que alguém implemente o gate. Esta PR não o cria
  (fora do escopo; a PR #443, de otimização de assets, é avaliada
  separadamente e não foi tocada aqui).

## 5. O que NÃO mudou (decisão explícita)

- **Asfalto estrutural mantido:** as 4 radiais + anel de perímetro + praça
  central de asfalto continuam (Fase 58: asfalto é canônico nos mundos
  urbanos). "Pouco asfalto" foi atendido trocando o **chão** para barro
  rachado e o musgo para dominante — cobrir as vias com musgo/terra é
  follow-up (muda `roadSegments`/dressing e os contratos de avoidance).
- **Anel 170 → ~46,3 m mantido** (não 250→40 m do PDF): é `sim3d.js` /
  `safeZone.js`, fora do escopo visual.
- **3 terminais ZEX mantidos** (não 15): é `layout3d.js` + sim.
- **1 `playerSpawn` + 16 `botSpawns` mantidos** (não 8 spawns).
- **Coreto pequeno do dressing mantido** (`gazebo: 1` no kit do Parque):
  agora há 2 coretos no Parque (o herói fixo + o prop espalhado por rng).
  Removê-lo muda `dressingCounts` (B1 da auditoria) — follow-up, com
  cuidado. Risco cosmético conhecido: ~2% de chance por seed do prop
  nascer a <10 m do herói (ver §6).
- **Trem do Zu sem variação por mundo** (Fase 6).

## 6. O que ficou sem confirmação / pendente

- **Testes NÃO executados localmente (bloqueio):** os 13 testes novos +
  as atualizações em `worldmarks.test.js` e `realism-f41.test.js` foram
  escritos seguindo os
  padrões dos testes existentes, com sintaxe validada por parse
  (`node --check`, sem execução), mas o `npm test` em `game-runtime/`
  **não foi rodado**: a execução local do repo foi bloqueada por um
  aviso de risco de execução no checkout (o `.git` clonado pode executar
  código via hooks). **Não mergear sem `npm test` verde** — rodar com
  aprovação do usuário ou aguardar o CI da PR. Baseline da `main` não
  medido por mim; último número conhecido é o da PR #443 (1.473
  aprovados, 13 ignorados, 0 falhas — da descrição daquela PR, não
  medição minha).
- **Teste cego ≥80%:** não rodado (precisa de captura ao vivo).
- **Captura ao vivo pós-mudanças:** nenhuma. Roteiro no §3.
- **Sobreposição com props por rng:** as posições dos heróis foram
  verificadas à mão contra **todas as estruturas fixas** de `layout3d.js`
  (teste de AABB no arquivo de testes) e contra o `ringFinal`, mas **não**
  contra os 6 containers do Industrial (posições por rng) nem os 14 props
  espalhados (r 30–160 m, por rng) — esses só se provam rodando o layout
  ou na captura. Se um container/prop nascer sobre um herói, ajustar a
  posição do herói ou a regra de espalhamento (não remover o herói).
- **Snipers (10), hospitais (2), delegacias (3), 15 ZEX, 8 spawns:**
  pendentes — são colocação de gameplay (sim/layout), não identidade
  visual; precisam de decisão de onde vivem no runtime web (o layout
  tem 3 terminais ZEX e 1 spawn; 15 ZEX e 8 spawns são hoje só UE/CSV).
- **ZEX: luz azul ou verde?** Os docs/P1 dizem "luz azul", mas o terminal
  canônico renderiza verde (`entities3d.js:1422-1424`, emissivo
  `#39ff88`). O farol da estação usa o verde do código. Falta decisão
  de cânone (mudar o terminal para azul ou corrigir os docs).
- **Trem do Zu por mundo:** Fase 6 (gap 10 da F2.2).
- **Achado do reteste ao vivo (não é escopo de correção aqui, fica para
  a Fase 4):** em Priadus o Espaço inicia a partida, mas **nenhum aviso
  de rádio sobre modo portal foi observado**.
- **CIGKV ao vivo:** dia claro confirmado no celular do Lucas em 3
  partidas (2026-12-06 21:07–21:12); tela preta após o salto não ocorreu
  nessas partidas; altímetro zerou. O reteste da PR #449 cobre o resto
  (tela preta/HUD) — fora desta PR.

## 7. Próximo passo

1. **Rodar `npm test` em `game-runtime/`** (com aprovação, ou via CI) e
   confirmar zero regressão vs baseline da `main` — sem isso, não mergear.
2. Captura ao vivo `?scenario=barburhen` com o roteiro do §3 + FPS via
   painel GFX (F3), mesmo preset antes/depois.
3. Teste cego ≥80% (gate P1).
4. Fase 4 (Priadus/Ckesalth, gaps 3–6 e 9 da F2.2) — incluindo o aviso
   de rádio do modo portal em Priadus.
