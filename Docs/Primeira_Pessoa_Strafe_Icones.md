# Primeira pessoa, strafe, braços e ícones — veredito G100 2026-12-21

Lucas, retestando o BUILD `c66b500` (ícones/resgate #634 + fauna #632):

> "Falta o botão de Primeira Pessoa e o jogador quando corre para o
> lado, o avatar anda de lado e não vira na direção correta ... e os
> ícones confusos ... na tela. Vamos melhorar o posicionamento do
> avatar e corrigir o balanço dos braços mais real e sincronizado. Na
> tela de jogo vamos reformular os ícones: Packbag (Mochila), Correr
> (>>>), Agachar/Rastejar (personagem Agachado com arma em punho),
> Tiro (fogo), Mira (alvo), Recolher não precisa porque sempre que há
> algo para pegar, o sistema lança um aviso para tocar na tela ...
> todos os ícones branco num tom com opacidade 75% ... e posicionado
> ao entorno do Mapa que não tem moldura quadrada, apenas o desenho
> redondo ... do lado direito da tela."
>
> Depois: "Inclui também o novo botão de pulo com um ícone do
> personagem pulando com ^ três desta seta para cima" (^^^).

## Causas demonstradas (main `c66b500`)

1. **Primeira pessoa existia, botão escondido**: `viewmode.js` + tecla V
   + rig de mãos/arma já funcionavam, mas o HUD clean escondia
   `#viewBtn` em telas de toque (`#gfxBtn, #mapBtn, #viewBtn {
   display: none; }`) — recurso preso fora do celular, mesma classe
   das teclas F/O/E barradas em 2026-12-15.
2. **Strafe de lado**: `pg.rotation.y = p.yaw` — o corpo inteiro
   encarava a mira sempre; correndo para o lado, as pernas faziam
   passada para frente deslizando lateralmente. Nenhuma lógica de
   virar para a direção do deslocamento.
3. **Braços rígidos**: rig GLB com `armSwing` zero quando armado;
   procedural com `armStep = cos(PH) * .045` — invisível e fora de
   fase com a passada.
4. **Ícones confusos**: 7 essenciais num grid de 6 áreas nomeadas
   (CORRER fora do desenho), botão PEGAR duplicando o aviso contextual
   `#interactPrompt`, minimapa quadrado com moldura e, em paisagem,
   do lado esquerdo.

## Correções

- **Botão de primeira pessoa** redondo ao entorno do mapa (lado
  direito), branco 75%, estado legível no próprio botão: olho =
  1ª PESSOA, personagem = 3ª PESSOA (`hud.setViewUI`, sincronizado no
  boot e a cada alternância; persistência `kr_view_mode` intacta).
- **Corpo × movimento** (`gait.js`, puro e testável): a passada registra
  `moveYaw` (direção real do deslocamento); `bodyYawStep` vira o corpo
  para o movimento sem mirar/atirar, segue a mira mirando/atirando
  (passada lateral/diagonal) e fica na mira parado. Vale jogador e
  bots/remotos; simulação, mira e autoridade intactas — é
  posicionamento visual. A cabeça segue a câmera mesmo com o corpo
  virado para o movimento.
- **Balanço dos braços** (`armSwingForGait`): ombros em contrafase com
  as pernas travados na fase da passada, cotovelos com atraso natural;
  amplitude cresce com velocidade/sprint, encolhe mirando/agachado,
  zera parado. Nos dois rigs: procedural (`entities3d`) e GLB
  (`humanoid3d`, armado balança reduzido — nunca zero).
- **Ícones do Lucas**: Packbag (mochila), Correr (**>>>**),
  Agachar/Rastejar (personagem agachado com arma em punho, estados da
  postura mantidos), Tiro (**fogo**, aprovado, intacto), Mira (alvo),
  Pulo (personagem pulando com **^^^**). **Sem botão Recolher** — o
  aviso contextual "TOQUE · COLETAR" junto do item continua sendo o
  botão de pegar (segurar revive/canaliza). Todos brancos com **75% de
  opacidade** ao entorno do **mapa redondo sem moldura quadrada** (só o
  desenho redondo, recorte circular do radar; toque segue abrindo o
  mapa tático), **lado direito nas duas orientações**. Grid nomeia
  todas as áreas: `"packbag posture ads" / "sprint jump fire"`.

## Prova

- Guarda novo `game-runtime/test/fps-strafe-icones-pulo.test.js`
  (vermelho antes, verde depois): strafe vira sem mirar e segue a mira
  mirando; braços em contrafase com amplitude real e GLB armado
  balançando; botão de vista tocável com estado; ícones do Lucas sem
  Recolher; mapa redondo à direita e branco 75%.
- Contratos antigos atualizados para o desenho novo (sem enfraquecer):
  mapa à direita em paisagem, grid com sprint, armado balança reduzido,
  `>>>` como exceção nomeada da família SVG.
- Reteste no G100 após merge+deploy, BUILD novo no F3: botão 1ª pessoa
  ao lado do mapa redondo; correr para o lado virando o corpo; mirar e
  strafar com passada lateral; braços balançando sincronizados no
  sprint; ícones legíveis em retrato e paisagem; FPS Low mantido.

## Aprendizado

Recurso que existe mas o dedo não alcança não existe (viewBtn). E
corpo que só encara a mira lê como boneco deslizando: locomoção
convincente é corpo, passada e braços na mesma fase e no mesmo rumo —
a passada travada em distância (`gait.js`) já era o relógio; faltava
ligar rumo e braços nela.
