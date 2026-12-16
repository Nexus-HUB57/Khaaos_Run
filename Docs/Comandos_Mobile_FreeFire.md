# Comandos mobile estilo FreeFire — 2026-12-15

Veredito do Lucas no moto g(100): *"no celular os comandos estão difíceis e
a jogabilidade prejudicada... alguns comandos implicam no teclado?! Como
acessar o F, O e E para usar os recursos??? Eu prefiro uma tecla mais
simples e funcional, como FreeFire: mudar de arma clica na tela, pegar algo
é um clique no objeto, saltar/correr em botões, um único botão para agachar
ou deitar — um clique agacha, dois deita; deitado se movimentar é rastejar."*
E o capricho cobrado: *"Hoje quero ser surpreendido."*

## Auditoria (o que estava preso ao teclado)

Os botões touch existiam, mas pequenos (46 px) e rotulados com as letras do
teclado (R/E/Q) — no celular, letra não é comando. Faltavam por completo:
troca de arma (1/2), comer (N), beber (B) e deitar/rastejar (não existia).
O prompt de coleta dizia "[E] Coletar" e, pior, um bug fazia o prompt de
loot/ZEX ser sobrescrito pelo texto da porta (`hud.prompt(doorText)` com
`doorText` nulo sem porta por perto) — o aviso de coleta nunca aparecia.

## O que mudou

- **Botão único de postura** (`touchControls3d.js`, gramática pura):
  1 toque agacha **na hora**, 2º toque rápido (≤380 ms) deita, toque de
  novo levanta; agachado há mais que a janela, o toque levanta. Ícone e
  nome do botão mudam com a postura real (🧍 EM PÉ / 🧎 AGACHADO /
  🛌 DEITADO · RASTEJAR). A tecla **C** usa a mesma gramática.
- **Deitado é postura de verdade na sim** (`input.prone`, mesma gramática
  jogador/bots/predição/servidor): movimentar é rastejar (×0,38), sem
  sprint/slide/salto/vault, spread ×0,6 (mira estável), cápsula baixa
  (0,55 m — cobertura baixa protege quem deita), câmera desce p/ 0,55–0,6 m
  e a pose é barriga no chão com cotovelos apoiados e rastejo em contrafase
  (corpo procedural e GLB). Snapshot online carrega `prone` (próprio e
  remotos); anti-cheat valida o flag.
- **Trocar de arma tocando no painel da arma** (alterna slot 1↔2; sem
  secundária, avisa em vez de fingir). Chips de granada/gloo/kit/habilidade
  também são tocáveis.
- **Pegar é clicar no objeto**: o prompt vira **botão contextual grande e
  pulsante** junto do alvo — "TOQUE · COLETAR AR-47", "SEGURE · REVIVER…"
  (segurar revive/canaliza, como segurar E). Bug do prompt sobrescrito
  corrigido. No desktop o texto "[E] …" permanece.
- **Saltar e correr** são botões grandes (66 px) com ícone + nome, junto do
  fogo (84 px); todo botão tem nome (COMER, BEBER, RECAR., HABIL., KIT,
  GRANADA, GLOO, MIRA, POSTURA) — nenhuma letra de teclado. Cluster em
  grade 3×4 acima do painel da arma, sem cobrir o centro em retrato.
- **Feedback de toque**: botão cresce, acende, rótulo clareia e vibra
  8 ms no pointerdown — o comando responde na primeira tentativa.
- **Arrastar a câmera nunca atira**: no touch o lookPad só gira yaw/pitch
  (disparo é só o botão de fogo); no desktop a guarda `dragFireGuard`
  corta e suprime o tiro quando o gesto vira arrasto.

## Aprendizado (lei da melhora constante)

**Recurso preso a tecla é recurso inexistente no celular.** Toda ação de
gameplay nasce com equivalente de toque nomeado (auditoria
`TOUCH_ACTIONS` travada em teste, conferida contra o `index.html`), e o
comando tem que responder como o jogador espera na primeira tentativa:
botão grande, nome óbvio, feedback imediato, estado visível no próprio
botão. Mobile primeiro nos comandos — o teclado é o equivalente, não o
contrário.
