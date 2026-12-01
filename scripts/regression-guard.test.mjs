import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTree, checkTap } from './regression-guard.mjs';

const policy = { files: {'src/core.ts':70,'tests/core.test.ts':70}, testFiles:['tests/core.test.ts'], minimumTestBytes:90, packageScripts:['android:pack'], dependencies:['@capacitor/core'], workflowChecks:['node scripts/browser.mjs'] };
const pkg = JSON.stringify({scripts:{'android:pack':'pack'},dependencies:{'@capacitor/core':'1'}});
const files = {'package.json':pkg,'.github/workflows/character-review.yml':'    node scripts/browser.mjs\n'};
function tree(sizes, changes={}) {
  const content = {...files,...changes};
  return checkTree(policy, p => { if (!(p in content)) throw Error('missing'); return content[p]; }, p => sizes[p] ?? 0);
}
const tap = (n=277, pass=n, fail=0, skipped=0, cancelled=0, todo=0) => `TAP version 13\n# tests ${n}\n# pass ${pass}\n# fail ${fail}\n# cancelled ${cancelled}\n# skipped ${skipped}\n# todo ${todo}\n`;
test('accepted or expanded tree passes', () => assert.deepEqual(tree({'src/core.ts':100,'tests/core.test.ts':100}),[]));
test('deletion and destructive shrink fail', () => {
  const result = tree({'tests/core.test.ts':20});
  assert.ok(result.some(x=>x.includes('src/core.ts')));
  assert.ok(result.some(x=>x.includes('tests/core.test.ts')));
  assert.ok(result.some(x=>x.includes('Protected test corpus')));
});
test('moderate test file shrink still triggers aggregate floor', () => assert.ok(tree({'src/core.ts':100,'tests/core.test.ts':80}).some(x=>x.includes('Protected test corpus'))));
test('missing mobile contract and disabled browser invocation fail', () => {
  const issues = tree({'src/core.ts':100,'tests/core.test.ts':100},{'package.json':'{}','.github/workflows/character-review.yml':'# node scripts/browser.mjs'});
  assert.ok(issues.some(x=>x.includes('Missing package script')));
  assert.ok(issues.some(x=>x.includes('Missing dependency')));
  assert.ok(issues.some(x=>x.includes('Missing browser workflow command')));
});
test('complete TAP report passes', () => { assert.deepEqual(checkTap(tap(),277),[]); assert.deepEqual(checkTap(tap(300),277),[]); });
test('reduced, failed, skipped, cancelled and todo tests fail', () => {
  for (const input of [tap(276),tap(277,276,1),tap(277,276,0,1),tap(277,276,0,0,1),tap(277,276,0,0,0,1)]) assert.notEqual(checkTap(input,277).length,0);
});
test('missing or duplicate summary fails closed', () => {
  assert.notEqual(checkTap('TAP version 13',277).length,0);
  assert.notEqual(checkTap(tap()+tap(),277).length,0);
});
