# PII Masker

**Automatically mask personally identifiable information (PII) when you paste** — so emails, phone numbers, SSNs, and other sensitive data are not sent to AI chatbots or stored in plain text.

## What it does

- **Mask on paste (default: on)** – When you paste text, PII is replaced with placeholders like `[EMAIL_REDACTED]`, `[PHONE_REDACTED]` before the text is inserted.
- **Commands** – “Mask PII in selection” and “Mask PII in clipboard (paste masked)” for manual control.
- **Setting** – Turn automatic paste masking off in Settings → PII Masker → uncheck **Mask on paste**.

## What gets masked

Emails, phone numbers (US and international), Social Security Numbers, credit card–like numbers, IPv4 addresses, AWS keys, API keys/secrets, and Bearer tokens. Example and test values (e.g. `*@example.com`, `123-45-6789`) are not masked.

## Install

- **From Marketplace:** Extensions → search **PII Masker** → Install.
- **From .vsix:** Extensions → … → Install from VSIX → choose the `.vsix` file.

See [INSTALL.md](./INSTALL.md) for more options. See [PUBLISHING.md](./PUBLISHING.md) if you want to package or publish the extension.
