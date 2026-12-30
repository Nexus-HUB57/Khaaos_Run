# Protocolo de Sede e Fome por Mundo — v1

Cânone de Lucas Thomaz, 2026-12-28. SSOT executável:
`game-runtime/src/game3d/vitalsProtocol3d.js`, consumida pela simulação
offline (`sim3d.js`) e pela sala autoritativa (`game-runtime/server/room3d.js`).

## Taxas por mundo

Cada vital reduz **25 pontos a cada X minutos** (dreno contínuo equivalente:
`25/(X*60)` por segundo, sem multiplicador de sprint, anel ou calor por
cima — a taxa do mundo é a taxa).

| Mundo | Fome | Sede |
| --- | --- | --- |
| CIGKV | não gasta | não gasta |
| Barburhen | −25% a cada 3 min | −25% a cada 4 min |
| Priadus | −25% a cada 3 min | −25% a cada 3 min |
| Ckesalth | −25% a cada 4 min | −25% a cada 2 min |
| Arukheea | −25% a cada 2 min | −25% a cada 3 min |

## Regras

- **Sede em 50% ou abaixo** reduz a velocidade (teto de 0,85×) e **impede
  correr** (sprint travado enquanto a sede estiver nesse nível).
- **Fome em 50% ou abaixo** reduz a condição de recuperação: a regeneração
  de fôlego cai pela metade e os **kits de medicamentos só recuperam 50% do
  potencial** (Primeiros Socorros 100%→50%, bandagem 50%→25%, adrenalina
  25%→metade).
- **Cantil/ração selecionados na Warbag/Packbag estabilizam** o vital
  correspondente: enquanto o cantil está selecionado, a sede não drena;
  enquanto a ração está selecionada, a fome não drena. Errata Lucas
  2026-12-29: **cantil e ração ficam selecionados ao mesmo tempo** (os dois
  amarelos na Packbag, sede+fome estabilizadas) — selecionar um não
  desseleciona o outro. Só a arma segue uma por vez.

## Limites nomeados

- O dreno vale para o jogador humano (offline e sala online); bots não
  drenam, em paridade com o comportamento anterior.
- Durante o protocolo de entrada (15 s protegidos), sede/fome não drenam.
- Reviver um aliado caído com o kit mantém o retorno canônico de 30 de
  vitalidade; a regra dos 50% vale para a cura do kit, não para o revive.
- Penalidades anteriores de limiares baixos (fraqueza, inanição,
  desidratação) seguem valendo abaixo dos seus limiares.
