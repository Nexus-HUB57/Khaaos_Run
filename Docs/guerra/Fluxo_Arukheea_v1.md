# Fluxo de Arukheea — Guerra do Khaaos (cânone de Lucas)

- **Versão:** 1.0.0 · **Data:** 2026-12-27 · **Autoridade do cânone:** Lucas Thomaz
- **Estado:** gated/spec-only. Este documento registra o fluxo em inteiro
  teor; ele **não** declara cronograma ao vivo, lista de espera em produção,
  vídeo/áudio do Marechal pronto, guildas desfeitas em produção, baú
  entregue ou Card do Marechal emitido. Implementação em produção é fatia
  seguinte, com prova própria.
- **Código:** `server/game/warProtocol.ts` (`ARUKHEEA_FLOW`,
  `createArukheeaSchedule`, `assignArukheeaRings`,
  `evaluateArukheeaFinalQualification`) · **Testes:**
  `tests/official/war-protocol.test.ts`.

## Texto integral de Lucas (2026-12-27)

Em Arukheea os sobreviventes de Cksalth vão receber uma mensagem sobre o início dos Rings e das incursões conforme o cronograma  do calendário oficial da Guerra do Khaaos. Que será iniciado 30 minutos após o último Ring de Ckesalth.

Na plataforma haverá o cronograma oficial de abertura dos Rings em Arukhea ... com uma tela piscando em tons avermelhados a cada dois segundos ... transmitindo a cada 3 minutos uma mensagem em Live Action do Marechal:

"Alguns de vocês já devem me conhecer ou ao menos, conhecer a minha falta de piedade. Há alguns anos eu estava aí onde vocês estão hoje, um cabeça de prego, um nada ... mas isso NUNCA mudou o que eu sabia que era capaz de me tornar. Hoje ocupo o cargo mais alto na Guerra do Khaaos ... não sigo mais ordens ... as dou. Provei que nada poderia me parar e que não havia obstáculos que não poderiam ser vencidos. E Venci cada um daqueles que ousou se colocar no meu caminho, não porque fui melhor que eles ... mas porque eu me preparei para os vencer ... VENCI PORQUE FUI O MAIS PREPARADO PARA VENCER O CAOS. Sem piedade e sem misericórdia. E como só há lugar para um junto ao meu grupo, declaro que as Guildas sejam desfeitas, a partir de agora é cada um por si ... sem aliados, sem fogo amigo, apenas inimigos ... VOCÊ ESTÁ SOZINHO ... Bem Vindos a minha Ilha ... Arukheea a Ilha dos Gritos Calados ... onde até as mais corajosas, os mais bravos ... temem nunca mais sair ... mas fiquem tranquilos, em alguns dias, um de vocês estará desfrutando das glórias da batalha, os demais calados ... para sempre ... mas essa é a vida ... para um rir, algumas centenas de milhares terão que chorar ... lágrimas que darão volume ao tsunami que protege Arukheea ...até breve ... "

Aos 3 minutos restantes no cronômetro, haverá um pronunciamento "Ao Vivo" do Marechal ... "Declaro aberto a lista de Espera das 7 primeiras incursões em Arukhea" ... ao final das 700 primeiras inscrições, amensagem inicial é retomada em loop até o cronômetro zerar ...

As demais inscrições seguirão o protocolo oficial de inscrição por ordem de chegada até a conclusão de 100 Inscrições por Ring.

Porém, todos os 100 jogadores inscritos na 7° lista de espera, para a 7° Incursão dos Rings de Arukheea serão poupados pelo Marechal e não haverá batalha, mas um tour tecnológico por Arukheea, conduzidos pelo próprio Marechal, apresentando o mundo e algumas dicas aos jogadores, que vão receber um Baú Exclusivo de Arukheea Nível 7, munições, acessórios  e armas (Todos os jogadores que receberem o Baú, serão qualificados automaticamente ao Nível 7 já podendo utilizar na próxima incursão e vão receber o Card do Marechal, estando automaticamente qualificados para participarem de apenas outros 2 Rings Arukheea e se sobreviverem, seguirão automaticamente classificados para o último Ring .... lógico rs ... afinal, haverá apenas um sobrevivente!

## Leitura operacional (sem acrescentar cânone)

- Início de Arukheea: **30 minutos após o último Ring de Ckesalth**.
- Tela do cronograma pisca em tons avermelhados **a cada 2 segundos**;
  mensagem em live action do Marechal a **cada 3 minutos** — roteiro acima,
  **vídeo/áudio não prontos**.
- Na fala, o Marechal declara as **Guildas desfeitas**: a partir daí é
  cada um por si, sem aliados e sem proteção de fogo amigo, apenas
  inimigos — **VOCÊ ESTÁ SOZINHO**. Só há lugar para um junto ao grupo
  dele; ao fim, haverá apenas um sobrevivente.
  - **Decisão de Lucas (2026-12-27): "Marechal dissolve na abertura
    governa"** — o marco que governa a produção é a abertura de
    Arukheea, acima do marco anterior do DDT de encerrar a proteção de
    fogo amigo no dia 5/7. Este registro gated não altera sozinho o DDT
    em produção; o ajuste de implementação é fatia seguinte, com prova
    própria.
- Faltando **3 minutos**: pronunciamento do Marechal abre a Lista de
  Espera das **7 primeiras incursões**; as **700 primeiras inscrições**
  fecham a lista (100 por Ring) e a mensagem inicial volta em loop até
  zerar.
- Demais inscrições: ordem de chegada, **100 por Ring** (MIO).
- **7ª Incursão (7º Ring)**: sem batalha — os 100 jogadores poupados pelo
  Marechal, tour tecnológico conduzido pelo próprio Marechal, Baú
  Exclusivo de Arukheea **Nível 7** (munições, acessórios e armas),
  qualificação automática ao Nível 7 utilizável já na próxima incursão e
  **Card do Marechal**.
- **Card do Marechal**: qualifica o jogador para participar de apenas
  **outros 2 Rings de Arukheea**; se sobreviver aos dois, segue
  automaticamente classificado para o **último Ring** — onde haverá
  apenas um sobrevivente. O Card do Marechal é a **única exceção à regra
  oficial de Arukheea** (Lucas, 2026-12-27): nenhuma outra exceção
  qualifica ao último Ring. Sem Card do Marechal, vale a regra geral do
  mínimo de 5 Rings em Arukheea; a qualificação normal ao último Ring
  além desse mínimo segue decisão de Lucas.
- Com Barburhen, Priadus, Ckesalth e Arukheea registrados, os quatro
  fluxos de mundo da Guerra estão em inteiro teor no Protocolo, todos
  gated/spec-only até produção com prova própria.
