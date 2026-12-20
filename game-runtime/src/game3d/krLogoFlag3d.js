// Khaaos Run — Frente A (2026-12-17): LOGO OFICIAL nas bandeiras do CIGKV.
//
// Fonte do logo (auditoria no repo, sem asset de imagem utilizável):
//  - Não há arquivo de logo no repo (find *logo* = nada; o favicon.png é um
//    placeholder de blocos laranja, não é a marca KR).
//  - A marca oficial em uso pelo jogo/site é o "KR" do brand-mark
//    (game-runtime/index.html + classic.html, styles3d.css): gradiente
//    laranja-fogo #ff6b2c → #b83a12 sobre roxo-preto #160f2e — a mesma
//    identidade do logo "KR — Khaaos Run Battle Million" (roxo/preto,
//    laranja de fogo) do cânone Docs/KhaaosRun-MundosCIGKV.rtf.
//  - Portanto o logo é desenhado proceduralmente em canvas (padrão do repo:
//    zero assets externos, textures3d/signTexture), reproduzindo a marca
//    oficial em uso — não é logo inventado nem cópia de imagem do RTF
//    (imagens do cânone = parâmetro de qualidade, critério de Lucas).
//
// Orçamento low-end (G100): troca de material em planos que JÁ existem
// (15 flagmast do kit CIGKV + banner instanciado da vitrine) = ZERO draws
// novos, ZERO tris novos, ZERO PointLight. Duas texturas pequenas
// compartilhadas (256×160 bandeira + 192×256 estandarte vertical), um
// material memoizado por formato reusado por todas as instâncias.
//
// Legibilidade: "KR" gigante (lê a distância), "KHAAOS RUN" embaixo (lê em
// altura de jogador), fundo roxo-preto de alto contraste contra a luz
// dourada, emissivo discreto do próprio mapa p/ não apagar no contraluz,
// e flip de UV no verso (gl_FrontFacing) p/ o logo NÃO ler espelhado
// atrás do plano DoubleSide — sem segundo plano/draw.
import * as THREE from 'three';
import { textureAnisotropy } from './textures3d.js';

// Marca oficial (brand-mark do jogo/site + cânone RTF)
export const KR_LOGO = Object.freeze({
  mark: 'KR',
  name: 'KHAAOS RUN',
  fireHi: '#ff6b2c', // --volcanic (styles3d.css)
  fireLo: '#b83a12', // fim do gradiente do brand-mark
  field: '#160f2e', // roxo-preto do brand-mark / fundo do logo do cânone
  fieldHi: '#2a1a4d',
  ink: '#f2e9d8',
});

function drawKrFlagCanvas(w, h, portrait) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  // campo roxo-preto com leve gradiente (tecido, não chapado)
  const bg = x.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, KR_LOGO.fieldHi);
  bg.addColorStop(.55, KR_LOGO.field);
  bg.addColorStop(1, '#0d0820');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  // desbotado de sol no topo + poeira na barra (mesma gramática do banner)
  const fade = x.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(240,228,198,.16)');
  fade.addColorStop(.5, 'rgba(240,228,198,.03)');
  fade.addColorStop(1, 'rgba(120,90,55,.18)');
  x.fillStyle = fade; x.fillRect(0, 0, w, h);
  // trama do tecido
  x.globalAlpha = .07;
  for (let i = 0; i < w; i += 3) { x.fillStyle = '#000'; x.fillRect(i, 0, 1, h); }
  for (let i = 0; i < h; i += 3) { x.fillStyle = '#fff'; x.fillRect(0, i, w, 1); }
  x.globalAlpha = 1;
  // filete laranja-fogo (borda da marca)
  const edge = x.createLinearGradient(0, 0, w, h);
  edge.addColorStop(0, KR_LOGO.fireHi);
  edge.addColorStop(1, KR_LOGO.fireLo);
  x.strokeStyle = edge; x.lineWidth = Math.max(5, w * .028);
  x.strokeRect(x.lineWidth / 2 + 2, x.lineWidth / 2 + 2, w - x.lineWidth - 4, h - x.lineWidth - 4);
  // "KR" gigante em gradiente de fogo — leitura a distância
  const fire = x.createLinearGradient(0, h * .12, 0, h * .72);
  fire.addColorStop(0, '#ffb03a');
  fire.addColorStop(.45, KR_LOGO.fireHi);
  fire.addColorStop(1, KR_LOGO.fireLo);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const krSize = portrait ? w * .62 : h * .58;
  x.font = `900 ${Math.round(krSize)}px "Barlow Condensed", "Rajdhani", sans-serif`;
  x.fillStyle = 'rgba(0,0,0,.45)';
  x.fillText(KR_LOGO.mark, w / 2 + 3, (portrait ? h * .38 : h * .42) + 3);
  x.fillStyle = fire;
  x.fillText(KR_LOGO.mark, w / 2, portrait ? h * .38 : h * .42);
  // nome oficial embaixo — leitura em altura de jogador
  const nameSize = portrait ? w * .115 : h * .135;
  x.font = `700 ${Math.round(nameSize)}px "Barlow Condensed", "Rajdhani", sans-serif`;
  x.fillStyle = KR_LOGO.ink;
  if (portrait) {
    x.fillText('K H A A O S', w / 2, h * .68);
    x.fillText('R U N', w / 2, h * .78);
  } else {
    x.fillText('K H A A O S   R U N', w / 2, h * .80);
  }
  // barra inferior de fogo (assinatura da marca)
  x.fillStyle = edge;
  x.fillRect(w * .18, h * (portrait ? .87 : .90), w * .64, Math.max(3, h * .022));
  return c;
}

// Verso do plano DoubleSide lê o logo certo (flip de U por gl_FrontFacing),
// no mapa difuso e no emissivo — custo: 1 branch/fragmento, zero draw.
function flipBackFace(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec2 krMapUv = vMapUv;
          if (!gl_FrontFacing) krMapUv.x = 1.0 - krMapUv.x;
          vec4 sampledDiffuseColor = texture2D( map, krMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          diffuseColor *= sampledDiffuseColor;
        #endif`)
      .replace('#include <emissivemap_fragment>', `
        #ifdef USE_EMISSIVEMAP
          vec2 krEmUv = vEmissiveMapUv;
          if (!gl_FrontFacing) krEmUv.x = 1.0 - krEmUv.x;
          totalEmissiveRadiance *= texture2D( emissiveMap, krEmUv ).rgb;
        #endif`);
  };
  material.customProgramCacheKey = () => 'kr-logo-flag-flip';
  return material;
}

const memo = new Map();
function krMaterial(key, w, h, portrait) {
  if (!memo.has(key)) {
    const t = new THREE.CanvasTexture(drawKrFlagCanvas(w, h, portrait));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = textureAnisotropy();
    const mat = flipBackFace(new THREE.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: .22, roughness: .88, metalness: 0,
      side: THREE.DoubleSide,
    }));
    mat.userData.krLogo = true; // regra fundamental (Lucas 2026-12-19)
    mat.map.userData.krLogo = true;
    memo.set(key, mat);
  }
  return memo.get(key);
}

/** Bandeira horizontal dos mastros (flagmast do kit CIGKV). 256×160. */
export function krFlagMaterial() { return krMaterial('flag', 256, 160, false); }
/** Estandarte vertical da vitrine do spawn (banner instanciado). 192×256. */
export function krBannerMaterial() { return krMaterial('banner', 192, 256, true); }
