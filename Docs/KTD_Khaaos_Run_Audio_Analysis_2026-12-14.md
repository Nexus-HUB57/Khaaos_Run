# Khaaos Run — análise automatizada de BPM e tonalidade dos nove candidatos

**Data da análise:** 2026-12-14. **Status:** estimativas algorítmicas; não substituem escuta, análise de DAW ou aprovação musical. Os resultados foram gravados em `game-runtime/public/assets/music/khaaos-run-nine-candidate-manifest.json`.

## Resultados

| Arquivo / uso | BPM solicitado | BPM detectado pelo beat tracker/tempogram | Picos alternativos do autocorrelograma (BPM) | Tonalidade estimada | Leitura/confiança |
|---|---:|---:|---|---|---|
| gcodegames.top — Run the World | 96 / E minor | 172,27 | 57,42; 86,13 | C# major | Ambígua entre pulsação/subdivisão; seção final favorece F# major |
| War’I + Bankhaaos — Ledger of Fire | 88 / D minor | 89,10 | 89,10; 58,73; 172,27 | F# minor | Tempo convergente; tonalidade consistente, confiança média |
| Zu — The Last Train Out | 102 / A minor | 103,36 | 50,67; 103,36; 68,00 | F minor | Possível leitura half-time; tonalidade consistente, confiança alta |
| Divulgação — One Chance, One Legacy | 100 / G minor | 103,36 | 52,73; 69,84; 215,33; 103,36 | C# minor | Vários picos concorrentes; tonalidade consistente, confiança alta |
| CIGKV — Pressure Forged | 94 / C minor | 123,05 | 92,29; 123,05; 61,52 | C# minor | Métodos de tempo divergem; C# major fica próximo, confiança baixa para tonalidade |
| Barburhen — Fireline Oath | 104 / F# minor | 103,36 | 103,36; 51,68; 69,84 | E major | Tempo convergente/half-time; E major e C# minor quase empatados, confiança baixa |
| Priadus — Roots in the Dark | 82 / B minor | 80,75 | 80,75; 53,83; 161,50 | D# minor | Tempo convergente; D# minor predomina, mas o outro favorece G# minor; confiança média |
| Ckesalth — Golden Dust and Steel | 98 / C# minor | 89,10 | 89,10; 92,29; 60,09 | G# minor | Tempo convergente, diferente do BPM solicitado; tonalidade estável, confiança média |
| Arukheea — Voices Through Stone | 90 / E♭ minor | 89,10 | 89,10; 60,09; 92,29 | F minor | Tempo convergente; seção final favorece C minor, confiança média |

As listas de alternativas são picos de autocorrelação de onset, ordenados pela força relativa, não intervalos de confiança. Os detalhes completos (seis picos, scores de perfil, margem para o segundo colocado e estimativas por seção) estão no manifesto JSON.

## Método

- Biblioteca `librosa 1.0.1`; cada MP3 foi decodificado em mono a 22.050 Hz para análise.
- **BPM:** envelope de força de onset com agregação mediana; `beat_track` e `feature.tempo`, mais autocorrelação do envelope em faixa de busca de 50–200 BPM. O BPM solicitado no prompt não foi usado como prior.
- **Tonalidade:** separação harmônico-percussiva; chroma CQT do componente harmônico; média das classes de altura e correlação com perfis Krumhansl–Kessler para modos maior/menor. Foram comparadas janelas de intro (5–30%), meio (35–70%) e outro (72–95%).
- Os scores de tonalidade são correlações de perfil, **não probabilidades**. “Confiança” na tabela é uma leitura qualitativa da margem entre os dois primeiros perfis e da consistência entre janelas.

## Ressalvas

O beat tracker e a estimativa de tempogram compartilham o mesmo envelope de onset; por isso, a concordância entre ambos não equivale a duas medições totalmente independentes. Picos half-time/double-time e desacordos entre métodos foram preservados no manifesto, em vez de forçar um BPM único onde a evidência é ambígua. As tonalidades são hipóteses de perfil: mudanças harmônicas, voicings e síntese podem produzir alternativas relativas ou seções diferentes.

Esta execução não incluiu audição humana, análise de stems, grade de bateria manual, verificação de loop sem emenda nem teste no runtime de Khaaos Run. CIGKV e Barburhen precisam de revisão especialmente cuidadosa antes que um único BPM/tom seja escolhido para os metadados editoriais.
