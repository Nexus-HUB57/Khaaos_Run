# Fase 2.3 — CIGKV: fechar a vitrine

> Principal Dev PhD — Khaaos Run. Base: `main` = merge da PR #447
> (`3fce53e1`). Branch: `feat/fase2-3-cigkv-vitrine-fechada`.
> Não reverte a PR #446 (dia claro com poças e lama, opção A do Lucas).
> Não duplica a PR #449 (Fase 3, outro chat: tela preta instrumentada,
> NOCAUTEADO, SEM MUNIÇÃO) nem a PR #443 (lazy-load GLTFLoader).

## Diagnóstico (com evidência de código e reprodução empírica)

### 1. Vitrine invisível — causa CONFIRMADA (distância + névoa + direção)

A auditoria Fase 2.2 (PR #448, gap 1) já dizia: o CIGKV é o mundo mais
fiel no papel (9/9 itens em código) e o mais invisível no jogo. A
reprodução quantifica o porquê — simulação pura de `SeededRng` +
`ringSpot` (`worldmarks3d.js`, `RING_MIN = 205`, `RING_MAX = 340`),
200 seeds, spawn CIGKV `(0, 150)`, olhar inicial `-Z` (yaw 0):

| Marco | dist. média do spawn | em frustum | névoa média (`FogExp2` 0,0026) | tam. angular médio |
|---|---|---|---|---|
| Anel ciano (20 m) | 288 m (69–484) | 35% | 43% | 4,9° |
| Holowall (12×7 m) | 294 m | 37% | 44% | 2,8° |
| Casa de oficial (5 m) | ~300 m | ~40% | ~45% | 1,2° |
| Rua/poças (plano, y ≈ 0,1) | 283 m | 36% | 42% | ângulo rasante ≈ 0,3° |

Os marcos EXISTEM e estão instanciados (o culling da Fase 2.1 foi
descartado como causa: `propagateNoCull` cobre o grupo; o anel está em
pé, `rotation.x = 0`, centro a y = 10; a holowall está a 0,55 de
opacidade). O problema é geometria de visão: a 290 m, uma casa de 5 m
tem ~1° na tela, lavada por ~45% de névoa, e em ~60% das seeds ela nem
cai no frustum do olhar inicial — o jogador precisaria girar a câmera
e saber para onde olhar. A rua e as poças são discos planos no chão:
a 200 m+ o ângulo de visão é rasante e elas somem. A parede do anel
(`createRingWall`, translúcida, raio inicial 170 m) ainda vela os
marcos que estão atrás dela. Ex.: seed 555 — anel a 127 m do spawn mas
a 174° do olhar (atrás do jogador); casas a 169–277 m, todas fora do
frustum. **O teste cego falha por construção, não por bug de render.**

**Correção:** vitrine — segunda instância dos mesmos marcos, FIXA,
dentro da área jogável, no corredor livre estação→centro
(`worldmarks3d.js`, `marksCigkv`): anel-portal a 76 m do spawn,
holowall a 64 m, 3 casas pastéis a ~58 m, rua de terra com poças a
~59 m, todos de frente para o spawn, névoa <4%, tamanho angular
5–15°. Os marcos do anel NÃO saem (regra dura: marco nunca sai do
cenário para ganhar FPS) — a vitrine SOMA. Posições fixas (zero rng —
o anel mantém as posições determinísticas de antes); sem colliders,
como todo marco; materiais reutilizados (nenhuma textura nova).
Folga verificada em 200 seeds: nenhuma estrutura alta (h > 6 m)
invade a vitrine; o corredor estação→centro é livre de estruturas
(a única estrutura perto é uma barreira baixa a 17 m do anel).
A regra "marcos no anel r ≥ 190 m" foi REVISTA, não apagada: o anel
segue fora da área jogável e o teste (`worldmarks.test.js`) isenta só
a vitrine (`cigkv-vitrine-*`, exceção nomeada) — os demais mundos
seguem na regra antiga até ganharem suas vitrines.

### 2. Altímetro marca 000 durante a queda — causa NÃO confirmada

Relato do reteste (21:18–21:29): "marca 000 m também DURANTE a queda
livre, nunca mostra a descida". Reprodução com a sim real
(`KhaaosSim3D`, seed `CIGKV-3D-01`): o salto de porta mostra
`006 → 005 → 004 → 003 → 002 → 001` (PARAQUEDAS, ~1,3 s de queda de
5,5 m) e o airdrop legado mostra `140 → 122 → 075 → 040 → 031 → 022 →
013 → 004` (QUEDA LIVRE + PARAQUEDAS, ~8 s). A fórmula do HUD
(`hud3d.js:519`, `dropping = !!p.dropPhase && !p.onGround`) está
correta nos dois caminhos, e o comportamento já é pinado por testes
(`hud3d.test.js`: `079`/QUEDA LIVRE, `001`/PARAQUEDAS, `000` em solo
com `dropPhase` residual). **Nenhuma correção de código aplicada.**
Hipótese mais provável (não confirmada): a única queda do CIGKV é o
salto de porta de 5,5 m — a "descida" dura ~1 s e lê `005→001`, fácil
de ler como "000 durante a queda" num celular; a queda livre longa
(140 m, 8 s) só existe no caminho de airdrop legado, que o jogador do
CIGKV nunca percorre. Um teste novo pinou a sequência completa da
descida do salto (`fase2-3-cigkv-vitrine.test.js`) para a guarda da
#447 não voltar a corrigir demais. Se o reteste ao vivo reproduzir o
`000` durante uma queda longa, a causa está fora da sim offline
(build servida, modo online) — capturar o `dropPhase`/`y` do snapshot
nesse momento.

### 3. Morte aos ~2 min — DUAS causas confirmadas (não é o spawn, nem o centro, nem o encolhimento)

Relato: "o jogador surge FORA da zona segura e morre para o ring em
~1,5–2 min nas 5 partidas". Investigação (sim real, seed
`CIGKV-3D-01`, parado após o salto):

- **Spawn DENTRO do anel:** `(0, 150)` está a 150 m do centro; o raio
  inicial é 170 m. Descartado.
- **Centro do ring = centro do mapa:** CIGKV não tem `ringFinal`, logo
  sem deriva (`centerDrift` retorna null). Descartado.
- **O ring NÃO encolhe imediatamente:** a fase 0 segura 170 m por 120 s
  de combate (desbloqueio aos 31 s → até ~151 s após o matchStart).
  Descartado.
- **Causa A — salto de porta pousa FORA do anel (confirmada):** a rota
  do trem começa 150 m do spawn numa direção aleatória; o ponto de
  salto no meio da rota cai até 207,5 m do centro — fora do anel em
  **40% das seeds** (salto em 9 s) / 49% dos ângulos (salto em 8 s).
  Reprodução (seed-30, pouso a 185,7 m): dano de anel (`hurt`,
  kind `ring`, 1 dps) a partir de t = 25 s, quando o escudo de pouso
  de 15 s acaba — é o "Você está fora da zona segura" do rádio.
  O próprio fixture de teste (`zuProtocolo.js`) admite: "o salto é na
  borda do Ring — fora da zona segura". **Correção:** `safeJumpPose`
  (`shared/zuTrain.js`, SSOT — servidor e cliente usam a mesma função,
  paridade preservada) agora avança a pose ao longo da rota até o
  ponto mais próximo da origem, mantendo o MESMO offset lateral —
  corredor seguro, separação entre vagões e recibo de prevenção
  intactos; o pouso fica a ≤ 155 m do centro (anel 170 − margem 15)
  em 200 seeds × 10 vagões × 4 janelas. Os slots de desembarque da
  plataforma já nasciam dentro (≤ ~158,5 m).
- **Causa B — Pulso Khaaos mata aos ~2 min, sem dano de anel
  (confirmada, dominante):** com pouso DENTRO do anel (109,5 m do
  centro, seed `CIGKV-3D-01`), o jogador parado toma ZERO dano de
  anel e mesmo assim é nocauteado (`knocked`, kind `quantum`) aos
  130 s e eliminado aos 137 s. O timer da anomalia (`quantumTimer`)
  acumulava DURANTE a viagem de trem — o primeiro pulso disparava
  120 s após o matchStart (89 s após o desbloqueio) — enquanto o
  relógio do Ring é travado pelo combate (Task 53: "o Ring começa a
  contar APÓS o desbloqueio"). 12 dps fora das 4 âncoras (raio 28 m)
  derrubam em ~8 s; sem revive, o DBNO vira morte. O abrigo funciona:
  parado no pilão NEXUS `(0,0)`, o mesmo jogador sobrevive além de
  300 s com VL 100. O aviso do HUD dizia "pilões" sem dizer ONDE.
  **Correções:** (i) o Pulso só corre com o combate liberado
  (`sim3d.js` + `server/room3d.js`, mesma condição do relógio do
  Ring — primeiro pulso agora aos ~151 s após o matchStart);
  (ii) o aviso do HUD nomeia o abrigo ("ABRIGUE-SE num pilão: NEXUS
  no centro, NORTE/LESTE/OESTE — fora deles o pulso drena 12/s").
  A morte "para o ring" do relato é, na evidência, morte pela
  ANOMALIA (o killfeed já a rotula `ANOMALIA`, não `RING`) — ou, nas
  seeds de pouso fora, a soma dos dois danos. Os números do pulso
  (120 s, 30 s, 12 dps, âncoras) NÃO mudaram — são cânone pinado.

### 4. Câmera TPS cola na cabeça / no poste do spawn — causa PARCIALMENTE confirmada

Relato: partida 3 cola na cabeça; partidas 4–5 colam no poste do
spawn. Verificado:

- **Mecanismo confirmado:** o raycast da TPS (`main3d.js`) puxa a
  câmera para `max(0,5, blocked.distance − 0,3)` ao atingir qualquer
  `BoxGeometry`/`CylinderGeometry` — qualquer objeto a menos de 0,8 m
  atrás do olho sentava a câmera a 0,5 m do olho, isto é, DENTRO da
  cabeça.
- **Buraco confirmado:** `createOperative` marca o corpo com
  `noCamBlock` (Fase 2.1), mas `attachWeapon` anexa a arma DEPOIS e
  não marcava — os meshes da arma (caixas/cilindros) entravam no
  raycast. Na plataforma lotada (100 operativos desembarcando), a
  arma de um bot colado atrás do jogador bloqueia a câmera.
- **Poste estático descartado:** raycast empírico na cena
  (`buildScene` + `ZuStation`): ZERO bloqueadores a <8 m do spawn e
  nos slots de desembarque — os postes/luminárias da estação têm
  `noCamBlock` em toda a malha (`station3d.js:183`). O "poste" do
  relato só pode ser dinâmico (arma de bot/operativo) — ou a própria
  arma do jogador ao olhar para cima.
- **Correção:** (i) `attachWeapon` marca todos os meshes da arma com
  `noCamBlock` (mesma gramática do corpo/trem); (ii) regra pura
  `cameraBlockDistance` (`cull3d.js`, testável): hits a <0,9 m do
  olho são ignorados e o recuo mínimo sobe de 0,5 m para 1,2 m —
  aplicada à TPS e à câmera de espectador (`main3d.js`).

## O que mudou (arquivos)

| Arquivo | Mudança |
|---|---|
| `src/game3d/worldmarks3d.js` | Vitrine do CIGKV (anel, holowall, 3 casas pastéis, rua, 4 lamas, 5 poças — fixos, ≤100 m do spawn); anel intacto |
| `src/shared/zuTrain.js` | `safeJumpPose` com clamp a ≤155 m do centro (`JUMP_SAFE_RADIUS_M`); corredor preservado |
| `src/game3d/sim3d.js` | Pulso Khaaos gated pelo desbloqueio de combate |
| `server/room3d.js` | Mesmo gate (paridade servidor↔cliente) |
| `src/game3d/entities3d.js` | `attachWeapon` marca a arma com `noCamBlock` |
| `src/game3d/cull3d.js` | `cameraBlockDistance` (regra pura de recuo) |
| `src/game3d/main3d.js` | TPS + espectador usam a regra; aviso do Pulso nomeia o abrigo |
| `test/fase2-3-cigkv-vitrine.test.js` | 13 testes novos (vitrine, salto, pulso, altímetro, câmera) |
| `test/worldmarks.test.js` | Regra r≥190 revista: vitrine é exceção nomeada |
| `Docs/Fase2_3_CIGKV_Vitrine_Fechada.md` | Este documento |

Não tocado: economia/dinheiro real, EOS/EAC, tela preta/NOCAUTEADO/
SEM MUNIÇÃO (PR #449), clima do CIGKV (dia claro mantido), lazy-load
GLTFLoader (PR #443).

## Nota de performance (adendo do Lucas)

- **Baseline ao vivo (reteste PR #447, celular do Lucas, 21:18–21:29,
  telemetria F3): FPS 23 na primeira leitura, 17–46 em pé, 2–4 na
  queda livre, Priadus 18–32, RES 55%, LOW adaptativo.** O fix
  `splitFrameDt` da PR #445 está **CONFIRMADO** (amostras abaixo de 10
  e acima de 10 coexistem — o piso artificial de 10 acabou). A queda
  livre a 2–4 FPS segue sem causa confirmada (não investigada aqui).
- **Objetos novos:** vitrine = +15 meshes (anel, holowall, 3 casas ×
  2, rua, 4 lamas, 5 poças), **zero texturas novas** (materiais
  reutilizados do anel), zero colliders, zero novos animadores (a
  holowall da vitrine compartilha o material/pulso da do anel).
  Impacto estimado: desprezível perto dos ~3.759 meshes da cena
  (~0,4%); nenhum marco saiu do cenário (regra dura cumprida).
- **Checagem automática de performance ainda não existe no CI:**
  não há teste de orçamento de draw calls/objetos nem gate de FPS —
  a contagem acima é manual. Próximo passo: um teste de teto de
  objetos por mundo (a propor, fora desta fase).
- Verificação ao vivo de cada fase deve registrar FPS/tempo de frame
  via painel GFX com F3 (PR #447) quando houver captura — ver
  "como provar ao vivo" abaixo.

## Testes

Comando canônico: `npm test` (`node --test test/*.test.js`) em
`game-runtime/`, checkout esparso da `main` + arquivos da branch.

- **Suíte completa — branch: 1.412 testes, 1.384 passaram, 15
  falharam. Baseline na mesma `main` sem as mudanças: 1.399 testes,
  1.371 passaram, 15 falharam. Sem regressão:** os 15 falhos são os
  mesmos 12 arquivos pré-existentes de ambiente (faltam arquivos fora
  de `game-runtime/`, ex. `Content/Avatars/avatar_catalog.json`).
  **13 testes novos, todos passando.**
- Suítes-alvo (`fase2-3-cigkv-vitrine`, `worldmarks`, `cull-t70`,
  `zu-train-protocol`, `zu-wagons-safeshield`, `zu-entry`, `hud3d`,
  `environmental-death`, `mundos-fidelidade`, `scenarios`,
  `world-identity-t71`, `realism-f41`, `avatar-weapon-rig`):
  **138/139** — o único falho é pré-existente
  ("o seletor usa os operativos canônicos…", também falho no baseline).
- `node --check` OK nos 8 módulos alterados. Sem `vite build` e sem
  captura ao vivo neste ambiente.

## Como provar ao vivo (checklist de captura — gcodegames.top)

1. **Vitrine (núcleo):** abrir o CIGKV, não girar a câmera no spawn —
   o anel-portal ciano, a holowall, as 3 casas pastéis e a rua com
   poças-espelho devem estar no primeiro quadro. Andar até o anel
   (76 m) e confirmar as cores pastéis de perto. **Teste cego:**
   screenshot sem HUD deve ler "vila militar" (não "campo de treino
   industrial").
2. **Salto:** saltar aos 8–10 s em 3 seeds — o pouso deve cair dentro
   do anel (sem "Você está fora da zona segura" antes dos 120 s).
3. **Pulso:** ficar fora das âncoras após o desbloqueio — o aviso
   deve nomear os pilões; o primeiro pulso só após ~2,5 min de
   partida. Abrigar-se no NEXUS e confirmar VL 100 após o pulso.
4. **Altímetro:** saltar e observar a descida `006→001`; se aparecer
   `000` durante uma queda longa, capturar `dropPhase`/`y` do snapshot.
5. **Câmera TPS:** no spawn lotado, girar a câmera com bots colados
   atrás — a câmera não pode colar na cabeça; encostar de costas numa
   parede — a câmera recua no mínimo 1,2 m, nunca 0,5 m.
6. **Performance:** registrar FPS/tempo de frame via painel GFX (F3)
   em pé e na queda, com RES/qualidade — comparar com o baseline
   acima (23 / 17–46 / 2–4).

## O que não foi confirmado

- Visibilidade real da vitrine em tela (só prova de código/frustum —
  a captura ao vivo é o passo seguinte).
- Altímetro `000` durante a queda livre (não reproduzido offline;
  hipótese: leitura do salto curto de 5,5 m).
- FPS 2–4 na queda livre (fora do escopo desta fase).
- Causa da tela preta após o salto (escopo da PR #449, não desta).
- Nenhum build UE5 executado.

## Próximo passo recomendado

Reteste ao vivo com o checklist acima (em especial o item 1 — teste
cego sem HUD) e, confirmado, replicar o padrão "vitrine" nos demais
mundos (auditoria Fase 2.2, gap 1) — Barburhen primeiro, como propõe
o plano da auditoria.
