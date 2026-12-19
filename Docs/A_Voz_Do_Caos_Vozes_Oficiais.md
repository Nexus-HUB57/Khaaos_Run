# A Voz do Caos — Vozes Oficiais

**Status:** aprovadas por Lucas com louvor em 2026-12-18.
**Referência de clima:** coro viking grave — princípio absorvido (peso e coro), sem copiar
faixa, texto ou melodia de terceiros. Texto, timbre e direção são nossos.

## Decisão de idioma — 2026-12-18

- **Inglês é a voz oficial** do Marechal, da Embaixadora Uryan Horks e do King Krapulla
  (decisão de Lucas; King incluído na mesma data).
- Português fica só para relatório, direção e eventual localização futura aprovada — não é a
  voz canônica.
- Testes em português gerados antes desta decisão são rascunho arquivado, não voz oficial.
- Frases canônicas futuras nascem em inglês e são aprovadas por Lucas ouvindo no G100.

## Contraste canônico

**Marechal comanda. Embaixadora consagra. King Krapulla debocha.**
Três vozes, três poderes, um caos só — identidade que nenhum outro battle royale tem.

## Marechal — The Marshal

- **Timbre:** masculino grave, escuro, curto. Comando, não narração.
- **Ritmo:** frases curtas, pausas de ordem. Nunca gritar; autoridade baixa.
- **Frases canônicas aprovadas:**
  - "Zheers. The ring is open. Advance. Survive."
  - "The Pulse is closing. Move, or be erased."
  - "Chaos does not forgive the weak."
  - "Victory is earned. Return with honor."
- **Uso previsto:** abertura do ring, Pulso, Zu, vitória/derrota, Console do Marechal.

## Embaixadora Uryan Horks — Ambassador Uryan Horks

- **Timbre:** feminino profundo, ressonante, firme, cerimonial. Presença diplomática com
  peso de guerra.
- **Ritmo:** pausado, solene, cada palavra assentada.
- **Frases canônicas aprovadas:**
  - "I am Uryan Horks, Ambassador of Khaaos."
  - "Let every world listen. Honor is proven in battle."
  - "Five worlds. One ring. One name shall remain."
- **Uso previsto:** lobby, apresentação dos mundos, cerimônias, Alistamento/Juramento
  Zheers, trailer e apresentações oficiais.

## King Krapulla — Classe Especial

- **Timbre (direção de Lucas):** menos grave que o Marechal, mais maquiavélico, carregado de
  sarcasmo. Polido e irônico — o perigo dele sorri, não rosna.
- **Ritmo:** pausas calculadas antes da alfinetada; desprezo elegante, nunca grito. Cada
  frase soa como se ele já soubesse o final.
- **Frases canônicas aprovadas:**
  - "Oh, how brave. Another Zheers... volunteering to be forgotten."
  - "I am King Krapulla. I do not chase crowns. Crowns chase me."
  - "Run, little heroes. The blackout is merely... my sense of humor."
  - "You call it chaos. I call it... administration."
- **Uso previsto:** presença da Classe Especial, blackout/CIFRA_SYSTEM, provocações de lobby
  e trailer, Protocolo Apocalipse quando aprovado por Lucas.

## Régua de produção

- Nada de imitar artista ou faixa externa: coro e peso são princípios; a voz é genuína do KR.
- Banco de frases futuro em inglês: abertura, Pulso, Zu, vitória, derrota, lobby e
  Alistamento — cada lote aprovado por Lucas no G100 antes de entrar no jogo.
- Mixagem com a trilha do KTD sem cobrir comandos nem a leitura do HUD clean: voz oficial é
  evento, não ruído de fundo.
- Arquivos de teste aprovados em 2026-12-18 (Marechal, Embaixadora e King) são a referência
  de timbre; qualquer regeração precisa soar como a mesma pessoa.

## Arquivos oficiais no repo (2026-12-18)

Referências de timbre aprovadas com louvor, em inglês oficial, versionadas em
`game-runtime/public/assets/voices/`:

| Voz | Arquivo |
|---|---|
| Marechal | `marshal-official-en.mp3` |
| Embaixadora Uryan Horks | `ambassador-uryan-horks-official-en.mp3` |
| King Krapulla | `king-krapulla-official-en.mp3` |

Os testes em português anteriores à decisão de idioma são rascunho arquivado e não
entram no repo como voz oficial.

## Frase de desembarque do Zu — 2026-12-18

- Ordem do Marechal no desembarque: **"GO! GO! GO! … RUN!"** (decisão de Lucas).
- Arquivo: `game-runtime/public/assets/voices/marshal-go-go-go-run-en.mp3`,
  produzido por clonagem neural zero-shot (Chatterbox, MIT) a partir da
  referência oficial `marshal-official-en.mp3`, com masterização leve
  (normalização, presença) — não é gravação humana nem TTS do aparelho.
- Substitui o speechSynthesis do #595 (reprovado: "mecanizada/artificial").
- Régua mantida: Lucas aprova ouvindo no G100; se não soar como o mesmo
  Marechal imponente, o lote é refeito (banco de frases/gravação no timbre).
