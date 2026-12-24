# Guildas — Hierarquia, Trincheiras, Chat, Mural de Guerra, Loja, Baús, Taxa e Suborno

Design de Lucas em 2026-12-23 09:12 BRT, registrado em inteiro teor.
Complementos de Lucas em 2026-12-23 09:23 BRT: Trincheiras abertas ou
fechadas, com critérios de aceite considerando o XP; e chat exclusivo
para membros, com guildas aliadas permitidas; e Mural de Guerra
aprovado por Lucas.
Este documento é o cânone do desenho. Ele **não** afirma que backend de
guildas, tesouraria, loja, baús ou KRC estejam funcionando: a página
atual das Guildas é local-first neste aparelho, sem servidor de guildas,
e toda a economia abaixo segue **gated** até backend + compliance.

## Texto integral de Lucas (verbatim)

> As Guildas devem ter:
> Hierarquia ... Alto Líder (o mais alto posto que pode ser sucedido pelo 1° do Alto Comando caso o jogador morra, abandone/troque de guilda ou fique inativo por mais de 3 dias ...
> Alto Comando são 5 posições:
> Gestor - segundo na hierarquia
> Estrategista - terceiro na hierarquia
> Executor - quarto na hierarquia
> Analista - quinto na hierarquia
> Head Hunter - sexto
>
> Coordenação de Guerra São 10 posições de mesmo hierarquia sétimos no comando
> 3 Espiões
> 3 Armeiros
> 4 Especialistas
>
> O Alto Comando e o posto principal não são preenchidos automaticamente, são nomeados pelo Alto Líder, já os postos de Coordenação são ocupados pelos membros de maior XP ... ainda que inativos, só perdem o posto manualmente.
>
> Por último estarão os "Cabeças de Prego" formado pelos demais integrantes, até o limite da Guilda.
>
> Conforme a Pontuação que utiliza. soma do "XP Acumulado dos membros da Guilda" para a classificação da Guilda na Guerra do Khaaos, a Loja da Guilda (exclusiva para membros)  terá produtos, acessórios e equipamentos com preços especiais.
>
> Todos os dias as Guildas com mais de 10 membros recebem um Baú do Armeiro Iniciante (nível 1) com munições, com mais de 20 membros recebem um Baú do Arneiro Justo (nível 2) com munições e acessórios para a Forja do Armeiro e com mais de 30 membros recebem um Baú do Arneiro Especialista  (nível 3) com munições, acessórios para a Forja do Armeiro e Kits de Suporte a Vida (Medicamentos, etc)  que devem ser abertos em até 24 horas ou vão expirar e o único que pode abrir o baú é o Líder da Guilda.
>
> As Guildas poderão "cobrar uma taxa de filiação dos seus membros" cujo recursos serão usados para a compra de Baús de Guilda, que são ofertados diariamente a venda e que podem conter acessórios e equipamentos que contemplem todos os membros de acordo com a posição na Guilda, onde os melhores produtos vão para os mais altos cargos.
>
> Valor fixo do Baú do Khaaos (nível 1) é de 500 KRC
> Valor fixo do Baú de Guerra (nível 2) é de 1000 KRC
> Valor fixo do Baú do Marechal (nível 3) é de 2000 KRC
>
> Os valores do Cofre da Guilda também poderão ser usados para o "Suborno do Armeiro", sendo usado para pagar a Forja do Armeiro para prejudicar uma Guilda adversária, que entregará produtos inferiores aos solicitados ou também pode ser usado para o armeiro fabricar produtos superiores aos solicitados para a sua própria Guilda, entregues no Bau

Nota de registro: a mensagem termina em "entregues no Bau", sem fecho.
Grafias como "Arneiro" foram preservadas no verbatim; na leitura
normalizada abaixo usa-se "Armeiro".

## Complemento integral de Lucas — Trincheiras (2026-12-23 09:23 BRT)

> As Guildas poderão abrir ou fechar as "Trincheiras" ... abrir quando estiver aceitando novos membros e fechar quando não. Elas também poderão especificar os critérios de aceite, considerando o XP.

## Complemento de Lucas — Chat da Guilda (2026-12-23 09:24 BRT)

> Guildas chat exclusivo membros/aliadas permitidas.

Nota de registro: especificação recebida de forma resumida; a leitura
normalizada abaixo não inventa regras além dela.

## Leitura normalizada do cânone

### Hierarquia (limite da guilda: 100 membros, PDF War'I)

| Posto | Vagas | Posição no comando | Preenchimento |
|---|---:|---:|---|
| Alto Líder | 1 | 1º | Posto mais alto; ocupado automaticamente pelo fundador (Lucas 2026-12-24) |
| Gestor | 1 | 2º | Nomeado pelo Alto Líder |
| Estrategista | 1 | 3º | Nomeado pelo Alto Líder |
| Executor | 1 | 4º | Nomeado pelo Alto Líder |
| Analista | 1 | 5º | Nomeado pelo Alto Líder |
| Head Hunter | 1 | 6º | Nomeado pelo Alto Líder |
| Coordenação de Guerra — Espiões | 3 | 7º (mesma hierarquia) | Maior XP |
| Coordenação de Guerra — Armeiros | 3 | 7º (mesma hierarquia) | Maior XP |
| Coordenação de Guerra — Especialistas | 4 | 7º (mesma hierarquia) | Maior XP |
| Cabeças de Prego | até 84 | demais integrantes | Membros restantes |

Total estrutural: 1 + 5 + 10 = 16 postos nomeados/ordenados e até
84 Cabeças de Prego numa guilda cheia de 100.

- **Sucessão do Alto Líder:** o 1º do Alto Comando (Gestor) sucede se o
  Alto Líder morrer, abandonar/trocar de guilda ou ficar inativo por
  mais de 3 dias.
- **Alto Comando:** nomeado pelo Alto Líder. O posto principal
  (Alto Líder) é ocupado automaticamente pelo fundador da guilda
  (decisão de Lucas em 2026-12-24, que resolve a pergunta 1 abaixo).
- **Coordenação de Guerra:** ocupada pelos membros de maior XP, ainda
  que inativos; só perdem o posto manualmente.

### Trincheiras — recrutamento aberto ou fechado

- Cada guilda poderá **abrir as Trincheiras** quando estiver aceitando
  novos membros e **fechar as Trincheiras** quando não estiver.
- A guilda poderá especificar os **critérios de aceite** dos novos
  membros, considerando o **XP** do candidato.
- Trincheiras fechadas significam recrutamento fechado; abertas, a
  guilda está aceitando novos membros dentro dos critérios definidos.

### Chat da Guilda — exclusivo para membros, aliadas permitidas

- As guildas terão **chat exclusivo para membros**.
- **Guildas aliadas são permitidas** no chat.
- Quem não é membro nem de guilda aliada permitida não participa.

### Mural de Guerra

- As guildas terão um **Mural de Guerra**, aprovado por Lucas em
  2026-12-23.
- O conteúdo, quem publica e quem lê o mural ainda não foram
  especificados; nada é inventado neste cânone além da existência
  aprovada do mural.

### Pontuação e Loja da Guilda

- A classificação da guilda na Guerra do Khaaos usa a soma do
  **XP Acumulado dos membros da Guilda**.
- A **Loja da Guilda** é exclusiva para membros, com produtos,
  acessórios e equipamentos a preços especiais, conforme essa
  pontuação/classificação.

### Baús diários do Armeiro (por tamanho da guilda)

| Membros | Baú diário | Conteúdo |
|---|---|---|
| mais de 10 | Baú do Armeiro Iniciante (nível 1) | Munições |
| mais de 20 | Baú do Armeiro Justo (nível 2) | Munições + acessórios para a Forja do Armeiro |
| mais de 30 | Baú do Armeiro Especialista (nível 3) | Munições + acessórios para a Forja do Armeiro + Kits de Suporte a Vida (medicamentos etc.) |

- O baú deve ser aberto em até **24 horas** ou expira.
- Só o **Líder da Guilda** pode abrir o baú.

### Taxa de filiação, Cofre e Baús de Guilda à venda

- A guilda pode cobrar **taxa de filiação** dos membros; os recursos
  vão para o Cofre da Guilda e financiam a compra de Baús de Guilda.
- Baús de Guilda são ofertados **diariamente** à venda e podem conter
  acessórios e equipamentos para todos os membros, distribuídos de
  acordo com a posição na guilda: os melhores produtos vão para os
  cargos mais altos.
- Preços fixos canônicos:
  - Baú do Khaaos (nível 1): **500 KRC**
  - Baú de Guerra (nível 2): **1000 KRC**
  - Baú do Marechal (nível 3): **2000 KRC**

### Suborno do Armeiro

- Valores do Cofre da Guilda podem pagar o **Suborno do Armeiro** à
  Forja do Armeiro, em dois usos:
  1. **Prejudicar uma guilda adversária:** a Forja entrega a ela
     produtos inferiores aos solicitados.
  2. **Favorecer a própria guilda:** o armeiro fabrica produtos
     superiores aos solicitados, entregues no baú.

## Diagnóstico de implementação honesta (sem alucinações)

Estado real em 2026-12-23: a página das Guildas (PR #655, sobre a main
`ac56b66`) é local-first — nome e perfil da guilda neste aparelho, sem
servidor de guildas, sem membros reais, sem ranking, sem tesouraria e
sem KRC circulando por esta frente. O gate vigente de
US$1/KRC/BanKhaaos até compliance continua valendo; nenhum preço acima
autoriza cobrança, saldo ou promessa.

### O que pode entrar já, honesto e local

- Quadro visual da hierarquia no palco oficial: 1 Alto Líder, 5 do
  Alto Comando nomeados, 10 da Coordenação (3/3/4) e Cabeças de Prego,
  com vagas declaradas como aguardando servidor/nomeação — sem nomes,
  membros ou XP inventados.
- Cartões de regras: sucessão em mais de 3 dias de inatividade,
  pontuação pela soma do XP Acumulado, baús diários por faixa de
  membros com expiração de 24h e abertura só pelo líder.
- Seção visual do **Mural de Guerra** como desenho gated: mural
  aprovado, aguardando servidor e definição de conteúdo/publicação —
  nenhum aviso publicado ou fingido nesta tela.
- Seção visual do **Chat da Guilda** como desenho gated: exclusivo
  para membros, guildas aliadas permitidas, entrada desabilitada —
  sem mensagem enviada, recebida ou fingida nesta tela.
- Seção visual das **Trincheiras** como desenho gated: estado
  aguardando servidor, explicação de abertas (aceitando novos
  membros) × fechadas (recrutamento fechado) e critério de aceite
  por XP — sem abrir/fechar de verdade, sem critério salvo e sem
  candidato aceito ou recusado nesta tela.
- Loja, taxa, Cofre, baús à venda (500/1000/2000 KRC) e Suborno do
  Armeiro como estrutura **gated e desabilitada**, com os valores
  canônicos exibidos como desenho planejado, nunca como cobrança,
  saldo ou compra disponível.

### O que exige backend de guildas (frente própria)

- Identidade de conta no servidor e filiação única por jogador.
- Entidade guilda com membros, postos, nomeações do Alto Líder e
  trilha de auditoria; permissões por posto.
- Mural de Guerra no servidor: publicação, leitura, permissões por
  posto e histórico, conforme definição de Lucas.
- Chat no servidor com filiação real: só membros entram, guildas
  aliadas permitidas conforme aliança registrada, moderação e
  histórico — nada disso existe na página local-first.
- Estado das Trincheiras (abertas/fechadas) no servidor, critérios de
  aceite por XP definidos pela guilda e validação do XP real do
  candidato antes de qualquer entrada.
- Atividade real (último acesso) para inatividade de mais de 3 dias,
  evento de morte/abandono/troca e sucessão transacional pelo Gestor.
- XP Acumulado por membro no servidor, ordenação da Coordenação,
  remoção manual de posto, soma da guilda e ranking da Guerra.
- Sem fogo amigo interno imposto no ring pela filiação real.
- Entrega diária idempotente dos baús por faixa, expiração de 24h,
  abertura só pelo líder e distribuição do conteúdo aos membros.

### O que exige economia + compliance (gate)

- Cofre da Guilda como ledger auditável; taxa de filiação só com
  consentimento, valor, periodicidade e regras de saída definidos.
- Loja com catálogo, preços especiais por pontuação e inventário real.
- Compra diária de baús a 500/1000/2000 KRC, tabelas de conteúdo e
  distribuição por posição, com registro verificável.
- Suborno do Armeiro com custo, alvo, duração, efeito, limites
  anti-abuso e auditoria — é sabotagem paga contra outra guilda e
  precisa de regra de jogo e de compliance antes de existir.

## Decisões pendentes de Lucas

1. RESOLVIDA por Lucas em 2026-12-24: quem cria a guilda ocupa
   automaticamente o posto mais alto (Alto Líder). Estando em uma
   guilda, Fundar/Entrar não aparecem; só voltam ao sair ou ser
   expulso.
2. Sucessão: se o Gestor também estiver morto/inativo/sem guilda,
   sucede o Estrategista e assim por diante? O sucessor nomeia um novo
   Gestor e o antigo Alto Líder vira Cabeça de Prego, sai ou morre
   definitivamente?
3. "Morte" na sucessão é morte no ring, morte permanente do personagem
   ou eliminação da temporada? Inatividade de mais de 3 dias conta por
   login, partida jogada ou qualquer acesso ao QG — e em qual fuso?
4. Coordenação por maior XP: XP Acumulado total ou XP da temporada?
   Como os 10 se dividem entre 3 Espiões, 3 Armeiros e 4 Especialistas
   (ordem de XP, escolha do membro, nomeação)? Empate, vaga por
   saída/promoção/morte e quem pode remover manualmente?
5. Baús diários: "mais de 10/20/30" é estrito (11/21/31) ou a partir
   de 10/20/30? A guilda recebe só o baú da maior faixa ou acumula os
   três? Horário/fuso da entrega e das 24h, e como o conteúdo aberto
   pelo líder é repartido entre os membros?
6. Taxa de filiação: valor fixo ou definido pelo Alto Líder, cobrança
   única ou recorrente, o que acontece com quem não paga, e reembolso
   ao sair?
7. Loja: preços especiais variam como com a pontuação — desconto por
   faixa de ranking, catálogo destravado por posição, ou ambos?
8. Baús à venda: um por dia por guilda ou ilimitados, quem autoriza a
   compra com o Cofre, e a distribuição "melhores para os mais altos"
   é automática pelo sistema ou manual pelo líder?
9. Suborno do Armeiro: custo em KRC, a guilda alvo sabe que foi
   sabotada, há defesa/contrajogo (Espiões/Analista detectam?), limite
   de frequência e tamanho do efeito inferior/superior?
10. Mural de Guerra: o que é publicado (ordens, avisos, resultados?),
    quem publica (Alto Líder/Alto Comando?), quem lê (membros,
    aliadas?) e por quanto tempo fica exposto?
11. Chat da Guilda: aliança é acordo mútuo registrado entre guildas?
    Aliadas leem e escrevem ou só leem? Quem modera, e o chat vale no
    QG, no ring ou nos dois?
12. Trincheiras: quem pode abrir/fechar e definir critérios (Alto
    Líder, Alto Comando?), o critério de XP é mínimo, faixa ou
    Accur/XP acumulado total/da temporada, e candidato abaixo do
    critério é recusado automaticamente ou pode pedir exceção?

## Ordem sugerida

1. Merge da #654 (axios) e depois da #655 (página das Guildas), com
   recheque entre merges; este cânone viaja na #655.
2. Frente visual local honesta: quadro de hierarquia + cartões gated
   de loja/baús/taxa/suborno, sem transação nenhuma — preparada no PR
   de atualização das Guildas empilhado sobre a #655 (pedido de Lucas
   em 2026-12-23 09:14 BRT), ainda sem merge nesta data.
3. Backend de guildas: filiação, postos, sucessão, XP, ranking e sem
   fogo amigo no ring.
4. Economia gated após compliance: Cofre, taxa, loja, baús e suborno
   com ledger e auditoria.
