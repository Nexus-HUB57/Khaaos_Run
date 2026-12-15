import test from 'node:test';
import assert from 'node:assert/strict';
import { percentile, summarize } from '../scripts/loadgen.mjs';

test('percentile retorna null para coleção vazia', () => {
  assert.equal(percentile([], 50), null);
});

test('percentile retorna a única amostra', () => {
  assert.equal(percentile([42], 50), 42);
});

test('p50 interpola duas amostras em vez de escolher a menor', () => {
  assert.equal(percentile([10, 30], 50), 20);
  assert.equal(summarize([30, 10]).p50, 20);
});

test('percentis de limite retornam mínimo e máximo', () => {
  assert.equal(percentile([10, 20, 30], 0), 10);
  assert.equal(percentile([10, 20, 30], 100), 30);
});

test('p95 e p99 com duas amostras permanecem ordenados e não selecionam incorretamente a menor', () => {
  assert.equal(percentile([10, 30], 95), 29);
  assert.equal(percentile([10, 30], 99), 29.8);
  assert.ok(percentile([10, 30], 95) > percentile([10, 30], 50));
});
