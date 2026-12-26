# Apache no resgate final de Arukheea

Decisão de Lucas (2026-12-26): aposentar os drones do resgate final em
Arukheea e colocar o Apache forjado (Forge #32) como aeronave de
extração. Os outros 4 mundos seguem com drone — identidade por mundo,
como o pátio já é.

## Regra intacta

Nada muda na regra de extração (`extraction3d.js`): gatilho (relógio
zerado OU 1 sobrevivente), janela de 150 s, pátio de raio 16 m no
círculo final (Arukheea: Pátio da Prisão), canal de 4 s parado no pátio,
decay fora dele, DBNO não extrai, só vence quem é retirado, combate vale
durante a fase. Só o veículo visual/sonoro muda; snapshot online/offline
idêntico.

## Implementação

- **Veículo na SSOT:** `WORLD_EXTRACTION.Arukheea.vehicle = 'apache'`
  (demais: `'drone'`); `extractionZoneFor` expõe `zone.vehicle` e o
  cliente lê da zona, sem segunda cópia. Em Arukheea o canal nunca
  instancia `buildExtractionDrone`.
- **Um Apache por operativo em canal**, canais simultâneos mantidos (não
  vira fila, não é nerf). Mesmo `apache.glb`/loader dos slots
  estacionados, clone do modelo já carregado, pré-carregado quando a
  fase abre (a janela de 150 s cobre o pouso do GLB).
- **Pose própria** (`apachePose`, pura/determinística): aproxima de
  26 m inclinado de frente, paira a 13 m, guincho lateral solta o cabo
  até a cinta no peito, operativo sobe pendurado com pêndulo maior e
  downwash mais forte; no fim do canal acelera pra frente e sobe com o
  operativo — extração militar, não elevador nem abdução.
- **Rotor legível em voo:** o GLB tem rotor em malha fundida; disco de
  blur translúcido + pás procedurais girando sobre o mastro escondem o
  rotor fundido em voo. Estacionado segue como está. Se não convencer
  no G100, re-forja com rotor separado é frente própria.
- **Som pesado:** perfil por veículo (`rotorProfileFor`) — Apache com
  batida mais grave/lenta (13,5 Hz × 26 Hz) e alcance maior (160 m ×
  95 m): denuncia a extração de longe, aviso tático coerente com o
  combate valendo na fase.
- **Fallback honesto:** sem GLB a tempo, entra o helicóptero de ataque
  procedural com cabo/cinta — nunca drone em Arukheea, nunca canal
  travado esperando asset.
- **Teto de visíveis:** Low mostra no máximo 2 Apaches simultâneos
  (demais presets 4), os mais próximos do jogador; além do teto a
  aeronave some mas cabo/cinta/downwash seguem e o canal não muda.
  Fallback medido: 14 draws / 1.688 tris (Low: 1.268); GLB LOD0:
  3.454 tris por instância, só durante o canal.
- **Apache não é alvo nem arma:** não atira, não pode ser derrubado,
  sem colisor em voo. Impedir o rival continua sendo atirar no rival.
- **HUD:** texto final nomeia Apache em Arukheea e drone nos demais
  mundos, lendo `zone.vehicle`. Pop-ups do Ponto de Resgate intactos.

## Validação

Guardas em `game-runtime/test/apache-resgate-arukheea.test.js`
(veículo por mundo, regra intacta, pose, som, fallback, GLB sobre o
fallback com rotor legível, teto Low, main/HUD). Veredito final é o
reteste no G100 de Lucas após merge + deploy + BUILD novo: provocar o
resgate em Arukheea, ver o Apache chegar, guincho, subida pendurado e
saída; conferir que nenhum drone aparece e que outro mundo segue com
drone. Mergeado/deployado não é aprovado.
