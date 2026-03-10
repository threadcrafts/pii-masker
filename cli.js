#!/usr/bin/env node
/**
 * Standalone CLI: read stdin or file, mask PII, write to stdout or file.
 * Usage:
 *   cat file.txt | node cli.js
 *   node cli.js < input.txt
 *   node cli.js --file path/to/file.txt
 *   node cli.js --file input.txt --out masked.txt
 */
const { maskPii, maskPiiWithIds, maskPiiWithScrambled } = require('./src/pii-patterns.js');
const fs = require('fs');
const path = require('path');

function main() {
  const args = process.argv.slice(2);
  let input = '';
  let outPath = null;
  let verbose = false;
  let useIds = false;
  let useScrambled = false;
  let mappingPath = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--file' || args[i] === '-f') {
      const file = args[++i];
      if (!file) {
        console.error('--file requires a path');
        process.exit(1);
      }
      input = fs.readFileSync(file, 'utf8');
    } else if (args[i] === '--out' || args[i] === '-o') {
      outPath = args[++i];
    } else if (args[i] === '--verbose' || args[i] === '-v') {
      verbose = true;
    } else if (args[i] === '--ids') {
      useIds = true;
    } else if (args[i] === '--scrambled' || args[i] === '-s') {
      useScrambled = true;
    } else if (args[i] === '--mapping') {
      mappingPath = args[++i] || 'pii-mapping.json';
    }
  }

  if (!input) {
    if (process.stdin.isTTY) {
      console.error('Usage: pii-mask [--file <path>] [--out <path>] [--verbose] [--ids] [--mapping [file]]');
      console.error('   --ids: substitute with [EMAIL_1], [PHONE_1], etc.');
      console.error('   --scrambled: substitute with scrambled hex IDs [E_a7f3b2], [P_9c2e1d], etc.');
      console.error('   --mapping: write ID->value to JSON file (default pii-mapping.json)');
      process.exit(1);
    }
    input = fs.readFileSync(0, 'utf8');
  }

  const result = useIds ? maskPiiWithIds(input) : useScrambled ? maskPiiWithScrambled(input) : maskPii(input);
  const maskedText = result.maskedText;
  const findings = result.findings || [];

  if ((useIds || useScrambled) && result.mapping && Object.keys(result.mapping).length && mappingPath) {
    fs.writeFileSync(mappingPath, JSON.stringify({ mapping: result.mapping, updated: new Date().toISOString() }, null, 2), 'utf8');
    if (verbose) console.error('Mapping written to', mappingPath);
  }

  if (outPath) {
    fs.writeFileSync(outPath, maskedText, 'utf8');
    if (verbose) {
      console.error('Written to', outPath);
      if (findings.length) console.error('Findings:', findings.length, findings.map(f => (f.id || f.name)).join(', '));
    }
  } else {
    process.stdout.write(maskedText);
    if (verbose && findings.length) {
      console.error('');
      console.error('PII findings:', findings.length, findings.map(f => (f.id ? `${f.id}=${f.sample}` : `${f.name} (${f.sample})`)).join('; '));
    }
  }
}

main();
