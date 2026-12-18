# CIGKV — Vale + Mirante · F1 (relevo, rotas e colisão)

**Data:** 2026-12-18 · **Desenho e execução autorizados por Lucas**
(vale no meio do CIGKV, base militar com mirante de franco-atirador,
subidas exclusivas pelo Sul e pelo Leste, Norte/Oeste em penhascos e
abismos, placa-bandeira com o logo oficial do KR no alto).

## O que entrou

- **Altura única:** `valeHeightAt` (plano puro da F0) é a altura do
  CIGKV jogável — malha do terreno (`terrainHeightAt`), patch local
  fino do vale, suporte/pouso da sim (`groundHeightAt` em `sim3d.js`,
  consumido por jogador, bots, predição e sala autoritativa pelo mesmo
  `stepActorMovement`), loot/fauna/granada assentados no relevo e vias
  drapeadas na encosta. Fundo −7 m, platô do Hub y=0 intacto, mirante
  +7 m, spawn e distritos fora da elipse intactos.
- **Rotas provadas andando na sim real** (`cigkv-vale-mirante-f1`):
  Sul (faixa do corredor, contornando o monolito) e Leste sobem ao
  platô do mirante; Norte e Oeste bloqueiam na base do penhasco por
  inclinação (sem parede invisível) e `findClimb` não escala a face —
  sem terceira rota por vault/mantle.
- **Estrutura mínima do alto:** parapeito de sacos de 1,05 m no arco
  Norte/Oeste (cobertura parcial e exposta, vaultável de dentro,
  entradas Sul/Leste abertas) e mastro + placa-bandeira KR de 6×3,4 m
  no topo canônico (+15 m), face sul para o spawn. Colliders derivados
  do mesmo plano puro (`hero:valeParapet/valeFlagPole/valeFlag`).
  Dressing final, loot do mirante e balanceamento são F3/F4.

## Orçamento e financiamento declarado

Medido na main `9eb0de6`, seed 555, Low com ocultos: cena 178.219 +
GLBs forjados 2.440 = 180.659 ≤ 182.000 (margem 1.341 tris).

Custo da F1 no Low: patch de terreno 40×43 = 3.440 tris, estrutura
fundida 290 tris (2 draws), vias drapeadas ~1.800 tris. Financiamento
por técnica, sem remover marco: segmentos de horizonte do CIGKV
Low 58→34 (−4.416 tris; relevo só fora da área jogável, precedente
Barburhen) e Medium/High 96→84. Resultado medido: Low com ocultos
179.327 + GLBs 2.440 = **181.767 ≤ 182.000**. Zero PointLight novo,
zero textura nova (patch compartilha o material do terreno; placa usa
a textura oficial da bandeira KR já existente).

## Limitações declaradas

- O patch Low tem espaçamento ~6,6 m: o penhasco visual é íngreme,
  mas a aresta exata do platô pode divergir da altura analítica em
  menos de um espaçamento — a colisão segue a função, não a malha.
- Bots usam a mesma gramática de movimento e o desvio existente;
  pathfinding dedicado às rotas do vale é F4 (balanceamento).
- Prova final é o reteste de Lucas no G100 (pouso sem girar a câmera,
  subida Sul, subida Leste, tentativa Norte/Oeste, FPS Low) no BUILD
  publicado após o merge — código verde não aprova a frente.

**Aprendizado (lei da melhora constante):** relevo jogável não é
deformar a malha — é uma única função de altura lida por render, sim,
predição, sala e ancoragem; qualquer leitura divergente vira fantasma
ou parede invisível.

## Correção areia-movediça + HUD clean (veredito G100, noite de 2026-12-18)

Lucas retestou no BUILD `872b7a8`: "tá lá ... mas o terreno é de areia
movediça rs ... fui engolido e o HUD ainda tá poluído".

**Causa demonstrada:** `valeHeightAt` era descontínua na borda
retangular dos corredores — +5,11 m em (7,−59) contra −5,34 m em
(7,1,−59), salto de 10,45 m em 0,1 m. O patch visual (~6,6 m/célula)
triangulava até 6,27 m acima do suporte analítico e a malha global
(~29 m/célula, rebaixada só nos vértices) até 8,77 m — o jogador
andava certo na sim e a encosta desenhada o engolia. A limitação
declarada acima ("colisão segue a função, não a malha") era o defeito.
No HUD, a regra base `.now-playing { display:flex }` ficava depois da
media query de paisagem e ressuscitava o nome da música sobre o
minimapa, contra a régua clean aprovada.

**Correção:** relevo contínuo com ombros angulares Sul/Leste e face
Norte/Oeste contínua de ~47°; suporte = triangulação exata do patch
(`valeSurfaceHeightAt`, grade única 48×52 em todos os tiers — tier
gráfico nunca muda a física); malha global sem faces inteiras sob o
patch; gramática de inclinação ≤0,55 em qualquer velocidade (a regra
por passo deixava subir agachado). HUD clean: sem nome de música na
tela de jogo, mapa mínimo (72 px paisagem / 88 px retrato, toque abre
o mapa tático), topbar só relógio/vivos/pulso curto + ♪, fome/sede só
quando baixas, arma = munição + nome, comandos translúcidos só ícone
(postura mantém o estado legível).

**Orçamento medido** (seed 555, Low com ocultos): 179.485 + GLBs
2.440 = **181.925 ≤ 182.000**. Patch 48×52 (+1.552 tris no Low) pago
com horizonte Low 34→22 (−1.680) e faces globais sob o patch fora;
nenhum marco removido, zero PointLight/textura/draw novo.

**Aprendizado:** altura única não basta — a superfície que o olho vê
é a triangulação, e é ela que tem de sustentar os pés. Função
analítica define os vértices; suporte lê a malha.
