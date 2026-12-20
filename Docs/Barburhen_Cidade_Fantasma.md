# Barburhen — cidade fantasma (2026-12-13)

Frente aberta após o veredito do Lucas no moto g(100) sobre a #515
(BUILD `2e3cf9e`): *"Melhorou bastante, mas ainda faltam muitos detalhes
como as referências a serem utilizadas, e a fauna e a flora — não vi
nada. O chão não tem vida, é como um pedaço de chão pintado, sem
textura, sem modelagem."* Reforço do Lucas na mesma noite: *"preciso de
todos os animais e aves perfeitos."*

## Diagnóstico (causa, não sintoma)

A #515 provou a **cor** do bioma (barro rachado + musgo, sem neve) e o
inventário canônico. A **legibilidade** falhava por três causas:

1. **Chão pintado:** uma textura repetida em tile de ~29 m + discos
   planos de cobertura de setor. Sem microgeometria, olhar para baixo
   lia pintura.
2. **Vida fora do quadro:** fauna ancorada nos centros de distrito de
   uma arena 5× (âncoras a 60–650 m do spawn), flora dispersa
   uniformemente, grama pequena e desbotada contra o musgo. Contagem
   presente ≠ presença legível.
3. **Identidade cullada inteira:** campos instanciados vivem na origem;
   o passe de culling escondia o campo todo a >110 m do centro — spawn e
   fecho ficam a ~330 m. Boa parte do que a #515 densificou nunca
   apareceu na tela. Correção: campos grandes divididos em células de
   150 m com posição real (`chunkInstancedFields`), cull por célula.
4. **Chuva fora do jogador:** o volume de chuva ácida era um disco de
   170 m centrado na origem; o spawn 5× fica a ~332 m — fora da chuva.
   E a partícula era um ponto redondo, não uma gota.

## O que entrou

- **Chão com modelagem:** camada instanciada de almofadas de musgo,
  montículos de barro, lábios de rachadura com fenda, poças ácidas com
  borda, entulho e raízes em 3D; textura de barro/musgo com
  microdetalhe próximo (pedrinhas, raízes, bolsões de musgo), tile
  menor, roughness/bump próprios; vias degradadas (marcações gastas,
  musgo nas bordas, poças) e calçada rachada com musgo nas juntas.
- **Flora dominante:** árvore `ghostwood` (morta/torta com copa rala de
  musgo — o pinheiro frio da era da neve saiu da identidade), tufos 3D
  de samambaia, trepadeiras nas bases/fachadas, vegetação nas fendas e
  bordas do asfalto, grama maior e concentrada no corredor do pouso
  com vitrine determinística ao redor do spawn.
- **Cidade fantasma:** cercas/postes de madeira apodrecida, pilhas de
  tábuas, madeira podre texturizada, janelas quebradas/tapadas sem
  janela acesa, escorrimento de ferrugem/musgo, telhados danificados
  (nunca no telhado pisável das torres SN), placas **SHOPPING
  SAQUEADO** e **FARMÁCIA** com toldo caído, guindaste industrial,
  caminhos em cruz do Parque e o monolito/praça tomados pelo musgo
  (marco nunca removido — retomado).
- **Fauna perfeita (todas as espécies canônicas):** abutre (diedro,
  primárias em dedos, branco sob a asa, cabeça careca rosada),
  gaivota (bico amarelo, pontas pretas, bater→planio), rato (marrom,
  orelhas rosadas, bigodes, cauda segmentada, arranque–farejar–
  erguer), chacal (focinho fino, orelhas eretas, sela escura, trote
  diagonal), cão raivoso pastor-alemão da errata (orelhas eretas,
  sela preta, dentes e espuma, rosnado), mosca de carniça (olhos
  vermelhos, nuvem baixa), mosquito (probóscide, pernas longas,
  nuvem errática) e gafanhoto dedo-duro que faltava em Barburhen
  (fêmur traseiro enorme, salto em arco). Vitrine determinística no
  corredor spawn→centro a distância de reconhecimento de cada
  espécie; corpos fundidos com cor por vértice e enxames instanciados
  (mais detalhe, menos draw calls).
- **Chuva ácida em gotas:** forma de gota no shader de partículas
  (cabeça redonda, cauda afunilando, brilho), volume local ao redor
  do jogador com respingo no chão, vento lateral; o evento de
  sobrevivência usa a mesma receita. Dano/mecânica inalterados.

## O que ficou para depois (com motivo)

- Dano do cão e alerta/UI do rato: o PDF marca como fase posterior
  (gameplay/servidor, fora desta frente visual).
- Interior do shopping: escopo próprio.
- Reflexo dinâmico de poça e wetness total: Fase 11 (orçamento de
  performance com gate no CI).
- Corvo só em áudio (sem corpo, sem cânone em Barburhen): remover o
  som ou criar a ave é decisão de cânone — não alterado em silêncio.
- Luz do ZEX azul (PDF) × verde (código): divergência registrada,
  aguardando decisão do Lucas; não alterada em silêncio.
- Gafanhoto entra visual (dedo-duro); tabela de caça/comida não muda
  nesta frente.

## Aprendizado (lei da melhora constante, #514)

**Contagem presente ≠ presença legível.** A #515 tinha fauna, flora e
cobertura em contagem testada — e o Lucas não viu nada. A régua sobe:
toda frente de identidade passa a provar **legibilidade no primeiro
quadro a partir do slot real** (vitrine determinística no corredor
spawn→centro, distância de reconhecimento por espécie, modelagem 3D
onde o olho pousa), além de contagem e orçamento. Densificação e
identidade entram na mesma frente da escala, nunca depois.

## Veredito 2026-12-14 (BUILD d197a72) — correção

Lucas no moto g(100): chuva em todo o território (deve cair só na área de
risco, fora da Safe Zone), som da chuva como chiado constante e alto,
construções lisas sem envelhecimento legível, fauna não presente, flora
aceitável sem textura.

Causas demonstradas:
- Chuva: emissor local seguia o jogador sem consultar o anel; dano ácido
  do sim incidia em todo Barburhen, inclusive dentro da Safe Zone.
- Som: base .22 (a camada mais alta) + patter agudo .35 + sizzle .12 em
  volume constante = chiado sobre a música.
- Construções: overlays da #518 só em faces traseira/laterais, pequenos
  (0,66–1,35 m) e esparsos — a fachada encarada pelo jogador lia lisa.
- Fauna: vitrine longe/pequena/escura e fora do cone central no Low 55%.

Correções: chuva (visual, som e dano) gated pela Safe Zone com cortina
legível na borda; EQ da chuva (base .13, patter .16, sizzle .045, corpo
grave, variação lenta); envelhecimento frontal deslocado da porta/placa +
painel de degradação grande; vitrine de fauna mais perto, maior, no cone
de visão e com sombra de contato; flora com dois tons + pontas claras.

Aprendizado (lei da melhora constante): presença legível exige consultar
o estado que o jogador vive (anel, fachada encarada, cone de visão,
preset do celular) — não só existir na cena.

## Veredito 2026-12-14 (BUILD 9cfac2c) — estruturas vivas + performance

Lucas no moto g(100): som bom, mas tiros muito baixos (não deu para julgar
se o som dos disparos está compatível); textura do solo melhorou muito,
mas a das estruturas ainda amador e sem vida, muito artificial. Teste ao
vivo: FPS 9–19 no Low 55% (antes 23–53), fauna presente mas espécie não
reconhecível a 55%, HUD "VAGÃO 1/10" junto de "EM SOLO".

Causas demonstradas por sonda headless (spawn real, Low, cull aplicado):
- Performance: 1.914 draw calls visíveis no spawn (1.384 só das cascas
  peça a peça) com apenas 53k tris visíveis — cena draw-call bound, não
  tri-bound. O detalhe de shell ainda escalava com o mundo (335 m).
- Estruturas: concreto genérico (manchas alfa .18) esticado pela fachada
  inteira (UV 0..1, repeat fixo) — a 55% sobra cor chapada.
- Tiros: pico próprio .5 × master .5 = .25 por 0,12 s com lowpass
  fechando em 140 Hz — enterrado sob a música KTD e fora do falante.

Correções: fusão do estático por material (cascas, folha de porta,
fachadas, caixas de estrutura) sem remover geometria — 766 draw calls
visíveis (−60%), tris totais idênticos; detalhe de shell em 150 m
absolutos (legibilidade é pixel, não fração do anel); parede fantasma
(reboco caído/tijolo/escorrimento em escala grande) com UV em metros
reais; tiros com makeup ×~1,8 e corpo audível no falante, hierarquia por
calibre mantida; vitrine de fauna maior; HUD sem vocabulário de veículo
em solo.

Aprendizado (lei da melhora constante): orçamento de tris não é
orçamento de frame — draw call visível no spawn é a métrica que o celular
sente; e textura só existe na escala em que o olho a recebe (metros
reais, contraste grande, preset do aparelho).

## Intervenção 2026-12-14 — PR #522 (fauna no slot, textura, colisão sólida)

CI vermelho com causa única dominante: a resolução do merge com a #521
manteve o uso de `ghostWallMaterial`/`scaleBoxUVs` e perdeu os imports
(66 falhas, todas `ghostWallMaterial is not defined`). A mesma resolução
perdeu contratos da #521 sem quebrar sintaxe: escala de reconhecimento da
fauna vitrine, sombra de contato forte e a flag `ghostWall` (UV em metros)
nas famílias envelhecidas da #522 — restaurados combinando com os ganhos
da #522 (âncora no slot real de desembarque, variantes por construção).

MP-ZEX-09: a conta A prendia em (17.8, 304.7) na casa de oficiais. Duas
causas: a grade A* do script lia `baseColliders` (pré-oco/pré-sólido) e
ignorava a colisão nova; e cortar o canto de segmento suavizado cai no
bolso côncavo da grade de AABBs de retângulo rotacionado. Correções:
grade com colliders completos, replanejamento A* da posição atual sem
progresso (como jogador real) e deslizamento eixo/tangente no movimento
quando o passo diagonal quase não progride. MP-ZEX-09 PASS local.

Custo honesto: sólido invariante por preset sobe tris totais Low de
209.295 para 252.613 (visíveis no spawn 66.231; draw calls 820, ainda
< 900). Teto alinhado ao pin pós-colisão de 258.000 das outras suítes;
compensação futura é LOD/densidade não-sólida, nunca remover collider
nem marco. FPS final é veredito do Lucas no moto g(100).

Aprendizado (lei da melhora constante): merge de frentes paralelas pode
manter o uso e perder o import — e, pior, perder contrato sem quebrar
sintaxe (escala, flag, sombra). Depois de merge de branch longa, conferir
os contratos da frente anterior um a um, não só o CI verde da própria
frente. E colisão presente não é navegação legível: quem navega (bot,
script, jogador) precisa enxergar os mesmos sólidos que o corpo sente.
## Veredito 2026-12-14 (BUILD 9ea49d6) — realismo 3D, fauna e harmonia

Lucas no moto g(100): "Precisamos aplicar as referências 3D. Vi que
todos os gráficos são 2D, por isso a falta de realismo e de padrões.
Moscas gigantes, animais quadriculados — tá parecendo Roblox e não
FreeFire." + "estruturas quadriculadas e sem harmonia" + "carros velhos
apodrecidos e não estes carrinhos de brinquedo".

Causas demonstradas por sonda (seed CIGKV-3D-01, Low): mosca de 47 cm,
mosquito de 51 cm, gafanhoto de 86 cm, chacal de 2,19 m, cão de 2,30 m
e sombra de contato de 3,5 m sob o rato — reconhecimento comprado com
escala exagerada (vitrine ×1,55–1,8 sobre builders já grandes);
flatShading em esferas de 5×3 segmentos lia bloco quadriculado;
veículo com pintura brilhante, vidro preto espelhado e farol aceso em
carro abandonado lia brinquedo; parede com grade regular de juntas lia
papel quadriculado e caixa lisa não tem profundidade arquitetônica.

Correções: fauna em tamanho natural por espécie (FAUNA_REAL_SIZE —
mosca 2 cm, rato 45 cm com cauda, chacal 95 cm, pastor 1,15 m,
gaivota 1,3 m de envergadura, abutre 2,7 m), smooth shading com
segmentos por raio, vitrine por proximidade no corredor (não por
tamanho); carcaças apodrecidas (textura de ferrugem/musgo/riscos sobre
a cor, fosco, vidro trincado e fosco, farol apagado e às vezes
faltando, pneu murcho ou roda faltando, caimento de suspensão morta,
musgo no teto); grade de juntas irregular e relevo de fachada modelado
(cornija, moldura, peitoril, pilastras, embasamento) nas estruturas do
corredor. Low 209.935 tris (teto 210.000), nenhum marco/colider
removido. Restante honesto: relevo cobre o corredor/primeiro quadro —
fachadas distantes e os outros mundos herdam a gramática em frentes
seguintes; reconhecimento da fauna em tamanho natural só se prova no
G100.

Aprendizado (lei da melhora constante): reconhecimento por escala
exagerada destrói o realismo que ele devia provar — presença legível é
proximidade + silhueta + cor + movimento + contexto, em tamanho
natural; e harmonia é critério: fauna, estruturas, veículos e chão
precisam falar a mesma língua visual (material fosco, desgaste, relevo
modelado), senão o conjunto lê brinquedo mesmo com peças certas.

## Reconciliação 2026-12-14 — #528 sobre a main com a #522

A #528 nasceu sobre base anterior à #522; ao trazê-la para a main
atual, os conflitos foram resolvidos preservando os dois ganhos:
colisão sólida SSOT, âncoras de fauna no slot real dentro do cone
retrato e EQ/dano ácido só fora da Safe Zone (da #522); fauna em
tamanho natural sem multiplicador de vitrine, carcaças apodrecidas e
relevo de fachada (da #528). O relevo foi transplantado para o plano
puro (`ghostTownPlan.js`) que a #522 extraiu para derivar colliders
no servidor, e a vitrine da fauna combinou proximidade natural com o
cone do slot. A escala de reconhecimento restaurada na intervenção da
#522 foi substituída de propósito: o veredito do G100 reprovou escala
exagerada — reconhecimento agora é proximidade + silhueta + movimento.

Aprendizado (lei da melhora constante): quando duas frentes corrigem o
mesmo sintoma por caminhos opostos (escala × proximidade), a
reconciliação decide pelo veredito do aparelho, não pela ordem de
merge — e registra a decisão para o contrato substituído não voltar
como "correção" numa frente futura.

## Auditoria end to end 2026-12-20 — famintos e perigosos + sinalização canônica

Missão do Lucas: "cada detalhe característico presente, cidade fantasma
assustadora e sombria, animais famintos e perigosos pelo caminho" +
auditoria contra o cânone. Gaps achados e corrigidos na mesma frente:

- **Cão raivoso e chacal nunca mordiam** (`predator` era só
  jacaré/tubarão) — o "dano do cão" deixado para fase posterior entrou:
  stalk telegrafado (cão 1,0 s, chacal 1,5 s observando) → strike →
  mordida real no contato (cão 6, chacal 4) + fear. Tiro perto quebra a
  caçada (pânico → fuga); ferimento atrai o canídeo faminto. Paridade
  online automática pela SSOT `faunaGameplay3d` (vale ao vivo após
  restart do backend na VPS).
- **Sinalização canônica imperceptível**: após o emblema oficial (#626),
  hospital/delegacia/shopping saqueado/farmácia liam iguais a prédio
  genérico. Placa canônica = nome do cânone + emblema oficial
  (`canonicalSignTexture`), envelhecida; escrita não aprovada segue
  substituída pelo emblema.

Inventário conferido presente (seed 555): 8 spawns só no Industrial,
2 hospitais, 3 delegacias, 10 snipers, 5 tanques, 2 bunkers, 15 ZEX
nos 4 setores, coreto com coluna tombada, lago seco, estação ao norte,
chuva ácida só fora da Safe Zone, fauna canônica completa no ring.
Decisões abertas nomeadas (não alteradas em silêncio): gaivota em
Barburhen, mosca de carniça, corvo só em áudio, luz do ZEX azul×verde,
Single 1 "Legacy in the Ruins" fora do repo.
