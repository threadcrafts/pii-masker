# PII Masker – Cursor hooks (project-level)

These hooks run when this project is opened in Cursor:

- **beforeSubmitPrompt** – Blocks sending the prompt to the AI if it contains PII, and asks you to remove or mask it.
- **beforeReadFile** – Masks PII in file contents before they are sent as context to the AI (if Cursor supports returning modified content).

To use these hooks **globally** in Cursor (any project), copy the hook scripts and config to your user Cursor directory:

```bash
# From the pii-masker directory (use your actual path to pii-masker)
PII_MASKER=/path/to/pii-masker
mkdir -p ~/.cursor/hooks
cp "$PII_MASKER/hooks/mask-pii-prompt.js" ~/.cursor/hooks/
cp "$PII_MASKER/hooks/mask-pii-read-file.js" ~/.cursor/hooks/
# Use absolute path in hooks so it works from any project
echo '{ "version": 1, "hooks": { "beforeSubmitPrompt": [{ "command": "node '"$PII_MASKER"'/hooks/mask-pii-prompt.js", "timeout": 10 }], "beforeReadFile": [{ "command": "node '"$PII_MASKER"'/hooks/mask-pii-read-file.js", "timeout": 10 }] } }' > ~/.cursor/hooks.json
```

Or merge the `hooks` section into your existing `~/.cursor/hooks.json`.
