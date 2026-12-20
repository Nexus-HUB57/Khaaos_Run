# Logo oficial do KR — regra fundamental

> Lucas, 2026-12-19: "o jogo deve ter as bandeiras e placas sempre com
> o logo oficial do KR ... e isso é uma regra fundamental" e "Faça a
> correção nos mundos substituindo as escrita não aprovada pelo logo
> oficial".

## A regra

1. **Toda bandeira e todo estandarte** nos cinco mundos carrega o logo
   oficial do KR (`krFlagMaterial`/`krBannerMaterial` de
   `game-runtime/src/game3d/krLogoFlag3d.js`). Bandeira de cor chapada,
   glifo genérico ou runa inventada não entra.
2. **Toda placa** nos mundos carrega o logo oficial. Escrita não
   aprovada em placa (nome inventado de comércio, setor ou suprimento)
   é substituída pela placa do logo (`signTexture` em `textures3d.js`,
   textura única compartilhada).
3. Sinalização canônica nomeada (arco, setores, perímetro, campo de
   treinamento) mantém o nome do cânone **e** ganha o emblema KR em
   cada placa (`signageAtlasTexture`).
4. O logo é o oficial já em uso pelo jogo: "KR" em gradiente de fogo
   (#ff6b2c → #b83a12) sobre roxo-preto (#160f2e), desenhado
   proceduralmente — não há asset de imagem utilizável no repo e logo
   não se recria do zero nem se baixa de fora.
5. QG/HUD usam o mesmo brand-mark "KR" (`index.html`).

## Trava

`game-runtime/test/logo-oficial-kr.test.js` inventaria bandeiras,
estandartes e placas nas cenas dos cinco mundos (Low) e falha se
algum não carregar o logo oficial. Material/textura do logo são
marcados com `userData.krLogo = true`.
