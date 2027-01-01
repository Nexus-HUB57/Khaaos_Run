# Auditoria flora/gráficos — prioridade 12 h (2026-12-31)

Ordem do Lucas: otimização de terrenos ainda dependente de textura,
dureza e modelagem; próximas 12 horas com prioridade de **flora** —
cada detalhe, especificidade e metro do perímetro, estruturas, prédios,
casas, pedras, arbustos e árvores otimizados nível Devs PhD. FreeFire e
GTA VI são referências de régua, não molde: ambientes próprios, melhores
na identidade de cada mundo. Ciclos produtivos: fazer → validar →
testar → corrigir → PR (merge e veredito G100 do Lucas).

Coordenação sem duplicar: Team Builder / Eva / Adan / Forge3D /
Nemotron disponíveis no ecossistema. Esta frente (Ben2) fica com
**flora procedural + integração de cull/LOD**; frentes com dono nomeado
não são tocadas. Nemotron é modelo de linguagem/multimodal — não é
ferramenta de gráficos/terreno e nenhum uso dele é simulado aqui;
onde servir um dia (NPC/diálogo server-side) exige auditoria de
licença/custo própria.

Base auditada: main `3430c482`, fila zero no início.

## Ciclo 1 (esta PR) — massa de flora soldada: causa provada

A copa/arbusto lia faceta dura ("Roblox") por três defeitos compostos,
medidos na geometria real (seed 7, cinco arquétipos × detail 0/1):

1. `mergeGeoms` devolve geometria **non-indexed** e o código chamava
   `computeVertexNormals()` para "alisar" — sem índice, isso devolve
   normal de **face**, o contrário da intenção.
2. `deformOrganic` deslocava cada vértice ao longo da normal da face,
   **rachando cópias coincidentes**: no detail 0 restavam **zero**
   vértices coincidentes (todas as cópias separadas = cracks).
3. Grão de cor por **índice** + volume por luz com normal de face:
   cada cópia coincidente ganhava um tom (retalho).

Divergência medida entre cópias coincidentes, antes: normal até
**1,88**, cor até **0,78**. Correção: deformação radial a partir do
centro (cópias soldadas), `smoothNormalsByPosition` (média por posição
coincidente), grão espacial e cor calculada depois da solda.
Depois: divergência **0/0** em tronco, copa, arbusto, pedra, tronco
caído, toco e samambaia, nos cinco mundos — com **tris, draws e
contagens idênticos** (pinados no teste) e zero custo por frame.

Limite honesto: massa lisa sem textura de folha continua dependendo da
textura procedural 128² única (foliage/bark) — é o ciclo 2, não está
resolvido aqui. Veredito visual é do Lucas no G100.

## Pendências identificadas (ordem dos próximos ciclos)

### Textura / material (dependência nomeada pelo Lucas)
- `floraTexture`: só 2 tipos (foliage/bark), 128², mesma para os cinco
  mundos; `bumpMap` é a **mesma textura sRGB** do `map` (bump deveria
  ser linear); anisotropia fixa 2 mesmo em preset alto.
- Ciclo 2: identidade de folha/casca por mundo (musgo Barburhen, folha
  larga úmida Priadus, folha seca miúda Ckesalth, fronde Arukheea,
  temperada CIGKV), bump linear próprio, tamanho/anisotropia por
  preset sem custar o Low, prova de repetição não visível.
  **Entregue em PR empilhada sobre a do ciclo 1** (`floraTextures3d.js`):
  causa medida — 2 texturas genéricas 128² p/ 5 mundos, bumpMap era o
  mesmo objeto sRGB do map, tronco sem bump, anisotropia fixa 2 e casca
  com costura de tile (salto de borda 25,8 × gradiente interno 19,3 =
  1,34). Depois: 10 identidades folha/casca (hash distinto, viés medido:
  Ckesalth R>G seco, Barburhen/Priadus G>R musgo/úmido), bump R8 linear
  próprio alinhado ao albedo, tronco com bump, tile por frequências
  inteiras + carimbo com wrap (salto/gradiente ≤1,04 nos 10), preset
  Low copa 128²/aniso 2 intactos e conjunto Low 147.446 B com mips
  contra 174.760 B do par antigo (−15,6%; casca Low 96² de baixa
  frequência financia os bumps), medium 192²/aniso 4, high 256²/aniso 8,
  cache de um conjunto (mundo+preset) com dispose na troca. Pin antigo
  "casca 128²" atualizado p/ a nova representação, invariantes (SD,
  aniso Low, cache) intactos. Limite honesto: textura isolada aprovada
  em folha de prova não é veredito no jogo — G100 do Lucas pendente;
  folha continua sem lâmina/recorte (ciclo 3).

### Modelagem / dureza
- Copa ainda é blob icosaédrico deformado (20/80 tris): silhueta
  orgânica melhorou com a solda, mas folha não tem lâmina/recorte.
  Ciclo 3: cards de folha com alphaTest só na casca externa da copa
  (financiado por tris do miolo), por arquétipo.
- Dureza é binária (collider sim/não); não há HP/penetração/destruição
  por material nos módulos auditados. Ciclo próprio com design do
  Lucas/Ben1 — não inventar regra aqui.
- Palmeira: fronde é cone achatado (lâmina sem folíolos no campo
  global; folíolos existem no dressing de distrito e escapam do merge).

### Estruturas / integração (auditoria paralela)
- **Histerese de cull invertida** (`cullDecide`): visível esconde em
  `dist ≥ radius`, escondido reabre em `dist < radius+8` → flicker
  garantido na banda (ex.: prop 110–118 m alterna a cada passe).
  Correção de sinal + teste de banda = ciclo imediato seguinte.
- Célula fundida de 150 m (`mergeStaticCells`) derrota o cull:
  bounding sphere de até ~106 m de raio submete tris/sombra com centro
  a ~216 m. Célula menor ou distância à AABB, com A/B medido
  (draws/tris/casters) em Barburhen Low seed 555 e CIGKV Low.
- GLTF `clonePath` desfaz instancing pós-load (1 clone por placement,
  fora de merge/chunk); barril já prova o caminho instanciado.
- Sombra duplicada: shadow map real + discos de contato; scrub
  alphaTest sem `customDepthMaterial` projeta retângulo sólido.
- Overdraw de solo empilhado e stagger de patches sem teto
  (`y=.018+i*.0009`).
- Flora sem LOD dinâmico (só grama e barril): detalhe fixo de build ou
  cull binário = pop na fronteira. Barburhen/Priadus sem `cloudCull`.

## Régua de cada ciclo
- Um PR por ciclo, causa provada medida, gate sem enfraquecer, CI
  fechado no head exato, prova visual antes→depois, estados separados
  (mergeado × deploy × ao vivo × CI), nenhum marco removido p/ FPS,
  Low nunca sacrificado, identidade por mundo pinada em teste.
- FPS só com medição; número de simulador é rotulado simulador.
