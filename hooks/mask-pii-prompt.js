#!/usr/bin/env node
/**
 * Cursor hook: beforeSubmitPrompt
 * - Checks prompt and attached files for PII.
 * - PII_MASKER_ASK_ON_PII=1: When PII detected, creates masked copies of attached files,
 *   shows Approve/Deny. Approve = send anyway. Deny = cancel; user attaches masked files and retries.
 * - PII_MASKER_WARN_ONLY=1: Allow through (warn only).
 * - Default: Block with deny.
 */
const fs = require('fs');
const path = require('path');
const { maskPii, maskPiiWithIds, maskPiiWithScrambled, detectPii } = require('../src/pii-patterns.js');

const warnOnly = process.env.PII_MASKER_WARN_ONLY === '1' || process.env.PII_MASKER_WARN_ONLY === 'true';
const useIds = process.env.PII_MASKER_USE_IDS === '1' || process.env.PII_MASKER_USE_IDS === 'true';
const useScrambled = process.env.PII_MASKER_SCRAMBLED === '1' || process.env.PII_MASKER_SCRAMBLED === 'true';
const askOnPii = process.env.PII_MASKER_ASK_ON_PII === '1' || process.env.PII_MASKER_ASK_ON_PII === 'true';
const writeMapping = process.env.PII_MASKER_MAPPING_FILE === '1' || process.env.PII_MASKER_MAPPING_FILE === 'true';
const debug = process.env.PII_MASKER_DEBUG === '1' || process.env.PII_MASKER_DEBUG === 'true';

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => resolve(data));
  });
}

function readAttachmentContent(workspaceRoots, att) {
  const filePath = att.file_path || att.path;
  if (!filePath || typeof filePath !== 'string') return null;
  const roots = workspaceRoots && workspaceRoots.length ? workspaceRoots : [process.cwd()];
  for (const root of roots) {
    const full = path.isAbsolute(filePath) ? filePath : path.join(root, filePath);
    try {
      if (fs.existsSync(full)) {
        return { content: fs.readFileSync(full, 'utf8'), path: filePath, fullPath: full, root };
      }
    } catch (_) { }
  }
  return null;
}

/** Extract @-mentioned file paths from prompt (e.g. @pii-masker/testfile.md or @pii-masker/testfile copy.md). */
function extractAtMentionPaths(prompt, workspaceRoots) {
  const resolved = [];
  const re = /@([^\s@]+)/g;
  let m;
  while ((m = re.exec(prompt)) !== null) {
    let ref = m[1];
    if (!ref || /^(Docs|Past Chats|Web|GitHub|Cursor)/i.test(ref)) continue;
    const rest = prompt.slice(m.index + m[0].length);
    const segments = rest.split(/\s+/).filter(Boolean);
    for (let i = 0; i <= Math.min(segments.length, 4); i++) {
      const candidate = i === 0 ? ref : ref + ' ' + segments.slice(0, i).join(' ');
      const found = readAttachmentContent(workspaceRoots, { file_path: candidate });
      if (found) {
        resolved.push(candidate);
        break;
      }
    }
  }
  return [...new Set(resolved)];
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
    process.stderr.write('[pii-masker] Could not write mapping: ' + e.message + '\n');
  }
}

async function main() {
  let input;
  try {
    const raw = await readStdin();
    input = JSON.parse(raw);
  } catch (e) {
    process.stderr.write('[pii-masker] Failed to parse stdin: ' + e.message + '\n');
    process.stdout.write(JSON.stringify({ continue: true, permission: 'allow' }) + '\n');
    process.exit(0);
  }

  const prompt = input.prompt || '';
  const attachments = input.attachments || [];
  const workspaceRoots = input.workspace_roots || [];

  if (debug) {
    try {
      const logDir = path.join(workspaceRoots[0] || process.cwd(), '.cursor');
      if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });
      const logPath = path.join(logDir, 'pii-masker-debug.jsonl');
      const entry = {
        ts: new Date().toISOString(),
        prompt_len: prompt.length,
        prompt_preview: prompt.slice(0, 200),
        attachments: attachments.map((a) => ({ type: a.type, file_path: a.file_path || a.path, has_content: !!(a.content || a.text) })),
        workspace_roots: workspaceRoots,
      };
      fs.appendFileSync(logPath, JSON.stringify(entry) + '\n', 'utf8');
    } catch (e) {
      process.stderr.write('[pii-masker] Debug log failed: ' + e.message + '\n');
    }
  }

  const allText = [prompt];
  for (const att of attachments) {
    if (att.content) allText.push(att.content);
    else if (att.text) allText.push(att.text);
    else if (att.file_path || att.path) {
      const read = readAttachmentContent(workspaceRoots, att);
      if (read) allText.push(read.content);
    }
  }
  const atMentions = extractAtMentionPaths(prompt, workspaceRoots);
  for (const ref of atMentions) {
    const read = readAttachmentContent(workspaceRoots, { file_path: ref });
    if (read) allText.push(read.content);
  }
  const combined = allText.join('\n');
  const findings = detectPii(combined);

  if (debug) {
    try {
      const logDir = path.join(workspaceRoots[0] || process.cwd(), '.cursor');
      const logPath = path.join(logDir, 'pii-masker-debug.jsonl');
      const outcome = { findings: findings.length, types: [...new Set(findings.map((f) => f.name))], combined_len: combined.length };
      fs.appendFileSync(logPath, JSON.stringify({ ts: new Date().toISOString(), outcome }) + '\n', 'utf8');
    } catch (_) { }
  }

  if (findings.length === 0) {
    process.stdout.write(JSON.stringify({ continue: true, permission: 'allow' }) + '\n');
    process.exit(0);
  }

  const types = [...new Set(findings.map((f) => f.name))];
  const userMessage = [
    'PII detected in your message. Please remove or mask before sending to the chatbot.',
    'Found: ' + types.join(', ') + '.',
    'You can use the "Mask PII" command (if installed) or paste masked text.',
  ].join(' ');

  const { maskedText } = useScrambled ? maskPiiWithScrambled(prompt) : (useIds ? maskPiiWithIds(prompt) : maskPii(prompt));

  if (warnOnly) {
    const out = {
      continue: true,
      permission: 'allow',
      modified_prompt: maskedText !== prompt ? maskedText : undefined,
      user_message: '[PII Masker] ' + types.join(', ') + ' detected (warn-only mode).',
    };
    process.stdout.write(JSON.stringify(out) + '\n');
    process.exit(0);
  }

  if (askOnPii) {
    const created = [];
    const allMappings = {};
    const root = workspaceRoots[0] || process.cwd();

    function maskAndWriteFile(content, filePath, root) {
      if (!content || detectPii(content).length === 0) return;
      let masked, mapping = {};
      if (useIds) {
        const result = maskPiiWithIds(content);
        masked = result.maskedText;
        mapping = result.mapping || {};
      } else if (useScrambled) {
        const result = maskPiiWithScrambled(content);
        masked = result.maskedText;
        mapping = result.mapping || {};
      } else {
        masked = maskPii(content).maskedText;
      }
      let outPath;
      if (filePath) {
        const parsed = path.parse(filePath);
        outPath = path.join(parsed.dir, `${parsed.name}.pii-masked${parsed.ext}`);
      } else {
        const dir = path.join(root, '.cursor');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        outPath = path.join(dir, `pii-masked-${(input.generation_id || Date.now())}-${created.length}.txt`);
      }
      try {
        fs.writeFileSync(outPath, masked, 'utf8');
        created.push(path.relative(root, outPath) || path.basename(outPath));
        if (Object.keys(mapping).length) Object.assign(allMappings, mapping);
      } catch (_) { }
    }

    for (let i = 0; i < attachments.length; i++) {
      const att = attachments[i];
      let content = att.content || att.text;
      let filePath = att.file_path || att.path;
      if (!content && filePath) {
        const read = readAttachmentContent(workspaceRoots, att);
        if (read) {
          content = read.content;
          filePath = read.fullPath;
        }
      }
      maskAndWriteFile(content, filePath, root);
    }
    for (const ref of atMentions) {
      const read = readAttachmentContent(workspaceRoots, { file_path: ref });
      if (read && detectPii(read.content).length > 0) {
        maskAndWriteFile(read.content, read.fullPath, root);
      }
    }
    if (Object.keys(allMappings).length) writeMappingFile(root, input.conversation_id || input.generation_id, allMappings);
    const parts = [
      'PII Masker: Personal data detected (emails, phones, SSN, etc.).',
    ];
    if (created.length > 0) {
      parts.push(`Blocked. Masked copies created: ${created.join(', ')}. Use @${created[0]} (or the other masked files) instead and resend.`);
    } else {
      parts.push('Blocked. Edit your message to remove PII before sending.');
    }
    const out = {
      continue: false,
      permission: 'deny',
      user_message: parts.join(' '),
      agent_message: 'The prompt was blocked by the PII masker because it contained personally identifiable information. Use the masked file copies created, or edit to remove PII.',
    };
    process.stdout.write(JSON.stringify(out) + '\n');
    process.exit(0);
  }

  const out = {
    continue: false,
    permission: 'deny',
    user_message: userMessage,
    agent_message: 'The user\'s message was blocked by the PII masker hook because it contained personally identifiable information. Ask the user to remove PII or use a masked version.',
  };
  if (maskedText !== prompt) out.modified_prompt = maskedText;
  process.stdout.write(JSON.stringify(out) + '\n');
  process.exit(0);
}

main().catch((e) => {
  process.stderr.write('[pii-masker] ' + e.message + '\n');
  process.stdout.write(JSON.stringify({ continue: true, permission: 'allow' }) + '\n');
  process.exit(0);
});
