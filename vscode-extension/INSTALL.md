# How to Install PII Masker

PII Masker runs in **VS Code**, **Cursor**, and other editors that support VS Code extensions. After installation, **pasted text is masked automatically by default** so PII is not sent to AI chatbots.

---

## Option A: Install from the VS Code Marketplace (when published)

1. Open **VS Code** or **Cursor**.
2. Open the **Extensions** view: `Ctrl+Shift+X` (Windows/Linux) or `Cmd+Shift+X` (macOS), or click the Extensions icon in the sidebar.
3. Search for **PII Masker**.
4. Click **Install**.
5. Reload the window if prompted.

**Automatic masking** is on by default: when you paste text into an **editor** (file or untitled), PII is replaced with placeholders like `[EMAIL_REDACTED]` before it is inserted. In some chat/composer UIs (e.g. Cursor’s chat), paste may not use the same API — use **“Mask PII in clipboard (paste masked)”** before pasting there, or set up [Cursor hooks](https://cursor.com/docs/agent/hooks) for full coverage.

---

## Option B: Install from a .vsix file (sideload)

Use this if the extension is not on the marketplace or you have a specific build.

1. Get the `.vsix` file (e.g. `pii-masker-1.0.0.vsix`) from the project or from a release.
2. Open **VS Code** or **Cursor**.
3. Open the **Extensions** view (`Ctrl+Shift+X` / `Cmd+Shift+X`).
4. Click the **...** menu at the top of the Extensions panel.
5. Choose **Install from VSIX...**.
6. Select the `.vsix` file.
7. Reload the window if prompted.

To build a `.vsix` yourself, see [PUBLISHING.md](./PUBLISHING.md#3-package-the-extension-vsix).

---

## Option C: Run from source (development)

1. Clone or download the repo and open the **`vscode-extension`** folder in VS Code/Cursor.
2. Press **F5** (or **Run** → **Start Debugging**). A new window opens with the extension loaded.
3. In that window, paste or use the commands; automatic masking and commands work there.

To install the extension from source into your main editor (so you don’t need F5 every time), package it and install the `.vsix` as in Option B:

```bash
cd vscode-extension
npm install -g @vscode/vsce
vsce package
# Then install the generated .vsix via Extensions → ... → Install from VSIX
```

---

## After installation

- **Automatic mask on paste** (default: **on**)  
  Pasted text is scanned and PII is replaced before insertion. Works in editors and in many input fields (including chat where the host supports it).

- **Turn automatic masking off**  
  Open **Settings** (`Ctrl+,` / `Cmd+,`), search for **PII Masker**, and uncheck **Mask On Paste** (or set `piiMasker.maskOnPaste` to `false`).

- **Manual masking**  
  - **Mask PII in selection**: Select text → Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`) → “Mask PII in selection”.  
  - **Mask PII in clipboard**: Command Palette → “Mask PII in clipboard (paste masked)” → then paste where you need the masked text.

---

## Cursor-specific: hooks for full coverage

The extension masks **paste** and **selection** in the editor. To also protect **prompts and attached files** before they are sent to the AI, use the **Cursor hooks** from the main repo (see the root [README](../README.md)):

- **beforeSubmitPrompt** – Block or substitute PII in the prompt and in attached files.
- **beforeReadFile** – Mask PII in file content when the AI reads files.

Configure hooks in `~/.cursor/hooks.json` or in the project’s `.cursor/hooks.json`.
