# KhaaosVille — Referência de desenvolvimento dos mundos

**Fonte primária:** `KhaaosVille—Ref.Mundos.docx` anexado pelo produto.
**Fontes de paridade:** `game-runtime/src/shared/worldFaunaFlora.js`, `game-runtime/Mundos`, `docs/FASE66_CENARIO_MUNDOS_DOCX.md` e os testes canônicos do runtime.
**Uso:** referência de implementação para layout, clima, fauna/flora, pontos de interesse e validação UE5. Não substitui decisões de arte, level design ou o Editor.

## Contrato global

Os cinco mundos operacionais são CIGKV, Barburhen (W1/C1), Priadus (W2/C2), Ckesalth (W3) e Arukheea (W4). O runtime usa 100 operadores e partidas de 600 segundos, com cinco fases de 120 segundos no contrato compartilhado; Barburhen também possui a descrição específica do DOCX de “Água da Morte”, com fechamento em direção ao Parque Abandonado.

Regras anti-invenção: respeitar a identidade de cada bioma, não importar fauna/flora de outro mundo sem fonte canônica, e tratar proibições como gates de revisão. O SSOT de fauna/flora contém as regras `R-SC-*` e os nomes operacionais usados pelas ferramentas.

## CIGKV — Campo de Instrução de Guerra / Vila Militar

É a vila militar abandonada e o campo de instrução. Os setores canônicos são Pátio de Armamento (zona neutra circular limpa), Proving Grounds, Parque Abandonado com árvores antigas, riachos e rochas, Urbano Denso com casas dos oficiais e Terminal ZEX com praça limpa. O parque concentra vegetação alta; o pátio não recebe vegetação invasiva.

Fauna/flora e elementos: árvores antigas, boulders, tendas, mastros, holowalls, anel de pátio, pneus, arquibancada, unidades de ventilação e casas dos oficiais com musgo baixo. O contrato canônico registra 15 terminais ZEX. Gate principal: não colocar vegetação dentro do pátio neutro.

## W1/C1 Barburhen — Mundo da Destruição

Bioma urbano pós-guerra tomado por floresta, musgo e gramas, concreto e asfalto degradados, chuva ácida e fumaça. Os setores são:

| Setor | Fração | Papel |
|---|---:|---|
| Área Urbana e Comercial | 2/8 | casas, lojas sem portas, mensagens/hologramas de batalha |
| Setor Industrial | 3/8 | desembarque do trem, fábricas, galpões e áreas elevadas |
| Parque Abandonado | 3/8 | centro aberto do Ring, coreto, lago seco rachado e bancos quebrados |
| Zona de Extração | — | borda norte/estação ferroviária e extração final |

A implementação UE5 deve usar origem no Parque Abandonado, extensão de referência `±25.000 cm` e o anel “Água da Morte”: início em 250 m, fechamento em 60 s de espera + 600 s de duração, raio final de 40 m no contrato de controlador. O clima de todas as fases de Barburhen é `AcidRain`. Há **8 spawns**, todos no Industrial/desembarque, e **15 ZEX** concentrados no Industrial conforme o DOCX/configuração consolidada.

Fauna: abutres e chacais sobre os caídos, cães raivosos e ratos; a chuva ácida é o hazard, não um céu limpo ensolarado. Flora/props canônicos: `deadtree`, `moss`, `grasstuft`, `gazebo`, `brokenbench`, `drylake`, `rubble`, `burntcar` e `collapse`.

## W2/C2 Priadus — Floresta da Escuridão

Selva hostil, pântanos, neblina alucinógena e flora carnívora. O lago fica dentro da Área Pantanosa, com pequenas ilhas e pontes em deterioração na borda. Os demais setores são Bosque de desembarque, Área de Caça + Templo Antigo e Zona de Extração/matadouro.

Fauna e cenografia: jacarés/crocodilos do pântano, abutres, chacais, corpos apodrecendo como lore; plantas carnívoras, mangues, sacos de esporos, raízes, troncos caídos, coral, passarelas, névoa, lago, lama, templos, totens e estátuas. Não mover o lago para outro setor.

## W3 Ckesalth — Deserto das Almas Esquecidas

Deserto árido com Resort Abandonado, Vilarejo dos Beduínos, Refinaria de Petróleo central e Cemitério de Areia. Deve conter lagoas de petróleo em chamas, fumaça tóxica, areia movediça e palmeiras derrubadas nos setores de areia. O skyline do resort não pode introduzir montanhas ou mar: somente deserto e palmeiras caídas.

Fauna e elementos: abutres circulando baixo o Cemitério de Areia; dunas, tendas, fogueiras, ossos, torres/tanques/pipelines da refinaria, lagoas de óleo, areia movediça e paredes do resort. A areia movediça deve permanecer no setor canônico.

## W4 Arukheea — Ilha dos Gritos Calados

Ilha pirata canon-pura, sem identidade “quantum”, com Bosque dos Perdidos/chalés de palha, Prisão do Sol da Noite, Fábrica/Cemitério das Baleias e Marina Fantasma. Os chalés são destruídos pelo fogo. A prisão usa grades enferrujadas, arame farpado, cercas em curto e faíscas; não usar painéis solares nem horta. A fábrica de óleo de baleia é enferrujada, tem chaminé fumegante e barris em chamas na marina.

Fauna: tubarões no mar e aves carnicentas voando baixo sobre o Cemitério das Baleias. Props: palmeiras, chalés queimados, muros/prisão, torre, helicóptero, farol, arame, costelas de baleia, fábrica, naufrágio, barris e ossos.

## Checklist de implementação UE5

- [ ] Conferir origem, escala do mapa, KillZ, colisão e navegação no Editor.
- [ ] Validar setores e pontos de interesse contra este documento e `worldFaunaFlora.js`.
- [ ] Barburhen: 4 setores, 8 spawns somente Industrial, 15 ZEX, chuva ácida, Parque como centro do anel.
- [ ] Priadus: lago, ilhas e pontes deterioradas dentro da Área Pantanosa.
- [ ] Ckesalth: refinaria, óleo em chamas, fumaça e areia movediça; skyline sem montanhas/mar.
- [ ] Arukheea: prisão sem painéis solares/horta; fábrica, chaminé, barris em chamas, tubarões e aves baixas.
- [ ] Executar cook/AutomationTest com runner UE5.8; o código engine-less não comprova iluminação, materiais, Niagara, draw calls ou FPS reais.
- [ ] Registrar qualquer divergência como decisão de level design, nunca “corrigir” por invenção.

## Fonte e manutenção

O DOCX original permanece anexado fora do checkout; a integração anterior está documentada em `docs/FASE66_CENARIO_MUNDOS_DOCX.md`. Ao alterar o DOCX ou o cânon, atualizar primeiro `worldFaunaFlora.js`, os testes de fidelidade e esta referência na mesma mudança.
