# Publishing PII Masker to the VS Code Extensions Marketplace

This guide covers how to **package** the extension (for sharing or sideloading) and how to **publish** it to the [Visual Studio Code Marketplace](https://marketplace.visualstudio.com/).

---

## Prerequisites

- **Node.js** (v16+)
- **npm** or **yarn**
- For publishing: **Azure DevOps** account and a **Personal Access Token (PAT)** with **Marketplace (Publish)** scope

---

## 1. Install the packaging tool (vsce)

```bash
npm install -g @vscode/vsce
```

You only need this once per machine.

---

## 2. Prepare the extension

### 2.1 Set publisher and identity

Edit `vscode-extension/package.json`:

- **`name`** – Must be unique on the marketplace (e.g. `pii-masker` or `yourname.pii-masker`).
- **`publisher`** – Your publisher ID (e.g. your Azure DevOps username or org). Required for publishing.
- **`version`** – Semantic version (e.g. `1.0.0`). Bump before each publish.

Example:

```json
{
  "name": "pii-masker",
  "displayName": "PII Masker",
  "publisher": "YourPublisherId",
  "version": "1.0.0",
  ...
}
```

### 2.2 Add a repository (recommended)

In `package.json`:

```json
{
  "repository": {
    "type": "git",
    "url": "https://github.com/your-username/pii-masker"
  },
  "bugs": { "url": "https://github.com/your-username/pii-masker/issues" },
  "homepage": "https://github.com/your-username/pii-masker#readme"
}
```

### 2.3 Add README and CHANGELOG

- **README.md** – Shown on the marketplace listing. You can use the repo root README or add `vscode-extension/README.md`.
- **CHANGELOG.md** – List of changes per version. Create `vscode-extension/CHANGELOG.md`:

```markdown
# Changelog

## [1.0.0] - 2025-03-08
- Initial release
- Automatic PII masking on paste (when enabled)
- Commands: Mask PII in selection, Mask PII in clipboard
```

### 2.4 Optional: .vscodeignore

Create `vscode-extension/.vscodeignore` to keep the package small (exclude dev files, tests, etc.):

```
.git*
.vscode/**
node_modules/**
*.md
!README.md
```

Only the files needed at runtime (e.g. `extension.js`, `pii-patterns.js`, `package.json`) need to be included; vsce includes everything not listed in `.vscodeignore`.

---

## 3. Package the extension (.vsix)

From the **extension folder**:

```bash
cd vscode-extension
vsce package
```

This produces `pii-masker-1.0.0.vsix` (or similar). You can:

- **Install locally**: In VS Code/Cursor, run **Extensions** → **...** → **Install from VSIX...** and select the `.vsix` file.
- **Share**: Send the `.vsix` file; others install the same way.
- **Publish**: Use the same folder for `vsce publish` (next section).

---

## 4. Publish to the VS Code Marketplace

### 4.1 Create a publisher (one-time)

1. Open [marketplace.visualstudio.com/manage](https://marketplace.visualstudio.com/manage).
2. Sign in with the account you want (Microsoft / Azure DevOps).
3. Click **Create Publisher** and choose an **ID** (eublisher id), e.g. `yourname`. This becomes the `publisher` in `package.json`.

Alternatively, from the command line (after creating a PAT):

```bash
vsce create-publisher your-publisher-id
```

### 4.2 Create a Personal Access Token (PAT)

1. Go to [dev.azure.com](https://dev.azure.com) → your account → **User settings** → **Personal access tokens**.
2. **New Token**:
   - Name: e.g. `vsce-publish`
   - Organization: your org (or leave default)
   - Scopes: **Marketplace** → **Manage**
3. Create and **copy the token** (you won’t see it again).

### 4.3 Log in and publish

From the **extension folder** (`vscode-extension/`):

```bash
vsce login your-publisher-id
# Paste your PAT when prompted

vsce publish
```

Or publish with a version bump:

```bash
vsce publish patch   # 1.0.0 → 1.0.1
vsce publish minor   # 1.0.0 → 1.1.0
vsce publish major   # 1.0.0 → 2.0.0
```

After publishing, the extension appears on the [marketplace](https://marketplace.visualstudio.com/) and users can install it via **Extensions** → search **PII Masker** → **Install**.

---

## 5. Checklist before publishing

- [ ] `package.json`: `name`, `publisher`, `version`, `engines.vscode` set
- [ ] README (and optionally CHANGELOG) in place
- [ ] `vsce package` runs without errors
- [ ] Extension works when installed from the generated `.vsix`
- [ ] PAT has **Marketplace (Publish)** scope

---

## 6. Cursor and other VS Code–based editors

- **Cursor** and other editors that support the VS Code extension host can install extensions from the VS Code Marketplace (or from a `.vsix`).
- If you publish under a different marketplace (e.g. Open VSX), repeat the publish steps for that marketplace; the `.vsix` you built can often be reused.

---

## Quick reference

| Goal              | Command / step                                      |
|-------------------|-----------------------------------------------------|
| Install vsce      | `npm install -g @vscode/vsce`                       |
| Build .vsix       | `cd vscode-extension && vsce package`               |
| Install .vsix     | Extensions → ... → Install from VSIX                |
| Publish           | `vsce login <publisher>` then `vsce publish`        |
| Bump version      | `vsce publish patch \| minor \| major`               |
