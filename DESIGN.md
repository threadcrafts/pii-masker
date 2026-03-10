# PII Masker: Critical Design Notes

## What we're solving (and what we're not)

**Goal:** Reduce the chance that real PII (emails, phones, SSNs, keys) is sent to an AI chatbot when the user didn’t mean to.

**Out of scope (by design):**
- User who **intentionally** pastes PII can bypass by disabling the hook or using another client.
- We don’t protect PII already in model training or in the model’s replies.
- We don’t replace organizational controls (DLP, proxy masking, server-side redaction).

So this is a **client-side, best-effort** aid—not a full governance layer.

---

## Limitations of the current approach

### 1. Block-only on prompt (Cursor)

- **beforeSubmitPrompt** can only **deny**; Cursor doesn’t (as of today) accept a `modified_prompt` to send instead.
- So the user is blocked and must manually remove PII or use “Mask PII” elsewhere and resend. That’s friction and can feel brittle.
- **Better if:** Cursor supported “replace prompt with this text” in the hook response. Until then, we document the limitation and offer a **warn-only** mode so power users aren’t hard-blocked when they’re sure it’s safe (e.g. example data).

### 2. File-content masking may be ignored

- **beforeReadFile** returns `content` / `updated_content`, but it’s unclear whether Cursor actually uses that to replace what’s sent to the model. Some reports say this hook doesn’t behave as expected in the agent.
- **Implication:** We might be “masking” in our response while the unmasked content is still sent. Don’t rely on this as the only control for file contents.
- **Safer posture:** Treat beforeReadFile as “best effort.” For high-sensitivity files, consider **denying** read when PII is detected (optional strict mode), or exclude those paths from context via rules.

### 3. Regex-only detection

- **Pros:** No network, no ML deps, fast, deterministic, easy to audit.
- **Cons:** False positives (e.g. `user@example.com`, `123-45-6789` in docs), false negatives (unusual formats, non-English names/addresses).
- **Better options for higher accuracy:**
  - **Allowlist:** Skip masking for known non-PII (e.g. `example.com`, test SSNs). We add a small allowlist to cut obvious false positives.
  - **NER / Presidio:** For orgs that need it, a second pass with Presidio (or similar) could run in CI or a sidecar; hooks stay simple and dependency-free.
  - **Configurable patterns:** Let users disable specific pattern types or add project-specific allowlists (future).

### 4. Where the control lives

- Today: **Client-only** (hooks + extension + CLI). Good for “don’t send from this machine.”
- **Better for enterprises:** Mask at a **proxy or API gateway** so every client (IDE, web, mobile) is covered and policy is centralized. This repo stays useful for personal/dev use and environments where you can’t control the server.

### 5. Threat model clarity

- We help with **accidental** exposure (paste, attached file). We don’t protect against determined exfiltration or misconfigured backends.
- Documenting this in the README sets the right expectations.

---

## Improvements we’re applying

1. **Allowlist** – Don’t treat obvious placeholders as PII (e.g. `*@example.com`, `123-45-6789`, `0.0.0.0`).
2. **Warn-only mode** – Env `PII_MASKER_WARN_ONLY=1`: allow the prompt through, still return `modified_prompt` for when Cursor supports it, and optionally log findings so the user is informed without being blocked.
3. **Documentation** – README “Limitations” and this DESIGN.md so the design and tradeoffs are explicit.

---

## Alternative / future directions

| Direction | Pros | Cons |
|----------|------|------|
| **Server-side / proxy masking** | One policy, all clients | Requires infra control; not in this repo’s scope |
| **Presidio or NER in CI** | Better accuracy, fewer false positives | Heavier deps, slower; better as optional second layer |
| **“Preview masked” in extension** | User sees diff before sending | More UI; Cursor chat doesn’t expose a pre-send hook we can inject into |
| **Strict beforeReadFile (deny if PII)** | No risk of unmasked file content sent | User can’t send that file at all; may be too strict for many |
| **Config file (e.g. .cursor/pii-masker.json)** | Per-repo policy, enable/disable patterns | More surface area; start with env and add if needed |

Thinking through these makes the current design a conscious tradeoff: **simple, client-side, low-friction where possible**, with clear limits and a path to “warn only” and allowlisting so it stays practical.
