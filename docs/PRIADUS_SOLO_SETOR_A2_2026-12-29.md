# Priadus A2 — Chão por setor (padrão CIGKV A1) + evidência de medição das próximas frentes

**Data:** 2026-12-29
**Base:** main `2e1275e1` (Onda 2 #737 cobertura/silhueta mergeada; A1 luz do dossel #732)
**Régua de qualidade:** CIGKV A1 (`CIGKV_SECTOR_GROUND` + `applySectorGround`, auditoria 2026-12-18)
**Roadmap:** sequência vigente (aprovada 2026-12-13) — Priadus 5× é a frente nº 4; regra "escala + identidade na mesma frente"; "um PR por frente"

## O que esta frente entrega

Os 5 setores de Priadus (`scenarios.sectorNames` W2) ganham identidade de solo no shader do
ÚNICO material do terreno — a camada SHADER do padrão A1 do CIGKV, que W2 não tinha
(complementar à Onda 2 #737, que entregou a camada de DISCOS de cobertura + kit de silhueta):

- **SSOT pura e headless** (`materials3d.js`): `PRIADUS_SECTOR_GROUND` (5 setores congelados,
  centros/raios = layout 5× com `linearScaleFor('Priadus') = √5` — batem com
  `getWorldLayout(...).districts`, pinado) + `PRIADUS_PERIMETER_GROUND` (lodo abissal) +
  `priadusSectorGroundAt(x,z)` (espelho testável do GLSL, mesmos números).
- **GLSL único `onBeforeCompile`** (`applyPriadusSectorGround`): tint/roughness/gramática por
  setor + lodo no perímetro, transição de penacho 72 m com borda ondulada por ruído. Wobble
  semeado deslocado da CIGKV (-611/-739, escala 48) para as bordas nunca coincidirem entre
  mundos (teste cego, Fase 10 do roadmap).
- **Gramática canônica por setor** (Fase 12.2 + PRIADUS REALISMO):
  - *Área Pantanosa* — lama negra encharcada, mais escura/fria; água rasa LOCALIZADA baixando
    a roughness em manchas (nunca chão inteiro molhado — lição da "areia molhada" do veredito
    G100 3724d26);
  - *Bosque* — litter fino de folhas quente (ruído 2,8 m);
  - *Área de Caça* — terra pisoteada com sulcos anisotrópicos diagonais suaves;
  - *Templo Antigo* — musgo rastejante nas juntas de pedra (ridge de ruído + roughness maior
    onde o musgo toma);
  - *Terminal ZEX* — placas técnicas oxidadas (2 escalas + speckle fino);
  - *Perímetro* — lodo abissal molhado/azulado com algas largas (o anel de água do cânone do
    terreno: ilhas de mangue emergindo do abismo).
- **Piso de visibilidade da Fase 4a preservado**: todos os tints ∈ [.80, 1.12] (nenhum setor
  escurece o chão para tela preta); roughness clamp piso 0,40 (molhado LOCALIZADO do pântano,
  chão inteiro nunca desce — `roughnessMap` piso .34 histórico intacto).
- **Custo zero (regra dura da A1)**: 0 draw novo, 0 tri novo, 0 textura nova, 0 PointLight —
  mesmo mesh, mesmo material, mesmo canvas 512² regenerado.

## Testes

Novo `game-runtime/test/priadus-solo-setor.test.js` — 5 gates, mesma régua do
`cigkv-chao-setor.test.js`:

1. SSOT bate com o layout 5× (centros/raios por distrito + labels = sectorNames) e lodo
   abissal mais escuro/azulado;
2. cada setor domina no próprio centro (peso > .9), identidades distintas (distância de tint
   > .12 entre todos os pares) e pins de identidade (pantanosa escura/molhada, bosque quente,
   templo musgoso/fosco, caça clara, terminal azulado) + piso de visibilidade;
3. transição crível sem degrau (caminhada Pantanosa→Terminal a cada ~4 m, salto < .09),
   fronteira mistura (não-carimbo), lodo domina nas 4 bordas, determinismo;
4. material do terreno com setor+macro (userData/GLSL tokens), Barburhen/Ckesalth sem A2,
   A1 CIGKV intacta e sem contaminação;
5. cena low: catraca oficial da Fase 11 dentro do orçamento (19 MB texturas / 274k tris
   Onda 2), draws 1321 = baseline bit a bit, tris 258756 = baseline bit a bit, zero
   PointLight e draws visíveis nas poses spawn/pantanosa/templo/perímetro sem delta
   (500/520 de teto, medido 484/488/441/386).

**Método do Δ=0 (lição registrada):** pins bit-exatos medidos com e sem a frente no MESMO
main `2e1275e1` (+Onda 2 #737): 1321 draws / 258756 tris / 18,67 MB nos dois casos — a A2
é shader-only e não cria nada. O pin absoluto de `estimatedTextureBytes` desliza entre
ambientes de runner (node × node --test) pela ordem de compartilhamento de material — a
régua honesta de texturas é o orçamento da catraca (`perfBudgetViolations`), não o número
absoluto. Draws/tris bit-exatos são estáveis entre runners e ficam pinados.

## Baterias executadas (nunca afirmadas sem executar)

- Bateria afetada (12 arquivos): priadus-solo-setor (novo) + cigkv-chao-setor +
  padrao-cigkv-solo-mundos + fase11-perf-budgets + priadus {base, realismo, luz-dossel,
  pbr-assets, vitrine-templo, onda2-cobertura} + fase12-2-priadus-5x + f49-terreno-bioma +
  mundos-draws-static-merge = **68/68 verdes**.
- Suíte completa no `2e1275e1` + A2 (317→318 arquivos): **2.575 testes, 2.561 pass, 0
  falhas, 14 skips legítimos**.

## Evidência de medição coletada para as próximas frentes (gaps vs CIGKV)

Medição real seed 555 / `collect3dMetrics` (ferramenta temporária desta sessão, não
versionada):

| Mundo | low | medium | high |
|---|---|---|---|
| CIGKV | 36,01 MB / 1.698 draws / 166,7k tris | 50,49 MB / 1.764 / 196,6k | 93,15 MB / 1.798 / 210,7k |
| Priadus (pré-#737) | 17,75 MB / 1.288 / 258,3k | 17,75 MB / 1.399 / 345,6k | 17,75 MB / 1.460 / 411,9k |

- **Causa-raiz achada (texturas planas do Priadus):** `districts3d.js` ("const aged =
  ghost || cigkv || ckesalth || arukheea") — Priadus está FORA das famílias envelhecidas
  (`weatheredFamily`), que são as que escalam 256²→512² por tier (CIGKV low: 252 texturas
  256² → high: 218 texturas 512²). Priadus low/high têm conjuntos de texturas idênticos.
  A doc da Onda 2 (#737) registra o mesmo próximo passo ("B2-equivalente: entrar na
  família weatheredFamily").
- **Frentes enfileiradas (uma PR cada, ordem sugerida):**
  1. **G6 — famílias envelhecidas com escala por tier para Priadus** (próximo passo natural
     já apontado pela #737; budget de texturas por tier sobe na régua depois do merge);
  2. **G2 — chunking E1 do Priadus** (`cull3d.js` `chunkPolicyFor`): migração célula 100 m +
     cloudCull com re-orçamento próprio (débito documentado no cabeçalho do cull3d);
  3. **G4 — skin/inventário do Distrito do Templo Antigo** (hoje template industrial genérico;
     Docs/Priadus_Pantano_5x.md §"Pendências honestas");
  4. **G5 — unificação dos dois templos** (herói Angkor × POI da vitrine — decisão do Lucas).

## Checklist do cânone (regras do roadmap)

- [x] Bioma completo e coerente (grama/lama/musgo/água/terminal — cada setor com a gramática
  do seu cânone)
- [x] Triângulos medidos antes/depois (bit a bit: 0 delta no mesmo main)
- [x] Testes executados (5 gates novos + 68/68 da bateria + 2.575 da suíte completa)
- [x] Nenhum marco saiu do cenário para ganhar FPS (custo zero, nada removido)
- [x] Um PR por frente
- [ ] Veredito no moto g(100) do Lucas em gcodegames.top (pendente — validação humana)
