/**
 * PII detection and masking patterns.
 * Used by Cursor hooks, CLI, and VS Code extension.
 */
const crypto = require('crypto');

// Values we never treat as PII (false-positive reduction)
const ALLOWLIST = {
  emails: [
    /@example\.com$/i,
    /@test\.com$/i,
    /@example\.org$/i,
    /user@example\./i,
    /noreply@/i,
  ],
  phones: [],
  ssns: [
    /^123-45-6789$/,   // common placeholder
    /^000-00-0000$/,
  ],
  ips: [
    /^0\.0\.0\.0$/,
    /^127\.0\.0\.1$/,
    /^192\.168\./,
    /^10\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
  ],
};

function isAllowlisted(type, value) {
  const list = ALLOWLIST[type];
  if (!list || !list.length) return false;
  const normalized = String(value).trim();
  return list.some((re) => re.test(normalized));
}

// Order matters: more specific before generic. Credit card before phone (avoid phone matching card digits).
const PATTERNS = [
  // auth_token=Bearer ... (match full key=value before generic bearer)
  {
    id: 'api_key',
    name: 'API key / secret',
    regex: /(?:auth[_-]?token)\s*[:=]\s*(?:Bearer\s+)?[a-zA-Z0-9_\-\.]{16,}/gi,
    replacement: '[API_KEY_REDACTED]',
  },
  // secret_key="..." or secret_key='...' (quoted values can have /, +, = for base64)
  {
    id: 'api_key',
    name: 'API key / secret',
    regex: /(?:secret[_-]?key)\s*[:=]\s*["']([^"']{12,})["']/gi,
    replacement: '[API_KEY_REDACTED]',
  },
  // password=... (allow @#$! and 8+ chars)
  {
    id: 'api_key',
    name: 'API key / secret',
    regex: /(?:password)\s*[:=]\s*['"]?[a-zA-Z0-9_\-\.@!#$%^&*]{8,}['"]?/gi,
    replacement: '[API_KEY_REDACTED]',
  },
  // api_key=, apikey=, secret_key= (unquoted, 16+ alphanumeric)
  {
    id: 'api_key',
    name: 'API key / secret',
    regex: /(?:api[_-]?key|apikey|secret[_-]?key)\s*[:=]\s*['"]?[a-zA-Z0-9_\-\.]{16,}['"]?/gi,
    replacement: '[API_KEY_REDACTED]',
  },
  {
    id: 'bearer',
    name: 'Bearer token',
    regex: /Bearer\s+[a-zA-Z0-9_\-\.]+/gi,
    replacement: 'Bearer [REDACTED]',
  },
  // AWS key: AKIA + 12–20 alphanumeric (official is 16; allow variance)
  {
    id: 'aws_key',
    name: 'AWS access key',
    regex: /\b(AKIA[0-9A-Z]{12,20})\b/g,
    replacement: '[AWS_KEY_REDACTED]',
  },
  // Email addresses
  {
    id: 'email',
    name: 'Email address',
    regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[EMAIL_REDACTED]',
  },
  // Credit card (before phone so card digits aren't partially matched as phones)
  {
    id: 'credit_card',
    name: 'Credit card number',
    regex: /\b\d{4}[\s-]?\d{6}[\s-]?\d{5}\b|\b\d{4}[\s-]?\d{4}[\s-]?(?:\d{4}|X{3,4})[\s-]?\d{4}\b/g,
    replacement: '[CARD_REDACTED]',
  },
  // US/International phone numbers (various formats)
  {
    id: 'phone',
    name: 'Phone number',
    regex: /(?:\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}|(?:\+\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{2,4}[-.\s]?\d{2,4}[-.\s]?\d{2,4}/g,
    replacement: '[PHONE_REDACTED]',
  },
  // US SSN (XXX-XX-XXXX)
  {
    id: 'ssn',
    name: 'Social Security Number',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: '[SSN_REDACTED]',
  },
  // IPv4 addresses
  {
    id: 'ipv4',
    name: 'IPv4 address',
    regex: /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
    replacement: '[IP_REDACTED]',
  },
];

/**
 * Mask PII in text. Returns { maskedText, findings }.
 * Allowlisted values (e.g. *@example.com, 123-45-6789) are not masked.
 * @param {string} text
 * @returns {{ maskedText: string, findings: Array<{ type: string, name: string, sample: string }> }}
 */
function maskPii(text) {
  if (!text || typeof text !== 'string') {
    return { maskedText: text || '', findings: [] };
  }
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

/**
 * Check if text contains PII (without masking). Returns list of finding types.
 * @param {string} text
 * @returns {Array<{ type: string, name: string, sample: string }>}
 */
function detectPii(text) {
  const { findings } = maskPii(text);
  return findings;
}

/**
 * Substitute PII with stable IDs [TYPE_1], [TYPE_2], ... and return a mapping.
 * Use when you want the model to refer to "[EMAIL_1]" while keeping real values local.
 * @param {string} text
 * @param {{ mapping?: Record<string,string>, counters?: Record<string,number> }} options - Optional existing mapping and per-type counters (for multiple chunks).
 * @returns {{ maskedText: string, findings: Array<{ type: string, name: string, sample: string, id: string }>, mapping: Record<string,string> }}
 */
function maskPiiWithIds(text, options = {}) {
  const mapping = options.mapping || {};
  const counters = options.counters || {};

  if (!text || typeof text !== 'string') {
    return { maskedText: text || '', findings: [], mapping };
  }

  let maskedText = text;
  const findings = [];

  for (const p of PATTERNS) {
    const matches = text.match(p.regex);
    if (!matches) continue;

    const matchToId = {};
    for (const match of matches) {
      if (p.id === 'email' && isAllowlisted('emails', match)) continue;
      if (p.id === 'ssn' && isAllowlisted('ssns', match)) continue;
      if (p.id === 'ipv4' && isAllowlisted('ips', match)) continue;
      if (matchToId[match] != null) continue;

      const n = (counters[p.id] = (counters[p.id] || 0) + 1);
      const id = `[${p.id.toUpperCase()}_${n}]`;
      matchToId[match] = id;
      mapping[id] = match;
      findings.push({ type: p.id, name: p.name, sample: match.substring(0, 20) + (match.length > 20 ? '...' : ''), id });
    }

    maskedText = maskedText.replace(p.regex, (match) => {
      if (p.id === 'email' && isAllowlisted('emails', match)) return match;
      if (p.id === 'ssn' && isAllowlisted('ssns', match)) return match;
      if (p.id === 'ipv4' && isAllowlisted('ips', match)) return match;
      return matchToId[match] != null ? matchToId[match] : match;
    });
  }

  return { maskedText, findings, mapping };
}

const TYPE_PREFIX = { email: 'E', phone: 'P', ssn: 'S', credit_card: 'C', ipv4: 'I', aws_key: 'A', api_key: 'K', bearer: 'B' };

function scrambleId(typeId, value) {
  const prefix = TYPE_PREFIX[typeId] || typeId.slice(0, 1).toUpperCase();
  const hash = crypto.createHash('sha256').update(value).digest('hex').slice(0, 6);
  return `[${prefix}_${hash}]`;
}

/**
 * Substitute PII with scrambled hex IDs (e.g. [E_a7f3b2], [P_9c2e1d]).
 * Same value → same code everywhere. Less repetitive than REDACTED.
 * @param {string} text
 * @param {{ mapping?: Record<string,string> }} options - Optional mapping for lookup
 * @returns {{ maskedText: string, findings: Array, mapping: Record<string,string> }}
 */
function maskPiiWithScrambled(text, options = {}) {
  const mapping = options.mapping || {};

  if (!text || typeof text !== 'string') {
    return { maskedText: text || '', findings: [], mapping };
  }

  let maskedText = text;
  const findings = [];

  for (const p of PATTERNS) {
    const matches = text.match(p.regex);
    if (!matches) continue;

    const matchToCode = {};
    for (const match of matches) {
      if (p.id === 'email' && isAllowlisted('emails', match)) continue;
      if (p.id === 'ssn' && isAllowlisted('ssns', match)) continue;
      if (p.id === 'ipv4' && isAllowlisted('ips', match)) continue;
      if (matchToCode[match] != null) continue;

      const code = scrambleId(p.id, match);
      matchToCode[match] = code;
      mapping[code] = match;
      findings.push({ type: p.id, name: p.name, sample: match.substring(0, 20) + (match.length > 20 ? '...' : ''), id: code });
    }

    maskedText = maskedText.replace(p.regex, (match) => {
      if (p.id === 'email' && isAllowlisted('emails', match)) return match;
      if (p.id === 'ssn' && isAllowlisted('ssns', match)) return match;
      if (p.id === 'ipv4' && isAllowlisted('ips', match)) return match;
      return matchToCode[match] != null ? matchToCode[match] : match;
    });
  }

  return { maskedText, findings, mapping };
}

module.exports = { maskPii, maskPiiWithIds, maskPiiWithScrambled, detectPii, PATTERNS, ALLOWLIST };
