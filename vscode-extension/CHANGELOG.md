# Changelog

All notable changes to the PII Masker extension are documented here.

## [1.0.0] - 2025-03-08

### Added

- **Automatic mask on paste** – When enabled (default), pasted text is automatically scanned and PII is replaced before insertion (emails, phones, SSNs, etc.).
- **Mask PII in selection** – Command to replace the current selection with masked text.
- **Mask PII in clipboard (paste masked)** – Command to replace clipboard content with masked text so the next paste is safe.
- **Setting `piiMasker.maskOnPaste`** – Turn automatic paste masking on or off (default: on).
- Detection and masking for: emails, phone numbers, SSNs, credit card–like numbers, IPv4, AWS keys, API keys/secrets, Bearer tokens.
- Allowlist so example/test values (e.g. `*@example.com`, `123-45-6789`) are not masked.
