import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Use Git's blob identity for the complete reviewed workflow, not a partial YAML
// parser or command search: triggers, job/step conditions, shell, environment,
// and failure handling must all remain identical until a reviewed baseline change.
export function gitBlobSha(content) {
  const bytes = Buffer.from(content, 'utf8');
  return createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}

export function checkTree(policy, read, size) {
  const issues = [];
  for (const [path, minimum] of Object.entries(policy.files)) {
    const actual = size(path);
    if (actual < minimum) issues.push(`${path}: ${actual} bytes, minimum ${minimum} (missing or reduced)`);
  }
  const testBytes = policy.testFiles.reduce((sum, path) => sum + size(path), 0);
  if (testBytes < policy.minimumTestBytes) issues.push(`Protected test corpus: ${testBytes} bytes, minimum ${policy.minimumTestBytes}`);
  let pkg;
  try { pkg = JSON.parse(read('package.json')); }
  catch { issues.push('package.json missing or invalid'); }
  if (pkg) {
    for (const key of policy.packageScripts) if (typeof pkg.scripts?.[key] !== 'string' || !pkg.scripts[key].trim()) issues.push(`Missing package script: ${key}`);
    for (const key of policy.dependencies) if (!pkg.dependencies?.[key] && !pkg.devDependencies?.[key]) issues.push(`Missing dependency: ${key}`);
  }
  let workflow = '';
  try { workflow = read('.github/workflows/character-review.yml'); } catch {}
  if (!/^[a-f0-9]{40}$/.test(policy.browserWorkflowBlobSha ?? '') || gitBlobSha(workflow) !== policy.browserWorkflowBlobSha) {
    issues.push('Browser workflow differs from the accepted executable configuration; review and explicitly update the baseline before changing it');
  }
  for (const command of policy.workflowChecks) if (!workflow.split(/\r?\n/).some(line => line.trim() === command)) issues.push(`Missing browser workflow command: ${command}`);
  return issues;
}

export function checkTap(tap, minimum) {
  const issues = [];
  const totals = {};
  for (const name of ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']) {
    const matches = [...tap.matchAll(new RegExp('^# ' + name + ' (\\d+)\\r?$', 'gm'))];
    if (matches.length !== 1) issues.push(`Expected exactly one TAP summary for ${name}`);
    else totals[name] = Number(matches[0][1]);
  }
  if (!(totals.tests >= minimum)) issues.push(`Test count ${totals.tests ?? 'unknown'} below accepted baseline ${minimum}`);
  if (totals.pass !== totals.tests) issues.push('Not all tests passed');
  for (const name of ['fail', 'cancelled', 'skipped', 'todo']) if (totals[name] !== 0) issues.push(`Expected zero ${name} tests`);
  return issues;
}

function main() {
  const policy = JSON.parse(readFileSync(new URL('../docs/regression-baseline.json', import.meta.url), 'utf8'));
  const [mode, arg] = process.argv.slice(2);
  let issues;
  if (mode === 'tree') {
    const root = resolve(arg || '.');
    issues = checkTree(policy, p => readFileSync(resolve(root, p), 'utf8'), p => {
      try { const s = statSync(resolve(root, p)); return s.isFile() ? s.size : 0; } catch { return 0; }
    });
  } else if (mode === 'tap' && arg) {
    issues = checkTap(readFileSync(arg, 'utf8'), policy.minimumTests);
  } else throw Error('Usage: regression-guard.mjs tree [root] | tap <report>');
  if (issues.length) {
    for (const issue of issues) console.error('Regression guard: ' + issue);
    console.error('Restore the affected contract or submit a separately reviewed baseline change; do not suppress the guard.');
    process.exitCode = 1;
  } else console.log('Regression guard PASS: ' + mode + ' (accepted baseline ' + policy.baseline + ')');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
