# Flora — presença: baseline medido (Fase 0) + variantes (Fase 1)

Plano: `Docs/Flora_Presenca_Ciclo.md` (PR #772, Lucas 2027-01-01, BUILD
`36eb340`: "CIGKV até o momento ok ... sem presença da respectiva
flora"). Dono da frente: Ben2. Merge e veredito G100: Lucas.

## Método (baseline sem método não é baseline)

- **Presença = contagem**, não impressão: instâncias dentro do cone de
  visada horizontal (retrato 55°, paisagem 75°) e do raio de cull de
  110 m, separadas por camada (árvore, arbusto, mata densa, sub-bosque,
  grama) e tier (near <28 m, sparse 28–58 m, impostor 58–110 m).
  Sonda pura em `vegetation3d.js` (`floraPresenceAt`/`floraPresenceRoute`),
  exposta em `scene.userData.floraPresence` (1º quadro no desembarque +
  rota fixa desembarque→centro a cada 25 m até 200 m). Custo de render:
  zero (só contagem na montagem da cena).
- **Overdraw = proxy analítico rotulado** (`floraOverdrawProxy`):
  instâncias de grama submetidas por tier × área de plano alpha do tufo
  (3 planos cruzados) × fator de lado. Ordena variantes antes da rota;
  **não é frametime nem FPS** — isso só a rota fixa no G100 mede.
- **Limites honestos desta fase**: FPS sustentado/frametime, tempo de
  compilação de shader e capturas tamanho-telefone são do G100 do Lucas
  (desktop não prova telefone) e ficam pendentes na tabela; nenhuma
  variante é adotada por proxy — critério do plano é ≥10% de frametime
  Low na rota ou orçamento liberado medido, com prova visual.

## Baseline de contagens (main `36eb340b`, pinado em teste)

Low (`natureCounts`/`NATURE_LOW`; grama = fórmula `GRASS × grassFactor`):

| Mundo | Árvores | Arbustos | Mata densa | Sub-bosque | Grama (tufos) |
|---|---:|---:|---:|---:|---:|
| CIGKV | 35 | 20 | 0 | 0 | ~683 |
| Barburhen | 49 | 44 | 27 | 0 | ~963 |
| Priadus | 246 | 20 | 94 | 75 | ~910 |
| Ckesalth | 28 | 20 | 0 | 0 | ~805 |
| Arukheea | 88 | 20 | 0 | 0 | ~805 |

Leitura: presença diluída fora de Priadus/Barburhen é fato medido —
CIGKV/Ckesalth/Arukheea não têm camada densa/sub-bosque no Low e o
plantio principal é excluído dos distritos. Densidade é a Fase 2,
comprada com orçamento liberado na Fase 1; não sobe nesta PR.

Presença contada no 1º quadro e na rota: `scene.userData.floraPresence`
por cena/seed/preset (reproduzível na mesma rota/BUILD; teste
`flora-presenca-baseline.test.js` prova sonda em CIGKV/Priadus Low).

## Fase 1 — variantes de overdraw atrás de flag (default = baseline)

`buildScene(seed, mundo, renderer, qualidade, { floraVariant })`;
sem flag ou flag inválida, o jogável é bit-idêntico ao baseline
(DoubleSide, alphaTest .42, sparseKeep .4, midDist 58).

| Variante | Mudança | Proxy esperado |
|---|---|---|
| `frontside` (a) | FrontSide na grama | ~metade do baseline |
| `coverage` (b) | alphaToCoverage + alphaTest .18 | igual (ganho é de borda/MSAA) |
| `sparse` (c) | sparseKeep .4 → .25 | menor no tier sparse |
| `impostor` (d) | midDist 58 → 46 (impostor mais cedo) | menor na faixa alpha |
| `tuft` (e) | tufo ×1.3 com 2 planos (era 3), sparseKeep .3 | menor |

Adoção de qualquer variante exige, na ordem do plano: medida contra o
baseline na mesma rota no G100 Low (≥10% frametime ou orçamento
liberado), prova visual antes/depois tamanho-telefone, banda de cull
110–118 m sem flicker. Variante que não move frametime, afina folha ou
cria flicker morre no spike, sem entrar na main como default.
