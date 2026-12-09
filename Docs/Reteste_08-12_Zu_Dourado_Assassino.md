# Reteste 08-12 — Achado 3: figura dourada no Zu + assassino não nomeado

Diagnóstico do reteste ao vivo de 2026-12-08 (20:18–20:36, 10 partidas):
dentro do Zu apareceu em 3 partidas uma figura de cabeça ESFÉRICA
DOURADA e corpo verde (vista por trás, sem viseira escura); e o jogo
NUNCA nomeou o assassino na tela de eliminação, apesar da #459
(mergeada) prometer "Você foi eliminado por ZHEERS-XX".

## 3a. Figura dourada — causa CONFIRMADA (quarto caminho de cabeça)

A #460 cobriu três caminhos de cabeça: a cabeça canônica
(`heads3d.js`), o proxy LOD (`lod3d.js`) e o corpo GLB. Mas o
**passageiro sentado do Zu** é um quarto caminho, em
`src/game3d/trainRide3d.js`:

- A cabeça é uma esfera instanciada (`SphereGeometry(.15, 10, 8)`,
  `put('head', W, geo.head, OPERATIVE)`) com o material `OPERATIVE`
  (`mat(0x8f97a3, { metal: .82, rough: .34 })`) e `instanceColor` de
  pele (tons quentes `0xd9a06b, 0x8a5a3b, 0xe8b98a`).
- Pele quente sobre base metálica, sob o sol forte do vagão, lê como
  **esfera dourada**; o torso recebe a cor do colete (verde em alguns
  operativos → "corpo verde"). As matrizes da cabeça são reescritas
  por frame (`seatAnatomyPose`, `src/shared/zuRideFx.js`).
- Os antebraços/mãos do MESMO passageiro já usavam `PEOPLE`
  (`metal .02, rough .75`) — pele fosca correta.

**Correção:** a cabeça passa para `PEOPLE` (pele fosca) e ganha uma
**calota de capacete escura** (`DARK`, `SphereGeometry(.165, ...)`
meia-esfera, mesma matriz da cabeça por frame — o elemento de leitura
do capacete, mesma gramática da #460). +1 draw call (coletor
instanciado `helmet`, 10 instâncias); o teste de contagens exatas de
instâncias (`test/train-ride-vehicles.test.js`) foi atualizado.

**Nota de rebase:** a #462 (aberta, outro agente) reescreve este mesmo
arquivo (bancos corridos, passageiros em todos os vagões) e **mantém**
o material `OPERATIVE` na cabeça — ao rebasar, aplicar `PEOPLE` +
capacete na linha nova dela. A mudança aqui é mínima (material + um
coletor) para o rebase ser trivial.

## 3b. Assassino não nomeado — NÃO confirmado como bug de código

O caminho está correto na main atual e foi verificado:

- `sim3d.js` `#finalizeDeath` emite `eliminated` com `by: a.lastHitBy`
  (gravado por `knockActor` via `ownerId`) e `placement`.
- `main3d.js` `enterSpectate` lê `e.by`, resolve o nome via `#killerName`
  (`sim.bots`) e alimenta o feed; o `case 'eliminated'` processa os
  eventos em ordem com guarda (`if (this.ended || this.spectating)
  return`), então o primeiro evento vence.
- O caminho online (`server/room3d.js`) também emite `eliminated` com `by`.

Hipóteses restantes (não verificáveis por código): **build defasado**
servido pelo gcodegames.top (a #453 corrigiu CSS que escondia o
`.feed-panel` em telas de toque — um build pré-#453 esconderia o feed
no celular) ou feed oculto/rolado no celular. Não foi inventada
correção para build defasado.

**Correção de robustez (esta PR):** havia um SEGUNDO emit
`eliminated` no fim de `step()` (`sim3d.js`, sem `by` e sem
`placement`, disparado no mesmo step logo após `#finalizeDeath` — que
não seta `this.over`): uma corrida latente caso o primeiro evento seja
perdido ou processado fora de ordem. Agora ele carrega o mesmo payload
(`by` + `placement`). E a **barra do espectador passa a nomear o
assassino** (`hud3d.js` `showSpectator({ ..., killer })`, novo elemento
`#specKiller` em `index.html`): antes o assassino vivia SÓ no feed.

## Testes

- Novo: `test/reteste-08-12-zu-dourado.test.js` (4 testes: cabeça
  fosca — metalness ≤0,05; capacete escuro presente com 10 instâncias;
  TODOS os emits `eliminated` carregam `by` + `placement`; barra do
  espectador nomeia o assassino).
- Atualizado: `test/train-ride-vehicles.test.js` (contagem exata de
  instâncias inclui o coletor do capacete).
- Suíte completa: **1605 testes, 1592 aprovados, 0 falhas, 13 pulados**
  (`node --test test/*.test.js`, local).

## Pendente (não é desta PR)

- Reteste ao vivo no celular do Lucas após o merge: confirmar que não
  há mais figura dourada no Zu e que a tela de eliminação nomeia o
  assassino. Se o assassino seguir sem nome ao vivo mesmo com o
  código correto, a causa é o build servido pelo site (fora do repo).
