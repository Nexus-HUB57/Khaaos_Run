# Hotfix — spawn fora da zona segura, altímetro 000 e tela branca

Reteste ao vivo no celular do Lucas, 2026-12-07 18:58–19:06 (4 partidas CIGKV,
1 Priadus, 1 Arukheea). O jogo mergeado não era jogável por mais de ~30 s.
Base: `main` em `bee182c0` (merge da PR #457).

> **O que NÃO se confirmou — ler primeiro.** A morte em 25–33 s por dano de
> anel **não se reproduz na sim atual** para a seed ao vivo (`CIGKV-3D-01`):
> o salto de porta pousa a 99–152 m do centro, **dentro** do anel inicial de
> 170 m, e o Pulso Khaaos só corre após o desbloqueio de combate (item 1).
> Este hotfix corrige duas mentiras do HUD que faziam o sintoma ler como
> "todo mundo morre pelo ring", corrige o altímetro e a tela branca (causas
> confirmadas em código), e **instrumenta** o primeiro dano de anel para
> fechar o diagnóstico ao vivo — sem inventar causa. A hipótese mais
> provável para a morte ao vivo é um **build defasado no gcodegames.top**
> (o deploy de staging falhou 48× entre 20:34 e 01:58 e o cliente não carrega
> marcador de versão), ou a atribuição de tempo da sessão ao vivo. O reteste
> após este merge precisa do console aberto para capturar o `ringOutside`.

## 1. "Nasce fora da zona segura" e morte em 25–33 s — NÃO reproduzido em main atual

### Evidência de código (sim offline é a autoridade — `main3d.js` cria
`KhaaosSim3D` local, seed `CIGKV-3D-01`; o modo online exige login e não foi
usado no reteste)

- **Pouso:** `zuTrain.js` — a rota do trem para a seed é P0 (-81.7, 24.2) →
  P1 spawn (0, 150). O salto de porta (`doorJump`, `sim3d.js`) aos 8–16 s
  pousa a **99–152 m do centro**. O clamp da PR #451 (`safeJumpPose` ≤155 m)
  está em vigor. O anel inicial de CIGKV é **170 m** (`safeZone.js`, Fase 61:
  fases 1000→700→450→220→60 m projetadas na arena [42, 170], fase 0 de
  170 → 131,6 m em 120 s de combate; DPS 1/2/5/10/20).
- **Tempo:** `zoneElapsed` só avança com o combate desbloqueado
  (`trainT >= 31 s`); o centro do anel em CIGKV fica em (0,0) (sem
  `ringFinal`). O pouso é seguro até ~55 s de combate (o raio só chega a
  ~150 m com `zoneElapsed` ≈ 60 s). O Pulso Khaaos dispara aos 120 s de
  combate (~151 s após o início da partida), não aos 25–33 s.
- **Outros drenos descartados:** fome/sede só tiram vida após ~9–12 min;
  o custo de vida do QTE tem piso de 10 e nunca mata; **bots não tomam dano
  de anel na sim offline** (a única chamada de dano de anel é a do jogador).
- **Teste novo** (`test/hotfix-spawn-altimetro.test.js`): salto de porta em
  `CIGKV-3D-01`, parado 60 s, sem bots — jogador vivo, vida 100, nenhum
  evento `ringOutside`. A morte de 25–33 s não acontece nesta sim.

### Duas mentiras do HUD que fabricavam o sintoma — CORRIGIDO

1. **O banner mentia** (`main3d.js`, `updateTrainHud`): durante o escudo de
   pouso, o texto era incondicionalmente
   `ESCUDO ZU Ns // ADENTRE A ZONA SEGURA` — mesmo com o jogador **dentro**
   do anel. Quem pousava dentro lia que estava fora.
   **Correção:** o aviso agora só aparece quando o jogador está de fato
   fora do anel (distância ao centro > raio, modo offline); dentro do anel
   o texto é `ESCUDO ZU Ns // DENTRO DA ZONA SEGURA`. No modo online o
   texto atual é mantido (a view não carrega posição/anel).
2. **O feed mentia** (`main3d.js` + `sim3d.js`): o handler de `botKill`
   rotulava **toda** morte de bot como `RING`
   (`e.kind === 'quantum' ? 'ANOMALIA' : 'RING'`), e `sim3d.js` emitia
   `botKill` **sem `kind` nem autor** — abate bot-vs-bot lia como morte pelo
   anel. O mesmo valia para `botKnockFeed`: o autor vinha como id e era
   comparado com `'player'`, o que nunca batia.
   **Correção:** `sim3d.js` emite `botKill`/`botKnockFeed` com `kind` e `by`
   (nome do autor — `'VOCÊ'` para o jogador, `null` quando é o mundo); o
   HUD mostra o autor quando há, senão a fonte pelo `kind`. O ternário
   `e.kind === 'quantum' ? 'ANOMALIA' : 'RING'` é preservado literalmente
   (pinado por `tests/official/world-killer-parity.test.ts`).
   **Limitação restante:** morte por sangramento (DBNO, `kind: 'bleedout'`,
   sem autor) ainda cai no rótulo `RING` — o rótulo canônico
   (`shared/worldKillers.ts`) não é importável no cliente sem mudar o
   bundle; fica para a próxima passada.

### Instrumentação — para fechar o diagnóstico ao vivo

`sim3d.js` emite **`ringOutside`** (1ª ocorrência por partida) no primeiro
dano de anel, com pose real (`x`, `z`), distância ao centro, centro/raio/DPS
do anel, `trainT`, `zoneElapsed` e escudo restante. `main3d.js` registra
`console.warn('[Khaaos] ringOutside', e)`. **Reteste ao vivo: abrir o
console do navegador antes da partida.** Se o evento aparecer com
`dist > ringR` nos primeiros 30 s, o pouso real está fora do anel e o
diagnóstico fecha com a pose exata; se não aparecer e o jogador morrer do
mesmo jeito, o build ao vivo não é o da `main` atual.

## 2. Altímetro travado em "000 m" — causa CONFIRMADA, corrigido

**Causa:** o salto do trem é um pulo de **5,5 m** (`JUMP_HEIGHT = 5.5`,
`sim3d.js` `doorJump`), mas o HUD lia a escala do airdrop de **140 m**
(`DROP_START_Y = 140`, `hud3d.js`) e rotulava tudo como "QUEDA LIVRE" /
"PARAQUEDAS". No ar o valor mal saía de 006→000 (a queda dura ~0,8 s) e,
após o pouso, o else-branch escrevia `"QUEDA LIVRE"` junto com `000` —
o texto congelava em `QUEDA LIVRE 000 m`. A sim está certa (a descida
006→001 já era pinada pelo teste da Fase 2.3); o HUD é que mentia.

**Correção (`hud3d.js`):** a fase, o rótulo e a escala seguem o tipo de queda.
A altitude de início (fixada na 1ª leitura da queda — o mesmo `chute`
serve ao salto do trem e ao paraquedas do airdrop) distingue o salto do
trem (`chute` com início ≤10 m → **"SALTO DO TREM"**, escala 6 m) do
airdrop (`sky` → "QUEDA LIVRE", `parachute` → "PARAQUEDAS", escala 140 m).
Em solo o HUD mostra `000` e a fase **"EM SOLO"**.

**Não feito de propósito:** um salto real de 140 m do trem não é hotfix —
o drift horizontal (`DROP_SPEED_MULT` 2.6) derrotaria o clamp de pouso
seguro da PR #451.

## 3. Tela quase toda branca ao andar para o norte — causa PLAUSÍVEL com evidência, corrigido

**Causa:** a holowall da vitrine da PR #451 estava em **(-2, 3.5, 86)** —
no centro exato do corredor spawn (0,150) → centro do mapa. É um plano
emissivo ciano de 12×7 m, opacidade 0.55, DoubleSide, **sem collider**
("sem colliders, como todo marco deste arquivo"). Andando para o norte o
jogador e a câmera TPS atravessam o plano — a tela lava de ciano-branco.
O anel (-25, 76) e as casas (-39/-25/-11, 94–96) já estavam fora do caminho.
Descartados: vinheta de dano (é vermelha, `rgba(190,20,30,.55)`) e névoa
(`FogExp2` 0.0026 — leve, não é whiteout a 60–100 m).

**Correção (`worldmarks3d.js`):** holowall movida para **(-16, 3.5, 84)** —
ao lado da rua, ainda de frente para o spawn, a ~68 m dele (≤100 m, névoa
~3%, dentro do frustum inicial). A borda mais próxima fica a ~10 m do
corredor de marcha. Nenhum marco saiu do cenário; o anel distante e a
vitrine continuam intactos.

## 4. Não mexido (estava bom no reteste)

Sem tela preta após o salto; 1ª pessoa em Priadus não preta; banner
NOCAUTEADO; FPS 37–57 em CIGKV, 35–56 em Priadus, 40–45 em Arukheea.

## Arquivos

- `game-runtime/src/game3d/hud3d.js` — altímetro por tipo de queda + "EM SOLO"
- `game-runtime/src/game3d/main3d.js` — banner do escudo por posição real;
  killfeed por autor/kind; `ringOutside` no console
- `game-runtime/src/game3d/sim3d.js` — evento `ringOutside`; `botKill` /
  `botKnockFeed` com `kind` + `by`
- `game-runtime/src/game3d/worldmarks3d.js` — holowall (-2, 86) → (-16, 84)
- `game-runtime/test/hotfix-spawn-altimetro.test.js` — 4 testes novos
- `game-runtime/test/hud3d.test.js` — salto do trem lê "SALTO DO TREM";
  escala 50% a 3 m; "EM SOLO" após o pouso
- `game-runtime/test/fase2-3-cigkv-vitrine.test.js` — ponto de folga da
  holowall acompanha a mudança

## Testes

- `node --check` OK nos 4 módulos e nos 3 arquivos de teste.
- **`npm test` em `game-runtime/` NÃO foi executado nesta sessão**: a
  tentativa de checkout do repositório foi barrada por uma verificação de
  risco de execução do ambiente (não executar/clonar/testar o conteúdo do
  repo localmente). O veredito depende do **CI** desta PR. Os testes novos
  seguem os padrões já existentes (sim real, `buildScene`, paridade por
  leitura de fonte) e os testes pinados foram atualizados junto.
- **Reteste ao vivo após o merge** (celular do Lucas, com o console aberto):
  1. pousar em CIGKV e ficar parado — esperar `DENTRO DA ZONA SEGURA` no
     escudo e vida 100 após 60 s; 2. altímetro lendo `SALTO DO TREM` com a
     barra subindo durante o salto e `EM SOLO` após o pouso; 3. andar para
     o norte até o centro — sem tela branca, holowall visível à esquerda da
     rua; 4. capturar o `ringOutside` no console caso haja dano de anel.
