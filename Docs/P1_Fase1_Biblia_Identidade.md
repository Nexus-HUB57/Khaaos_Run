# P1 — Fase 1: Bíblia de identidade por mundo — Khaaos Run

Bíblia de identidade visual dos gráficos e cenários do Khaaos Run, em nível Devs PhD. Uma página por mundo, travada antes de modelar. A ambição é criar o próximo FreeFire ou Call of Duty em clareza, legibilidade e impacto — sem copiar mapa, arte ou identidade deles.

## Fontes

- Repositório: [Nexus-HUB57/Khaaos_Run](https://github.com/Nexus-HUB57/Khaaos_Run), público, branch `main`.
- Plataforma: [gcodegames.top](https://gcodegames.top) — runtime 3D web CIGKV jogável, 5 mundos jogáveis.
- Referências gráficas canônicas do usuário: `Khaaos_Ville___Ref._Mundos_1_2bgf.pdf`.
- Documento P0: `Docs/P0_Fase0_Auditoria_Visual.md` — auditoria visual de base e captura ao vivo da Fase 0.

## Prioridade redefinida

Gráficos e cenários passam a ser o foco porque o que já existe é jogável, mas não é memorável. Os cenários hoje são muito repetitivos e sem identidade, e as características principais de cada mundo não estão aplicadas. Fidelidade técnica sozinha não resolve isso — o README já tem muita fidelidade em papel (contratos, fórmulas, testes), enquanto o que o jogador vê no runtime web é, na prática, lotes repetidos, mesma névoa/luz e os mesmos tipos de objeto.

A ambição declarada é criar o próximo FreeFire ou Call of Duty. FreeFire e Call of Duty entram aqui só como benchmark de clareza, legibilidade e impacto — silhueta legível à distância, marco reconhecível em 3 segundos, paleta que identifica o mapa sem ler o nome — sem copiar mapa, arte ou identidade deles.

**Distinção que muda a ordem do trabalho:**

- **Runtime web 3D em gcodegames.top — o que já roda e o que o jogador vê hoje.** É o CIGKV jogável, com escolha dos cinco mundos, operativo Khael Vance, controles WASD/mouse, modo squad/DBNO e protocolo Zu. É aqui que identidade precisa aparecer primeiro, porque é aqui que o jogador decide se volta.
- **Build UE5.8 — código versionado, sem .uasset/.umap comprovados.** Pacotes de intake 5/5 existem, mas são OBJ/glTF, contrato `.umap.json`, CSV e SVG — não são `.uasset`/`.umap` cozidos. O UE5 é a trilha PhD de alta fidelidade, não o bloqueio para provar identidade.

**O que sai de prioridade por enquanto:** novos mundos, novos sistemas, novos operantes (já são 33), economia com dinheiro real, EOS/EAC em produção, aumento de contagem de testes e documentação. Também sai a perseguição ao número de 217,91 FPS do README — ele é, pelo próprio README, "server-equivalente do proxy determinístico", não FPS de tela. O que passa a valer é FPS real no navegador + frame time real no UE5. A captura ao vivo da Fase 0 mediu 10 FPS em todas as amostras, nos 5 mundos, neste navegador — ver P0, seção P0.5.

## Regras globais anti-repetição (valem para os 5 mundos)

1. **Nenhum asset hero compartilhado entre mundos.** Hero é marco, elemento assinatura ou material assinatura. Um asset pode ser reutilizado como prop de fundo, com variação de escala, rotação, matiz e desgaste, e nunca na mesma função nem no mesmo enquadramento.
2. **Cada mundo tem uma assinatura de luz e uma assinatura de névoa próprias, registradas abaixo.** Mesma hora do dia, mesma cor de sol e mesma névoa em dois mundos é defeito, não economia.
3. **Cada mundo tem 3 marcos nomeáveis visíveis a 100 m.** Se um marco não é nomeável por um jogador depois de uma partida ("o coreto", "a refinaria", "a torre"), ele não conta.
4. **Teste cego de screenshot sem HUD é gate.** Ver seção "Teste cego e critérios de aceite globais". Se o mundo não é identificado sem HUD, o mundo não passa, por mais correto que o cânone esteja no texto.
5. **Fauna hero é única por mundo.** Abutre é fauna de fundo em Barburhen, Priadus e Ckesalth e nunca hero em mais de um mundo. Cada mundo tem no máximo 1 fauna hero, listada abaixo.
6. **Negações do PDF são regras.** Sem montanhas e sem mar em Ckesalth. Sem painéis solares e sem horta em Arukheea. Pouco concreto e pouco asfalto em Barburhen. Qualquer asset que viole uma negação é removido, não "ajustado".
7. **Benchmark FreeFire / Call of Duty só para clareza, legibilidade e impacto.** Silhueta legível à distância, marco reconhecível em 3 segundos, paleta que identifica o mapa sem ler o nome. Nunca copiar paleta, mapa, personagem ou identidade deles. A bíblia de cada mundo inclui uma linha "não copiar".
8. **Variação por instância é regra, não polimento.** Escala, rotação, matiz e assimetria variam por instância, com regra pinada em teste. Nenhum marco hero é repetido sem variação visível.
9. **O visual precisa comunicar o número do gameplay.** Chuva ácida, anel, fumaça tóxica e neblina de esporos não são decoração: precisam ser legíveis como dano, direção e tempo. Se o jogador não entende o perigo olhando, o visual falhou.

## Errata visual do PDF (2026-12-06)

A P1 foi escrita só com a camada de texto do PDF. A inspeção visual das imagens
(`Docs/P1_Errata_Visual.md`, págs. 1, 22, 26, 31, 32, 35, 38, 41–44, 46–47)
encontrou fotos que CONTRADIZEM a legenda ao lado. Regra-mãe: o texto do PDF é
o cânone; a imagem é referência de clima/massa, nunca de cópia literal.

1. **Arukheea — Prisão do Sol da Noite:** nunca copiar as fotos p. 41–42 literalmente — mostram painéis solares, estufa/horta e turbinas eólicas, que são proibidos. Manter só muralhas, torres de vigia e implantação na colina rochosa.
2. **Ckesalth — Resort:** nunca copiar o fundo das fotos p. 32 — mar e montanhas/mesas ao fundo são proibidos; o resort fica no deserto plano, com palmeiras caídas.
3. **Ckesalth — Refinaria:** descartar o fundo montanhoso da foto 2 da p. 35; aproveitar tanques, tubulação, pumpjack e flare.
4. **Priadus — Templo Antigo:** é a foto de baixo da p. 26 (pirâmide de pedra estilo Angkor). A foto de cima é uma mansão colonial em ruínas — NÃO é templo.
5. **CIGKV — clima travado pelo Lucas em 2026-12-06: DIA CLARO COM POÇAS E LAMA (opção A).** Substitui o "fim de tarde, sol baixo âmbar" desta bíblia. Não misturar.
6. **Arukheea — clima de referência:** o porto cinza encoberto da foto 2 da p. 38, não a costa clara com palmeiras da foto 1.

**Pendente:** págs. 24–25, 27–29, 33–34, 36–37, 39–40 não foram inspecionadas
imagem a imagem; p. 14 (mapa SVG de Barburhen) é texto/diagrama.

## P1.1 — CIGKV — Campo de Treinamento / Khaaos Ville

**Identidade em uma frase:** vila militar abandonada, casas dos oficiais, contra tecnologia holográfica — concreto e madeira velha contra luz ciano que não deveria estar ali.

> **Clima travado (errata visual, decisão do Lucas em 2026-12-06, opção A): DIA
> CLARO COM POÇAS E LAMA.** Dia claro, rua de terra com poças espelhadas,
> casas térreas de cores pastéis (uma vermelha), céu azul claro com nuvens.
> Substitui o "fim de tarde, sol baixo âmbar" da versão anterior desta bíblia.
> Não misturar os dois climas — as duas fotos da p. 1 do PDF se contradizem e
> a opção A foi travada. Ver `Docs/P1_Errata_Visual.md`.

- **5 cores dominantes (a aplicar):** ciano holowall `#00E5FF`; azul claro de céu de dia `#5B9BD5`; terra/lama `#8A6F4D`; verde-oliva `#5A6B3F`; marrom de árvore antiga e madeira `#6B4A2F`. O âmbar `#FFB300` segue SÓ como cor do lugar do jogador (lugar 0), nunca como cor do sol. Distância mínima: o ciano é a cor primária e não aparece como primária em nenhum outro mundo.
- **3 marcos nomeáveis, visíveis a 100 m:** (1) Pátio de Armamento circular com anel de energia ciano; (2) Holowall — parede holográfica com stats; (3) Casa dos Oficiais em ruína, com árvore antiga e riacho ao lado.
- **3 elementos assinatura:** anel de energia ciano do pátio; holowall com stats do operativo; rua de terra com poças espelhadas e lama.
- **3 materiais assinatura:** concreto militar gasto; madeira velha de casa de oficial; pele/tecido/cabelo do perfil hero (receita master PBR, só aqui como hero).
- **1 assinatura de luz/névoa:** dia claro, sol alto branco-neutro, céu azul claro `#5B9BD5` no zênite e horizonte azul-pálido `#DCEEFB`, névoa leve azul-acinzentada clara `#B8CCD9`, densidade baixa, exposição neutra-alta. A luz é clara e neutra; a tecnologia é fria. Esse contraste é a assinatura.
- **Lista explícita de não reutilizar como hero:** anel ciano, holowall, casa de oficial, árvore antiga do pátio, Khael Vance como hero. Nada disso aparece como hero em Barburhen, Priadus, Ckesalth ou Arukheea.
- **Fauna própria:** nenhuma fauna canônica explicitada no PDF para o CIGKV. Não inventar fauna hero aqui. A vida é humana: operativos, passageiros do Zu, sentinelas.
- **O que muda no Trem do Zu neste mundo:** estação de treino, pátio visível pela janela, luz clara de dia, interior com holowall de instrução, lugar 0 em âmbar. É o trem "de ida ao treino".
- **Não copiar:** não copiar mapa de treino nem lobby de FreeFire/Call of Duty; a referência é só a legibilidade do primeiro minuto.
- **Aceite mensurável:** Pátio, holowall e Khael Vance reconhecíveis em screenshot sem HUD; teste cego com identificação correta de CIGKV em ≥80% das tentativas; FPS real no navegador medido e registrado por preset (Low/Medium/High/Ultra), sem usar o proxy de 217,91 FPS como evidência; nenhum asset hero de outro mundo visível na cena de abertura.

## P1.2 — Barburhen — W1/C1, Mundo da Destruição

**Identidade em uma frase:** cidade pós-guerra sendo engolida pela floresta — musgo e grama por todo lado, pouco concreto, pouco asfalto, e um coreto tombado no centro de tudo.

- **5 cores dominantes (a aplicar):** cinza-verde de chuva `#5C6B66`; musgo vivo `#3E7A34`; verde-ácido `#B8D94A`; ferrugem `#8C4A26`; barro rachado `#6E5138`. Distância mínima: o verde-ácido é cor de perigo e não aparece como primária em Priadus (onde o verde é escuro e o acento é violeta de esporo); o musgo vivo é a cor de vegetação dominante, contra o verde morto que existe hoje.
- **3 marcos nomeáveis, visíveis a 100 m:** (1) Coreto central com 1 coluna tombada; (2) Lago seco de barro rachado; (3) Torre de controle da Estação Ferroviária, ao norte.
- **2 elementos assinatura:** coreto tombado no Parque Abandonado; chuva ácida visível — gotas, respingo em metal e névoa verde-ácida baixa.
- **3 materiais assinatura:** musgo em rachadura de concreto; barro rachado de lago seco; ferrugem de silo e guindaste.
- **1 assinatura de luz/névoa:** céu cinza, sol difuso frio, névoa verde-ácida baixa e densa no Parque, post-process esverdeado. Hora: fim de manhã nublada. Exposição levemente subexposta. A luz é fria e doente; o musgo é a única coisa viva.
- **Lista explícita de não reutilizar como hero:** coreto tombado, lago seco, chuva ácida como assinatura, musgo em rachadura, silo/guindaste de Barburhen. Nada disso aparece como hero em outro mundo.
- **Fauna própria:** chacal (hero), cão raivoso, rato dedo-duro, abutre apenas como fundo em telhado urbano. Abutre nunca é hero aqui.
- **O que muda no Trem do Zu neste mundo:** estação de chegada com trilhos paralelos e torre de controle visível, paisagem de cidade tomada por vegetação pela janela, luz cinza de chuva, interior com ferrugem e musgo entrando pelas frestas, som de metal rangendo e chuva em metal.
- **Não copiar:** não copiar cidade pós-apocalíptica genérica de Call of Duty; a referência é só a legibilidade de rua, telhado e sniper.
- **Aceite mensurável:** coreto + lago seco legíveis a 100 m; musgo e grama nas rachaduras com variação visível — nenhuma vista repetida sem variação; chuva ácida e fumaça legíveis como gameplay (anel −5%/s fora do anel e chuva −1%/10 s já estão no contrato — o visual precisa comunicar esses números); 8 spawns só no Industrial, 2 bunkers, 5 tanques, 10 snipers, 2 hospitais, 3 delegacias e 15 ZEX nas posições do PDF, com ZEX de luz azul preservada como elemento de extração, não como hero de cenário.

## P1.3 — Priadus — W2/C2, Floresta da Escuridão

**Identidade em uma frase:** selva hostil e alucinógena que come os mortos — lago, pontes em deterioração, templo antigo, e uma névoa que não deixa ver o que está a três metros.

- **5 cores dominantes (a aplicar):** verde-pântano escuro `#1E3A24`; verde-esporo `#7ED957`; marrom de mangue retorcido `#4A3220`; cinza-névoa `#A8B8A0`; violeta alucinógeno `#7A4A8C`. Distância mínima: o violeta de esporo é o acento que separa Priadus de Barburhen (onde o acento é verde-ácido); o verde aqui é escuro e fechado, contra o musgo vivo e aberto de Barburhen.
- **3 marcos nomeáveis, visíveis a 100 m:** (1) Templo Antigo, silhueta dominante no fim do anel; (2) Lago com pontes em deterioração e pequenas ilhas; (3) Matadouro, zona de extração.
- **Errata visual (p. 22, 26):** o Templo Antigo é a foto de BAIXO da p. 26 — pirâmide de pedra estilo Angkor, portão esculpido, musgo tomando a pedra. A foto de CIMA da p. 26 é uma mansão colonial/plantation em ruínas sobre pântano — NÃO é templo e nunca pode ser modelada como marco. A névoa de referência é cinza (p. 22), não verde-vivo.
- **2 elementos assinatura:** neblina de esporos — partículas visíveis, cor e densidade próprias; pontes em deterioração sobre o lago.
- **3 materiais assinatura:** tronco de mangue retorcido; folha e flora carnívora; pedra de templo coberta de limo.
- **1 assinatura de luz/névoa:** luz filtrada por dossel, sol quase invisível, névoa verde-esporo densa, visibilidade curta, exposição baixa. Hora: entardecer fechado. A névoa é a assinatura — não é fog genérico.
- **Lista explícita de não reutilizar como hero:** templo antigo, lago com pontes, neblina de esporos, flora carnívora, jacaré. Nada disso aparece como hero em outro mundo.
- **Fauna própria:** jacaré/crocodilo (hero), chacal, abutre apenas como fundo no dossel. Corpos apodrecendo e esqueletos em meio à folhagem são elementos de cena, não props genéricos — cada um com posição e desgaste próprios.
- **O que muda no Trem do Zu neste mundo:** estação tomada por vegetação, paisagem de pântano e mangue pela janela, luz verde filtrada, névoa entrando na estação, som de água, insetos e madeira rangendo.
- **Não copiar:** não copiar selva genérica de battle royale; a referência é só a legibilidade em visibilidade curta.
- **Aceite mensurável:** templo legível como silhueta dominante; lago com pontes e ilhas legível a 100 m; névoa de esporos com cor, densidade e partículas próprias, distinta da névoa de Barburhen e da fumaça de Ckesalth; variação por instância em troncos, copas, domos de coral e tubos, com regra pinada em teste — nenhum marco hero repetido sem variação visível; contagem de objetos no grafo de cena não piora em relação ao baseline da Fase 0. Atenção: na captura ao vivo da Fase 0, Priadus foi o mundo mais escuro, com tela preta em 1ª pessoa e nenhuma árvore visível no ponto de pouso — a visibilidade curta pretendida não pode virar tela preta.

## P1.4 — Ckesalth — W3/C3, Deserto das Almas Esquecidas

**Identidade em uma frase:** deserto de petróleo em chamas — areia pálida, refinaria no centro, fogo como luz principal, e palmeiras caídas como lápides.

- **5 cores dominantes (a aplicar):** areia pálida `#E8D9A8`; laranja-chama `#FF6A00`; preto-óleo `#1A1512`; ferrugem de refinaria `#9A4A1A`; branco-osso `#F2EAD8`. Distância mínima: o laranja-chama é a luz primária e não aparece como primária em nenhum outro mundo; a areia pálida é a cor de chão dominante, contra o barro rachado escuro de Barburhen e o verde escuro de Priadus.
- **3 marcos nomeáveis, visíveis a 100 m:** (1) Refinaria de Petróleo, no centro; (2) Mesa estratificada maior, com chaminé fumegando; (3) Resort Abandonado, sem montanhas e sem mar ao fundo — apenas deserto e palmeiras caídas.
- **Errata visual (p. 31, 32, 35):** nunca copiar o fundo das fotos da p. 32 — mar e montanhas/mesas ao fundo são proibidos; o resort fica no deserto plano, aproveitando só a estrutura de concreto em ruína. Da refinaria, aproveitar tanques, tubulação, pumpjack e flare e descartar o fundo montanhoso da foto 2 da p. 35. A piscina verde estagnada do resort (p. 31) NÃO é lagoa de petróleo — não confundir os dois verdes.
- **2 elementos assinatura:** lagoa de petróleo em chamas; palmeira derrubada com raízes arrancadas.
- **3 materiais assinatura:** areia com brilho de óleo; metal de refinaria queimado; palha e madeira de vilarejo beduíno.
- **1 assinatura de luz/névoa:** sol alto e branco, calor tremeluzindo, fumaça tóxica laranja-escura subindo da refinaria, névoa de calor no horizonte. Hora: meio-dia. Exposição alta. A luz é o fogo — não há sombra fria aqui.
- **Lista explícita de não reutilizar como hero:** refinaria, mesa estratificada, lagoa de petróleo em chamas, palmeira caída, Cemitério de Areia. Nada disso aparece como hero em outro mundo. E, por regra do PDF: nada de montanhas, nada de mar ao fundo em Ckesalth.
- **Fauna própria:** abutre apenas como fundo, circulando o Cemitério de Areia. Nenhuma fauna hero neste mundo — o hero é o fogo. Não inventar animal hero para Ckesalth.
- **O que muda no Trem do Zu neste mundo:** estação de expedição no deserto, paisagem de dunas e refinaria ao longe pela janela, luz branca de meio-dia, calor e poeira entrando no vagão, som de vento em areia e metal quente.
- **Não copiar:** não copiar deserto genérico de Call of Duty; a referência é só a legibilidade em espaço aberto e a leitura de distância por calor e fumaça.
- **Aceite mensurável:** refinaria legível como silhueta central a 100 m; resort reconhecível como resort abandonado no deserto, sem montanha e sem mar; chama e fumaça com assinatura de luz distinta de Priadus e Barburhen; variação por instância em mesas, dunas, colunas de destilação e bandejas, com regra pinada em teste; areia movediça e lagoa de petróleo legíveis como perigo, não como textura de chão.

## P1.5 — Arukheea — W4/C4, Ilha dos Gritos Calados

**Identidade em uma frase:** ilha pirata claustrofóbica em céu aberto — prisão monumental, helicóptero como única saída, óleo queimado e palha carbonizada.

- **5 cores dominantes (a aplicar):** azul-marinho `#0E2A3A`; palha queimada `#8A6A3A`; ferrugem escura `#6B2E1A`; pedra da prisão `#5A5A58`; vermelho de óleo em chamas `#C22E12`. Distância mínima: o azul-marinho é a cor de mar e céu e não aparece como primária em nenhum outro mundo; a palha queimada é a cor de construção dominante, contra a madeira velha de CIGKV e a palha de vilarejo beduíno de Ckesalth.
- **3 marcos nomeáveis, visíveis a 100 m:** (1) Prisão do Sol da Noite, torre de ameias monumental; (2) Helicóptero de fuga, rotor girando, no heliporto da torre; (3) Fábrica de óleo de baleia enferrujada, com chaminé fumegando.
- **2 elementos assinatura:** torre de ameias da prisão; helicóptero de fuga como única saída.
- **3 materiais assinatura:** pedra da prisão com grades enferrujadas; palha carbonizada de chalé queimado; metal enferrujado de fábrica de óleo de baleia.
- **1 assinatura de luz/névoa:** céu aberto com sol baixo e frio, névoa marinha salgada, luz dura nas ameias, sombras longas. Hora: fim de tarde frio. Exposição neutra com contraste alto. A luz é dura; o lugar é rústico e degradado.
- **Lista explícita de não reutilizar como hero:** torre da prisão, helicóptero, fábrica de óleo de baleia, chalé queimado, barril de óleo em chamas. Nada disso aparece como hero em outro mundo. E, por regra do PDF: nada de painéis solares, nada de horta, ambiente mais rústico e degradado, com mais arames farpados, cercas em curto-circuito e faíscas.
- **Errata visual (p. 38, 41–42):** nunca copiar as fotos da Prisão (p. 41–42) literalmente — elas mostram painéis solares, estufa/horta e turbinas eólicas, que são proibidos. Aproveitar só muralhas, torres de vigia e a implantação da fortaleza na colina rochosa. O clima de referência é o porto cinza encoberto da foto 2 da p. 38 (navio enferrujado, guindaste, névoa), não a costa clara com palmeiras da foto 1.
- **Fauna própria:** tubarão (hero, no mar), ave carnicenta (hero, em círculo baixo sobre o Cemitério das Baleias). Gaivota consta na lista geral de animais do jogo e é coerente com a costa, mas não está atribuída a um mundo no texto do PDF — usar apenas como fundo costeiro, nunca como hero, até confirmação em cena.
- **O que muda no Trem do Zu neste mundo:** estação portuária, paisagem de mar, prisão e fábrica pela janela, luz fria de fim de tarde, som de mar, gaivotas e metal enferrujado, faíscas de cerca em curto-circuito na chegada.
- **Não copiar:** não copiar ilha pirata genérica; a referência é só a legibilidade de uma silhueta monumental vista de qualquer ponto do mapa.
- **Aceite mensurável:** torre da prisão visível e nomeável de qualquer ponto do mapa; helicóptero, fábrica, chalé queimado e barril em chamas como 4 elementos assinatura distintos; tubarão e ave carnicenta com silhueta e comportamento próprios, sem reutilizar o abutre de Barburhen/Ckesalth como modelo; chalé de palha, chalé queimado e fábrica enferrujada distinguíveis à distância.

## O que cortar ou refazer primeiro por ser repetitivo

1. Lotes `InstancedMesh` idênticos sem variação — troncos/copas de Priadus, dunas/mesas de Ckesalth.
2. Abutre reutilizado em Barburhen, Ckesalth e Arukheea como mesmo modelo — separar silhueta/comportamento por mundo.
3. Blocos urbanos genéricos compartilhados entre CIGKV e Barburhen.
4. Mesma névoa/LUT/iluminação nos 5 mundos — cada mundo precisa de sua assinatura de luz.
5. Chão e vegetação genérica sem material assinatura.

## Teste cego e critérios de aceite globais

**Teste cego de screenshot sem HUD (gate):**

- Método: 10 screenshots por mundo, no mesmo trajeto de câmera, sem HUD, sem nome do mundo, sem minimapa. Avaliadores que não participaram da produção identificam o mundo apenas pela imagem.
- Meta: identificação correta em ≥80% das tentativas por mundo, e ≥80% no conjunto. Abaixo disso, o mundo não passa — volta para variação de paleta, marco ou luz, não para mais assets.
- Registo obrigatório por tentativa: mundo real, mundo identificado, marco que decidiu, e o que confundiu. Confusão repetida entre dois mundos é defeito de bíblia, não de avaliador.
- O teste é feito primeiro no runtime web em `gcodegames.top`, depois repetido no UE5 quando houver captura real no Editor.

**Critérios de aceite mensuráveis por mundo (resumo):**

- **Identidade:** ≥3 marcos nomeáveis visíveis a 100 m; ≥5 elementos assinatura únicos por mundo; ≥3 materiais assinatura por mundo, sem hero compartilhado; teste cego ≥80%.
- **Variedade:** taxa de cópias visíveis por vista registrada no baseline da Fase 0 e reduzida a cada fase, com regra de variação por instância (escala, rotação, matiz, assimetria) pinada em teste; nenhum marco hero repetido sem variação visível.
- **Legibilidade de gameplay:** chuva ácida, anel, fumaça tóxica e neblina de esporos comunicam dano, direção e tempo sem HUD; marcos de extração (Estação em Barburhen, matadouro em Priadus, expedição em Ckesalth, heliporto em Arukheea) legíveis a 100 m.
- **Performance:** FPS real no navegador medido e registrado por preset no runtime web; frame time p95 de renderização ≤16,67 ms no perfil Medium no UE5, quando houver runner com GPU. Nenhum número de simulação ou proxy é aceite gráfico.
- **Trem do Zu:** variação por mundo em interior, paisagem, luz e estação, mantendo o orçamento de 147 draw calls e o POV interior sentado, com protocolo `ZU_VEHICLE_ENTRY_V1` (2.200 ms) e loot do vagão de armamentos preservados.

## Ordem de execução e dependências

1. **Fase 0 — Auditoria visual de base.** Captura padronizada dos 5 mundos no mesmo trajeto de câmera, inventário de repetição, paleta implícita atual e baseline de FPS/draw calls reais no navegador. Dependência: acesso ao runtime em `gcodegames.top` e aos artefatos F48. Saída: baseline registrado por mundo, sem nota inventada.
2. **Fase 1 — Bíblia de identidade (este documento).** Uma página por mundo, travada antes de modelar. Dependência: Fase 0 e decisão editorial pendente no README — 50 vs. 100 jogadores no CIGKV — porque densidade muda legibilidade e escala dos marcos.
3. **Fase 2 — CIGKV como vitrine.** Primeiro minuto ao vivo em `gcodegames.top` prova identidade e qualidade. Dependência: Fases 0–1.
4. **Fase 3 — Barburhen (W1).** Retomada vegetal e degradação como identidade, com o PDF como guia de montagem (setores, pontos e checklist de validação já travados). Dependência: Fases 0–2 e pacotes de intake de Barburhen.
5. **Fase 4 — Desrepetir Priadus e Ckesalth.** Quebrar a cópia sem perder a otimização `InstancedMesh`. Dependência: Fases 0–1 e código atual de `worldmarks3d.js`.
6. **Fase 5 — Arukheea.** Mais modelagem nova, por isso depois de CIGKV/Barburhen. Dependência: Fases 0–1.
7. **Fase 6 — Trem do Zu por mundo.** Dependência: Fases 1–5.
8. **Fase 7 — Transferência PhD para UE5.8.** Só depois de a identidade estar provada na web. Aceite: master PBR + SSS/anisotropia/cabelo validados no Editor com `status=pass`; perfil hero com ≥52 blendshapes e deformação sem clipping validado visualmente, não só pelo gate engine-less; 24 combinações de preset/iluminação/câmera capturadas; frame time p95 ≤16,67 ms no Medium; soak de 10 min com Lumen/Virtual Shadow Maps sem crash, hitch persistente ou crescimento de memória. Dependência: runner UE5.8 licenciado com GPU — hoje o VPS auditado não atende o contrato e a tentativa Brev NVIDIA L4 registrou `0/1 instances` (HTTP 500), segundo a revisão anterior. Sem runner, nenhuma alegação de FPS/render deve ser feita.

**O que fica fora de prioridade até a identidade estar provada:** novos mundos, novos sistemas, novos operantes, economia com dinheiro real, EOS/EAC em produção, aumento de contagem de testes e documentação.

## Riscos gráficos

- **Repetição por otimização:** `InstancedMesh` economiza draw calls, mas sem variação cria o problema apontado pelo usuário. Mitigação: variação por instância como regra, não como polimento final.
- **Identidade só no texto:** cânon, contratos e testes existem, mas o visual não comunica. Mitigação: teste cego de screenshot sem HUD como gate — se não identifica o mundo, não passa.
- **UE5 como gargalo falso:** sem runner com GPU, o PhD fica em gate engine-less (estrutura/parâmetros, não realismo visual). Mitigação: provar identidade na web primeiro; UE5 valida depois, com captura real.
- **Escopo em 5 mundos ao mesmo tempo:** tentar elevar todos juntos dilui identidade. Mitigação: ordem CIGKV → Barburhen → Priadus/Ckesalth → Arukheea, com bible travada antes de modelar.
- **Benchmark virando cópia:** usar FreeFire/CoD como referência de legibilidade é útil; copiar paleta, mapa ou personagem deles destrói a identidade própria. Mitigação: benchmark só para clareza/legibilidade/impacto, com lista de "não copiar" na bible.
- **Performance sem medida real:** a captura ao vivo da Fase 0 mediu 10 FPS em todas as amostras, nos 5 mundos, neste navegador — não confirmado se é limite do jogo ou do ambiente do navegador. Mitigação: FPS real no navegador e frame time p95 ≤16,67 ms no UE5 Medium como únicos critérios de aceite gráfico.

## O que não foi possível confirmar

- FPS real em outros dispositivos, tempo de carregamento exato com cronômetro, draw calls (sem contador visível no painel GFX).
- Se os cinco mundos são todos jogáveis hoje na plataforma além da seleção — confirmado ao vivo que sim, via rotas `?scenario=`, em 2026-12-06.
- Se as otimizações de Priadus/Ckesalth e os artefatos F48 já estão ao vivo em `gcodegames.top` — o README afirma que a plataforma espelha a `main` automaticamente com verificação de hash e rollback, mas não foi confirmado por execução.
- Se o modelo de Khael Vance no runtime web é o hero do Vertical Slice ou um placeholder procedural.
- Nenhuma métrica de teste por execução própria; nenhum build UE5 executado.
- Detalhes visuais das imagens do PDF além das legendas de texto.
