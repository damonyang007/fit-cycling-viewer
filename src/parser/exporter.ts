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

function formatCsvValue(k: keyof ActivityRecord, v: number | string): string {
  if (typeof v === 'string') return v;
  if (k === 'positionLat' || k === 'positionLong') return v.toFixed(6);
  return String(Math.round(v * 100) / 100);
}

export function toCsv(activity: ActivityData): string {
  const header = CSV_COLUMNS.map(([, h]) => h).join(',');
  const rows = activity.records.map((r) =>
    CSV_COLUMNS.map(([k]) => {
      const v = r[k];
      if (v === undefined) return '';
      return formatCsvValue(k, v);
    }).join(',')
  );
  return [header, ...rows].join('\n') + '\n';
}
