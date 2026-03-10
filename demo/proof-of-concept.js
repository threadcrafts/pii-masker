#!/usr/bin/env node
/**
 * Proof of concept: run PII masking on sample data and print before/after.
 * Run from repo root: node demo/proof-of-concept.js
 */
const path = require('path');
const { maskPii, maskPiiWithIds } = require(path.join(__dirname, '..', 'src', 'pii-patterns.js'));

const samples = [
  {
    name: 'Email and phone',
    input: 'Contact Jane at jane.doe@company.com or call 555-123-4567 for support.',
  },
  {
    name: 'Allowlisted (not masked)',
    input: 'Example: user@example.com and placeholder SSN 123-45-6789.',
  },
  {
    name: 'API key and SSN',
    input: 'Config: api_key=sk_live_abcdef1234567890. User SSN: 987-65-4321',
  },
  {
    name: 'ID substitution + mapping',
    input: 'Send report to alice@corp.com. CC bob@corp.com. Call 800-555-0100.',
  },
];

console.log('=== PII Masker – Proof of concept ===\n');

for (const { name, input } of samples) {
  console.log('---', name, '---');
  console.log('Before:', input);

  if (name.includes('ID substitution')) {
    const { maskedText, mapping } = maskPiiWithIds(input);
    console.log('After (IDs):', maskedText);
    console.log('Mapping:', JSON.stringify(mapping, null, 2));
  } else {
    const { maskedText, findings } = maskPii(input);
    console.log('After:', maskedText);
    if (findings.length > 0) {
      console.log('Findings:', findings.map((f) => f.name).join(', '));
    }
  }
  console.log('');
}

console.log('=== CLI quick check ===');
const { execSync } = require('child_process');
const cliPath = path.join(__dirname, '..', 'cli.js');
const result = execSync(`node "${cliPath}"`, {
  input: 'Email: test@secret.com\nPhone: 555-000-0000',
  encoding: 'utf8',
});
console.log('Input:  Email: test@secret.com / Phone: 555-000-0000');
console.log('Output:', result.trim());
console.log('\nDone. Run "npm test" for full test suite.');
