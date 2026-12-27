# Fluxo de Ckesalth — Guerra do Khaaos (cânone de Lucas)

- **Versão:** 1.0.0 · **Data:** 2026-12-27 · **Autoridade do cânone:** Lucas Thomaz
- **Estado:** gated/spec-only. Este documento registra o fluxo em inteiro
  teor; ele **não** declara cronograma ao vivo, lista de espera em produção,
  vídeo/áudio do King ou da Embaixadora pronto, baú entregue ou Card A
  emitido. Implementação em produção é fatia seguinte, com prova própria.
- **Código:** `server/game/warProtocol.ts` (`CKESALTH_FLOW`,
  `createCkesalthSchedule`, `assignCkesalthRings`,
  `evaluateCkesalthAdvancement`) · **Testes:**
  `tests/official/war-protocol.test.ts`.

## Texto integral de Lucas (2026-12-27)

Em Ckesalth os sobreviventes de Priadus vão receber uma mensagem sobre o início dos Rings e das incursões conforme o cronograma  do calendário oficial da Guerra do Khaaos. Que será iniciado 30 minutos após o último Ring de Priadus. Na plataforma haverá o cronograma oficial de abertura dos Rings em Ckesalth ... com uma tela piscando em tons avermelhados a cada dois segundos ... transmitindo a cada 3 minutos uma mensagem em Live Action do King Krapula:

"Oh, vocês devem estar se achando invencíveis ... HAHAHAHAHA ... ainda não perceberam que o caos nem começou?! Passaram pela cidade e pela floresta, um passeio no parque perto de Ckesalth, que é onde o pesadelo começa ... a fumaça, o calor intenso e a areia que pode engolir um homem em segundos, colocará a prova quem são vocês ... merecedores ou fracassados!!! Aqui é onde cada homem e cada mulher passarão a refletir ... O QUE ESTOU FAZENDO AQUI??? E saibam, vocês estão aqui para construir um legado de guerra e conquistar a recompensa que poderá mudar vidas, ou melhor, vida, porque a maioria perecerá, será alimento para o deserto mortal de Ckesalth, onde apenas os mais fortes sobrevivem ou os mais estratégicos, nem tudo é força, mas tudo é estratégia ... de guerra. Sem piedade ... guarde isso, sem piedade, porque eles não terão. Em breve vamos abrir o mundo de Ckesalth ... então, atentos, a postos e não percam a incursão ... não percam a incursão ... NÃO PERCAM A INCURSÃO".

Aos 4 minutos restantes no cronômetro, haverá um pronunciamento "Ao Vivo" do King Krapula ... "Declaro aberto a lista de Espera das 3 primeiras incursões em Ckesalth" ... ao final das primeiras 300 inscrições, finalizando a lista de espera ... a mensagem inicial é retomada em loop até o cronômetro zerar ...

As demais inscrições seguirão o protocolo oficial de inscrição por ordem de chegada até a conclusão de 100 Inscrições por Ring. Porém, os jogadores inscritos para o 4° Ring de Ckesalth serão poupados pelo Marechal, não haverá batalha, mas um tour tecnológico por  Ckesalth, conduzidos pela Embaixadora, apresentando o mundo e algumas dicas aos jogadores, que vão receber um Baú Exclusivo de Ckesalth Nível 5, munições, acessórios  e armas (Todos os jogadores que receberem o Baú, serão qualificados automaticamente ao Nível 5 já podendo utilizar na próxima incursão e vão receber o Card A, estando automaticamente qualificados para Arukheea, mesmo tendo participado de apenas 1 Ring).

## Leitura operacional (sem acrescentar cânone)

- Início de Ckesalth: **30 minutos após o último Ring de Priadus**.
- Tela do cronograma pisca em tons avermelhados **a cada 2 segundos**;
  mensagem em live action do King a **cada 3 minutos** — roteiro acima,
  **vídeo/áudio não prontos**.
- Faltando **4 minutos**: pronunciamento do King abre a Lista de Espera das
  **3 primeiras incursões**; as **300 primeiras inscrições** fecham a lista
  (100 por Ring) e a mensagem inicial volta em loop até zerar.
- Demais inscrições: ordem de chegada, **100 por Ring** (MIO).
- **4º Ring**: sem batalha — jogadores poupados pelo Marechal, tour
  tecnológico conduzido pela Embaixadora, Baú Exclusivo de Ckesalth
  **Nível 5** (munições, acessórios e armas), qualificação automática ao
  Nível 5 utilizável já na próxima incursão e **Card A** — o passaporte
  para Arukheea: qualifica automaticamente mesmo com apenas 1 Ring em
  Ckesalth, exceção expressa à regra do mínimo de 3 Rings para avanço.
  Sem Card A, vale a regra geral: 3 Rings reais em Ckesalth.
- **Card A é opcional**: o jogador pode não usar o passaporte e insistir
  nas incursões até cumprir os 3 Rings reais — escolha dele, registrada.
  O Card A em si não concede XP, glória nem benefício de guilda; é
  passaporte de avanço, não recompensa de progressão.
- **Referência visual oficial do Card A** (aprovada por Lucas em
  2026-12-27, junto ao Card do Marechal):
  `Docs/guerra/Cards_Excecao_Referencia_Oficial_v1.md` e
  `Docs/Referencias/Guerra/Cards_Excecao_CardA_CardMarechal_v1.webp` —
  referência gated/spec-only, nenhum Card emitido ou no jogo por este
  registro.
- O fluxo de Arukheea foi entregue por Lucas em 2026-12-27 e registrado
  na PR #722 (mergeada na branch empilhada da #721, ainda não na main
  na data deste registro); nada aqui o antecipa.
