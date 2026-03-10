const vscode = require('vscode');
const path = require('path');
// Use bundled patterns so extension works when installed from VSIX
let maskPii;
try {
  maskPii = require(path.join(__dirname, 'pii-patterns.js')).maskPii;
} catch {
  maskPii = require(path.join(__dirname, '..', 'src', 'pii-patterns.js')).maskPii;
}

function getMaskOnPaste() {
  return vscode.workspace.getConfiguration('piiMasker').get('maskOnPaste', true);
}

function activate(context) {
  // Automatic mask on paste (when setting is on and API is available)
  if (typeof vscode.languages.registerDocumentPasteEditProvider === 'function') {
    const selector = [{ scheme: 'file' }, { scheme: 'untitled' }];
    const pasteProvider = {
      async provideDocumentPasteEdits(document, ranges, dataTransfer) {
        if (!getMaskOnPaste()) return undefined;
        let text;
        const item = dataTransfer.get('text/plain');
        if (item) {
          text = typeof item.value === 'string' ? item.value : (await Promise.resolve(item.value));
        }
        if (!text || typeof text !== 'string') return undefined;
        const { maskedText, findings } = maskPii(text);
        if (maskedText === text) return undefined;
        try {
          return new vscode.DocumentPasteEdit({ insertText: maskedText, label: 'PII Masker: Paste with PII masked', id: 'piiMasker.paste' });
        } catch (_) {
          return new vscode.DocumentPasteEdit(maskedText, 'PII Masker: Paste with PII masked');
        }
      },
    };
    try {
      const reg = vscode.languages.registerDocumentPasteEditProvider(selector, pasteProvider, {
        pasteMimeTypes: ['text/plain'],
      });
      context.subscriptions.push(reg);
    } catch (_) {
      // API not available or different shape
    }
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('piiMasker.maskSelection', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showWarningMessage('No active editor. Select text first.');
        return;
      }
      const selection = editor.selection;
      const text = editor.document.getText(selection);
      if (!text) {
        vscode.window.showWarningMessage('Select some text to mask PII.');
        return;
      }
      const { maskedText, findings } = maskPii(text);
      editor.edit((builder) => {
        builder.replace(selection, maskedText);
      });
      if (findings.length > 0) {
        vscode.window.showInformationMessage(`PII Masker: Replaced ${findings.length} finding(s): ${findings.map(f => f.name).join(', ')}`);
      } else {
        vscode.window.showInformationMessage('PII Masker: No PII found in selection.');
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('piiMasker.maskClipboard', async () => {
      const text = await vscode.env.clipboard.readText();
      if (!text) {
        vscode.window.showWarningMessage('Clipboard is empty.');
        return;
      }
      const { maskedText, findings } = maskPii(text);
      await vscode.env.clipboard.writeText(maskedText);
      if (findings.length > 0) {
        vscode.window.showInformationMessage(`PII Masker: Clipboard replaced with masked text (${findings.length} finding(s)). Paste in chat.`);
      } else {
        vscode.window.showInformationMessage('PII Masker: No PII found. Clipboard unchanged.');
      }
    })
  );
}

function deactivate() { }

module.exports = { activate, deactivate };
