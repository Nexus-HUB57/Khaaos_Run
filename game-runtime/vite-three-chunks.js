import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

export const THREE_SOURCE_CHUNK_LIMIT = 800_000;

function sourceFiles(root) {
  const files = [];
  const visit = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && path.endsWith('.js')) files.push(resolve(path));
    }
  };
  visit(root);
  return files;
}

function importTargets(file, fileSet) {
  const source = readFileSync(file, 'utf8');
  const targets = new Set();
  const specifierPattern = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]([^'"]+)['"]/g;
  for (const match of source.matchAll(specifierPattern)) {
    const specifier = match[1];
    if (!specifier.startsWith('.')) continue;
    const candidate = resolve(dirname(file), specifier);
    const paths = extname(candidate) ? [candidate] : [`${candidate}.js`, join(candidate, 'index.js')];
    const target = paths.find((path) => fileSet.has(path));
    if (target) targets.add(target);
  }
  return [...targets].sort();
}

function stronglyConnectedComponents(graph) {
  let nextIndex = 0;
  const stack = [];
  const onStack = new Set();
  const index = new Map();
  const low = new Map();
  const components = [];

  const visit = (file) => {
    index.set(file, nextIndex);
    low.set(file, nextIndex++);
    stack.push(file);
    onStack.add(file);
    for (const dependency of graph.get(file) ?? []) {
      if (!index.has(dependency)) {
        visit(dependency);
        low.set(file, Math.min(low.get(file), low.get(dependency)));
      } else if (onStack.has(dependency)) {
        low.set(file, Math.min(low.get(file), index.get(dependency)));
      }
    }
    if (low.get(file) !== index.get(file)) return;
    const component = [];
    while (true) {
      const member = stack.pop();
      onStack.delete(member);
      component.push(member);
      if (member === file) break;
    }
    component.sort();
    components.push(component);
  };

  for (const file of graph.keys()) if (!index.has(file)) visit(file);
  return components;
}

/**
 * Partition Three's ESM source modules into deterministic, acyclic chunks.
 * Strongly connected modules stay together; the condensation DAG is packed
 * in topological order so chunk-level edges cannot point backward.
 */
export function createThreeChunkPlan(sourceRoot, maxBytes = THREE_SOURCE_CHUNK_LIMIT) {
  const files = sourceFiles(resolve(sourceRoot));
  if (!files.length) throw new Error(`No Three.js source modules found under ${sourceRoot}`);
  const fileSet = new Set(files);
  const graph = new Map(files.map((file) => [file, importTargets(file, fileSet)]));
  const components = stronglyConnectedComponents(graph);
  const componentByFile = new Map();
  const componentKey = components.map((members, id) => {
    for (const file of members) componentByFile.set(file, id);
    return members[0];
  });
  const componentBytes = components.map((members) =>
    members.reduce((total, file) => total + statSync(file).size, 0));
  const componentEdges = new Map(components.map((_, id) => [id, new Set()]));
  const indegree = new Array(components.length).fill(0);

  for (const [file, dependencies] of graph) {
    const from = componentByFile.get(file);
    for (const dependency of dependencies) {
      const to = componentByFile.get(dependency);
      if (from === to || componentEdges.get(from).has(to)) continue;
      componentEdges.get(from).add(to);
      indegree[to]++;
    }
  }

  const ready = components.map((_, id) => id).filter((id) => indegree[id] === 0)
    .sort((a, b) => componentKey[a].localeCompare(componentKey[b]));
  const topological = [];
  while (ready.length) {
    const current = ready.shift();
    topological.push(current);
    for (const dependency of [...componentEdges.get(current)].sort((a, b) => componentKey[a].localeCompare(componentKey[b]))) {
      if (--indegree[dependency] === 0) {
        ready.push(dependency);
        ready.sort((a, b) => componentKey[a].localeCompare(componentKey[b]));
      }
    }
  }
  if (topological.length !== components.length) throw new Error('Three.js SCC condensation graph unexpectedly contains a cycle');

  const chunkByModule = new Map();
  const sourceBytesByChunk = new Map();
  let chunkIndex = 0;
  let currentBytes = 0;
  let currentComponents = [];
  const flush = () => {
    if (!currentComponents.length) return;
    const chunkName = `three-runtime-core-${String(chunkIndex++).padStart(2, '0')}`;
    sourceBytesByChunk.set(chunkName, currentBytes);
    for (const component of currentComponents) {
      for (const file of components[component]) chunkByModule.set(file, chunkName);
    }
    currentBytes = 0;
    currentComponents = [];
  };

  for (const component of topological) {
    const bytes = componentBytes[component];
    if (currentComponents.length && currentBytes + bytes > maxBytes) flush();
    currentComponents.push(component);
    currentBytes += bytes;
  }
  flush();

  const dependenciesByChunk = new Map([...sourceBytesByChunk.keys()].map((chunk) => [chunk, new Set()]));
  for (const [file, dependencies] of graph) {
    const from = chunkByModule.get(file);
    for (const dependency of dependencies) {
      const to = chunkByModule.get(dependency);
      if (from !== to) dependenciesByChunk.get(from).add(to);
    }
  }

  return { chunkByModule, sourceBytesByChunk, dependenciesByChunk };
}
