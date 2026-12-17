# Arukheea 5× — Ilha dos Gritos Calados — Fase 12.4

Escala + identidade + realismo na mesma frente (padrão 12.1/12.2/12.3;
escala sem realismo repete o veredito "Roblox" — lição Priadus). Lucas
priorizou em 2026-12-17 ("Ok então prioriza Arukheea"). Fecha a série:
os cinco mundos em 5× área.

## O que entrou

- **Escala 5× em área** (raio ×√5 ≈ 2,236) via SSOT
  `WORLD_AREA_SCALE` (`safeZone.js`): anel 170→380 m, colapso 42→94 m,
  arena 400→894 m, distritos ×√5 (centros (±212,∓212)/(∓224,±212),
  raios 139/148/89), spawn (-100,-60)→**(-224,-134)** (mesma fração do
  anel), `ringFinal` (95,-95)→**(212,-212)** "Prisão do Sol da Noite"
  no centro do distrito da Prisão. Layout/terreno/anel/natureza/
  detalhe/culling/névoa/mapa/sim/servidor derivam da SSOT. Velocidade,
  tempos do anel (5×120 s), dps canônico W4 (2,5/5/10/18/40), tsunami
  (180 s/40 s/6 dps) e maré ambiente (+2,4 m/150 s) intactos.
- **Mar e arrebentação escalados**: anel do mar 190–360→**425–805 m**,
  barbatanas 208–248→465–554 m, espuma da maré 193/197→432/441 m —
  nada de mar dentro da arena nova. Terreno de rocha costeira escura
  do #554 (strength 1,7) preservado; repeat 34→56 (tile ~17,6 m,
  padrão dos outros mundos 5×).
- **Comboio preservado**: 5 caminhões × 20 por caçamba, sem portal;
  yaw `faceCenterYaw` (correção do #549) re-provado nos 100 slots;
  slots livres 0/100 bloqueados em 3 seeds (bots +35 m inclusos).
- **Vitrine relativa ao spawn 5×**: a âncora deixou de ser hardcoded
  (-100,-60) e deriva de `scenario.playerSpawn`; prisão along 62→**55**
  (par visual×collider) para slot→prisão ≤70 m. Fábrica, Cemitério das
  Baleias, chalés e primeiro plano mantêm offsets relativos.

## Primeiro quadro (slot real, seed padrão CIGKV-3D-01, Low)

Medido headless (`test/fase12-4-arukheea-5x.test.js`): slot real do
comboio ≈ (-229,3,-151,0); centro da bbox da prisão ≈ (-176,9,9,5,-106,0),
bbox 35,2×19,0×35,0 m.

| Medida | Valor |
|---|---:|
| Slot→centro da prisão | 69,0 m (≤70 m) |
| Ângulo fora do eixo (olho e TPS real) | 7,3° (≤15°) |
| Retrato 9:16 e paisagem 16:9 (FOV 62°) | centro dentro do quadro |
| Oclusão de cenário (comboio em dwell no raycast) | 0 bloqueadores |
| Fábrica / Cemitério do slot | 87,3 m a 17,5° / 88,8 m a 4,1° |

A fábrica fica secundária e acima de 15° — registrado honestamente; a
assinatura do primeiro quadro é a prisão, com o Cemitério no cone.

## Realismo — gramática da ilha-prisão

Kinds próprios em `textures3d.js` (builders/algoritmos próprios;
referência é bússola, não molde): `saltstone` (pedra/concreto da
prisão: salitre, escorrido de ferrugem, musgo de base, fiadas grandes
irregulares anti-xadrez, faixa úmida de maré), `saltmetal` (metal de
porto/fábrica/marina: chapa, costelas/rebites, ferrugem escorrida,
crosta de sal), `wetrock` (rocha costeira molhada, estratos escuros,
faixa de alga/maré), `thatch` (palha de chalé desbotada pelo sal).
Fachada `harbor` em `windowsTexture`: vidro escuro salgado, **nenhuma
janela acesa**, parte dos vãos com grade de cela enferrujada, ferrugem
do peitoril, variantes por edifício. Vitrine, dressing dos distritos
e estruturas usam as famílias salinas com variantes por item/edifício,
PBR/normal derivado, UV em metros (`meterUV`) e preset-scaled
(`quality.weathering`).

Errata travada preservada: prisão **sem painéis solares, jardim/horta,
geradores ou turbinas**; luz perpétua **local** (2 holofotes + 2
refletores), nunca grade acesa pela ilha.

## Fauna canônica W4

Plano 5×: tubarões 4→6 no anel marítimo 458–599 m; gaivotas 2→3
bandas, órbita costeira 130→290 m (gaivota é fundo costeiro de
Arukheea); esqueletos de baleia 2→3; caranguejos 6→10; carnicentas
1→2 bandas sobre o Cemitério das Baleias. Showcase ancorado no slot
real: 2 caranguejos a ~7/11 m no cone retrato com LOS livre e
travessia lateral + banda de gaivotas baixa (along 34 m, h 13 m).
Corredor desembarque→centro povoado com caranguejos não-showcase.
Tamanho natural, sem multiplicador de vitrine. Bind caça↔visual no
Low: 7 caranguejos − 2 vitrine = **5 bindáveis ≥ 4** da sim.

## Números medidos (headless, seed CIGKV-3D-01, Low)

| | Antes (1×) | Depois (12.4) |
|---|---:|---:|
| Meshes (inventário c/ células de cull) | 1.300 | 1.729 |
| Tris (critério da sonda) | 110.806 | 132.128 |
| Draw calls da cena | 1.217 | 1.639 |
| Texturizados / chapados | 292 / 1.008 | 1.178 / 551 |
| Com normal/bump | 78 | 602 |
| Vitrine texturizada/normal | 0/0 de 137 | 97/120 de 137 |
| Frame no spawn (draws/tris visíveis) | 564 / 59.318 | 502 / 33.066 |
| Sólidos derivados | 725 | 1.090 |
| Slots bloqueados | 0/100 | 0/100 |

Seed 555 (Low): 1.347→1.763 meshes, 113.420→132.794 tris,
299→1.170 texturizados, 1.048→593 chapados, 76→603 normal.
Inventário sobe com área+células de cull; o frame visível no spawn
fica mais leve. Leveza/FPS final é o veredito do Lucas no moto g100 —
nenhuma alegação de FPS sem medição no aparelho.

## Provas

`test/fase12-4-arukheea-5x.test.js`, `test/arukheea-realismo.test.js`,
`test/arukheea-fauna.test.js` + pins obsoletos atualizados com o mesmo
invariante (SSOT nas fases 12/12.1/12.2/12.3, safezone, fase5,
arukheea-graficos, cigkv-chunking-e1). Merge é do Lucas; veredito
final é o reteste dele no moto g100 em gcodegames.top.
