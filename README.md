# FIT Cycling Data Viewer

VS Code extension to preview, export and fix `.fit` activity files from Magene (迈金) and iGPSPORT bike computers. Works with any standard Garmin FIT file.

## Features

- **Preview** — right-click a `.fit` file and choose *Preview Activity*: summary cards (duration, distance, speed, heart rate, cadence, power, ascent), interactive charts (speed / HR / power / altitude) and a track map (OpenStreetMap).
- **Export** — GPX (for Strava / 行者) and CSV (for Excel).
- **Fix device info** — edit manufacturer / product / device name in the file header and save (original backed up as `.fit.bak`). Useful when third-party apps reject Magene files.
- **Bilingual** — follows the VS Code display language (English / 中文).

## Usage

1. Right-click a `.fit` file in the Explorer → `FIT: Preview Activity` (or use the editor title bar icon).
2. In the preview panel: switch chart tabs, export GPX/CSV, or edit device info.

## Development

```powershell
nvm use 22.20.0      # Node >= 20 required
npm install
npm run test         # unit tests
npm run compile      # build
npm run package      # produce .vsix
```

Press F5 to launch an Extension Development Host.

## License

MIT
