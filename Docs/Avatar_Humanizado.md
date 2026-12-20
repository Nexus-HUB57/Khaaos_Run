# Avatar humanizado — fim do robô Roblox

Veredito do Lucas (2026-12-15, G100 + desktop): avatar rastejando sem
leitura humana ("cadê ele rs"), "inteiramente robotizado, 100% Roblox,
horrível"; HUD em retrato congestionado à direita.

## Causa demonstrada (sonda, juntas em mundo)

Deitado, só o tronco girava horizontal: quadril fixo a 0,84 m, joelho a
0,42 m e pé a 0,13 m — pernas-pilar em pé atrás de um torso-caixa preto
(mochila gear quase-preta dominando as costas) com trim neon emissivo.
Agachado, quadril fixo e pé flutuando a 0,38 m. Postura trocava em snap
de um frame (procedural e GLB). No HUD, chips granada/gloo/kit/habilidade
dentro do painel da arma duplicavam os botões circulares e o cluster
cobria minimapa e painel.

## Correção

- Pelve articulada (grupo próprio): agachar desce quadril/pelve
  (0,84 → 0,58 m) com pé no chão; deitar deita o corpo inteiro — pelve
  baixa e gira, coxas estendem para trás rentes ao chão, canelas trailing
  com joelho empurrando em contrafase ao cotovelo, sombra alongada.
  DBNO idem. Cabeça erguida sobre os cotovelos, olhar na mira.
- Postura é transição por peso EWMA (entrar e sair), procedural e GLB;
  contrafase do rastejo vem da fase da passada (mesma gramática
  jogador/bots/rede, sem patinar).
- Materiais foscos: trim sem LED neon, mochila em tecido secundário.
- HUD em retrato: chips duplicados somem (contagem vira selo no botão
  circular), cluster acima do painel da arma, minimapa menor, faixa de
  stats fora do joystick.

Mesmos 124 meshes / 6.460 tris por operativo — humanização por pose e
material, não por geometria nova.

## Aprendizado (lei da melhora constante)

Postura nova sem mover a pelve é corpo quebrado na cintura: quem deita é
o corpo inteiro, e a leitura de costas (mochila/trim) decide o realismo
tanto quanto a frente. Snap de postura lê como robô mesmo com modelo bom.

## Mochila fora do corpo — correção 2026-12-20 (BUILD 42d2b3d)

Veredito do Lucas no G100: "mochila fora do corpo do jogador... parece uma
corrida e a mochila tá ganhando". Medido no rig real
(`animated-avatar-m-01`, bind: spine1 y=1,147/z=,035, spine2 y=1,291/z=,053,
head y=1,490): a casca da mochila de gear nascia em z=,340 — 29 cm atrás do
eixo do peito — com topo em 1,60 m, acima da cabeça; correndo, topo a
1,72 m. Três causas somadas:

1. Âncora no `spine1` com offset duplicado: o fit somava z +,09 sobre peças
   já autorais em z≈,21 dentro do grupo.
2. O bedroll Nv3 era um cilindro em pé (eixo Y, 30 cm) — o poste acima da
   cabeça no print. Agora é horizontal sobre a tampa.
3. A mochila cosmética de identidade usava a mesma âncora `spine1`.

Correção: gear e cosmética ancoram no peito (`spine2`, como o colete), sem
offset duplicado (gear pos y −,18/z −,03; cosmética compensada pelo delta
spine1→spine2 medido, preservando a posição de bind). Bind resultante:
casca y=1,13/z=,24, topo 1,42 m < cabeça 1,49 m; correndo, a casca fica na
altura do peito, atrás dele. Como mochila e colete agora vivem no mesmo
bone, a reconciliação gear×cosmético classifica a peça pelo nome
(`pack_*`), não pelo bone. Capacete (head) e colete (spine2) auditados na
mesma régua: sem offset duplicado. Guarda de regressão:
`game-runtime/test/mochila-corrida.test.js` (rig nas medidas reais do bind
+ ciclo de corrida amostrado; vermelho antes, verde depois).

Aprendizado: calibração provada só em bind pose não prova gear em movimento
— peça ancorada longe do eixo vira pêndulo no clip, e cilindro sem rotação
é poste, não rolo. Gear se prova no ciclo de corrida, com envelope
atrás do peito e abaixo da cabeça em todos os quadros.
