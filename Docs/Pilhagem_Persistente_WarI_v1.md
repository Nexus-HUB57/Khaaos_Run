# Pilhagem Persistente até o GAME OVER — War'I/Packbag v1

Veredito de Lucas (2026-12-29, G100), inteiro teor:

> "Mestre fiz uma pilhagem os intens apareceram na Packbag em jogo ...
> mas agora no War'I ... que resetou. Porém, tudo que eu pilhar, deve
> continuar comigo até o "GAME OVER""

## Causa provada

O loot vivia só na simulação da partida. O War'I lia apenas a seleção
do QG (`KR_WARBAG_V1`), o slot "Pilhagem de Batalha" nascia vazio e a
partida seguinte remontava o loadout do zero (kits voltavam a 1, arma
pilhada fora do Arsenal sumia, estoque pilhado resetava).

## Regra implementada

- A cada coleta (`loot`), equipamento (`gear`) e uso na Packbag, o
  estado absoluto do que o jogador carrega é gravado no aparelho em
  `KR_PILHAGEM_PERSISTENTE_V1`: slots de arma (inclusive fora do
  Arsenal do QG), carregador, anexos e raridades, inventário, munição,
  gear, níveis de defesa escolhidos e defesa atual.
- A Packbag em partida mostra a seleção do QG **mais** a pilhagem ao
  vivo (arma nos slots, granada/mina com número), teto de 5 espaços.
- O War'I lê a mesma chave: o slot **Pilhagem de Batalha** lista o que
  foi pilhado com o estado "Com você até o GAME OVER". Sem pilhagem,
  o slot segue vazio e honesto — nada inventado.
- A partida seguinte restaura o estado pilhado por cima do loadout do
  QG com valores absolutos: reaplicar nunca duplica consumível, gear
  pilhado nunca rebaixa, faca do coldre e Kravmaga nunca somem.
- Sobreviver/resgate mantém a pilhagem. **Só o GAME OVER apaga**:
  morte do jogador ou ficar para trás na extração remove a chave.
  Jogador morto não grava espólio próprio.
- Consumo também persiste: o que foi gasto não volta de graça.

## Limite nomeado

Persistência local do aparelho (offline). Na sala online a autoridade
é o servidor: o estado local não sobrescreve a sala, e a progressão
online segue pendente de fonte persistente no servidor (mesmo limite
já registrado para colete/capacete por Ring).

## Prova

`game-runtime/test/pilhagem-persistente-wari.test.js`: pilhagem volta
na partida seguinte (AR-47, estoque, gear, anexos), reaplicar não
duplica, morto não persiste, Packbag ao vivo e War'I mostram a mesma
chave, cliente grava na coleta e só apaga no GAME OVER.

Reteste no G100 após merge + deploy + BUILD novo: pilhar em jogo,
voltar ao War'I e conferir o slot Pilhagem de Batalha; entrar de novo
e conferir os itens na Packbag; morrer e conferir que resetou.
