// Khaaos Run — Fase 7: níveis de qualidade (LOD mobile).
// Resolve o tier de renderização UMA vez por sessão: query ?q=low|medium|high
// tem precedência; sem query, dispositivos touch ou pouca RAM caem para "low".
// Consumidores: main3d (pixelRatio/sombras/postfx) e world3d (grama, árvores,
// nuvens, props, sombras de contato, GLTF).

export const QUALITY_TIERS = {
  low: {
    pixelRatio: 1.2,
    shadowMapSize: 1024,
    anisotropy: 2,  // low-end: chão em ângulo raso sem pagar 8× de banda
    shadowRadius: 60,     // meio-lado do volume de sombra (m) — texel 0,117 m
    grassFactor: 0.35,
    treeFactor: 0.55,
    bushFactor: 0.5,
    rockFactor: 0.5,
    cloudCount: 7,
    propsFactor: 0.85,
    trafficFactor: 0.45,  // Fase 8 — menos caros no mobile
    dressingFactor: 0.7,  // Fase 22 — cenários vivos com kit reduzido no mobile
    weathering: { size: 256, variants: 4, featureScale: 1 }, // envelhecimento: essencial legível, textura leve
    interiorFactor: 0.55, // Fase 23 — mobília reduzida nos interiores no mobile
    lightFactor: 0.4,     // Fase 24 — poucos raios de luz no mobile (custo de overdraw)
    bloom: false,
    grade: true,            // Onda 2/A2 — grade de 1 passe fundido (postfx3d); low não perde mais o pós
    fakeAo: true,           // Onda 2/A2 — saia de contato estrutural (1 draw) no lugar do SAO
    contactShadows: true,   // barato (1 InstancedMesh) e sustenta a leitura visual
    gltfProps: true,
  },
  medium: {
    pixelRatio: 1.5,
    shadowMapSize: 1536,
    anisotropy: 4,
    shadowRadius: 80,     // texel 0,104 m
    grassFactor: 0.7,
    treeFactor: 0.8,
    bushFactor: 0.75,
    rockFactor: 0.75,
    cloudCount: 11,
    propsFactor: 1,
    trafficFactor: 0.8,
    dressingFactor: 0.9,
    weathering: { size: 320, variants: 5, featureScale: 1.35 },
    interiorFactor: 0.8,
    lightFactor: 0.8,     // Fase 24 — maioria dos raios de luz
    bloom: true,
    grade: true,
    fakeAo: false,          // SAO real no composer; saia fake só onde não há SAO (low)
    contactShadows: true,
    gltfProps: true,
  },
  high: {
    pixelRatio: 1.75,
    shadowMapSize: 2048,
    anisotropy: 8,  // texturas procedurais 256²: 16× não adiciona detalhe
    shadowRadius: 100,    // texel 0,098 m
    grassFactor: 1,
    treeFactor: 1,
    bushFactor: 1,
    rockFactor: 1,
    cloudCount: 14,
    propsFactor: 1,
    trafficFactor: 1,
    dressingFactor: 1,
    weathering: { size: 512, variants: 5, featureScale: 1.7 },
    interiorFactor: 1,
    lightFactor: 1,       // Fase 24 — todos os raios de luz
    bloom: true,
    grade: true,
    fakeAo: false,          // SAO real no composer; saia fake só onde não há SAO (low)
    contactShadows: true,
    gltfProps: true,
  },
};

// Determina o tier a partir de query/touch/memória. Puro — testável headless.
export function resolveQuality({ query = '', isTouch = false, deviceMemory = null } = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  if (QUALITY_TIERS[q]) return q;
  if (isTouch) return 'low';
  if (Number.isFinite(deviceMemory) && deviceMemory > 0 && deviceMemory <= 4) return 'low';
  return 'high';
}

export function qualityTier(name) {
  return QUALITY_TIERS[name] ?? QUALITY_TIERS.high;
}

// Frustum de sombra do sol POR TIER. Antes o volume cobria a arena inteira
// (±150 m, ±335 m no CIGKV 5×): texel de 0,15–0,65 m — sombra borrada e
// serrilhada justamente onde o jogador olha. Como o sol já acompanha o
// jogador (main3d), o volume só precisa cobrir a área de ação: apertar o
// raio multiplica a densidade de texel sem custo extra de GPU (mesmo mapa,
// menos casters no volume). near/far derivam da distância do sol (~300 m):
// faixa de profundidade ~4× menor que a histórica (700–1565 m) devolve
// precisão ao depth e reduz acne/peter-panning. Puro — testável headless.
export function shadowFrustumFor(name) {
  const q = qualityTier(name);
  const radius = q.shadowRadius ?? 100;
  return Object.freeze({
    radius,
    mapSize: q.shadowMapSize,
    texel: (2 * radius) / q.shadowMapSize,
    near: 60,
    far: Math.round(360 + radius * 1.6),
  });
}
