import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relativePath) => readFileSync(path.join(root, relativePath), 'utf8');
const release = read('.github/workflows/release.yml');
const coordination = read('.github/workflows/dev-coordination.yml');
const autoMerge = read('.github/workflows/Auto Merge PR 48');

function jobBlock(source, name) {
  const start = source.indexOf(`  ${name}:\n`);
  assert.notEqual(start, -1, `job ausente: ${name}`);
  const remainder = source.slice(start + 1);
  const nextJob = /^  [A-Za-z0-9_-]+:/m.exec(remainder);
  return nextJob ? source.slice(start, start + 1 + nextJob.index) : source.slice(start);
}

test('release recebe versão como dado e valida dispatch e tag com SemVer estrito', () => {
  assert.match(release, /RELEASE_INPUT_VERSION:\s*\$\{\{\s*github\.event\.inputs\.version\s*\}\}/);
  assert.match(release, /RELEASE_REF_NAME:\s*\$\{\{\s*github\.ref_name\s*\}\}/);
  assert.doesNotMatch(release, /\$\{\{\s*github\.event\.inputs\.version\s*\}\}[^\n]*\n\s*run:/);

  const regexSource = release.match(/^\s*VERSION_RE='([^']+)'/m)?.[1];
  assert.ok(regexSource, 'validador de formato da versão ausente');
  const semver = new RegExp(regexSource);
  for (const version of ['0.5.0', '1.2.3-rc.1', '2.0.0+build.7', '1.2.3-rc.1+build.7']) {
    assert.match(version, semver, `SemVer válido rejeitado: ${version}`);
  }
  for (const version of ['01.2.3', '1.2', 'v1.2.3', '1.2.3; echo compromised', '1.2.3-']) {
    assert.doesNotMatch(version, semver, `versão inválida aceita: ${version}`);
  }
  assert.match(release, /RELEASE_REF_NAME#v/);
  assert.match(release, /printf 'version=%s\\n' "\$VERSION" >> "\$GITHUB_OUTPUT"/);
  assert.doesNotMatch(release, /\$\{\{\s*steps\.version\.outputs\.version\s*\}\}[^\n]*\n\s*run:/);
});

test('typecheck, testes e build no SHA do evento bloqueiam todos os publishes', () => {
  const verify = jobBlock(release, 'verify');
  assert.match(verify, /ref:\s*\$\{\{\s*github\.sha\s*\}\}/);
  assert.match(verify, /run:\s*npm run check/);
  assert.match(verify, /image:\s*postgres:16-alpine/);
  assert.match(verify, /image:\s*redis:7-alpine/);
  assert.match(verify, /DATABASE_URL:/);
  assert.match(verify, /TEST_DATABASE_URL:/);
  assert.match(verify, /run:\s*npm run db:migrate/);
  assert.match(verify, /npm run guard:tests/);
  assert.match(verify, /npm run coverage:official/);
  assert.match(verify, /npm run coverage:gate/);
  assert.match(verify, /run:\s*npm run build/);

  for (const jobName of ['prepare', 'build', 'docker', 'release']) {
    assert.match(jobBlock(release, jobName), /ref:\s*\$\{\{\s*github\.sha\s*\}\}/,
      `${jobName} não faz checkout do SHA do evento`);
  }
  assert.match(jobBlock(release, 'build'), /needs:\s*\[prepare, verify\]/);
  const docker = jobBlock(release, 'docker');
  assert.match(docker, /needs:\s*\[prepare, verify\]/);
  assert.match(docker, /packages:\s*write/);
  assert.doesNotMatch(docker, /contents:\s*write/);
  assert.match(docker, /push:\s*true/);
  const releaseJob = jobBlock(release, 'release');
  assert.match(releaseJob, /needs:\s*\[prepare, verify, build, docker\]/);
  assert.match(releaseJob, /contents:\s*write/);
  assert.doesNotMatch(releaseJob, /packages:\s*write/);
});

test('nomes de arquivo da coordenação vêm da API paginada, nunca de código interpolado', () => {
  assert.equal((coordination.match(/github\.paginate\(github\.rest\.pulls\.listFiles/g) ?? []).length, 2,
    'os arquivos da PR atual e das PRs concorrentes devem ser totalmente paginados');
  assert.match(coordination, /github\.paginate\(github\.rest\.pulls\.list,/);
  assert.doesNotMatch(coordination, /tj-actions\/changed-files/);
  assert.doesNotMatch(coordination, /\$\{\{\s*steps\.changed\.outputs\.all_changed_files\s*\}\}/);
  assert.match(coordination, /const currentPaths = new Set\(currentFiles\.map\(file => file\.filename\)\)/);
  assert.match(coordination, /issues:\s*write/);
  // Comentar/atualizar o aviso na PR exige pull-requests: write; sem isso o
  // job falha com "Resource not accessible by integration" ao detectar overlap.
  assert.match(coordination, /pull-requests:\s*write/);
  assert.doesNotMatch(coordination, /contents:\s*write/);
  assert.doesNotMatch(coordination, /github\.rest\.(?:repos\.merge|pulls\.merge)/);
  assert.match(coordination, /synchronize/);
  assert.match(coordination, /dev-coordination-overlaps/);
});

test('automação obsoleta do PR 48 não tem gatilho de push, escrita ou endpoint de merge', () => {
  assert.match(autoMerge, /workflow_dispatch/);
  assert.doesNotMatch(autoMerge, /^\s+push:/m);
  assert.match(autoMerge, /contents:\s*read/);
  assert.match(autoMerge, /pull-requests:\s*read/);
  assert.doesNotMatch(autoMerge, /contents:\s*write|pull-requests:\s*write/);
  assert.doesNotMatch(autoMerge, /github\.rest\.(?:repos\.merge|pulls\.merge)/);
  assert.doesNotMatch(autoMerge, /unstable|has_hooks/);
  assert.match(autoMerge, /exit 1/);
});
