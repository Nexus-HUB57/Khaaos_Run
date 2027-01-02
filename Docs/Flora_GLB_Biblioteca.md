# Flora GLB — biblioteca por mundo: herói + sub-bosque + solo + variantes + textura (ciclo 5)

Missão Lucas 2027-01-01 21:50 (12 h): aprimorar a flora end to end com
`.glb`, todas as árvores dos mundos, sem merge (Lucas), sem duplicar a
fila, estados separados.

## O que esta fatia entrega

- **Biblioteca**: 1 espécie-herói + 1 de sub-bosque + 1 de solo por mundo em
  `game-runtime/public/assets/models/flora-*.glb`, cadeia LOD0/1/2 num
  arquivo só (nodes `*_LOD<n>`, cena só com LOD0 — contrato de
  `extractGltfLods`), 1 material PBR alpha-MASK double-sided, atlas
  embutido (512² herói, 256² sub-bosque/solo: casca | massa foliar |
  cluster de folhas com alpha), origem no chão, Y-up, metros.
- **Gerador determinístico** `tools/flora/gerar_flora_glb.py` (Pillow,
  só offline): mesmo código → mesmos bytes; manifesto
  `flora-glb-manifest.json` com tier/bytes/tris/dims/sha256 das 15
  espécies.
- **Vitrine julgável** `?floraGlb=1` (`floraGlbPreview3d.js`): os 5
  trios herói+sub-bosque+solo em fileira perto do spawn, LOD por
  distância, trio do mundo atual no centro, + fileira de 6 variantes
  anti-clone do herói atrás (ciclo 4). Sem a flag, custo zero; GLB que
  falha não ganha substituto procedural.
- **Teste** `flora-glb-biblioteca.test.js`: manifesto × arquivos,
  orçamentos por tier, contrato LOD, origem, flag e ciclo de vida da
  vitrine.

## Ciclo 5 (2027-01-02 madrugada) — textura fina + cards dobrados

PR **empilhada sobre a #789** (ciclo 4, ainda não mergeada quando este
ciclo abriu): retarget p/ `main` após #788/#789 mergearem; não liberada
antes disso. Qualidade de textura/volume nas **15 espécies**, custo de
tris zero e biblioteca mais leve:

1. **Atlas em 3 camadas**: fundo escuro em manchas grandes (profundidade)
   + folhas médias menores/mais numerosas com nervura + folhas pequenas
   claras com destaque de ponta. A cobertura alpha real do ciclo 4 era
   **33–75%** (o comentário do gerador dizia ~78% — medido, era menos):
   copa vazada sumia no mip. Ciclo 5 mede **72–86%** em todas as
   espécies (coluna Alpha da tabela; campo `alpha_coverage` no
   manifesto, conferido no teste decodificando o PNG embutido).
2. **Casca com identidade**: fissuras mais nítidas, nós com anéis
   concêntricos, musgo em manchas (Barburhen/Priadus, não salpico),
   placas secas de fenda escura (Ckesalth), anéis horizontais mandando
   na palmeira (Arukheea); massa foliar interna mosqueada.
3. **Cards de copa dobrados na diagonal** com normais por triângulo
   (diagonal = vale, cantos +0,16·s): mesmo nº de tris (2/card,
   tris idênticos ao ciclo 4 nas 15 espécies), volume/sombreamento em
   vez de papelão plano. Vértices da diagonal duplicados custam bytes —
   pagos pelo item 4.
4. **PNG do atlas em paleta de 256 cores**: o alpha é binário (0/255),
   a máscara é preservada exata e o atlas corta ~60% dos bytes.
   Resultado medido: biblioteca **3.476.144 → 3.034.572 B (−441.572 B,
   −12,7%)**, todos os gates intactos (a moita do CIGKV é a mais
   apertada: 218.316/220.000 B).
5. **Folíolo degenerado corrigido**: o envelope `sin(π·min(1,t·1,1))`
   zerava no último par de folíolos da fronde — **554 tris degenerados**
   na biblioteca do ciclo 4 (palmeiras/samambaia/folhagem). Curva nova
   sem zero nas pontas: **0 degenerados**, normais unitárias, travado
   no teste.

Prova visual local (render LOD0 isolado antes→depois, mesma
câmera/escala, não é frame de jogo):
`prova-biblioteca-v6-ciclo5-textura.png` com o Lucas.

## Ciclo 4 (2027-01-02 madrugada) — variantes anti-clone + palmeira

PR **empilhada sobre a #788** (ciclo 3, ainda não mergeada quando este
ciclo abriu): retarget p/ `main` após o merge da #788; não liberada
antes disso. Duas entregas:

1. **Variantes anti-clone custo-zero**: `floraGlbVariant(seed)` pura e
   determinística (mulberry32, sem `Math.random`) → yaw, escala XZ
   0,86–1,14, escala Y 0,90–1,12, tint sutil por canal 0,92–1,06.
   A vitrine mostra o herói do mundo atual repetido 6× atrás da
   fileira principal, cada instância com seed próprio, geometria
   compartilhada e tint em material clonado. **Nenhum GLB novo,
   manifesto sem espécie nova (segue 15), download extra zero** —
   provado no teste contando chamadas de load (15 modelos únicos p/
   21 nós). Plantio real na floresta NÃO entra: depende do veredito
   G100 da vitrine + baseline de presença (#774).
2. **Palmeira de Arukheea densificada** (era a mais esparsa, 1.536
   tris LOD0): frondes 36→52/24→32/14→18 por LOD, folíolos em V
   6→8/4→5 pares, copa assimétrica (frondes a favor do vento costeiro
   até +16% mais longas/altas), saia seca curta 7→9, cocos 9→12.
   Medido: **1.536/808/304 → 2.468/1.144/356 tris, 292.840 →
   371.928 B, dims 7,5×9,1×7,3 → 7,3×9,2×7,5 m** — dentro do gate
   herói (≤4.500/1.600/550, ≤500 KB). Os outros 14 GLBs
   byte-idênticos (hash conferido contra o ciclo 3).

Prova visual local (render LOD0 isolado, não é frame de jogo):
`prova-biblioteca-v5-ciclo4-variantes.png` com o Lucas — fileira de
variantes da palmeira (yaw/escala/tint por seed) + palmeira
densificada ao lado da anterior.

## Ciclo 3 (2027-01-02 madrugada) — estrato do solo

A #787 (ciclos 1+2) foi mergeada pelo Lucas em 2027-01-01 23:48 -03
(main `a022d91f`, deploy verde, GLBs servidos em gcodegames.top —
veredito G100 da vitrine ainda pendente). O ciclo 3 fecha o terceiro
estrato: **1 espécie de solo (0,5–1,0 m) por mundo**, o que o jogador
vê aos pés e o que denuncia presença de perto no Low. Identidade do
arquétipo, nunca grama genérica: tufo de capim temperado (lâminas
arqueadas), tapete de musgo com cogumelos de haste e chapéu, folhagem
rasteira tropical (folhas largas com folíolos), capim seco dourado com
espigas de sementes, grama de duna costeira em touceiras. Nomes são
**proposta da biblioteca, não cânone novo**. Orçamento mais apertado
(solo é o estrato mais numeroso do plantio futuro), gate no gerador e
no teste: **solo LOD0 ≤ 1.100 tris, LOD1 ≤ 480, LOD2 ≤ 200, arquivo
≤ 200 KB** (atlas 256²). Os 10 GLBs dos ciclos 1+2 não mudaram um byte
(hashes idênticos aos da main — conferido contra o manifesto ao vivo).
Prova visual local (render LOD0 isolado, não é frame de jogo):
`prova-biblioteca-v4-ciclo3-solo.png` com o Lucas.

## Ciclo 2 (2027-01-01 noite) — sub-bosque + palmeira densificada

Contexto: veredito parcial do Lucas no G100 "CIGKV ok, mas sem presença
da flora respectiva" + auditoria de flora (flora diluída na arena 5×,
sem camada densa/sub-bosque em alguns mundos). O ciclo 2 adiciona a
**camada de presença** à biblioteca — 1 espécie de sub-bosque (1–2 m)
por mundo, identidade do arquétipo de `vegetation3d.js`
(temperate/ghostwood/jungle/dry/palm). Nomes são **proposta da
biblioteca, não cânone novo**. Orçamento mais apertado que o herói
(plantio futuro em número maior), gate no gerador e no teste:
**sub-bosque LOD0 ≤ 1.800 tris, LOD1 ≤ 700, LOD2 ≤ 260, arquivo
≤ 220 KB** (atlas 256² é o que faz o arquivo caber sem baixar tris).

A palmeira de Arukheea (espécie mais esparsa da v2) foi densificada
dentro do mesmo gate herói: 23→36 frondes LOD0 com **folíolos
separados em V** (antes só fita), saia seca curta/estreita (não cone
sólido), 6→9 cocos em UV de casca. Medido: **518/332/272 →
1.536/808/304 tris, 203.720 → 292.840 B**, dims 6,4×8,4×6,4 →
7,5×9,1×7,3 m. Os outros 4 heróis não mudaram de geometria (só +12 B
do campo `tier` no manifesto/extras — hashes novos, tris idênticos).

### Por que v2 (auditoria da v1, ciclo 1)

A biblioteca v1 (gerada fora do repo) media 9.102–19.159 tris e
2,2–2,8 MB por espécie, sem LOD e com cards opacos — não cabia na
floresta instanciada do Low (Priadus ~246 árvores). Gate do herói:
**LOD0 ≤ 4.500 tris, LOD1 ≤ 1.600, LOD2 ≤ 550, arquivo ≤ 500 KB**.

| Mundo | Espécie | Tier | Bytes | Tris LOD0/1/2 | Dims (m) | Alpha | sha256 |
|---|---|---|---:|---|---|---:|---|
| CIGKV | Plátano de guerra | herói | 422.000 | 3.652/1.436/482 | 6,6×8,5×7,5 | 73% | `e0d21d5b3201…` |
| Barburhen | Carvalho retomado pelo musgo | herói | 353.336 | 3.648/1.260/468 | 9,6×8,1×8,9 | 75% | `238545b98be9…` |
| Priadus | Figueira estranguladora | herói | 377.076 | 3.984/1.346/530 | 11,6×10,7×10,4 | 72% | `14755b2281d5…` |
| Ckesalth | Acácia guarda-sol | herói | 342.024 | 3.116/1.202/398 | 8,8×6,3×8,4 | 76% | `d7c66337d307…` |
| Arukheea | Palmeira costeira | herói | 258.388 | 2.468/1.144/356 | 7,7×9,2×8,3 | 73% | `3a175a027756…` |
| CIGKV | Moita de plátano jovem | sub-bosque | 218.316 | 1.448/692/192 | 3,1×1,8×2,8 | 81% | `d058a856eafd…` |
| Barburhen | Arbusto de musgo fantasma | sub-bosque | 159.944 | 1.094/582/186 | 2,8×1,8×2,7 | 82% | `5ae8813d2dc5…` |
| Priadus | Samambaia gigante | sub-bosque | 99.136 | 770/318/92 | 3,9×1,1×3,9 | 77% | `ea403ac89fa9…` |
| Ckesalth | Arbusto espinhoso seco | sub-bosque | 156.244 | 1.020/628/144 | 2,8×1,5×2,5 | 86% | `fdb921bc9523…` |
| Arukheea | Palmeira-anã costeira | sub-bosque | 113.016 | 1.182/456/198 | 3,2×1,8×3,0 | 77% | `1e87c483a920…` |
| CIGKV | Tufo de capim temperado | solo | 110.292 | 988/440/176 | 2,1×0,6×2,4 | 83% | `7969b5c94a8d…` |
| Barburhen | Tapete de musgo e cogumelos | solo | 87.780 | 1.020/462/192 | 2,1×0,5×2,2 | 84% | `097a3a59d91b…` |
| Priadus | Folhagem rasteira tropical | solo | 117.896 | 1.040/348/86 | 2,7×1,0×2,7 | 77% | `c7d5f47809a9…` |
| Ckesalth | Capim seco dourado | solo | 102.988 | 1.048/358/140 | 2,6×0,8×3,0 | 84% | `7fb5903f4d3c…` |
| Arukheea | Grama de duna costeira | solo | 116.136 | 1.068/476/190 | 3,0×0,7×3,4 | 80% | `687f330ceb7c…` |

Total da biblioteca: **3.034.572 B** (ciclo 1: 1.799.696 B; ciclo 2:
+902.712 B de sub-bosque/palmeira; ciclo 3: +694.648 B de solo;
ciclo 4: +79.088 B só da palmeira densificada — variantes = 0 B;
ciclo 5: −441.572 B de textura/dobra com paleta PNG). É custo de
download do pacote, não de partida: sem `?floraGlb=1` nenhum GLB é
baixado; a troca da floresta instanciada decide depois, com baseline.

Identidade por mundo segue os arquétipos de `vegetation3d.js`:
moita temperada multi-caule, arbusto fantasma de galhos nus + cortinas
de musgo, samambaia de frondes arqueadas com folíolos, arbusto seco
espinhoso esparso, palmeira-anã em touceira de 3 troncos — nunca
copa-blob genérica. Prova visual local (render LOD0 isolado, não é
frame de jogo): `prova-biblioteca-v3-ciclo2.png` com o Lucas.

## O que esta fatia NÃO faz (próximos ciclos da missão)

- Não troca a floresta instanciada procedural (`vegetation3d` intacta):
  a troca exige veredito visual do Lucas na vitrine + baseline de
  presença/frametime (`Docs/Flora_Presenca_Ciclo.md`) antes.
- Não aumenta presença/densidade **no jogo** (decisão e orçamento do
  ciclo de presença): sub-bosque e solo existem na biblioteca e na
  vitrine, ainda não são plantados na partida. Não mede FPS de
  telefone (veredito G100 do Lucas).
- Limites honestos: copa/arbusto ainda é card com alpha dobrado (não
  folha individual), atlas 256² do sub-bosque/solo é compromisso de
  bytes (folha mais grossa de perto), paleta de 256 cores pode bandar
  gradiente de casca sob zoom, coroa da palmeira segue fita com
  folíolo — qualidade final é o olho do Lucas no G100.

## Regenerar

```bash
python3 tools/flora/gerar_flora_glb.py game-runtime/public/assets/models
```

Regenerar muda os hashes: o teste falha até o manifesto acompanhar —
é o gate funcionando, não ruído.
