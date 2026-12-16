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
