# Tela circular — mapa no centro, botões ao redor

Veredito de Lucas, 2026-12-21 19:44 BRT (foto de referência no G100):
"Preciso desse tipo de tela no jogo e é assim que quero os botões ...
no lugar do tiro no meio eu quero o mapa ali e os botões em harmonia
ao redor num formato circular como na imagem ... conseguimos algo
assim e vamos mudar os desenhos do pulo e correr ... não ficaram
bons rs". Autorização reconfirmada às 19:47 BRT sobre a main
`d0a2a26`, incluindo testes e build de produção. Princípio da
referência absorvido; nenhum asset externo copiado — ícones e layout
são desenho próprio do KR.

## O que mudou

- **Mapa no centro do arranjo circular (toque):** o minimapa redondo
  sai do topo-direito e vira o centro do cluster do lado direito.
  Mapa e anel compartilham a mesma caixa CSS (`.touch-actions,
  .map-corner` com `--ring-size`), então centro do mapa = centro do
  anel por construção, em retrato e paisagem. O mapa segue tocável
  (abre o tático), redondo sem moldura quadrada, jogador fixo no
  centro e perímetros do #637 intactos.
- **7 essenciais em anel ao redor do mapa**, brancos 75%, cada um no
  seu `--ang` (0° = direita, sentido horário): Mira alvo −35°,
  Tiro fogo 40° (quadrante inferior-direito, maior, fogo aprovado
  mantido), Pulo 92°, Correr 142°, Postura 192°, Packbag 242°,
  1ª/3ª pessoa 292°. Posição por
  `translate(-50%,-50%) rotate(--ang) translate(--ring-r)
  rotate(---ang)` — ícone sempre em pé; o feedback de toque
  (`.pressed`) soma `scale(1.12)` na mesma fórmula.
- **Pulo e correr redesenhados:** personagem em salto (braços para
  cima, joelhos dobrados, arco do chão) e personagem em corrida
  (tronco inclinado, passada larga, linhas de velocidade), SVG
  original da mesma família. Sem depender de `^^^` / `>>>`, que
  Lucas reprovou. Rótulos SALTAR/CORRER mantidos.
- **Killfeed volta para o topo-direito** (antes descia sob o mapa);
  bússola, topbar, joystick à esquerda, vitais e painel da arma
  intactos. Sem botão Recolher (aviso contextual continua).
- **Desktop (pointer fino) não muda:** mapa no topo-direito, cluster
  touch oculto como antes.

## Geometria (provada em teste)

| formato | caixa do anel | raio | mapa | bottom |
| --- | --- | --- | --- | --- |
| paisagem ≤500px | 204px | 74px | 72px | 70px |
| retrato | 236px | 88px | 88px | 92px |
| toque genérico | 248px | 94px | 96px | 104px |

Guarda `game-runtime/test/tela-circular-mapa-botoes.test.js` (5
testes, vermelha antes): ângulos distintos e hierarquia do polegar,
caixa única mapa+anel, pulo/correr sem `^^^`/`>>>`, e geometria
800×360 / 390×844 — botões dentro da caixa, sem sobreposição entre
si, sem cobrir o mapa central (folga ≥4px), anel abaixo da topbar,
com respiro sobre o painel da arma e longe do joystick e do centro
da mira. Contratos substituídos atualizados sem enfraquecer:
`fps-strafe-icones-pulo`, `hud-organizado`, `mapa-perimetros`,
`icones-resgate` (grid 3×2, `>>>`/`^^^` e mapa no topo eram o
desenho anterior ao veredito).

## Não provado ainda

Merge é do Lucas. Reteste no G100 só após merge + deploy success +
BUILD novo no F3: retrato e paisagem — mapa legível no centro,
botões ao redor sem cobrir a mira, tiro/mira/pulo/correr/postura/
Packbag/vista ao alcance do polegar, killfeed no topo, FPS Low
mantido. Paralelas #639/#640 sobre a mesma main: rechecar a
seguinte após cada merge.
