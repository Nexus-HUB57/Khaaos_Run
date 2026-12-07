# Fase 4b — Ckesalth: Deserto das Almas Esquecidas (identidade visual/cenário P1.4)

**Base:** `main` = `feaa82de` (merge da PR #448, auditoria Fase 2.2).
**Branch:** `feat/fase4b-ckesalth` — **não mergear sem `npm test` verde (ver §6).**
**Escopo:** SÓ identidade visual/cenário de Ckesalth. Não toca tela preta, HUD,
FPS, painel GFX, NOCAUTEADO, SEM MUNIÇÃO ou altímetro (isso é a PR #449,
outro agente), nem Barburhen (PR #450, outro agente), nem economia/EOS/EAC.
Não reverte o dia claro do CIGKV. Não altera outros mundos além do necessário
compartilhado (nada — as mudanças são só em entradas de Ckesalth).

## 1. Diagnóstico (evidência de código)

Ckesalth ao vivo lia como "deserto vermelho, dunas marrom-avermelhadas, chão
rachado, céu amarelo-pálido empoeirado, colinas escuras — sem nenhum marco
nomeável". A auditoria Fase 2.2 (§4, `Docs/Fase2_2_Auditoria_Fidelidade_Mundos.md`)
deu **5 EXISTE / 3 PARCIAL / 1 AUSENTE** e nenhum marco foi visto em nenhuma
captura ao vivo. Causas confirmadas em código:

| Item P1.4 | O que existia | Evidência |
|---|---|---|
| Deserto árido | Chão `'#cdbb9d'`, névoa `'#5e452c'`, dunas ×8, maior amplitude de terreno dos 5 mundos | `scenarios.js:109`, `worldmarks3d.js:559-576`, `terrain3d.js` amp 7,4 |
| Lagoas de óleo em chamas | Só como dressing: `oilpool` d0×2 + d2×1, com `oilfire` (3 cones + fagulhas/fumaça) | `districts3d.js:98-104`, `:2051-2072`, `:1972-1990` |
| Fumaça tóxica | Hazard `TOXIC_SMOKE` (teto 180 m, 9 dps) + parede do anel modo `smoke` | `scenarios.js:104-107`, `world3d.js:205`, `survivalfx3d.js` |
| Areia movediça | Só visual: patch `quicksand` d3×2, op. 0,94. **Sem mecânica de afundamento** — grep `quicksand` em `sim3d.js`/`main3d.js`/`survivalfx3d.js`/`world3d.js` = zero | `districts3d.js:104` |
| Palmeiras caídas | `fallenpalm` d0×2/d1×1/d3×2 (tronco tombado 3 m, raízes, coroa de 5 frondes) + `palmstump` | `districts3d.js:98-104`, `:1394` |
| Resort abandonado, SEM montanhas e SEM mar | **Só um muro**: `resortwall` d0×1 — 3 segmentos de pedra, o 3º desabado; nenhum edifício de resort no kit. **Proibições cumpridas:** `buildMountains()` retorna imediatamente para Ckesalth; sem anel de mar em `marksCkesalth` | `districts3d.js:98`, `world3d.js:712-716` |
| Vilarejo dos Beduínos | d1: `tent: 2, campfire: 1, banner: 1, bones: 2, palmstump: 1, fallenpalm: 1`. Ressalva de nome: `ringFinal` chamava o local de `'Vila Sombria'`, não "Vilarejo dos Beduínos" | `districts3d.js:100`, `scenarios.js:108` |
| Refinaria (pumpjack, flare, tanques) | Flare e tanques existem: `refinetower` (coluna 6,4 m + flare + fagulhas), `oiltank` ×2 com chama, `pipeline` ×2; no horizonte, colunas de destilação ×3 (13–19 m) e flare stack 17 m. **Pumpjack: AUSENTE** — grep `pumpjack` em todos os arquivos = zero | `districts3d.js:102`, `worldmarks3d.js:494-543` |
| Cemitério de Areia | Abutres ×3 circulam sobre ele (fauna); o cemitério como lugar nomeado/estrutura não existia em código | `fauna3d.js` |
| Sol de meio-dia, alto e branco | Sol BAIXO padrão (`sunDir` ausente → `-.55,.18,-.82`) e LARANJA (`sunColor '#ffb27a'`) — contradiz a P1.4 ("sol alto e branco, meio-dia") | `scenarios.js` (sem `sunDir`), `world3d.js` `LIGHTING_PROFILES.Ckesalth` |
| Marcos legíveis | Só o anel r 205–340 m (4 mesas, 3 colunas, 1 flare stack, 8 dunas) — invisíveis ao vivo (gap 1 da auditoria: "o que precisa ser revisto é a regra, não só a posição") | `worldmarks3d.js:443-576` |
| 3 marcos nomeáveis visíveis a 100 m | AUSENTE na prática — dentro da arena (r ≤ 194 m) só havia dressing de distrito | auditoria §6, regra 3 |

## 2. Decisões travadas nesta fase (conflitos da auditoria, gap 9)

1. **MESAS — ficam.** A P1.4 lista "mesa estratificada maior, com chaminé
   fumegando" como marco nº 2, mas a errata (p. 32) proíbe mesas/montanhas
   **ao fundo das fotos do resort**. Decisão: as 4 mesas do anel ficam
   (marco P1.4 nº 2, pinadas por teste) e **nenhuma mesa nova** é criada —
   e nenhum herói tem mesa/montanha ao fundo: resort e refinaria ficam no
   deserto plano, com palmeiras caídas. A proibição vale para o cenário do
   resort, não para o marco listado na P1.4.
2. **LAVA — o `lavapatch` fica no dressing.** A auditoria pediu "remover
   `lavapatch` ×2", mas os testes da Fase 26 pinam as fendas de lava com
   brasas (`district-dressing.test.js`: `counts.lavapatch >= 2`) e a crosta
   emissiva (`emissiveMap 'ff7a1e'`); remover quebraria o contrato. O que
   saiu foi a **erupção de lava** (evento vulcânico, já fora de
   `scenarios.js` — o cânon W3 é `TOXIC_SMOKE`). Fenda de lava com brasa ≠
   erupção vulcânica. Teste novo (`ckesalth-fase4b.test.js`, "DECIDIDO")
   trava essa decisão.
3. **Areia movediça — segue SÓ visual.** A mecânica de afundamento é UE5,
   como já admite o comentário do kit. O herói é um disco grande (r 10 m)
   legível como perigo, com palmeira meio-afundada, ossos e lápides.
4. **`groundTint` fica `'#cdbb9d'`.** A P1.4 pede areia pálida `#E8D9A8`,
   mas o tint é pinado como "areia de refinaria" em
   `world-identity-t71.test.js`. A areia pálida vive nas dunas/mesas, não
   no tint do chão. Teste novo trava o valor.
5. **Cemitério de Areia** ganha lugar nomeado dentro do herói de areia
   movediça (3 lápides inclinadas + ossos) — antes só existiam os abutres.

## 3. O que mudou

- **`game-runtime/src/game3d/scenarios.js` (CKESALTH):**
  `ringFinal` mantido em `'Vila Sombria'` (posição 95,-95 intacta) — a
  renomeação para `'Vilarejo dos Beduínos'` foi revertida no destrave da
  PR: o nome do fecho é a âncora do README (portão F44 R1); o SETOR é o
  Vilarejo dos Beduínos. Novo `sunDir { x: -0.2, y: 0.85, z: -0.35 }`
  (meio-dia, sol alto). `groundTint`, `fogColor`, `sky`, `survival`,
  `sectorNames`, `playerSpawn` e multiplicadores intactos.
- **`game-runtime/src/game3d/world3d.js` (`LIGHTING_PROFILES.Ckesalth`):**
  sol `'#ffb27a'` → `'#ffe0b8'` (branco de meio-dia, P1.4). Intensidade
  2.45 e exposição 1.28 intactas. CIGKV intocado.
- **`game-runtime/src/game3d/worldmarks3d.js` (`marksCkesalth`):** novo grupo
  **`ckesalth-heroes`** (só visual, sem colisores), isento do bounds test
  como os `barburhen-heroes` da Fase 3, com `propagateNoCull` (lição da
  Fase 2.1). Posições FIXAS/canônicas (zero consumo do rng compartilhado —
  as posições do anel seguem byte-idênticas às da main; os emissores dos
  heróis usam um rng próprio de seed fixa):
  - **Resort** `ckesalth-resort` em (-70,-130), distrito do Resort: bloco
    principal 18×7 m de concreto branco-osso `#F2EAD8`, ala curva de 3
    segmentos, manchas de ferrugem `#9A4A1A`, coluna quebrada, laje de
    telhado caída, **piscina verde estagnada** `#4A6B3A` com escuma/entulho
    (não é lagoa de petróleo), espreguiçadeira caída, 2 palmeiras caídas.
    Deserto plano — sem mar, sem montanhas, sem mesas ao fundo.
  - **Vilarejo beduíno** `ckesalth-bedouin-village` em (80,-50), junto ao
    `ringFinal`: 3 tendas piramidais de tecido, fogueira com chama
    `#FF6A00`, estandarte, ossos, toco de palmeira.
  - **Refinaria** `ckesalth-refinery` em (-118,108), distrito da Refinaria:
    **pumpjack** `ckesalth-pumpjack` em (-122,104) — base, poste, 2 pernas,
    viga de ferrugem 4,2 m com cabeça de cavalo + contrapeso (a viga
    balança: animador `pumpjackRock`, ±0,16 rad) — flare stack 12 m com
    chama, 2 tanques de ferrugem, 2 trechos de oleoduto.
  - **Lagoa de óleo em chamas** `ckesalth-oil-lagoon` em (-46,60), entre
    Refinaria e Terminal: disco de óleo negro `#1A1512` r 9 m, 3 chamas
    `#FF6A00`, fagulhas + fumaça reais (2 emissores no pool compartilhado).
    Reage à fumaça tóxica (`lagoonFlameFlicker`: chama incandesce com o
    boost de `smoke` e recua ao idle — mesma gramática da tocha).
  - **Areia movediça** `ckesalth-quicksand` em (95,130), distrito da Areia
    Movediça: disco r 10 m, centro molhado r 5,5 m, 2 anéis, palmeira
    meio-afundada, ossos e 3 lápides do **Cemitério de Areia**.
  - **Palmeiras caídas heróis:** 3 (`ckesalth-fallen-palm`) — 2 no resort,
    1 meio-afundada na areia.
  - Anel preservado (4 mesas, 3 colunas, 1 flare stack, 8 dunas).
  - Comentários corrigidos: o cabeçalho de Ckesalth e o "Ckesalth + lava"
    da Fase 26 agora dizem `smoke` (o hazard real é `TOXIC_SMOKE`).
- **`game-runtime/test/worldmarks.test.js`:** contagens esperadas estendidas
  (2 `deepEqual`); bounds test isenta `'ckesalth-heroes'`.
- **`game-runtime/test/mundos-fidelidade.test.js`:** `ringFinal` mantido
  pinado como `'Vila Sombria'` (a renomeação foi revertida no destrave).
- **`game-runtime/test/ckesalth-fase4b.test.js` (novo, 18 testes):** sol de
  meio-dia + guards de regressão do CIGKV; perfil de luz; `ringFinal`;
  contagens exatas; resort/vila/refinaria/lagoa/areia (posições, cores,
  materiais); palmeiras caídas; heróis livres das estruturas fixas dos
  distritos (AABBs de `layout3d.js`); `noCull` em todos os nós de herói;
  posições canônicas idênticas em toda seed; outros 4 mundos pinados;
  animadores sem erro e com estado finito; lagoa ingle com `smoke` e recua;
  decisões travadas (mesas e lavapatch).
- **`Docs/Fase4b_Ckesalth.md` (este documento).**

## 4. Nota de performance

- **Objetos novos: 72 meshes** — resort 22, vilarejo 14, refinaria 17,
  lagoa 5, areia movediça 14. **Zero texturas novas** (só cores planas),
  **zero sistemas de partículas novos** (2 emissores no pool compartilhado),
  **zero `InstancedMesh` novos**, 2 animadores novos (matemática analítica
  por t, sem alocação). Mudanças de paleta/luz/`sunDir` custam zero (mesmos
  shaders, uniformes diferentes).
- Estimativa: baseline da cena ~3.759 meshes / ~1.100 draw calls
  (`cull3d.js`, apud PR #450) → +~1,9% meshes; no pior caso +72 draw calls
  se todos os heróis estivessem em vista ao mesmo tempo (impossível — estão
  espalhados pelo mapa; uma vista típica mostra 1 cluster, ~+14–22).
  **Regra dura respeitada: nenhum marco foi removido para ganhar FPS**; se
  o reteste ao vivo regredir, ajustar distância de desenho/detalhe/textura
  primeiro (ex.: LOD nas frondes/lápides, sem sombra no resort).
- Referência ao vivo (reteste da PR #447, 2026-12-07, celular do Lucas):
  **17–46 FPS em pé, 2–4 em queda livre, Priadus 18–32** — retestar
  `?scenario=ckesalth` nos mesmos termos após o merge e comparar.

## 5. Como provar ao vivo

`?scenario=ckesalth`, sem HUD, a partir do spawn (125,-80):

1. **Rota:** lagoa de óleo (-46,60) → refinaria (-118,108, pumpjack +
   flare) → areia movediça (95,130) → vilarejo (80,-50) → resort (-70,-130).
2. **Teste cego (gate P1, ≥80%):** 10 screenshots sem HUD no trajeto acima;
   avaliadores que não participaram da produção identificam o mundo e o
   marco que decidiu. Esperado: "deserto com refinaria e lagoas de óleo".
3. **Fumaça tóxica:** aguardar o evento (a partir de ~5 min) e observar a
   lagoa e a tocha inglendo; FPS/frame time via painel GFX com F3.
4. **Proibições:** em nenhuma captura pode aparecer mar ou montanha/mesa
   atrás do resort; a piscina do resort é verde-estagnada, nunca preta.

## 6. Testes

> ⚠️ **`npm test` NÃO foi executado — nem baseline nem pós-mudanças.**
> A tentativa de checkout esparso da `main` para rodar os testes foi
> bloqueada por um aviso de risco de execução do runtime: o resultado do
> `git clone --depth 1 --filter=blob:none --sparse` de
> `Nexus-HUB57/Khaaos_Run` (HEAD `feaa82de` confirmado no clone) falhou na
> checagem de execução — o aviso proíbe rodar, clonar, extrair, instalar,
> testar, importar ou carregar aquele conteúdo (exec call id
> `call_01a24e02c0f371159101e37d03d61ec1`). **Não mergear sem `npm test`
> verde** — rodar com aprovação do usuário ou aguardar o CI desta PR.
> Baseline da `main` não medido por mim; último número conhecido é o da
> PR #443 (1.473 aprovados, 13 ignorados, 0 falhas — da descrição daquela
> PR, não medição minha).

O que foi feito no lugar: os testes seguem exatamente os padrões dos
existentes, e os 6 arquivos tocados/criados passaram em parse-only
(`node --check`, sem execução, Node v24.22.1):

- `src/game3d/scenarios.js`, `src/game3d/world3d.js`,
  `src/game3d/worldmarks3d.js`, `test/worldmarks.test.js`,
  `test/mundos-fidelidade.test.js`, `test/ckesalth-fase4b.test.js` — OK.

Verificação extra sem execução: `diff` dos 3 arquivos alterados contra a
`main` (via API Contents) confirma que só as seções de Ckesalth mudaram;
os testes que pinam outros mundos (`worldmarks.test.js`,
`mundos-fidelidade.test.js`, `district-dressing.test.js`,
`world-identity-t71.test.js`) foram lidos e os pins conflitantes foram
respeitados (ver §2 — groundTint, lavapatch, mesas).

## 7. O que NÃO foi confirmado / pendente

- `npm test` (ver §6) e **teste cego ≥80%** (sem HUD, ler "deserto com
  refinaria e lagoas de óleo") — não rodado; **nenhuma captura ao vivo
  pós-mudanças**. Roteiro no §5.
- Posições dos heróis verificadas à mão contra TODAS as estruturas fixas
  de `layout3d.js` (teste de AABB), mas NÃO contra os 6 containers do
  Industrial (posições por rng) nem os 14 props espalhados (r 30–160 m,
  por rng) — só prováveis rodando o layout ou com captura ao vivo; se um
  nascer sobre um herói, ajustar a posição do herói ou a regra de
  espalhamento, **nunca remover o herói**.
- Pendente (posicionamento de gameplay, fora do escopo visual): spawns no
  Vilarejo/Refinaria, pontos de sniper na refinaria, terminais ZEX por
  setor; variação do trem do Zu por mundo (Fase 6); mecânica de areia
  movediça (UE5, Fase 7).
- O `resortwall` do dressing (3 segmentos de pedra) foi mantido — removê-lo
  muda `dressingCounts`/B1. Ele agora lê como "muro do resort em ruína"
  ao lado do edifício herói; se confundir o teste cego, o follow-up é
  renomeá-lo/reduzi-lo, nunca remover o herói.
- **Divergência de cânon resolvida no destrave da PR:** o `ringFinal`
  da P1.4/mundos-fidelidade citava "Vila Sombria" enquanto `sectorNames[1]`
  sempre foi "Vilarejo dos Beduínos" — o nome do fecho segue a âncora do
  README ("Vila Sombria", portão F44 R1); o setor é o Vilarejo.
