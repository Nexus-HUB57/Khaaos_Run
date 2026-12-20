// Khaaos Run — EMBLEMA OFICIAL do KR (regra fundamental, Lucas
// 2026-12-19; correção de veredito 2026-12-20).
//
// O logo oficial é o EMBLEMA: as letras KR em pedra roxa dentro do
// círculo de fogo roxo/laranja, sobre campo escuro rachado — a imagem
// que o Lucas mandou em 19/12 22:28. Texto "KR" / "KHAAOS RUN"
// desenhado em fonte NÃO é o logo, não foi aprovado e não entra em
// bandeira, placa, extração, QG/HUD ou minimapa.
//
// Asset único compartilhado (recorte limpo da referência do Lucas,
// 512×512, ~55 KB): todas as superfícies desenham ESTA imagem, então
// bandeira/placa/minimapa/QG mostram exatamente o mesmo emblema e o
// celular fraco paga um download só. As texturas de canvas compõem o
// emblema no formato de cada tecido/placa e repintam quando a imagem
// chega (boot não trava; antes disso só o campo escuro, sem texto).

export const KR_OFFICIAL_EMBLEM = Object.freeze({
  kind: 'official-emblem', // nunca 'text': texto KR sozinho não é o logo
  src: 'assets/brand/kr-emblem-official.jpg',
  width: 512,
  height: 512,
});

let emblemImage = null;
let emblemReady = false;
const waiters = new Set();

/** Imagem compartilhada do emblema (browser); null em Node/headless. */
export function krOfficialEmblemImage() {
  if (emblemImage) return emblemImage;
  if (typeof Image === 'undefined') return null;
  try {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      emblemReady = true;
      for (const cb of [...waiters]) { try { cb(img); } catch { /* repintura é best-effort */ } }
      waiters.clear();
    };
    img.src = KR_OFFICIAL_EMBLEM.src;
    emblemImage = img;
    if (img.complete && img.naturalWidth > 0) emblemReady = true;
    return img;
  } catch {
    return null;
  }
}

export function krOfficialEmblemReady() {
  const img = krOfficialEmblemImage();
  return emblemReady || !!(img && img.complete && img.naturalWidth > 0);
}

/** Chama `cb` quando o emblema carregar (ou já, se já carregou). */
export function onKrOfficialEmblemReady(cb) {
  if (krOfficialEmblemReady()) { cb(emblemImage); return () => {}; }
  waiters.add(cb);
  return () => waiters.delete(cb);
}

/**
 * Desenha o emblema oficial centrado em (cx, cy) com `size` px de lado.
 * Retorna true só se a imagem real foi desenhada; sem imagem ainda,
 * desenha apenas o anel vazio do círculo (nunca texto KR genérico).
 */
export function drawKrOfficialEmblem(ctx, cx, cy, size) {
  const img = krOfficialEmblemImage();
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
    return true;
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * .46, 0, Math.PI * 2);
  ctx.fillStyle = '#120a24';
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * .045);
  ctx.strokeStyle = '#7b4fa6';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, size * .40, -2.4, .6);
  ctx.strokeStyle = '#ff6b2c';
  ctx.stroke();
  ctx.restore();
  return false;
}

/** Marca material/textura como portador do emblema oficial (trava de teste). */
export function markKrOfficialEmblem(target) {
  if (!target) return target;
  target.userData = target.userData ?? {};
  target.userData.krLogo = true;
  target.userData.krOfficialEmblem = true;
  target.userData.krEmblemSrc = KR_OFFICIAL_EMBLEM.src;
  return target;
}
