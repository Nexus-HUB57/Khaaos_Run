// Khaaos Run — EMBLEMA OFICIAL do KR nas bandeiras/estandartes.
//
// Regra fundamental (Lucas 2026-12-19) + correção de veredito
// (2026-12-20, jogando): "Bandeiras sem o logo oficial ... isso não
// foi aprovado e não é regramento oficial KR". A versão anterior
// desenhava texto "KR / KHAAOS RUN" em fonte sobre azul-marinho —
// isso NÃO é o logo. O logo oficial é o EMBLEMA: KR em pedra roxa
// dentro do círculo de fogo roxo/laranja (imagem do Lucas, 19/12
// 22:28), asset único em krEmblemOfficial.js.
//
// Orçamento low-end (G100): troca de material em planos que JÁ existem
// = ZERO draws novos, ZERO tris novos, ZERO PointLight. Duas texturas
// pequenas compartilhadas (256×160 bandeira + 192×256 estandarte),
// um material memoizado por formato reusado por todas as instâncias;
// o emblema repinta no canvas quando a imagem oficial chega.
// Verso do plano DoubleSide lê o emblema certo (flip de UV por
// gl_FrontFacing) — sem segundo plano/draw.
import * as THREE from 'three';
import { textureAnisotropy } from './textures3d.js';
import {
  KR_OFFICIAL_EMBLEM, drawKrOfficialEmblem,
  markKrOfficialEmblem, onKrOfficialEmblemReady,
} from './krEmblemOfficial.js';

// Identidade oficial: emblema, nunca texto.
export const KR_LOGO = Object.freeze({
  kind: 'official-emblem',
  emblemSrc: KR_OFFICIAL_EMBLEM.src,
  field: '#120a24', // campo escuro rachado do emblema
  fireHi: '#ff6b2c',
  fireLo: '#b83a12',
});

function paintKrFlagCanvas(c, portrait) {
  const w = c.width, h = c.height;
  const x = c.getContext('2d');
  // campo escuro do emblema estendido ao formato do tecido (sem texto,
  // sem borda inventada: a arte oficial manda no quadro)
  const bg = x.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1d1136');
  bg.addColorStop(.55, KR_LOGO.field);
  bg.addColorStop(1, '#0a0618');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  // emblema oficial inteiro e sem distorção, o maior que o tecido aceita
  const size = Math.min(w, h) * .98;
  drawKrOfficialEmblem(x, w / 2, h / 2, size);
  // trama/desbotado do tecido por cima, discreto (tecido, não placa)
  const fade = x.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(240,228,198,.10)');
  fade.addColorStop(.5, 'rgba(240,228,198,.02)');
  fade.addColorStop(1, 'rgba(120,90,55,.14)');
  x.fillStyle = fade; x.fillRect(0, 0, w, h);
  x.globalAlpha = .06;
  for (let i = 0; i < w; i += 3) { x.fillStyle = '#000'; x.fillRect(i, 0, 1, h); }
  for (let i = 0; i < h; i += 3) { x.fillStyle = '#fff'; x.fillRect(0, i, w, 1); }
  x.globalAlpha = 1;
  void portrait;
  return c;
}

// Verso do plano DoubleSide lê o emblema certo (flip de U por
// gl_FrontFacing), no mapa difuso e no emissivo — 1 branch/fragmento.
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
  material.customProgramCacheKey = () => 'kr-emblema-oficial-flip';
  return material;
}

const memo = new Map();
function krMaterial(key, w, h, portrait) {
  if (!memo.has(key)) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    paintKrFlagCanvas(c, portrait);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = textureAnisotropy();
    markKrOfficialEmblem(t);
    onKrOfficialEmblemReady(() => { paintKrFlagCanvas(c, portrait); t.needsUpdate = true; });
    const mat = flipBackFace(new THREE.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: .22, roughness: .88, metalness: 0,
      side: THREE.DoubleSide,
    }));
    markKrOfficialEmblem(mat); // regra fundamental: bandeira = emblema oficial
    memo.set(key, mat);
  }
  return memo.get(key);
}

/** Bandeira horizontal dos mastros/extração. 256×160, emblema oficial. */
export function krFlagMaterial() { return krMaterial('flag', 256, 160, false); }
/** Estandarte vertical das vitrines/vilas. 192×256, emblema oficial. */
export function krBannerMaterial() { return krMaterial('banner', 192, 256, true); }
