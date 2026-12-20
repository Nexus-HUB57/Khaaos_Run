# Zu — eventos por ring e counterplay (2026-12-20)

Decisão de Lucas no G100 (BUILD `d382487`, 2026-12-20 10:32 BRT):
"não estou conseguindo entrar em Barburhen ... após o live action ainda
aparece uma parte do trem do Roblox ... dependendo do Zu não é saltar
ou colocar o cinto ... tem máscara de gás, etc que ainda não foram
contemplados e podemos atacar hj". Autorização de execução às 17:07 BRT
sobre a main `d382487`.

## Entrada em Barburhen pelo QG

Causa: o QG forçava CIGKV e desabilitava o seletor de mundos sem
`?beta=1` na URL; a marca de beta não persistia entre sessões e nada na
tela ensinava o contorno. Correção: nesta fase de teste o seletor é
sempre tocável, CIGKV segue o mundo padrão e a escolha persiste no
aparelho (`KR_QG_WORLD_V1`). `?beta=1` continua aceito por
compatibilidade, sem trancar nada. O start oficial de lançamento
continua decisão de Lucas.

## Resíduo do trem após o live action

Causa: o overlay do vídeo (10 s) rodava sobre a sim do transporte
(portas aos 8 s, chegada do vagão 0 aos 16 s); ao fechar, o jogador
caía dentro do vagão por ~6 s vendo interior e bonecos, e a janela de
salto passava escondida atrás do vídeo.

Correção: onde há cena live action habilitada, ela substitui a vitrine
do transporte. A câmera da ride (trem ou comboio, offline e online) não
captura enquanto o jogador está a bordo sob cobertura; o corte é ao
primeiro quadro (spawn) até o desembarque/salto. Evento do Zu, rota,
autoridade da sim/sala e escudo de pouso seguem intactos por baixo —
muda só a apresentação. Mundo sem cena aprovada mantém a apresentação
atual do transporte (nenhum placeholder amador).

## Eventos do Zu e counterplay por evento

Sorteio determinístico por (seed, ring), um evento por ring, dano total
≤ 10 VL, só a bordo, nunca mata sozinho:

| Evento | Dano | Counterplay |
| --- | --- | --- |
| Acidente | 5 VL instantâneos | **APERTAR CINTO** na janela de aviso (1,2 s) — zera o impacto |
| Incêndio | 2 VL/s × 5 s | **SALTAR** pela porta/lateral |
| Bomba | 8 VL instantâneos | **SALTAR** pela porta/lateral |
| Vazamento de gás (novo) | 2 VL/s × 4 s | **PEGAR MÁSCARA DE GÁS** no aviso ou durante — zera a exposição restante |

Regras:

- Prompt grande de toque acima da cena live action (z-index 95 > 90):
  salto, cinto e máscara nunca ficam escondidos atrás do vídeo.
  Gramática mobile por toque; tecla E/recolher também aciona
  cinto/máscara a bordo no desktop.
- Cinto depois do impacto não vale; máscara durante o gás vale e para
  o dano restante. Proteção errada não mitiga nada.
- Offline a sim valida; online a sala autoritativa valida
  (`zu_counterplay`) com a mesma janela da SSOT
  (`src/shared/zuInterior.js`). O trem online passa a sortear e enviar
  o evento como o comboio já fazia.
- Textos do comboio espelham os do trem (vagão→carroceria,
  porta→lateral), inclusive o gás.

## Prova e reteste

Guarda `game-runtime/test/zu-gas-mascara-cinto.test.js` (vermelho antes,
verde depois) + suíte afetada e build de produção. Reteste no G100 após
merge+deploy, BUILD novo no F3: QG troca para Barburhen sem `?beta=1` e
entra; CIGKV sem resíduo de interior após o vídeo; prompt de
counterplay visível sobre a cena conforme o evento sorteado; FPS Low
mantido.
