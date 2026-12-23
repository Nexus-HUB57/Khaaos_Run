# QG-War'I oficial + mochila fantasma — correção end to end

Veredito Lucas, 2026-12-23 00:25 BRT (prints moto g100): "Painel
reprovado ... amador e diferente do War'I oficial do jogo ... mochila
fantasma ... Parece que toda a correção e ajustes foram alucinações
... nada funciona ... tudo genérico e vergonhoso". Às 00:26 enviou as
referências oficiais (PDF War'I + print do QG ornamentado) e às 00:27
cobrou trabalho digno de Devs PhD. Visão registrada em
`Docs/Visao_Experiencia_Khaaos_Run.md`.

## Causas demonstradas

### 1. Painel genérico (divergência semântica, não estética)

O PDF oficial define: **QG-War'I / Painel de Controle** = dados da
conta e configurações + **War'I (Inventário de Guerra/Arsenal)** que
abastece a **PackBack Tática** + **BanKhaaos** (Principal
Account/FBM, Wallet KRC, Account KR Weapons/Bônus). Terminologia:
Avatar, Insígnia/Posto de Comando, Hard Skill/Especialização Bélica,
Accur/XP, Vitallity/HP (VL/VD, não renova sozinha), Guildas até 100
membros que não se atacam.

A #645 fez o contrário: WarBag virou três `<select>` e **War'I virou
só um select de especialização**, em cards de formulário sem contrato
de fidelidade visual ao PDF/print e sem guarda por screenshot. Teste
de lógica verde não prova identidade.

### 2. Mochila fantasma (acumulação por frame, não câmera)

Nos estados especiais (prone/knocked/climb), `animateHumanoid` zera
os pesos do mixer e chama `mixer.update(0)`. Com peso total zero, o
`PropertyMixer` do three **não desfaz mutações externas entre
frames**. As poses especiais somavam delta de posição do quadril todo
frame assumindo reset do mixer (`poseProne` −0,03, `poseKnocked`
+0,10, `poseClimb` −hipDrop): o corpo GLB afundava ~1,8 m/s a 60 fps
deitado, levando mochila/gear/arma soldada junto, até sumir sob o
terreno — exatamente o print (DEITADO/RASTEJAR, nada visível). A #640
só reduziu o delta de −0,55 para −0,03: diminuiu a velocidade do
afundamento, nunca a acumulação. Os testes antigos usavam mixer fake
que resetava a pose — ponto cego estrutural.

Demonstração: réplica com three 0.169 — deitado, hips.y 0,95 → frame
30: 0,05 → frame 60: −0,85 → frame 180: −4,45; ao levantar, volta.

## Correção

### QG-War'I oficial (`game-runtime/index.html`, `platformEntry3d.js`, `styles3d.css`)

- Layout do print oficial: topo Zheers/Posição de Comando +
  **KHAOS RUN - QG** + Hard Skill; menu esquerdo (Dados da Conta,
  Calendário de Batalha, Mapa do Mundo, War'I, PackBack Tática,
  Posição no Rank XP, BanKhaaos, Configurações, Forja do Armeiro);
  centro com **Inventário War'I — Arsenal** em grade + **Item
  Description**; soldado/BATTLE MILLION à direita; bloco Zheers com
  Accur/XP e Vitallity VL/VD; barra inferior Guilda/Posição na
  Guilda. Metal escuro ornamentado; retrato empilha sem perder
  comando nem estourar a tela.
- **Arsenal → PackBack Tática**: 9 itens (Armorypack/Safepack/
  Lifepack) selecionáveis com descrição; enviar grava o slot do pack
  em `KR_WARBAG_V1` (compatível). Slots Pilhagem/Forja nascem vazios
  e honestos — nenhum item fingido como conquistado.
- **Hard Skill** dentro do War'I, conquistada após EP555, sem botão
  exclusivo. Guilda até 100 membros, criar/entrar/sair local.
- **BanKhaaos gated honesto**: estrutura oficial (Principal
  Account/FBM, Wallet KRC, Account KR) sem valor exibido, sem
  cobrança, sem promessa até compliance. O gate US$1/KRC não cai por
  causa da referência.
- Login, cadastro, olho de senha, freeze, seletor de mundo e ponte à
  partida intactos. Ressalva honesta: a PackBack salva ainda não é
  consumida pela partida (loadout do ring é frente separada) e as
  configurações são preferência local — a tela declara isso. Conta/guilda/PackBack/configurações locais neste
  aparelho, nomeados como locais.

### Mochila fantasma (`humanoid3d.js`)

Reset **absoluto** do quadril para o rest capturado antes da pose
especial, em `animateHumanoid`: cada delta vira offset por frame.
Um ponto só cobre jogador, bots, prone, knocked e climb.

## Guardas (vermelhas antes, verdes depois)

- `game-runtime/test/mochila-fantasma-acumulacao.test.js`: mixer
  **real** do three, 180 frames deitado a 60/30 fps (quadril estável,
  Box3 corpo+mochila acima do solo), knocked sem levitar, climb sem
  acumular, levantar restaura. Antes: hips −6,7 → −22,2 no climb.
- `game-runtime/test/qg-wari-oficial.test.js`: semântica oficial
  (layout/terminologia, Arsenal→PackBack, slot travado fora,
  BanKhaaos gated sem valor, guilda 100, vitallity honesta).
- `tests/e2e/qg-wari-oficial.spec.ts` (screenshot guard, CI
  `war-i-ui-e2e` agora também nos paths do QG/mochila): QG paisagem +
  retrato G100 sem overflow, Arsenal→PackBack clicado de verdade,
  prone sustentado com probe do quadril GLB + screenshot. Localmente
  o Chromium não pôde ser instalado nesta sessão (aprovação não
  respondida) — a prova de screenshot é do CI desta PR, não local.

## Roteiro G100 (após merge + deploy + BUILD novo no F3)

1. QG: conferir arranjo oficial; tocar itens do Arsenal, enviar rifle
   à PackBack, abrir PackBack/BanKhaaos/Guilda/Mapa e voltar.
2. Partida CIGKV TPS: deitar e **ficar deitado 5 s** — corpo inteiro
   e mochila visíveis o tempo todo, rastejar, levantar.
3. Repetir deitado em retrato e paisagem; 1ª pessoa com mãos na arma.
