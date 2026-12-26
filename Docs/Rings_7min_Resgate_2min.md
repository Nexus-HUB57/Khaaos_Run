# Rings de 7 minutos + resgate de 2 minutos

Decisão de Lucas em 2026-12-26, após teste com 13 jogadores em que os rings
fechavam em menos de 4 minutos.

## Regra

- **W1–W4 (Barburhen, Priadus, Ckesalth e Arukheea):** ring com teto de
  **420 s (7 min)**. Ao fechar, abre a contagem de **resgate de 120 s
  (2 min)**. Se restar um sobrevivente antes disso, o resgate abre nesse
  momento, também com 120 s.
- **CIGKV:** campo de instrução com cânone próprio de 3 h e Pulso Khaaos a
  cada 10 min, preservado. O resgate de 2 min também vale nele.
- Sobrevivência/resgate **não é exclusivo dos primeiros mundos**: vale nos
  cinco. Em Arukheea o fluxo reverte para o Pátio da Prisão; o Apache do
  resgate final é a frente separada da PR #704 e não é duplicado aqui.

## Curva das fases (W1–W4)

| Fase | Duração do schedule | Início |
|---|---:|---:|
| 1 | 105 s | 0 s |
| 2 | 95 s | 105 s |
| 3 | 85 s | 200 s |
| 4 | 75 s | 285 s |
| 5 | 60 s | 360 s |

As fases respiram no início para loot e posicionamento e apertam no fecho.
Raios, nomes e DPS oficiais de cada mundo não mudam.

## Aceleração por sobreviventes

O schedule avança mais rápido conforme o campo esvazia:

| Sobreviventes em campo | Ritmo |
|---:|---:|
| mais de 35 | 1,00× |
| 26–35 | 1,12× |
| 16–25 | 1,25× |
| 9–15 | 1,40× |
| 5–8 | 1,60× |
| até 4 | 1,85× |

Com 13 vivos, o teto de parede do ring cai para 300 s. Sim offline e sala
autoritativa usam a mesma função (`safeZone.js`), e o relógio exibido é o
restante do schedule — ring e relógio nunca divergem.

## Vitória: a reversão de Arukheea

- **Primeiros mundos (CIGKV, Barburhen, Priadus e Ckesalth):** basta
  sobreviver e ser resgatado a tempo. Todo resgatado vence.
- **Arukheea:** sobreviver e ser resgatado **não basta**. Entre os
  resgatados, vencem só os **4 melhores sobreviventes** (um esquadrão),
  classificados por abates, depois XP, depois vida+blindagem e, em empate,
  ordem de resgate. Os demais resgatados sobrevivem, sem vitória.
  Quem não é resgatado na janela fica para trás em todos os mundos.

## Alertas da contagem final do resgate

- **Faltando 30 s:** a tela pisca em vermelho com opacidade de 25% a cada
  3 s, com aviso textual. Um único overlay fixo, só opacidade animada, sem
  capturar toque — custo desprezível no preset Low.
- **Faltando 10 s:** sirene dedicada até o fim da contagem.
- **Acessibilidade:** com `prefers-reduced-motion`, o piscar vira tintura
  vermelha estática leve; texto e contagem continuam anunciando o prazo.
