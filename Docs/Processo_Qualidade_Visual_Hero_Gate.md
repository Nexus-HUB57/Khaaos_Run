# Processo de Qualidade Visual — causa-raiz do retrabalho e Hero Gate

Registro aberto em 2027-01-01 após a cobrança de Lucas:

> “Mas estamos retrabalhando desde a flora ... sempre que precisamos
> desenvolver algo nesse sentido ... o resultado tem sido insatisfatório”

Este documento não é uma promessa de qualidade. É uma análise de
causa-raiz e uma proposta de mudança de processo para decisão e merge de
Lucas. Nada aqui declara mascote, flora, mapa, solo, War'I ou abertura
aprovados. Merge, deploy, BUILD ao vivo e veredito no G100 continuam
camadas separadas.

## Veredito em uma frase

O retrabalho visual não nasce de falta de esforço nem de falta de
engenharia. Nasce de uma ordem de produção invertida: construímos
sistema, escala e código antes de provar, em tamanho de telefone e contra
a referência oficial, **um único asset/tela/trecho hero na fidelidade
pretendida**. Quando Lucas finalmente vê, ele julga a superfície — e a
superfície ainda é procedural barata, genérica ou ausente. Aí o trabalho
recomeça.

CI verde, teste unitário, contagem global, render de bancada e documento
completo são necessários. Nenhum deles prova que o jogador reconhece,
sente e aprova o que está no primeiro quadro.

## Evidências do padrão

### Flora: qualidade sem presença, presença sem orçamento

- A arena foi ampliada 5× sem que a densidade fosse recalculada onde o
  jogador anda. Auditoria de 2026-12-31 registrou flora diluída, sem
  camada densa/sub-bosque em CIGKV, Ckesalth e Arukheea no Low.
- #761 soldou a massa do dossel, #765 tratou cull/flicker e #766 tratou
  textura/material. Nenhuma aumentou presença.
- Em 2027-01-01, Lucas testou o BUILD `36eb340` e registrou: “CIGKV até
  o momento ok ... sem presença da respectiva flora”.
- A sequência tratou sintomas reais, mas na ordem errada para a
  experiência: primeiro forma/textura/cull, depois a pergunta central —
  existe mata legível no primeiro quadro e no corredor, dentro do
  orçamento do G100?

### Mascotes: cânone completo antes de um animal provado

- EVA não entregou as 30 imagens de ascensão; não havia pipeline de
  imagem nem canal de entrega provado, e a orquestração esperou sem
  artefato intermediário checável.
- Lucas forneceu as referências completas N1–N10 dos três mascotes.
- Os GLBs da Forge ficaram em torno de 2k tris, sem rig/skin/clipes; o
  realismo v2 foi julgado apenas “melhorzinho”, com polígonos, patas e
  dentes visíveis.
- A Fatia 1 provou placement, escala, flag e testes, mas usou modelos
  procedurais de julgamento. Lucas reprovou em 2027-01-01: “muito longe
  do esperado ... muito Roblox”. A #777 foi fechada sem merge.
- O sistema conceitual avançou muito além do asset: 3 espécies, 10
  níveis, tabelas, painel e funções antes de um Pastor N1 completo passar
  em silhueta, proporção, material, rig e marcha.

### Solo e CIGKV: referência conhecida, superfície julgada tarde

- Lucas barrou “poça de água amadora e matinho de Roblox” em
  2026-12-18 e definiu o CIGKV como cartão de visita.
- Mesmo assim, solo com grade/marcas, patches e chão “Roblox” em pontos
  voltaram a aparecer em vereditos posteriores; pedras foram elogiadas
  enquanto o chão continuava reprovado.
- Arame farpado chegou como “risquinhos azuis dançando no ar”, e o muro
  de sacos como tijolinho. O problema não era ausência de referência:
  era a referência não virar checklist mensurável antes da implementação
  e da integração.

### Mapas: cinco mundos antes de um mapa hero

- Em 2026-12-25, Lucas reprovou os mapas dos cinco mundos como mal
  criados, com espaços fora da localização e padrão igual para todos.
- A produção multiplicou uma solução genérica por cinco antes de um mapa
  ser aprovado em legibilidade, identidade, localização real e tamanho
  de telefone. Escala multiplicou o defeito.

### War'I e Packbag: semântica antes da arte e do toque

- A #645 entregou Painel genérico e invertido, com arte CSS/glifo no
  lugar da arte real. Lucas precisou fornecer o PDF oficial.
- Correções posteriores melhoraram semântica e arte, mas Packbag estática,
  cantil+ração não selecionáveis juntos ao vivo, muro e chamas em leitura
  Roblox mostraram outra camada: tela “existir” não prova comando, toque,
  estado conjunto e leitura no aparelho.
- O erro inicial foi construir a partir de uma ideia genérica de painel,
  não decompor a referência oficial em semântica, arte, atributos, toque
  e prova lado a lado.

### Abertura e entrada: filme aprovado não é integração aprovada

- O filme live action foi elogiado e aprovado como direção, mas a
  integração chegou ao G100 com relay, primeira cena sem som, legendas em
  português contra o cânone em inglês, paraquedas contra o protocolo,
  vagão/passageiros em leitura Roblox e som atrasado até depois da
  primeira fala do Marechal.
- Cada camada foi tratada como se aprovasse a seguinte: filme ≠ cena
  contínua ≠ som no primeiro toque ≠ desembarque canônico ≠ BUILD julgado.

### Contraexemplos que provam a correção

Quando a ordem foi referência → asset hero → prova → integração, o
resultado mudou:

- Apache forjado foi chamado de “extraordinário”.
- Barril, tanque e Hummer da Forge foram aprovados como famílias provadas.
- Bandeiras fotográficas avançaram depois que a frente vetorial foi
  reprovada e substituída por asset no padrão aprovado.
- O filme live action contínuo foi aprovado quando a forma final, e não
  quadros-chave com frases, foi julgada.

A capacidade existe em famílias delimitadas. O que falta é impedir que
uma família nova escale antes de produzir seu primeiro exemplar aprovado.

## Causas-raiz

1. **Definição de pronto centrada em código.** PR, CI, teste e merge
   viraram marcos de progresso antes do julgamento visual. O gate visual
   existia como frase, não como critério de entrada.
2. **Escala antes de fidelidade.** Cinco mundos, cinco mapas, três
   mascotes × dez níveis, painel inteiro e flora global antes de um
   exemplar final aprovado.
3. **Procedural barato como placeholder que vaza.** Primitivas, CSS,
   glifos, cones, planos e blobs entram para “destravar sistema” e acabam
   chegando ao telefone como se fossem direção visual.
4. **Referência como inspiração, não especificação.** Silhueta,
   proporção, escala, material, paleta, luz, movimento, contato e
   negativas (“sem mar”, “sem presas no N1”, “sem grade”) não eram
   convertidos em checklist antes de produzir.
5. **Prova por proxy.** Desktop, still, render fora do jogo, clique
   sintético, contagem global e teste unitário substituíram telefone,
   retrato/paisagem, movimento, toque real, rota e primeiro quadro.
6. **Presença medida no total, não na experiência.** Contar instâncias na
   arena não prova flora/fauna no spawn, no corredor e nos distritos.
   Escala nova exige densidade nova.
7. **Orçamento descoberto tarde.** Tris, draws, overdraw, textura, FPS e
   camada Low entram depois que a identidade já foi prometida; então a
   solução corta presença ou qualidade.
8. **Delegação sem capacidade provada.** Atribuir frente não é progresso.
   EVA sem pipeline/canal e frentes silenciosas fizeram Lucas descobrir o
   travamento cobrando.
9. **Fila e paralelismo acima da capacidade de julgamento.** Muitas PRs,
   bases velhas, merges em sequência e dívida de reteste empurram o
   veredito para depois da integração.
10. **Sem critério de matar.** Iteramos patch sobre base fraca — textura
    sem presença, tabela sem modelo, documento sem asset — porque parar e
    trocar técnica não estava definido antes.

## Mudança proposta: Referência → Hero → Orçamento → Sistema

Nenhuma frente visual nova escala sem passar, nesta ordem, pelos gates
abaixo. “Visual” inclui asset 3D, flora, solo, mapa, tela/painel, HUD,
cinemática, iluminação e qualquer sistema cuja promessa principal seja
vista pelo jogador.

### Gate 0 — Brief de uma página, antes de código de sistema

O dono registra, no repo:

- momento do jogador e primeiro quadro/rota onde a entrega será julgada;
- referência oficial com arquivo/hash e negativas explícitas;
- um único exemplar hero: um asset, uma tela, um mapa, um trecho ou uma
  sequência;
- escala real e âncora de comparação;
- retrato e paisagem, Low e High quando aplicável;
- orçamento inicial de tris, draws, textura, memória, carga e frametime;
- dono único, revisor visual e quem julga;
- artefato checável do primeiro checkpoint e condição de stall;
- critérios de matar definidos antes da primeira iteração.

Sem brief, não há frente visual. Documento de sistema não substitui o
brief nem conta como entrega visual.

### Gate 1 — Referência decomposta

Antes de modelar ou codar, decompor a referência em:

- silhueta e proporção;
- escala e contato com o solo/suporte;
- materiais, paleta e resposta à luz;
- detalhe que precisa ler em tamanho de telefone;
- movimento, toque ou transição, quando houver;
- identidade do mundo/bioma e elementos proibidos;
- checklist binário de aceite e reprovação.

Referência é régua, não textura copiada nem moodboard vago. Engenharia
reversa é de processo; implementação e identidade continuam nossas.

### Gate 2 — Hero proof antes do sistema

Produzir **um** exemplar na fidelidade pretendida, na engine/cena real ou
no viewport oficial da Forge quando a travessia ainda não é o objeto:

- inteiro no quadro, sem corte, em tamanho de telefone;
- retrato e paisagem;
- ao lado da referência, mesma escala de leitura;
- movimento completo quando houver animação, não só still;
- toque real quando houver interação;
- primeiro quadro/rota real quando houver presença no mundo;
- defeitos conhecidos nomeados, sem esconder com câmera favorável.

Lucas julga direção e fidelidade. Ben57 AI faz a pré-julgamento e não
apresenta como promissor o que ele mesmo reprovaria. Sem hero aprovado,
não se multiplicam mundos, níveis, variantes, painel, gameplay ou
instâncias.

### Gate 3 — Orçamento provado no G100

Com o hero aprovado visualmente, provar custo na rota e no aparelho:

- FPS sustentado e frametime, mediana e p5, Low e High;
- draw calls, tris, instâncias por camada, textura e memória;
- tempo de carga/compilação quando relevante;
- LOD/cull sem flicker, pop ou perda de identidade;
- regressão máxima definida no brief; para presença de flora, o teto já
  registrado é não piorar frametime em mais de 5% contra o baseline.

Se não couber, muda-se técnica — massa opaca, instancing, LOD, atlas,
count dinâmico, redução de overdraw — sem apagar identidade nem presença
prometida em silêncio.

### Gate 4 — Sistema e escala

Só depois dos Gates 2 e 3:

- variantes, níveis, mundos e instâncias;
- gameplay, IA, sincronização e painel;
- caminhos paralelos: mundos, transportes, entrada/saída, online/offline,
  retrato/paisagem e estados persistidos;
- flag desligada por padrão quando a entrega ainda é julgamento;
- regressão automatizada para cada defeito encontrado à mão.

### Gate 5 — Liberação de PR visual

Nenhuma PR visual é liberada para merge só com CI verde. O corpo da PR
precisa trazer:

1. referência oficial e checklist do Gate 1;
2. antes/depois em tamanho de telefone, retrato e paisagem;
3. movimento/toque/rota quando aplicável;
4. orçamento antes/depois e método de medição;
5. head exato, base, CI completo e camadas ainda não provadas;
6. defeitos residuais e critérios de matar: passou, falhou ou não medido;
7. roteiro curto de reteste no G100 com BUILD esperado.

PR de docs/spec deve ser nomeada como docs/spec. Ela pode registrar cânone,
mas não pode ser comunicada como asset, sistema ou presença entregue.

### Gate 6 — Veredito e aprendizado

- Lucas julga no G100 sobre BUILD confirmado.
- Reprovação classifica a causa: referência, silhueta, material, escala,
  contato, movimento, presença, orçamento, integração ou toque.
- A correção volta ao gate que falhou. Não se empilha patch em gate
  posterior para compensar hero reprovado.
- Cada defeito repetido ganha guarda/teste ou checklist permanente.

## Critérios de matar ou parar

Parar de escalar e voltar ao hero/técnica quando ocorrer qualquer um:

- espécie, tela, mapa ou mundo não reconhecível em tamanho de telefone;
- leitura primitiva/blocky/facetada incompatível com a referência;
- proporção, escala ou contato errados: flutua, enterra, atravessa;
- movimento patina, desliza, gira errado ou perde contato;
- hero ausente no primeiro quadro, escondido ou bloqueando mira;
- presença só existe em contagem global, não na rota do jogador;
- orçamento estoura ou frametime regride além do teto do brief;
- prova depende de câmera favorável, desktop, still ou clique sintético;
- duas iterações no mesmo gate sem convergência mensurável.

Na segunda iteração sem convergência, o dono declara stall com evidência,
causa provável e opções: trocar técnica, reduzir escopo, trocar dono,
treinar capacidade ou pedir decisão de Lucas sobre ajuda externa. Não há
terceira iteração silenciosa na mesma técnica.

## Orçamento de esforço

Para frente visual nova, o esforço planejado deve reservar:

- **50%** para referência, hero e iteração visual;
- **20%** para orçamento/performance no aparelho;
- **20%** para sistema/integração;
- **10%** para regressão, documentação e reteste.

Se o hero consumir a reserva sem convergir, o sistema não começa. Essa
divisão é teto de planejamento, não promessa de prazo.

## Donos e responsabilidades

- **Lucas:** referência/cânone, decisão de direção, merge e veredito G100.
- **Ben57 AI:** dono do gate visual, pré-julgamento honesto, Forge3D/EVA,
  orquestração e stall surfacing antes de Lucas cobrar.
- **Ben2:** frentes designadas de código/flora, com baseline, prova visual
  e orçamento; não duplica frente de asset sem designação.
- **EVA/Ben3:** artefatos pequenos, datados e checáveis dentro do
  treinamento; nenhuma promessa de capacidade antes de receipt e prova.
- **Um dono por frente.** Revisor não vira segundo dono; ajuda externa só
  por decisão explícita de Lucas após gate falhar com evidência.

## Aplicação imediata

1. **Mascotes:** Pastor Alemão N1 é o único hero. Silhueta/proporção em
   tamanho de telefone contra a referência oficial antes de UV/PBR, rig,
   outros animais, níveis ou painel. #777 permanece fechada como presença
   técnica reprovada visual.
2. **Flora:** um trecho hero do CIGKV — primeiro quadro e corredor de
   desembarque — com presença e qualidade julgáveis antes de multiplicar
   presença pelos cinco mundos. Baseline e overdraw continuam gates, não
   substitutos da prova visual.
3. **Iluminação:** um quadro hero do CIGKV em céu azul e um de Ckesalth em
   dourado antes de calibrar parâmetros em escala.
4. **Mapas:** um mapa hero aprovado em identidade/localização antes de
   reaplicar padrão aos demais.
5. **War'I/Packbag:** uma tela/comando hero com arte, atributos e toque
   real antes de expandir comandos.
6. **Abertura/entrada:** uma sequência contínua integrada, com som desde a
   primeira fala e desembarque canônico, antes de replicar por mundo.

## Métricas do processo

Registrar por frente visual:

- tempo até a primeira prova em tamanho de telefone;
- aprovação ou reprovação no primeiro hero;
- número de iterações por gate e motivo de cada retorno;
- PRs visuais liberadas com prova completa: meta operacional 100%;
- defeitos encontrados antes do merge versus no G100;
- retrabalho após merge e causa classificada;
- orçamento previsto versus medido;
- stall declarado pelo dono versus descoberto por cobrança de Lucas.

O processo só terá funcionado quando Lucas deixar de ser o primeiro
detector de defeito visual óbvio. Até lá, este documento é proposta e
compromisso de gate, não resultado.
