# Fase 71 — PARTIDA REAL DO COMBOIO + ESTEIRA DA VIA + VIDRO REAL

> "prosseguir com otimização aumentando o grau de realismo end to end"

A viagem do ZU já tinha anatomia (F67), interior por operativo e armamentos
(F68), estação canônica (F69) e física de trem real a bordo (F70). O gap que
restava era o momento MAIS visto do protocolo: **o que acontece com o trem
depois do handover**. Até a F71 o comboio inteiro — trem, viaduto, catenária —
desaparecia NUM ÚNICO FRAME no handover (salto OU chegada), e o viaduto viajava
COLADO ao trem como um diorama: dormentes e pilares nunca passavam pelo jogador.
A Fase 71 fecha esses dois buracos de realismo com a regra de ouro herdada:
**nenhum número de realismo é improvisado na apresentação** — toda constante e
fórmula vivem na SSOT `zuRideFx.js` (FX puras), consumidas por cliente e testes.

## 1. Partida real do comboio (FIM do "evaporizar")

Antes: `main3d.#endTrainRide` chamava `dispose()` imediatamente no handover —
o jogador pousava na plataforma e o trem INTEIRO sumia na frente dele; quem
saltava via o trem evaporar em plena rota.

Agora o comboio segue o protocolo PÓS-HANDOVER (`trainRide3d.departStep`) SEM
capturar a câmera (o jogador já controla):

| Etapa | Contrato (SSOT F71) |
| --- | --- |
| Salto | `end('jumped')` NÃO descarta: o trem continua a viagem canônica até a estação (`departStep` → `#drive`) — o saltador luta com o trem VIVO atrás |
| Chegada | trem permanece NA ESTAÇÃO: dwell canônico de `DEPART_DWELL_MS = 4500 ms` (cadência do protocolo ~5 s entre vagões) |
| Solta do freio | `brakeHiss` 1× no início do dwell |
| Partida | rampa QUADRÁTICA (`departSpeedAt` — arrancada de trem carregado) por `DEPART_ACCEL_MS = 9000 ms` até a MESMA VMAX da rota (2·len/16 s = 18,75 m/s na rota canônica) |
| Via total | rodas continuam o rolamento REAL pela via TOTAL (rota + `departTraveledAt` — integral analítica, /1000 embutido); clack dos juntas e sway ∝ velocidade de partida continuam |
| Apito | `trainWhistle` 1× no primeiro instante pós-dwell (partida anunciada) |
| "id" | `gone()` true somente quando a via TOTAL de partida ≥ `max(1.3·len, 210 m)` (`departGoneMs`) — o ÚLTIMO vagão (~197 m de comboio) limpou a estação ANTES do `dispose()` |

`main3d.updateCamera` roda `departStep(dt)` após o handover e só faz
`dispose()` quando `gone()` — nada visível desaparece.

## 2. Esteira da via (FIM do diorama)

O viaduto do frame deslizava junto com o trem: pilares/mastros/dormentes
PERMANECIAM fixos em relação ao comboio — nenhum paralaxe, nenhum sinal de
velocidade vindo da pista. Agora a via é uma ESTEIRA dirigida pela via TOTAL
percorrida (rota + partida):

- `trackShiftAt(traveled, pitch)` = `−(via mod passo)` — travessas (passo
  `SLEEPER_PITCH_M = 0.65 m`) deslizam PARA TRÁS sob o trem a cada frame;
- `trackWrapAt(baseX, deckMin, span, shift)` = enrolamento infinito DENTRO do
  deck (212 m) — pilares, capiteis, mastros e braços de catenária (passo
  `PIER_PITCH_M = 24 m`, a MESMA grade do viaduto) PASSAM pelo trem e
  reaparecem adiante, sempre ancorados à ponte;
- skip honesto: via total inalterada (trem parado/dwell) = ZERO escritas;
- custo por frame: 326 travessas + 36 peças enroladas — escritas de matriz
  O(1), zero alocação (mesmo `dummy` do F70).

Em `shift = 0` (frame 0) as posições são EXATAMENTE as do build — o teste
prova a identidade.

## 3. Vidro real nas janelas (dos DOIS lados — salão envidraçado)

As janelas dos vagões eram FAIXAS EMISSIVAS opacas (LITWIN) EMBEBIDAS em
paredes cheias — o vidro era invisível por DENTRO (a parede opaca cobria o
vidro; o passageiro via parede, não o mundo). Agora:

- vagão da câmera: material `WINGLASS` — transparente (opacity 0.30), brilho
  quente interno preservado (emissive 0xffcf7a, intensidade 0.55 — o pin das
  "janelas acesas" da F67 continua verde);
- **paredes ENVIDRAÇADAS**: as paredes cheias do vagão 0 (face −Z completa e
  a face +Z ao redor da porta SSOT) viraram PIERS instanciados (18 instâncias
  em 1 draw call: colunas entre janelas + peitoril + verga) e as 16 janelas
  foram CENTRALIZADAS no plano da parede (z ±1.62) — o vidro é visível DOS
  DOIS LADOS: por dentro, o passageiro VÊ o mundo, a esteira da via e as
  edificações passarem (paralaxe real);
- vagões traseiros: instância própria `WINGLASS_IM` (opacity 0.42) — o salão
  traseiro continua legível de fora, mas o vidro TRANSPARENTE;
- payoff combinado: pelo vidro o jogador VÊ a esteira da via passando, os
  pilares e a cidade — a velocidade do trem finalmente É visível;
- orçamento: −3 paredes cheias +1 instanciado = **136 objetos (≤ 140)**.

## 4. Pipeline de IA fecha o laço

- **RAG**: este documento + `zuRideFx.js` (F71) no corpus canônico;
- **MCP**: `zu_ride_fx_facts` estendido com os fatos da PARTIDA (dwell 4,5 s,
  rampa 9 s, cruzeiro = pico da rota, gone s, passos da esteira 0,65/24 m);
- CLI: `node tools/zu-ai/zu-ai.mjs ridefx [len]` devolve o contrato completo.

## 5. Orçamento e determinismo

- Malha total do comboio: **136 objetos — 2 MENOS que a F70 (≤ 140 pinado)**:
  as 3 paredes cheias do vagão 0 saíram, entrou 1 InstancedMesh de piers; a
  partida, a esteira e o vidro não acrescentam malha;
- Nenhum `Math.random`: partida/esteira são funções puras de (departMs, rota);
  a MESMA partida produz o MESMO frame em qualquer máquina;
- Contratos preservados: pose/portas/salto/armory/estação
  (`zuTrain.js`/`zuArmory.js`/`station3d.js`) NÃO mudam; o áudio onboard
  (apito/porta/freio 1×) fica intocado — o contrato de som da partida é
  PRÓPRIO do pós-handover (`departStep`), sem duplicar gatilhos.

## 6. Testes (`test/zu-departure.test.js` — 11 novos)

1. partida PURA: 0 no dwell, rampa quadrática monotônica até VMAX, escala com
   a rota (k²=¼ em len 300);
2. integral analítica ≡ quadratura numérica da velocidade (tolerância 0,35 m);
3. norm 0..1 + `departGoneMs` inversão EXATA (um ms antes ainda não id) +
   piso absoluto 210 m em rota curta;
4. esteira: shift = −(via mod passo) em (−passo, 0] (sem −0), wrap sempre
   dentro do deck, enrolamento conservativo;
5. pós-handover: dwell IMÓVEL e depois partida COLINEAR com a rota, avanço =
   integral pura (paridade < 1e-6);
6. rodas: rolamento pela via TOTAL (paridade < 2e-3 — precisão Float32) e
   roda permanece NO TRILHO;
7. esteira na prática: travessa desloca −(via mod 0,65) e TODOS os pilares na
   fórmula de enrolamento;
8. saltador: trem NÃO evaporiza — termina a viagem, permanece e parte; onDone
   UMA vez; `gone()` só no fim; dispose limpa TUDO;
9. som da partida: solta do freio no início do dwell, apito 1× pós-dwell,
   rumble volta ∝ velocidade, clack continua;
10. vidro real: janelas (câmera + instanciadas) transparentes com brilho
    interno > 0.4;
11. orçamento: malha ≤ 140 + skip honesto da esteira (via inalterada = 0
    escritas); pin `train-ride-vehicles` atualizado (+18 piers envidraçados).

Pins existentes preservados: `zu-ride-realism` (14), `train-ride-vehicles`
(contagens + orçamento), `zu-armory`, `zu-station`, `zu-ai-tools` (7 tools).
