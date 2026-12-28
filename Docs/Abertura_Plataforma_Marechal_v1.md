# Abertura da Plataforma — Marechal, Embaixadora e King (v1)

Cânone de Lucas Thomaz, 2026-12-28, inteiro teor:

> Ah tá ... a abertura da plataforma é com Marechal convidando para o Ring ... abrindo o recrutamento e avisando que o alistamento para os Zheers está aberto. Ao fundo, a Embaixadora e King conversam sobre algo ... King aperta um botão e aparece na tela "U$1M de Recompensa" ... pisca três vezes ... envolta de sinais de atenção e luz amarelada ⚠️ ... e Marechal puxa um fio e a chamada termina ... a Embaixadora o avisa ... "E agora?!" ... o Marechal grita ... "PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS" ... a tela fica preta ... os dizeres "Chamada Encerrada"

Correção que originou esta frente, nas palavras de Lucas no mesmo dia: a
abertura que estava na plataforma era a de Arukheea, não a da plataforma.
O filme de Arukheea continua sendo a entrada daquele mundo; ele sai da
abertura da plataforma.

## Beats implementados (12 s, pulável desde o primeiro quadro)

| Tempo | Beat |
|---|---|
| 0,0–3,6 s | Marechal em primeiro plano convida para o Ring; legenda: "O alistamento para os Zheers está aberto." Embaixadora e King conversam ao fundo. |
| 3,6–6,3 s | King aperta o botão; "⚠ U$1M de Recompensa ⚠" pisca exatamente três vezes, em luz amarelada de alerta. |
| 6,6–8,2 s | Marechal puxa o fio; Embaixadora avisa: "E agora?!" |
| 8,2–10,3 s | Marechal grita: "PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS" |
| 10,2–12,0 s | Tela preta: "Chamada Encerrada". Depois, o fluxo segue para o freeze/cadastro canônico. |

- Quadro-chave produzido a partir das referências oficiais da Classe
  Especial (`Docs/Referencias/Classe_Especial/`): Marechal Henricks
  Hunterheads III com o fio na mão, Embaixadora Uryan Horks e King
  Krapulla no botão, tela de alerta amarelada ao fundo.
  Asset: `game-runtime/public/assets/video/abertura-plataforma-marechal.webp`
  (1920×1088).
- Sem som automático. Movimento reduzido ou economia de dados: quadro
  estático, sem piscar e sem blackout.
- Retrato: o corte ancora no Marechal (legível no G100); paisagem mostra
  os três e a tela de alerta.

## Limites honestos (sem alucinações)

- Isto é a abertura executável com quadro-chave produzido e beats
  temporizados no runtime. O filme live action contínuo desta cena ainda
  não foi produzido; quando Lucas aprovar a produção em vídeo, ele entra
  neste mesmo lugar, com os mesmos beats e o mesmo skip.
- "U$1M de Recompensa" e "PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS"
  são falas do cânone da abertura. Não são promessa pública de pagamento:
  o Protocolo KR de Recompensa continua gated até compliance, lastro,
  KYC e custódia provados.
- Veredito final é o reteste no G100 de Lucas, retrato e paisagem, com
  BUILD novo confirmado após merge e deploy. Merge é de Lucas.
