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

export interface LapInfo {
  startTime?: string;
  totalTimerTime?: number;
  totalDistance?: number;
  avgSpeed?: number;
  maxSpeed?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  avgPower?: number;
  totalAscent?: number;
}

export interface ActivityData {
  fileId: FileIdInfo | null;
  session: SessionInfo | null;
  records: ActivityRecord[];
  laps: LapInfo[];
}
