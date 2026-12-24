export type HardwareId =
  | 'pot'
  | 'soil_probe'
  | 'dht11'
  | 'reservoir'
  | 'water_sensor'
  | 'pump'
  | 'tubing'
  | 'relay'
  | 'esp32';

export type CameraPresetId = 'overview' | 'soil' | 'reservoir' | 'electronics';

export type NavTab = 'monitor' | 'alerts' | 'safety' | 'docs' | 'twin';

export type AdapterMode = 'mock' | 'websocket' | 'rest' | 'supabase';

export type FaultType = 'none' | 'stuck_moisture' | 'out_of_range_temp' | 'sensor_disconnect';

export type AlertSeverity = 'info' | 'warning' | 'critical' | 'resolved';

export type SimSpeed = 0 | 1 | 2 | 5;

export interface TelemetryReading {
  timestamp: number;
  label: string;
  soilMoisture: number; // % (0 - 100)
  rawAdc: number; // Simulated 12-bit ESP32 ADC (1400 wet - 3400 dry)
  temperature: number; // °C
  humidity: number; // % RH (0 - 100)
  reservoirLevel: number; // % (0 - 100)
  pumpOn: boolean;
  pumpRuntimeSec: number; // Current continuous run duration in seconds
  totalPumpCyclesToday: number;
  stressEventsToday: number;
  idealBandPercent: number;
  packetCount: number;
  healthScore: number; // 0 - 100
  wifiConnected: boolean;
  faults: {
    moistureStuck: boolean;
    tempOutOfRange: boolean;
    humidityOutOfRange: boolean;
    sensorDisconnected: boolean;
    dryRunBlocked: boolean;
    maxRuntimeTriggered: boolean;
  };
  wifiRssi: number; // dBm
}

export interface PlantProfile {
  id: string;
  name: string;
  botanicalExample: string;
  minMoisture: number; // Auto-start watering threshold (%)
  maxMoisture: number; // Target stop threshold (%)
  idealTempRange: [number, number]; // °C
  idealHumidityRange: [number, number]; // % RH
  dryingRateMultiplier: number;
}

export interface SafetyConfig {
  minReservoirPercent: number; // Dry-run cutoff threshold (%)
  maxPumpRuntimeSec: number; // Continuous runtime safety limit (seconds)
  autoMode: boolean; // Automatic watering vs manual control
}

export interface AlertEvent {
  id: string;
  timestamp: number;
  timeStr: string;
  severity: AlertSeverity;
  category: 'soil' | 'reservoir' | 'pump' | 'sensor' | 'system';
  title: string;
  message: string;
  telegramSent: boolean;
}

export interface HardwareSpec {
  id: HardwareId;
  name: string;
  shortLabel: string;
  model: string;
  gpio: string;
  voltage: string;
  role: string;
  description: string;
  focusPreset: CameraPresetId;
  labelAnchor: [number, number, number];
}

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface PredictionResult {
  nextWateringMinutes: number | null; // null if calibrating
  dryingRatePerHour: number; // positive = losing moisture %/hr
  dryingSlopePerSec: number; // e.g. -0.04 %/s
  rSquared: number; // 0 - 1 fit quality
  modelNote: string;
  confidenceLabel: 'High (Linear Fit)' | 'Moderate' | 'Calibrating';
}

export interface AdapterConfig {
  wsUrl: string;
  restEndpoint: string;
  pollIntervalMs: number;
  supabaseUrl: string;
  supabaseTable: string;
}

export interface TelemetryAdapter {
  readonly mode: AdapterMode;
  start: (onReading: (reading: TelemetryReading) => void, onStatus: (status: ConnectionStatus) => void) => void;
  stop: () => void;
  setPumpManual?: (on: boolean) => void;
  injectFault?: (fault: FaultType) => void;
  setReservoirLevel?: (level: number) => void;
  setSoilMoisture?: (level: number) => void;
}

export type ConnectionStatus = 'simulated' | 'connecting' | 'connected' | 'fallback' | 'error';
