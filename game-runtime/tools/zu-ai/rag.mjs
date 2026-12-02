// Khaaos Run — Fase 68 — RAG canônico do desenvolvimento de gráficos/cenários.
//
// Índice TF-IDF SEM dependências sobre as FONTES CANÔNICAS do jogo (SSOT do
// protocolo ZU, catálogo de loot, manifesto de ferramentas, README do
// runtime). Ferramenta de DEV: o RAG responde "o que o canônico diz sobre X"
// para o LLM-director e para o agente de código antes de qualquer mudança de
// gráfico/cenário — nada é inventado fora do documento.
//
// Uso:
//   import { collectSources, buildIndex, search } from './rag.mjs';
//   const index = buildIndex(collectSources(repoRoot));
//   search(index, 'vagões chegam a cada 5 segundos', 5);
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// Fontes canônicas (relativas à raiz do game-runtime). A existência é
// verificada — fontes ausentes não derrubam o índice (fase de rollout).
export const CANON_SOURCES = [
  { id: 'readme', path: 'README.md' },
  { id: 'ssot-zu-train', path: 'src/shared/zuTrain.js' },
  { id: 'ssot-zu-armory', path: 'src/shared/zuArmory.js' },
  { id: 'ssot-zu-ride-fx', path: 'src/shared/zuRideFx.js' }, // F70 — FX de realismo da viagem
  { id: 'catalogo-loot', path: 'src/shared/weapons.js' },
  { id: 'trem-3d', path: 'src/game3d/trainRide3d.js' },
  { id: 'estacao-3d', path: 'src/game3d/station3d.js' }, // F69 — estação da chegada (zonas canônicas)
  { id: 'doc-f70', path: 'docs/FASE70_ZU_REALISMO_VIAGEM.md' }, // F70 — documento da fase
  { id: 'doc-f71', path: 'docs/FASE71_PARTIDA_COMBOIO_VIA_RELATIVA.md' }, // F71 — partida real + esteira da via
  { id: 'manifest-ia', path: 'tools/zu-ai/vast.manifest.json' },
  // F70 — domínio dos MUNDOS: cânon (repo root shared/), fauna, flora/cenário
  // e o DOCX de referência extraído por mundo.
  { id: 'ssot-mundos', path: '../shared/worlds.ts' },
  { id: 'ssot-fauna-flora', path: 'src/shared/worldFaunaFlora.js' },
  { id: 'fauna-3d', path: 'src/game3d/fauna3d.js' },
  { id: 'districts-3d', path: 'src/game3d/districts3d.js' },
  { id: 'docx-mundos', path: 'tools/zu-ai/corpus/worlds-ref.txt' },
  { id: 'fase42-mundos', path: '../docs/FASE42_MUNDOS_FIDELIDADE_README.md' },
  { id: 'fase66-cenario-docx', path: '../docs/FASE66_CENARIO_MUNDOS_DOCX.md' },
  { id: 'fase69-estacao', path: 'docs/FASE69_ESTACAO_CHEGADA_VALIDADOR_IA.md' },
];

// Normalização de token: minúsculas + deaccento (á→a…) + só [a-z0-9_].
export function tokenize(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t));
}

const STOP = new Set(['que', 'dos', 'das', 'para', 'com', 'uma', 'não', 'nao', 'por', 'mais', 'como', 'mas', 'ao', 'seu', 'sua', 'the', 'and', 'for', 'from', 'this', 'that', 'with', 'const', 'export', 'function', 'return']);

// Fontes canônicas da raiz do repo (default: raiz do game-runtime).
export function collectSources(rootDir = path.resolve(HERE, '..', '..')) {
  const docs = [];
  for (const src of CANON_SOURCES) {
    const p = path.resolve(rootDir, src.path);
    if (!existsSync(p)) continue;
    let text;
    try { text = readFileSync(p, 'utf8'); } catch { continue; }
    docs.push({ id: src.id, path: src.path, text });
  }
  return docs;
}

// Chunks por bloco de comentário/parágrafo (≥ 40 chars) com overlap de janela.
export function chunkText(text, { target = 700, minLen = 40 } = {}) {
  const blocks = String(text).split(/\n\s*\n|\r\n\s*\r\n/).map((b) => b.trim()).filter((b) => b.length >= minLen);
  const chunks = [];
  let buf = '';
  for (const b of blocks) {
    if ((buf + '\n\n' + b).length > target && buf) { chunks.push(buf); buf = b; }
    else buf = buf ? buf + '\n\n' + b : b;
  }
  if (buf) chunks.push(buf);
  return chunks;
}

// Índice TF-IDF: { docs: [{id, path, chunk, tf}], idf: Map, N }
export function buildIndex(docs) {
  const entries = [];
  const df = new Map();
  for (const doc of docs ?? []) {
    const chunks = chunkText(doc.text);
    chunks.forEach((chunk, ci) => {
      const tokens = tokenize(chunk);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
      entries.push({ id: doc.id, path: doc.path, chunkIndex: ci, chunk, tf, len: tokens.length || 1 });
    });
  }
  const N = Math.max(1, entries.length);
  const idf = new Map();
  for (const [t, d] of df) idf.set(t, Math.log(1 + N / d));
  return { entries, idf, N, sources: docs.map((d) => ({ id: d.id, path: d.path })) };
}

// Busca: score = Σ_q (tf_q/len) · idf_q — top-k com snippet.
export function search(index, query, k = 5) {
  const qs = tokenize(query);
  if (!qs.length || !index?.entries?.length) return [];
  const scored = [];
  for (const e of index.entries) {
    let score = 0;
    let hits = 0;
    for (const q of qs) {
      const tf = e.tf.get(q);
      if (!tf) continue;
      hits++;
      score += (tf / e.len) * (index.idf.get(q) ?? 0);
    }
    if (hits) scored.push({ score: score * (1 + 0.08 * (hits - 1)), id: e.id, path: e.path, chunkIndex: e.chunkIndex, snippet: e.chunk.slice(0, 320) });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(k, scored.length)));
}

// Instância pronta (raiz do game-runtime) para CLI/MCP.
export function defaultIndex() {
  return buildIndex(collectSources());
}
