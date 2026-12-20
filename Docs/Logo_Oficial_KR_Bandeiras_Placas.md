# Logo oficial do KR — regra fundamental

> Lucas, 2026-12-19: "o jogo deve ter as bandeiras e placas sempre com
> o logo oficial do KR ... e isso é uma regra fundamental" e "Faça a
> correção nos mundos substituindo as escrita não aprovada pelo logo
> oficial".
>
> Lucas, 2026-12-20 (veredito jogando, com screenshots): "Bandeiras sem
> o logo oficial ... isso não foi aprovado e não é regramento oficial
> KR" — as placas/bandeiras com texto "KR / KHAAOS RUN" laranja sobre
> azul-marinho **não** eram o logo oficial. Falha nossa, corrigida.

## O que é o logo oficial

O logo oficial é o **emblema**: as letras KR em pedra roxa dentro do
**círculo de fogo roxo/laranja**, sobre campo escuro rachado — a
imagem que o Lucas mandou em 2026-12-19 22:28. O slogan da imagem
não entra ("Esquece o slogan e se prende ao logo").

**Texto "KR" ou "KHAAOS RUN" desenhado em fonte NÃO é o logo**, não
foi aprovado e não entra em bandeira, placa, extração, QG/HUD ou
minimapa. Quem desenhar texto KR como se fosse a marca quebra esta
regra, mesmo com as cores certas.

Asset único compartilhado: `game-runtime/public/assets/brand/kr-emblem-official.jpg`
(recorte limpo da referência do Lucas, 512×512, ~55 KB), servido por
`game-runtime/src/game3d/krEmblemOfficial.js`. Todas as superfícies
desenham esta mesma imagem; o celular fraco paga um download só.

## A regra

1. **Toda bandeira e todo estandarte** nos cinco mundos e no pátio de
   extração carrega o emblema oficial (`krFlagMaterial`/
   `krBannerMaterial` de `krLogoFlag3d.js`). Bandeira de cor chapada,
   glifo genérico, runa inventada ou texto KR não entra.
2. **Toda placa** nos mundos carrega o emblema oficial. Escrita não
   aprovada em placa (nome inventado de comércio, setor ou suprimento)
   é substituída pela placa do emblema (`signTexture` em
   `textures3d.js`, textura única compartilhada, sem texto).
3. Sinalização canônica nomeada (arco, setores, perímetro, campo de
   treinamento) mantém o nome do cânone **e** carrega o emblema
   oficial em cada placa (`signageAtlasTexture`); holowall idem.
4. QG, abertura, HUD e minimapa/mapa tático usam o mesmo emblema
   oficial (imagem), nunca texto KR como marca. O marcador de
   extração no mapa é o emblema dentro do anel da cor do mundo.
5. Favicon é o emblema oficial.

## Trava

`game-runtime/test/logo-oficial-kr.test.js` inventaria bandeiras,
estandartes e placas nas cenas dos cinco mundos (Low) e falha se
algum não carregar o emblema oficial (`userData.krOfficialEmblem` +
`krEmblemSrc`), se o asset sumir/mudar de tamanho, ou se código de
bandeira/placa/HUD voltar a desenhar texto "KR" como logo.
