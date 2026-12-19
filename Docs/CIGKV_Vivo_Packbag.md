# CIGKV vivo + HUD Packbag — especificação e aprendizado

Origem: veredito de Lucas no moto g(100), BUILD `530bc31` (2026-12-18
noite) — montanha, HUD clean, postura 900 ms e FPS Low **aprovados**;
apontamentos na sequência, com print:

1. "o terreno pode melhorar a textura e as marcas no solo não podem aparecer"
2. "fauna e flora ainda imperceptiva... fauna ausente... flora em algumas partes"
3. "O painel mais clean mas ainda com botões demais"

Desenho de Lucas para os botões: essenciais na tela — tiro, mira,
agachar/levantar/deitar, pular/escalar, recolher — e um botão da
**Packbag** que abre um painel na lateral por categoria:
**Armorypack** (armas e acessórios), **Safepack** (medicamentos) e
**Lifepack** (mantimentos, água etc.). "O Packbag é um pop-up que só
aparece quando acionado."

## Causas demonstradas

- **Grade no solo**: o canvas do chão do CIGKV (`groundCanvas`, tile de
  ~17,6 m) não era tileável — manchas/pedrinhas/capim cortados na borda
  do tile repetiam a emenda como linha em perspectiva. O tint por
  vértice do patch do vale (jitter freq .18, amp .12) ainda bandava a
  encosta na triangulação.
- **Flora imperceptível**: o capim vivia no corredor do desembarque;
  vale/mirante e setores nasciam pelados. Arbustos ~20 no Low fora dos
  distritos.
- **Fauna ausente**: por cânone o CIGKV só tem rato + gafanhoto, e eles
  estavam concentrados no corredor 55–205 m do desembarque — na
  montanha/setores não havia vida no quadro.
- **Botões demais**: 12 botões sempre visíveis ocupando a direita.

## Correção

- Solo tileável: toda primitiva perto da borda é replicada nas bordas
  opostas (`wrapDraw`); jitter de tint do CIGKV largo e suave
  (freq .05, amp .05), demais mundos no histórico.
- Flora: reserva dentro da **mesma contagem** de capim (zero triângulo
  novo, teto Low/FPS aprovados intactos) — moitas secas maiores nas
  rotas Sul/Leste do vale, anel do mirante e quatro setores, ancoradas
  no relevo. A reserva substitui tufos do fim do plantio aleatório com
  RNG próprio: consumir o RNG compartilhado deslocava todo o dressing
  seguinte e estourava draws por efeito colateral (470 > 450 no centro).
- Fauna: mesmas espécies/contagens (bind caça↔visual intacto), âncoras
  determinísticas nas rotas do vale e nos setores, por espécie (rato
  5 meshes na rota Sul, enxames de gafanhoto de 1 mesh nas demais) para
  caber no teto de draws das poses centro/proving-flank.
- HUD: 6 botões essenciais (Packbag, mira, postura, recolher, saltar,
  atirar); Packbag pop-up lateral fechada por padrão, categorias
  Armorypack/Safepack/Lifepack, fecha ao usar um item. Correr =
  joystick no limite (magnitude > .92) — nenhum comando some.

## Prova

- `game-runtime/test/cigkv-vivo-packbag.test.js`: solo tileável + tint
  suave, flora no vale/setores ancorada na encosta, fauna no
  vale/setores sem inventar espécie, HUD essencial + Packbag por
  categoria. Vermelho antes, verde depois.
- Reteste no G100 após merge+deploy, conferindo o BUILD no F3: solo sem
  grade do pouso à montanha, fauna reconhecida sem apontar, flora
  percebida em cada setor, tela com 6 botões e Packbag sob demanda,
  FPS Low mantido.

## Aprendizado

Presença no código não é presença no dedo: fauna/flora concentradas no
corredor do desembarque somem do resto do mundo 5×. Distribuição por
rota/setor dentro da mesma contagem resolve sem devolver o frame que a
montanha/HUD aprovaram. E canvas de chão que repete precisa nascer
tileável — emenda de tile em perspectiva lê como grade desenhada.

## Veredito BUILD 3724d26 (2026-12-18 22:35 BRT) — correções

Lucas retestou a #604 no G100: Packbag **legal** (mantida); três
apontamentos — "solo ainda marcado" (grade em retrato), "esquecemos o
botão de correr" e "o rastejar ainda está transformando o avatar em
fantasma". Causas demonstradas, distintas das da frente anterior:

- **Solo ainda marcado**: não era o canvas (tileável desde a #604) — era
  a gramática do setor Terminal no shader do chão por setor (#590):
  juntas de laje em grade reta de 6 m (`fract(krXZ/6)`, escurecendo
  20%). No centro/Terminal, em retrato, a grade dominava o quadro.
  Correção: trincas orgânicas por ridge de ruído, sem eixo reto —
  marca reta não entra no solo.
- **Botão de correr**: a #604 deixou sprint só no joystick no limite.
  `touch.sprint` já estava ligado no input da sim; faltava o botão.
  CORRER volta aos essenciais (7 botões; ATIRAR ancorado na coluna do
  polegar), joystick no limite continua correndo.
- **Avatar fantasma no rastejo**: `poseProne` do humanoide gira a raiz
  -1,22 rad (o corpo já deita: quadril ~0,95 m → ~0,32 m) e ainda
  descia o quadril -.55 m — dupla queda, quadril a ~0,14 m e tronco
  enterrado no terreno, só fragmentos acima do solo. Drop de
  assentamento de -.10 m: quadril deitado a ~0,29 m, como o procedural.

Prova: `game-runtime/test/veredito-3724-solo-correr-rastejo.test.js`
(vermelho antes, verde depois) + testes da Packbag/paisagem/chao-setor
atualizados para o novo veredito. Reteste no G100 após merge+deploy,
conferindo o BUILD no F3: solo do Terminal sem grade em retrato, botão
CORRER respondendo no dedo, Packbag abrindo/fechando, rastejo com o
corpo inteiro visível acima do solo, FPS Low mantido.
