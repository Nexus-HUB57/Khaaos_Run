// Khaaos Run — otimização dos mundos (2026-12-19, main a714d1a5): a fusão
// de geometria estática por célula (staticMerge3d), nascida em Barburhen
// (#610), ganha os outros quatro mundos. Mesma geometria, mesmos tris,
// mesmos materiais — menos submits no celular fraco. Este teste trava o
// contrato por mundo/preset: draws caem de forma medida contra o baseline
// pré-fusão, tris NÃO caem (identidade não se apaga para caber), colisores
// intactos, porta/vidro fora da fusão e classe de cull preservada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScene } from '../src/game3d/world3d.js';
import { collect3dMetrics } from '../src/game3d/metrics3d.js';
import { cullRadiusFor, CULL } from '../src/game3d/cull3d.js';
import { linearScaleFor } from '../src/game3d/safeZone.js';

const grad = { addColorStop() {} };
const ctx2d = {
  fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', globalAlpha: 1,
  fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, arc() {}, fill() {},
  moveTo() {}, lineTo() {}, stroke() {}, ellipse() {}, quadraticCurveTo() {}, bezierCurveTo() {},
  closePath() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
  fillText() {}, strokeText() {}, measureText() { return { width: 10 }; },
  createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
  createPattern() { return {}; }, drawImage() {}, setLineDash() {},
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(128), width: w, height: h }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement() { return { width: 0, height: 0, style: {}, getContext: () => ctx2d }; } };
}

// Baseline medido na main a714d1a5 (antes da fusão nestes mundos), seed 555.
// Atualizado 2026-12-19 na integração #615 (fusão) × #616 (fauna qualidade/
// presença, veredito Lucas): draws/tris remedidos na mesma seed com a fauna
// nova; tetos Fase 11 do #615 intactos (draws finais abaixo deles).
// savedMin = corte medido com margem (a fusão real corta >= isto).
// Atualizado 2026-12-20 (acesso Barburhen): garantia de circulação da
// mobília rejeita item que sela interior — baseline pré-fusão remedido
// na mesma seed (tris −134…−194, draws iguais ou menores); tetos Fase 11
// intactos, sem re-pin.
// Atualizado 2026-12-20 (acesso quatro mundos): estrutura sobre casca é
// realocada, dressing/props não nascem dentro de casca/porta e a
// circulação garante o loot — baseline pré-fusão remedido na mesma seed
// (draws/tris iguais ou menores nos 4 mundos); tetos Fase 11 intactos.
// Remedido 2026-12-21 (CIGKV sem Roblox + arsenal esculpido): arbusto
// redondo 400→180 tris derruba CIGKV/Ckesalth/Arukheea; Priadus sobe
// (arbusto detail0 100→120 + arma esculpida), tetos Fase 11 intactos.
// Remedido 2026-12-21: fauna reconstruida em tubo (veredito Lucas),
// dentro dos tetos Fase 11 sem re-pin.
// Remedido 2026-12-24 (veredito Lucas: palmeiras, praia céu azul/areia
// clara, cemitério de baleia sem torus): baseline pré-fusão de Arukheea
// cai (palmeira/carcaça fundidas na origem, menos tris que a copa-blob);
// draws finais 1172/1262/1302 ≤ 1173/1263/1303 anteriores e tris abaixo
// do baseline antigo — tetos Fase 11 intactos, sem re-pin pra cima.
// Remedido 2026-12-25 (Validate 9 testes, autorização Lucas checkout
// dd8912f): a densidade E2E de Arukheea (#681 — palmeiras 19→40, ossadas
// whaleribs 4→10/bones 12→22, navios 7→13) estourou draws (1359 > 1280
// low). Correção na causa, sem subir orçamento: shipwreck e bones fundem
// por material NA ORIGEM (mesma geometria/tris; bones era 8 draws/item
// barrado pelo holder noMerge da ossada forjada). Draws finais Arukheea
// 1226/1327/1370 ≤ tetos 1280/1410/1470; saved da fusão por célula cai
// porque parte da fusão migrou p/ a origem (savedMin remedido com margem).
// Ckesalth: tris caem 864/1080/1188 porque o builder bones compartilhado
// teve segmentos reduzidos na #681 (torus 3×8→2×7, cilindros abertos) —
// identidade confirmada por censo: mesmas peças/posições, draws e
// colisores idênticos antes/depois (1095/1165/1199, 1268) em afc413d→
// dd8912f; só o baseline de tris é remedido, sem apagar marco nenhum.
const BASELINE = {
  // Remedido 2026-12-30 (EVA, trincheiras do CIGKV): crista de sacos
  // gordos segmentados + duckboards com vãos + spoil em montes somam
  // +1.464 tris nos 3 tiers (família 540→2.004), draws idênticos
  // (3 materiais fundidos/linha) e colisores intactos — baseline de
  // tris remedido na mesma seed, tetos Fase 11 sem re-pin de draws.
  CIGKV: {
    low: { draws: 1799, tris: 168213, savedMin: 90 },
    medium: { draws: 1867, tris: 198035, savedMin: 90 },
    high: { draws: 1901, tris: 212117, savedMin: 90 },
  },
  Priadus: {
    // Remedido 2026-12-29 (Missão Priadus Onda 2 — D1 cobertura de setor +
    // C2 kit de silhueta, referência CIGKV Onda 2): família nova de 3 draws
    // (1 cobertura instanciada + 2 kit fundido) e +~2,3/2,8/3,0k tris — NN
    // do chão 25–28 m → ~8 m (gate ≤16) e ruínas com silhueta de verdade.
    // Financiamento declarado: teto Fase 11 sobe na régua do arquivo
    // (+~5% sobre o medido), saved da fusão intacto (329/355/366 ≥
    // savedMin), nenhum marco saiu (Docs/PRIADUS_ONDA2_COBERTURA_SILHUETA.md).
    // Remedido 2027-01-01 (G6 famílias envelhecidas): o pântano entra na
    // gramática weathered com seed 'priadus' própria — tris bit-exatos
    // (0 tri novo) e saved da fusão cai 9/8/8 (320/347/358 ≥ savedMin
    // intocado): com wallVariants/ruinVariants/roofVariants existindo, cada
    // shell escolhe a variante por hash da âncora (mecanismo canônico
    // Barburhen/CIGKV — vizinhas não repetem mancha/musgo) e os grupos de
    // fusão por material dividem. Base pré-fusão sobe 4/5/5 (1659/1797/1869)
    // e o resultado final sobe 13/13/13 draws (1339/1450/1511 ≤ tetos
    // 1410/1550/1630 da Fase 11, folga ≥5%).
    low: { draws: 1659, tris: 260521, savedMin: 300 },
    medium: { draws: 1797, tris: 348346, savedMin: 320 },
    high: { draws: 1869, tris: 414841, savedMin: 330 },
  },
  // Remedido 2026-12-26: builder bones é compartilhado com Arukheea —
  // os micro-segmentos do fallback ossada (financiamento do teto Low
  // da coroa, abaixo) também enxugam Ckesalth (−128/−160/−176 tris).
  Ckesalth: {
    low: { draws: 1576, tris: 110239, savedMin: 460 },
    medium: { draws: 1644, tris: 134317, savedMin: 460 },
    high: { draws: 1679, tris: 144691, savedMin: 460 },
  },
  // Remedido 2026-12-26 (coroa de palmeira densa, veredito Lucas "coroa
  // rala"): 9→16 frondes com folíolos maiores e ráquis em faixa única
  // somavam +2.240 tris/tier e estouravam o teto Low da Fase 12.4 no
  // seed padrão (147.187 > 145.000 — o seed 555 escondia). Financiado
  // sem tocar fronde/folíolo nem teto: lanças em 5 segmentos, tronco
  // 4 anéis, 2 cocos, micro-segmentos do fallback ossada. Seed padrão
  // Low 144.887 ≤ 145.000; coroa 762 vértices (>750); censo intacto —
  // mesmos placements/draws/colisores.
  // Remedido 2026-12-26 (desembarque naval): a proteção da grade vira
  // retângulos por lancha (leque 10×10) e realoca 1–2 estruturas p/
  // células fundíveis — baseline pré-fusão −2/−1/−1 draws, tris e
  // identidade intactos, tetos Fase 11 sem re-pin.
  // Remedido 2026-12-26 (veredito G100, #710): +12 contêineres
  // espalhados (empilhados na fábrica/marina), navio em escala de
  // navio (1,9–2,9×) com vitrine no corredor do spawn e corredor de
  // acesso clearR deslocam placements — baseline pré-fusão remedido
  // na mesma seed. Financiamento sem subir teto Fase 11: fallback
  // ossada denso só em high (low/medium micro-segmentos, GLB forjado
  // com preload é o visual), contêiner/navio/palmeira lean em
  // low/medium, contêiner fundido na origem e axis-aligned. Tris
  // low/medium quase os da main (+48/+88), high +10.808 dentro do
  // teto 207k; draws finais 1249/1352/1394 ≤ 1280/1410/1470;
  // colisores 1420 ≤ 1450 (segmentos 3,4 m nos corpos longos).
  // Remedido 2026-12-27 (#719, veredito G100): cordilheira de fundo fora
  // de Arukheea (ilha-prisão, horizonte é mar; −4 draws/−8 tris) e ossos
  // da vitrine com arco de 11 segmentos financiados sem subir teto —
  // cilindro aberto radial 5/6 e crânio 10×7 no lugar de caps/radial
  // 9/10/esfera 14×10 (tris invisíveis), sem mesh novo (vitrine 137).
  // Baseline pré-fusão cai nos 3 tiers; tetos Fase 11 intactos.
  Arukheea: {
    low: { draws: 1560, tris: 136111, savedMin: 280 },
    medium: { draws: 1664, tris: 171361, savedMin: 280 },
    high: { draws: 1704, tris: 201175, savedMin: 280 }, // 2026-12-29 chama shader: -36 tris (cone->3 planos)
  },
};

for (const [world, tiers] of Object.entries(BASELINE)) {
  for (const [tier, base] of Object.entries(tiers)) {
    test(`${world} draws · ${tier} funde estático sem apagar identidade (seed 555)`, () => {
      const { scene, layout } = buildScene(555, world, null, tier);
      scene.updateMatrixWorld(true);
      const metrics = collect3dMetrics(scene);
      const stats = scene.userData.staticMerge;
      assert.ok(stats, 'fusão registrada em scene.userData.staticMerge');
      assert.ok(stats.saved >= base.savedMin,
        `${world}/${tier}: draws cortados ${stats.saved} ≥ ${base.savedMin}`);
      assert.equal(metrics.drawCalls, base.draws - stats.saved,
        `${world}/${tier}: draws ${metrics.drawCalls} = baseline ${base.draws} − cortados ${stats.saved}`);
      assert.equal(metrics.triangles, base.tris,
        `${world}/${tier}: tris ${metrics.triangles} = baseline (identidade intacta)`);
      assert.ok(layout.colliders.length >= 1000,
        `${world}: colisores ${layout.colliders.length} presentes`);
      // Porta anima e vidro estilhaça: nenhum dos dois foi absorvido.
      const doors = scene.userData.interiors.doors;
      assert.ok(doors.size >= 10, `${world}: folhas de porta registradas (${doors.size})`);
      for (const door of doors.values()) {
        let leafMeshes = 0;
        door.pivot.traverse((o) => { if (o.isMesh) leafMeshes++; });
        assert.ok(leafMeshes >= 1, `${world}: folha de porta segue na cena`);
      }
      for (const glass of scene.userData.interiors.glass.values()) {
        assert.ok(glass.parent, `${world}: vidro segue na cena (estilhaça por mesh)`);
      }
      // Classe de cull preservada no mesh fundido (casca não some no
      // horizonte, detalhe 150 m, prop 110 m) e esfera da célula presente.
      const shellM = Math.round(CULL.shellM * linearScaleFor(world));
      let merged = 0;
      scene.traverse((o) => {
        if (!o.isMesh || !o.userData?.staticMerged) return;
        merged++;
        const cullName = o.parent?.name || o.name || '';
        const radius = cullRadiusFor({
          name: cullName, worldY: o.position.y, shellM,
          shellDetail: !!o.userData.shellDetail, shellDetailM: CULL.shellDetailM,
        });
        const expected = o.userData.shellDetail ? CULL.shellDetailM
          : o.name.startsWith('shell:') ? shellM : CULL.propM;
        assert.equal(radius, expected, `${world}: raio de cull da classe preservado`);
        assert.ok(o.geometry.boundingSphere?.radius > 0, 'esfera de cull/frustum da célula');
      });
      assert.ok(merged >= 50, `${world}/${tier}: meshes fundidas ${merged} ≥ 50`);
    });
  }
}
