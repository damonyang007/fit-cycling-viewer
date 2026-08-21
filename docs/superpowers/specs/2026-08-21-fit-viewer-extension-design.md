# FIT 骑行数据查看器 — 设计文档

日期：2026-08-21
状态：已确认

## 目标

开发一个 VS Code 扩展，用于查看、导出和修复迈金（Magene）与 iGPSPORT 码表导出的 `.fit` 文件。两品牌码表均输出标准 Garmin FIT 格式，因此一套解析逻辑天然兼容。

## 范围

### 阶段 1（本次实现）

1. **图形化预览面板**（Webview）
   - 活动概览卡片：时长、距离、平均速度、最大速度、心率（平均/最大）、功率（平均/最大）、爬升、卡路里
   - Leaflet 地图显示 GPS 轨迹（离线打包，OSM 瓦片需网络）
   - ECharts 曲线图，标签页切换：速度 / 心率 / 功率 / 海拔
2. **导出**
   - GPX：轨迹点（含时间、坐标、海拔）
   - CSV：逐条 record 数据（时间、坐标、速度、心率、功率、踏频、海拔等）
3. **设备信息修复**
   - 查看 file_id 消息：制造商、产品号、序列号、设备名
   - 编辑制造商/产品号/设备名后重编码写回
   - 写回前自动备份原文件为 `<原名>.fit.bak`
   - 用途：解决黑鸟等第三方 APP 导入迈金文件失败的问题
4. **中英双语**：跟随 VS Code 显示语言自动切换（vscode.l10n）
5. **入口**：
   - 资源管理器右键菜单「预览 FIT 活动」「导出 GPX」「导出 CSV」
   - 编辑器标题栏图标按钮打开预览

### 阶段 2（后续，不纳入本次）

- iGPSPORT 官方开放平台 OAuth 登录 + 云端活动列表拉取（需用户自行申请开发者权限）
- 迈金账号登录：无官方 API，不支持

## 技术选型

| 项 | 选择 | 理由 |
|---|---|---|
| 语言 | TypeScript | VS Code 扩展标准 |
| FIT 解析/编码 | `fit-file-parser`（含 `FitParser` + `FitEncoder`） | 成熟库，编码器直接支持设备信息修改 |
| 地图 | Leaflet 本地打包 | 轻量，支持 OSM 瓦片 |
| 图表 | ECharts 本地打包 | 曲线图交互好，中英文档全 |
| Webview | 无框架原生 HTML/JS | 减少构建复杂度 |
| 打包 | esbuild | VS Code 官方脚手架默认 |
| 测试 | Mocha（vscode-test）+ 单元测试 | 官方脚手架默认 |

## 架构

```
fit-cycling-viewer/
├── src/
│   ├── extension.ts          # 入口：命令注册、右键菜单、编辑器按钮、语言初始化
│   ├── parser/
│   │   ├── fitParser.ts      # fit-file-parser 封装 → 统一数据模型（ActivityData）
│   │   ├── exporter.ts       # GPX / CSV 导出
│   │   └── deviceEditor.ts   # 制造商/产品/设备名修改（FitEncoder 重编码 + .bak 备份）
│   ├── panel/
│   │   └── webviewPanel.ts   # Webview 面板生命周期、postMessage 协议
│   ├── webview/
│   │   ├── index.html        # 面板 UI（卡片 + 地图 + 图表标签页 + 操作按钮）
│   │   ├── main.js           # 渲染逻辑：接收数据、渲染图表/地图、发送操作请求
│   │   └── vendor/           # leaflet.js、echarts.min.js（本地打包，离线可用）
│   └── i18n/                 # vscode.l10n 语言包
├── test/
│   ├── fixtures/
│   │   └── sample.fit        # MAGENE_C706 导出文件（脱敏样本）
│   └── *.test.ts             # 解析/导出/设备修改单元测试
└── package.json              # contributes: commands + menus (explorer/context, editor/title)，不注册 customEditor
```

## 数据流

```
.fit 文件（右键/命令）
   ↓ 读取文件内容（Buffer）
fitParser.parse() → ActivityData 统一模型
   ├── fileId（设备信息）
   ├── session（活动概览统计）
   └── records[]（逐秒数据点）
   ↓ postMessage → Webview
渲染：概览卡片 + Leaflet 轨迹 + ECharts 曲线
   ↓ 用户操作（按钮）
导出：exporter 直接读取已解析数据生成 GPX/CSV 文件（另存对话框）
修改设备：deviceEditor → FitEncoder 重编码 → 写回原文件（先备份 .bak）
```

### postMessage 协议

| 方向 | 类型 | 载荷 |
|---|---|---|
| ext → web | `activityData` | 完整 ActivityData JSON |
| ext → web | `error` | `{ message }` |
| web → ext | `exportGpx` / `exportCsv` | `{}`（扩展持有数据） |
| web → ext | `editDevice` | `{ manufacturer?, product?, deviceName? }` |
| web → ext | `editResult` | 无（成功后 ext 推送确认 + 刷新预览） |

## 错误处理

- 非 FIT 文件 / 解析失败 → Webview 显示可读错误（中英双语），扩展不崩溃
- 无 GPS 数据 → 地图区域显示提示，图表正常
- 写入前检查文件权限；写回失败 → 提示并确保 .bak 备份完好
- 编码异常（FitEncoder 不支持字段）→ 只修改 file_id 消息，其余保持原样

## 测试

- `fitParser`：用 `test/fixtures/sample.fit`（来自用户 MAGENE_C706 真实导出文件）验证：概览统计正确、records 数量 > 0、含 GPS/心率/功率字段
- `exporter`：GPX 为合法 XML 且轨迹点数与 records 一致；CSV 表头与行数正确
- `deviceEditor`：修改制造商后重解析验证字段已变；原文件存在 `.bak` 备份；损坏输入抛可读错误
- 手动验收：`npm run compile` + F5 调试，对真实文件执行预览/导出/修改

## 验收标准

1. 右键 `.fit` 文件可打开预览，卡片数据与迈金 APP 显示一致（允许单位换算误差）
2. 地图显示完整轨迹，图表四标签页正常
3. 导出 GPX 可被 Strava/行者导入；CSV 可被 Excel 打开
4. 修改设备名后文件可被黑鸟 APP 导入（验证修改生效）
5. VS Code 语言切为 English 时界面全英文
