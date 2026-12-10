# Reteste 08-12 — Achado 1: letalidade dos bots no spawn

Diagnóstico do reteste ao vivo de 2026-12-08 (20:18–20:36, 10 partidas,
gcodegames.top, celular do Lucas): o jogador morre em 8–27 s em campo
aberto, dentro da zona segura, nocauteado por bots (0 abates, #2 em todas
as 10 partidas).

## Causa confirmada (com evidência de código)

**Trem (CIGKV).** O escudo de pouso `zuShieldT` (15 s) é concedido no
desembarque; o jogador (vagão 0) desembarca aos 16 s de trem, então o
escudo expira aos 31 s — exatamente `COMBAT_UNLOCK_MS` (16000 + 15000).
O jogador entra no combate com **zero proteção**. Os bots dos vagões
tardios desembarcam até 61 s, cada um com 15 s de escudo fresco —
protegidos enquanto o jogador não está. Sonda (`/tmp/probe-spawn.mjs`,
seed `CIGKV-3D-01`, 12 bots): no desbloqueio, `shieldJogador=0.0s`,
12 bots a <85 m (`BOT_SIGHT_3D`), o mais próximo a **3,0 m**. TTK
medido no fluxo real da sim: jogador parado, nocaute em **15,5 s** e
eliminação em **22,5 s** após o desbloqueio; correndo para o centro,
nocaute em 22,4 s e eliminação em 29,4 s.

**Portal (Barburhen).** `combatLockedUntil` fica 0, sem escudo, sem
grace, combate livre desde o tick 0. Sonda: jogador parado, nocaute
**dentro dos primeiros 5 s**, eliminação em ~11 s; bot mais próximo a
18,3 m no início.

Relevante: `game-runtime/src/game3d/sim3d.js` — `BOT_COMBAT`,
`DROP_ENGAGEMENT`, `BOT_SIGHT_3D = 85`, `ZU_TRAIN.GRACE_S = 15`,
`COMBAT_UNLOCK_MS = 31000`, `wagonOfIndex`, `platformSlotPose`
(plataforma compacta 1,8 m × 2,4 m), `#stepBot`, `#damagePlayer`,
`#stepZuShields`, `#stepTrainProtocol`. O teste da #459
(`test/morte-25s-diagnostico.test.js`) pinava a letalidade por design —
esta PR muda o design e atualiza os testes que pinavam o contrato
antigo (ver abaixo).

## Correção

- **Escudo renovado no desbloqueio (trem):** no ramo de desbloqueio de
  `#stepTrainProtocol`, todos os atores desembarcados recebem
  `zuShieldT = 15 s` novamente — 15 s de abertura calma após o combate
  liberar (simétrico: bots também ficam protegidos).
- **Escudo + proteção no portal:** no `start()` em modo portal, jogador
  e bots nascem com `zuShieldT = 15 s` (paridade com o trem).
- **`SPAWN_PROTECTION` (30 s):** nos primeiros 30 s após o desbloqueio
  (ou do início, no portal), os bots erram ×1,5 e causam ×0,5 de dano
  contra o jogador HUMANO (`botTargetModifiers` no `#stepBot`). Não
  afeta bot-vs-bot nem o dano do ring.
- **Espelho no servidor** (`server/room3d.js`): mesma janela, em relógio
  de parede (`spawnProtectUntil`), nos mesmos dois pontos (desbloqueio
  do trem e início do portal).

## Medido após a correção (mesma seed, mesma sonda)

| caso | antes | depois |
|---|---|---|
| CIGKV trem, parado | nocaute 15,5 s / elim. 22,5 s | nocaute **33,5 s** / elim. **40,5 s** |
| CIGKV trem, correndo p/ o centro | nocaute 22,4 s / elim. 29,4 s | **sem nocaute em 180 s** |
| Barburhen portal, parado | nocaute <5 s / elim. ~11 s | nocaute **25,0 s** / elim. **32,1 s** |

Um jogador parado em campo aberto ainda morre (por design — 45 s de
abertura protegida: 15 s de escudo + 30 s de rampa); um jogador que se
move para uma cobertura sobrevive à janela inteira.

## Testes

- Novo: `test/reteste-08-12-spawn.test.js` (7 testes: renovação do
  escudo no desbloqueio, TTK parado no trem e no portal, decaimento da
  proteção, espelho room3d trem/portal).
- Atualizados ao novo contrato: `test/zu-train-protocol.test.js`
  (combate vale após a renovação do escudo expirar, ~46 s),
  `test/zu-wagons-safeshield.test.js` (escudo do bot renovado no
  desbloqueio, expira ~46 s), `test/hotfix-spawn-altimetro.test.js`
  (zera o escudo explicitamente para observar o dano de anel).
- Fixture `test/helpers/zuProtocolo.js`: `disembarcarSim` /
  `disembarcarSala` zeram o escudo renovado e a proteção de spawn (o
  contrato do fixture é "pós-protocolo SEM proteções transitórias") —
  inclusive no modo portal, onde o fixture era no-op mas o start agora
  concede escudo.
- Suíte completa: **1605 testes, 1592 aprovados, 0 falhas, 13 pulados**
  (`node --test test/*.test.js`, local).

## Pendente (não é desta PR)

- Reteste ao vivo no celular do Lucas após o merge: sobreviver além
  de 2 min jogando (mover-se, lootear, lutar), em CIGKV e Barburhen.
- A anomalia Khaaos (12 de dano fora das âncoras, 1º disparo aos 120 s
  após o desbloqueio), já pendente desde a #459, não foi investigada.
