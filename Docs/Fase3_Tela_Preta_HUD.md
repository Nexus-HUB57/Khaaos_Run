# Fase 3 — Tela preta e HUD (CIGKV)

**Branch:** `feat/fase3-tela-preta-hud` · **Base:** `main` em `3fce53e` (após a PR #447, Fase 2.1)
**Escopo:** os 5 bugs do reteste ao vivo de 2026-12-06 em `gcodegames.top`.
**Regra da fase:** não duplicar o que a Fase 2.1 já corrigiu; só entra código com
causa confirmada ou guarda defensiva justificada. O que não tem causa no código
versionado fica explícito aqui, com o próximo passo para reproduzir.

## O que a Fase 2.1 já tinha resolvido — NÃO tocado aqui

| Bug do reteste | Estado na main (PR #447) |
| --- | --- |
| Altímetro parado em 001 m | Guarda dupla: sim limpa `dropPhase` ao pousar (`sim3d.js`); HUD mostra `000` e esconde o altímetro em solo (`hud3d.js`). Falta só reteste ao vivo. |
| `QUEDA LIVRE 140m` travado | Corrigido na Fase 2 (HUD escreve `000` / `0%` sem queda). |
| Anel / holowall / casas invisíveis | Causa confirmada (culling): `propagateNoCull(group)` no fim de `marksCigkv`, anel em pé, holowall 0.32 → 0.55. São marcos de horizonte (r ≥ 190 m) — só aparecem olhando para o anel a partir da estação. |
| Salto não disparou em Priadus | Comportamento intencional (modo portal, sem trem) — travado por teste. |
| Dano de anel "dentro do transporte" | Spawns trazidos para 148.7 m (anel inicial 170 m). |
| Painel GFX inalcançável | F3 alterna o painel com o ponteiro travado. |
| Câmera TPS grudada / pistola preta | `noCamBlock` em todos os meshes do operativo; viewmodel afastado. |

## 1. Tela preta após o salto (CIGKV) — causa NÃO confirmada em código

**Verificado e descartado:** céu começa em dia (`nightnessFor(pulse)` = 0 em pulso 0);
`FogExp2` 0.0026 atenua ~12% a 140 m; raycast da câmera exclui o vagão
(`noCamBlock`); `trainRide.cameraPose` entrega o controle à câmera do jogador
quando `trainOnboard` cai; não há `snap` faltando nem caminho que deixe a
câmera sem pose — a câmera faz `lerp` (FPS `dt*18`, TPS `dt*14`) a partir da
última pose do trem. O salto de porta (`doorJump`) aplica `safeJumpPose`
(y = 5.5 m, `dropPhase = 'chute'`, escudo `zuShieldT = 15` s) e o servidor
replica a mesma pose.

**O que a Fase 3 faz:** instrumentação diagnóstica. `main3d.js`
(`initRenderer`) passa a ouvir `webglcontextlost` / `webglcontextrestored` no
canvas: sem esse listener, um context lost (renderização por software, aba em
background) deixa a tela preta sem deixar rastro — a hipótese aberta da
Fase 2.1. Com ele, o jogador vê o aviso no rádio ("Contexto WebGL perdido —
se a tela ficar preta, aguarde a restauração ou recarregue.") e o console
registra o momento exato do salto; `preventDefault()` permite a restauração do
contexto. **Não foi inventada correção de câmera** — sem captura ao vivo com
log de console/WebGL no momento do salto, em hardware com GPU, qualquer
"correção" seria chute.

**Próximo passo (ao vivo):** saltar no CIGKV em GPU dedicada com o console
aberto; se a tela ficar preta, anotar se houve o aviso no rádio / `console.warn`
de contexto perdido.

## 2. Altímetro 001 m / `QUEDA LIVRE 140m` — já mitigado; sem código novo

Não há, no código atual, caminho da sim que produza `dropPhase = 'chute'` com
`p.y ≈ 1` por minutos: o ramo de queda diminui `y` estritamente e pousa em
`landingHeight`. Os guardas da Fase 2.1 cobrem o estado residual. **Reteste ao
vivo após o merge desta PR.**

## 3. `NOCAUTEADO` persiste após medkit (+30 VL) — causa CONFIRMADA (re-nocaute imediato)

**Diagnóstico:** o estado de nocaute em si sempre limpava corretamente — a
reprodução com a sim real (nocaute → `input.medkit` por 1 tick) já passava
antes desta fase: `knocked = false`, `life = 30`, evento `revived` emitido,
overlay do HUD deriva de `p.knocked` e some no próximo frame. O que o reteste
ao vivo viu foi o efeito, não o estado grudado: o jogador se levanta com
**30 VL** e o mesmo bot que o derrubou o derruba de novo no mesmo instante —
o aviso `NOCAUTEADO` volta a aparecer e parece nunca ter saído. Evidência de
suporte: o log `+30 VL` é emitido pelo evento `medkit` em **qualquer** cura
(caído ou não), então o log sozinho não prova a cura do DBNO.

**Correção:** quem se levanta do nocaute com medkit ganha a mesma janela de
recuperação do pós-pouso — `landGraceT = DROP_ENGAGEMENT.landingGraceSeconds`
(1,5 s; `botTargetModifiers`: erro de mira dos bots ×1.6, dano ×0.55) — para
respirar e rastejar até a cobertura. Aplicado em `sim3d.js` (`#useMedkit`) e
em paridade no servidor `server/room3d.js` (`#useMedkit` + import de
`DROP_ENGAGEMENT`). Não muda o DBNO em si: a janela de sangramento continua
7 s no primeiro nocaute, e `downedCount` continua acelerando os próximos.

**Testes:** `squad3d.test.js` — o teste de self-medkit da sim e o do servidor
agora afirmam `landGraceT > 0` após o revive, e a sim afirma
`botTargetModifiers(p).dmgMult === DROP_ENGAGEMENT.graceDmgScale`.

**Reteste ao vivo:** cair nocauteado perto de um bot, curar com medkit e
verificar que o overlay some e o jogador sobrevive ao menos 1,5 s sem ser
derrubado de novo pelo mesmo bot.

## 4. `SEM MUNIÇÃO — [R]` com `Pistola 9MM 15/45` — causa CONFIRMADA (hint lia só o pente)

**Diagnóstico:** o HUD exibia `15/45` (pente cheio + reserva cheia do spawn:
`g19.magazine = 15`, `inventory.ammo['9MM'] = 45`) mas o aviso lia **só**
`p.ammoMag === 0` (`hud3d.js`). Com o pente vazio e a reserva cheia, o texto
dizia "SEM MUNIÇÃO" (nenhuma munição) quando o correto é "RECARREGAR". O
aviso fotografado ao vivo era, com toda a probabilidade, o instante de pente
vazio antes da recarga — o texto mentia sobre o estado real.

**Correção (`hud3d.js`):** o hint agora deriva da mesma fonte do contador e
distingue os três estados reais:
- recarga em curso → `RECARREGANDO…`;
- pente vazio **com** reserva → `RECARREGAR — [R]`;
- pente vazio **sem** reserva → `SEM MUNIÇÃO — [R]`.

O contador também deixa de exibir `undefined` quando `ammoMag` falta
(`p.ammoMag ?? 0`).

**Teste:** `hud3d.test.js` — `HUD3D: aviso de recarga distingue pente vazio
com reserva de sem munição`: 15/45 sem aviso; pente 0 + reserva 45 →
`RECARREGAR — [R]`; pente 0 + reserva 0 → `SEM MUNIÇÃO — [R]`; recarga em
curso → `RECARREGANDO…`.

**Reteste ao vivo:** esvaziar o pente da 9MM com reserva cheia e confirmar o
texto `RECARREGAR — [R]`; esvaziar tudo e confirmar `SEM MUNIÇÃO — [R]`.

## 5. Anel / holowall / casas não vistos — causa já corrigida na Fase 2.1

Ver tabela acima. Não há código novo aqui. Ressalva para o reteste: mesmo
corrigidos, são marcos de horizonte — só são vistos olhando para o anel a
partir da área da estação; a área jogada no reteste pode simplesmente não ter
apontado para eles.

## Arquivos alterados

- `game-runtime/src/game3d/hud3d.js` — hint de recarga com reserva + `ammoMag ?? 0`.
- `game-runtime/src/game3d/sim3d.js` — `#useMedkit` abre `landGraceT` ao reviver.
- `game-runtime/server/room3d.js` — `#useMedkit` idem + import `DROP_ENGAGEMENT`.
- `game-runtime/src/game3d/main3d.js` — listeners `webglcontextlost` / `webglcontextrestored`.
- `game-runtime/test/hud3d.test.js` — teste do hint de recarga (4 estados).
- `game-runtime/test/squad3d.test.js` — `landGraceT` no revive (sim + servidor).
- `Docs/Fase3_Tela_Preta_HUD.md` — este documento.

## Testes

Rodar `npm test` em `game-runtime/` (`node --test test/*.test.js`). Suítes-alvo:
`hud3d`, `sim3d`, `squad3d`, `worldmarks`, `zu-entry`, `zu-train-protocol`,
`cull-t70`, `world-identity-t71`, `realism-f41`, `hero3d`. Na base da Fase 2.1:
1399 testes, 1371 passaram, 15 falharam (pré-existentes de ambiente — faltam
arquivos fora de `game-runtime/`, ex. `Content/Avatars/avatar_catalog.json`).
O listener de contexto WebGL em `main3d.js` não tem teste automatizado
(exige WebGL/DOM real) — validar ao vivo.

## Como testar ao vivo em gcodegames.top

1. **Tela preta:** saltar no CIGKV em GPU dedicada com o console aberto;
   anotar se houve o aviso no rádio / `console.warn` de contexto perdido.
2. **Altímetro:** saltar e pousar; confirmar `000` e altímetro escondido em solo.
3. **Nocaute:** cair perto de um bot, curar com medkit, confirmar que o
   overlay some e o jogador não é derrubado de novo no mesmo instante.
4. **Munição:** esvaziar o pente da 9MM com reserva cheia → `RECARREGAR — [R]`;
   esvaziar tudo → `SEM MUNIÇÃO — [R]`.
5. **Marcos:** da estação, olhar para o anel (r ≥ 190 m) — anel ciano em pé,
   holowall e casas pastéis devem estar visíveis.

## O que segue sem confirmação (reteste ao vivo)

- Causa da tela preta após o salto (instrumentada, não provada).
- FPS real após `splitFrameDt` em GPU dedicada.
- Cor da névoa do CIGKV em dia claro (`#b8ccd9`) após a PR #446.
- Altímetro 001 após os guardas da Fase 2.1.
- Sensação do viewmodel afastado (Fase 2.1).
- Origem do texto grande "FPS 10" no centro-inferior (o único texto de FPS
  em código é o `.perf-readout` pequeno no canto inferior direito).
