/**
 * Integration tests for Cursor hooks (stdin JSON → stdout JSON).
 * Run from repo root: node tests/hooks.test.js
 */
const { spawn } = require('child_process');
const path = require('path');

const hooksDir = path.join(__dirname, '..', 'hooks');
const rootDir = path.join(__dirname, '..');

function runHook(hookName, input) {
  const script = hookName === 'prompt' ? 'mask-pii-prompt.js' : 'mask-pii-read-file.js';
  const env = { ...process.env };
  delete env.PII_MASKER_SCRAMBLED;
  delete env.PII_MASKER_USE_IDS;
  delete env.PII_MASKER_ASK_ON_PII;
  return new Promise((resolve, reject) => {
    const proc = spawn('node', [path.join(hooksDir, script)], {
      cwd: rootDir,
      env,
    });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => { stdout += d; });
    proc.stderr.on('data', (d) => { stderr += d; });
    proc.on('close', (code) => {
      try {
        const out = JSON.parse(stdout.trim());
        resolve({ code, out, stderr });
      } catch (e) {
        reject(new Error(`Invalid JSON: ${stdout.trim().slice(0, 200)} - ${e.message}`));
      }
    });
    proc.stdin.write(JSON.stringify(input));
    proc.stdin.end();
  });
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

async function testBeforeSubmitPromptNoPii() {
  const { out } = await runHook('prompt', { prompt: 'Hello world', hook_event_name: 'beforeSubmitPrompt' });
  ok(out.continue === true && out.permission === 'allow', 'no PII → allow');
}
async function testBeforeSubmitPromptWithPii() {
  const { out } = await runHook('prompt', { prompt: 'Email me at real@company.com', hook_event_name: 'beforeSubmitPrompt' });
  ok(out.permission === 'deny' && out.user_message, 'PII → deny and message');
  ok(out.modified_prompt && !out.modified_prompt.includes('real@company.com'), 'modified_prompt has masked text');
}
async function testBeforeSubmitPromptAskOnPii() {
  const env = { ...process.env, PII_MASKER_ASK_ON_PII: '1' };
  delete env.PII_MASKER_SCRAMBLED;
  const proc = spawn('node', [path.join(hooksDir, 'mask-pii-prompt.js')], {
    cwd: rootDir,
    env,
  });
  let stdout = '';
  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stdin.write(JSON.stringify({
    prompt: 'Email real@company.com',
    attachments: [],
    hook_event_name: 'beforeSubmitPrompt',
  }));
  proc.stdin.end();
  await new Promise((r) => proc.on('close', r));
  const out = JSON.parse(stdout.trim());
  ok(out.permission === 'deny', 'ask-on-PII → deny (Cursor may not enforce ask for beforeSubmitPrompt)');
  ok(out.user_message && out.user_message.includes('Blocked'), 'user_message mentions Blocked');
}

async function testBeforeSubmitPromptWarnOnly() {
  const env = { ...process.env, PII_MASKER_WARN_ONLY: '1' };
  delete env.PII_MASKER_SCRAMBLED;
  const proc = spawn('node', [path.join(hooksDir, 'mask-pii-prompt.js')], {
    cwd: rootDir,
    env,
  });
  let stdout = '';
  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stdin.write(JSON.stringify({ prompt: 'Email real@company.com', hook_event_name: 'beforeSubmitPrompt' }));
  proc.stdin.end();
  await new Promise((r) => proc.on('close', r));
  const out = JSON.parse(stdout.trim());
  ok(out.continue === true && out.permission === 'allow', 'warn-only → allow');
  ok(out.modified_prompt && out.modified_prompt.includes('[EMAIL_REDACTED]'), 'modified_prompt provided');
}
async function testBeforeReadFile() {
  const { out } = await runHook('readfile', {
    content: 'config: api_key=sk-1234567890abcdef',
    file_path: 'config.txt',
    hook_event_name: 'beforeReadFile',
  });
  ok(out.permission === 'allow', 'allow read');
  ok(out.content && out.content.includes('[API_KEY_REDACTED]'), 'content redacted');
}
async function testBeforeReadFileNoPii() {
  const { out } = await runHook('readfile', {
    content: 'just plain text',
    file_path: 'readme.txt',
    hook_event_name: 'beforeReadFile',
  });
  ok(out.permission === 'allow', 'allow');
}

async function testBeforeSubmitPromptAttachmentFilePathOnly() {
  const env = { ...process.env, PII_MASKER_ASK_ON_PII: '1' };
  delete env.PII_MASKER_SCRAMBLED;
  const proc = spawn('node', [path.join(hooksDir, 'mask-pii-prompt.js')], {
    cwd: rootDir,
    env,
  });
  let stdout = '';
  let stderr = '';
  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stderr.on('data', (d) => { stderr += d; });
  proc.stdin.write(JSON.stringify({
    prompt: 'Tell me about this file',
    attachments: [{ type: 'file', file_path: 'testfile.md' }],
    workspace_roots: [rootDir],
    hook_event_name: 'beforeSubmitPrompt',
  }));
  proc.stdin.end();
  await new Promise((r) => proc.on('close', r));
  const out = JSON.parse(stdout.trim());
  ok(out.permission === 'deny', 'PII in attachment (file_path only) → deny');
  ok(out.user_message && out.user_message.includes('Masked copies created'), 'masked file created');
}

async function testBeforeSubmitPromptAtMention() {
  const env = { ...process.env, PII_MASKER_ASK_ON_PII: '1' };
  delete env.PII_MASKER_SCRAMBLED;
  const proc = spawn('node', [path.join(hooksDir, 'mask-pii-prompt.js')], {
    cwd: rootDir,
    env,
  });
  let stdout = '';
  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stdin.write(JSON.stringify({
    prompt: '@pii-masker/testfile.md tell me about this file',
    attachments: [],
    workspace_roots: [path.join(rootDir, '..')],
    hook_event_name: 'beforeSubmitPrompt',
  }));
  proc.stdin.end();
  await new Promise((r) => proc.on('close', r));
  const out = JSON.parse(stdout.trim());
  ok(out.permission === 'deny', 'PII in @-mentioned file → deny');
  ok(out.user_message && out.user_message.includes('Masked copies created'), 'masked file created for @-mention');
}

async function testBeforeSubmitPromptAtMentionWithSpaceInFilename() {
  const env = { ...process.env, PII_MASKER_ASK_ON_PII: '1' };
  delete env.PII_MASKER_SCRAMBLED;
  const proc = spawn('node', [path.join(hooksDir, 'mask-pii-prompt.js')], {
    cwd: rootDir,
    env,
  });
  let stdout = '';
  proc.stdout.on('data', (d) => { stdout += d; });
  proc.stdin.write(JSON.stringify({
    prompt: '@pii-masker/testfile copy.md tell me about this file',
    attachments: [],
    workspace_roots: [path.join(rootDir, '..')],
    hook_event_name: 'beforeSubmitPrompt',
  }));
  proc.stdin.end();
  await new Promise((r) => proc.on('close', r));
  const out = JSON.parse(stdout.trim());
  ok(out.permission === 'deny', 'PII in @-mentioned file with space in name → deny');
  ok(out.user_message && out.user_message.includes('testfile copy'), 'message mentions correct filename');
}

const cases = [
  testBeforeSubmitPromptNoPii,
  testBeforeSubmitPromptWithPii,
  testBeforeSubmitPromptAskOnPii,
  testBeforeSubmitPromptWarnOnly,
  testBeforeSubmitPromptAttachmentFilePathOnly,
  testBeforeSubmitPromptAtMention,
  testBeforeSubmitPromptAtMentionWithSpaceInFilename,
  testBeforeReadFile,
  testBeforeReadFileNoPii,
];

(async () => {
  let passed = 0;
  let failed = 0;
  for (const fn of cases) {
    try {
      await fn();
      passed++;
      console.log('  ✓', fn.name);
    } catch (e) {
      failed++;
      console.error('  ✗', fn.name, e.message);
    }
  }
  console.log('');
  console.log('hooks:', passed, 'passed', failed ? `, ${failed} failed` : '');
  process.exit(failed ? 1 : 0);
})();
