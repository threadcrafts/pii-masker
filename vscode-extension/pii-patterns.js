/**
 * Bundled copy of PII patterns for the VS Code extension (self-contained when installed).
 * Source: ../src/pii-patterns.js (keep in sync for allowlist + warn-only behavior in hooks).
 */
const ALLOWLIST = {
  emails: [/@example\.com$/i, /@test\.com$/i, /@example\.org$/i, /user@example\./i, /noreply@/i],
  ssns: [/^123-45-6789$/, /^000-00-0000$/],
  ips: [/^0\.0\.0\.0$/, /^127\.0\.0\.1$/, /^192\.168\./, /^10\./, /^172\.(1[6-9]|2\d|3[01])\./],
};
function isAllowlisted(type, value) {
  const list = ALLOWLIST[type];
  if (!list || !list.length) return false;
  return list.some((re) => re.test(String(value).trim()));
}
const PATTERNS = [
  { id: 'api_key', name: 'API key / secret', regex: /(?:api[_-]?key|apikey|secret[_-]?key|auth[_-]?token|password)\s*[:=]\s*['"]?[a-zA-Z0-9_\-\.]{16,}['"]?/gi, replacement: '[API_KEY_REDACTED]' },
  { id: 'bearer', name: 'Bearer token', regex: /Bearer\s+[a-zA-Z0-9_\-\.]+/gi, replacement: 'Bearer [REDACTED]' },
  { id: 'aws_key', name: 'AWS access key', regex: /\b(AKIA[0-9A-Z]{16})\b/g, replacement: '[AWS_KEY_REDACTED]' },
  { id: 'email', name: 'Email address', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[EMAIL_REDACTED]' },
  { id: 'phone', name: 'Phone number', regex: /(?:\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}|(?:\+\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{2,4}[-.\s]?\d{2,4}[-.\s]?\d{2,4}/g, replacement: '[PHONE_REDACTED]' },
  { id: 'ssn', name: 'Social Security Number', regex: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[SSN_REDACTED]' },
  { id: 'credit_card', name: 'Credit card number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[CARD_REDACTED]' },
  { id: 'ipv4', name: 'IPv4 address', regex: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g, replacement: '[IP_REDACTED]' },
];
function maskPii(text) {
  if (!text || typeof text !== 'string') return { maskedText: text || '', findings: [] };
  let maskedText = text;
  const findings = [];
  const seen = new Set();
  for (const p of PATTERNS) {
    const matches = text.match(p.regex);
    if (matches) {
      for (const m of matches) {
        const key = `${p.id}:${m}`;
        if (seen.has(key)) continue;
        if (p.id === 'email' && isAllowlisted('emails', m)) continue;
        if (p.id === 'ssn' && isAllowlisted('ssns', m)) continue;
        if (p.id === 'ipv4' && isAllowlisted('ips', m)) continue;
        seen.add(key);
        findings.push({ type: p.id, name: p.name, sample: m.substring(0, 20) + (m.length > 20 ? '...' : '') });
      }
      maskedText = maskedText.replace(p.regex, (match) => {
        if (p.id === 'email' && isAllowlisted('emails', match)) return match;
        if (p.id === 'ssn' && isAllowlisted('ssns', match)) return match;
        if (p.id === 'ipv4' && isAllowlisted('ips', match)) return match;
        return p.replacement;
      });
    }
  }
  return { maskedText, findings };
}
module.exports = { maskPii, PATTERNS };
