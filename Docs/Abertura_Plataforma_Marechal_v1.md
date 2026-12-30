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
- Retrato e paisagem mostram os três e a tela de alerta, quadro inteiro
  e centrado (correção Lucas, 2026-12-29 — ver seção abaixo).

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

## Filme live action contínuo (Lucas, 2026-12-29)

Lucas reprovou a abertura de quadro-chave com frases ("a atual tá muito
ruim rs ... essas imagens com frases") e mandou produzir o filme. Refinos
dele de 2026-12-28 entram na cena: ao final o Marechal parece nervoso,
esbraveja e cancela a ligação; King assustado pelo erro cometido;
Embaixadora indiferente; a raiva na voz do Marechal: "Temos palavra ...
PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS".

- Filme de 15 s montado de 2 clipes live action gerados a partir do
  quadro-chave oficial (convite com Embaixadora/King ao fundo; King no
  botão, alerta amarelo, Marechal virando furioso com o fio na mão) +
  blackout editado. O 3º clipe planejado (puxão do fio em close) não foi
  gerado: limite semanal de vídeo atingido na produção — registrado, não
  fingido. Beats queimados no filme, nenhum texto solto no DOM:
  convite (0,6–5,6 s), "⚠ U$1M de Recompensa ⚠" piscando exatamente três
  vezes (6,6–9,2 s), "E agora?!" (9,6–10,8 s), "Temos palavra...
  PAGAMOS AO SOBREVIVENTE DA GUERRA DO KHAAOS" (10,9–12,9 s), tela preta
  "Chamada Encerrada" (13,2–15 s).
- Assets: `abertura-plataforma-filme-paisagem.mp4` (1248×704, 15,000 s),
  `abertura-plataforma-filme-retrato.mp4` (720×1280, 15,000 s, corte
  ancorado no Marechal), pôster = quadro-chave oficial. Master abaixo
  de Full HD, sem upscale (mesma honestidade de Arukheea).
- Runtime: `<video playsinline>` fullscreen, fonte por orientação,
  PULAR ABERTURA desde o primeiro quadro, `OPENING_MS = 15000`;
  movimento reduzido/economia de dados mantém o pôster sem tocar.

## Som em inglês (Lucas, 2026-12-29)

Lucas aprovou o filme e corrigiu: "mas veio sem som" — idioma inglês,
a voz oficial da Classe Especial. A primeira montagem tinha descartado
o áudio; a correção mixa trilha nova dentro dos dois filmes (AAC
estéreo 48 kHz, −19,74 LUFS, pico −1,79 dBTP, 15,000 s):

| Tempo | Som |
|---|---|
| 0,65 s | Marechal: "Zheers. Enlistment is open. Enter the Ring." |
| 6,35 s | Clique do botão do King. |
| 6,6 / 7,47 / 8,34 s | Alerta amarelo: três bipes, um por piscada do U$1M. |
| 9,3 s | Embaixadora, indiferente: "What now?!" |
| 10,85 s | Marechal nervoso, com raiva: "We keep our word! We pay the survivor of the Khaaos War!" |
| 12,95 s | Puxão do fio + tom de chamada encerrada → silêncio no blackout. |

- Fundo: tom de sala e drone grave baixos, sem cobrir as falas.
- Runtime tenta tocar com som. Se o aparelho bloquear áudio automático
  sem toque, o filme segue mudo **sem nenhuma mensagem na tela**
  (Lucas, 2026-12-29: a opção de ligar som deve ser retirada); o
  primeiro toque em qualquer ponto da abertura reinicia o filme do
  zero com som no aparelho e rearma o relógio de 15 s, para nenhuma
  fala se perder. **PULAR ABERTURA** é só texto ainda menor (9 px, Lucas 2026-12-29) no canto
  inferior direito, sem fundo, desde o primeiro quadro; movimento
  reduzido/economia de dados mantém o pôster.
- Limite honesto: as falas novas são síntese em inglês na direção de
  timbre oficial (Marechal grave de comando, Embaixadora profunda e
  cerimonial), ainda sem o veredito de ouvido de Lucas no G100. Se não
  soar como os mesmos personagens, o lote é refeito — a régua de
  `Docs/A_Voz_Do_Caos_Vozes_Oficiais.md` continua valendo.
- Veredito final segue sendo o G100 de Lucas após merge + deploy + BUILD
  novo. Merge é de Lucas.

## Abertura centrada, sem música junto (Lucas, 2026-12-29)

Foto do G100 em paisagem: "Abertura descentralizada e com musica junto".
Causas provadas: (1) o filme retrato era um corte ancorado no ombro do
Marechal — Embaixadora/King fora do quadro e legendas cortadas; (2)
`<source media>` só escolhe a fonte no load, girar o aparelho mantinha o
filme da outra orientação e o `object-fit: cover` virava zoom; (3) os
botões caíam no topo à direita (regra `max-height` das telas da
plataforma) grandes sobre a cena; (4) o primeiro toque na abertura é o primeiro
gesto e disparava a música do lobby por cima do filme.

Correção: retrato reenquadrado do master paisagem (720×1280, quadro
inteiro centrado sobre fundo desfocado da própria cena, áudio em inglês
preservado); CSS `object-fit: contain` + `object-position: center` nas
duas orientações; runtime troca retrato/paisagem ao girar preservando
tempo e estado de som; sem mensagem de som e PULAR ABERTURA só texto
pequeno no canto, sem fundo (veredito de Lucas na sequência); enquanto a
abertura está na tela (`__krOpeningActive`) o primeiro gesto só
desbloqueia o áudio e o lobby entra no `kr:opening-ended`, nunca junto
do filme. Veredito final: reteste de Lucas no G100, retrato e paisagem,
girando o aparelho durante a abertura, com BUILD novo confirmado.

## Tela inteira sem preto nas laterais (Lucas, 2026-12-29)

Vendo a prova paisagem, Lucas: "sem esse espaço preto nas laterais...
para ocupar a tela inteira". O preto era o `contain` em viewport
ultrawide (barra do navegador): quadro inteiro, mas faixas pretas dos
lados. `cover` no filme principal ocuparia a tela cortando o topo
("U$1M de Recompensa") e as legendas de baixo — inaceitável.

Correção: atrás do quadro inteiro centrado entra o mesmo filme como
backdrop desfocado em `cover` (mudo, sincronizado em play/pause/
reinício/giro, com correção de deriva), preenchendo a tela inteira nas
duas orientações sem faixa preta e sem cortar rosto nem legenda.
Movimento reduzido/economia de dados: pôster do backdrop desfocado
preenche, filme principal parado no pôster. Veredito final: G100 de
Lucas após merge + deploy + BUILD novo, retrato e paisagem.

## Sem relay, TV desligando e logo KR (Lucas, 2026-12-29 23:16/23:19)

Veredito G100 de Lucas: "abertura com relay ... ela abre a primeira
cena sem som e depois retorna com som". Causa: quando o aparelho
bloqueava o áudio automático, o primeiro toque reiniciava o filme do
zero com som (e rearmava o relógio de 15 s) — a mesma cena passava
duas vezes. Correção canônica: abertura única contínua; o primeiro
toque libera o som no ponto atual, sem reiniciar filme, backdrop ou
relógio, sem mensagem/botão de ligar som e sem música do lobby junto.

Adendo de cânone de Lucas na mesma noite: "a hora que dá chamada
encerrada ... eu queria um efeito de TV desligando e surgi o logo do
KR". Ao fim natural da abertura (filme encerrado ou relógio de 15 s),
após "Chamada Encerrada", a imagem colapsa como TV CRT desligando —
tela para linha horizontal, linha para ponto — e do ponto surge o
logo oficial do KR (emblema `assets/brand/kr-emblem-official.jpg`,
nunca texto "KR" em fonte), segurando um instante antes da transição
limpa para o lobby/alistamento. Fullscreen retrato e paisagem, sem
preto nas laterais. PULAR ABERTURA continua pulando direto, sem TV
nem logo. Movimento reduzido/economia de dados vai direto, sem
efeito. Veredito final: G100 de Lucas após merge + deploy + BUILD novo.

## Sem paraquedas no transporte (Lucas, 2026-12-27; veredito 2026-12-29)

Protocolo universal: transporte chega, porta/rampa abre e começam
15 s protegidos sem atacar nem ser atacado até o Ring, em todos os
mundos, nunca paraquedas. Veredito G100 de Lucas em 2026-12-29:
"soldados ainda pul do trem de paraquedas" no CIGKV. Causa: o salto
antecipado de porta marcava `dropPhase='chute'` (jogador, bots e
servidor autoritativo), e o render desenha dossel nessa fase.
Correção: salto de porta/rampa é queda curta `dropPhase='door'`
(gravidade do mundo, sem dossel) em trem, comboio e lancha, offline
e online, mantendo corredor seguro e escudo de 15 s. Desembarque
obrigatório na parada segue pousando direto na plataforma/rampa.


## Correção som desde a primeira fala (Lucas, G100 2026-12-30 17:23 BRT)

Veredito de Lucas: entrada da abertura sem som, com delay, sem a
primeira fala do Marechal; o som começava apenas no alerta da
recompensa. Causa: com o autoplay com som bloqueado, o filme rodava
mudo e o primeiro toque desmutava no ponto atual — as falas iniciais
já tinham passado.

Correção: bloqueado sem toque, o filme segura no quadro inicial e
não roda mudo; o primeiro toque toca do início, com som desde a
primeira fala do Marechal, cena única contínua sem relay e sem
mensagem de som. O relógio de 15 s só arma quando o filme realmente
toca. Fullscreen, legendas em inglês e TV desligando + logo KR ao
fim seguem como estavam.
