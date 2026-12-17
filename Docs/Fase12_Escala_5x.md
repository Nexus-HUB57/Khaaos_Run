# Fase 12 — Escala 5× para 50–100 jogadores por Ring

> **Decisão:** 5× em **área** (raio ×√5 ≈ 2,236), não 5× linear.
> Piloto: só o CIGKV. Demais mundos seguem na escala 1× até o seu piloto
> (Fases 12.1–12.4). Uma PR por mundo, nunca mergear sem reteste ao vivo.

## 1. O pedido do Lucas

Jogando no celular em 2026-12-07, o Lucas relatou: com 10 jogadores o
perímetro já parece pequeno; para 50 a 100 jogadores por Ring, os mundos
precisam ser 5× maiores. E o refinamento que veio junto: **a ampliação já
vem COM as referências e especificações de cada mundo** — não é um mapa
maior vazio para decorar depois. A P1 (`Docs/P1_Fase1_Biblia_Identidade.md`),
a errata (`Docs/P1_Errata_Visual.md`) e a auditoria
(`Docs/Fase2_2_Auditoria_Fidelidade_Mundos.md`) são a especificação de
layout da nova escala: ao ampliar, os marcos canônicos vão para a nova
escala com as distâncias e proporções da referência — a identidade é
embutida no layout, não é camada posterior.

## 2. O que "5× maiores" significa — a decisão

| Opção | Raio inicial | Área | Densidade (50 jogadores) | Travessia (diâmetro, sprint) |
|---|---|---|---|---|
| Hoje (10 jogadores) | 170 m | 90.792 m² | 1 jogador / 9.079 m² | 340 m / 53 s |
| **5× em área (recomendado)** | **380 m** | **453.646 m²** | **1 / 9.073 m²** | **760 m / 118 s** |
| 5× linear (rejeitado) | 850 m | 2.269.801 m² | 1 / 45.396 m² | 1700 m / 263 s |

**5× em área preserva a densidade.** Passar de 10 para 50 jogadores é
×5 em jogadores; ×5 em área mantém 1 jogador / ~9.075 m² nos dois casos
(diferença < 0,1%). É a única das duas opções que entrega o que o Lucas
pediu — "o perímetro parece pequeno" some — sem esvaziar o mapa.

**5× linear foi rejeitado por três motivos:**

1. **Densidade:** 25× a área para 5× os jogadores = 1 jogador / 45.396 m².
   O mapa ficaria vazio — exatamente o "mapa maior vazio" que o Lucas
   proibiu. Encontros cairiam ~5×; a partida viraria caminhada.
2. **Travessia:** 1700 m de diâmetro = 263 s em sprint, 374 s a pé — mais
   da metade da partida de 600 s só para cruzar o mapa. O Pulso (120 s)
   fecharia duas vezes antes de atravessar.
3. **Performance:** 25× a área é 25× o terreno, 25× o dressing e um
   frustum de sombra de ±750 m — o orçamento de draw calls e de névoa
   estoura sem ganho de gameplay.

**Velocidade de deslocamento NÃO muda.** Foi considerado escalar a
velocidade ×√5 (manteria a travessia de hoje, 75 s a pé), e foi rejeitado:
a velocidade base (4,55 m/s, sprint ×1,42) sustenta o combate, o pulo, os
bots e todos os timings afinados em 40+ fases. A travessia nova é 167 s a
pé / 118 s em sprint — 28% da partida a pé no pior caso, aceitável num BR
(o trem e os portais seguem como transporte; ver §6).

## 3. Números do piloto — CIGKV antes → depois

| Item | Antes (1×) | Depois (5× área) | Regra |
|---|---|---|---|
| Anel inicial | 170 m | **380 m** | 170 × √5 |
| Anel colapso (fase 4) | ~49,7 m | **111,2 m** | 94 + 0,06 × 286 |
| Fases do anel | 170 / 131,6 / 99,6 / 70,2 / 49,7 | **380 / 294,2 / 222,7 / 156,9 / 111,2** | fração canônica sobre [94, 380] |
| Arena (layout.size) | 400 m | **894 m** | 400 × √5 |
| Spawn do jogador | (0, 150) | **(0, 335)** | mesma fração do anel (0,88) |
| Distritos (centros) | (±95, ±95), (0,0) | **(±212, ±212), (±224, 212), (0,0)** | × √5 |
| Distritos (raios) | 62 / 66 / 40 | **139 / 148 / 89** | × √5 |
| Terminais ZEX | (8,0), (−130,−30), (120,40) | **(18,0), (−291,−67), (268,89)** | × √5 |
| Spawns de bots (anel) | r 60 / 88 / 116 / 144 | **r 134 / 197 / 260 / 323** | × √5 |
| Loot (limite) | ±195 m, 30–40 pontos | **±436 m, 30–40 pontos** | × √5 |
| Vitrine (anel/holo/casas/rua) | (−25,76), (−16,84), z 94–96, (−25,106) | **(−25,261), (−16,269), z 279–281, (−25,291)** | offsets do spawn intactos (76/68/58/59 m) |
| Marcos do anel | r 205–340 m | **r 458–760 m** | × √5 |
| Pulso Khaaos (âncoras) | (0,0), (0,−95), (±95,0), r 28 | **(0,0), (0,−212), (±212,0), r 63** | × √5 |
| Tempos do Pulso | 120 s / 30 s / 12 dps | **inalterados** | só a área cresce |
| Terreno plano (flat) | chebyshev ≤ 197 | **≤ 441** | 197 × √5 |
| Plano do terreno | 440 × 440 m | **984 × 984 m** | 440 × √5 |
| Névoa (FogExp2) | 0,0026 | **0,00116** | 0,0026 / √5 |
| Culling das shells | 320 m | **716 m** | 320 × √5 |
| Sombra (ortho/far) | ±150 m / 700 m | **±335 m / 1565 m** | × √5 |
| Mapa tático / radar | 420 m | **939 m / 914 m** | 420 × √5 / size+20 |
| Salto do trem (raio seguro) | 155 m | **365 m** | 380 − 15 |
| Clamp do jogador | ±198 m | **±445 m** | size/2 − 2 |
| Patrulha dos bots | ±190 m | **±425 m** | × √5 |
| Dressing natural | 76 itens em ±189 m | **380 itens em ±436 m** | × área / × linear |

## 4. Tudo o que a escala afeta (checklist do piloto)

- **Anel inicial e finais** — `safeZone.js`: SSOT nova `WORLD_AREA_SCALE`
  + `linearScaleFor()` + `arenaRingStartFor()` / `arenaRingFloorFor()`.
  `arenaRadiusFor()` e `scheduleFor()` passam a projetar o cânon sobre a
  janela **[floor, start] do mundo**. A sim e a sala (`room3d.js`) herdam
  automaticamente (ambas consomem `scheduleFor`).
- **Spawns** — jogador (0,335), bots em anel (134–323 m), loot (±436 m).
- **Distâncias dos marcos da vitrine** — offsets do spawn intactos; a
  vitrine inteira desliza com o spawn. Marcos do anel escalam ×√5 e
  **não saem do cenário** (regra dura).
- **Tempos do Pulso** — **não mudam**: 5 fases × 120 s = 600 s; Pulso
  Khaaos 120 s / 30 s / 12 dps. O anel fecha ~2,2× mais rápido em m/s
  (0,45 m/s em média), igual em % do raio — o jogador (4,55 m/s) segue
  mais rápido que o fechamento com folga de 10×.
- **Velocidade de deslocamento** — não muda (§2).
- **Testes com distâncias fixadas** — 8 arquivos atualizados + 1 novo
  (`game-runtime/test/fase12-escala-5x-cigkv.test.js`): `safezone`,
  `scenarios`, `fase2-3-cigkv-vitrine`, `hotfix-spawn-altimetro`,
  `room3d-zone-canon`, `room3d`, `district-dressing`,
  `interiors-terrain`. Nenhum teste foi afrouxado — todos passam a
  afirmar os números novos.
- **Trem do Zu** — a rota não muda (começa 150 m do spawn, termina no
  spawn); a capacidade já é 10 vagões × 10 = 100 jogadores. O que muda:
  o raio seguro do salto controlado (155 → 365 m no CIGKV, via 4º
  argumento de `safeJumpPose` — o default 155 segue para os demais
  mundos). Os temas por mundo (#454, só cor e luz) não mudam com a
  escala; o interior do trem é trabalho da Fase 9, não deste piloto.
- **Spawns dos bots** — anel r 134–323 m, 16 pontos; `botCount` padrão
  (12) **não muda neste piloto**: escalar a arena é a Fase 12; escalar o
  lobby para 50–100 jogadores é decisão separada de servidor/matchmaking
  (capacidade da sala, botFill, distribuição de spawns) — ver §8.
- **Terreno, névoa, culling, sombras, mapas** — §3 (tabela). A parede do
  anel escala sozinha (o `main3d` a dimensiona pelo raio corrente do
  anel); o domo do céu (r 900 m) cobre o plano de 984 m.

## 5. Impacto de performance estimado (CIGKV, a confirmar ao vivo)

Baseline ao vivo antes do piloto: **37–57 FPS em CIGKV** (RES 55%, LOW
adaptativo, no celular do Lucas).

| Fator | Efeito estimado |
|---|---|
| Terreno | **zero custo extra** — mesmos 9.409 vértices (96 segmentos), só o plano cresce; o espaçamento entre vértices vai de 4,6 → 10,3 m |
| Dressing natural | 76 → 380 itens, mas **instanciado** (`buildNaturalDressingField`) — sem draw call por item; custo de vértices desprezível |
| Estruturas/distritos | **mesma contagem** (clusters densos preservados) — nenhum mesh novo |
| Shells visíveis | **o maior custo do piloto** — o cull de shells vai de 320 → 716 m, então na prática quase todas as cascas ficam visíveis o tempo todo no CIGKV. As draw calls tendem ao teto sem culling (~1100 submits/frame no perfil da Task 70). É o item a medir no reteste: se o FPS cair abaixo de 30, a Fase 11 introduz LOD por distância para shells em vez de voltar o cull (nenhum marco sai do cenário para ganhar FPS) |
| Sombras | mesmo mapa de sombra; densidade de texel 0,15 → 0,33 m/texel a 2048 — sombras levemente mais suaves, sem custo extra |
| Névoa | densidade menor (0,00116) — o shader de névoa é o mesmo; sem custo extra |
| Culling (passe 4 Hz) | O(n) inalterado; o passe continua barato |
| **Estimativa** | **FPS deve cair algo no CIGKV** (mais shells visíveis), sem dádiva de quanto — só o reteste ao vivo no celular do Lucas mede. O piloto NÃO é aprovado por código: o aceite é FPS ≥ 30 com a vitrine visível e o anel legível |

## 6. Layout-especificação: como cada mundo cresce com a sua referência

A regra é a mesma para os 5 mundos (SSOT `WORLD_AREA_SCALE`, checklist
do §4), mas **o conteúdo de cada ampliação é a referência do mundo** —
P1 + errata + auditoria como especificação de layout. O piloto do CIGKV
implementa a regra e a referência do CIGKV; os demais mundos seguem o
mesmo molde com os seus marcos.

### 6.1 CIGKV — implementado neste piloto

P1.1: vila militar abandonada, casas dos oficiais, contra tecnologia
holográfica — concreto e madeira velha contra luz ciano. Clima travado:
**dia claro com poças e lama** (opção A, decisão do Lucas).

- **Distritos na nova escala:** Pátio de Armamento (−212,−212, r 139),
  Proving Grounds (212,−212, r 139), Parque Abandonado (−224,212, r 148),
  Urbano Denso (224,212, r 148), Terminal ZEX (0,0, r 89). Estruturas
  dentro de cada distrito mantêm offsets e tamanhos — o cluster continua
  denso; o espaço novo fica **entre** distritos (campo aberto, vias
  radiais + anel de perímetro, ruínas/props de ligação r 67–358 m).
- **Vitrine (P1 nº 3 — 3 marcos a 100 m):** anel de energia ciano em pé
  a 76 m do spawn, holowall a ~68 m (fora do corredor de marcha),
  3 casas dos oficiais pastéis a ~58 m, rua de terra com poças-espelho
  a ~59 m — offsets da Fase 2.3 intactos, só o spawn mudou.
- **Marcos do anel:** anel/holowall/casas/torres/alvos/mastros em
  r 458–760 m, fora da área jogável, nunca removidos.
- **Trem do Zu neste mundo (P1.1):** estação de treino, pátio visível
  pela janela, luz clara de dia, interior com holowall de instrução,
  lugar 0 em âmbar — a variação de interior é Fase 9, não este piloto.
- **Não há fauna hero no CIGKV** (P1.1: a vida é humana).

### 6.2 Barburhen — Fase 12.1 (implementado)

P1.2: cidade pós-guerra sendo engolida pela floresta — musgo e grama por
todo lado, pouco concreto, pouco asfalto, coreto tombado no centro.

- **Setores na nova escala:** Área Urbana e Comercial, Setor Industrial,
  Parque Abandonado (**centro — o anel fecha aqui**), Zona de Extração,
  Terminal ZEX. `ringFinal` (−100,95) → **(−224,212)** (centro do Parque).
- **Marcos canônicos a posicionar na ampliação (não depois):** coreto
  central com 1 coluna tombada; lago seco de lama rachada; estação
  ferroviária de extração **ao norte** (hoje só há trilhos + depósito —
  o edifício "Estação Ferroviária" precisa existir na ampliação);
  chuva ácida visível; anel "Água da Morte".
- **Inventário canônico (auditoria §2 — construído NA ampliação):**
  8 spawns só no Industrial (S1 = desembarque do trem em (179,280); a sala
  online nasce neles), 2 bunkers (1 Industrial, 1 Urbano), 5 tanques
  (2 Industrial, 1 Urbano, 1 Parque, 1 Estação), 10 postos de sniper
  (3/4/1/2), 2 hospitais (Urbano, Parque), 3 delegacias (Industrial +
  2 Urbano) e 15 terminais ZEX funcionais (4/4/4/3) — estruturas reais
  com collider, interior/loot e placa legível (HOSPITAL/DELEGACIA/SNIPER).
  O rótulo do distrito acompanha a geografia do template: NE = Zona de
  Extração (estação), SE = Setor Industrial (galpões/silos/desembarque).
- **Números:** anel 170 → 380 m, arena 400 → 894 m, colapso 42 → 94 m,
  spawn (80,125) → (179,280), raio seguro do salto do trem 155 → 365 m.
  Velocidade e tempos do Pulso/anel intactos (5 fases de 120 s).
- **Clima:** fim de manhã nublada, céu cinza, névoa verde-ácida baixa
  no Parque; anel 250 → 40 m em 10 min (cânon 1500→50 projetado).

### 6.3 Priadus — Fase 12.2 (implementado)

P1.3: floresta da escuridão — lago com pontes deterioradas, templo
antigo, névoa alucinógena cinza (não verde-clara).

- **Marcos canônicos a posicionar na ampliação:** lago com pontes
  deterioradas e ilhotas; **templo Angkor** — a foto de baixo do PDF
  (pirâmide de pedra), nunca a mansão colonial da foto de cima
  (errata); pântano; flora carnívora; crocodilos; esqueletos na folhagem;
  abutres e chacais ao fundo. `ringFinal` (100,95) → **(224,212)**
  (Templo Antigo).
- **Atenção:** o templo Angkor já existia desde a Fase 4a (a auditoria
  §3 ficou desatualizada); a 12.2 reposiciona os heróis ×√5 em par com
  os colliders, sem ampliar geometria. Detalhe e aprendizado em
  `Docs/Priadus_Pantano_5x.md`.
- **Névoa:** `FogExp2` / linear — a assinatura é névoa densa mas legível,
  nunca tela preta em 1ª pessoa (lição da Fase 4a).

### 6.4 Ckesalth — Fase 12.3 (implementado, worker A: escala/primeiro quadro/colisão)

P1.4: deserto das almas esquecidas — resort em ruína, refinaria, vila
beduína, areia movediça, lagoas de óleo em chamas.

- **Marcos canônicos a posicionar na ampliação:** resort brutalista em
  ruína **sem mar e sem montanhas** (errata — proibidos); piscina verde
  estagnada (é água parada, **não** é lagoa de óleo — errata p. 31);
  lagoas de óleo em chamas (separadas, com fumaça tóxica); refinaria
  com pumpjack; vila beduína; areia movediça; palmeiras caídas.
  `ringFinal` (95,−95) → **(212,−212)** (Vila Sombria).
- **Atenção:** o resort hoje é só um muro (auditoria §4) — a ampliação
  constrói o resort, não amplia o muro.
- **Implementado (worker A):** `WORLD_AREA_SCALE.Ckesalth` 1→5; spawn
  (125,-80) → **(280,-179)**; heróis (resort/vilarejo/refinaria/lagoa/
  areia) ×√5 em par visual×collider, geometria intacta; marcos do anel
  r 458–760 m; âncora da fumaça no flare 5× (-262,9,247,5); vitrine da
  refinaria relativa ao spawn no corredor spawn→centro (along 77,
  lateral 0 — o offset integral punha o centro a 22,5° do eixo do slot
  real; medido 8,3° do slot e da TPS, retrato 9:16 dentro, zero
  oclusão de cenário; refinaria herói com -9 m de colisão p/ não nascer
  dentro da caixa fixa do distrito); yaw do comboio corrigido p/ o centro
  (`faceCenterYaw`, vale Ckesalth+Arukheea). Detalhe e números em
  `Docs/Ckesalth_Deserto_5x.md`.

### 6.5 Arukheea — Fase 12.4 (implementado: escala + identidade + realismo)

P1.5: ilha dos gritos calados — prisão monumental, fábrica de óleo de
baleia, cemitério das baleias, helicóptero de fuga.

- **Marcos canônicos a posicionar na ampliação:** Prisão do Sol da
  Noite (torre ameada, barras enferrujadas, **sem painéis solares e sem
  horta** — errata); fábrica de óleo de baleia com chaminé fumegante;
  Cemitério das Baleias; arame farpado com faíscas (cercas em
  curto-circuito); helicóptero de fuga com rotor girando.
  `ringFinal` (95,−95) → **(212,−212)** (Prisão do Sol da Noite).
- **Clima:** porto cinza encoberto (foto 2 da p. 38) — nunca o pôr do
  sol laranja que o runtime usou (visto ao vivo no reteste).
- **Implementado (12.4):** `WORLD_AREA_SCALE.Arukheea` 1→5 (os cinco
  mundos em 5×); spawn (-100,-60) → **(-224,-134)**; mar 425–805 m e
  espuma da maré 432/441 m fora da arena; vitrine relativa ao spawn
  (prisão along 55; slot→prisão 69,0 m a 7,3°, retrato/paisagem sem
  oclusão de cenário com comboio em dwell); realismo salino próprio
  (`saltstone`/`saltmetal`/`wetrock`/`thatch`, fachada `harbor` sem
  janela acesa, luz perpétua local); fauna W4 com showcase no slot
  real e bind fechado no Low. Detalhe e números em
  `Docs/Arukheea_Ilha_5x.md`.

## 7. O que o piloto muda no CIGKV (resumo da implementação)

14 arquivos-fonte + 8 testes atualizados + 1 teste novo + este documento:

- `safeZone.js` — SSOT `WORLD_AREA_SCALE` (CIGKV 5, demais 1),
  `linearScaleFor()`, `arenaRingStartFor()` (380), `arenaRingFloorFor()` (94).
- `scenarios.js` — spawn (0,335); âncoras do Pulso ±212 m, raio 63 m.
- `layout3d.js` — distritos, terminais, bots, loot e `size` 894 m.
- `worldmarks3d.js` — `ringSpot()` com escala; vitrine relativa ao spawn.
- `terrain3d.js` — `flatFor()` (441), rampa/platô/cristas escalados,
  plano 984 m.
- `world3d.js` — `fogDensityFor()` (0,00116) e sombra ±335 m / 1565 m.
- `sim3d.js` — anel inicial por mundo, clamp por `layout.size`,
  `jumpSafeRadius` (365), patrulha dos bots ±425 m.
- `shared/zuTrain.js` — `safeJumpPose()` aceita o raio seguro do mundo
  (default 155 intacto).
- `cull3d.js` + `main3d.js` — `shellM` escalado (716 m no CIGKV).
- `tacticalmap3d.js` + `hud3d.js` — mapa tático 939 m e radar 914 m.
- `districts3d.js` / `detail3d.js` — bounds e dressing na escala do mundo
  (dressing natural 76 → 380 itens, instanciado).

## 8. O que ficou pendente

1. **Fase 12 completa nos cinco mundos** (CIGKV, 12.1 Barburhen, 12.2
   Priadus, 12.3 Ckesalth, 12.4 Arukheea). Resta o reteste ao vivo do
   Lucas no moto g100 após cada merge e, na sequência do roadmap, a
   Fase 10 (blind test ≥80% por mundo) e a Fase 11 (orçamentos de
   performance + gate de CI).
2. **Lobby 50–100 jogadores.** A arena comporta; a sala, o matchmaking
   e o `botFill` ainda operam no regime de 10–16 jogadores. Decisão de
   capacidade e de distribuição de spawns (hoje 1 spawn de jogador +
   16 de bots por mundo) é trabalho separado — não entra neste piloto.
3. **Densidade dentro dos distritos (Fase 12.1 de conteúdo).** Os
   distritos mantêm a contagem de estruturas (clusters densos), mas cada
   distrito tem 5× a área — a densidade de estruturas por distrito cai
   5× e o dressing por distrito também. O piloto valida a geometria; o
   adensamento (mais estruturas/dressing por distrito, com instanciação)
   é o passo seguinte, medido pelo reteste.
4. **Performance ao vivo.** O piloto estima queda de FPS no CIGKV (§5)
   mas não mede: o aceite é o reteste no celular do Lucas após o merge
   (FPS por preset, vitrine visível, anel legível a 380 m, travessia
   e Pulso conferidos). Se FPS < 30, a Fase 11 introduz LOD de shells —
   sem remover marcos.
5. **Testes locais.** `npm test` em `game-runtime/` não foi executado
   nesta sessão (bloqueio do runtime); a validação fica com o CI da PR
   (Game Runtime Tests + PR Validation Gate). Os testes novos e
   atualizados foram escritos contra os números deste documento.
6. **Staging.** O `khaaos-run-staging` segue com falhas sistêmicas
   (48 e-mails em 2026-12-06/07); o diagnóstico do log do Render
   continua pendente do login do Lucas — sem relação com esta PR, mas
   o deploy ao vivo após o merge precisa ser conferido no
   `gcodegames.top` (o staging não serve o site, como já evidenciado).
