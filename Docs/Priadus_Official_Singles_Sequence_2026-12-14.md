# Sequência oficial de singles — Priadus

**Aprovação de uso no mundo:** Lucas Thomaz, 14/12/2026. Esta decisão define a trilha de Priadus no runtime de Khaaos Run; não autoriza distribuição comercial ou lançamento em plataformas externas.

## Ordem aprovada

| Ordem | Single | Origem | Arquivo do runtime | Duração |
|---:|---|---|---|---:|
| 1 | **Violet Trace — Single 1** | Prova 2, direção rap gangster old-school | `priadus-single-01-violet-trace.mp3` | 184,372 s |
| 2 | **Roots in the Dark — Single 2** | Single já existente no repositório do jogo | `priadus-roots-in-the-dark.mp3` | 86,883 s |
| 3 | **Violet Trace — Single 3** | Prova 1, arranjo boom-bap cinematográfico | `priadus-single-03-violet-trace.mp3` | 179,383 s |

As faixas 1 e 3 mantêm a mesma letra original, com arranjos distintos, para formar a sequência aprovada. O nome do Single 2 e sua gravação existente foram preservados.

## Duração e reprodução

A passagem completa pelas três faixas dura **450,638 s (7 min 30,638 s)**, abaixo do limite de **600 s (10 min)** informado para o Ring. O slot `Priadus` toca Single 1 → Single 2 → Single 3 e reinicia em Single 1 se o Ring continuar ativo após a primeira passagem. Ao trocar de slot, a playlist para e o player segue o destino normal (trem, Ring final, vitória ou outro mundo).

O arquivo antigo `priadus-the-dragon-sleeps.mp3` permanece preservado, sem exclusão; ele deixa de ser a seleção ativa de Priadus. Os demais slots musicais não mudam.

## Validação técnica e audição humana

Os três arquivos são MP3 estéreo, 44,1 kHz e aproximadamente 192 kbps. `ffprobe` e decodificação completa por `ffmpeg` passaram em 15/12/2026. Os hashes e detalhes técnicos estão no [manifesto da sequência](../game-runtime/public/assets/music/priadus-official-single-sequence.json).

Na mesma data, a suíte completa do runtime terminou com 1.946 testes aprovados, 13 ignorados e nenhuma falha. Os checks de GitHub Actions da PR #534 tiveram 28 aprovações, 7 itens ignorados e nenhuma falha; a PR foi mesclada.

O teste de navegador usou Chromium 156 e `HTMLAudioElement` real no runtime servido por Vite. Os eventos `ended` avançaram por Single 1 → Single 2 → Single 3 e retornaram ao Single 1, sem erros de mídia. Para acelerar o teste, cada faixa foi buscada para perto do fim; isso verificou carregamento e transições, não uma audição integral.

### Medições do sinal

As medições EBU R128 e de silêncio foram feitas com FFmpeg em 15/12/2026. Elas descrevem os arquivos decodificados e não substituem a avaliação auditiva.

| Single | Loudness integrado | LRA | True peak | Trecho final abaixo de −60 dBFS |
|---|---:|---:|---:|---:|
| 1 — Violet Trace (Prova 2) | −12,2 LUFS | 10,5 LU | +0,5 dBFS | 2,680 s |
| 2 — Roots in the Dark | −13,2 LUFS | 9,7 LU | 0,0 dBFS | Não detectado por 0,25 s ou mais |
| 3 — Violet Trace (Prova 1) | −12,4 LUFS | 10,5 LU | +0,3 dBFS | 0,493 s |

Os true peaks dos Singles 1 e 3 passam de 0 dBFS no áudio decodificado. Isso, isoladamente, não demonstra distorção audível. O Single 1 também tem uma cauda abaixo de −60 dBFS mais longa que as demais.

### Impacto dos true peaks no volume do runtime

O `MusicEngine` inicia com volume musical 0,7 e master 1, aplicando ao player o produto desses valores. A redução de ganho é −3,10 dB. Nesse ajuste, os true peaks estimados ficam em −2,60 dBTP no Single 1 e −2,80 dBTP no Single 3, antes do ganho do sistema ou do dispositivo.

Em volume musical e master máximos, os picos medidos permanecem em +0,5 dBTP e +0,3 dBTP. Isso pode sobrecarregar uma etapa de saída sem headroom, mas as medições não mostram se haverá distorção audível no equipamento do ouvinte. A conclusão técnica é que o risco é baixo no ajuste inicial do jogo e maior em volume máximo. Não foi aplicada alteração de ganho aos MP3s.

### Ficha de avaliação humana

Preencher após ouvir integralmente a sequência no navegador, na ordem Single 1 → Single 2 → Single 3 → retorno ao Single 1. Usar volume confortável e registrar os controles do player; o volume inicial do runtime é música 0,7 e master 1. Se a escuta for feita em outro nível ou equipamento, anotar isso. Campos `Pendente` significam que ainda não foram avaliados.

Não há escala numérica nem limiar formal de aprovação definidos neste registro. Para cada faixa, avaliar distorção ou aspereza audível, timbre e equilíbrio da mixagem, e clareza da voz/letra. Anotar timestamps aproximados para qualquer problema percebido, em especial nos picos dos Singles 1 e 3.

#### Dados da sessão

| Campo | Registro |
|---|---|
| Ouvinte e data | Lucas Thomaz — 15/12/2026 |
| Navegador/runtime | Pendente |
| Saída de áudio e equipamento | Pendente |
| Volume de música/master do player | Pendente |
| Escuta integral da sequência concluída | Pendente |

#### Avaliação por faixa

| Faixa | Distorção/aspereza (sim/não e timestamp) | Timbre e mixagem | Clareza da voz/letra | Decisão da faixa |
|---|---|---|---|---|
| Single 1 — Violet Trace | Pendente | Pendente | Pendente | Pendente |
| Single 2 — Roots in the Dark (gravação KTD mantida) | Pendente | Pendente | Pendente | Manter a faixa KTD preexistente; candidata instrumental reprovada |
| Single 3 — Violet Trace | Pendente | Pendente | Pendente | Pendente |

**Registro de Lucas Thomaz em 15/12/2026:** a candidata instrumental do Single 2 foi reprovada. Deve permanecer no slot o single KTD que já estava em Priadus: **“Roots in the Dark”** (`priadus-roots-in-the-dark.mp3`). Esta decisão não avalia timbre, mixagem ou clareza vocal/letra da gravação mantida.

#### Avaliação das transições

Verificar cortes ou silêncios inesperados e mudanças de nível que prejudiquem a continuidade. Registrar timestamp ou posição aproximada quando houver algo a corrigir.

| Transição | Continuidade/corte | Mudança de nível | Observações e timestamp | Decisão |
|---|---|---|---|---|
| Single 1 → Single 2 | Pendente | Pendente | Pendente | Pendente |
| Single 2 → Single 3 | Pendente | Pendente | Pendente | Pendente |
| Single 3 → Single 1 | Pendente | Pendente | Pendente | Pendente |

#### Conclusão da audição

- **Decisão da sequência:** Parcial — candidata instrumental do Single 2 reprovada; manter “Roots in the Dark” KTD. Avaliação global pendente.
- **Ajustes solicitados e faixa/timestamp:** retirar a candidata instrumental do Single 2 e manter o arquivo KTD preexistente.
- **Observação final do ouvinte:** demais faixas, critérios e transições ainda sem avaliação registrada.

### Avaliação humana em andamento

A avaliação humana recebeu uma decisão parcial de Lucas Thomaz em 15/12/2026: reprovar a candidata instrumental do Single 2 e manter o single KTD preexistente “Roots in the Dark”. As avaliações de distorção/aspereza, timbre/mixagem e clareza da voz/letra permanecem pendentes para as gravações mantidas. As três transições e a decisão global da sequência também permanecem pendentes. A candidata instrumental do Single 2 foi reprovada; os outros oito instrumentais do pacote de nove candidatos seguem sem aprovação.
