# Priadus 5× + identidade + realismo — Fase 12.2 (2026-12-14)

Frente noturna autorizada pelo Lucas ("Pode produzir e seguir fulltime"),
seguindo o roadmap eficiente: mundo por mundo com escala + identidade na
mesma frente, gramática provada em Barburhen.

## O que entrou

- **Escala 5× em área** (raio ×√5): anel 170→380 m, colapso 42→94 m,
  arena 400→894 m, spawn (-80,125)→(-179,280), ringFinal
  (100,95)→(224,212) no centro do distrito Templo Antigo. Velocidade e
  tempos do Pulso/anel (5×120 s) intactos; trem e música
  'The Dragon Sleeps' preservados.
- **Heróis reposicionados ×√5 em par visual×collider**: templo Angkor
  (foto de baixo p. 26, nunca a mansão), lago com pontes/ilhotas,
  matadouro, flora herói, esqueletos; anel d'água e marcos do horizonte
  fora da arena nova. Geometria intacta — posição escala, tamanho não.
- **Névoa alucinógena CINZA** (`#525a58`, P1.3/errata — não verde),
  horizonte cinza, violeta de esporos como acento. Piso de visibilidade
  da Fase 4a mantido (nunca tela preta).
- **Pântano modelado** (`priadusSwamp3d.js` + plano puro
  `priadusSwampPlan.js`, espelho da cidade fantasma): almofadas de
  musgo, montículos de lama, poças escuras com borda, raízes de mangue,
  samambaias, mudas, sacos de esporo violeta, esqueletos na folhagem e
  sólidos de terreno (tronco caído, pedra do templo, passarela) com
  collider derivado — vault/mantle funcionam neles. Vitrine
  determinística no corredor do pouso; densidade prefixo no Low,
  sólido invariante por preset.
- **Fauna no slot real** (mesma gramática de Barburhen): mosquito,
  chacal, jacaré e abutre em tamanho natural dentro do cone retrato do
  desembarque; contagens sobem com a área (croc 4→6, mosquito 3→5,
  chacal 2→5, abutres 1→2 bandas) sem multiplicador de tamanho.
- **Grama no vão do mundo + células anti-culling** generalizados para
  Priadus (o campo fixo de 400 m deixava o spawn 5× fora da grama e o
  cull escondia a floresta inteira a >110 m do centro).
- **Correções de paridade**: spawn humano online escala com o mundo;
  salto do trem na sala usa o raio seguro do mundo (365 m — era o
  default de 155 m, divergindo da predição do cliente).
- Resíduo "arquipélago de coral" neutralizado: domos viram pedra com
  limo, portal do zigurate vira violeta de esporos.

## Números medidos (sonda headless, seed CIGKV-3D-01, spawn real)

| Preset | Draw calls visíveis | Tris visíveis | Tris totais |
|---|---:|---:|---:|
| Low (1×, antes) | 542 | 43k | 277k |
| Low (só flip) | 506 | 48k | 294k |
| Low (12.2) | 557 | 55k | 324k |
| Medium (12.2) | 572 | 70k | 451k |
| High (12.2) | 579 | 73k | 548k |

Nenhum marco/colider removido. FPS final é veredito do moto g(100).

## Aprendizado (lei da melhora constante)

1. **Escala é um sistema, não um flip.** Virar a SSOT escala anel,
   layout, terreno e mapas sozinho — mas spawn, ringFinal, heróis,
   colliders duplicados, âncoras de hazard, grama e spawn online são
   hardcoded e quebram em silêncio se esquecidos. A auditoria prévia
   (o que escala × o que não escala) vira passo obrigatório de cada
   fase 12.x.
2. **Visual e collider escalam em par ou não escalam.** O templo
   herói tem o sólido derivado em outro módulo com as mesmas
   coordenadas fixas: escalar um lado só cria fantasma + parede
   invisível. O teste novo prova os dois lados e a ausência na
   posição antiga.
3. **A gramática de Barburhen é portável**: plano puro + módulo
   instanciado + vitrine no corredor + fauna no slot + células
   anti-culling funcionou no pântano sem tocar no gameplay — o molde
   está pronto para Ckesalth (12.3) e Arukheea (12.4).
4. **Import novo entre packs é mudança de boot** (lição da #531):
   módulos novos nasceram no game-pack-01 importando só 01/02, e a
   guarda de grafo acíclico + build de produção provam o boot.
5. **Generalizar condição de mundo apaga o mundo irmão** (intervenção
   #533, 2026-12-15): a branch nasceu antes da #532 (CIGKV realismo)
   trocando `Barburhen` por `Barburhen||Priadus` nas condições da
   grama; o merge com a main pós-#532 manteve essa forma e apagou o
   CIGKV do vão/vitrine/viés da grama sem quebrar sintaxe — 3 testes
   vermelhos (grama no desembarque 0 tufos, tris Low 183.146 > teto
   182.000 pela contagem default 2.300 no lugar dos 1.950 provados).
   Correção: os três mundos 5× na condição, cada um com sua contagem.
   Regra: ao atualizar branch com main que tocou o mesmo arquivo,
   conferir contrato a contrato o que a main ganhou — merge limpo
   não é merge íntegro (mesma lição da intervenção na #522).

## Pendências honestas

- Distrito do Templo Antigo ainda usa template industrial genérico
  (galpões/contêineres) sob o dressing canônico — skin/inventário
  próprio é frente seguinte, como o inventário de Barburhen foi.
- Dois templos (herói + POI da vitrine) seguem coexistindo por desenho
  de vitrine; unificar é decisão do Lucas.
- Densidade de árvores dentro dos distritos (`districtClear`) segue
  proibida pelo plano de natureza; a mata vive entre distritos.

## Veredito Roblox e correção de realismo (2026-12-15)

Lucas no G100 (BUILD e4ecc32): "Priadus horrível, parecendo Roblox,
zero realismo, 100% reprovado. Não parece uma floresta, parece um
espaço sem nexo."

Diagnóstico demonstrado por sonda (seed CIGKV-3D-01, spawn real): o
spawn cai dentro do distrito Área de Caça e o plano de natureza
proibia árvores/arbustos dentro de distritos — **0 árvores a <60 m
do pouso e 0 no cone de 80 m** do primeiro quadro. A contagem de
floresta existia (448 árvores), mas entre distritos, longe do olho:
contagem presente ≠ presença legível, de novo. Somam-se: árvore
jungle de 5,8 m (jardim, não selva), tile de chão de 29 m (pintado),
céu azul-noite e chão pastel.

Correção (gramática provada em Barburhen #528): mata densa LOD
plantada no corredor spawn→centro e dentro dos distritos (prefixo do
preset = mata mais perto do pouso; colliders derivam do mesmo
prefixo), sub-bosque como camada do meio, porte tropical (tronco
7,6 m, dossel 5,4–9,4 m), copa suave (flatShading em blob de 20
faces lê quadriculado), paleta de dossel fechado e tile de chão de
~15 m. O campo principal em LOD suave (324 vs 776 tris/árvore)
financia a mata: tris Low 324k → ~261k medidos, nenhum marco
removido. Cone de 80 m do pouso: 19 dosséis + 41 sub-bosques no Low
(antes: 0 + 0).

Aprendizado (lei da melhora constante): **escala + identidade sem a
camada de realismo repete o veredito Roblox.** A gramática de
realismo (densidade onde o olho pousa, porte real, material fosco,
paleta harmoniosa) entra junto com a escala, não como frente
seguinte — vale para Ckesalth (12.3) e Arukheea (12.4).
