# Arukheea — pipeline vídeo/áudio live action 15 s (Rota D)

Escopo desta frente: **só o pipeline** — codificação retrato/paisagem,
legendas, mix, reprodução/skip, cache e rede fraca no moto g100.
Cena, beats, protocolo 15 s e fila **não mudam** (cânone em
`Docs/ZU_ARUKHEEA_DESEMBARQUE_NAVAL.md` e
`Docs/ZU_ARUKHEEA_LCVP_REFERENCIAS_FORGE_F1.md`; SSOT da cena em
`game-runtime/src/shared/zuLanding.js`).

## Master aprovado e integrado (2026-12-27)

Lucas aprovou o filme de 15 s ("Extraordinário"; paisagem favorita
pelo close final do Apache, retrato v2 corrigido pro mesmo close) e
autorizou integrar sem upscale. Master paisagem 1248×704 e retrato
720×1280, 24 fps, abaixo do portão Full HD: dispensa nomeada
`--approved-master-waiver`, restrita a Arukheea e exigindo
`--lucas-approved`; demais mundos seguem sob o portão. Renditions
reais no repo, manifesto `enabled: true` / `videoApproved: true` /
`specOnly: false`. Veredito final é o reteste no G100 após
merge/deploy — aprovado em revisão não é aprovado ao vivo.

## Codificação (master aprovado → renditions)

`game-runtime/scripts/encode-live-action.mjs`:

```sh
cd game-runtime
node scripts/encode-live-action.mjs <master-paisagem> \
  --portrait-master <master-retrato-v2> \
  --out public/assets/video \
  --captions public/assets/video/arukheea-entry-captions.pt-BR.vtt \
  --lucas-approved --approved-master-waiver
# mix por stems (opcional): --ambience amb.wav --command cmd.wav --music mus.wav
# --dry-run confere o plano sem codificar e sem exigir aprovação
```

| Rendition | Quadro | Uso | Teto vídeo |
|---|---|---|---|
| `arukheea-entry-live-action.mp4` | 960×540 | paisagem | 900 kbps |
| `arukheea-entry-live-action-portrait.mp4` | 540×960 | retrato aprovado v2 (downscale, sem crop do paisagem) | 850 kbps |
| `arukheea-entry-live-action-low.mp4` | 640×360 | rede fraca / save-data | 450 kbps |

- H.264 High@4.0, 30 fps, GOP 60, `+faststart` (moov na frente:
  toca progressivo sem baixar o arquivo inteiro).
- Áudio AAC 96 kbps estéreo 48 kHz, loudnorm **-16 LUFS / TP -1,5**
  (alto-falante do G100). Com stems, o comando duck a ambiência e a
  música via sidechain (threshold 0,02, ratio 8, attack 20 ms,
  release 350 ms); o corte de som do "algo errado" (13–15 s) é do
  master — nenhum fade é inventado na codificação.
- Poster `arukheea-entry-poster.jpg` (960×540) extraído a 1,0 s.
- Validações do script: master existe, duração 15 s ±0,5 s, legenda
  WebVTT com cues dentro da cena. Fora disso, erro nomeado e saída 1.

### Portão de realismo — 100%, sem Roblox (Lucas 2026-12-27)

- **Master mínimo:** 1920×1080 (paisagem) ou 1080×1920 (retrato),
  ≥24 fps, com áudio. Abaixo disso o script recusa: retrato e
  paisagem nascem sem upscale, sem imagem borrada/plástica no G100.
- **Nenhum filtro de embelezamento:** sem denoise, sharpen ou
  suavização na codificação — só scale lanczos, crop central e
  `-tune film` do x264. Textura de pele, água, spray, areia e metal
  do master atravessam intactos.
- **Aprovação humana antes de produzir:** codificação de produção
  exige `--lucas-approved`, o atestado de que Lucas viu o master e
  aprovou o realismo. O script não julga estética e nenhum asset
  procedural/in-engine é aceito como substituto do live action.
- **Checklist do veredito no G100** (antes de virar as flags):
  Higgins/LCVP reconhecível sem legenda; rostos, mãos e armas sem
  leitura de boneco/brinquedo; mar, spray e tsunami com textura
  real; lanchas encalhadas e praia casando com o corte pro jogo;
  câmera tremendo no "algo errado"; nada de desenho, cor chapada ou
  superfície lisa de plástico em retrato nem em paisagem.
- Orçamento: ~2 MB na rendition maior em cena ruidosa; a leve fica
  abaixo de 1 MB. Download só da rendition escolhida.

## Legendas

`arukheea-entry-captions.pt-BR.vtt` — cues alinhadas aos beats
canônicos: gritos de guerra (3–5 s), colisão no recife (7–9 s),
"Go! Go! Go... Run!" (11–12,5 s) e o corte do algo errado
(13–15 s). O player monta `<track kind="captions" srclang="pt-BR">`
e também renderiza a cue ativa em faixa própria (acessibilidade sem
depender do render nativo de track no WebView).

## Mix declarado (player)

`LIVE_ACTION_PIPELINE.mix` em `liveActionEntry3d.js`: master 0,9;
comando 1,0 com ambiência duckada 0,55→0,18 e música 0,35→0,12 na
janela do comando (10,8–12,2 s); no algo errado (13–15 s) música e
onda cortam e a ambiência cai a 0,05. Áudio mixado vai **dentro do
vídeo** (`audioInVideo`): o player tenta tocar com som (o
`startMatch` nasce de gesto); recusa do navegador cai pra mudo +
Voz do Caos, nunca trava a cena.

## Reprodução, skip, cache e rede fraca (player)

- **Seleção:** rede fraca (`saveData`, `slow-2g`/`2g` ou downlink
  < 0,8 Mbps) vence a orientação e usa a rendition `low` com
  `preload="metadata"`; senão a orientação manda (retrato/paisagem).
- **Stall:** sem `canplay` em 3,5 s (fraca) / 5 s (média) / 6 s
  (boa), um downgrade único pra `low`; persistindo, cartão
  cinematográfico + voz. Erro de mídia cai no mesmo fallback. A cena
  nunca segura o ring esperando buffer.
- **Skip:** primeira entrada assiste inteira; repetições pulam após
  2 s por toque no botão (≥48 px), toque na cena ou teclado
  (Esc/Enter/espaço) — regra existente, sem mudança.
- **Cache:** Cache Storage versionado `kr-live-action-v1`. Hit troca
  a fonte pra blob antes do buffer mandar; a gravação só acontece
  depois da cena e **só em rede boa**, pra nunca competir com o
  stream em rede fraca. Versões antigas do cache são purgadas.
  Tudo best-effort: cache indisponível não bloqueia a entrada.

## Prova

- `game-runtime/test/live-action-pipeline.test.js` (8 testes):
  manifesto aprovado 15 s com assets reais, dispensa restrita a
  Arukheea com controles negativos, seleção por rede/orientação, legendas e
  mix por beat, plano de codificação, player retrato com track,
  rede fraca com stall→voz, skip toque/teclado, cache hit/gravação/
  purga.
- Codificação exercitada de verdade com master sintético de teste
  (não é asset, não entra no repo): 3 renditions 15,0 s H.264/AAC,
  moov antes do mdat, poster e legenda validados.

## O que falta

1. Merge de Lucas, deploy/BUILD novo confirmado.
2. Reteste no moto g100 em retrato e paisagem, com e sem rede
   fraca: filme inteiro, close do Apache, corte pro jogo, Zu
   sincronizado, proa abrindo os 15 s protegidos, sem paraquedas.
3. Master nativo Full HD é melhoria futura, não trava o start.
