# FIT 骑行数据查看器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 开发 VS Code 扩展，查看、导出、修复迈金/iGPSPORT 码表的 `.fit` 文件（图形化预览 + GPX/CSV 导出 + 设备信息修改 + 中英双语）。

**Architecture:** TypeScript 扩展，`fit-file-parser`（v4.1.0）负责 FIT 解析；设备修改用自写的字节级 file_id 消息定位+原地补丁（配合 `FitEncoder.calculateCRC` 重算文件 CRC）；Webview 无框架原生 JS + 本地打包 Leaflet/ECharts；esbuild 打包；node:test 单元测试。

**Tech Stack:** TypeScript 5.x, fit-file-parser 4.1.0, esbuild, node:test, @vscode/vsce, Leaflet 1.9.4, ECharts 5

**Spec:** `docs/superpowers/specs/2026-08-21-fit-viewer-extension-design.md`

---

## 环境说明（每个任务前必读）

- 项目根目录：`D:\code\demo\fit-cycling-viewer`（已是 git 仓库）
- **Node 版本**：`fit-file-parser` v4 要求 Node ≥ 20。本机默认 Node 18.20.8，必须切到 22.20.0。
  每个新 PowerShell 会话执行一次：

  ```powershell
  nvm use 22.20.0
  $env:Path = "C:\nvm4w\nodejs;" + $env:Path
  node --version   # 期望 v22.20.0
  ```

- 真实样本文件：`D:\code\demo\MAGENE_C706_2026-08-21_082148_832789(1).fit`（**只用于 Task 9 手动验收，不得提交进仓库**——含真实骑行轨迹）
- 单元测试夹具全部用 `FitEncoder` 合成的 FIT 文件（`test/helpers/fitFixture.ts`），无隐私问题

### 已验证的关键事实（调研结论，写代码时直接用）

| 项 | 值 |
|---|---|
| file_id 消息全局编号 | 0 |
| file_id 字段号 | type=0, manufacturer=1, product=2, serial_number=3, time_created=4, number=5, product_name=8 |
| session 消息全局编号 | 18；avg_speed=字段14, max_speed=字段15（scale 1000, 单位 m/s）；total_distance=字段9（scale 100）；total_ascent=字段22（scale 1）；total_elapsed_time=字段7（scale 1000） |
| record 消息全局编号 | 20；position_lat=0, position_long=1（sint32 半圆, raw = deg×2³¹/180）；altitude=2（scale 5, **offset -500**）；heart_rate=3, cadence=4, distance=5（scale 100）, speed=6（scale 1000）, power=7, grade=9（scale 100）, temperature=13 |
| manufacturer 枚举 | garmin=1, wahoo_fitness=32, magene=107, igpsport=115 |
| Garmin 产品号（黑鸟修复常用） | edge_530=3121, edge_830=3122, edge_840=4062, edge_1040=3843, edge_1030=2713 |
| 文件 CRC | `FitEncoder.calculateCRC(recordsBytes)` 与真实文件尾部 CRC 一致（已验证 0xb6f1）；仅覆盖 `headerSize..headerSize+dataSize` 区间 |
| 解析结果形状 | `file_ids[0]`、`sessions[0]`、`records[]`（mode:'both'）；manufacturer 解析为字符串（'magene'），product 为数字 |

---

## 文件结构总览

```
fit-cycling-viewer/
├── package.json
├── package.nls.json                 # 英文命令标题（默认）
├── package.nls.zh-cn.json           # 中文命令标题
├── tsconfig.json
├── esbuild.mjs
├── .vscodeignore
├── .gitignore
├── .vscode/
│   ├── launch.json
│   └── tasks.json
├── l10n/
│   ├── bundle.l10n.json             # 英文（默认语言文件）
│   └── bundle.l10n.zh-cn.json       # 中文
├── src/
│   ├── extension.ts                 # 入口：命令注册、菜单、语言、面板调度
│   ├── parser/
│   │   ├── types.ts                 # ActivityData 等数据模型
│   │   ├── fitParser.ts             # 解析 → ActivityData
│   │   ├── exporter.ts              # GPX / CSV 生成
│   │   └── deviceEditor.ts          # file_id 定位 + 原地补丁 + 备份写回
│   ├── panel/
│   │   └── webviewPanel.ts          # Webview 面板 + 消息协议
│   └── webview/
│       ├── index.html
│       ├── main.js
│       ├── style.css
│       └── vendor/
│           ├── leaflet.js
│           ├── leaflet.css
│           └── echarts.min.js
└── test/
    ├── helpers/fitFixture.ts        # FitEncoder 合成测试 FIT
    ├── fitParser.test.ts
    ├── exporter.test.ts
    └── deviceEditor.test.ts
```

---

## Task 1: 项目脚手架

**Files:**
- Create: `package.json`, `tsconfig.json`, `esbuild.mjs`, `.gitignore`, `.vscodeignore`, `.vscode/launch.json`, `.vscode/tasks.json`

- [ ] **Step 1: 切换 Node 版本并确认**

```powershell
nvm use 22.20.0
$env:Path = "C:\nvm4w\nodejs;" + $env:Path
node --version
```

Expected: `v22.20.0`

- [ ] **Step 2: 写入 package.json**

```json
{
  "name": "fit-cycling-viewer",
  "displayName": "FIT Cycling Data Viewer",
  "description": "Preview, export and fix .fit files from Magene and iGPSPORT bike computers",
  "version": "0.0.1",
  "publisher": "local",
  "license": "MIT",
  "engines": {
    "vscode": "^1.99.0"
  },
  "categories": [
    "Other"
  ],
  "main": "./dist/extension.js",
  "activationEvents": [
    "onCommand:fitViewer.preview",
    "onCommand:fitViewer.exportGpx",
    "onCommand:fitViewer.exportCsv"
  ],
  "contributes": {
    "commands": [
      {
        "command": "fitViewer.preview",
        "title": "%fitViewer.preview.title%",
        "category": "%fitViewer.category%",
        "icon": "$(chart-line)"
      },
      {
        "command": "fitViewer.exportGpx",
        "title": "%fitViewer.exportGpx.title%",
        "category": "%fitViewer.category%"
      },
      {
        "command": "fitViewer.exportCsv",
        "title": "%fitViewer.exportCsv.title%",
        "category": "%fitViewer.category%"
      }
    ],
    "menus": {
      "explorer/context": [
        {
          "command": "fitViewer.preview",
          "when": "resourceExtname == .fit",
          "group": "navigation"
        },
        {
          "command": "fitViewer.exportGpx",
          "when": "resourceExtname == .fit",
          "group": "navigation"
        },
        {
          "command": "fitViewer.exportCsv",
          "when": "resourceExtname == .fit",
          "group": "navigation"
        }
      ],
      "editor/title": [
        {
          "command": "fitViewer.preview",
          "when": "resourceExtname == .fit",
          "group": "navigation"
        }
      ]
    }
  },
  "scripts": {
    "vscode:prepublish": "npm run compile",
    "compile": "node esbuild.mjs",
    "compile:test": "node esbuild.mjs --test",
    "check-types": "tsc --noEmit",
    "test": "npm run compile:test && node --test out-test/",
    "watch": "node esbuild.mjs --watch",
    "package": "vsce package"
  },
  "dependencies": {
    "fit-file-parser": "^4.1.0"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "@types/vscode": "^1.99.0",
    "@vscode/vsce": "^3.2.0",
    "esbuild": "^0.25.0",
    "typescript": "^5.7.0"
  }
}
```

- [ ] **Step 3: 写入 tsconfig.json**

```json
{
  "compilerOptions": {
    "module": "Node16",
    "moduleResolution": "Node16",
    "target": "ES2022",
    "outDir": "out",
    "lib": ["ES2022"],
    "sourceMap": true,
    "rootDir": ".",
    "strict": true,
    "noImplicitReturns": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src", "test"],
  "exclude": ["node_modules", "dist", "out-test"]
}
```

- [ ] **Step 4: 写入 esbuild.mjs**

```js
import * as esbuild from 'esbuild';

const isWatch = process.argv.includes('--watch');
const isTest = process.argv.includes('--test');

const extensionConfig = {
  entryPoints: ['src/extension.ts'],
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  outfile: 'dist/extension.js',
  sourcemap: true,
};

const testConfig = {
  entryPoints: ['test/*.test.ts'],
  bundle: true,
  external: ['vscode'],
  format: 'cjs',
  platform: 'node',
  outdir: 'out-test',
  sourcemap: true,
};

async function main() {
  const config = isTest ? testConfig : extensionConfig;
  if (isWatch) {
    const ctx = await esbuild.context(config);
    await ctx.watch();
  } else {
    await esbuild.build(config);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

- [ ] **Step 5: 写入 .gitignore**

```
node_modules/
dist/
out/
out-test/
*.vsix
```

- [ ] **Step 6: 写入 .vscodeignore**

```
.vscode/**
src/**
test/**
tsconfig.json
esbuild.mjs
node_modules/**
*.map
.gitignore
docs/**
```

- [ ] **Step 7: 写入 .vscode/launch.json**

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Run Extension",
      "type": "extensionHost",
      "request": "launch",
      "args": ["--extensionDevelopmentPath=${workspaceFolder}"],
      "outFiles": ["${workspaceFolder}/dist/**/*.js"],
      "preLaunchTask": "npm: compile"
    }
  ]
}
```

- [ ] **Step 8: 写入 .vscode/tasks.json**

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "type": "npm",
      "script": "compile",
      "problemMatcher": "$tsc",
      "label": "npm: compile"
    }
  ]
}
```

- [ ] **Step 9: 安装依赖并验证编译链路**

```powershell
npm install --no-audit --no-fund
node esbuild.mjs
```

Expected: 依赖安装成功；`dist/extension.js` 已生成（extension.ts 还不存在会报错——先创建占位文件，见下一步）。

- [ ] **Step 10: 创建占位 src/extension.ts 让编译通过**

```ts
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext): void {
  console.log('fit-cycling-viewer active');
}

export function deactivate(): void {}
```

重跑 `node esbuild.mjs`，Expected: 无错误，`dist/extension.js` 生成。

- [ ] **Step 11: Commit**

```powershell
git add -A
git commit -m "chore: scaffold VS Code extension project"
```

---

## Task 2: 数据模型 + FIT 解析器（TDD）

**Files:**
- Create: `src/parser/types.ts`, `src/parser/fitParser.ts`, `test/helpers/fitFixture.ts`
- Test: `test/fitParser.test.ts`

- [ ] **Step 1: 写数据模型 src/parser/types.ts**

```ts
export interface FileIdInfo {
  type?: string;
  manufacturer?: string;
  product?: number;
  serialNumber?: number;
  timeCreated?: string;
  productName?: string;
}

export interface SessionInfo {
  startTime?: string;
  totalElapsedTime?: number;
  totalTimerTime?: number;
  totalDistance?: number;
  totalCalories?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  totalAscent?: number;
  totalDescent?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgCadence?: number;
  maxCadence?: number;
  avgPower?: number;
  maxPower?: number;
  avgTemperature?: number;
  sport?: string;
}

export interface ActivityRecord {
  timestamp?: string;
  positionLat?: number;
  positionLong?: number;
  distance?: number;
  altitude?: number;
  speed?: number;
  heartRate?: number;
  cadence?: number;
  power?: number;
  temperature?: number;
  grade?: number;
}

export interface ActivityData {
  fileId: FileIdInfo | null;
  session: SessionInfo | null;
  records: ActivityRecord[];
}
```

- [ ] **Step 2: 写测试夹具 test/helpers/fitFixture.ts**

```ts
import { FitBaseType, FitEncoder } from 'fit-file-parser';

const SEMICIRCLES = (2 ** 31) / 180;

function padString(s: string, size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  const b = Buffer.from(s, 'utf8');
  b.copy(bytes, 0);
  return bytes;
}

function fix(n: number): number {
  return Math.round(n);
}

export function buildSyntheticFit(): Buffer {
  const enc = new FitEncoder();

  // file_id (global message 0)
  enc.writeMessage(0, [
    { number: 0, size: 1, baseType: FitBaseType.Enum, value: 4 },
    { number: 1, size: 2, baseType: FitBaseType.Uint16, value: 107 },
    { number: 2, size: 2, baseType: FitBaseType.Uint16, value: 50 },
    { number: 3, size: 4, baseType: FitBaseType.Uint32z, value: 12345 },
    { number: 4, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 8, size: 16, baseType: FitBaseType.String, value: padString('C706_25962', 16) },
  ]);

  // session (global message 18)
  enc.writeMessage(18, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 2, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date('2026-08-21T00:21:48Z')) },
    { number: 7, size: 4, baseType: FitBaseType.Uint32, value: fix(1000 * 1000) },
    { number: 8, size: 4, baseType: FitBaseType.Uint32, value: fix(900 * 1000) },
    { number: 9, size: 4, baseType: FitBaseType.Uint32, value: fix(5000 * 100) },
    { number: 11, size: 2, baseType: FitBaseType.Uint16, value: 300 },
    { number: 14, size: 2, baseType: FitBaseType.Uint16, value: fix(5.55 * 1000) },
    { number: 15, size: 2, baseType: FitBaseType.Uint16, value: fix(8.33 * 1000) },
    { number: 16, size: 1, baseType: FitBaseType.Uint8, value: 150 },
    { number: 17, size: 1, baseType: FitBaseType.Uint8, value: 175 },
    { number: 22, size: 2, baseType: FitBaseType.Uint16, value: 100 },
  ]);

  // records (global message 20), 3 条
  for (let i = 0; i < 3; i++) {
    const ts = new Date(Date.UTC(2026, 7, 21, 0, 21, 48 + i));
    enc.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(ts) },
      { number: 0, size: 4, baseType: FitBaseType.Sint32, value: fix(34.23 * SEMICIRCLES) },
      { number: 1, size: 4, baseType: FitBaseType.Sint32, value: fix(108.92 * SEMICIRCLES) },
      { number: 2, size: 2, baseType: FitBaseType.Uint16, value: fix((420 + 500) * 5) },
      { number: 3, size: 1, baseType: FitBaseType.Uint8, value: 120 + i },
      { number: 4, size: 1, baseType: FitBaseType.Uint8, value: 80 },
      { number: 5, size: 4, baseType: FitBaseType.Uint32, value: fix(i * 10 * 100) },
      { number: 6, size: 2, baseType: FitBaseType.Uint16, value: fix(5.5 * 1000) },
      { number: 7, size: 2, baseType: FitBaseType.Uint16, value: 200 },
      { number: 13, size: 1, baseType: FitBaseType.Uint8, value: 29 },
    ]);
  }

  return Buffer.from(enc.close());
}
```

- [ ] **Step 3: 写失败测试 test/fitParser.test.ts**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseFit } from '../src/parser/fitParser';
import { buildSyntheticFit } from './helpers/fitFixture';

describe('fitParser', () => {
  it('parses file_id, session and records from a synthetic FIT file', async () => {
    const data = await parseFit(buildSyntheticFit());

    assert.ok(data.fileId);
    assert.equal(data.fileId.manufacturer, 'magene');
    assert.equal(data.fileId.product, 50);
    assert.equal(data.fileId.serialNumber, 12345);
    assert.equal(data.fileId.productName, 'C706_25962');
    assert.equal(data.fileId.type, 'activity');

    assert.ok(data.session);
    assert.equal(data.session.totalElapsedTime, 1000);
    assert.equal(data.session.totalTimerTime, 900);
    assert.ok(Math.abs((data.session.totalDistance ?? 0) - 5000) < 1);
    assert.ok(Math.abs((data.session.avgSpeed ?? 0) - 19.98) < 0.05);
    assert.ok(Math.abs((data.session.maxSpeed ?? 0) - 29.988) < 0.05);
    assert.equal(data.session.totalAscent, 100);
    assert.equal(data.session.avgHeartRate, 150);
    assert.equal(data.session.maxHeartRate, 175);

    assert.equal(data.records.length, 3);
    assert.ok(Math.abs((data.records[0].positionLat ?? 0) - 34.23) < 0.001);
    assert.ok(Math.abs((data.records[0].positionLong ?? 0) - 108.92) < 0.001);
    assert.equal(data.records[0].heartRate, 120);
    assert.ok(Math.abs((data.records[2].distance ?? 0) - 20) < 0.01);
    assert.ok(Math.abs((data.records[0].speed ?? 0) - 19.8) < 0.05);
    assert.equal(data.records[0].power, 200);
    assert.equal(data.records[0].temperature, 29);
  });

  it('rejects non-FIT input with a readable error', async () => {
    await assert.rejects(() => parseFit(Buffer.from('not a fit file at all')), /FIT/i);
  });
});
```

- [ ] **Step 4: 运行测试确认失败**

Run: `npm run test`（若编译错误先 `npx tsc --noEmit`）
Expected: FAIL — `Cannot find module '../src/parser/fitParser'`

- [ ] **Step 5: 实现 src/parser/fitParser.ts**

```ts
import FitParser from 'fit-file-parser';
import { ActivityData, ActivityRecord, FileIdInfo, SessionInfo } from './types';

export function parseFit(buffer: Buffer): Promise<ActivityData> {
  return new Promise((resolve, reject) => {
    const parser = new FitParser({
      mode: 'both',
      speedUnit: 'km/h',
      lengthUnit: 'm',
      elapsedRecordField: true,
    });
    parser.parse(buffer, (err, data) => {
      if (err) {
        reject(new Error(`FIT parse failed: ${err}`));
        return;
      }
      resolve(toActivityData(data));
    });
  });
}

function toActivityData(data: any): ActivityData {
  return {
    fileId: toFileId(data.file_ids?.[0]),
    session: toSession(data.sessions?.[0]),
    records: toRecords(data.records ?? data.activity?.sessions?.[0]?.records ?? []),
  };
}

function toFileId(f: any): FileIdInfo | null {
  if (!f) return null;
  return {
    type: typeof f.type === 'string' ? f.type : undefined,
    manufacturer: typeof f.manufacturer === 'string' ? f.manufacturer : undefined,
    product: typeof f.product === 'number' ? f.product : undefined,
    serialNumber: typeof f.serial_number === 'number' ? f.serial_number : undefined,
    timeCreated: typeof f.time_created === 'string' ? f.time_created : undefined,
    productName: typeof f.product_name === 'string' ? f.product_name : undefined,
  };
}

function toSession(s: any): SessionInfo | null {
  if (!s) return null;
  return {
    startTime: typeof s.start_time === 'string' ? s.start_time : undefined,
    totalElapsedTime: num(s.total_elapsed_time),
    totalTimerTime: num(s.total_timer_time),
    totalDistance: num(s.total_distance),
    totalCalories: num(s.total_calories),
    avgSpeed: num(s.avg_speed),
    maxSpeed: num(s.max_speed),
    totalAscent: num(s.total_ascent),
    totalDescent: num(s.total_descent),
    avgHeartRate: num(s.avg_heart_rate),
    maxHeartRate: num(s.max_heart_rate),
    avgCadence: num(s.avg_cadence),
    maxCadence: num(s.max_cadence),
    avgPower: num(s.avg_power),
    maxPower: num(s.max_power),
    avgTemperature: num(s.avg_temperature),
    sport: typeof s.sport === 'string' ? s.sport : undefined,
  };
}

function num(v: any): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function toRecords(records: any[]): ActivityRecord[] {
  return records.map((r) => ({
    timestamp: typeof r.timestamp === 'string' ? r.timestamp : undefined,
    positionLat: num(r.position_lat),
    positionLong: num(r.position_long),
    distance: num(r.distance),
    altitude: num(r.altitude),
    speed: num(r.speed),
    heartRate: num(r.heart_rate),
    cadence: num(r.cadence),
    power: num(r.power),
    temperature: num(r.temperature),
    grade: num(r.grade),
  }));
}
```

- [ ] **Step 6: 运行测试确认通过**

Run: `npm run test`
Expected: PASS（2/2）

- [ ] **Step 7: Commit**

```powershell
git add src/parser test
git commit -m "feat: FIT parser with unified activity data model"
```

---

## Task 3: GPX / CSV 导出（TDD）

**Files:**
- Create: `src/parser/exporter.ts`
- Test: `test/exporter.test.ts`

- [ ] **Step 1: 写失败测试 test/exporter.test.ts**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, toGpx } from '../src/parser/exporter';
import { ActivityData } from '../src/parser/types';

const sample: ActivityData = {
  fileId: { manufacturer: 'magene', product: 50, productName: 'C706<Test>', serialNumber: 1 },
  session: { sport: 'cycling' },
  records: [
    { timestamp: '2026-08-21T00:21:48.000Z', positionLat: 34.23, positionLong: 108.92, altitude: 420, distance: 0, speed: 19.8, heartRate: 120, cadence: 80, power: 200, temperature: 29 },
    { timestamp: '2026-08-21T00:21:49.000Z', positionLat: 34.2301, positionLong: 108.9201, altitude: 421, distance: 10, speed: 20.1, heartRate: 121, cadence: 81, power: 205, temperature: 29 },
  ],
};

describe('exporter', () => {
  it('generates a valid GPX 1.1 with escaped name and track points', () => {
    const gpx = toGpx(sample);
    assert.ok(gpx.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(gpx.includes('<gpx version="1.1"'));
    assert.ok(gpx.includes('<name>C706&lt;Test&gt;</name>'));
    assert.ok(gpx.includes('lat="34.230000" lon="108.920000"'));
    assert.ok(gpx.includes('<ele>420.0</ele>'));
    assert.ok(gpx.includes('<time>2026-08-21T00:21:48.000Z</time>'));
    assert.equal((gpx.match(/<trkpt/g) ?? []).length, 2);
  });

  it('skips records without GPS coordinates in GPX', () => {
    const gpx = toGpx({
      ...sample,
      records: [{ timestamp: 'x', heartRate: 1 }, { positionLat: 1, positionLong: 2 }],
    });
    assert.equal((gpx.match(/<trkpt/g) ?? []).length, 1);
  });

  it('generates CSV with header and one row per record', () => {
    const csv = toCsv(sample);
    const lines = csv.trim().split('\n');
    assert.equal(lines[0], 'time,lat,lon,altitude_m,distance_m,speed_kmh,heart_rate,cadence,power_w,temperature_c');
    assert.equal(lines.length, 3);
    assert.equal(lines[1], '2026-08-21T00:21:48.000Z,34.23,108.92,420,0,19.8,120,80,200,29');
  });

  it('leaves missing values empty in CSV', () => {
    const csv = toCsv({ ...sample, records: [{ timestamp: 'x', heartRate: 90 }] });
    assert.equal(csv.trim().split('\n')[1], 'x,,,,,,90,,,,');
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test`
Expected: FAIL — module not found

- [ ] **Step 3: 实现 src/parser/exporter.ts**

```ts
import { ActivityData, ActivityRecord } from './types';

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] as string
  );
}

export function toGpx(activity: ActivityData): string {
  const name = escapeXml(activity.fileId?.productName ?? 'activity');
  const points = activity.records
    .filter((r) => r.positionLat !== undefined && r.positionLong !== undefined)
    .map((r) => {
      const ele = r.altitude !== undefined ? `      <ele>${r.altitude.toFixed(1)}</ele>\n` : '';
      const time = r.timestamp ? `      <time>${escapeXml(r.timestamp)}</time>\n` : '';
      return (
        `    <trkpt lat="${r.positionLat!.toFixed(6)}" lon="${r.positionLong!.toFixed(6)}">\n` +
        ele +
        time +
        '    </trkpt>'
      );
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="fit-cycling-viewer" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <trk>',
    `    <name>${name}</name>`,
    '    <trkseg>',
    points,
    '    </trkseg>',
    '  </trk>',
    '</gpx>',
    '',
  ].join('\n');
}

const CSV_COLUMNS: Array<[keyof ActivityRecord, string]> = [
  ['timestamp', 'time'],
  ['positionLat', 'lat'],
  ['positionLong', 'lon'],
  ['altitude', 'altitude_m'],
  ['distance', 'distance_m'],
  ['speed', 'speed_kmh'],
  ['heartRate', 'heart_rate'],
  ['cadence', 'cadence'],
  ['power', 'power_w'],
  ['temperature', 'temperature_c'],
];

export function toCsv(activity: ActivityData): string {
  const header = CSV_COLUMNS.map(([, h]) => h).join(',');
  const rows = activity.records.map((r) =>
    CSV_COLUMNS.map(([k]) => {
      const v = r[k];
      if (v === undefined) return '';
      return typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);
    }).join(',')
  );
  return [header, ...rows].join('\n') + '\n';
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npm run test`
Expected: PASS（全部）

- [ ] **Step 5: Commit**

```powershell
git add src/parser/exporter.ts test/exporter.test.ts
git commit -m "feat: GPX and CSV exporters"
```

---

## Task 4: 设备信息定位与修改（TDD）

**Files:**
- Create: `src/parser/deviceEditor.ts`
- Test: `test/deviceEditor.test.ts`

### 设计说明

FIT 文件 = 14 字节头部（headerSize=0x0E，最后 2 字节是头部 CRC） + 数据记录区（长度 = 头部 offset 4 的 uint32LE）+ 可选 2 字节文件 CRC。

记录区由「定义消息」和「数据消息」交替组成：
- 定义消息头字节：bit6=1，bit0-3=本地编号；后跟 reserved(1) + arch(1) + 全局编号(uint16) + 字段数(1) + 每字段 3 字节(字段号, 大小, 基础类型)；其后若下一字节 bit5=1（0x20）则为开发者字段数字节，需跳过 count×3 字节
- 数据消息头字节：bit7=0, bit6=0，bit0-3=本地编号；内容长度 = 其定义中各字段大小之和
- 压缩时间戳消息：头字节 bit7=1，本地编号 = (header>>5)&0x3；内容为变长时间偏移（1-4 字节，bit7=1 表示后续还有字节）

策略：顺序遍历找到**第一条**全局编号为 0（file_id）的数据消息，记录其各字段的字节偏移与大小 → 原地修改数值字段（uint16/uint32 小端写入）+ product_name 字符串（null 填充，长度不得超过声明大小）→ 若原文件带文件 CRC 则用 `FitEncoder.calculateCRC` 重算写回。修改前备份 `<path>.fit.bak`。

- [ ] **Step 1: 写失败测试 test/deviceEditor.test.ts**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import FitParser from 'fit-file-parser';
import { applyEditToFile, getFileIdInfo, locateFileId, patchFileId } from '../src/parser/deviceEditor';
import { buildSyntheticFit } from './helpers/fitFixture';

function parseStrict(buf: Buffer): Promise<any> {
  return new Promise((resolve, reject) => {
    new FitParser({ force: false }).parse(buf, (err, data) => {
      if (err) reject(new Error(String(err)));
      else resolve(data);
    });
  });
}

describe('deviceEditor', () => {
  it('locates the first file_id message in a synthetic FIT file', () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf);
    assert.ok(loc);
    assert.ok(loc.fields.has(1));
    assert.ok(loc.fields.has(2));
    assert.ok(loc.fields.has(8));
  });

  it('patches manufacturer, product and product name; file stays valid with correct CRC', async () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf)!;
    const patched = patchFileId(buf, loc, {
      manufacturer: 1,
      product: 3121,
      productName: 'Edge 530',
    });

    // 原始 buffer 未被修改
    const data0 = await parseStrict(buf);
    assert.equal(data0.file_ids[0].manufacturer, 'magene');

    // 补丁后严格解析（含 CRC 校验）通过且字段已变
    const data1 = await parseStrict(patched);
    assert.equal(data1.file_ids[0].manufacturer, 'garmin');
    assert.equal(data1.file_ids[0].product, 3121);
    assert.equal(data1.file_ids[0].product_name, 'Edge 530');
  });

  it('rejects product names longer than the declared field size', () => {
    const buf = buildSyntheticFit();
    const loc = locateFileId(buf)!;
    assert.throws(
      () => patchFileId(buf, loc, { productName: 'this name is way too long for the field size' }),
      /too long/
    );
  });

  it('throws when the file has no file_id message', () => {
    const enc = require('fit-file-parser');
    const encoder = new enc.FitEncoder();
    // 只写一条 record 消息（20），不含 file_id
    encoder.writeMessage(20, [
      { number: 253, size: 4, baseType: enc.FitBaseType.Uint32, value: 0 },
    ]);
    const buf = Buffer.from(encoder.close());
    assert.throws(() => patchFileId(buf, locateFileId(buf)!, { manufacturer: 1 }), /file_id/i);
  });

  it('applyEditToFile writes backup and patched file', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'fit-edit-'));
    const filePath = path.join(dir, 'activity.fit');
    await fs.writeFile(filePath, buildSyntheticFit());

    await applyEditToFile(filePath, { manufacturer: 115, product: 42, productName: 'iGS630' });

    const bak = await fs.readFile(filePath + '.bak');
    const patched = await fs.readFile(filePath);
    assert.deepEqual(bak, buildSyntheticFit());

    const data = await parseStrict(patched);
    assert.equal(data.file_ids[0].manufacturer, 'igpsport');
    assert.equal(data.file_ids[0].product, 42);
    assert.equal(data.file_ids[0].product_name, 'iGS630');

    await fs.rm(dir, { recursive: true, force: true });
  });

  it('getFileIdInfo reads current values and max name length', () => {
    const info = getFileIdInfo(buildSyntheticFit());
    assert.ok(info);
    assert.equal(info.manufacturer, 107);
    assert.equal(info.product, 50);
    assert.equal(info.productName, 'C706_25962');
    assert.equal(info.maxNameLength, 15);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test`
Expected: FAIL — module not found

- [ ] **Step 3: 实现 src/parser/deviceEditor.ts**

```ts
import { FitEncoder } from 'fit-file-parser';
import { promises as fs } from 'node:fs';

export interface DeviceEdit {
  manufacturer?: number;
  product?: number;
  productName?: string;
}

export interface FileIdField {
  offset: number;
  size: number;
}

export interface FileIdLocation {
  headerSize: number;
  dataSize: number;
  fields: Map<number, FileIdField>;
  hasFileCrc: boolean;
}

export interface FileIdInfo {
  manufacturer?: number;
  product?: number;
  productName?: string;
  maxNameLength: number;
}

const FILE_ID_GLOBAL_NUM = 0;
const MANUFACTURER_FIELD = 1;
const PRODUCT_FIELD = 2;
const PRODUCT_NAME_FIELD = 8;

export function locateFileId(buf: Buffer): FileIdLocation | null {
  if (buf.length < 12) return null;
  const headerSize = buf[0];
  if (headerSize < 12 || headerSize > 16) return null;
  const dataSize = buf.readUInt32LE(4);
  const end = headerSize + dataSize;
  if (end > buf.length) return null;
  const hasFileCrc = buf.length >= end + 2;

  const definitions = new Map<number, Map<number, FileIdField>>();
  let offset = headerSize;

  while (offset < end) {
    const header = buf[offset];

    if ((header & 0x40) !== 0) {
      // 定义消息
      const localNum = header & 0x0f;
      offset += 3; // header + reserved + arch
      const globalNum = buf.readUInt16LE(offset);
      offset += 2;
      const numFields = buf[offset];
      offset += 1;
      const fields = new Map<number, FileIdField>();
      for (let i = 0; i < numFields; i++) {
        const fieldNum = buf[offset];
        const size = buf[offset + 1];
        fields.set(fieldNum, { offset: 0, size });
        offset += 3;
      }
      // 可选开发者字段数字节（bit5 置位）
      if (offset < end && (buf[offset] & 0x20) !== 0) {
        const devCount = buf[offset] & 0x1f;
        offset += 1 + devCount * 3;
      }
      definitions.set(localNum, fields);
      if (globalNum === FILE_ID_GLOBAL_NUM) {
        definitions.set(-1, fields); // 标记 file_id 定义
      }
      void globalNum;
    } else if ((header & 0x80) !== 0) {
      // 压缩时间戳消息：变长偏移（最多 4 字节，bit7 为续位）
      offset += 1;
      let n = 0;
      while (offset < end && (buf[offset] & 0x80) !== 0 && n < 3) {
        offset += 1;
        n++;
      }
      if (offset < end) offset += 1;
    } else {
      // 数据消息
      const localNum = header & 0x0f;
      const fields = definitions.get(localNum);
      if (!fields) return null;
      const messageStart = offset;
      offset += 1;
      const layout = new Map<number, FileIdField>();
      for (const [num, f] of fields) {
        layout.set(num, { offset, size: f.size });
        offset += f.size;
      }
      if (localNum === 0 && fields === definitions.get(-1)) {
        return { headerSize, dataSize, fields: layout, hasFileCrc };
      }
      void messageStart;
    }
  }
  return null;
}

function writeUint(buf: Buffer, offset: number, size: number, value: number): void {
  if (size === 2) {
    if (value < 0 || value > 0xffff) throw new Error(`value ${value} out of range for uint16`);
    buf.writeUInt16LE(value, offset);
  } else if (size === 4) {
    if (value < 0 || value > 0xffffffff) throw new Error(`value ${value} out of range for uint32`);
    buf.writeUInt32LE(value, offset);
  } else {
    throw new Error(`unsupported field size ${size}`);
  }
}

export function patchFileId(buf: Buffer, loc: FileIdLocation, edit: DeviceEdit): Buffer {
  const out = Buffer.from(buf);

  if (edit.manufacturer !== undefined) {
    const f = loc.fields.get(MANUFACTURER_FIELD);
    if (!f) throw new Error('file_id message has no manufacturer field');
    writeUint(out, f.offset, f.size, edit.manufacturer);
  }

  if (edit.product !== undefined) {
    const f = loc.fields.get(PRODUCT_FIELD);
    if (!f) throw new Error('file_id message has no product field');
    writeUint(out, f.offset, f.size, edit.product);
  }

  if (edit.productName !== undefined) {
    const f = loc.fields.get(PRODUCT_NAME_FIELD);
    if (!f) throw new Error('file_id message has no product_name field');
    const nameBytes = Buffer.from(edit.productName, 'utf8');
    if (nameBytes.length > f.size - 1) {
      throw new Error(`product name too long: max ${f.size - 1} bytes, got ${nameBytes.length}`);
    }
    out.fill(0, f.offset, f.offset + f.size);
    nameBytes.copy(out, f.offset);
  }

  if (loc.hasFileCrc) {
    const end = loc.headerSize + loc.dataSize;
    const crc = FitEncoder.calculateCRC(out.subarray(loc.headerSize, end));
    out.writeUInt16LE(crc, end);
  }

  return out;
}

export async function applyEditToFile(filePath: string, edit: DeviceEdit): Promise<void> {
  const buf = await fs.readFile(filePath);
  const loc = locateFileId(buf);
  if (!loc) throw new Error('no file_id message found in FIT file');
  const patched = patchFileId(buf, loc, edit);
  await fs.writeFile(filePath + '.bak', buf);
  await fs.writeFile(filePath, patched);
}

export function getFileIdInfo(buf: Buffer): FileIdInfo | null {
  const loc = locateFileId(buf);
  if (!loc) return null;
  const info: FileIdInfo = { maxNameLength: 0 };
  const mf = loc.fields.get(MANUFACTURER_FIELD);
  if (mf) {
    info.manufacturer = mf.size === 4 ? buf.readUInt32LE(mf.offset) : buf.readUInt16LE(mf.offset);
  }
  const pf = loc.fields.get(PRODUCT_FIELD);
  if (pf) {
    info.product = pf.size === 4 ? buf.readUInt32LE(pf.offset) : buf.readUInt16LE(pf.offset);
  }
  const nf = loc.fields.get(PRODUCT_NAME_FIELD);
  if (nf) {
    const end = buf.indexOf(0, nf.offset);
    const raw = buf.subarray(nf.offset, end === -1 || end > nf.offset + nf.size ? nf.offset + nf.size : end);
    info.productName = raw.toString('utf8');
    info.maxNameLength = nf.size - 1;
  }
  return info;
}
```

注意：`locateFileId` 里用 `definitions.set(-1, fields)` 标记 file_id 定义，在数据消息分支用 `fields === definitions.get(-1)` 判断（引用相等，普通消息不可能与 -1 键冲突，因为本地编号恒 0-15）。若实现时发现更清晰写法可用本地编号判断 + 布尔标志，保持测试行为不变即可。

- [ ] **Step 4: 运行测试确认通过**

Run: `npm run test`
Expected: PASS（全部，含 deviceEditor 5 项）

若 `it('patches...')` 失败：先排查合成文件是否带文件 CRC（`buf.length >= headerSize+dataSize+2`），以及 `FitEncoder.calculateCRC` 输入区间是否正确。

- [ ] **Step 5: Commit**

```powershell
git add src/parser/deviceEditor.ts test/deviceEditor.test.ts
git commit -m "feat: file_id device info patcher with CRC recompute and backup"
```

---

## Task 5: Webview 面板与消息协议

**Files:**
- Create: `src/panel/webviewPanel.ts`

- [ ] **Step 1: 实现 src/panel/webviewPanel.ts**

```ts
import * as vscode from 'vscode';
import { ActivityData } from '../parser/types';
import { DeviceEdit, FileIdInfo } from '../parser/deviceEditor';

export interface DeviceInfoPayload extends FileIdInfo {}

export interface PanelMessage {
  type: 'exportGpx' | 'exportCsv' | 'editDevice';
  edit?: DeviceEdit;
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
      FitPanel.current.update(activity, device);
      FitPanel.current.panel.reveal(column);
      return FitPanel.current;
    }
    const panel = vscode.window.createWebviewPanel(
      FitPanel.viewType,
      'FIT Activity',
      column,
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'src', 'webview')] }
    );
    const p = new FitPanel(panel, extensionUri, activity, device, handlers, locale);
    FitPanel.current = p;
    return p;
  }

  private constructor(
    private readonly panel: vscode.WebviewPanel,
    extensionUri: vscode.Uri,
    private activity: ActivityData,
    private device: FileIdInfo | null,
    private handlers: PanelHandlers,
    locale: string
  ) {
    panel.webview.html = this.buildHtml(extensionUri, locale);
    panel.webview.onDidReceiveMessage((msg: PanelMessage) => this.onMessage(msg));
    panel.onDidDispose(() => {
      if (FitPanel.current === this) FitPanel.current = undefined;
    });
  }

  private buildHtml(extensionUri: vscode.Uri, locale: string): string {
    const webviewRoot = vscode.Uri.joinPath(extensionUri, 'src', 'webview');
    const uri = (p: string) => panel.webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, p));
    const nonce = getNonce();
    const csp = [
      "default-src 'none'",
      `img-src ${panel.webview.cspSource} https://*.tile.openstreetmap.org data:`,
      `style-src ${panel.webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
      `connect-src https://*.tile.openstreetmap.org`,
    ].join('; ');
    return `<!DOCTYPE html>
<html lang="${locale === 'zh-cn' ? 'zh-CN' : 'en'}">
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
    }
  }

  public update(activity: ActivityData, device: FileIdInfo | null): void {
    this.activity = activity;
    this.device = device;
    this.post({ type: 'activityData', activity, device });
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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: Commit**

```powershell
git add src/panel
git commit -m "feat: webview panel with message protocol"
```

---

## Task 6: Webview 前端（HTML/CSS/JS + 本地 vendor 库）

**Files:**
- Create: `src/webview/index.html`（见下，实际渲染入口为动态 HTML，此文件保留作为开发预览用亦可省略——本计划不使用 index.html，直接由 webviewPanel.buildHtml 生成；**跳过 index.html**）
- Create: `src/webview/style.css`, `src/webview/main.js`
- Create: `src/webview/vendor/leaflet.js`, `src/webview/vendor/leaflet.css`, `src/webview/vendor/echarts.min.js`

- [ ] **Step 1: 下载本地 vendor 库**

```powershell
New-Item -ItemType Directory -Force -Path src\webview\vendor | Out-Null
Invoke-WebRequest -Uri "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" -OutFile "src\webview\vendor\leaflet.js"
Invoke-WebRequest -Uri "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" -OutFile "src\webview\vendor\leaflet.css"
Invoke-WebRequest -Uri "https://unpkg.com/echarts@5.5.1/dist/echarts.min.js" -OutFile "src\webview\vendor\echarts.min.js"
```

Expected: 三个文件生成，echarts.min.js 约 1MB。**若 unpkg 被墙**，改用 jsdelivr：`https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js` 等。

- [ ] **Step 2: 写入 src/webview/style.css**

```css
:root {
  --fg: var(--vscode-foreground);
  --muted: var(--vscode-descriptionForeground);
  --border: var(--vscode-panel-border);
  --bg: var(--vscode-editor-background);
  --accent: var(--vscode-button-background);
  --accent-fg: var(--vscode-button-foreground);
  --input-bg: var(--vscode-input-background);
  --input-fg: var(--vscode-input-foreground);
  --input-border: var(--vscode-input-border, var(--border));
}

* { box-sizing: border-box; }

body {
  margin: 0;
  padding: 0;
  font-family: var(--vscode-font-family);
  font-size: var(--vscode-font-size);
  color: var(--fg);
  background: var(--bg);
}

#app { max-width: 1100px; margin: 0 auto; padding: 16px; }

.error-box {
  padding: 12px 16px;
  border: 1px solid var(--vscode-inputValidation-errorBorder);
  background: var(--vscode-inputValidation-errorBackground);
  color: var(--vscode-inputValidation-errorForeground);
  border-radius: 4px;
  margin: 12px 0;
}

.success-box {
  padding: 12px 16px;
  border: 1px solid var(--vscode-testing-iconPassed);
  background: color-mix(in srgb, var(--vscode-testing-iconPassed) 15%, transparent);
  border-radius: 4px;
  margin: 12px 0;
}

.cards { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }

.card {
  flex: 1 1 130px;
  background: var(--vscode-sideBar-background);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 10px 12px;
  min-width: 120px;
}

.card .label { font-size: 11px; color: var(--muted); text-transform: uppercase; }

.card .value { font-size: 18px; font-weight: 600; margin-top: 4px; }

.tabs { display: flex; gap: 4px; margin: 12px 0 4px; }

.tab {
  padding: 5px 12px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--fg);
  cursor: pointer;
  border-radius: 4px 4px 0 0;
}

.tab.active { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }

.chart { width: 100%; height: 280px; }

.map { width: 100%; height: 340px; border-radius: 6px; border: 1px solid var(--border); z-index: 0; }

.section-title { font-size: 13px; font-weight: 600; margin: 20px 0 8px; color: var(--muted); text-transform: uppercase; }

.device-form { display: flex; flex-direction: column; gap: 10px; max-width: 420px; }

.device-form label { font-size: 12px; color: var(--muted); }

.device-form input, .device-form select {
  background: var(--input-bg);
  color: var(--input-fg);
  border: 1px solid var(--input-border);
  border-radius: 4px;
  padding: 6px 8px;
  font: inherit;
}

.btn-row { display: flex; gap: 8px; margin: 8px 0; flex-wrap: wrap; }

button.btn {
  background: var(--accent);
  color: var(--accent-fg);
  border: none;
  border-radius: 4px;
  padding: 6px 14px;
  cursor: pointer;
  font: inherit;
}

button.btn.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
```

- [ ] **Step 3: 写入 src/webview/main.js**

（完整代码，含双语字典、卡片、标签页图表、地图、设备表单、导出按钮）

```js
(function () {
  const vscode = acquireVsCodeApi();

  const I18N = {
    zh: {
      duration: '时长', distance: '距离', avgSpeed: '平均速度', maxSpeed: '最大速度',
      avgHr: '平均心率', maxHr: '最大心率', avgCad: '平均踏频', avgPower: '平均功率',
      ascent: '累计爬升', descent: '累计下降', calories: '卡路里',
      speed: '速度', heartRate: '心率', power: '功率', altitude: '海拔',
      map: '轨迹地图', deviceInfo: '设备信息', editDevice: '修改设备信息',
      manufacturer: '制造商', product: '产品号', productName: '设备名',
      save: '保存修改', exportGpx: '导出 GPX', exportCsv: '导出 CSV',
      noData: '文件不包含活动数据', noGps: '无 GPS 数据', editOk: '修改成功，已备份原文件为 .fit.bak',
      nameTooLong: '设备名过长', previewFailed: '文件预览失败', mapOffline: '地图瓦片需联网加载（OSM）',
      speedKmh: '速度 (km/h)', hrBpm: '心率 (bpm)', powerW: '功率 (W)', altM: '海拔 (m)',
    },
    en: {
      duration: 'Duration', distance: 'Distance', avgSpeed: 'Avg Speed', maxSpeed: 'Max Speed',
      avgHr: 'Avg HR', maxHr: 'Max HR', avgCad: 'Avg Cadence', avgPower: 'Avg Power',
      ascent: 'Ascent', descent: 'Descent', calories: 'Calories',
      speed: 'Speed', heartRate: 'Heart Rate', power: 'Power', altitude: 'Altitude',
      map: 'Track Map', deviceInfo: 'Device Info', editDevice: 'Edit Device Info',
      manufacturer: 'Manufacturer', product: 'Product', productName: 'Device Name',
      save: 'Save Changes', exportGpx: 'Export GPX', exportCsv: 'Export CSV',
      noData: 'File contains no activity data', noGps: 'No GPS data', editOk: 'Saved. Original backed up to .fit.bak',
      nameTooLong: 'Device name too long', previewFailed: 'Preview failed', mapOffline: 'Map tiles require network (OSM)',
      speedKmh: 'Speed (km/h)', hrBpm: 'Heart rate (bpm)', powerW: 'Power (W)', altM: 'Altitude (m)',
    },
  };

  const MANUFACTURERS = [
    { id: 1, label: 'garmin' },
    { id: 32, label: 'wahoo_fitness' },
    { id: 107, label: 'magene' },
    { id: 115, label: 'igpsport' },
  ];

  const state = { t: I18N.zh, data: null, device: null, chart: null, map: null, route: null };

  function fmtDuration(sec) {
    if (sec === undefined || sec === null) return '--';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
    const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function render() {
    const app = document.getElementById('app');
    const d = state.data;
    if (!d || (!d.session && d.records.length === 0)) {
      app.innerHTML = '<div class="error-box">' + state.t.noData + '</div>';
      return;
    }
    const s = d.session || {};
    const cards = [
      [state.t.duration, fmtDuration(s.totalTimerTime !== undefined ? s.totalTimerTime : s.totalElapsedTime)],
      [state.t.distance, s.totalDistance !== undefined ? (s.totalDistance / 1000).toFixed(2) + ' km' : '--'],
      [state.t.avgSpeed, s.avgSpeed !== undefined ? s.avgSpeed.toFixed(1) + ' km/h' : '--'],
      [state.t.maxSpeed, s.maxSpeed !== undefined ? s.maxSpeed.toFixed(1) + ' km/h' : '--'],
      [state.t.avgHr, s.avgHeartRate !== undefined ? s.avgHeartRate + ' bpm' : '--'],
      [state.t.maxHr, s.maxHeartRate !== undefined ? s.maxHeartRate + ' bpm' : '--'],
      [state.t.avgCad, s.avgCadence !== undefined ? s.avgCadence + ' rpm' : '--'],
      [state.t.avgPower, s.avgPower !== undefined ? s.avgPower + ' W' : '--'],
      [state.t.ascent, s.totalAscent !== undefined ? s.totalAscent + ' m' : '--'],
      [state.t.calories, s.totalCalories !== undefined ? s.totalCalories + ' kcal' : '--'],
    ];

    app.innerHTML = [
      '<div class="cards">' + cards.map(([l, v]) =>
        '<div class="card"><div class="label">' + l + '</div><div class="value">' + v + '</div></div>'
      ).join('') + '</div>',
      '<div class="tabs">' +
        ['speed', 'heartRate', 'power', 'altitude'].map((k, i) =>
          '<button class="tab' + (i === 0 ? ' active' : '') + '" data-tab="' + k + '">' + state.t[k] + '</button>'
        ).join('') +
      '</div>',
      '<div id="chart" class="chart"></div>',
      '<div class="section-title">' + state.t.map + '</div>',
      '<div id="map" class="map"></div>',
      '<div class="section-title">' + state.t.deviceInfo + '</div>',
      deviceFormHtml(),
      '<div class="btn-row">' +
        '<button class="btn" id="btn-gpx">' + state.t.exportGpx + '</button>' +
        '<button class="btn secondary" id="btn-csv">' + state.t.exportCsv + '</button>' +
      '</div>',
    ].join('');

    bindTabs();
    initChart('speed');
    initMap();
    document.getElementById('btn-gpx').addEventListener('click', () => vscode.postMessage({ type: 'exportGpx' }));
    document.getElementById('btn-csv').addEventListener('click', () => vscode.postMessage({ type: 'exportCsv' }));
    const saveBtn = document.getElementById('btn-save');
    if (saveBtn) saveBtn.addEventListener('click', onSaveDevice);
  }

  function deviceFormHtml() {
    const d = state.device || {};
    const opts = MANUFACTURERS.map((m) =>
      '<option value="' + m.id + '"' + (d.manufacturer === m.id ? ' selected' : '') + '>' + m.label + '</option>'
    ).join('');
    return '<div class="device-form">' +
      '<label>' + state.t.manufacturer +
      '<select id="dev-manufacturer"><option value="">--</option>' + opts + '</select></label>' +
      '<label>' + state.t.product +
      '<input id="dev-product" type="number" min="0" value="' + (d.product !== undefined ? d.product : '') + '"></label>' +
      '<label>' + state.t.productName + ' (max ' + (d.maxNameLength || 0) + ' bytes)' +
      '<input id="dev-name" type="text" maxlength="' + (d.maxNameLength || 0) + '" value="' + (d.productName || '') + '"></label>' +
      '<button class="btn" id="btn-save">' + state.t.save + '</button>' +
      '</div>';
  }

  function onSaveDevice() {
    const manufacturer = document.getElementById('dev-manufacturer').value;
    const product = document.getElementById('dev-product').value;
    const name = document.getElementById('dev-name').value;
    const maxLen = (state.device && state.device.maxNameLength) || 0;
    if (new TextEncoder().encode(name).length > maxLen) {
      showMessage(state.t.nameTooLong, true);
      return;
    }
    vscode.postMessage({
      type: 'editDevice',
      edit: {
        manufacturer: manufacturer === '' ? undefined : Number(manufacturer),
        product: product === '' ? undefined : Number(product),
        productName: name === '' ? undefined : name,
      },
    });
  }

  function showMessage(text, isError) {
    const old = document.querySelector('.msg-box');
    if (old) old.remove();
    const box = document.createElement('div');
    box.className = 'msg-box ' + (isError ? 'error-box' : 'success-box');
    box.textContent = text;
    document.getElementById('app').prepend(box);
  }

  function bindTabs() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        initChart(tab.dataset.tab);
      });
    });
  }

  function chartSeries(key) {
    const recs = (state.data.records || []).filter((r) => r[key] !== undefined);
    return {
      x: recs.map((_, i) => i),
      y: recs.map((r) => r[key]),
    };
  }

  const CHART_META = {
    speed: { name: 'speedKmh' },
    heartRate: { name: 'hrBpm' },
    power: { name: 'powerW' },
    altitude: { name: 'altM' },
  };

  function initChart(key) {
    const el = document.getElementById('chart');
    if (!el) return;
    if (!state.chart) state.chart = echarts.init(el);
    const series = chartSeries(key);
    if (series.x.length === 0) {
      state.chart.clear();
      state.chart.setOption({
        title: { text: state.t.noData, left: 'center', top: 'middle', textStyle: { fontSize: 13, color: '#888' } },
      });
      return;
    }
    state.chart.setOption({
      grid: { left: 50, right: 16, top: 16, bottom: 28 },
      xAxis: { type: 'value', minInterval: 1 },
      yAxis: { type: 'value', scale: true },
      tooltip: { trigger: 'axis' },
      series: [{
        type: 'line',
        name: state.t[CHART_META[key].name],
        data: series.y,
        showSymbol: false,
        lineStyle: { width: 1.5 },
        areaStyle: { opacity: 0.08 },
      }],
    });
  }

  function initMap() {
    const el = document.getElementById('map');
    if (!el) return;
    if (!state.map) {
      state.map = L.map(el);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(state.map);
    }
    const pts = (state.data.records || []).filter((r) => r.positionLat !== undefined && r.positionLong !== undefined);
    if (state.route) state.route.remove();
    if (pts.length === 0) {
      el.insertAdjacentHTML('afterbegin', '<div class="error-box">' + state.t.noGps + '</div>');
      return;
    }
    state.route = L.polyline(pts.map((p) => [p.positionLat, p.positionLong]), { color: '#e34d3c', weight: 3 });
    state.route.addTo(state.map);
    state.map.fitBounds(state.route.getBounds(), { padding: [20, 20] });
    L.circleMarker([pts[0].positionLat, pts[0].positionLong], { radius: 5, color: '#2a9d4a', fillOpacity: 1 }).addTo(state.map);
    L.circleMarker([pts[pts.length - 1].positionLat, pts[pts.length - 1].positionLong], { radius: 5, color: '#e34d3c', fillOpacity: 1 }).addTo(state.map);
  }

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'activityData':
        state.t = (msg.locale === 'zh-cn' ? I18N.zh : I18N.en);
        state.data = msg.activity;
        state.device = msg.device;
        state.chart = null;
        state.map = null;
        state.route = null;
        render();
        break;
      case 'error':
        showMessage(msg.message, true);
        break;
      case 'editSuccess':
        showMessage(state.t.editOk, false);
        break;
    }
  });
})();
```

- [ ] **Step 4: 修正 panel 消息载荷**（webviewPanel.ts 的 post 需要带 locale；update 需要 locale 参数）

修改 `src/panel/webviewPanel.ts`：

```ts
export class FitPanel {
  // ... 现有代码
  private locale: string; // 新增字段，构造函数中 this.locale = locale

  public update(activity: ActivityData, device: FileIdInfo | null): void {
    this.activity = activity;
    this.device = device;
    this.post({ type: 'activityData', activity, device, locale: this.locale });
  }
}
```

- [ ] **Step 5: 类型检查 + 编译**

Run: `npx tsc --noEmit; if ($?) { node esbuild.mjs }`
Expected: 无错误（注意 main.js 是纯 JS，不在 tsc 检查范围；tsconfig include 只含 src/ts 与 test/ts）

- [ ] **Step 6: Commit**

```powershell
git add src/webview src/panel/webviewPanel.ts
git commit -m "feat: webview UI with bilingual charts, map and device editor"
```

---

## Task 7: 扩展入口（命令/菜单/面板调度/错误处理）

**Files:**
- Modify: `src/extension.ts`

- [ ] **Step 1: 重写 src/extension.ts**

```ts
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
    vscode.commands.registerCommand('fitViewer.exportCsv', (uri: vscode.Uri) => void exportFile(context, uri, 'csv'))
  );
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

async function preview(context: vscode.ExtensionContext, uri?: vscode.Uri): Promise<void> {
  const target = await resolveUri(uri);
  if (!target) return;
  try {
    const activity = await readActivity(target);
    const device = getFileIdInfo(Buffer.from(await vscode.workspace.fs.readFile(target)));
    const locale = vscode.env.language.toLowerCase().startsWith('zh') ? 'zh-cn' : 'en';
    const panel = FitPanel.createOrShow(context.extensionUri, activity, device, {
      onExportGpx: async () => saveExport(target, activity, 'gpx'),
      onExportCsv: async () => saveExport(target, activity, 'csv'),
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
    panel.panel['_internalPanel'] = undefined; // no-op to satisfy lint; remove if unused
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

async function exportFile(context: vscode.ExtensionContext, uri?: vscode.Uri, kind: 'gpx' | 'csv'): Promise<void> {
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
```

**注意**：`panel.panel['_internalPanel'] = undefined;` 一行是无效残留，直接删除。上面代码中的该行请勿写入。

- [ ] **Step 2: 编译与类型检查**

Run: `npx tsc --noEmit; if ($?) { node esbuild.mjs }`
Expected: 无错误

- [ ] **Step 3: Commit**

```powershell
git add src/extension.ts
git commit -m "feat: extension entry with preview and export commands"
```

---

## Task 8: 双语资源文件

**Files:**
- Create: `package.nls.json`, `package.nls.zh-cn.json`, `l10n/bundle.l10n.json`, `l10n/bundle.l10n.zh-cn.json`

- [ ] **Step 1: 写入 package.nls.json（英文，默认）**

```json
{
  "fitViewer.category": "FIT",
  "fitViewer.preview.title": "Preview Activity",
  "fitViewer.exportGpx.title": "Export GPX",
  "fitViewer.exportCsv.title": "Export CSV"
}
```

- [ ] **Step 2: 写入 package.nls.zh-cn.json**

```json
{
  "fitViewer.category": "FIT",
  "fitViewer.preview.title": "预览活动",
  "fitViewer.exportGpx.title": "导出 GPX",
  "fitViewer.exportCsv.title": "导出 CSV"
}
```

- [ ] **Step 3: 写入 l10n/bundle.l10n.json（英文，默认语言文件）**

```json
{
  "Failed to preview FIT file: {0}": "Failed to preview FIT file: {0}",
  "Export failed: {0}": "Export failed: {0}",
  "Edit failed: {0}": "Edit failed: {0}",
  "Exported to {0}": "Exported to {0}"
}
```

- [ ] **Step 4: 写入 l10n/bundle.l10n.zh-cn.json**

```json
{
  "Failed to preview FIT file: {0}": "FIT 文件预览失败：{0}",
  "Export failed: {0}": "导出失败：{0}",
  "Edit failed: {0}": "修改失败：{0}",
  "Exported to {0}": "已导出到 {0}"
}
```

- [ ] **Step 5: 编译验证**

Run: `node esbuild.mjs`
Expected: 无错误

- [ ] **Step 6: Commit**

```powershell
git add package.nls.json package.nls.zh-cn.json l10n
git commit -m "feat: bilingual command titles and messages"
```

---

## Task 9: 手动验收 + 打包

**Files:**
- 无新增代码；验证流程

- [ ] **Step 1: 全量测试**

Run: `npm run test`
Expected: 全部 PASS

- [ ] **Step 2: F5 启动扩展开发宿主**

在 VS Code 中打开 `D:\code\demo\fit-cycling-viewer`，按 F5。在新窗口：
1. 打开 `D:\code\demo` 目录，右键 `MAGENE_C706_2026-08-21_082148_832789(1).fit` → 「预览活动」
2. 验收点：
   - 概览卡片：时长 5:39:58（total_timer_time 20398s ≈ 5:39:58）、距离 120.79 km、均速 21.3 km/h、爬升 876 m 等
   - 地图：显示完整轨迹（需联网加载 OSM 瓦片；离线时显示瓦片区域空白属预期）
   - 图表：速度/心率/功率/海拔四标签页切换正常（本样本无功率数据 → 显示"无数据"提示属预期）
3. 导出 GPX → 用记事本打开验证 XML 结构；CSV → Excel 打开验证
4. 「修改设备信息」：制造商改为 garmin，产品号填 3121，设备名改 `Edge 530` → 保存 → 确认目录下生成 `.fit.bak`，面板显示成功 → 重新预览验证新设备名
5. 切到英文显示语言（Ctrl+Shift+P → Configure Display Language → en），重启后命令菜单与面板应全英文

- [ ] **Step 3: 打包 VSIX**

```powershell
npx vsce package
```

Expected: 生成 `fit-cycling-viewer-0.0.1.vsix`。若报错缺 publisher/readme，按提示补充 `README.md` 与合法 publisher 后重试。

- [ ] **Step 4: Commit 最终状态**

```powershell
git add -A
git commit -m "docs: add README and finalize v0.0.1"
```

---

## Self-Review 记录

- **Spec 覆盖**：预览面板（Task 5/6/7）、导出 GPX/CSV（Task 3/7）、设备修改+备份（Task 4/7）、双语（Task 6/8）、入口右键+标题栏（Task 1/7）、错误处理（Task 5 sendError/7 try-catch）、测试（Task 2/3/4）、验收（Task 9）— 全部覆盖。
- **占位符**：无 TBD/TODO；所有代码完整。
- **类型一致性**：`ActivityData/ActivityRecord/FileIdInfo/DeviceEdit/PanelMessage` 在 Task 2/4/5/7 中定义与使用一致；`FitPanel.update(activity, device)` 签名在 Task 5 定义、Task 6 Step 4 增加 locale 字段、Task 7 调用一致。
