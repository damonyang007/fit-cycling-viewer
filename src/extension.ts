import * as vscode from 'vscode';
import { parseFit } from './parser/fitParser';
import { toCsv, toGpx } from './parser/exporter';
import { applyEditToFile, getFileIdInfo } from './parser/deviceEditor';
import { FitPanel } from './panel/webviewPanel';
import { ActivityData } from './parser/types';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('fitViewer.preview', (uri: vscode.Uri) => void preview(context, uri)),
    vscode.commands.registerCommand('fitViewer.exportGpx', (uri: vscode.Uri) => void exportFile(context, uri, 'gpx')),
    vscode.commands.registerCommand('fitViewer.exportCsv', (uri: vscode.Uri) => void exportFile(context, uri, 'csv')),
    vscode.commands.registerCommand('fitViewer.compareWith', (uri: vscode.Uri) => void compareWith(uri))
  );
}

async function compareWith(uri?: vscode.Uri): Promise<void> {
  const target = await resolveUri(uri);
  if (!target) return;
  try {
    const activity = await readActivity(target);
    if (!FitPanel.addCompare(activity)) {
      void vscode.window.showInformationMessage(vscode.l10n.t('Open a preview first, then compare another FIT file.'));
    }
  } catch (e) {
    void vscode.window.showErrorMessage(vscode.l10n.t('Failed to preview FIT file: {0}', e instanceof Error ? e.message : String(e)));
  }
}

async function resolveUri(uri?: vscode.Uri): Promise<vscode.Uri | undefined> {
  if (uri && uri.scheme === 'file') return uri;
  const editor = vscode.window.activeTextEditor;
  if (editor && editor.document.uri.scheme === 'file') return editor.document.uri;
  const picked = await vscode.window.showOpenDialog({ filters: { 'FIT files': ['fit'] } });
  return picked?.[0];
}

async function readActivity(uri: vscode.Uri): Promise<ActivityData> {
  const bytes = await vscode.workspace.fs.readFile(uri);
  const buf = Buffer.from(bytes);
  return parseFit(buf);
}

function currentLocale(): string {
  return vscode.env.language.toLowerCase().startsWith('zh') ? 'zh-cn' : 'en';
}

async function preview(context: vscode.ExtensionContext, uri?: vscode.Uri): Promise<void> {
  const target = await resolveUri(uri);
  if (!target) return;
  try {
    const activity = await readActivity(target);
    const device = getFileIdInfo(Buffer.from(await vscode.workspace.fs.readFile(target)));
    const locale = currentLocale();
    const panel = FitPanel.createOrShow(context.extensionUri, activity, device, {
      onExportGpx: async () => {
        try {
          await saveExport(target, activity, 'gpx');
        } catch (e) {
          panel.sendError(vscode.l10n.t('Export failed: {0}', e instanceof Error ? e.message : String(e)));
        }
      },
      onExportCsv: async () => {
        try {
          await saveExport(target, activity, 'csv');
        } catch (e) {
          panel.sendError(vscode.l10n.t('Export failed: {0}', e instanceof Error ? e.message : String(e)));
        }
      },
      onEditDevice: async (edit) => {
        try {
          await applyEditToFile(target.fsPath, edit);
          const refreshed = await readActivity(target);
          const refreshedDevice = getFileIdInfo(Buffer.from(await vscode.workspace.fs.readFile(target)));
          panel.update(refreshed, refreshedDevice);
          panel.showEditSuccess();
        } catch (e) {
          panel.sendError(vscode.l10n.t('Edit failed: {0}', e instanceof Error ? e.message : String(e)));
        }
      },
    }, locale);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    void vscode.window.showErrorMessage(vscode.l10n.t('Failed to preview FIT file: {0}', message));
  }
}

async function saveExport(target: vscode.Uri, activity: ActivityData, kind: 'gpx' | 'csv'): Promise<void> {
  const base = target.fsPath.replace(/\.fit$/i, '');
  const defaultUri = vscode.Uri.file(base + '.' + kind);
  const dest = await vscode.window.showSaveDialog({ defaultUri });
  if (!dest) return;
  const content = kind === 'gpx' ? toGpx(activity) : toCsv(activity);
  await vscode.workspace.fs.writeFile(dest, Buffer.from(content, 'utf8'));
  void vscode.window.showInformationMessage(vscode.l10n.t('Exported to {0}', dest.fsPath));
}

async function exportFile(context: vscode.ExtensionContext, uri: vscode.Uri | undefined, kind: 'gpx' | 'csv'): Promise<void> {
  void context;
  const target = await resolveUri(uri);
  if (!target) return;
  try {
    const activity = await readActivity(target);
    await saveExport(target, activity, kind);
  } catch (e) {
    void vscode.window.showErrorMessage(vscode.l10n.t('Export failed: {0}', e instanceof Error ? e.message : String(e)));
  }
}

export function deactivate(): void {}
