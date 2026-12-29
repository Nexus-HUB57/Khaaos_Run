# Botão de Primeira Pessoa — cânone e correção

## Veredito do Lucas (inteiro teor)

2026-12-29, após a foto do CIGKV em retrato dentro do trem:

> "Mestre e precisamos voltar com o botão em primeira pessoa ...
> ainda estamos sem a opção"

## Cânone

- O botão de primeira/terceira pessoa é comando essencial do HUD
  mobile: visível e tocável no anel circular ao redor do mapa, nas
  duas orientações (retrato e paisagem), com estado legível
  (1ª PESSOA / 3ª PESSOA) e tamanho de polegar.
- O mesmo toque alterna a câmera em todo lugar: a pé (rig de
  primeira pessoa ↔ avatar à frente) e a bordo do transporte
  (trem, comboio e lancha: POV interior do seu lugar ↔ vista
  externa da viagem). Não existe alternador separado dessincronizado
  — botão, tecla V e tecla X movem a mesma câmera.
- A preferência salva do jogador vale desde o embarque: quem joga em
  primeira pessoa entra no transporte em primeira pessoa.

## Causa do defeito

O botão existia no DOM e no anel, mas regras legadas
`#viewBtn { right/top }` venciam o `left/top: 50%` do anel circular
(especificidade do ID) e o transform do anel jogava o botão para
fora do topo da tela na paisagem. Existia no código, mas o jogador
não tinha a opção. A bordo, o toque alternava só o modo a pé e a
câmera da viagem não mudava.

## Correção

- Posição do botão é só do anel (`--ang: 292deg`); regras legadas de
  posição removidas. Tamanho de polegar: 44px paisagem, 48px retrato.
- `setViewMode` sincroniza a câmera ativa do transporte
  (`interior` em primeira pessoa, `cinema` em terceira); trem,
  comboio e lancha nascem na preferência salva; X usa o mesmo
  alternador do botão.
- Guarda em `game-runtime/test/botao-primeira-pessoa.test.js`:
  nenhuma regra de posição legada, centro do botão dentro da tela
  nas duas orientações, sincronia com o transporte — com controle
  negativo vermelho no estado anterior.

## Reteste no G100

Após merge + deploy + BUILD novo: abrir em paisagem e retrato e
conferir o botão no anel ao redor do mapa; tocar e ver 1ª pessoa a
pé; embarcar no transporte e tocar de novo — a câmera muda entre o
seu lugar a bordo e a vista externa, sem sair do anel.
