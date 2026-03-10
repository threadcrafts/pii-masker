# PII Masker tests

- **`pii-patterns.test.js`** – Unit tests for `maskPii`, `maskPiiWithIds`, `detectPii`, and allowlist behavior (emails, phones, SSN, cards, IPs, API keys, Bearer, AWS keys; allowlisted values; ID substitution and shared mapping).
- **`hooks.test.js`** – Integration tests for the Cursor hooks: `beforeSubmitPrompt` (no PII → allow, PII → deny, warn-only → allow + modified_prompt) and `beforeReadFile` (content redaction).

**Run all:** from repo root, `npm test` or `node tests/run.js`.

**Run individually:** `node tests/pii-patterns.test.js`, `node tests/hooks.test.js`.

**Proof of concept:** `npm run demo` or `node demo/proof-of-concept.js` to see before/after masking on sample strings and a quick CLI check.
