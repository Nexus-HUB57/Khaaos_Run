# Ícones dos botões + avisos do Ponto de Resgate (Lucas, 2026-12-20 noite)

## Decisão

Lucas jogando no G100: *"preciso de ícones tipo FreeFire nos botões — só o
de tiro com fogo que tá legal"* e *"hoje os botões estão infantilizados
rs... meio Roblox demais"*. E, sobre a retirada: *"quando fica só um
sobrevivente ou acaba o tempo do Rings e começa o cronômetro da retirada,
criar dois avisos — por cinco segundos em pop-up 'Vá até o Ponto de
Resgate' e 7 segundos depois 'O Ponto de Resgate está marcado com KR no
Mapa'"*.

## Ícones

- Família única de ícones **SVG originais** (silhueta cheia, leitura em
  1 segundo, espírito Free Fire sem copiar asset externo) para todos os
  essenciais e para a Packbag: mochila, mira, postura (3 silhuetas
  próprias — em pé/agachado/deitado), correr, pegar, saltar, recarregar,
  granada, gloo, habilidade, lanterna, kit, comer e beber.
- O **tiro de fogo aprovado fica exatamente como estava**.
- Tamanhos, posições, gramática de toque e inventário de comandos
  intactos — só o desenho muda. Zero imagem externa, custo ~0 no G100:
  o SVG escala pelo `font-size` do botão em cada breakpoint
  (retrato/paisagem).

## Avisos do Ponto de Resgate

- A mecânica já existia (extração por drones, 2026-12-18): gatilho por
  último sobrevivente ou fim do tempo dos Rings, janela de 150 s,
  cronômetro no topo e pátio marcado com **KR** no minimapa/mapa tático.
  Faltava anunciar a virada.
- Ao abrir a fase: pop-up central **"Vá até o Ponto de Resgate" por
  5 segundos**; **7 segundos depois** do fim do primeiro, segundo pop-up
  **"O Ponto de Resgate está marcado com KR no Mapa"** (também 5 s —
  duração espelhada do primeiro, ajustável por veredito do Lucas).
- Uma vez por partida, **sem bloquear toque, mira ou movimento**
  (`pointer-events: none`), valendo offline e online pela mesma fonte:
  a decisão pura `rescueAlertAt` em `extraction3d.js` lê o tempo
  decorrido do próprio estado da fase (`total − remaining`).
- O rótulo da fase no topo passa a ler **RESGATE** (vocabulário do
  Lucas), com nome do pátio e distância no desktop.

## Prova

- Guarda `game-runtime/test/icones-resgate.test.js` (vermelho antes,
  verde depois): nenhum emoji infantilizado nos botões, fogo mantido,
  SVG em cada botão, 3 silhuetas de postura, tempos exatos dos dois
  avisos e pop-up sem bloquear toque.
- Reteste no G100 após merge+deploy, BUILD novo no F3: botões legíveis
  em retrato e paisagem; sobreviver até a retirada (ou relógio zerar) e
  ver os dois pop-ups nos tempos; FPS Low mantido.
