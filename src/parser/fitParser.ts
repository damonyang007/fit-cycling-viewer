import FitParser from 'fit-file-parser';
import { ActivityData, ActivityRecord, FileIdInfo, SessionInfo } from './types';

export function parseFit(buffer: Buffer): Promise<ActivityData> {
  return new Promise((resolve, reject) => {
    // fit-file-parser's d.ts requires Buffer<ArrayBuffer>
    const content: Buffer<ArrayBuffer> = buffer as Buffer<ArrayBuffer>;
    const parser = new FitParser({
      mode: 'both',
      speedUnit: 'km/h',
      lengthUnit: 'm',
      elapsedRecordField: true,
    });
    parser.parse(content, (err, data) => {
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

function dateStr(v: any): string | undefined {
  return v instanceof Date ? v.toISOString() : typeof v === 'string' ? v : undefined;
}

function toFileId(f: any): FileIdInfo | null {
  if (!f) return null;
  return {
    type: typeof f.type === 'string' ? f.type : undefined,
    manufacturer: typeof f.manufacturer === 'string' ? f.manufacturer : undefined,
    product: typeof f.product === 'number' ? f.product : undefined,
    serialNumber: typeof f.serial_number === 'number' ? f.serial_number : undefined,
    timeCreated: dateStr(f.time_created),
    productName: typeof f.product_name === 'string' ? f.product_name : undefined,
  };
}

function toSession(s: any): SessionInfo | null {
  if (!s) return null;
  return {
    startTime: dateStr(s.start_time),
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
    timestamp: dateStr(r.timestamp),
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
