# Entrada live action — CIGKV (primeira cena)

Decisão de Lucas (2026-12-19 13:52 BRT): o Zu atual, com bonecos amadores
sem realismo, estraga a entrada. Entrada padrão em live action por mundo,
sem o jogador em cena como protagonista; cenas repetidas não são problema —
ingressa uma vez por mundo, morreu Game Over. O que importa é da chegada
para frente. Refinamento de Lucas (2026-12-20 08:03 BRT), após ver o
primeiro vídeo no G100 (gráfico muito bom, mas curto/sem sentido): "só
faltou o acidente e os Zheers desembarcando ou saltando". O grupo genérico
de Zheers entra em cena de costas/silhueta — o jogador continua não
aparecendo como protagonista.

## Primeira cena: CIGKV (cartão de visita)

Roteiro (10 s, repetido a cada ingresso no CIGKV):

1. 0–2 s: trem do Zu entrando na vila militar abandonada, dia claro com
   poças e lama (clima travado do CIGKV), casas pastéis de oficiais.
2. 2–4 s: o acidente do Zu acontece — freada brusca/descarrilamento
   parcial, faíscas, poeira e lama levantando; o trem para torto na rua
   de terra. É o evento do Zu materializado na cena padrão, sem mudar a
   mecânica do evento aleatório no ring.
3. 4–7 s: as portas abrem e os Zheers desembarcam/saltam do vagão —
   grupo de costas/silhueta, sem protagonista identificado, caindo na
   lama e se espalhando.
4. 7–9 s: avanço pela rua de terra, torre de vigia e placa-bandeira KR
   ao fundo, vale/mirante no horizonte. Voz do Caos (inglês oficial,
   Marechal) por cima, sem corte no fim da frase.
5. 9–10 s: corte seco para o primeiro quadro jogável, na mesma direção
   da cena — spawn legível, estrutura-assinatura no quadro sem girar a
   câmera, HUD clean presente. Da chegada para frente é o jogador.

## O que não muda

- Evento do Zu por ring (acidente, incêndio, bomba etc.) e transporte por
  mundo (trem CIGKV/Barburhen/Priadus; comboio Ckesalth/Arukheea).
- A mecânica do ring começa no desembarque; a cena é ritual de chegada,
  não gameplay, e nunca bloqueia input nem a autoridade da sim.

## Regras de produção

1. CIGKV primeiro; a cena dele é a referência interna das outras quatro.
2. Sem placeholder amador: mundo sem cena aprovada usa key art oficial +
   Voz do Caos até a cena nascer — nunca boneco provisório.
3. G100 manda: vídeo comprimido com poster, pré-carregado durante o
   loading, fallback estático se a rede falhar; a cena nunca trava o boot
   nem rouba FPS do ring.
4. Pulável com respeito ao ritual: primeira entrada assiste inteira; nas
   seguintes, toque para pular após os primeiros segundos (proposta do
   orquestrador; Lucas decide).
5. Inteiro teor no repo: roteiro, asset e especificação no Khaaos_Run.

## Estado honesto desta frente

Infraestrutura do player de cena (`liveActionEntry3d.js`, chunk leve
`game-bootstrap`, ligado no `startMatch`) entrou antes do asset. Em
2026-12-19 22:36 BRT Lucas aprovou gerar 1 vídeo da cena do CIGKV pelo
roteiro então vigente; o asset pousou em
`game-runtime/public/assets/video/cigkv-entry-live-action.mp4`
(960×540, 10 s, ~1,3 MB, sem áudio — Voz do Marechal por cima) com
poster `cigkv-entry-poster.jpg`, e o manifesto declara
`videoApproved: true`. Mundo sem asset aprovado segue no fallback
cartão cinematográfico + Voz do Caos; nenhum vídeo substituto é
fabricado sem aprovação de Lucas. Em 2026-12-20 08:01 BRT Lucas aprovou
refazer 1 vídeo de 10 s mostrando os Zheers chegando ao CIGKV e, às
08:03 BRT, refinou: acidente do Zu + Zheers desembarcando/saltando, no
mesmo padrão gráfico aprovado. O asset refeito substituiu o anterior no
mesmo caminho (960×540, 10,0 s, ~1,3 MB, sem áudio) com poster novo.

## Correção pós-live-action (Lucas, G100 2026-12-29)

Veredito de Lucas com foto do CIGKV em retrato: "CIGKV bugado" e "Depois
do Live Action ... apareceu a entrada Roblox ainda". Causa provada:
timelines desencontradas — o filme dura 10 s e o trem só chega aos 16 s
(`ZU_TRAIN.ARRIVAL_MS`); o fim do overlay derrubava a cobertura e a
câmera voltava ao interior com passageiros procedurais pelos 6 s
restantes (pulando o filme após 2 s, eram 14 s de vitrine).

Correção: `_liveActionShown` é o latch anti-resíduo da partida — o fim
do overlay (`_liveActionCover`) não o derruba; só o desembarque limpa
os dois. Com live action na partida, a câmera do trem pós-filme é a
chegada vista de fora (`exterior`: três quartos pela frente, lado da
porta, locomotiva e vagão 0 no quadro, retrato e paisagem), nunca o
interior. Sem filme aprovado (Barburhen/Priadus), a vitrine a bordo
segue como estava até a cena deles pousar. Protocolo intacto: evento do
Zu, janela de salto, portas e os 15 s protegidos após a chegada não
mudam; o prompt de counterplay continua acima de tudo. Guarda:
`game-runtime/test/cigkv-trem-pos-live-action.test.js` (inclui controle
negativo: cinema a bordo colado à porta × exterior longe do interior).
Veredito final é o reteste de Lucas no G100 após merge + deploy + BUILD
novo: filme → chegada de fora → desembarque, sem interior Roblox.


## Correção estação sem vagão (Lucas, G100 2026-12-30 17:23 BRT)

Veredito de Lucas: manter só a entrada live action completa de 15 s;
o vagão Roblox é desnecessário; o jogo deve iniciar na estação de
desembarque, não em lugar aleatório como teletransporte.

Correção: cena CIGKV de 15 s completa (asset aprovado de 10 s toca
inteiro em ritmo medido, sem congelar nem inventar cena), fullscreen
sem barras, sem pular antes do fim. Nenhum TrainRide é instanciado
no CIGKV — nasce a estação de desembarque e o jogador já ocupa o
slot exato da plataforma desde o primeiro quadro (sim offline e
autoridade online em paridade); o desembarque do protocolo libera o
controle no mesmo lugar, com escudo de 15 s, sem teletransporte.
Barburhen/Priadus seguem com o trem como estavam.
