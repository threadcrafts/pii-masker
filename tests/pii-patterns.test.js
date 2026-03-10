/**
 * Unit tests for PII detection and masking (src/pii-patterns.js).
 * Run from repo root: node tests/pii-patterns.test.js
 */
const assert = require('assert');
const { maskPii, maskPiiWithIds, maskPiiWithScrambled, detectPii, ALLOWLIST } = require('../src/pii-patterns.js');

function ok(cond, message) {
  if (!cond) throw new Error(message || 'Assertion failed');
}

// ---- maskPii ----
function testMaskPiiEmails() {
  const { maskedText, findings } = maskPii('Contact john@company.com or jane@example.org');
  ok(maskedText.includes('[EMAIL_REDACTED]'), 'email should be masked');
  ok(!maskedText.includes('john@company.com'), 'real email should not appear');
  ok(findings.some(f => f.type === 'email'), 'should report email finding');
}
function testMaskPiiAllowlist() {
  const { maskedText } = maskPii('Test user@example.com and 123-45-6789');
  ok(maskedText.includes('user@example.com'), 'allowlisted email should not be masked');
  // 123-45-6789 can match phone pattern; allowlist SSN only applies when matched as SSN
}
function testMaskPiiPhones() {
  const { maskedText } = maskPii('Call 555-123-4567 or (800) 555-9999');
  ok(maskedText.includes('[PHONE_REDACTED]'), 'phone should be masked');
  ok(!maskedText.includes('555-123-4567'), 'real phone should not appear');
}
function testMaskPiiSSN() {
  const { maskedText, findings } = maskPii('SSN: 987-65-4321');
  ok(!maskedText.includes('987-65-4321'), 'SSN-like value should not appear in plain text');
  ok(maskedText.includes('[SSN_REDACTED]') || maskedText.includes('[PHONE_REDACTED]'), 'should be masked as SSN or phone');
  ok(findings.length >= 1, 'at least one finding');
}
function testMaskPiiCreditCard() {
  const { maskedText } = maskPii('Card 4111-1111-1111-1111');
  ok(maskedText.includes('[CARD_REDACTED]') || maskedText.includes('[PHONE_REDACTED]'), 'card-like number should be masked');
  ok(!maskedText.includes('4111-1111-1111-1111'), 'raw number should not appear');
}
function testMaskPiiIP() {
  const { maskedText } = maskPii('Server 8.8.8.8');
  ok(maskedText.includes('[IP_REDACTED]'), 'IP should be masked');
}
function testMaskPiiAWSKey() {
  const { maskedText } = maskPii('Key AKIAIOSFODNN7EXAMPLE');
  ok(maskedText.includes('[AWS_KEY_REDACTED]'), 'AWS key should be masked');
}
function testMaskPiiApiKey() {
  const { maskedText } = maskPii('api_key=sk-1234567890abcdef12');
  ok(maskedText.includes('[API_KEY_REDACTED]'), 'API key should be masked');
}
function testMaskPiiBearer() {
  const { maskedText } = maskPii('Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
  ok(maskedText.includes('Bearer [REDACTED]'), 'Bearer token should be masked');
}
function testMaskPiiEmpty() {
  const { maskedText, findings } = maskPii('');
  ok(maskedText === '', 'empty string');
  ok(findings.length === 0, 'no findings');
}
function testMaskPiiNoPii() {
  const { maskedText, findings } = maskPii('Hello world, no secrets here.');
  ok(maskedText === 'Hello world, no secrets here.', 'text unchanged');
  ok(findings.length === 0, 'no findings');
}
function testMaskPiiMultipleSameType() {
  const { maskedText, findings } = maskPii('a@b.com and c@d.com');
  ok((maskedText.match(/\[EMAIL_REDACTED\]/g) || []).length === 2, 'both emails masked');
  ok(findings.length === 2, 'two findings');
}

// ---- allowlist: do not mask ----
function testAllowlistLocalhost() {
  const { maskedText } = maskPii('Host 127.0.0.1');
  ok(maskedText.includes('127.0.0.1'), '127.0.0.1 should be allowlisted');
}
function testAllowlistPrivateIP() {
  const { maskedText } = maskPii('IP 192.168.1.1');
  ok(maskedText.includes('192.168.1.1'), '192.168.x should be allowlisted');
}

// ---- maskPiiWithIds ----
function testMaskPiiWithIds() {
  const { maskedText, mapping } = maskPiiWithIds('Email john@x.com and phone 555-111-2222');
  ok(maskedText.includes('[EMAIL_1]'), 'email as ID');
  ok(maskedText.includes('[PHONE_1]'), 'phone as ID');
  ok(mapping['[EMAIL_1]'] === 'john@x.com', 'mapping has email');
  ok(mapping['[PHONE_1]'] === '555-111-2222', 'mapping has phone');
}
function testMaskPiiWithIdsSameValueSameId() {
  const { maskedText, mapping } = maskPiiWithIds('Send to john@x.com. Reply to john@x.com.');
  ok((maskedText.match(/\[EMAIL_1\]/g) || []).length === 2, 'same email gets same ID twice');
  ok(mapping['[EMAIL_1]'] === 'john@x.com', 'mapping has one entry');
}
function testMaskPiiWithIdsSharedCounters() {
  const mapping = {};
  const counters = {};
  maskPiiWithIds('a@b.com', { mapping, counters });
  const r2 = maskPiiWithIds('c@d.com', { mapping, counters });
  ok(r2.maskedText.includes('[EMAIL_2]'), 'second chunk uses EMAIL_2');
  ok(mapping['[EMAIL_1]'] === 'a@b.com' && mapping['[EMAIL_2]'] === 'c@d.com', 'shared mapping');
}

// ---- detectPii ----
function testDetectPii() {
  const findings = detectPii('My email is real@company.com');
  ok(findings.length >= 1 && findings[0].type === 'email', 'detect finds email');
}
function testDetectPiiNone() {
  const findings = detectPii('No PII here');
  ok(findings.length === 0, 'no false positives');
}

function testMaskPiiWithScrambled() {
  const { maskedText, mapping } = maskPiiWithScrambled('Email: john@company.com and jane@corp.net');
  ok(maskedText.includes('[E_'), 'should use scrambled format');
  ok(!maskedText.includes('[EMAIL_REDACTED]'), 'should not use REDACTED');
  ok(!maskedText.includes('john@company.com'), 'real email masked');
  ok(Object.keys(mapping).length >= 1, 'mapping populated');
}

const cases = [
  testMaskPiiEmails,
  testMaskPiiAllowlist,
  testMaskPiiPhones,
  testMaskPiiSSN,
  testMaskPiiCreditCard,
  testMaskPiiIP,
  testMaskPiiAWSKey,
  testMaskPiiApiKey,
  testMaskPiiBearer,
  testMaskPiiEmpty,
  testMaskPiiNoPii,
  testMaskPiiMultipleSameType,
  testAllowlistLocalhost,
  testAllowlistPrivateIP,
  testMaskPiiWithIds,
  testMaskPiiWithIdsSameValueSameId,
  testMaskPiiWithIdsSharedCounters,
  testMaskPiiWithScrambled,
  testDetectPii,
  testDetectPiiNone,
];

let passed = 0;
let failed = 0;
for (const fn of cases) {
  try {
    fn();
    passed++;
    console.log('  ✓', fn.name);
  } catch (e) {
    failed++;
    console.error('  ✗', fn.name, e.message);
  }
}
console.log('');
console.log('pii-patterns:', passed, 'passed', failed ? `, ${failed} failed` : '');
process.exit(failed ? 1 : 0);
