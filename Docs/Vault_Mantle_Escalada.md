# Vault + mantle — salto sobre obstáculos e escalada

Proposta do Lucas (2026-12-14), aprovada e codificada na mesma noite:

> "Ao saltar, se o avatar estiver sobre algo baixo, ele saltará sobre ou
> subirá em cima; porém, se apertar o botão de salto em um obstáculo mais
> alto, até da sua altura ou um pouco mais, ele escala e consegue subir —
> inclusive em árvores, carros e caminhões."
>
> Reforço: "movimentos sincronizados e humanizados — impulso, mãos no
> apoio, pernas recolhendo/passando, aterrissagem com absorção,
> sincronizada entre jogador, bots e rede, sem deslize de boneco nem
> teleporte. Humanizado é critério de aceite no reteste do G100."

## Gramática (faixas de altura do topo acima dos pés)

| Faixa | Movimento |
|---|---|
| ≤ 0,55 m (`STEP_UP`) | degrau: sobe andando (já existia) |
| 0,60–1,25 m (`VAULT_MAX`) | **vault**: por cima de obstáculo fino (mureta, cerca baixa, tronco) ou em cima de obstáculo profundo (capô, caixa, pedra) |
| 1,25–2,70 m (`MANTLE_MAX`) | **mantle/escalada**: mãos no apoio e subida — teto de carro (1,28), cerca podre (até 1,91), container baixo (2,27), forquilha de árvore (2,35), teto de van/caminhão (2,60) |
| > 2,70 m | parede: não escala (prédio, ruína, torre, silo) |

Alturas medidas no layout real de Barburhen (sonda de colliders), não
chutadas: `traffic:car` 1,28 · `traffic:van` 2,60 ·
`dressing:container` 2,27–3,05 · `ghosttown:rottenFence` 1,12–1,91 ·
`nature:tree` copa 3,07–6,86 (topo útil = forquilha 2,35).

## Desenho

- **Detecção determinística** (`findClimb` em `sim3d.js`) sobre a colisão
  sólida SSOT: obstáculo à frente dentro do alcance, faixa de altura,
  pouso livre (espaço p/ o corpo no topo ou do outro lado), nunca fora do
  mundo. Sem plano = salto normal. Agachado/deslizando/caído não escala.
- **Mesma gramática em todo lugar**: sim offline, MatchRoom3D autoritativa
  e predição do cliente chamam o mesmo `stepActorMovement` — paridade por
  construção. Bots usam `botWantsClimb` (escala quando o destino está além
  do obstáculo; senão o steering contorna como antes).
- **Topo pisável**: `supportAt`/`landingHeight` passam a sustentar o ator
  sobre props/veículos/cercas (subiu, fica em cima; salto comum também
  pousa no teto do carro). Vidro, porta, poste, terminal ZEX e afins não
  são apoio.
- **Trajetória com peso**: impulso carrega, apoio transfere o peso p/ as
  mãos, quadril passa acima da borda, aterrissagem absorve
  (`climbLandT`). Duração pelo corpo: vault 0,44 s; mantle 0,58 s +
  0,14 s/m. Sem teleporte (passo máx. por tick testado).
- **Animação humanizada sincronizada**: pose pura `climbPose(kind, phase)`
  em `gait.js` — impulso (quadril desce), mãos no apoio (esquerda planta,
  direita guarda a arma), pernas recolhem e a de ataque passa a borda,
  absorção na aterrissagem. A MESMA fase roda no operativo procedural, no
  humanoid GLB, no jogador, nos bots e nos remotos (estado `climb`
  sincronizado nas views de rede do servidor).
- **Entrada**: botão de salto existente (mobile e teclado), com movimento
  ou parado de frente p/ o obstáculo. Nenhum controle novo.
- **Câmera**: TPS/FPS já seguem `p.y` com suavização; a trajetória contínua
  carrega a câmera sem clipping novo. Custo de performance: zero mesh,
  zero draw call; detecção só no tick do salto.

## Aprendizado (lei da melhora constante)

A colisão sólida (#522) tornou o cenário "tocável"; o vault/mantle torna o
cenário **terreno**: carro, cerca e árvore deixam de ser decoração que
bloqueia e viram posição, rota e cobertura alta. E movimento humanizado
não é enfeite sobre a física — é a mesma fase determinística dirigindo
corpo, câmera e rede; quando a pose e a trajetória nascem do mesmo estado,
não há deslize de boneco para corrigir depois.
