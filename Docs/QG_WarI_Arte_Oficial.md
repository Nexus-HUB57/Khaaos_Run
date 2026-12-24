# QG-War'I — Arte Oficial (contrato visual)

Veredito que originou: Lucas, 2026-12-23 04:02 BRT — "O War'I ainda
longe do oficial". A semântica do PDF já estava certa; faltava arte.
Autorização: checkout da main `7793a90`, frente end to end, PR sem merge.

## Contrato visual (PDF War'I + print oficial)

Referência versionada: `Docs/Referencias/WarI/print-oficial-qg-wari.png`
(print enviado por Lucas; textos deformados da imagem gerada valem como
layout/semântica, terminologia canônica vem do PDF).

- Palco único sobre textura real rachada/brasa
  (`assets/qg-wari/qg-background.webp`), molduras de metal ornamentado
  com rebites nos cantos e filete interno dourado.
- Topo: avatar Zheers renderizado + insígnia KR (Posto de Comando),
  título `KHAOS RUN - QG`, Hard Skill e Accur/XP à direita.
- Menu esquerdo em placas metálicas com iconografia própria (SVG):
  Dados da Conta, Calendário de Batalha, Mapa do Mundo, War'I,
  PackBack Tática, Rank XP, BanKhaaos, Configurações, Forja.
- Centro: grade do Arsenal com os 9 itens renderizados
  (`assets/qg-wari/item-*.webp`) + 2 slots travados honestos
  (Pilhagem/Forja); Item Description com imagem grande do item,
  nome, tipo, descrição e atributos (dano/alcance/cadência ou
  efeito/uso + pack de destino) e ação para a PackBack Tática.
- Direita: emblema KR, KHAAOS RUN / BATTLE MILLION e soldado Zheers
  de corpo inteiro renderizado (`zheers-soldier.webp`) — manequim
  CSS aposentado.
- Bloco Zheers: Accur/XP, Vitallity VL/VD e atalho BanKhaaos
  (cofre KRC real do servidor; nenhum valor prometido na cena,
  gate financeiro honesto intacto).
- Guilda / Posição na Guilda embaixo; mundo da incursão e ações.
- Retrato (G100): variante desenhada — trilho de comando à esquerda
  com ícones, faixa hero à direita e cena ao lado; sem empilhamento
  genérico e sem overflow horizontal (provado 360×800).

## Assets (gerados para o KR, versionados no repo)

`game-runtime/public/assets/qg-wari/`: soldado, avatar, fundo e
9 itens do Arsenal (folha 3×3 recortada item a item, WebP otimizado,
~260 KB no total). Hashes no manifesto da PR.

## Prova visual

- `Docs/Referencias/WarI/lado-a-lado-referencia-implementacao.jpg`
- `Docs/Referencias/WarI/prova-qg-wari-paisagem.jpg` (1280×800)
- `Docs/Referencias/WarI/prova-qg-wari-retrato-g100.jpg` (360×800)

Guardas: `game-runtime/test/qg-wari-oficial.test.js` (assets existem,
attrs, sem manequim) e `tests/e2e/qg-wari-oficial.spec.ts`
(9 imagens do Arsenal, detalhe com imagem+atributos, soldado real).

## Ressalvas honestas

- PackBack salva no aparelho ainda não é consumida pelo loadout da
  partida (frente separada, decisão de Lucas).
- Atributos do Item Description são qualitativos de instrução
  (dano/alcance relativos), não balanceamento final do ring.
- Veredito final é o reteste de Lucas no G100 após merge + deploy +
  BUILD novo no F3. Presença no DOM não conta como fidelidade.

## PackBack — grade de espaços (Lucas, 2026-12-24)

Veredito no G100: a PackBack/Warbag não é uma seleção por segmento
(Armorypack/Safepack/Lifepack). É uma grade de espaços: o jogador leva
quantas armas, acessórios e itens quiser até encher os espaços, e cada
item distinto ocupa **1 espaço independente da quantidade** (20
bandagens = 1 espaço; escopeta + fuzil + pistola = 3 espaços).

Regramento dos espaços: a Packbag é **item inicial do jogador** com
**5 espaços** — "mochila leve PackBack de 5 slots"
(`shared/character-studio.ts`), regra citada em `docs/AUDITORIA_WARI`
como documentada e ainda não implementada; esta frente implementa.
Divergências nomeadas, não misturadas: o servidor usa capacidade/peso
50→150 pontos (`server/game/loadout.ts`) e a Mochila Tática da Forja
soma +20 de capacidade — outra régua, frente do servidor.

A **faca nível 1** é item inicial, carregada no **coldre**, sem ocupar
espaço da PackBack. Formato salvo migra do antigo um-por-segmento sem
perder a seleção do aparelho.
