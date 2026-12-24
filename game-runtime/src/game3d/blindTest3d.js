// Khaaos Run — Fase 10: instrumento do TESTE CEGO de reconhecimento.
//
// O critério canônico é humano: ≥80% de reconhecimento por mundo olhando
// o primeiro quadro, sem legenda. Este módulo NÃO inventa reconhecimento
// humano — ele define a assinatura de cada mundo, as pistas secundárias
// e a régua estrutural (5 critérios × 20) que o gate automatizado mede
// no slot real de desembarque, câmera TPS, retrato 9:16 e paisagem 16:9,
// preset Low. Score ≥80 no instrumento é condição necessária para o
// teste cego humano (docs/FASE10_TESTE_CEGO.md), nunca substituto dele:
// quem decide reconhecimento é o olho do jogador (veredito do Lucas).

export const BLIND_TEST_WORLDS = Object.freeze({
  CIGKV: Object.freeze({
    signature: 'cigkv-vitrine-command-tower',
    signatureLabel: 'Torre de Comando',
    cues: Object.freeze(['cigkv-vitrine-ring', 'cigkv-vitrine-holowall', 'cigkv-vitrine-dirt-road']),
    identity: 'campo militar dourado de fim de tarde, holowall ciano, lama e poças',
  }),
  Barburhen: Object.freeze({
    signature: 'barburhen-vitrine-station',
    signatureLabel: 'Estação Ferroviária',
    cues: Object.freeze([
      'barburhen-vitrine-bandstand-roof', 'barburhen-vitrine-dry-lake-disc',
      'barburhen-vitrine-station-beacon', 'barburhen-pipe-bridge',
    ]),
    identity: 'cidade fantasma cinza-esverdeada, musgo, farol verde-ácido, chuva ácida',
  }),
  Priadus: Object.freeze({
    signature: 'priadus-vitrine-templo-antigo',
    signatureLabel: 'Templo Antigo (Angkor)',
    cues: Object.freeze([
      'priadus-vitrine-lago', 'priadus-vitrine-coral-domes',
      'priadus-vitrine-mangrove-canopies',
    ]),
    identity: 'selva escura e névoa cinza de esporos, templo de pedra com limo',
  }),
  Ckesalth: Object.freeze({
    signature: 'ckesalth-vitrine-refinery',
    signatureLabel: 'Refinaria',
    cues: Object.freeze([
      'ckesalth-bedouin-village', 'ckesalth-oil-lagoon',
      'ckesalth-resort', 'ckesalth-refinery-flare-stack',
    ]),
    identity: 'deserto claro de meio-dia, refinaria, lagoas de óleo em chamas, vila beduína',
  }),
  Arukheea: Object.freeze({
    signature: 'arukheea-vitrine-prison',
    signatureLabel: 'Prisão do Sol da Noite',
    cues: Object.freeze([
      'arukheea-vitrine-factory-windows', 'arukheea-vitrine-cemetery-vertebrae',
      'arukheea-sea-ring',
    ]),
    identity: 'praia de céu azul e areia clara, palmeiras, prisão costeira, cemitério das baleias, tsunami',
  }),
});

export const BLIND_TEST_PASS_SCORE = 80;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Distância de paleta (chão + névoa + horizonte) entre dois cenários:
// quanto maior, menos os mundos se confundem pela atmosfera.
export function paletteDistance(a, b) {
  const keys = [['groundTint'], ['fogColor'], ['sky', 'horizon']];
  let sum = 0;
  for (const path of keys) {
    const ca = rgb(path.reduce((o, k) => o[k], a));
    const cb = rgb(path.reduce((o, k) => o[k], b));
    for (let i = 0; i < 3; i++) sum += (ca[i] - cb[i]) ** 2;
  }
  return Math.sqrt(sum);
}

export function minPaletteDistance(scenario, scenarios) {
  let min = Infinity;
  let nearest = null;
  for (const other of Object.values(scenarios)) {
    if (other.id === scenario.id) continue;
    const d = paletteDistance(scenario, other);
    if (d < min) { min = d; nearest = other.id; }
  }
  return { distance: min, nearest };
}

// Régua estrutural da Fase 10: 5 critérios × 20 pontos.
// metrics: { portraitCenterInFrame, landscapeCenterInFrame, offAxisTpsDeg,
//   occlusionBlockers, angularHeightDeg, slotDistanceM, cuesInPortrait,
//   paletteMinDistance }
export function scoreBlindFrame(metrics) {
  const criteria = {
    portraitSignature: metrics.portraitCenterInFrame === true,
    landscapeAndAxis: metrics.landscapeCenterInFrame === true
      && metrics.offAxisTpsDeg <= 15,
    occlusionFree: metrics.occlusionBlockers === 0,
    angularSize: metrics.angularHeightDeg >= 8 && metrics.slotDistanceM <= 90,
    secondaryIdentity: metrics.cuesInPortrait >= 2
      || (metrics.cuesInPortrait >= 1 && metrics.paletteMinDistance >= 60),
  };
  const score = Object.values(criteria).filter(Boolean).length * 20;
  return { score, criteria, pass: score >= BLIND_TEST_PASS_SCORE };
}
