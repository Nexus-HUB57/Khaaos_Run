// Khaaos Run — Fase 70 — carregador do manifest VAST-AI (extraído do
// mcp-server.mjs para reuso pelo director/guarda dos mundos).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function loadManifest() {
  const p = path.resolve(HERE, 'vast.manifest.json');
  return JSON.parse(readFileSync(p, 'utf8'));
}
