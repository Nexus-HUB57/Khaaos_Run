# CIGKV — Cânone oficial de Khaaos Ville

**Documento:** especificação canônica de mundo e runtime  
**Versão:** 1.0.1
**Estado:** referência oficial para design, arte, simulação, runtime 3D e UE5.8  
**Data:** 17 de dezembro de 2026  
**Escopo:** CIGKV — Campo de Instrução de Guerra Khaaos Ville, Vila Militar  
**Código de mundo:** `CIGKV`  
**Ciclo:** pré-lançamento / treinamento operacional

> Este documento congela a identidade, a estrutura espacial e os contratos de experiência do CIGKV. Implementações futuras devem preservar os invariantes descritos aqui ou registrar uma nova decisão canônica.

## 1. Decisão canônica

O CIGKV é o primeiro ambiente jogável do Khaaos Run. Ele é um campo de instrução militar construído sobre uma metrópole industrial abandonada. O mapa combina experimentação de armamentos, combate urbano, rotas subterrâneas e um parque aberto com vegetação em regeneração.

A identidade visual nasce do contraste entre concreto bruto, aço operacional, ruína industrial e sinais ciano de tecnologia de treinamento. O ambiente deve parecer funcional o bastante para ter sido operado por uma força militar, mas degradado o suficiente para comunicar abandono, improviso e risco.

O CIGKV não é um mundo de fantasia, uma cidade futurista limpa ou um mapa puramente pós-apocalíptico. É uma instalação de treinamento ainda parcialmente ativa, montada sobre estruturas que perderam a manutenção. A tecnologia permanece concentrada nos sistemas de treino, nos terminais ZEX e nos painéis holográficos. O restante do mapa deve mostrar desgaste físico, poeira, ferrugem, concreto exposto, vegetação e reparos temporários.

![Panorama canônico do CIGKV](assets/cigkv/cigkv-hero-panorama.png)

*Prancha panorâmica nova para a leitura macro do enclave. A divisão entre treinamento, combate urbano e parque deve permanecer perceptível mesmo sem HUD.*

## 2. Hierarquia das fontes

Quando duas referências divergirem, a ordem de autoridade é:

1. Este documento canônico e suas decisões registradas.
2. A simulação autoritativa e os contratos de teste do runtime.
3. O RTF `KhaaosRun-MundosCIGKV.rtf`, usado como fonte histórica de intenção e narrativa.
4. O guia técnico `docs/fase0/CIGKV_MAP_GUIDE.md`.
5. As matrizes F42 e F66, que registram a fidelidade já implementada.
6. Imagens de referência e pranchas conceituais, usadas para clima, composição e materialidade.

As imagens não substituem números, coordenadas ou regras de gameplay. Elas definem linguagem visual, escala percebida, contraste e hierarquia de leitura.

## 3. Identidade visual

### 3.1 Vocabulário visual obrigatório

- Concreto armado inacabado, fissurado e remendado.
- Estruturas metálicas com pintura operacional gasta.
- Iluminação natural clara no perfil padrão do CIGKV.
- Acentos emissivos ciano em hologramas, terminais e sinalização.
- Equipamento militar modular, empilhado e reutilizado.
- Vegetação baixa e árvores antigas no parque.
- Corredores com linhas de visão competitivas.
- Sinais visuais que informam a função do espaço antes da aproximação.

### 3.2 Elementos proibidos

- Arquitetura medieval ou fantasiosa.
- Portais mágicos ou energia sem função operacional.
- Neon cobrindo todo o cenário.
- Paisagem limpa de ficção científica.
- Montanhas como elemento dominante sem função de horizonte.
- Tecnologia ciano aplicada a casas, árvores e rochas sem justificativa.
- Marcos visuais que não tenham função narrativa, tática ou de orientação.

### 3.3 Assinatura de cor

| Camada | Tratamento | Uso |
|---|---|---|
| Base | cinza de concreto, aço escuro, terra e verde desaturado | massa do cenário |
| Operacional | amarelo de segurança, laranja de manutenção, vermelho de alerta | rotas, perigos e equipamentos |
| Tecnológica | ciano emissivo | ZEX, holowalls, painéis e telemetria |
| Atmosférica | céu azul claro, névoa fria e poeira moderada | leitura de profundidade |
| Ruína | ferrugem, fuligem, rachaduras e musgo | história e passagem do tempo |

## 4. Estrutura espacial do Ring

O mapa é dividido em três macrosetores. As proporções abaixo são a regra de composição, não uma obrigação de transformar cada fração em uma forma geométrica literal.

```text
┌────────────────────────────────────────────────────────────────────┐
│                         CIGKV — KHAAOS VILLE                       │
├──────────────────┬──────────────────────────────┬──────────────────┤
│ ARMORY HUB       │ PROVING GROUNDS              │ ABANDONED PARK   │
│ 1/8              │ 3/8                          │ 4/8              │
│ neutro           │ combate urbano               │ vegetação        │
│ loadout          │ túneis e passarelas         │ riacho e lago     │
│ hologramas       │ prédios danificáveis         │ abrigos naturais  │
└──────────────────┴──────────────────────────────┴──────────────────┘
```

### 4.1 Armory Hub — Pátio de Armamento

**Participação espacial:** 1/8 do perímetro.  
**Função:** preparação, experimentação e leitura de equipamentos.  
**Risco:** neutro durante a preparação; regras de combate dependem da fase operacional.

O Armory Hub é uma praça circular com estações de loadout, racks de armas, tendas de apoio, antenas e painéis holográficos. O espaço precisa ser legível de cima e do nível do jogador. A forma circular permite que o jogador entenda o centro, as entradas e os pontos de saída antes da primeira decisão tática.

O cenário deve comunicar que todos os níveis de equipamento estão disponíveis para teste durante o período experimental. Isso não significa que a economia permanente ou o sistema de patentes do lançamento tenha sido removido. Significa que o CIGKV é um ambiente controlado para teste e telemetria.

![Armory Hub do CIGKV](assets/cigkv/cigkv-armory-hub.png)

*Prancha conceitual nova. A imagem define escala, materialidade e distribuição visual; não substitui o layout autoritativo.*

### 4.2 Proving Grounds — Setor de Testes

**Participação espacial:** 3/8 do perímetro.  
**Função:** combate urbano, teste de precisão e adaptação sob destruição.  
**Risco:** alto; deve concentrar as maiores variações de altura e cobertura.

O Proving Grounds contém blocos urbanos densos, prédios de dois a quatro níveis, passarelas elevadas, túneis subterrâneos e paredes sujeitas a destruição. A área deve oferecer três escalas de confronto:

- curta distância dentro de interiores, corredores e passagens;
- média distância entre ruas, pátios e barricadas;
- longa distância a partir de coberturas elevadas.

A destruição deve alterar rotas e linhas de visão sem transformar o mapa em uma sequência aleatória de colapsos. O jogador precisa compreender a causa do bloqueio e encontrar uma alternativa espacial.

![Proving Grounds do CIGKV](assets/cigkv/cigkv-proving-grounds.png)

*Prancha conceitual nova. Túneis, passarelas e edifícios incompletos são referências de leitura espacial.*

### 4.3 Abandoned Park — Parque Abandonado

**Participação espacial:** 4/8 do perímetro.  
**Função:** deslocamento aberto, emboscada, recuperação e leitura do Ring.  
**Risco:** médio; o espaço aberto é compensado por rochas, árvores, ruínas e rotas de água.

O parque é a maior área do mapa. Ele deve conter gramado irregular, árvores antigas, vegetação baixa, rochas, pavilhões, restos de camping e um riacho que conduz a um lago. A água não deve cobrir a leitura do terreno. Ela serve como elemento de orientação, barreira e variação de rota.

Os terminais ZEX aparecem preferencialmente nas bordas de rotas importantes, próximos a estruturas reconhecíveis e fora de uma única linha de progressão. A posição exata deve ser derivada do catálogo autoritativo do mapa.

![Abandoned Park e terminais ZEX](assets/cigkv/cigkv-abandoned-park-zex.png)

*Prancha conceitual nova. A presença de água, rochas, abrigo e terminais cria uma leitura competitiva do setor.*

A evidência de runtime abaixo é mantida separada das pranchas conceituais. Ela comprova uma captura do cenário implementado, não uma intenção artística.

![Evidência de runtime do parque CIGKV](assets/cigkv/cigkv-runtime-evidence-park.png)

### 4.4 Torres de referência e Quartel

As torres e o quartel funcionam como marcos verticais e de orientação dentro do enclave. As pranchas abaixo complementam a leitura dos setores sem alterar as proporções autoritativas de 1/8, 3/8 e 4/8. A Torre 3 deve comunicar vigilância próxima e controle de acesso. A Torre 5 deve dominar o horizonte do parque e funcionar como referência de navegação. O Quartel deve comunicar ocupação militar prolongada, circulação interna e desgaste estrutural controlado.

![Torre 3 do CIGKV](assets/cigkv/cigkv-torre-3.png)

*Prancha conceitual melhorada da Torre 3. A escada, a plataforma de observação, os sacos de areia e a infraestrutura de comunicação são elementos de linguagem visual; a posição final vem do catálogo de layout.*

![Torre 5 do CIGKV](assets/cigkv/cigkv-torre-5.png)

*Prancha conceitual melhorada da Torre 5. A torre deve ser legível a longa distância e manter relação visual com o Parque Abandonado.*

![Quartel do CIGKV](assets/cigkv/cigkv-quartel.png)

*Prancha conceitual melhorada do Quartel. Pátio, passarelas cobertas, blocos de alojamento e manutenção aparente definem a leitura do conjunto.*

## 5. Contratos espaciais

### 5.1 Catálogo mínimo

```js
const CIGKV_CANON = {
  id: 'CIGKV',
  label: 'Khaaos Ville',
  sectors: [
    { id: 'armory-hub', label: 'Pátio de Armamento', share: 1 / 8 },
    { id: 'proving-grounds', label: 'Setor de Testes', share: 3 / 8 },
    { id: 'abandoned-park', label: 'Parque Abandonado', share: 4 / 8 },
  ],
  zexCount: 15,
  playerCapacity: 50,
  experimentalRingHours: 3,
  pulsoIntervalMinutes: 10,
};
```

O objeto acima representa o contrato conceitual. A implementação pode usar uma estrutura diferente, desde que preserve os campos semânticos e os testes equivalentes.

### 5.2 ZEX

O CIGKV possui quinze pontos ZEX de extração de experiência. Cada terminal deve ter:

- silhueta legível a distância média;
- iluminação ciano controlada;
- área de interação segura o bastante para ser compreendida;
- risco tático associado ao local;
- registro de ativação no servidor;
- id estável para replay e auditoria.

A distribuição deve evitar que os quinze terminais se concentrem apenas no parque. Pelo menos um conjunto deve formar rotas entre os três macrosetores.

### 5.3 Dimensão temporal

O desenho original descreve um Ring experimental de três horas com entrada contínua de jogadores. O runtime 3D atual comprime a partida em dez minutos para testes e ciclos locais. Essa compressão é operacional e não altera a identidade do mundo.

A regra de implementação é:

```text
perfil canônico: 3 horas, 50 jogadores, pulsos a cada 10 minutos
perfil runtime: 10 minutos, mesma ordem relativa de eventos e contratos de destino
```

Qualquer mudança na proporção temporal deve ser feita no adaptador de match, não nos dados visuais do mapa.

## 6. Protocolo Zu

O Zu é a inserção dramática no Ring. Para o CIGKV, o veículo de referência é o comboio de caminhões militares. O jogador recebe uma decisão breve antes do incidente e o servidor resolve o resultado.

![Entrada Zu do CIGKV](assets/cigkv/cigkv-zu-entry.png)

*Prancha conceitual nova para a linguagem do comboio e da inserção.*

### 6.1 Variantes canônicas

| Variante | Incidente | Escolha do jogador | Consequência visual |
|---|---|---|---|
| Zu 1 | colisão após o comboio atingir obstáculos na estrada | apertar o cinto | impacto, fumaça, caixas espalhadas |
| Zu 2 | desmoronamento e capotamento provocado por rocha | saltar do caminhão | poeira, veículos tombados, atordoamento |
| Zu 3 | queda de ponte e submersão | usar máscara de oxigênio | água, visão comprometida, dano por tempo |

O servidor deve derivar o resultado a partir da variante ativa. O cliente apenas apresenta o prompt, executa a sequência visual e envia a escolha.

### 6.2 Contrato de autoridade

```text
servidor escolhe variante
        ↓
cliente recebe a sequência e o prazo
        ↓
cliente envia uma escolha única
        ↓
servidor valida escolha e tempo
        ↓
servidor aplica dano/estado
        ↓
cliente reproduz consequência visual e sonora
```

O protocolo não pode depender de uma decisão local para aplicar dano, inventário ou posição inicial.

## 7. Sistemas de jogo associados ao mapa

### Pulso Khaaos

O Pulso Khaaos é a dinâmica ambiental principal do CIGKV. Ele deve ser percebido como um evento de treinamento que altera a pressão da partida, anuncia mudanças e pode liberar suprimentos ou condições especiais.

O runtime atual usa a gramática autoritativa de `KHAOS_GRAVITY`, com quatro âncoras e dano que pode ultrapassar a proteção convencional. A nomenclatura visual deve permanecer `Pulso Khaaos` no HUD, nos documentos e nas comunicações do Marechal.

### Ring

O Ring organiza o deslocamento e cria pressão de combate. No CIGKV, o centro de treino deve ser entendido como uma praça de protocolo. A zona pode fechar em fases, mas a geometria visual deve continuar reconhecível durante a redução de escala.

### Equipamentos

O CIGKV permite testar armas e acessórios em níveis amplos durante a fase experimental. Esse desbloqueio pertence ao perfil de treino. Ele não deve ser copiado automaticamente para os mundos oficiais nem para o inventário permanente.

### KRC e recompensas

O RTF descreve KRC, convites, conquistas e recompensas de campanha. Essas regras pertencem aos serviços de economia, progressão e eventos. Este documento registra apenas a relação visual e narrativa com o CIGKV:

- terminais ZEX podem registrar extração;
- Data Cores podem ser representados como objetivos de treinamento;
- recompensas devem ser concedidas por serviços autoritativos;
- o cliente não pode criar saldo ou item permanente.

## 8. Dados e implementação

### 8.1 Fonte única de layout

O layout de produção deve ser derivado de um catálogo único. O runtime 3D, o cliente Software3D, o replay e o pipeline UE5 devem consumir a mesma descrição semântica.

```text
CIGKVMapData
├── sectors
├── spawnPoints
├── lootPoints
├── zexPoints
├── environmentMarkers
├── zuVariants
├── safeZoneProfile
└── visualAnchors
```

A geometria específica de Three.js ou UE5 deve ser uma projeção desse catálogo.

### 8.2 Nomenclatura

| Tipo | Prefixo | Exemplo |
|---|---|---|
| mapa | `CIGKV_` | `CIGKV_KhaaosVille` |
| data asset | `DA_` | `DA_CIGKV_MapData` |
| material | `M_CIGKV_` | `M_CIGKV_BuildingWall` |
| mesh | `SM_CIGKV_` | `SM_CIGKV_ArmoryRack` |
| Niagara | `NS_CIGKV_` | `NS_CIGKV_ZoneShrink` |
| terminal | `ZEX_` | `ZEX_CIGKV_07` |

### 8.3 Limites de performance

A fidelidade canônica não autoriza custo ilimitado. O mapa deve preservar:

- instancing para vegetação e props repetidos;
- LOD por distância;
- impostores no horizonte;
- culling por setor;
- carregamento assíncrono de GLTF;
- budget de draw calls por tier;
- fallback Software3D sem importar Three.js.

A qualidade visual deve descer antes de remover elementos que definem a identidade do mundo.

## 9. Matriz de fidelidade e estado

| Elemento | Regra canônica | Runtime atual | Próxima prova |
|---|---|---|---|
| Khaaos Ville | nome oficial | implementado | teste de rótulo |
| Armory Hub | 1/8, praça neutra, loadout | implementado em dressing/marcos | captura sem HUD |
| Proving Grounds | 3/8, urbano, túneis, passarelas | implementado de forma procedural | captura com linha de visão |
| Abandoned Park | 4/8, água, vegetação, abrigo | implementado e validado | captura com ZEX visível |
| ZEX | 15 terminais | contrato UE5 e catálogo devem permanecer alinhados | auditoria de contagem |
| Pulso Khaaos | evento recorrente do CIGKV | implementado como `KHAOS_GRAVITY` | teste autoritativo |
| Zu | três variantes de inserção | adaptador cliente/servidor | teste de escolha e timeout |
| 50 jogadores | capacidade do Ring | contrato de mapa | teste de concorrência |
| modo visual | WebGL + fallback | WebGL e fallback 2D ativos | Software3D jogável |

## 10. Critérios de aceitação visual

Uma entrega do CIGKV só pode ser considerada canônica quando cumprir os critérios abaixo:

1. O jogador identifica o CIGKV sem depender do HUD.
2. O Armory Hub é reconhecido por sua forma circular e tecnologia ciano concentrada.
3. O Proving Grounds comunica combate urbano vertical e rotas subterrâneas.
4. O Abandoned Park comunica área aberta, água, abrigo e risco de emboscada.
5. Os três setores possuem transições legíveis.
6. Pelo menos três marcos do mapa são identificáveis a distância média.
7. Os quinze ZEX podem ser auditados pelo catálogo e pela cena.
8. A paleta não confunde tecnologia de treinamento com arquitetura inteira.
9. O perfil de luz padrão permanece claro e legível.
10. O mesmo snapshot de gameplay pode alimentar WebGL, Software3D e replay.
11. Uma seed reproduz a mesma distribuição de props e pontos de interesse.
12. Um screenshot sem HUD permite classificar o mundo com pelo menos 80% de concordância em teste cego.

## 11. Suíte de testes recomendada

```bash
cd game-runtime
npm test
npm run build
```

Testes específicos:

```bash
node --test test/scenarios.test.js
node --test test/mundos-fidelidade.test.js
node --test test/mundos-vias-canon.test.js
node --test test/mundos-detalhes.test.js
node --test test/entrypoint-split.test.js
node --test test/perf3d.test.js
```

A suíte deve verificar:

- determinismo por seed;
- exclusividade dos detalhes por mundo;
- contagem e identidade de setores;
- destino do Ring;
- Pulso Khaaos;
- ZEX e marcadores;
- orçamento de performance;
- fallback sem WebGL;
- paridade offline/autoridade;
- paridade entre runtime 3D e catálogo canônico.

## 12. Decisões abertas controladas

As seguintes decisões permanecem registradas como implementação e não devem ser resolvidas por invenção visual:

- A escala de três horas pertence ao perfil experimental original; o runtime usa compressão operacional.
- A aparência final da destruição depende da implementação de engine e deve conservar rotas alternativas.
- A transição completa para Software3D jogável exige contrato de `RenderSnapshot` e `RuntimeRenderer`.
- A versão UE5.8 deve manter o mesmo catálogo de setores, ZEX, spawns e variantes Zu.
- Uma alteração em qualquer proporção, número de ZEX ou destino do Ring exige atualizar este documento e os testes.

## 13. Referências de implementação

- `docs/fase0/CIGKV_MAP_GUIDE.md`
- `docs/FASE42_MUNDOS_FIDELIDADE_README.md`
- `docs/FASE66_CENARIO_MUNDOS_DOCX.md`
- `Docs/Fase2_2_Auditoria_Fidelidade_Mundos.md`
- `game-runtime/src/game3d/scenarios.js`
- `game-runtime/src/game3d/layout3d.js`
- `game-runtime/src/game3d/districts3d.js`
- `game-runtime/src/game3d/worldmarks3d.js`
- `game-runtime/src/game3d/bootstrap.js`
- `game-runtime/src/game3d/webglFallback.js`
- `game-runtime/test/mundos-fidelidade.test.js`
- `game-runtime/test/mundos-detalhes.test.js`
- `game-runtime/test/entrypoint-split.test.js`
- `KhaaosRun-MundosCIGKV.rtf`

## 14. Controle de versão do cânone

Alterações neste documento devem:

1. declarar a decisão que mudou;
2. indicar o código e os testes afetados;
3. atualizar a matriz de fidelidade;
4. atualizar ou substituir a prancha visual correspondente;
5. preservar a compatibilidade do catálogo de mapa;
6. registrar a nova versão sem sobrescrever o histórico anterior.

**Versão 1.0.0 — decisão inicial:** consolida o RTF de referência, o guia de mapa, a fidelidade F42/F66, as regras de runtime e as novas pranchas conceituais do CIGKV.

**Versão 1.0.1 — referências complementares:** adiciona as pranchas conceituais melhoradas da Torre 3, da Torre 5 e do Quartel, sem alterar o layout autoritativo ou os contratos de runtime.
