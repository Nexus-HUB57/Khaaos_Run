# Mochila fantasma + primeira pessoa do além — correção end to end

Veredito Lucas, 2026-12-21 18:54 BRT (prints moto g100, Barburhen,
BUILD `d0a2a26`): "Mochila fantasma e primeira pessoa do além ... tá meio
mórbido os erros ... corrija end to end".

## Causas medidas

1. **Primeira pessoa órfã.** Os braços do rig FPS nasciam em
   (±0,20, −0,26, −0,40) girados para baixo; as mãos paravam em
   (±0,30, −0,77, −0,22). A arma flutuava em (0,17, −0,19, −0,80):
   mãos 58 cm abaixo e 58 cm atrás do grip, fora do quadro — a pistola
   lia como placa preta vertical sem mãos. O peitoral (cápsula r=0,20 em
   y=−0,54, cor primária do operativo) entrava no centro inferior como
   massas amarelas disformes. O sprint ainda girava braços e arma em
   separado, quebrando qualquer solda.
2. **Rastejo fantasma (reincidência pós-#638).** A câmera TPS deitado
   mantinha o offset lateral de ombro de 0,75 m: em retrato estreito o
   corpo alinhado ao eixo caía para a esquerda do quadro e o corpo
   escuro sumia contra o solo — só a mochila laranja lia. Pés/joelhos
   do procedural enterravam até −0,18 m no rastejo.

## Correção

- `fitFirstPersonWeapon(rig, weaponGroup, weaponId)` (entities3d):
  posição da arma deriva do grip soldado na mão direita
  (0,11, −0,235, −0,52 em espaço da câmera); mão esquerda vai ao ponto
  de apoio da arma (clamp de alcance z ≥ −0,96 p/ cano longo); segmentos
  ombro→cotovelo→mão remontados mirados nos alvos, cotovelo baixo/fora.
  Vale p/ toda arma (g19, mp5, m4, ar47, barrett, shotgun, lmg, pulse,
  sucata) e na troca de arma.
- Peitoral desce para a borda inferior do quadro (y=−0,74), sem massas
  no centro. Dedos/gatilho/respiração (`poseFirstPersonHands`) intactos.
- Sprint low-ready move o **rig inteiro** (giro+descida), nunca braços e
  arma em separado — a solda mão↔grip sobrevive ao sprint/ADS/mira.
- Câmera TPS deitado (`tpsProneCamera`): `shoulder` 0,32 (ADS 0,22) da
  fração do offset lateral, interpolado pela transição de postura —
  corpo centrado em retrato e paisagem; lift 1,05 m / dist 5,0 m vê o
  comprimento inteiro. Em pé/agachado intactos (shoulder 1).
- Pose deitada legível nos dois corpos: cotovelos abertos, pernas
  espalhadas, quadril acima do solo sem enterrar pés/joelhos
  (procedural hipY 0,42, joelho 0,10+0,42·crawl; GLB assentamento
  −0,03 m, braços ±0,34, coxas ±0,20). Mochila segue presa às costas
  (spine2) — corpo inteiro lê, mochila não fica órfã.

## Prova

- Guarda nova `game-runtime/test/mochila-fantasma-fps.test.js` (vermelha
  antes, verde depois): distância mão direita↔grip < 3,5 cm e mão
  esquerda↔apoio < 16 cm em toda arma; mãos no quadro em retrato e
  paisagem (FOV 68); peitoral só na borda inferior; corpo deitado
  centrado (|NDC x| < 0,38), largura > 0,95 m, nada abaixo de −0,13 m.
- Lote afetado local verde; build de produção verde sem "Circular chunk".
- Reteste no G100 após merge+deploy (BUILD novo no F3): deitado em
  Barburhen retrato/paisagem — corpo inteiro visível rastejando, mochila
  nas costas; 1ª pessoa em pé/agachado/deitado/correndo/mirando —
  pistola segurada pelas duas mãos, sem massas na borda; FPS Low mantido.
