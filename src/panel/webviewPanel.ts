import * as vscode from 'vscode';
import { ActivityData } from '../parser/types';
import { DeviceEdit, FileIdInfo } from '../parser/deviceEditor';
import { promises as fs } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface PanelMessage {
  type: 'exportGpx' | 'exportCsv' | 'editDevice' | 'diag';
  edit?: DeviceEdit;
  dx?: number;
  dy?: number;
  dpr?: number;
  sizeX?: number;
  sizeY?: number;
  zoom?: number;
  tiles?: number;
  ua?: string;
  cspViolations?: string[];
}

export interface PanelHandlers {
  onExportGpx: () => Promise<void>;
  onExportCsv: () => Promise<void>;
  onEditDevice: (edit: DeviceEdit) => Promise<void>;
}

export class FitPanel {
  public static readonly viewType = 'fitViewer.panel';
  private static current: FitPanel | undefined;

  public static createOrShow(
    extensionUri: vscode.Uri,
    activity: ActivityData,
    device: FileIdInfo | null,
    handlers: PanelHandlers,
    locale: string
  ): FitPanel {
    const column = vscode.window.activeTextEditor ? vscode.ViewColumn.Beside : vscode.ViewColumn.One;
    if (FitPanel.current) {
      FitPanel.current.update(activity, device, handlers, locale);
      FitPanel.current.panel.reveal(column);
      return FitPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      FitPanel.viewType,
      activityTitle(activity),
      column,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'src', 'webview')],
      }
    );
    const p = new FitPanel(panel, extensionUri, activity, device, handlers, locale);
    FitPanel.current = p;
    return p;
  }

  public static addCompare(activity: ActivityData): boolean {
    if (!FitPanel.current) return false;
    FitPanel.current.post({ type: 'compareData', activity });
    return true;
  }

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    private activity: ActivityData,
    private device: FileIdInfo | null,
    private handlers: PanelHandlers,
    private locale: string
  ) {
    panel.webview.html = this.buildHtml(extensionUri);
    panel.webview.onDidReceiveMessage((msg: PanelMessage) => this.onMessage(msg));
    panel.onDidDispose(() => {
      if (FitPanel.current === this) FitPanel.current = undefined;
    });
    this.update(activity, device);
  }

  private buildHtml(extensionUri: vscode.Uri): string {
    const webviewRoot = vscode.Uri.joinPath(extensionUri, 'src', 'webview');
    const uri = (p: string) => this.panel.webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, p));
    const nonce = getNonce();
    const csp = [
      "default-src 'none'",
      `img-src ${this.panel.webview.cspSource} https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org https://*.is.autonavi.com data:`,
      `style-src ${this.panel.webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
      `connect-src https://*.basemaps.cartocdn.com https://*.tile.openstreetmap.org https://*.is.autonavi.com`,
    ].join('; ');
    const lang = this.locale === 'zh-cn' ? 'zh-CN' : 'en';
    return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="stylesheet" href="${uri('vendor/leaflet.css')}">
  <link rel="stylesheet" href="${uri('style.css')}">
  <title>FIT Activity</title>
</head>
<body>
  <div id="app"></div>
  <script nonce="${nonce}" src="${uri('vendor/echarts.min.js')}"></script>
  <script nonce="${nonce}" src="${uri('vendor/leaflet.js')}"></script>
  <script nonce="${nonce}" src="${uri('main.js')}"></script>
</body>
</html>`;
  }

  private onMessage(msg: PanelMessage): void {
    switch (msg.type) {
      case 'exportGpx':
        void this.handlers.onExportGpx();
        break;
      case 'exportCsv':
        void this.handlers.onExportCsv();
        break;
      case 'editDevice':
        if (msg.edit) void this.handlers.onEditDevice(msg.edit);
        break;
      case 'diag':
        void this.writeDiag(msg);
        break;
    }
  }

  private async writeDiag(msg: PanelMessage): Promise<void> {
    try {
      const payload = {
        at: new Date().toISOString(),
        dx: msg.dx,
        dy: msg.dy,
        dpr: msg.dpr,
        sizeX: msg.sizeX,
        sizeY: msg.sizeY,
        zoom: msg.zoom,
        tiles: msg.tiles,
        ua: msg.ua,
        cspViolations: msg.cspViolations ?? [],
      };
      await fs.writeFile(join(homedir(), 'fit-viewer-diag.json'), JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // diagnostic write must never break the panel
    }
  }

  public update(activity: ActivityData, device: FileIdInfo | null, handlers?: PanelHandlers, locale?: string): void {
    this.activity = activity;
    this.device = device;
    if (handlers) this.handlers = handlers;
    if (locale !== undefined) this.locale = locale;
    this.post({ type: 'activityData', activity, device, locale: this.locale });
    this.panel.title = activityTitle(activity);
  }

  public sendError(message: string): void {
    this.post({ type: 'error', message });
  }

  public showEditSuccess(): void {
    this.post({ type: 'editSuccess' });
  }

  public dispose(): void {
    this.panel.dispose();
  }

  private post(data: unknown): void {
    void this.panel.webview.postMessage(data);
  }
}

function getNonce(): string {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

function activityTitle(activity: ActivityData): string {
  return activity.fileId?.productName ? `FIT: ${activity.fileId.productName}` : 'FIT Activity';
}
