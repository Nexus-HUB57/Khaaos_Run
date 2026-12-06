# P0 — Fase 0: Auditoria visual de base — Khaaos Run

Documento de auditoria visual de base dos gráficos e cenários do Khaaos Run, em nível Devs PhD. Somente leitura: nada aqui altera código, arte ou configuração do jogo.

## Fontes

- Repositório: [Nexus-HUB57/Khaaos_Run](https://github.com/Nexus-HUB57/Khaaos_Run), público, branch `main`, criado em 2026-07-06.
- Plataforma: [gcodegames.top](https://gcodegames.top) — o jogo já roda como Battle Royale 3D CIGKV, com 5 mundos jogáveis.
- Referências gráficas canônicas do usuário: `Khaaos_Ville___Ref._Mundos_1_2bgf.pdf` — Khaaos Ville, vila militar abandonada, casas dos oficiais; Barburhen detalhado; Priadus; Ckesalth; Arukheea; fauna do jogo.
- README do repositório, seções de Vertical Slice CIGKV, qualidade de assets 3D, runner GPU UE5.8, realismo de avatares, performance/FPS, otimização visual de Priadus e Ckesalth, Mundos W1–W4, Trem do Zu e roadmap.

## Verificação do repositório

Verificado via API do GitHub em 2026-12-06: repositório público, `main`, último push em 2026-12-06T21:12:37Z, 1.199 commits, linguagem principal C++, 0 stars, 0 forks, 8 issues abertas, sem licença. Branch base desta PR: `main` no SHA `82f84c9fd0a14b7fb297c595f54f2d4b98ed186b`.

## Verificação da plataforma (por texto da página)

`gcodegames.top` apresenta "Khaaos Run // Battle Royale 3D — CIGKV", controles WASD/mouse, `RMB` mira precisa, `SHIFT` correr, `ESPAÇO` saltar, `R` recarregar, `E` coletar, `Q` habilidade, `H` medkit, `G` granada, `F` gloo, `ESC` liberar mouse, protocolo de inserção ZU-01, escolha do teatro de operações entre os cinco mundos e operativo canônico Khael Vance, Fuzileiros, especialista em CQB e incursão, modo Squad com DBNO.

## Limite da leitura do PDF

A camada de texto completa do PDF foi lida. As imagens de referência (modelos de vila, resort, refinaria, prisão, fábrica, cemitério de baleias, animais) chegam apenas como legendas — "Modelo de resort", "Modelo Refinaria", "Referência 1/2", etc. — e não foram inspecionadas visualmente quadro a quadro. Portanto, a bíblia da Fase 1 (documento P1) trava o que o texto do PDF determina; nenhum detalhe visual extraído apenas de imagem foi afirmado como confirmado.

## P0.1 — Baseline por mundo

### CIGKV — Campo de Treinamento / Khaaos Ville

- **Pronto:** é o mundo jogável hoje na plataforma. Runtime 3D web em `gcodegames.top`, com inserção Zu, seleção de operativo (Khael Vance) e modo Squad/DBNO. No PDF e no README, o CIGKV tem o ciclo completo em lógica: Zu 1 caminhão, Zu 2 capotamento, Zu 3 queda na água, Vitalidade, Bankhaoos com 1.000 KRC, ZEX com 15 terminais de luz azul, Forja e Transferência de 20% + Token de Veterano para o top 50.
- **Parcial:** Vertical Slice de personagens versionado no README (Kane + Zheers Base, 180 cm, T-pose, retarget Mixamo, receitas master PBR de pele/tecido/cabelo, 16 retratos WebP realistas no lobby, presets Low→PhD, DLSS/FSR/XeSS/TSR, Dynamic Resolution, LOD em 5 níveis). O PDF trava a referência de base: "Khaaos Ville — Campo de Instrução de Guerra (Vila Militar) — Modelo da Vila abandonada de Casas dos oficiais".
- **Pendente:** `.uasset`/`.umap`, screenshots e métricas de GPU explicitamente "não medidos" no sandbox do README; captura no Editor só com runner licenciado. Não foi confirmado se o modelo de Khael Vance no runtime web é o hero do Vertical Slice ou um placeholder procedural.
- **Evidência de identidade no PDF:** vila militar abandonada, casas dos oficiais. É a única referência visual canônica de CIGKV no PDF — e é ela que deve dominar a cena, não um cenário genérico militar.

### Barburhen — W1/C1, Mundo da Destruição

- **Pronto:** o mundo mais documentado do PDF, com layout, sistemas e dados completos em lógica. Setores oficiais: Área Urbana e Comercial 2/8, Setor Industrial 3/8, Parque Abandonado 3/8 no centro, Estação Ferroviária como extração no norte. Origem do level no centro do Parque `(0,0,0)`. Dinâmica "Água da Morte": anel de 250 m para 40 m em 10 min (60 s de delay + 600 s de fechamento), fora do anel dano contínuo e medo em alta, chuva ácida de −1% de Vitalidade/10 s sem colete. Inventário oficial: 8 spawns (só no Industrial, sul), 2 bunkers, 5 tanques, 10 sniper points, 2 hospitais, 3 delegacias, 15 ZEX, 3 loot caches, 1 ring center. Classes C++ entregues segundo o PDF: `ABarburhenRingController`, `ABarburhenAcidRainVolume`, `ABarburhenMapBuilder`, `ABarburhenSectorVolume`, com DataTables `DT_Barburhen_MapPoints` e `DT_Barburhen_WorldConfig`, mapa em OBJ/MTL + glTF e SVG detalhado.
- **Parcial:** arte mínima prevista no próprio PDF como placeholder — cubos/BSP para prédios, containers para o industrial, planos verdes mortos para o parque, linhas para os trilhos, decals de rachadura + fog + post-process esverdeado para a chuva ácida. Ou seja: o mapa lógico está completo; o mapa visual final não está.
- **Pendente:** Landscape + meshes no Editor, save do `.umap` no UE5, AI de cães e ratos (prevista como fase seguinte no PDF), desabamentos e corpos como arte final.
- **Evidência de identidade no PDF, decisiva:** "A cidade deve parecer abandonada, com a floresta tomando a cidade, musgo e gramas por todos os lados, pouco concreto, pouco asfalto." Parque Abandonado com coreto central com 1 coluna tombada, lago seco de barro rachado, árvores mortas sem folhagem, bancos quebrados, caminhos em cruz, corpos estáticos que não despawnam. Urbano com shopping saqueado, Torre A, prédios inacabados, farmácia, bloco habitacional, ruas rachadas. Industrial com galpões, silos cilíndricos, containers empilhados, guindaste, caixa d'água. Extração na estação, com trilhos paralelos, bilheteria, torre de controle e plataformas.

### Priadus — W2/C2, Floresta da Escuridão

- **Pronto:** cânone e setores travados no PDF. Setores: Área Pantanosa 2/8, Bosque 3/8 (desembarque), Área de Caça + Templo Antigo 3/8, Zona de Extração no matadouro. Dinâmica "Emboscada Verde", anel fecha no templo.
- **Parcial:** otimização por `THREE.InstancedMesh` já feita segundo o README (seção de otimização visual Priadus/Ckesalth), com troncos de mangue, copas, domos de coral, tubos, anel d'água, templo e neblina de esporos preservados.
- **Pendente:** variação visual — a otimização agrupou instâncias repetidas, mas não provou variedade — e fidelidade/validação em Editor/UE5.
- **Evidência de identidade no PDF, decisiva:** "O mundo deve ter um lago, onde deve haver pontes em deterioração, com pequenas ilhas espalhadas." Selva hostil, neblina alucinógena, pântanos, flora carnívora, jacarés. "Abutres, Chacais e Corpos Apodrecendo. Esqueletos e corpos apodrecendo em meio às folhagens." Teste de sanidade mental diante do invisível.

### Ckesalth — W3/C3, Deserto das Almas Esquecidas

- **Pronto:** cânone e setores travados no PDF. Setores: Resort Abandonado 3/8, Vilarejo dos Beduínos 2/8, Refinaria de Petróleo 3/8 no centro, Zona de Extração em expedição. Dinâmica "Assassino Silencioso", anel fecha na Vila Sombria sob fumaça tóxica a partir de 5 min.
- **Parcial:** otimização por `THREE.InstancedMesh` já feita segundo o README, com mesas estratificadas, colunas de destilação, dunas, chaminé, chama emissiva, `flameFlicker` e partículas pooled preservados.
- **Pendente:** variação visual e atmosfera de calor — mesas e dunas instanciadas tendem a parecer cópias — e fidelidade/validação em Editor/UE5.
- **Evidência de identidade no PDF, decisiva:** "Deserto árido, lagoas de petróleo em chamas, fumaça tóxica, areia movediça e palmeiras derrubadas nos três setores de areia. Os caídos são alimento dos abutres, que circulam o Cemitério de Areia." E, sobre o resort: "Modelo de resort abandonado, mas sem as montanhas e o mar ao fundo, apenas deserto e palmeiras caídas." Essa negação é canônica: nada de montanha, nada de mar em Ckesalth.

### Arukheea — W4/C4, Ilha dos Gritos Calados

- **Pronto:** cânone mais distinto do PDF, descrito como "canon-puro". Setores: Bosque dos Perdidos 4/8, Prisão do Sol da Noite 3/8, Fábrica / Cemitério das Baleias 1/8, extração final no heliporto da torre. Dinâmica "Tsunami", anel fecha na Prisão. Frase de lore travada no PDF: "quem não sobe no helicóptero torna-se 'grito calado'".
- **Parcial:** elementos listados no PDF e no F48 — chalés de palha, chalé queimado, barril de óleo, torre da prisão, helicóptero, fábrica de óleo de baleia — mas sem a cobertura de otimização gráfica citada no README para Priadus/Ckesalth. É o mundo com menos cobertura de otimização documentada.
- **Pendente:** fidelidade/validação em Editor/UE5 e a maior parte da modelagem nova.
- **Evidência de identidade no PDF, decisiva:** "Ilha pirata canon-pura: a identidade 'quantum' da Singularidade saiu dos distritos — no lugar, chalés de palha em ruínas/destruídos pelo fogo, a Prisão do Sol da Noite monumental com torre de ameias, grilhões vazios e o helicóptero de fuga, a fábrica de óleo de baleia enferrujada com chaminé fumegando, barris de óleo em chamas na marina, tubarões no mar e aves carnicentas em círculo baixo sobre o Cemitério das Baleias. Pressão hidráulica e claustrofobia em céu aberto." E ainda: "criar um ambiente mais rústico e degradado, grades enferrujadas nas janelas, sem painéis solares ou horta, com tom mais ameaçador, com mais arames farpados, cercas em curto-circuito e faíscas, etc." As negações também são canônicas: nada de painel solar, nada de horta.

### Trem do Zu — espinha visual

- **Pronto, segundo o README:** F67–F72, trem real de 10 vagões × 10 operativos, chegada em cadência de 5 s por vagão, locomotiva com pantógrafo e bogies, ~200 peças em ~17 draw calls, assentos individuais com identidade do operativo (lugar 0 = âmbar, o do jogador), vagão de armamentos com loot real, 96 rodas sem deslizamento, farol volumétrico, faísca do pantógrafo, vidro real, estação 10×10, passageiros anatômicos sentados com respiração/micro-olhar, POV interior com tecla X, orçamento de 147 draw calls pinado por teste, protocolo `ZU_VEHICLE_ENTRY_V1` de 2.200 ms.
- **Pendente:** o trem é o mesmo em todos os mundos. A viagem precisa mudar por mundo — paisagem pela janela, luz, som e estação — senão o momento mais cinematográfico do jogo vira repetição. Esse ponto é tratado mundo a mundo no documento P1.

## P0.2 — Inventário de repetição: o que se repete, onde, e por que destrói identidade

1. **Mesma névoa, mesma luz, mesma LUT nos 5 mundos.** O PDF trava névoas diferentes por mundo — chuva ácida esverdeada em Barburhen, neblina alucinógena em Priadus, fumaça tóxica em Ckesalth, névoa marinha em Arukheea — mas, no estado atual relatado pelo usuário, a atmosfera não diferencia os mundos na prática. Consequência: o jogador não sabe onde está sem ler o HUD. É o sintoma mais grave, porque luz e névoa são o que se vê antes de qualquer asset.
2. **Lotes `InstancedMesh` idênticos sem variação.** Priadus (troncos/copas de mangue, domos de coral) e Ckesalth (mesas estratificadas, dunas, colunas de destilação) foram otimizados por instanciamento, sem regra de variação provada. Consequência: o olho detecta cópia em segundos, e a "otimização" vira o próprio defeito visual.
3. **Abutre reutilizado como fauna genérica.** O abutre aparece em Barburhen, em Priadus e em Ckesalth (Cemitério de Areia). Consequência: um animal que deveria ser assinatura de morte e abandono vira ruído de fundo igual em três mundos. Regra corretiva na P1: abutre é fauna de fundo, nunca hero, em mais de um mundo.
4. **Blocos urbanos genéricos compartilhados entre CIGKV e Barburhen.** Vila militar abandonada (CIGKV) e cidade pós-guerra (Barburhen) usam o mesmo vocabulário de prédio/container/rua rachada se não houver material e marco próprios. Consequência: treino e primeiro mundo oficial parecem o mesmo mapa com outra luz.
5. **Vegetação e chão genéricos sem material assinatura.** Musgo e grama são a identidade de Barburhen no PDF ("musgo e gramas por todos os lados, pouco concreto, pouco asfalto"), mas sem material próprio de musgo em rachadura, disco de musgo e barro rachado, viram "verde genérico". O mesmo vale para areia de Ckesalth (sem brilho de óleo e sem palmeira caída) e folhagem de Priadus (sem esqueleto e corpo apodrecendo em meio à folhagem).
6. **Corpos e esqueletos como decal genérico.** O PDF exige corpos estáticos que não despawnam em Barburhen e corpos apodrecendo e esqueletos em meio à folhagem em Priadus. Se forem o mesmo corpo genérico nos dois mundos, perde-se a diferença entre "cidade que morreu ontem" e "selva que come os mortos há anos".
7. **Trem do Zu idêntico para todos os destinos.** O ingresso é o mesmo filme cinco vezes.
8. **Chão, pedra e madeira sem assinatura por mundo.** Pedra de templo (Priadus), mesa estratificada (Ckesalth), pedra da prisão (Arukheea), concreto quebrado com musgo (Barburhen) e concreto militar com holowall (CIGKV) precisam de materiais distintos. Hoje, sem essa separação, qualquer pedra serve para qualquer mundo — e é exatamente isso que o usuário percebe como repetitivo.

## P0.3 — Paleta dominante atual por mundo (observada, não travada)

Não há baseline de paleta medida por screenshot ao vivo nesta fase de leitura — apenas leitura de texto da página. O que segue é a paleta **implícita hoje**, inferida do PDF e do README, e é justamente o diagnóstico de repetição:

- **CIGKV:** cinza militar + verde-oliva + azul de HUD/ZEX, sem um ciano holográfico dominante na cena. Diagnóstico: paleta de "jogo militar genérico".
- **Barburhen:** cinza de concreto + verde morto + esverdeado de chuva ácida, mas sem o verde vivo do musgo como cor dominante. Diagnóstico: cinza sobre cinza, com o verde-ácido só no post-process.
- **Priadus:** verde escuro de selva + névoa clara, sem uma cor de esporo que identifique a neblina. Diagnóstico: verde genérico de floresta.
- **Ckesalth:** areia pálida + ferrugem, sem o laranja de chama como luz principal. Diagnóstico: deserto genérico, indistinguível de qualquer mapa de deserto.
- **Arukheea:** pedra cinza + mar azul, sem o contraste palha queimada / ferrugem / óleo em chamas. Diagnóstico: ilha genérica, sem a prisão como cor.

A paleta travada na P1 substitui essa paleta implícita. As cores hexadecimais da P1 são **decisões de design a aplicar**, não medições de screenshots atuais.

## P0.4 — Draw calls e FPS real (antes da captura ao vivo)

- **Verificável por texto do README, não por medição:** Trem do Zu com orçamento de 147 draw calls pinado por teste; ~200 peças em ~17 draw calls. FPS de 217,91 e p95 de tick de 4,589 ms citados no README são, pelo próprio README, "server-equivalente do proxy determinístico", não FPS de tela, e a simulação citada é de 60 operadores/mundo por 30 s, com pior mundo Barburhen. Não devem ser usados como evidência de performance gráfica.

## P0.5 — Fase 0 ao vivo em gcodegames.top (2026-12-06, 18:33–19:10 -03)

Captura ao vivo concluída em 06/12/2026, entre 18h33 e 19h10 (America/Sao_Paulo), somente leitura: sem login, conta, compra ou alteração de configuração — apenas foi ligada e depois desligada a exibição de FPS do próprio jogo para medir desempenho.

### O que carregou

Título da aba: "Khaaos Run // Battle Royale 3D — CIGKV". Carregou a tela "PROTOCOLO DE INSERÇÃO ZU-01", com teatro de operações (CIGKV — Arena de Treinamento; Barburhen — O Mundo da Destruição; Priadus — A Floresta da Escuridão; Ckesalth — O Deserto das Almas Esquecidas; Arukheea — A Ilha dos Gritos Calados), operativo Khael Vance, seed "CIGKV-3D-01", botões "APERTAR CINTO (+60 armadura, −10% vel.)" e "SALTAR NO CAOS (+18 armadura, +15% vel.)". O texto do modal diz que "A arena CIGKV permanece como treino. Barburhen, Priadus, Ckesalth e Arukheea são os mundos oficiais da campanha." e "FASE ALISTAMENTO // INSCRITOS 0".

### O que é jogável hoje

Os 5 mundos são jogáveis na plataforma — a seleção não leva só ao CIGKV. Em cada um, "SALTAR NO CAOS" abriu uma partida real (vagão/trem, queda, timer de 10:00, 13 VIVOS, anel/pulso, seed sempre "CIGKV-3D-01"): CIGKV (URL base), Barburhen (`?scenario=barburhen`), Priadus (`?scenario=priadus`), Ckesalth (`?scenario=ckesalth`) e Arukheea (`?scenario=arukheea`). A seleção de Ckesalth travou duas vezes no seletor ("target_blocked"), e foi contornada usando a rota `?scenario=` do próprio site, já observada nas seleções anteriores. Em CIGKV o jogador foi eliminado em #2, com 0 abates; em Arukheea também foi nocauteado. Em todas as partidas o número de vivos caiu muito rápido (em CIGKV: 13 → 7 → 3 → 1 em cerca de 2 minutos).

### Screenshots descritas por mundo (todas capturadas após o salto, no mesmo trajeto: vagão → salto → pouso)

- **CIGKV:** crepúsculo laranja-vermelho, sol enorme e baixo, montanhas vermelhas ao fundo, terreno arenoso marrom, prédios baixos escuros em blocos, pilar cilíndrico prateado alto à direita, silhuetas pretas pequenas ao longe; em 1ª pessoa, pistola preta blocosa e joelhos verdes na parte inferior da tela. Interior do vagão visível antes do salto, com portas abertas para o céu laranja.
- **Barburhen ("W1 // Ruínas Urbanas", pulso "Anel Industrial 1"):** paleta fria — concreto cinza-claro rachado, contêineres de ferro enferrujado, prédios industriais cinza-escuros, céu escuro com faixa laranja no horizonte, arbustos verdes pequenos. Avatar de Khael Vance em 3ª pessoa (colete laranja/roxo).
- **Priadus ("W2 // Selva Hostil", pulso "Neblina Crescente 1"):** o mais escuro. Em 3ª pessoa, só silhuetas de estruturas industriais contra céu pálido verde-amarelado com névoa e brilho à esquerda, torre com farol vermelho à direita e solo preto; em 1ª pessoa (tecla V) a tela ficou totalmente preta, só o HUD. Nenhuma árvore/floresta visível no ponto de pouso.
- **Ckesalth ("W3 // Refinaria", pulso "Duna Exterior 1"):** deserto vermelho — dunas marrom-avermelhadas, solo rachado, céu amarelo-pálido empoeirado com brilho do sol à esquerda, morros escuros ao longe, estrutura branca à esquerda.
- **Arukheea ("W4 // Ilha dos Gritos Calados", pulso "Maré Baixa 1"):** areia bege de praia, céu azul-escuro com faixa de pôr do sol, colinas brancas, árvores de tronco escuro com folhagem roxa/verde, arbustos espinhosos verde-escuros, monólito preto e painel branco. Em um quadro, uma grande parede preta com textura ruidosa/manchada ocupou metade da tela (aparente artefato de textura). No modo espectador após a morte, foi visto o avatar ZHEERS-01 sobre a areia e um objeto oval pálido no céu.

### FPS / desempenho medido ao vivo (telemetria do jogo, painel GFX)

- **FPS: 10 FPS em todas as amostras, nos 5 mundos** (CIGKV ~5 amostras; Barburhen, Priadus, Ckesalth e Arukheea 2 amostras cada). Queda de performance real e sustentada, não um pico.
- Escala de resolução dinâmica variou entre 55% e 88% e o rótulo de qualidade alternou LOW / MEDIUM / HIGH entre amostras, com o FPS fixo em 10 — ou seja, mesmo reduzindo resolução/qualidade o jogo não passou de 10 FPS neste navegador.
- **Draw calls: não foi possível medir** — o painel GFX e a telemetria não exibem contador de draw calls (só FPS, % de resolução e qualidade). Não há outro contador visível na página.
- Tempo de carregamento: não medido com cronômetro; registro qualitativo: a página inicial/modal apareceu em menos de ~1 minuto após a navegação, e cada entrada de cenário levou poucos segundos até o HUD do vagão, mas várias leituras da aba durante o carregamento falharam com erro de leitura do navegador (instabilidade na leitura, não falha do jogo em si).

### Repetição visual e identificação sem HUD (ao vivo)

- Repetido em todos os mundos: mesmos prédios pretos em blocos, mesmas silhuetinhas pretas ao longe, mesmo vagão de largada, mesmo HUD/log, mesma pistola, mesmos joelhos verdes, mesmo seed "CIGKV-3D-01" e mesma estrutura de partida.
- Paleta/luz diferem por mundo, então CIGKV, Barburhen, Ckesalth e Arukheea são identificáveis sem HUD (sol vermelho, ruína cinza fria, deserto vermelho, praia bege). Priadus é a exceção: tão escuro que, sem o HUD, confunde-se com Barburhen à noite e em 1ª pessoa é só tela preta.
- Problemas observados: (1) após o salto, a câmera padrão frequentemente mostra tela totalmente preta até alternar com V ou pousar (ocorreu em CIGKV, Barburhen e Priadus); (2) o indicador "QUEDA LIVRE 140m" permaneceu em 140m mesmo após o pouso; (3) em CIGKV, o log registrou recuperação com kit médico (+30 VL) mas o aviso "NOCAUTEADO" continuou na tela até a eliminação; (4) o painel GFX mostrou "SEM MUNIÇÃO — [R]" com "Pistola 9MM 15/45" no HUD.

### O que não foi possível confirmar ao vivo

- Draw calls (sem contador visível) e tempo de carregamento exato com cronômetro; a vegetação/identidade de Priadus além do ponto de pouso (a visibilidade era quase nula ali); e se o FPS de 10 é limite do jogo ou do ambiente deste navegador — é o valor medido aqui, não uma afirmação sobre outros dispositivos. A aba foi deixada aberta em Arukheea, no modo espectador. A caixa de telemetria foi desligada ao final, mas o indicador "10 FPS · RES 55% · LOW" continuou visível no canto inferior direito no modo espectador; nenhuma outra configuração foi alterada (qualidade permaneceu "Auto").

## Conclusão da Fase 0

A identidade continua sendo o foco, mas performance vira P0 junto: antes de refinar cenário, é preciso entender os 10 FPS medidos ao vivo e a tela preta de Priadus, porque nenhum mundo inconfundível segura jogador a 10 FPS. O próximo passo é investigar a performance (FPS e tela preta) em paralelo com a execução da bíblia da Fase 1 no CIGKV.
