# Arukheea — desembarque naval do Zu (cânone Lucas 2026-12-26)

Status: implementado in-engine nesta PR (frota jogável 10×10, rampa de
proa, evento no mar, salto pra água rasa, rasante do Apache como beat
não interativo). Live action segue `spec_only`: nenhum vídeo/áudio
existe ou é declarado pronto; `enabled: false`/`videoApproved: false`
até o asset pousar e Lucas aprovar. Lancha é fallback procedural
honesto — a família Forge (receita própria, rampa articulada, preview
3 ângulos, veredito F1 de Lucas, EVA nomeia) é pipeline especificado
abaixo, nenhum GLB inventado. Supersede `Docs/ZU_ARUKHEEA_PONTE_LIVE_ACTION.md`
(caminhões/ponte aposentados em Arukheea; Ckesalth mantém o comboio).

---

## Ideia de Lucas

> "não ficou muito legal os caminhões do Roblox e como vamos fazer todas
> as entradas em live action... eu pensei naqueles navios de guerra que
> chegam até a praia com dez soldados cada e baixam a ponta para
> desembarque"

Cena live action detalhada por Lucas (2026-12-26):

> "No live action podemos pensar nos barcos em alto mar e atrás deles as
> ondas gigantes se aproximando... como o avatar do jogador sempre tá em
> primeira pessoa no desembarque... podemos colocar os outros avatares
> também embarcados... gritando como cabeças de guerra se aproximando da
> batalha... rugindo como leões e ao encalhar na areia... seguido por
> algum dos acidentes previstos para o Zu... os Zheers desembarcam e
> ouvem o Go Go Go... Run"
>
> Correção de Lucas: **Cabeças de Prego** e **gritos de guerra**.
>
> Cena expandida por Lucas (2026-12-26): escolher **9 embarcados no
> barco do jogador** — primeira pessoa observadora, mas presente e
> integrante, chacoalhando com as ondas e sentindo gotas de água
> salgada no rosto — formando os 10; ao lado, **outros 10 Zheers**
> diversificados e diferentes de todos do primeiro barco, que se
> provocam e mostram as armas sem esconder o terror, o medo da guerra,
> da morte e da derrota; por último um **terceiro barco mais veloz**
> passa entre eles, a poucos metros da praia colide com um recife,
> todos são jogados, morrem e o barco explode.
>
> Beat acrescentado por Lucas (2026-12-26): ao desembarcarem, **um
> Apache passa dando um rasante e segue para o ponto de resgate** —
> a aeronave do resgate final apresentada já na chegada.

## Sugestão em uma frase

Arukheea aposenta caminhões e ponte: o Zu chega por **frota de 10
lanchas de desembarque blindadas, 10 Zheers em cada uma (10×10 = 100)**,
que encalham na praia em leque, **baixam a rampa de proa** e despejam os
operativos correndo pela areia — com o evento aleatório do Zu reencenado
no mar e a cena live action casando no corte da rampa caindo.

Por que lancha de desembarque e não navio grande: o navio de guerra que
"baixa a ponta" é a lancha de assalto anfíbio (família LCVP/LCM). Navio
grande não encalha; a lancha encalha, a rampa vira ponte sobre a arrebentação
e o desembarque é o espetáculo. Um navio-mãe em silhueta no horizonte,
de onde a frota parte, entra como cenário de fundo (vetável).

## Estado atual conferido (main 35e3434a, #703 aberta)

- Arukheea usa o mesmo comboio de Ckesalth: `zuIngress` vehicle `truck`,
  mode `convoy`, 5 caminhões × 20, relógio do protocolo Zu (embarque
  3,4 s, portas 8 s, chegada 16 s, último para aos 36 s, combate 31 s,
  grace 15 s) — SSOT pura em `src/shared/zuConvoy.js`.
- A ponte sob a rota entrou na #681 e a cota do deck foi corrigida na
  #703. Lucas reprovou o visual dos caminhões no G100 (2026-12-26) —
  ponte e caminhão são o cânone de 25/12 que esta ideia supersede.
- Evento do Zu por ring: acidente/incêndio/bomba/gás, sorteio
  determinístico por seed+ring, counterplay cinto/máscara/salto, dano
  total ≤10 VL, nunca mata sozinho (`src/shared/zuInterior.js`).
- Live action: só CIGKV tem vídeo aprovado e habilitado. Arukheea está
  `enabled: false`, `videoApproved: false`, voz do King Krapulla já
  designada, 9 s, pular após 2 s nas repetições
  (`liveActionEntry3d.js`). A spec da ponte
  (`Docs/ZU_ARUKHEEA_PONTE_LIVE_ACTION.md`) é `spec_only` e seria
  substituída por esta.
- Forge: não existe família lancha/navio de desembarque. Os navios
  naufragados na areia são dressing procedural, não asset forjado.

## Desenho

### Frota e alocação

- 10 lanchas × 10 lugares (2 fileiras de 5 em pé, de frente pra rampa —
  desembarque é correndo, não sentado). Jogador na lancha 0.
- Chegada em duas ondas de 5, escalonamento comprimido pra caber no
  relógio atual: primeira lancha encalha aos 16 s, última por volta dos
  36–38 s, como o último caminhão hoje. Combate e grace intactos.
- Pontos de encalhe espalhados em arco pela praia: cada lancha despeja
  seu esquadrão num setor, em vez da coluna única atual. Menos
  aglomeração no spawn, leitura de invasão de verdade. Lancha do jogador
  encalha perto do setor de spawn atual.
- Rampa de proa articulada: fechada na aproximação, baixa no encalhe com
  respingo e poeira de areia, vira a saída. Quem não salta desembarca
  obrigatoriamente pela rampa, como hoje no caminhão parado.

### Evento do Zu reencenado no mar (varia por ring, regra intacta)

- **Acidente** → lancha bate em banco de areia/recife, solavanco,
  rampa emperra meio aberta. Counterplay: cinto.
- **Incêndio** → fogo no motor, na popa. Counterplay: saltar pela
  lateral pra água rasa e vadear.
- **Bomba** → mina explode junto à proa, coluna de água. Counterplay:
  saltar pela lateral.
- **Gás** → vapor de combustível/fumaça a bordo. Counterplay: máscara.
- Mesmos números, mesmo sorteio, mesmo teto de dano. Só muda a encenação
  e o vocabulário ("caminhão" → "lancha", "mureta" → "borda").

### Salto e desembarque

- Janela de salto = borda livre durante a aproximação, como a mureta
  hoje. Salto cai em água rasa com pouso amortecido e vadeio curto até a
  areia — nunca preso no mar, nunca dano de queda.
- Sem resíduo: frota recua/permanece encalhada como cenário de praia
  (vetável: recuar ao mar depois do desembarque, deixando a praia limpa
  pro combate; recomendação: recua, Arukheea já tem navio naufragado
  como identidade).

### Ponte e caminhões

- Saem de Arukheea: rota, deck, torres e caminhões. Ckesalth mantém o
  comboio intacto — a troca é só do mundo ilha.
- Opção vetável: manter um trecho de ponte despencada como ruína
  offshore, memória do cânone anterior. Recomendação: não manter —
  praia limpa lê melhor e não confunde a chegada nova.

### Asset Forge (família nova)

- Receita própria de lancha de desembarque: casco blindado com desgaste,
  **rampa de proa como nó articulado separado** (pivô na base, anima por
  lancha), bordas, posto do timoneiro, motor, atlas de ferrugem/sal.
- Orçamento hero (≤3.500 tris LOD0, LOD0–3, pivot na linha d'água),
  preview em três ângulos e veredito F1 de Lucas antes de atravessar —
  mesmo rito do Apache e das ossadas da EVA. EVA nomeia.
- No jogo: 10 instâncias da mesma geometria compartilhada, rampa como
  único draw animado por lancha, esteira de espuma e spray com pool.
  Fallback procedural de casco se o GLB atrasar — caminhão nunca volta.
- Performance medida no Low do G100 antes de declarar pronto.

### Elenco dos dois barcos em quadro (9 + 10, sem repetir)

Catálogo conferido: 33 operativos (17 militares, 8 Milícia Urbana,
8 Gangue Urbana), todos misturados no desembarque por decisão de
Lucas. Zheers é o posto de recruta; os nomes abaixo são os operativos
embarcados. Nenhum nome se repete entre os dois barcos.

**Barco do jogador — 9 operativos + jogador em primeira pessoa = 10:**
Khael Vance, Nyra Vex, Ren Tanaka e Amara Diallo (militares); Vulto,
Sirene e Coruja (Milícia Urbana); Spray e Ventania (Gangue Urbana).
Mistura deliberada de disciplina, rua e caos no mesmo casco, homens e
mulheres ombro a ombro ao redor e à frente da câmera.

**Barco ao lado — 10 operativos, todos diferentes dos 9:**
Draxen Korr, Lyra Solis, Tariq Bakari e Mei-Ling Zhou (militares);
Eco, Ferraz e Nota (Milícia Urbana); Corta, Baile e Pixel (Gangue
Urbana). É o barco rival em quadro: provoca, mostra as armas e
devolve o grito de guerra.

Os 14 operativos restantes do catálogo povoam as outras lanchas da
frota. O **terceiro barco** que colide no recife **não carrega
operativo nomeado**: tripulação de Zheers recrutas genéricos, de
costas e em silhueta, sem rosto reconhecível — nenhum personagem
jogável morre na cena, e a contagem de 100 desembarcados não muda
(ver beat do recife abaixo).

### Live action (spec, não vídeo) — cena de Lucas

**Ponto de vista:** primeira pessoa do jogador, do início ao corte —
**observador, mas presente e integrante**. A câmera são os olhos do
avatar embarcado entre os 9 operativos do seu barco: nenhum rosto ou
corpo do protagonista visível, mas o corpo existe na cena — mãos e
antebraços segurando a borda e a arma, ombro esbarrando nos vizinhos,
**cabeça chacoalhando com cada onda**, respiração audível e **gotas de
água salgada batendo na lente como no rosto**, escorrendo e sendo
limpas pelo vento. Quem assiste não vê o herói: está dentro da lancha
com eles, sentindo o mar junto.

**Roteiro visual (13 s — cena expandida; pular após 2 s nas
repetições como hoje, duração final é decisão de Lucas):**

1. **Alto mar, ondas gigantes atrás (0–3 s):** abertura já embarcada,
   sem plano aéreo distante — câmera baixa dentro da lancha do jogador,
   os 9 operativos ao redor e à frente, frota em formação cortando o
   mar e, **atrás dela, as ondas gigantes se aproximando**, parede de
   água do tsunami de Arukheea crescendo no horizonte. A frota foge da
   onda e ataca a praia ao mesmo tempo. Spray e gotas salgadas na
   lente, casco batendo na arrebentação, câmera chacoalhando com o
   motor e com cada onda.
2. **Provocação entre barcos (3–5 s):** o barco ao lado emparelha com
   os seus 10 operativos, todos diferentes dos 9. Os dois barcos **se
   provocam**: gritos de guerra cruzados, gestos, **armas mostradas e
   erguidas** um pro outro, risada nervosa de quem sabe o que vem.
   Cabeças de Prego rugindo como leões dos dois lados.
3. **O terror por baixo do grito (5–7 s):** a câmera vira pros rostos
   do próprio barco e o grito racha — **não conseguem esconder o
   terror dos corações**: mão tremendo na arma, olhar preso na praia,
   respiração curta, um operativo de olhos fechados por um segundo.
   Medo da guerra, do risco da morte, da derrota. A praia cresce à
   frente: areia clara, palmeiras, ossadas da EVA e a Prisão do Sol da
   Noite. Sem discurso: o medo se lê no corpo.
4. **O terceiro barco e o recife (7–9 s):** um **terceiro barco, mais
   veloz e apressado, passa entre os dois** rumo à praia — e a poucos
   metros da areia **colide com um recife**: proa sobe, casco rasga,
   a tripulação de Zheers recrutas é jogada ao mar e **o barco
   explode** em bola de fogo e coluna de água. Os gritos dos dois
   barcos cortam na hora. Morte encenada sem gore (ver classificação
   abaixo): silhuetas jogadas, fogo e fumaça, câmera não demora nos
   corpos — o choque é o silêncio depois.
5. **Encalhe e acidente do Zu (9–11 s):** ainda sob o impacto, a
   lancha do jogador encalha na areia com solavanco seco, câmera
   jogada pra frente e, **seguido do encalhe, acontece um dos
   acidentes previstos para o Zu**, sorteado por ring como na regra:
   banco de areia com rampa emperrada, incêndio no motor, mina junto
   à proa ou vapor de combustível. O counterplay (cinto/máscara/salto)
   continua valendo nos mesmos números. **Distinção de regra:** o
   terceiro barco é beat cinematográfico fixo da cena — não causa dano
   ao jogador nem substitui o evento do Zu, que segue sorteado por
   ring no barco do jogador.
6. **Rampa e comando (11–12 s):** a rampa de proa baixa batendo na
   areia molhada, luz da praia inundando o quadro, e os Zheers
   desembarcam correndo ouvindo o comando: **"Go Go Go... Run"**. A
   câmera avança com eles pela rampa. O medo vira movimento: correr
   é a única resposta.
7. **Rasante do Apache (12–13 s) — foreshadow do resgate final:** já
   correndo na areia, um **Apache passa em rasante baixo sobre a
   praia**, lateral ao eixo da câmera, e segue em direção ao **Ponto
   de Resgate** (Pátio da Prisão). A câmera, ainda em primeira
   pessoa e sem parar de correr, inclina um instante pra acompanhar
   a aeronave se afastando rumo ao interior da ilha — e corta pro
   jogo com o Apache já pequeno no céu, na mesma direção. É promessa
   narrativa, não tutorial: quem desembarca vê, sem ninguém explicar,
   a aeronave que no fim da partida volta pra buscar quem sobreviver.
   Chegada e saída se amarram na mesma imagem: entra-se pelo mar sob
   a onda gigante, sai-se pelo ar no Apache.

**Classificação e segurança da cena (leitura, não selo oficial):**

- A cena mostra morte de tripulação em explosão, armas erguidas em
  provocação e terror de guerra. Isso é violência com morte implícita
  de personagens humanos: tende a empurrar a classificação etária pra
  faixa alta (referências prováveis: ClassInd 16/18 no Brasil, ESRB M,
  PEGI 16/18), dependendo de como for filmada/renderizada. **Nenhuma
  classificação é declarada aqui** — selo só de órgão oficial, e a
  decisão de mirar faixa etária é de Lucas antes da produção.
- Encenação segura desenhada: **sem gore** — nada de sangue,
  desmembramento, corpo queimado ou cadáver em close; morte lida por
  silhueta jogada ao mar, explosão, fumaça e corte de som. Câmera não
  procura corpos depois. Provocação com armas sem disparo entre
  barcos, sem mira no jogador, sem humilhação de personagem nomeado.
- O barco que morre é de recrutas genéricos sem nome nem rosto: nenhum
  operativo jogável, nenhuma criança, nenhum personagem identificado
  morre na abertura.
- Cena pulável nas repetições e, se Lucas decidir mirar classificação
  menor, variante vetável: terceiro barco colide e explode **vazio**
  (tripulação já saltou, vista nadando) ou colisão sem explosão —
  mesma geografia, peso menor. A versão com morte é a de Lucas;
  variante é só opção nomeada, não troca silenciosa.

**Corte casado:** o vídeo termina na câmera correndo na areia com o
Apache se afastando rumo ao Ponto de Resgate e o jogo abre em
primeira pessoa no mesmo ponto da praia, mesmo ângulo e comando
ecoando. Ritual e mecânica são a mesma cena; o jogador nunca sai do
corpo do avatar.

**Rasante do Apache — câmera, som e gameplay:**

- **Câmera:** o Apache cruza baixo e lateral, nunca de frente pra
  lente nem parado em pose de vitrine — rasante é velocidade, não
  exposição. Downwash levanta areia e spray sobre a câmera por um
  instante, as gotas salgadas tremem no vidro, e os operativos ao
  redor erguem a cabeça sem parar de correr. A aeronave sai do
  quadro em direção ao interior da ilha/Pátio da Prisão, encolhendo
  — direção legível, destino sugerido, nenhum marcador ou texto
  explicando.
- **Som:** batida grave e lenta de aeronave pesada crescendo por
  trás/lateral, pico de pressão no cruzamento sobre a praia e
  queda Doppler se afastando — mesmo perfil sonoro desenhado pro
  Apache do resgate final (`apache-resgate-arukheea`), pra o ouvido
  reconhecer no fim da partida a aeronave que ouviu na chegada.
  O comando "Go Go Go... Run" continua inteligível: o rasante entra
  logo depois do comando, não por cima dele.
- **Gameplay (vetável):** beat puramente cinematográfico e
  narrativo. O Apache do rasante **não atira, não é derrubável, não
  tem colisor, não causa dano, não revela inimigo e não antecipa o
  gatilho da extração** — a regra do resgate (relógio/último
  sobrevivente, janela, canal) segue intacta no desenho próprio.
  No jogo, o eco in-engine é um único sobrevoo ambiente determinístico
  logo após o desembarque, mesma rota rumo ao Ponto de Resgate,
  sem interação; se o GLB atrasar, vale o fallback procedural de
  helicóptero já desenhado pro resgate — nunca drone, nunca espera
  de asset segurando o spawn. Rotor em voo com blur disc + pás
  procedurais, como no resgate: hélice parada não passa.
- **Foreshadow honesto:** o rasante promete o resgate final de
  Arukheea (Apache aposentando os drones, frente autorizada à parte)
  sem declarar a frente entregue — as duas nascem sobre a main
  pós-#703 e o veredito continua sendo o G100 de Lucas.

**Áudio (spec, nenhum arquivo existe):**

- Camadas: motor e casco na arrebentação, vento e spray, a onda gigante
  como grave crescente atrás da frota, coro de gritos de guerra dos Zheers
  cruzando entre os dois barcos, o rachar do grito no beat do terror
  (respiração e mar por cima), o terceiro barco passando veloz,
  colisão no recife e explosão com **corte seco do coro** — silêncio
  de um instante —, impacto do encalhe, som próprio de cada acidente
  do Zu, estrondo da rampa na areia, o comando "Go Go Go... Run" e,
  logo depois dele, o rasante do Apache: batida grave crescendo,
  pico no cruzamento e Doppler se afastando rumo ao Ponto de Resgate.
- Voz do comando: recomendação Marechal, voz de comando de batalha; a
  narração de entrada de Arukheea segue do King Krapulla como já
  designado, sem misturar os papéis. Vetável por Lucas.
- Os gritos de guerra são coro gravado/gerado de várias vozes, nunca uma voz só
  repetida; o "Run" final casa com o Marechal dos 15 s já desenhado,
  sem declarar nenhum dos dois áudios pronto.
- Mix pensado pro alto-falante do G100: comando inteligível sobre o
  coro, grave da onda sem estourar, legenda do comando na tela como
  acessibilidade (vetável).

**Variação por ring sem multiplicar produção:** tronco comum único
(alto mar → gritos de guerra → encalhe → rampa → comando) com **insert curto do
acidente sorteado** no beat 3 — quatro variantes de poucos segundos
sobre a mesma cena, ou, se o custo apertar, solavanco genérico no vídeo
e acidente encenado in-engine logo após o corte. Decisão de produção de
Lucas; a regra do evento não muda em nenhuma das rotas.

**Enquadramento:** seguro em retrato e paisagem no G100 — ondas atrás
legíveis virando a câmera, Zheers nas laterais sem cobrir o centro,
rampa e praia no eixo do olhar. Nada de HUD sobre o vídeo além da
legenda vetável.

**Honestidade de fase:** isto é especificação de cena, câmera e áudio.
Nenhum vídeo, grito de guerra ou comando existe ou está aprovado. Até o arquivo
pousar e Lucas aprovar, continua `enabled: false`/`videoApproved: false`
e a chegada jogável é a frota in-engine, que deve espelhar a mesma
primeira pessoa, os mesmos Zheers embarcados e o mesmo comando quando o
áudio existir. Spec substitui a da ponte no repo, em inteiro teor.

## Gameplay assumido (vetável)

- Regra do Zu intacta: relógio, evento, counterplay, dano, grace.
- Lancha não atira, não é derrubável, sem colisor em movimento além do
  casco encalhado.
- Apache do rasante é beat cinematográfico: sem dano, sem colisor,
  sem revelar inimigo e sem antecipar a extração; só apresenta a
  aeronave do resgate final e a direção do Ponto de Resgate.
- Desembarque espalhado muda a geografia dos primeiros segundos:
  esquadrões nascem separados por setor de praia. É ganho de identidade
  e de justiça de spawn, mas é mudança de ritmo que Lucas julga no G100.

## Riscos nomeados

- Família Forge nova: receita, rampa articulada e leitura em escala são
  trabalho real, não reaproveitamento — preview F1 pode reprovar e iterar.
- 10 cascos + espuma + spray no Low: orçamento precisa medição, não fé.
- Vadeio e saída pela rampa são estados novos de movimento; guarda
  precisa provar ninguém preso na água nem dentro do casco.
- Dependência de ordem: nasce sobre a main pós-#703 (Apache/ponte/
  palmeiras/ossada) e não duplica a fila do Ben2 (#699→#689→#698).

## Guardas desenhadas (vermelhas no estado atual)

- Arukheea expõe modo `landing`, nunca instancia caminhão nem ponte;
  Ckesalth segue `convoy` intacto.
- Alocação 10×10 determinística, jogador na lancha 0, encalhes dentro
  dos setores de praia e fora de estruturas.
- Pose pura da frota e ângulo da rampa por elapsed; rampa só baixa no
  encalhe; desembarque obrigatório após parada.
- Evento por ring com encenação naval e counterplay idêntico em número.
- Salto pra água rasa termina em areia sem dano e sem prender.
- Orçamento Low medido (draws/tris) e screenshot retrato/paisagem da
  aproximação e da rampa baixando, pelo caminho do jogador.
- Live action declarada `spec_only` até asset aprovado — guarda de
  honestidade, nenhum vídeo ou áudio implicado.
- Spec da cena cobre os beats de Lucas na ordem — alto mar com ondas
  gigantes atrás, primeira pessoa presente e integrante chacoalhando
  com gotas salgadas, 9 operativos nomeados no barco do jogador e 10
  diferentes no barco ao lado sem repetir nome, provocação com armas
  mostradas, terror legível nos rostos, terceiro barco veloz colidindo
  no recife com explosão sem gore e sem operativo nomeado morto,
  encalhe seguido do acidente do Zu do ring, rampa e "Go Go Go...
  Run", rasante do Apache rumo ao Ponto de Resgate como foreshadow
  do resgate final — e o corte casa com o desembarque in-engine em
  primeira pessoa.
- Rasante do Apache determinístico e não interativo: rota lateral
  sobre a praia rumo ao Pátio da Prisão, sem dano/colisor/revelação
  de inimigo, sem antecipar gatilho de extração, fallback procedural
  se o GLB atrasar e perfil sonoro grave com Doppler igual ao do
  resgate final.
- Elenco 9+10 determinístico e sem repetição entre barcos; terceiro
  barco é beat cinematográfico sem dano ao jogador e sem alterar a
  alocação 10×10 nem o sorteio do evento do Zu.

## Frase de checkout

Expira se a main andar; refazer citando a main pós-#703 vigente:

> Autorizo processar o checkout da main pós-#703 do Nexus-HUB57/Khaaos_Run
> para aposentar caminhões e ponte da chegada de Arukheea e implementar o
> desembarque naval do Zu end to end — frota de 10 lanchas de desembarque
> com 10 Zheers cada encalhando na praia e baixando a rampa de proa,
> lancha forjada na Forge com rampa articulada e veredito F1 antes de
> atravessar, evento do Zu por ring reencenado no mar com counterplay
> intacto, salto pra água rasa sem prender, Ckesalth segue com comboio,
> spec live action da frota em primeira pessoa substituindo a da ponte
> — alto mar com ondas gigantes atrás, jogador presente e integrante
> entre 9 operativos nomeados, barco ao lado com outros 10 diferentes
> em provocação com armas e terror legível, terceiro barco veloz
> colidindo no recife e explodindo sem gore e sem operativo nomeado
> morto, encalhe com acidente do Zu, comando Go Go Go Run e rasante
> do Apache rumo ao Ponto de Resgate como foreshadow do resgate
> final, sem declarar vídeo ou áudio pronto — com guardas vermelhas no estado
> atual e screenshot retrato e paisagem, sem merge por conta própria, sócio
