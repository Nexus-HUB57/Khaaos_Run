# Flora GLB — biblioteca de árvores-herói por mundo (v2)

Missão Lucas 2027-01-01 21:50 (12 h): aprimorar a flora end to end com
`.glb`, todas as árvores dos mundos, sem merge (Lucas), sem duplicar a
fila, estados separados.

## O que esta fatia entrega

- **Biblioteca v2**: 1 espécie-herói por mundo em
  `game-runtime/public/assets/models/flora-*.glb`, cadeia LOD0/1/2 num
  arquivo só (nodes `*_LOD<n>`, cena só com LOD0 — contrato de
  `extractGltfLods`), 1 material PBR alpha-MASK double-sided, atlas
  512² embutido (casca | massa foliar | cluster de folhas com alpha),
  origem no chão, Y-up, metros.
- **Gerador determinístico** `tools/flora/gerar_flora_glb.py` (Pillow,
  só offline): mesmo código → mesmos bytes; manifesto
  `flora-glb-manifest.json` com bytes/tris/dims/sha256 por espécie.
- **Vitrine julgável** `?floraGlb=1` (`floraGlbPreview3d.js`): as cinco
  espécies em fileira perto do spawn, LOD por distância, espécie do
  mundo atual no centro. Sem a flag, custo zero; GLB que falha não ganha
  substituto procedural.
- **Teste** `flora-glb-biblioteca.test.js`: manifesto × arquivos,
  orçamentos, contrato LOD, origem, flag e ciclo de vida da vitrine.

## Por que v2 (auditoria da v1)

A biblioteca v1 (gerada fora do repo) media 9.102–19.159 tris e
2,2–2,8 MB por espécie, sem LOD e com cards opacos — não cabia na
floresta instanciada do Low (Priadus ~246 árvores). A v2 impõe gate no
gerador e no teste: **LOD0 ≤ 4.500 tris, LOD1 ≤ 1.600, LOD2 ≤ 550,
arquivo ≤ 500 KB**.

| Mundo | Espécie | Bytes | Tris LOD0/1/2 | Dims (m) | sha256 |
|---|---|---:|---|---|---|
| CIGKV | Plátano de guerra | 431.284 | 3.652/1.436/482 | 6,5×8,4×7,4 | `26e78dc49150…` |
| Barburhen | Carvalho retomado pelo musgo | 385.576 | 3.648/1.260/468 | 9,4×7,9×8,7 | `c031c9721f2e…` |
| Priadus | Figueira estranguladora | 418.796 | 3.984/1.346/530 | 11,5×10,5×10,4 | `50c069c75089…` |
| Ckesalth | Acácia guarda-sol | 360.320 | 3.116/1.202/398 | 8,8×6,2×8,4 | `d5f6c5312f15…` |
| Arukheea | Palmeira costeira | 203.720 | 518/332/272 | 6,4×8,4×6,4 | `e2d35bc1f6a4…` |

Identidade por mundo segue os arquétipos de `vegetation3d.js`
(temperate/ghostwood/jungle/dry/palm): carvalho torto com musgo e
galhos nus, figueira com sapopemas/raízes aéreas/vinhas, acácia
guarda-sol seca, palmeira de tronco curvo anelado com cocos e saia de
frondes secas — nunca copa-blob genérica.

## O que esta fatia NÃO faz (próximos ciclos da missão)

- Não troca a floresta instanciada procedural (`vegetation3d` intacta):
  a troca exige veredito visual do Lucas na vitrine + baseline de
  presença/frametime (`Docs/Flora_Presenca_Ciclo.md`) antes.
- Não aumenta presença/densidade (decisão e orçamento do ciclo de
  presença), não mede FPS de telefone (veredito G100 do Lucas).
- Limites honestos da v2: copa ainda é card com alpha (não folha
  individual), palmeira é a espécie mais leve/esparsa da biblioteca,
  atlas 512² é o compromisso do orçamento de bytes.

## Regenerar

```bash
python3 tools/flora/gerar_flora_glb.py game-runtime/public/assets/models
```

Regenerar muda os hashes: o teste falha até o manifesto acompanhar —
é o gate funcionando, não ruído.
