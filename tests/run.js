#!/usr/bin/env node
/**
 * Run all test files. Exit 1 if any fail.
 * Usage: node tests/run.js
 */
const { spawnSync } = require('child_process');
const path = require('path');

const testFiles = [
  'tests/pii-patterns.test.js',
  'tests/hooks.test.js',
];

let totalFailed = 0;
for (const file of testFiles) {
  const full = path.join(__dirname, '..', file);
  console.log('\n' + file);
  const r = spawnSync(process.execPath, [full], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
  });
  if (r.status !== 0) totalFailed++;
}
console.log('\n' + '='.repeat(40));
if (totalFailed > 0) {
  console.log('Total: ' + totalFailed + ' test file(s) failed');
  process.exit(1);
}
console.log('All tests passed.');
process.exit(0);
