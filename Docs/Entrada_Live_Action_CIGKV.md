# Entrada live action — CIGKV (primeira cena)

Decisão de Lucas (2026-12-19 13:52 BRT): o Zu atual, com bonecos amadores
sem realismo, estraga a entrada. Entrada padrão em live action por mundo,
sem o jogador em cena; cenas repetidas não são problema — ingressa uma vez
por mundo, morreu Game Over. O que importa é da chegada para frente.

## Primeira cena: CIGKV (cartão de visita)

Roteiro-base (7–10 s, repetido a cada ingresso no CIGKV):

1. Plano de abertura: trem do Zu chegando à vila militar abandonada, dia
   claro com poças e lama (clima travado do CIGKV), escala e som antes de
   qualquer explicação. Nenhum jogador, nenhum boneco em cena.
2. O mundo se revela: casas pastéis de oficiais, rua de terra com poças,
   torre de vigia e o vale/mirante com a placa-bandeira KR ao fundo.
3. Voz do Caos (inglês oficial, Marechal) nomeia o mundo e o perigo em uma
   frase; KTD do CIGKV ("Pressure Speaks") sobe por baixo.
4. Corte seco para o primeiro quadro jogável, na mesma direção da cena —
   spawn legível, estrutura-assinatura no quadro sem girar a câmera, HUD
   clean presente. Da chegada para frente é o jogador.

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
roteiro acima; o asset pousou em
`game-runtime/public/assets/video/cigkv-entry-live-action.mp4`
(960×540, 10 s, ~1,3 MB, sem áudio — Voz do Marechal por cima) com
poster `cigkv-entry-poster.jpg`, e o manifesto declara
`videoApproved: true`. Mundo sem asset aprovado segue no fallback
cartão cinematográfico + Voz do Caos; nenhum vídeo substituto é
fabricado sem aprovação de Lucas.
