#!/usr/bin/env node
// Gate nativo UE5.8: não substitui o Editor por proxy e falha fechado.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WORLDS = ['CIGKV', 'Barburhen', 'Priadus', 'Ckesalth', 'Arukheea'];

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function file(pathname) { return fs.existsSync(pathname) && fs.statSync(pathname).isFile(); }
function redact(command) { return command.replace(/(--token|TOKEN|PASSWORD|SECRET)=\S+/gi, '$1=<redacted>'); }
function findCookedEvidence(staging) {
  if (!fs.existsSync(staging)) return [];
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(pak|utoc|ucas|umap)$/i.test(entry.name)) hits.push(full);
    }
  };
  walk(staging);
  return hits;
}
function main() {
  const ueRoot = path.resolve(arg('ue-root', process.env.UE5_ROOT || '/opt/UnrealEngine'));
  const uproject = path.resolve(arg('uproject', process.env.UPROJECT || 'Unreal/KhaaosRun/KhaaosRun.uproject'));
  const staging = path.resolve(arg('staging', process.env.UE5_STAGING || 'Build/Staging'));
  const output = path.resolve(arg('output', 'artifacts/performance/ue58-native-smoke.json'));
  const editor = path.join(ueRoot, 'Engine/Binaries/Linux/UnrealEditor-Cmd');
  const buildVersion = path.join(ueRoot, 'Engine/Build/Build.version');
  const report = {
    schema: 'khaaos.ue58.native-smoke/v1',
    status: 'FAILED',
    engine: { root: ueRoot, editor, editorExists: file(editor), buildVersionExists: file(buildVersion) },
    project: { path: uproject, exists: file(uproject), engineAssociation: null },
    staging: { path: staging, exists: fs.existsSync(staging), evidence: [] },
    automation: { command: null, returnCode: null, markerFound: false, failureMarkers: [] },
  };
  if (file(uproject)) {
    try { report.project.engineAssociation = JSON.parse(fs.readFileSync(uproject, 'utf8')).EngineAssociation ?? null; } catch (error) { report.project.parseError = error.message; }
  }
  report.staging.evidence = findCookedEvidence(staging).map((entry) => path.relative(ROOT, entry));
  const blockers = [];
  if (!report.engine.editorExists || !report.engine.buildVersionExists) blockers.push('BLOCKED_NO_ENGINE');
  if (!report.project.exists || report.project.engineAssociation !== '5.8') blockers.push('FAILED_PROJECT_CONTRACT');
  if (!report.staging.exists || report.staging.evidence.length === 0) blockers.push('FAILED_NO_COOKED_ARTIFACT');
  if (blockers.length > 0 && blockers.every((entry) => entry === 'BLOCKED_NO_ENGINE')) report.status = 'BLOCKED_NO_ENGINE';
  if (blockers.length === 0) {
    const custom = process.env.UE5_NATIVE_SMOKE_COMMAND;
    const command = custom || `"${editor}" "${uproject}" -unattended -nop4 -nosplash -nullrhi -ExecCmds="Automation RunTests Khaaos; Quit" -testexit="Automation Test Queue Finished" -log`;
    report.automation.command = redact(command);
    const result = spawnSync('bash', ['-lc', command], { cwd: ROOT, encoding: 'utf8', timeout: 30 * 60 * 1000, maxBuffer: 16 * 1024 * 1024 });
    report.automation.returnCode = result.status;
    report.automation.stdoutTail = (result.stdout || '').slice(-8000);
    report.automation.stderrTail = (result.stderr || '').slice(-8000);
    const combined = `${result.stdout || ''}\n${result.stderr || ''}`;
    report.automation.markerFound = /Automation Test Queue Finished/i.test(combined);
    report.automation.failureMarkers = combined.match(/(?:Automation.*(?:Fail|Error)|Error:.*Automation)/gi) || [];
    if (result.status === 0 && report.automation.markerFound && report.automation.failureMarkers.length === 0) report.status = 'PASS';
    else blockers.push(result.error ? 'FAILED_PROCESS_ERROR' : result.status !== 0 ? 'FAILED_EDITOR_EXIT' : 'FAILED_AUTOMATION_CONTRACT');
  }
  report.blockers = blockers;
  report.ready = report.status === 'PASS';
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.ready ? 0 : blockers.includes('BLOCKED_NO_ENGINE') ? 2 : 1;
}
main();
