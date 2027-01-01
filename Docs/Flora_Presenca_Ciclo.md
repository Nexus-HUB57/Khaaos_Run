# Flora — ciclo de presença (aberto por Lucas, 2027-01-01 14:30 BRT)

Decisão: Lucas, testando BUILD `36eb340` no G100, registrou "CIGKV até o
momento ok ... sem presença da respectiva flora" e abriu o ciclo de
presença. Dono da frente flora: Ben2. Orquestração: Ben57 AI. Merge e
veredito G100: Lucas. Nenhuma alteração de jogo antes do baseline medido.

Filosofia (Lucas, 2027-01-01): engenharia reversa de processo,
implementação nossa, sem Ctrl+C/Ctrl+V — otimizar e melhorar. O princípio
de referência é não pintar o que ninguém vê (visibilidade antes de
textura, estilo Horizon): no KR ele vira disciplina de overdraw, porque
visibility buffer/Hi-Z/culling GPU não cabem no WebGL2/Three 0.169 do
G100, e depth prepass aqui é custo, não ganho (GPU tile-based já rejeita
fragmento ocluso dentro do tile).

## Estado provado na abertura

- #761 massa soldada (dossel opaco, sem alpha — já não paga overdraw de
  folha), #765 cull com histerese 110–118 m, #766 textura/material por
  mundo: mergeadas, BUILD `36eb340` ao vivo. NENHUMA aumenta presença.
- Auditoria 2026-12-31 (main `928ea1fb`), contagens Low: árvores CIGKV
  ~35, Barburhen ~49, Priadus ~246, Ckesalth ~28, Arukheea ~88; arbustos
  ~20 (Barburhen 44). Só Priadus tem mata densa + sub-bosque; Barburhen
  tem dense+scrub. CIGKV/Ckesalth/Arukheea sem camada densa/sub-bosque no
  Low; plantio uniforme na arena 5× (~894 m) e districtClear excluem
  distritos — presença diluída onde o jogador anda.
- Quem sofre overdraw é grama/sub-bosque em planos com alphaTest +
  DoubleSide (tufo 3 planos cruzados, samambaias). Adicionar mata
  fechada com planos alpha sem tratar overdraw compra o problema sem a
  engine. Por isso: baseline → variantes → presença, nesta ordem.

## Fase 0 — baseline medido (antes de qualquer variante)

Dono Ben2, atrás de flag/sonda, sem tocar main jogável:

1. Rota fixa por mundo: desembarque → centro, Low e High, retrato e
   paisagem. Registrar FPS sustentado (mediana e p5), frametime,
   draw calls, tris, instâncias desenhadas por camada (árvore, arbusto,
   grama, sub-bosque) e tempo de compilação de shader.
2. Sonda de presença: flora visível contada no 1º quadro (sem girar
   câmera) e ao longo do corredor, por mundo — contagem, não impressão.
   Presença = instâncias dentro do frustum e do raio de cull, separadas
   por camada e por tier (near/mid/impostor).
3. Overdraw estimado da camada alpha: render de bancada da camada com
   material de contagem, ou timer query de GPU onde disponível; sem
   número, registrar método e limite da medida. Baseline sem método
   não é baseline.
4. Entregável: tabela baseline versionada neste doc (PR de docs) +
   capturas tamanho-telefone antes, por mundo. Critério de saída da
   fase: números reproduzíveis na mesma rota/BUILD.

## Fase 1 — variantes de overdraw, uma por vez (Priadus primeiro)

Priadus é onde a mata densa já existe e o overdraw morde. Cada variante
atrás de flag, medida contra o baseline na mesma rota; variante que não
move frametime, afina folha ou cria flicker na banda de histerese morre
no spike, sem entrar na main.

a) FrontSide na grama/samambaia (planos cruzados: sempre há plano de
   frente; DoubleSide dobra fragmento de costas).
b) alphaToCoverage com alphaTest reduzido (MSAA já ligado no caminho
   principal; provar degradação no fallback antialias:false e afinação
   de folha à distância com mip).
c) Count dinâmico de instâncias por distância dentro do chunk de grama
   (culling de instância em CPU, sem GPU; estende o cloudCull existente).
d) Faixa alpha encurtada, impostor opaco mais cedo (troca overdraw por
   massa, mesmo princípio do dossel soldado).
e) Tamanho de tufo × densidade: tufo mais cheio por textura, menos
   planos sobrepostos em tela.

Critério de adoção de variante: ganho ≥10% de frametime no Low na rota
fixa, OU mesma performance liberando orçamento para a camada de presença
da Fase 2 — o objetivo não é economizar por economizar, é comprar mata
fechada com o orçamento liberado. Prova visual antes/depois em tamanho
de telefone obrigatória antes de recomendar merge.

## Fase 2 — presença por mundo, bioma coerente completo

Só com orçamento medido da Fase 1. Viés de plantio corredor/distritos
(padrão Barburhen/Priadus) antes de multiplicar árvore cara; camada
barata coerente por bioma, nenhum bioma pela metade:

- CIGKV (cartão de visita; dia claro, poças/lama, rua de terra, casas
  pastéis): arbusto de vala e capim de beira de rua de terra, sub-bosque
  baixo nos distritos sem bloquear mira nem o vale/mirante; presença no
  1º quadro do desembarque é o critério visual.
- Barburhen (cidade fantasma, fauna/flora dominantes): adensar scrub e
  mato tomando estruturas velhas; cloudCull com re-orçamento de draws
  medido (célula 150 m hoje sem nuvem).
- Priadus (mata densa): manter referência de densidade; presença já
  existe — aqui a fase é não regredir FPS com as variantes adotadas.
- Ckesalth (resort sem mar/montanhas): capim/scrub seco coerente, sombra
  de palmeira/árvore de resort sem virar selva; comboio e distritos com
  presença legível no Low.
- Arukheea (ilha/prisão sem painéis solares/horta): sub-bosque de
  palmeira e mato costeiro, sem esconder desembarque naval nem marco.

Regras de presença: determinística (seed fixa, sem aleatoriedade de
spawn), sem bloquear view/aim no 1º quadro, hero assets legíveis sem
girar câmera, dedo-duro continua denunciando sem morder (cânone), flora
não vira dano direto.

## Orçamento G100 Low (gate, não meta)

- FPS sustentado na rota fixa não pode cair abaixo do baseline do mundo;
  qualquer queda >5% de frametime reprova a fatia, mesmo com presença
  maior — presença se compra com overdraw liberado, não com frame.
- Draw calls e tris por mundo registrados antes/depois; teto é o do
  baseline + orçamento liberado medido na Fase 1, nunca número inventado.
- Banda de cull 110–118 m sem flicker (histerese #765 intacta); célula
  inteira sumindo/pipocando reprova.
- Desktop FPS não prova telefone. Veredito final é Lucas no G100, BUILD
  novo confirmado no bundle antes do roteiro.

## Ordem de PRs (uma frente, um dono: Ben2; Ben57 orquestra)

1. PR docs: este plano (registro inteiro teor) — sem código de jogo.
2. PR sonda/baseline atrás de flag + tabela baseline neste doc.
3. PRs de variante, uma por vez (a–e), cada uma com medida contra
   baseline e prova visual; mortas no spike não viram PR de main.
4. PR presença CIGKV (cartão de visita primeiro) → veredito G100.
5. PR presença Ckesalth + Arukheea (camadas baratas) → veredito G100.
6. PR cloudCull/re-orçamento Barburhen/Priadus se o baseline pedir.
7. Fechamento: tabela final presença × frametime por mundo neste doc.

Cada PR: CI completo verde no head exato antes de liberar, prova visual
antes de recomendar merge visual, merge só Lucas, deploy ≠ BUILD ≠
veredito. Stall de frente se declara cedo com bloqueio e próximo passo —
nunca silêncio até Lucas cobrar.

## Critérios de matar o ciclo (ou a fatia)

- Variante/fatia que custa frame sem comprar presença contada.
- Presença que bloqueia mira, esconde hero asset ou quebra bioma.
- Flicker novo na banda de cull ou célula pipocando.
- Número sem método: medida não reproduzível volta pra Fase 0.
