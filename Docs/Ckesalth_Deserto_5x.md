# Ckesalth 5× — Deserto das Almas Esquecidas — Fase 12.3 (worker A)

Frente de escala + primeiro quadro + colisão, padrão Priadus 12.2
(PR #533). Realismo de material e demais frentes da 12.3 são de outros
workers; este documento registra só a parte do worker A.

## O que entrou (worker A)

- **Escala 5× em área** (raio ×√5 ≈ 2,236) via SSOT `WORLD_AREA_SCALE`
  (`safeZone.js`): anel 170→380 m, colapso 42→94 m, arena 400→894 m,
  distritos ×√5 (centros (±212,∓212)/(∓224,±212), raios 139/148/89),
  spawn (125,-80)→(280,-179), `ringFinal` (95,-95)→(212,-212) "Vila
  Sombria" no centro do distrito do Vilarejo. Layout/terreno/anel/
  natureza/detalhe/culling/névoa/mapa/sim/servidor derivam da SSOT.
  Velocidade, tempos do Pulso/anel (5×120 s) e dps canônico W3
  (2/4/8/15/30) intactos. Arukheea segue 1× até a Fase 12.4.
- **Heróis reposicionados ×√5 em par visual×collider** (geometria e
  tamanhos intactos — posição escala, tamanho não): resort
  (-70,-130)→(-156,5,-290,7), vilarejo beduíno (80,-50)→(178,9,-111,8),
  refinaria (-118,108)→(-272,9,241,5) (×√5 com deslocamento mínimo de
  colisão de -9 m em x: na posição exata o tanque local (6,-8) nascia
  dentro da caixa fixa do distrito em (-258,236), cujo offset do centro
  do distrito não escala), lagoa de óleo
  (-46,60)→(-102,9,134,2) (emissores acompanham), areia movediça
  (95,130)→(212,4,290,7). Marcos do anel (mesas/colunas/tocha/dunas)
  escalam via `ringSpot(rng, jitter, S)` — r 205–340→458–760 m, fora da
  arena nova; mesas seguem 4, nenhuma nova (decisão Fase 4b). Resort
  sem mar e sem montanhas (errata) preservado.
- **Âncora de hazard**: a coluna de fumaça tóxica ancora no flare da
  refinaria herói 5× — centro ×√5 + offset local (10,6) intacto:
  (-108,114)→(-262,9,247,5), y=13.
- **Yaw do comboio corrigido**: `convoySlotPose` usava `atan2(-x,-z)`
  (olhando para FORA, de costas p/ centro/vitrine — mesmo BUG 2 já
  corrigido no trem); agora usa `faceCenterYaw(x,z)=atan2(x,z)`
  (convenção frente=(-sin,-cos)). Afeta Ckesalth e Arukheea (ambos
  comboio — correto nos dois), provado nos 100 slots dos dois mundos.
  Comboio preservado: 5 caminhões × 20 por caçamba, sem portal.

## Primeiro quadro (slot real, seed padrão CIGKV-3D-01)

A vitrine da refinaria é **relativa ao spawn** no corredor
spawn→centro: **along 77 m, lateral 0** → centro ≈ (215,1,-137,5),
77 m do spawn (280,-179). O along 1× era 76,9 m (offset longitudinal
preservado); a lateral 1× era -21,9 m.

Por que lateral 0 e não o offset integral (→(227,-119)): medido do
slot real do comboio (caminhão 0, assento 0 ≈ (274,7,-196,0), yaw p/
o centro), o offset integral põe o centro da vitrine a **22,5° fora
do eixo** (>15° do critério) — o slot nasce 17,2 m para o lado oposto
do corredor e soma com o flanco da vitrine. O deslocamento lateral
mínimo p/ ≤15° seria lateral ≈ -4,7; lateral 0 (eixo do corredor,
como a prisão de Arukheea em at(62,0)) dá margem p/ TPS/bbox.

Medido no Low (teste `fase12-3-ckesalth-5x.test.js`):

| Medida | Valor |
|---|---:|
| Slot real (caminhão 0, assento 0) | (274,7,-196,0), yaw 2,190 rad p/ o centro |
| Vitrine (grupo) | (215,1,-137,5), 77,0 m do spawn |
| Centro da bbox | (214,4,10,2,-138,2), 83,5 m do slot, altura 24,2 m |
| Ângulo fora do eixo (olho no slot) | 8,3° (≤15°) |
| Ângulo fora do eixo (câmera TPS) | 8,3° (≤15°) |
| Retrato 9:16 (FOV 62°) | NDC (-0,43, 0,16) — dentro do quadro |
| Oclusão de cenário | 0 bloqueadores (centro/topo/meio/chaminé/coluna/lagoa, slot e TPS) |

O hangar do distrito do Vilarejo, escalado p/ (212,-212), fica fora da
linha slot→vitrine — nenhum marco removido nem deslocado. Único
cruzamento de raio exato: a cabine do caminhão 1 do comboio em dwell,
a ~3,6 m do slot (primeiro plano do próprio transporte, que parte
após o dwell de 4,5 s); a assinatura de 12–24 m (colunas, chaminé com
fumaça, lagoa em chamas) lê acima dele. O teste prova zero bloqueador
de cenário com o comboio presente no raycast.

## Números medidos (headless, seed CIGKV-3D-01, Low)

| | Meshes | Tris totais |
|---|---:|---:|
| Antes (1×) | 1082 | 96.742 |
| Depois (12.3, worker A) | 1080 | 114.236 |

O aumento de tris vem dos sistemas que escalam com a área pela SSOT
(natureza/detalhe), não de geometria nova do worker A (nenhum mesh
novo). FPS final é o veredito do Lucas no moto g100 em gcodegames.top.

## Arquivos (worker A)

`safeZone.js`, `scenarios.js`, `worldmarks3d.js` (só
posições/escala/vitrine), `colliders3d.js`, `hazards3d.js`,
`src/shared/zuConvoy.js`, este doc, `Docs/Fase12_Escala_5x.md` (§6.4/§8),
teste novo `test/fase12-3-ckesalth-5x.test.js` + pins atualizados
(fase12-1, fase12-2, fase12-escala-cigkv, ckesalth-vitrine-refinaria,
ckesalth-fase4b, safezone) — pin novo = valor 5× justificado, nenhum
assert enfraquecido.

## Pendências (fora do worker A)

- Veredito visual/FPS do Lucas no moto g100 após merge+deploy.
- Frentes dos demais workers da 12.3 (realismo de material etc.) e
  integração do coordenador (PR única da fase).
- Testes fora da lista do worker A que pinam Ckesalth 1×/spawn antigo
  podem precisar de re-pin na integração — o coordenador confere a
  suíte completa.
