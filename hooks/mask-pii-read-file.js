#!/usr/bin/env node
/**
 * Cursor hook: beforeReadFile
 * Receives file_path and content. Masks PII (or substitutes with [TYPE_N] IDs when PII_MASKER_USE_IDS=1).
 * Optionally writes mapping to .cursor/pii-mapping.json when PII_MASKER_MAPPING_FILE=1.
 */
const fs = require('fs');
const path = require('path');
const { maskPii, maskPiiWithIds } = require('../src/pii-patterns.js');

const useIds = process.env.PII_MASKER_USE_IDS === '1' || process.env.PII_MASKER_USE_IDS === 'true';
const writeMapping = process.env.PII_MASKER_MAPPING_FILE === '1' || process.env.PII_MASKER_MAPPING_FILE === 'true';

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => resolve(data));
  });
}

function writeMappingFile(workspaceRoot, conversationId, mapping) {
  if (!workspaceRoot || !writeMapping || !Object.keys(mapping).length) return;
  const dir = path.join(workspaceRoot, '.cursor');
  const file = path.join(dir, 'pii-mapping.json');
  try {
    let existing = {};
    if (fs.existsSync(file)) {
      try {
        existing = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (_) { }
    }
    if (!existing.mappings) existing.mappings = {};
    existing.mappings[conversationId || 'default'] = {
      ...existing.mappings[conversationId || 'default'],
      ...mapping,
    };
    existing.updated = new Date().toISOString();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(existing, null, 2), 'utf8');
  } catch (e) {
    process.stderr.write('[pii-masker] Could not write mapping file: ' + e.message + '\n');
  }
}

async function main() {
  let input;
  try {
    const raw = await readStdin();
    input = JSON.parse(raw);
  } catch (e) {
    process.stderr.write('[pii-masker] beforeReadFile parse error: ' + e.message + '\n');
    process.stdout.write(JSON.stringify({ permission: 'allow' }) + '\n');
    process.exit(0);
  }

  const content = input.content;
  if (content == null || typeof content !== 'string') {
    process.stdout.write(JSON.stringify({ permission: 'allow' }) + '\n');
    process.exit(0);
  }

  let maskedText;
  if (useIds) {
    const result = maskPiiWithIds(content);
    maskedText = result.maskedText;
    const workspaceRoot = (input.workspace_roots && input.workspace_roots[0]) || process.cwd();
    writeMappingFile(workspaceRoot, input.conversation_id, result.mapping);
  } else {
    const result = maskPii(content);
    maskedText = result.maskedText;
  }

  const out = { permission: 'allow' };
  if (maskedText !== content) {
    out.content = maskedText;
    out.updated_content = maskedText;
  }

  process.stdout.write(JSON.stringify(out) + '\n');
  process.exit(0);
}

main().catch((e) => {
  process.stderr.write('[pii-masker] beforeReadFile error: ' + e.message + '\n');
  process.stdout.write(JSON.stringify({ permission: 'allow' }) + '\n');
  process.exit(0);
});
