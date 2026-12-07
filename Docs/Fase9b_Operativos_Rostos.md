# Fase 9b — Rostos e cabeças dos operativos: fim da "bola dourada"

> Status: PR aberta (não mergeada). Validação ao vivo no celular do Lucas pendente.
> Base: main `f883a8d6` (pós-merge da #459 — a tarefa citava `1e361381`, mas a
> #459 foi mergeada durante esta execução; a branch foi criada sobre a main
> atual para não reverter os hunks da #459 em `main3d.js`). Branch:
> `feat/fase9b-operativos-rostos`.

## 1. O relato

Lucas jogou e relatou que **os rostos são bolas douradas (placeholder)**.
Ele mandou prosseguir e que venham as PRs.

## 2. Diagnóstico — com evidências

**Não existe material dourado na cabeça em nenhum caminho do código.**
As cores douradas que existem no repo são outras coisas:

| Cor | Onde | Arquivo |
|---|---|---|
| `#f59e0b` (âmbar) | íris — **default** do olho, r = 1,15 cm | `entities3d.js:55` (`EYE_TONES[0]`), `heads3d.js` |
| `#ffb52e` | raridade LENDÁRIO / deathbox / loot | `entities3d.js:1308,1339` |
| `#b98a1e` | colete **dourado canônico dos Oficiais** (OCE) | `main3d.js:465`, `officers.js:131` |
| `#EAB308` | trim da identidade genérica **ZHEERS** e da maioria do roster | `humanoidCosmetics3d.js` (quase todos os `trim`) |

A "bola dourada" é um fato de **percepção**, com três mecanismos no código:

### 2a. Cabeça detalhada — os traços são milimétricos (`heads3d.js`, `entities3d.js`)

O kit canônico da Fase 50 (`buildCanonicalHead`, `heads3d.js`) existe e esculpe
crânio por etnia, olhos 3D, nariz, lábios, cabelo e barba — mas tudo o que lê
como "rosto" tem ~1–2 cm: íris r = 0,0115 m, pupila r = 0,005 m, nariz e lábios
~0,02 m (`heads3d.js`, olhos/nariz/lábios). A 10 m, com FOV 75° numa tela de
~1080 px, a cabeça inteira (~0,22 m) tem ~15 px e a íris < 2 px: **a face
colapsa para uma casca lisa de pele**. Os tons de pele (`#d9a06b`, `#b97a4b`,
`SKIN_TONES`, `entities3d.js:52`) + o emissive de pseudo-SSS
(`skinMaterial`, `textures3d.js:515`, `emissiveIntensity: .038`) + o sol alto
do dia claro travado do CIGKV fazem essa bola ler como **dourada**.
O capacete era só um domo escuro `#1b1d20` no topo — de frente, o que se vê é
a bola de pele.

### 2b. LOD — o bot passa a maior parte da partida como bola (`lod3d.js`)

- **Proxy (16–80 m, tier high):** cabeça = esfera de pele + domo escuro, sem
  olhos, sem viseira, sem contraste (`buildOperativeProxy`, `lod3d.js`).
- **Silhueta (>80 m):** cabeça = **uma única esfera na cor do colete**
  (`buildOperativeSilhouette`, `lod3d.js`) — para oficiais, **literalmente
  dourada** (`vest: '#b98a1e'`), por desenho (identidade OCE, não tocada aqui).
- Bots nascem em anel a 60–144 m (`sim3d.js`), ou seja: quase sempre em proxy
  ou silhueta quando o Lucas os vê.

### 2c. Corpo GLB — o caminho padrão esconde a cabeça canônica (`humanoid3d.js`, `humanoidCosmetics3d.js`)

Desde a Fase 56/57/60 o corpo padrão é o GLB Tripo: `attachHumanoidToOperative`
(`humanoid3d.js:596`) **oculta TODAS as meshes procedurais, incluindo a cabeça
canônica**, e mostra a cabeça lisa do GLB + o headgear dos cosméticos. A maioria
dos headgears (`band`, `cap`, `headset`, `collar`, `hood`, `mask`, `none`) deixa
os olhos nus. E a única viseira que existia — caso `helmet` — era construída
com `trimMat` (`humanoidCosmetics3d.js`, `mesh(GEO.visor, trimMat, 'hg_visor')`),
ou seja, **uma barra dourada emissiva (`.45`) sobre o rosto liso** para quase
todo o roster (trim `#EAB308`/`#D97706`).

### 2d. 1ª pessoa já era segura (verificado, não alterado)

- `createFirstPersonRig` (`entities3d.js:1260`) não tem cabeça: só braços e
  peitoral do colete.
- `playerOp.group.visible = viewMode !== 'fps'` (`main3d.js:455`).
- Todas as meshes do operativo carregam `userData.noCamBlock = true`
  (`entities3d.js:580`) e os raycasts da câmera TPS/espectador as ignoram
  (`main3d.js:1269,1961`).

## 3. O que esta PR muda

Princípio: **a leitura de rosto a distância é a viseira, não a íris de 1 cm**.
Viseira balística escura (`#101318`, rugosidade .25, metal .6) sobre os olhos +
filete fino no trim do operativo. Geometria simples, materiais existentes,
zero texturas novas. Nada sai do cenário; nada de economia/dinheiro real.

### 3.1 Cabeça canônica — `game-runtime/src/game3d/heads3d.js`

- `buildCanonicalHead` ganha `trim` (default `#c8ff3d`, o `TRIM_ACCENT` canônico):
  viseira `head_visor` (.20 × .055 × .028, em `(0, .022, -.112)`, à frente dos
  olhos, abaixo da aba) + filete `head_visor_trim` no trim do operativo.
  Também no ramo sem capacete (boina).
- **Cobertura do capacete por operativo:** `HELMET_COVER_TONES`
  (`#1b1d20` carvão, `#2e332a` oliva, `#4a3f2e` coiote, `#252b33` ardósia) +
  `helmetCoverFor(variant)` (hash determinístico, ≤4 materiais memoizados).
  O domo continua calota aberta (`thetaLength 1.22 < π/2`) — não engole o rosto.
- **Pagamento da viseira (orçamento):** a viseira+filete somam +24 tris, pagos
  pelo patch de complexão 10×7 → 8×6 (−44 tris, curvatura suave, shading
  intacto): a cabeça fica **20 tris mais leve** que antes. Efeito medido:
  pior cenário equipado 7536 → **7516** (pin atualizado em
  `character-canon.test.js`); SORO 6402 → **6382**, margem volta a ≥ 90
  (`f49-terreno-bioma-cabelo-capa.test.js` verde).
- A viseira **não** é `baseHeadGear`: o capacete F28 (Nv2+) cobre o casco, mas
  a viseira emerge ~6 mm à frente do domo dele e segue legível. Os olhos 3D e
  o rig facial (piscar/dor/morte) seguem intactos por baixo da viseira.

### 3.2 Operativo — `game-runtime/src/game3d/entities3d.js`

- `createOperative` encaminha o `trim` que já recebia para `buildCanonicalHead`
  (antes o trim morria no corpo — a cabeça nunca o via). 1 linha.

### 3.3 Proxy LOD — `game-runtime/src/game3d/lod3d.js`

- `buildOperativeProxy({ variant, trim })`: viseira + filete no proxy, casco
  no tom do operativo (importa `helmetCoverFor` de `heads3d.js`).
- Orçamento preservado: domo 6×5 → 5×4 (−20 tris) paga a viseira (+12);
  crânio+mandíbula fundidos **num mesh** (mesmo material — a mandíbula
  separada custava 1 draw call por ator distante) e **sem filete de trim**
  (1,2 cm é sub-pixel a ≥16 m; a variação no proxy é o tom do casco):
  proxy **1182 tris ≤ 1200, 26 meshes ≤ 26** (antes: 1188 tris, 26 meshes).
- `main3d.js` passa `variant` ao proxy nos dois spawns de bots (offline e
  online) e o `trim` do catálogo na paleta do bot online; o jogador já passa
  `trim: operative.colors.trim` nos três `createOperative` (spawn, troca de
  operativo, bots online). Oficiais (sem `trim` no catálogo) caem no default.

### 3.4 Corpo GLB — `game-runtime/src/game3d/humanoidCosmetics3d.js`, `humanoid3d.js`

- Todo headgear que deixava os olhos nus (`cap`, `band`, `hood`, `mask`,
  `headset`, `collar`, `none`) agora inclui `hg_visor` escura + `hg_visor_trim`
  no trim da identidade. `goggles`/`monocle` já tinham a barra nos olhos.
- Caso `helmet`: a viseira deixa de ser `trimMat` (barra dourada) e passa a
  `darkMat` + filete de trim.
- `_reconcileCosmeticGearVisibility` (`humanoid3d.js`): a viseira não é
  headgear — segue visível com capacete F28 (sob o boné Nv1 ela é a única
  leitura de rosto; sob o domo Nv2+ fica dentro dele, sem artefato).

### 3.5 Testes

- Novo `game-runtime/test/fase9b-operativos-rostos.test.js` — 10 testes:
  viseira presente/escura/na linha dos olhos; casco é calota aberta escura e
  varia por operativo; boina também leva viseira; trim do catálogo chega ao
  filete; `noCamBlock` na cabeça inteira; proxy com viseira e ≤ 1200 tris;
  viewmodel sem cabeça (todas as meshes abaixo do plano da câmera);
  roster GLB de 33 identidades com viseira/óculos escuros; viseira do
  capacete GLB não é mais dourada.
- `game-runtime/test/character-lod.test.js`: o teste de materiais
  compartilhados do proxy passa de 4 para **6** (body, skin, gear, boots +
  cobertura, viseira — todos via `pmat`, nada por ator).
- `game-runtime/test/character-canon.test.js`: o pin do pior cenário equipado
  passa de 7536 para **7516** (7536 + 24 da viseira − 44 do patch, ver §3.1).

## 4. Testes executados

`npm test` **rodou localmente** nesta sessão (sandbox em `/tmp`, `three@0.169.0`,
arquivos obtidos via API Contents — sem clone do repo; a suíte completa foi
rodada em baseline vs. com a mudança, no mesmo sandbox):

- Novo arquivo `fase9b-operativos-rostos.test.js`: **10/10 verdes**.
- Regressão dos testes vizinhos (LOD, blendshapes, cosméticos, 1ª pessoa,
  realismo, cânone, gear, humanoide, F49, orgânico): **89/89 verdes**.
- Suíte completa: baseline **922 testes (847 pass / 75 fail)** vs. com a
  mudança **932 testes (857 pass / 75 fail)** — +10 testes novos, +10 pass,
  **zero novas falhas**; o conjunto de falhas é idêntico nos dois runs e são
  todas `ERR_MODULE_NOT_FOUND` (217 ocorrências em ambos) de arquivos fora do
  sandbox parcial (`src/network/`, `scripts/`, `tools/`, GLBs no disco) —
  **zero `AssertionError` em ambos os runs**. A primeira versão desta fase
  quebrou 3 testes de orçamento (pior cenário 7560 vs pin 7536; proxy 28 vs
  26 meshes; SORO 6426 vs gate 6410) — todos pagos em geometria (§3.1/§3.3)
  e verdes na segunda rodada completa.
- O **CI desta PR** é a validação final no repo completo.

## 5. O que ficou pendente / não confirmado

1. **Reteste ao vivo no celular do Lucas (obrigatório):** a 5–30 m, de frente,
   o bot tem de ler como soldado de capacete com viseira escura — não como
   bola. Teste cego, mundo por mundo, após o merge (a validação desta PR é o
   reteste, como nas demais fases).
2. **Silhueta LOD (>80 m) sem mudança, por desenho:** cabeça continua uma
   esfera na cor do colete (oficiais: dourada). A 80 m+ nenhum rosto lê; mexer
   ali quebraria o contrato de 2 meshes / 1 material da silhueta.
3. **Rosto do GLB Tripo por baixo da viseira não verificado:** a textura de
   face do GLB não foi inspecionada (arquivos `.glb` de ~5 MB, sem render
   local); a viseira cobre a linha dos olhos, que era o ponto cego.
4. **Monocle mantido:** o monóculo do Médico (`OP_MALE_MEDIC_AFRICAN`) segue
   dourado por identidade (uma lente só, ~7 cm) — não é a bola.
5. **Proxy sem `noCamBlock`:** pré-existente (só o detalhado recebe o flag em
   `createOperative`); fora do escopo — o raycast da câmera parte do olho do
   jogador e o proxy de um bot não está nesse segmento.
6. **Suíte completa:** ver §4 — o CI desta PR é a validação final.

## 6. Próximo passo recomendado

Mergear (pelo Lucas) após CI verde → **reteste ao vivo no celular dele**:
CIGKV, 1 partida, olhar de frente para 2–3 bots a 5–30 m e confirmar a
viseira escura + filete do trim; depois, checar um bot a 16–80 m (proxy).
Se a viseira não ler no celular, o follow-up é aumentar o contraste da
viseira (emissive leve) — não voltar a íris como elemento de leitura.
