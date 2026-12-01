// Khaaos Run — Fase 70 — LLM-DIRECTOR + GUARDA-CANÔNICO dos MUNDOS
// (fauna & flora & cenário). Complementa o domínio ZU (validate.mjs, F69)
// com o domínio dos 5 mundos do jogo:
//
//   worldFacts(world)          — folha canônica (setores DOCX, fauna/flora, proibições)
//   worldAssetBrief({world,kind,request}) — diretor determinístico: pedido →
//        cadeia VAST-AI real (manifest) + referências canônicas verbatim +
//        checklist de realismo (nível PhD) + integração no runtime
//   validateWorldAsset(plan)   — guarda: espécie fora do FAUNA_PLAN? flora fora
//        dos builders canônicos? "quantum" em W4? montanhas/mar no skyline W3?
//        painel solar/horta na prisão? orçamento de draw calls? citação DOCX?
//
// Fontes: src/shared/worldFaunaFlora.js (SSOT, F70) + vast.manifest.json
// (comandos reais) + DOCX corpus (tools/zu-ai/corpus/worlds-ref.txt).
import { loadManifest } from './manifest.mjs';
import { WORLDS, normalizeWorldId, worldFactSheet, DOCX_ANIMALS, REGIONAL_FAUNA } from '../../src/shared/worldFaunaFlora.js';
import { FAUNA_PLAN } from '../../src/game3d/fauna3d.js';

// Orçamento canônico de draw calls do dressing por distrito (pinado nos
// testes de cenário do runtime; o guarda usa como teto por PROPOSTA de kit).
export const WORLD_BUDGET = Object.freeze({ DRAWS_PER_DISTRICT: 12, NEW_BUILDERS_PER_WORLD: 3 });

const KINDS = new Set(['flora', 'fauna', 'cenario']);

// ---------- folha de fatos ----------
export function worldFacts(worldRaw) {
  const world = normalizeWorldId(worldRaw);
  if (!world) return { error: `mundo desconhecido: ${worldRaw}`, accepted: Object.keys(WORLDS) };
  const w = worldFactSheet(world);
  const plan = FAUNA_PLAN[world] ?? {};
  return {
    ...w,
    faunaRuntime: Object.entries(plan).map(([id, spec]) => ({
      id,
      docxName: DOCX_ANIMALS[id] ?? REGIONAL_FAUNA[id] ?? id,
      spec,
    })),
    docxAnimalsInWorld: Object.keys(DOCX_ANIMALS).filter((k) => k in plan).map((k) => DOCX_ANIMALS[k]),
  };
}

// ---------- LLM-DIRECTOR (determinístico) ----------
function vastStep(manifest, id, why) {
  const t = manifest.tools.find((x) => x.id === id);
  if (!t) return null;
  return { order: 0, tool: id, stage: t.stage, command: t.command, why };
}

function chainFor(kind, manifest, world) {
  const steps = [];
  const push = (id, why) => {
    const s = vastStep(manifest, id, why);
    if (s) steps.push(s);
  };
  if (kind === 'fauna') {
    // Anatomia → partes → rig → skin → animação → import no FAUNA_PLAN
    push('triposg', `Mesh de alta fidelidade da espécie (anatomia fiel ao DOCX: ${world})`);
    push('holopart', 'Separar corpo/membros/patas para rig e LOD');
    push('unirig', 'Esqueleto + skin weights automáticos (fauna ANIMADA)');
    push('skintokens', 'Skinning de qualidade + transferência entre variantes da espécie');
    push('anigen', 'Clips de animação (locomoção/soar/patrulha) para o animator do fauna3d');
  } else if (kind === 'flora') {
    // Vegetação estática: fidelidade → detalhe → import no KITS/districts3d
    push('triposg', 'Mesh da planta (fidelidade DOCX: silhueta, porte, deformações)');
    push('detailgen3d', 'Relevo de detalhe (casca, folhas, cicatrizes, queimado)');
    push('triposr', 'Protótipo rápido para validar silhueta antes do mesh final');
  } else {
    // Cenário/backdrop do mundo
    push('triposplat', 'Backdrop de Gaussians do horizonte do mundo (leve)');
    push('triposf', 'Reconstrução de estruturas próximas (resort/prisão/fábrica)');
    push('detailgen3d', 'Refino de relevo nas estruturas importadas');
  }
  steps.unshift({
    order: 0, tool: 'rag:world_canon_search', stage: 'canon',
    command: `node tools/zu-ai/zu-ai.mjs world '${world}'`,
    why: 'Ler a folha canônica do mundo (DOCX verbatim + fauna/flora + proibições) ANTES de gerar qualquer geometria.',
  });
  steps.forEach((s, i) => { s.order = i + 1; });
  return steps;
}

const REALISM_CHECKLIST = Object.freeze({
  flora: Object.freeze([
    'Silhueta fiel à planta do DOCX (porte/declive/direção de queda — p.ex. palmeira DERRUBADA com coroa seca)',
    'Material com variação (musgo/casca úmida/queimado) e NÃO uma cor chapada',
    'Alto contraste de forma: raízes/mandíbulas/espinhos legíveis a 25 m',
    'Anatomia por partes (import HoloPart) para LOD e loot-attach',
    'Planta NO setor canônico do DOCX (setores da folha de fatos)',
  ]),
  fauna: Object.freeze([
    'Espécie ∈ DOCX "Animais do Jogo" ou fauna regional do FAUNA_PLAN (zero espécie inventada)',
    'Anatomia correta: abutre = soar em térmica; chacal = matilha; jacaré = patrulha de pântano',
    'Rig (UniRig) + skin (SkinTokens) + clip (AniGen) ANTES do import — fauna SEMPRE animada',
    'Anel/roam respeitam colliders, praça central e terminais ZEX (faunaPlacements)',
    'Comportamento legível: alarme/fúmia/vagância com histerese (mesma FSM do fauna3d)',
  ]),
  cenario: Object.freeze([
    'Horizonte fiel ao DOCX (W3: SEM montanhas/mar; W4: ZERO quantum)',
    'Setores com as frações do DOCX (folha de fatos) e marcos do anel 205–340 m',
    'Clima do mundo: ACID_RAIN (W1) · SPORE_FOG (W2) · TOXIC_SMOKE (W3) · TSUNAMI (W4) · PULSO Khaaos (CIGKV)',
    'Orçamento: ≤ 12 draw calls/districto (instancing, mesmo contrato F22)',
    'Zero collider novo — placements filtrados por colliders/loot/estradas/praça',
  ]),
});

/** Brief completo por (mundo, kind). */
export function worldAssetBrief({ world: worldRaw, kind, request = '' } = {}) {
  const world = normalizeWorldId(worldRaw);
  if (!world) return { error: `mundo desconhecido: ${worldRaw}`, accepted: Object.keys(WORLDS) };
  const k = String(kind ?? '').toLowerCase();
  if (!KINDS.has(k)) return { error: `kind inválido: ${kind}`, accepted: [...KINDS] };
  const facts = worldFacts(world);
  const manifest = loadManifest();
  const kindDocx = k === 'fauna' ? facts.faunaDocx : facts.floraDocx;
  const chain = chainFor(k, manifest, world);
  return {
    world, canonical: facts.canonical, docxTitle: facts.docxTitle, kind: k,
    request: String(request ?? ''),
    canonRefs: [
      { source: 'DOCX (corpus/worlds-ref.txt)', quote: facts.docxQuote },
      ...kindDocx.map((q) => ({ source: 'DOCX (corpus/worlds-ref.txt)', quote: q })),
      { source: 'runtime', spec: k === 'fauna' ? 'src/game3d/fauna3d.js FAUNA_PLAN' : 'src/game3d/districts3d.js KITS/PATCH_TYPES' },
    ],
    sectors: facts.sectors,
    forbidden: facts.forbidden,
    vastChain: chain,
    realismChecklist: REALISM_CHECKLIST[k],
    runtimeIntegration: {
      flora: 'Novo builder → districts3d.js BUILDERS + KITS do setor canônico + PATCH_TYPES se patch de solo; determinismo via districtDressing; teste pina contagens.',
      fauna: 'Nova espécie → FAUNA_PLAN do mundo + builder/animator no fauna3d (THREE headless-safe, zero assets externos); placements por faunaPlacements (pure).',
      cenario: 'Marco novo → anel 205–340 m (worldMarks) ou patch de solo (PATCH_TYPES); clima via hazards F42 em shared/worlds.ts.',
    }[k],
    notes: [
      'Anti-invenção: TODO item novo cita o DOCX verbatim (corpus) — o guarda R-DX-01 rejeita item sem citação.',
      'Inferência VAST-AI roda em runner GPU (zu_pipeline_status); este brief ORQUESTRA os comandos reais.',
    ],
  };
}

// ---------- GUARDA-CANÔNICO dos mundos ----------
// Plano esperado:
//   { world, kind, items: [{ species? | builder? | patch? }], steps: ['triposg',...],
//     drawCalls?, skyline?: {mountains?, sea?}, constructs?: ['quantum','solar',...],
//     docxRef?: string }
export function validateWorldAsset(plan) {
  const violations = [];
  const checked = [];
  const bad = (rule, msg, ref) => violations.push({ rule, msg, ref });

  if (!plan || typeof plan !== 'object') {
    return { ok: false, kind: null, checked, violations: [{ rule: 'R-IN-00', msg: 'plano ausente ou não-objeto', ref: 'tools/zu-ai/worlds.mjs' }] };
  }
  const world = normalizeWorldId(plan.world);
  checked.push('R-W-01');
  if (!world) bad('R-W-01', `mundo inválido "${plan.world}" — use ${Object.keys(WORLDS).join(' · ')}`, 'src/shared/worldFaunaFlora.js');
  const kind = String(plan.kind ?? '').toLowerCase();
  checked.push('R-W-02');
  if (!KINDS.has(kind)) bad('R-W-02', `kind inválido "${plan.kind}" — use flora · fauna · cenario`, 'tools/zu-ai/worlds.mjs');

  const canon = world ? WORLDS[world] : null;
  const faunaRuntime = world ? Object.keys(FAUNA_PLAN[world] ?? {}) : [];

  // R-F-01 — espécie deve estar no FAUNA_PLAN do mundo (ou DOCX → runtime)
  checked.push('R-F-01');
  if (kind === 'fauna' && world) {
    const items = Array.isArray(plan.items) ? plan.items : [];
    for (const it of items) {
      const sp = String(it?.species ?? '').trim();
      if (!sp) continue;
      const docxNames = Object.values(DOCX_ANIMALS);
      const regionalNames = Object.values(REGIONAL_FAUNA);
      const inRuntime = faunaRuntime.includes(sp);
      const inDocxName = docxNames.includes(sp) || regionalNames.includes(sp);
      if (!inRuntime && !inDocxName) {
        bad('R-F-01', `espécie "${sp}" NÃO está no FAUNA_PLAN de ${world} nem no DOCX "Animais do Jogo"/fauna regional — espécie INVENTADA`, 'src/game3d/fauna3d.js FAUNA_PLAN + DOCX corpus');
      }
    }
    // R-F-02 — fauna animada exige cadeia completa de animação
    checked.push('R-F-02');
    const steps = (plan.steps ?? []).map((s) => String(s.tool ?? s).toLowerCase());
    const need = ['unirig', 'skintokens', 'anigen'];
    const missing = need.filter((n) => !steps.some((s) => s.includes(n)));
    if (missing.length) bad('R-F-02', `fauna ANIMADA exige cadeia de animação completa — faltou: ${missing.join(' · ')}`, 'vast.manifest.json pipeline.fauna_animal');
  }

  // R-FL-01 — flora deve mapear builder/patch canônico do mundo (ou novo COM citação DOCX)
  checked.push('R-FL-01');
  if (kind === 'flora' && world) {
    const items = Array.isArray(plan.items) ? plan.items : [];
    for (const it of items) {
      const b = String(it?.builder ?? '').trim();
      if (!b) continue;
      const inCanon = canon.flora.includes(b);
      if (!inCanon && !plan.docxRef) {
        bad('R-FL-01', `builder "${b}" não é flora canônica de ${world} (${canon.flora.slice(0, 6).join(', ')}…) e o plano NÃO cita o DOCX (docxRef ausente) — item INVENTADO`, 'src/shared/worldFaunaFlora.js flora + DOCX corpus');
      }
    }
    // R-FL-02 — flora de alta fidelidade exige cadeia de detalhe
    checked.push('R-FL-02');
    const steps = (plan.steps ?? []).map((s) => String(s.tool ?? s).toLowerCase());
    if (!steps.some((s) => s.includes('triposg')) || !steps.some((s) => s.includes('detailgen3d'))) {
      bad('R-FL-02', 'flora de realismo exige cadeia triposg + detailgen3d (fidelidade + relevo)', 'vast.manifest.json pipeline.flora_estatica');
    }
  }

  // R-SC-* — proibições por mundo
  checked.push('R-SC-01');
  if (plan.skyline?.mountains || plan.skyline?.sea) {
    bad('R-SC-01', 'skyline com montanhas/mar — DOCX W3: "sem as montanhas e o mar ao fundo, apenas deserto e palmeiras caídas"', canon?.docxQuote ?? 'DOCX W3');
  }
  checked.push('R-SC-03');
  const constructs = (plan.constructs ?? []).map((c) => String(c).toLowerCase());
  if (constructs.some((c) => c.includes('quantum'))) {
    bad('R-SC-03', 'constructo "quantum" — DOCX W4: a identidade quantum SAIU dos distritos (ilha pirata canon-pura)', canon?.docxQuote ?? 'DOCX W4');
  }
  checked.push('R-SC-07');
  if (world === 'Arukheea' && constructs.some((c) => c.includes('solar') || c.includes('horta') || c.includes('garden'))) {
    bad('R-SC-07', 'painel solar/horta na Prisão do Sol da Noite — DOCX W4: "sem paineis solares ou horta"', canon?.docxQuote ?? 'DOCX W4');
  }

  // R-DX-01 — item novo fora do canon exige citação verbatim
  checked.push('R-DX-01');
  if (plan.docxRef !== undefined && String(plan.docxRef).trim().length < 12) {
    bad('R-DX-01', 'citação DOCX presente mas vazia/truncada (<12 chars) — item novo precisa do trecho VERBATIM', 'tools/zu-ai/corpus/worlds-ref.txt');
  }

  // R-BD-01 — orçamento de draw calls
  checked.push('R-BD-01');
  if (plan.drawCalls !== undefined && Number(plan.drawCalls) > WORLD_BUDGET.DRAWS_PER_DISTRICT) {
    bad('R-BD-01', `drawCalls ${plan.drawCalls} > teto ${WORLD_BUDGET.DRAWS_PER_DISTRICT}/districto (instancing, contrato F22)`, 'src/game3d/districts3d.js / testes de cenário');
  }

  return { ok: violations.length === 0, world: world ?? null, kind, checked, violations };
}
