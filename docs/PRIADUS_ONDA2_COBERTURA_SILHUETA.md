# Priadus Onda 2 — cobertura de setor (D1) + kit de silhueta (C2)

**Frente:** Missão Priadus (gráficos, prioridade do Lucas) — referência de
qualidade **CIGKV Onda 2** aplicada a W2.
**Data:** 2026-12-29 (medido no estado "antes" e "depois", seed `escala-cigkv`).
**Cânone:** `shared/worlds.ts` W2 Priadus — Floresta da Escuridão
("selva hostil, neblina, pântanos, flora carnívora, jacarés"; DOCX W2: lago
com pontes em deterioração e ilhotas — R-SC-06). Roadmap PhD 2026-12,
sequência "mundo por mundo", item 4: *Priadus 5× — lago, pontes
deterioradas, templo Angkor, névoa, fauna e flora da floresta*.

## Diagnóstico (medido, não estimado)

O estado anterior de Priadus tinha os dois sintomas que motivaram o Onda 2
do CIGKV (2026-12-16):

| Métrica (tier low, seed escala-cigkv) | Antes |
| --- | --- |
| Itens de dressing | 83 |
| NN mediano do dressing | **27,9 m** (outras seeds 25,4 / 25,1) |
| Cobertura de setor | **zero** (sistema era Barburhen/CIGKV) |
| Estruturas grandes | caixa + tampa plana (leitura maquete) |
| Draws / tris do dressing | 450 / 11.210 |

A selva lia "chão pintado" entre os marcos heróis (que já existiam: templo
Angkor, lago herói, matadouro, vitrine do corredor, camada de pântano da
Fase 12.2) — a densidade de solo entre eles não fechava a lição da #515
("escala sem densificação gera mundo cinza").

## Mudanças

1. **D1 — cobertura de setor de Priadus** (`districtsPlan.js`):
   `PRIADUS_SECTOR_COVER_MIX` com bioma próprio por setor — Área Pantanosa
   lama+musgo, Bosque serapilheira+musgo, Área de Caça (desembarque)
   musgo+serapilheira, Templo Antigo pedra com limo dominante. Paleta P1.3
   (5 cores dominantes) sem neon. O plano puro `sectorCoverPlacements`
   passa a aceitar `scenarioId: 'Priadus'` (seed própria; Barburhen e CIGKV
   byte a byte intactos). **Cânone R-SC-06 preservado por exclusão radial:**
   nenhum disco a <15 m do lago herói (-125,-125)×√5 (const
   `PRIADUS_HERO_LAKE`); Terminal ZEX (distrito 4) e praça central r 46 sem
   cobertura; corredor do desembarque usa a mistura do distrito 2.
2. **C2 — kit de silhueta** (`districts3d.js`): o plano puro
   `cigkvSilhouetteKit` (mundo-neutro, deriva do layout) passa a ser
   materializado também em Priadus com identidade própria — plinto/cornija/
   parapeto em **pedra do templo com limo (#6e6455, grão)** e telhados de
   duas águas em **madeira podre da selva (#5c4a33)** — as "ruínas
   tecnológicas tomadas pela selva" e o POI Templo Antigo passam a ler como
   a mesma civilização. Sem collider novo (paridade por construção:
   rodapé ≤0,5 m no tornozelo, cornija/telhado ≥2,2 m).
3. **Wiring** — `buildDistrictDressing` liga as duas camadas para Priadus
   (`priadus-sector-cover` 1 draw instanciado; `priadus-silhouette-kit` 2
   draws fundidos; registry `sectorCoverCount`/`silhouettePieces`).

## Medições depois (gate da frente, pinado em `test/priadus-onda2-cobertura.test.js`)

| Métrica (tier low, seed escala-cigkv) | Antes | Depois |
| --- | --- | --- |
| NN mediano dressing+cobertura | 27,9 m | **8,6 m** (gate ≤16) |
| Discos de cobertura no low (density .7) | 0 | 873 (1 draw, 2 tris/disco) |
| Peças de silhueta | 0 | 52 (2 draws, 624 tris) |
| Draws do dressing | 450 | 453 (família nova 3 ≤ 4) |
| Tris do dressing | 11.210 | 13.580 |
| Discos dentro do lago herói | — | **0** |

Outras seeds verbatim: `priadus-onda2-a` NN 25,4→8,2 / 873 discos / kit 48;
`priadus-onda2-b` NN 25,1→7,9 / 873 / kit 41 — o gate fecha em qualquer seed.

## Orçamento Fase 11 + baseline static-merge (régua do arquivo)

A família nova é de **3 draws** (1 cobertura instanciada + 2 kit fundido)
e +~2,3/2,8/3,0k tris nos tiers low/medium/high (seed 555). A folga do teto
de Priadus de 2026-12-18 (~245k medido → 260k) já tinha sido consumida por
frentes anteriores (#632 fauna, névoa), então a catraca sobe na régua do
próprio `perfBudget3d.js` (+~5% sobre o medido): low 274k, medium 366k,
high 436k — draws intactos (1326/1437/1498 ≤ 1410/1550/1630, folga ≥6%).
O `BASELINE` do `mundos-draws-static-merge.test.js` é remedido com os
valores exatos pós-frente; `saved` da fusão intacto (329/355/366 ≥ savedMin).

## O que NÃO mudou

Nenhum marco saiu do cenário (regra dura do roadmap); 83 itens do dressing
intactos; lago/templo/matadouro/vitrine/heróis bit a bit; Barburhen e CIGKV
sem nenhum delta (testes próprios protegem); layout.colliders intocado;
gameplay/simulação intactos (cobertura e kit são visuais, sem collider).

## Aprendizado registrado (melhora constante)

- O Onda 2 do CIGKV não era exclusivo de mundo urbano: a gramática
  (discos de solo instanciados + kit fundido) transfere para mundos de
  natureza trocando só a paleta e os materiais — o custo continua 3 draws.
- A exclusão radial do lago herói via constante exportada
  (`PRIADUS_HERO_LAKE`) é o padrão para "marco herói sem cobertura": o
  plano puro e o builder 3D compartilham a mesma SSOT de coordenadas.
- Próximo passo natural da qualidade de Priadus (B2-equivalente): entrar na
  família de texturas `weatheredFamily` (`aged`) — pedra/madeira com
  variação de desgaste como CIGKV/Barburhen/Ckesalth/Arukheea já têm; hoje
  W2 usa cores sólidas nos `ST()` do registro de materiais.

## Como inspecionar

Server local do game-runtime → mundo Priadus: o chão entre os marcos lê
lama/musgo/serapilheira (discos orgânicos, não mancha lisa), os galpões e
quartéis do layout ganham plinto de pedra + telhado podre de duas águas, e
o espelho do lago herói (sudoeste, Área Pantanosa) continua limpo.
`scene.userData.sectorCover.name === 'priadus-sector-cover'` e
`scene.userData.silhouetteKit.name === 'priadus-silhouette-kit'` respondem
a frente em inspeção e2e.
