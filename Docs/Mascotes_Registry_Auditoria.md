# Mascotes — registry/schema/validator trazidos: auditoria contra a SSOT #768

Data: 2027-01-01. Origem: código TypeScript strict trazido por Lucas
(`forge3d.ts`, `mascots_registry.ts` N1–N10 dos três mascotes,
`useForge3DManifest`, `validate_forge3d.ts`). Veredito: **números de ficha
conferem; o módulo como fonte é rejeitado** — ele duplicaria a SSOT,
omite as tabelas exatas que governam gameplay e o gate da Garra de ferro
em jogador. A validação foi traduzida para JS da casa derivado da SSOT
(`game-runtime/src/game3d/guildMascotRegistry3d.js` + testes). Nada
ligado à sim/UI, nenhum asset aprovado, merge de Lucas.

SSOT: `Docs/Guildas_Mascotes.md` + `game-runtime/src/game3d/guildMascot3d.js`
(#768, fichas de Lucas 2027-01-01 10:18/10:25/10:42, tabelas exatas
2026-12-31). Referências: `Docs/referencias/mascotes/` (30 imagens).

## O que confere (verificado número a número)

- **AH N1–N10** dos três: 500/1.200/2.200/3.500/5.000/7.000/10.000/
  15.000/22.000/35.000 — idêntico a `MASCOT_LEVEL_AH`.
- **Rating A/D/R** dos três, nível a nível — idêntico a
  `MASCOT_PANEL_SHEET_BY_LEVEL` (Gorila 15/20/150 → 515/488/1660;
  Pastor 12/15/120 → 500/470/1550; Águia 16/12/110 → 525/410/1420).
- Prata N9 / ouro N10, aura crescente N8→N10 e ultimates nomeadas
  (Pancada Terrestre, Impacto Celestial, Impacto Sônico) existem nas fichas.

Conferir não basta: número copiado certo hoje é divergência amanhã.
A casa já tem esses números uma vez; registry derivado lê, não copia.

## O que está errado ou falta

### 1. Duplicação de fonte de verdade (rejeitar como fonte)

Docs + `guildMascot3d.js` já são a SSOT. Um `mascots_registry.ts` com os
mesmos AH/rating/funções é uma terceira fonte: quando Lucas recalibrar o
rating por papel (proposta registrada na conciliação — Pastor perto demais
do Gorila), uma das cópias fica velha em silêncio. IDs também divergem:
`gorilla_whiteback/german_shepherd/bald_eagle` vs canônicos
`gorila_costas_brancas/pastor_alemao/aguia_americana` (label oficial
Águia de Cabeça Branca, decisão de Lucas 10:43). ID externo vira, no
máximo, adapter de entrega (`gorilla/shepherd/eagle` do manifest #783).

### 2. Tabelas exatas ausentes — o registry não governa gameplay

O trazido só tem AH + rating. Faltam as tabelas ditadas por Lucas que
governam o jogo: dano em vitalidade/ataque (Águia/Gorila 2..10,15;
Pastor 1..9,12), identificação em metros (Águia/Pastor 5..45,100;
Gorila 3..40,50), defesa como perda de vitalidade por calibre
(9mm/escopeta/fuzil), atacar = defender o tutor, doação 50 AH/renovação,
mundos Barburhen→Priadus, recolhimento em Arukheea e retorno no 7º Ring,
escolha/nome imutáveis. Sem isso, `atk: 515` no N10 lê como dano — e a
conciliação delegada diz o contrário: **rating de painel, não dano nem
HP**. O derivado rotula `panel-rating-not-gameplay` e carrega `exact`
ao lado, sempre.

### 3. Funções parafraseadas com omissões que mudam cânone

- **Águia N8 (crítico):** trazido diz "agarra e imobiliza mascotes
  inimigos". A ficha diz **mascotes e jogadores, erguendo e soltando em
  queda livre** — controle potencialmente letal que exige gate, cooldown,
  teto de altura, escape/contra-jogo e decisão de Lucas, nunca nos 15 s
  protegidos. Omitir o jogador apaga o gate.
- Águia N9 omite **80 m**; N10 omite **Tempestade Celestial** e **120 m**
  (vs identificação máxima 100 m; dano segue tabela exata 15).
- Pastor N10 omite **Uivo Sísmico**; N4 omite proteger a retaguarda;
  N8 troca fúria por "mandíbula reforçada pela aura"; N9 omite romper
  formações. Águia N5 omite gritos/mascotes; N2 troca desestabilizar por
  "investidas velozes".
- Área/controle (taunt, atordoar, desacelerar, grito) sem
  cooldown/duração/raio: na SSOT é gated, gatilho = identificação exata.

### 4. Attachments inventados vs referências

Os ids `attach_*` propostos não vêm das fichas/referências e alguns
contradizem o visual ditado: Gorila N6 ganha `kneepads_silver` (ficha:
costas prateadas + peitoral de prata); Pastor N3 ganha
`harness_leather_heavy` (ficha: coleira + caneleiras dianteiras), N4
`leg_guards_metal_trim` (ficha: braceletes metálicos), N7
`backplate_spiked/greaves_front` sem ficha; Águia N2 `harness` (ficha:
peitoral), N4 `talon_bracers_metal` (ficha: braceletes de aço — em águia,
bracelete não pode virar braço humanoide). Conjuntos também somem sem
explicação entre níveis (faixa do Gorila some no N4, joelheiras no N6):
peça cumulativa ou substituída é decisão de arte contra a referência,
não de lista. Correção: registry derivado marca
`attachments: pending-art-gate`; id nasce na arte aprovada nível a nível
e entra como manifest visual, validado contra nomes reais do GLB.

### 5. Material, plumagem e física

- `furSheen` na Águia: águia tem plumagem, não pelagem. E o ponto aberto
  real do N6 — imagem quase toda branca perde cabeça branca/corpo marrom
  da espécie — não é guardado; correção registrada: brilho prateado sobre
  marrom, cabeça/cauda brancas sempre.
- `teethMaterial` aplicado a bico/garras com `teethScale` por mesh:
  escalar fora do socket desalinha em animação (já auditado no viewer).
  Prata N9 na ficha é dentes (Gorila/Pastor) e bico (Águia); ouro N10 é
  dentes / bico+garras. Material compartilhado em cache, troca de
  referência.
- `furBackTint: #D8DEE9` e `furSheen` numéricos: cor inventada sem
  referência julgada no telefone.
- `physics { gravity, mass 150/25/8, capsule_wing }`: sem consumidor na
  sim (arquitetura #779). Massa é número órfão; colisão nasce na sim
  como cápsula simples quando houver gameplay. Guard rejeita massa.

### 6. Validator e hook fracos

- `validate_forge3d.ts` só prova monotonicidade, gravidade e N9/N10:
  rating 501 no Pastor N10 (divergente) passa. Não compara AH/rating
  exatos, não valida attachments, espécies, duplicatas, finitude, aura,
  função nem tabelas exatas. Monotonicidade não é cânone.
- O "runtime guard" prometido não existe no hook: `res.json()` é
  convertido por cast sem validação; payload corrompido quebra render.
  `cache: 'no-store'` contradiz o contrato de manifest com cache curto
  (#783); erro/abort ainda chama `setLoading(false)` após desmontar.
- TypeScript/Next não existem neste runtime (Vite 6 + JS ESM, three
  ^0.169.0). `npx tsc/tsx` seria toolchain nova só para validar dado que
  a SSOT já guarda.

## Tradução para a casa (implementada nesta PR, gated)

`guildMascotRegistry3d.js` (JS ESM, zero dependência, chunk
`game-pack-02` como a SSOT):

- `mascotRegistryEntry(speciesId, level)` / `derivedMascotRegistry()` —
  AH, rating rotulado, visual, função, material e tabelas exatas lidos
  da SSOT; gates abertos anexados por espécie/nível (Garra em jogador,
  plumagem N6, raios 80/120 m, área/controle gated).
- `validateMascotRegistryPayload(payload)` — guard runtime que compara
  **exato** contra a SSOT e devolve `{ ok, errors }` sem lançar:
  divergência monotônica falha, tabela exata ausente falha, massa falha,
  gate da Garra omitido falha, id externo falha.
- `validateForge3dManifestPayload(payload)` — guard do manifest estático
  schema 1 (#783): chaves fechadas, `ready` só com GLB e hash no nome do
  arquivo; payload ruim → painel mostra ficha + referência 2D oficial,
  nunca placeholder procedural.
- Testes `guildas-mascotes-registry.test.js` (6) pinando derivado,
  material, gates e rejeições. Sem import na sim/UI: ligar é fatia
  julgada separadamente, com asset hero aprovado antes.

## O que o trazido acertou (e fica)

Cobertura N1–N10 dos três, prata→ouro, aura crescente, ideia de guard de
payload e de validação automatizada no CI são os princípios certos —
agora derivados da SSOT, em JS da casa, comparando exato em vez de
monotônico. Schema vira contrato de leitura, não segunda verdade.
