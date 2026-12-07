# Diagnóstico — morte em ~25 s no Khaaos Run (CIGKV)

**Veredito: artefato do ambiente de teste, não bug do jogo. Nenhuma
correção de gameplay foi feita nesta PR — corrigir o jogo para o artefato
(nerfar bots, o ring ou o relógio) quebraria o equilíbrio para o jogador
real. O que esta PR faz: documentar o diagnóstico com evidências e
instrumentar a tela de eliminação para nomear o assassino, para que
retestes futuros não precisem do console.**

## O sintoma

Retestes ao vivo no navegador de automação (celular do Lucas, 2026-12-07
18:58–19:06 e 22:34–22:39 UTC): o jogador morre com o cronômetro congelado
em 09:35 (25 s de partida), VL 0, posição #2, 0 abates, vencedor ZHEERS-11
— resultado idêntico nas 3 partidas. O ponto de surgimento fica DENTRO do
círculo verde do minimapa e o banner mostra "DENTRO DA ZONA SEGURA"
(fix da #458 confirmado). Conclusão apressada: "o ring mata dentro da
zona segura".

## Evidência 1 — o jogador real não morre em 25 s

O próprio Lucas jogou no celular dele:

- sobreviveu **2 minutos** e morreu atingido por **outro jogador** — não
  pelo ring, não em 25 s;
- em outras partidas ficou **5 minutos dentro do ring**, viu o anel, e
  entrou em galpões depois de destruir a porta com tiros.

Ou seja: o jogo é jogável e a morte em 25 s não é universal. O que muda
entre o Lucas e a automação: ele se move, usa cobertura e portas; a
automação anda devagar em campo aberto (ou fica parada) num navegador
lento.

## Evidência 2 — o "25 s" é o relógio do jogo, não o tempo real

O relógio da partida anda mais devagar que o tempo real no navegador de
automação (observado: 60 s reais ≈ 25 s de jogo). Causa, em código:

- `splitFrameDt` limita o dt da simulação a `SIM_DT_CAP_S = 0,1 s`
  (`game-runtime/src/game3d/perf3d.js:157-162`);
- o laço executa no máximo 5 passos fixos de `SIM_DT = 1/30 s` por frame
  (`game-runtime/src/game3d/main3d.js:2661-2666` — `guard++ < 5`);
- a 4 FPS (leituras de 2–4 FPS na queda livre), cada frame real de 0,25 s
  avança no máximo 0,1 s de jogo: o relógio anda a ~0,4× do tempo real.

A conta da morte: o cronômetro só corre após o desbloqueio de combate
(`sim3d.js:1179` — `if (!this.#combatLocked()) this.time -= dt`), que
acontece aos 31 s de trem (`COMBAT_UNLOCK_MS = 31000`,
`zuTrain.js:64`). Morte no cronômetro 09:35 = 25 s de jogo após o
desbloqueio = ~60 s reais após o desbloqueio; o desbloqueio em si leva
~74 s reais para chegar (31 s de jogo a 0,4×). Total: **~134 s reais
≈ 2,2 minutos reais** — a mesma ordem de grandeza dos 2 minutos do
Lucas. A "morte em 25 s" é a morte em ~2 minutos reais, lida num
relógio lento.

## Evidência 3 — o dano do ring não pode ser o assassino

O banner "DENTRO DA ZONA SEGURA" e o dano do ring leem o **mesmo estado**:

- banner: `Math.hypot(pl.x - sim.ring.x, pl.z - sim.ring.z) >
  sim.ring.radius` (`main3d.js:1110-1114`);
- dano: `dist2d(p.x, p.z, this.ring.x, this.ring.z) > this.ring.radius`
  (`sim3d.js:1212`), com `dps` da fase 0 do CIGKV = 1,0
  (`safeZone.js` — `Calibração Inicial`, 170→131,6 m em 120 s).

Se o banner diz "dentro", a checagem de dano é falsa — o ring não aplica
dano. E mesmo fora do anel, 1 dps não mata 100 VL em 25 s. A sim offline
sem bots confirma: jogador parado 60 s, vida 100, zero dano de anel e
nenhum evento `ringOutside` (teste `Hotfix spawn: doorJump em
CIGKV-3D-01…`, `game-runtime/test/hotfix-spawn-altimetro.test.js`, já no
repo).

## Evidência 4 — o mecanismo do assassino: tiro de bot contra jogador parado

Tudo no combate é determinístico pela seed `CIGKV-3D-01` — por isso o
mesmo vencedor (ZHEERS-11) e o mesmo cronômetro nas 3 partidas; não há
roteiro de morte, há determinismo:

- bots nascem num anel de 60–144 m do centro
  (`layout3d.js:121-125` — `r = 60 + (i % 4) * 28`), todos dentro do
  ring e ao redor do jogador, que pousa a 99–152 m;
- visão da IA: 85 m (`sim3d.js:40` — `BOT_SIGHT_3D`), alvo = ator vivo
  mais próximo com linha de visão (`sim3d.js:1565-1585`); em `engage`
  o bot atira após reação de 0,38–0,8 s, em rajadas de 2–5 tiros
  (`BOT_COMBAT`, `sim3d.js:227-240`);
- armas dos bots: g19/mp5/m4 (`sim3d.js:745`); dano do bot = 0,55× o
  dano da arma (`BOT_COMBAT.dmgScaleClose`): M4 = 31 × 0,55 ≈ 17 por
  acerto, ×1,75 na cabeça;
- o jogador nasce com 100 VL e 35 de armadura (`sim3d.js:719`); a
  armadura absorve 60% do dano de tiro (`sim3d.js:2249`) — ~8 acertos
  de M4 derrubam; nocaute + sangramento DBNO de 7 s
  (`sim3d.js:163-166`, `knockActor`) = eliminação ~15–25 s de jogo
  após o primeiro contato.

Jogador parado em campo aberto, sem cobertura, é alvo fácil: o teste
novo desta PR (`game-runtime/test/morte-25s-diagnostico.test.js`)
ancora o mecanismo — bot a 10 m com linha de visão elimina o jogador
parado dentro da zona segura, com `eliminated.by` = id do bot e **zero**
eventos de dano de ring.

O feed "RING ✕ ZHEERS-xx" das 13→1 mortes em 30 s era rotulagem
errada, já corrigida na #458: `botKill` agora carrega autor e `kind`
(`main3d.js:2164-2177`) — os bots morriam uns para os outros, não para
o ring.

## Evidência 5 — hipótese do tempo real misturado, refutada

O dt real (`perfDt`) só alimenta telemetria/DRS/auto-tier
(`main3d.js:385-396`, `main3d.js:2653`); a simulação só recebe
`SIM_DT` fixo (`main3d.js:2661`). Nenhum caminho de dano mistura tempo
real e tempo de jogo. O único efeito do tempo real é o relógio lento
(evidência 2), que estica o tempo real — não o dano.

## O que esta PR muda (instrumentação, não gameplay)

A tela de eliminação escondia QUEM matou o jogador: o evento
`eliminated` já carrega `by` (id do autor, `sim3d.js:2274` —
`lastHitBy` é gravado por `knockActor`, `sim3d.js:192`), mas
`enterSpectate` ignorava o campo (`main3d.js:1214-1229`). Por isso
nenhum reteste conseguiu nomear o assassino.

- `main3d.js` — `enterSpectate` agora mostra
  "Você foi eliminado por ZHEERS-11 — posição #2" (resolve o id para o
  nome via `this.sim.bots`, com fallback para o id cru); o feed de
  `NOCAUTEADO` também nomeia o atacante (`e.by`).
- `game-runtime/test/morte-25s-diagnostico.test.js` — 3 testes novos
  (mecanismo bot-vs-parado, atribuição do assassino no HUD por
  asserção de fonte, e os limites do relógio lento pinados).

## O que NÃO foi corrigido — e por quê

- Dano do ring, spawn, relógio e dificuldade dos bots: sem causa
  confirmada em código; "corrigir" seria calibrar o jogo para o
  artefato do navegador de automação.
- A anomalia Khaaos (12 dps fora das âncoras, 1º disparo aos 120 s
  após o desbloqueio — `scenarios.js:30-33`) NÃO foi investigada aqui:
  é um candidato para mortes ~2 min de jogo, mas o Lucas sobreviveu
  5 min dentro do ring — follow-up, não bloqueador.

## Como provar ao vivo (após o merge)

1. Jogar no celular: ficar 60 s parado dentro do ring deve mostrar
   VL 100, sem dano — o ring não mata quem está dentro.
2. Ao morrer, a tela mostra "eliminado por ZHEERS-XX" — o assassino
   passa a ser visível sem abrir o console.
3. Comparar o cronômetro do jogo com o relógio do celular: com FPS
   baixo o cronômetro anda mais devagar — medir mortes em tempo real,
   não em tempo de jogo.

## Gap real apontado pelo Lucas (fora deste hotfix)

O cenário continua amador, sem as características das referências.
Isso é o trabalho de fidelidade das PRs #450 (Barburhen), #452
(Ckesalth) e #454 (Trem do Zu) — não deste hotfix.
