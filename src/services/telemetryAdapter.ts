import type {
  AdapterConfig,
  AdapterMode,
  ConnectionStatus,
  FaultType,
  PlantProfile,
  SafetyConfig,
  SimSpeed,
  TelemetryAdapter,
  TelemetryReading,
} from '../types/hydro';

function formatClock(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function moistureToRawAdc(moisture: number): number {
  // Capacitive Soil Moisture Sensor v1.2 (ESP32 12-bit ADC: ~3400 dry, ~1400 wet)
  return Math.round(clamp(3400 - (moisture / 100) * 2000, 1200, 4095));
}

export function computeHealthScore(
  moisture: number,
  temp: number,
  humidity: number,
  reservoir: number,
  profile: PlantProfile,
  hasSensorFault: boolean,
): number {
  let moistureScore = 45;
  if (moisture < profile.minMoisture) {
    moistureScore = Math.max(8, 45 - (profile.minMoisture - moisture) * 1.45);
  } else if (moisture > profile.maxMoisture + 12) {
    moistureScore = Math.max(15, 45 - (moisture - (profile.maxMoisture + 12)) * 1.2);
  } else if (moisture > profile.maxMoisture) {
    moistureScore = 45 - (moisture - profile.maxMoisture) * 0.6;
  }

  let tempScore = 25;
  if (temp < profile.idealTempRange[0]) {
    tempScore = Math.max(5, 25 - (profile.idealTempRange[0] - temp) * 2.2);
  } else if (temp > profile.idealTempRange[1]) {
    tempScore = Math.max(5, 25 - (temp - profile.idealTempRange[1]) * 2.0);
  }

  let humidityScore = 20;
  if (humidity < profile.idealHumidityRange[0]) {
    humidityScore = Math.max(4, 20 - (profile.idealHumidityRange[0] - humidity) * 0.45);
  } else if (humidity > profile.idealHumidityRange[1]) {
    humidityScore = Math.max(8, 20 - (humidity - profile.idealHumidityRange[1]) * 0.35);
  }

  const reservoirScore = reservoir < 15 ? 2 : reservoir < 30 ? 6 : 10;
  const penalty = hasSensorFault ? 22 : 0;
  return Math.round(clamp(moistureScore + tempScore + humidityScore + reservoirScore - penalty, 0, 100));
}

export interface MockSimulatorHooks {
  getProfile: () => PlantProfile;
  getSafetyConfig: () => SafetyConfig;
  getSimSpeed: () => SimSpeed;
  getAutoEvaporate: () => boolean;
  onAlert: (
    severity: 'info' | 'warning' | 'critical' | 'resolved',
    category: 'soil' | 'reservoir' | 'pump' | 'sensor' | 'system',
    title: string,
    message: string,
    telegramSent?: boolean,
  ) => void;
}

export class MockTelemetryAdapter implements TelemetryAdapter {
  readonly mode: AdapterMode = 'mock';
  private timer: number | null = null;
  private hooks: MockSimulatorHooks;

  private soilMoisture = 55.0;
  private temperature = 27.5;
  private humidity = 58.0;
  private reservoirLevel = 56.0;
  private pumpOn = false;
  private pumpRuntimeSec = 0;
  private totalPumpCyclesToday = 3;
  private stressEventsToday = 0;
  private packetCount = 24;
  private idealSamples = 22;
  private totalSamples = 24;
  private wifiConnected = true;
  private faultMode: FaultType = 'none';
  private stuckMoistureValue = 55.0;
  private tickCount = 0;
  private lastDryRunAlert = false;
  private lastMaxRuntimeAlert = false;
  private lastLowSoilAlert = false;
  private lastFaultAlert: FaultType = 'none';
  private tempOverride: number | null = null;
  private humidityOverride: number | null = null;

  constructor(hooks: MockSimulatorHooks) {
    this.hooks = hooks;
  }

  /**
   * Generates a realistic multi-cycle sawtooth seed history matching active automatic
   * irrigation windows (pumpOn: true creates sky-blue shaded bands on the chart).
   */
  public generateSeedHistory(count = 34): TelemetryReading[] {
    const now = Date.now();
    const profile = this.hooks.getProfile();
    const history: TelemetryReading[] = [];
    let m = 53.0;
    let r = 74.0;
    let pOn = false;
    let runtime = 0;

    for (let i = count - 1; i >= 0; i--) {
      const ts = now - i * 20_000;
      const t = 27.5 + Math.sin(i * 0.25) * 0.4;
      const h = 58.0 - Math.sin(i * 0.25) * 1.1;

      if (!pOn && m <= profile.minMoisture + 1.5) {
        pOn = true;
        runtime = 0;
      } else if (pOn && m >= profile.maxMoisture - 1.5) {
        pOn = false;
        runtime = 0;
      }

      if (pOn) {
        m = clamp(m + 8.5, 0, 100);
        r = clamp(r - 1.9, 25, 100);
        runtime += 3;
      } else {
        m = clamp(m - 2.6 * profile.dryingRateMultiplier, 28, 95);
        runtime = 0;
      }

      history.push({
        timestamp: ts,
        label: formatClock(ts),
        soilMoisture: Number(m.toFixed(1)),
        rawAdc: moistureToRawAdc(m),
        temperature: Number(t.toFixed(1)),
        humidity: Number(h.toFixed(0)),
        reservoirLevel: Number(r.toFixed(0)),
        pumpOn: pOn,
        pumpRuntimeSec: runtime,
        totalPumpCyclesToday: 3,
        stressEventsToday: 0,
        idealBandPercent: 100,
        packetCount: count - i,
        healthScore: computeHealthScore(m, t, h, r, profile, false),
        wifiConnected: true,
        faults: {
          moistureStuck: false,
          tempOutOfRange: false,
          humidityOutOfRange: false,
          sensorDisconnected: false,
          dryRunBlocked: false,
          maxRuntimeTriggered: false,
        },
        wifiRssi: -52 - (i % 5),
      });
    }

    // Leave live state around mid-dry phase so user sees the automatic cycle trigger shortly
    this.soilMoisture = 42.5;
    this.reservoirLevel = 58.0;
    this.stuckMoistureValue = 42.5;
    this.packetCount = count;
    return history;
  }

  start(
    onReading: (reading: TelemetryReading) => void,
    onStatus: (status: ConnectionStatus) => void,
  ): void {
    this.stop();
    onStatus('simulated');

    const step = () => {
      const speed = this.hooks.getSimSpeed();
      if (speed === 0) return;

      this.tickCount += 1;
      this.packetCount += 1;
      const profile = this.hooks.getProfile();
      const safety = this.hooks.getSafetyConfig();
      const autoEvaporate = this.hooks.getAutoEvaporate();

      const wave = Math.sin(this.tickCount * 0.14);
      const naturalTemp = clamp(27.5 + wave * 0.8 + (Math.random() - 0.5) * 0.12, 16, 42);
      const naturalHum = clamp(58.0 - wave * 2.2 + (Math.random() - 0.5) * 0.3, 24, 92);

      let temp = this.tempOverride ?? naturalTemp;
      let humidity = this.humidityOverride ?? naturalHum;
      let moistureStuck = false;
      let tempOutOfRange = false;
      let humidityOutOfRange = false;
      let sensorDisconnected = false;

      if (this.faultMode === 'stuck_moisture') {
        moistureStuck = true;
      } else if (this.faultMode === 'out_of_range_temp') {
        temp = 68.4;
        tempOutOfRange = true;
      } else if (this.faultMode === 'sensor_disconnect') {
        temp = -99.9;
        humidity = -1;
        tempOutOfRange = true;
        humidityOutOfRange = true;
        sensorDisconnected = true;
      }

      if (this.faultMode !== this.lastFaultAlert) {
        this.lastFaultAlert = this.faultMode;
        if (this.faultMode === 'stuck_moisture') {
          this.stressEventsToday += 1;
          this.hooks.onAlert(
            'warning',
            'sensor',
            'Soil Probe Fault Detected',
            'ADC reading on GPIO 34 stuck unchanged. Check capacitive sensor wiring.',
            true,
          );
        } else if (this.faultMode === 'out_of_range_temp' || this.faultMode === 'sensor_disconnect') {
          this.stressEventsToday += 1;
          this.hooks.onAlert(
            'critical',
            'sensor',
            'DHT11 Climate Fault',
            'DHT11 data pin returned out-of-range / timeout. Safe hold engaged.',
            true,
          );
        } else {
          this.hooks.onAlert(
            'resolved',
            'sensor',
            'All Sensors Nominal',
            'ADC soil probe and DHT11 climate bus returned valid readings.',
            false,
          );
        }
      }

      const dryRunBlocked = this.reservoirLevel <= safety.minReservoirPercent;
      if (dryRunBlocked && this.pumpOn) {
        this.pumpOn = false;
        this.pumpRuntimeSec = 0;
        this.stressEventsToday += 1;
        this.hooks.onAlert(
          'critical',
          'reservoir',
          'Dry-Run Protection Triggered',
          `Pump stopped automatically: reservoir at ${this.reservoirLevel.toFixed(0)}% (limit ≤${safety.minReservoirPercent}%).`,
          true,
        );
      }

      if (dryRunBlocked && !this.lastDryRunAlert) {
        this.lastDryRunAlert = true;
        this.hooks.onAlert(
          'critical',
          'reservoir',
          'Water Tank Low',
          `Tank level fell to ${this.reservoirLevel.toFixed(0)}%. Refill required to resume irrigation.`,
          true,
        );
      } else if (!dryRunBlocked && this.lastDryRunAlert) {
        this.lastDryRunAlert = false;
        this.hooks.onAlert(
          'resolved',
          'reservoir',
          'Water Tank Refilled',
          `Tank level restored to ${this.reservoirLevel.toFixed(0)}%. Pump interlock armed.`,
          false,
        );
      }

      let maxRuntimeTriggered = false;
      if (this.pumpOn) {
        this.pumpRuntimeSec += 1.0 * speed;
        if (this.pumpRuntimeSec >= safety.maxPumpRuntimeSec) {
          this.pumpOn = false;
          this.pumpRuntimeSec = 0;
          maxRuntimeTriggered = true;
          this.stressEventsToday += 1;
          if (!this.lastMaxRuntimeAlert) {
            this.lastMaxRuntimeAlert = true;
            this.hooks.onAlert(
              'warning',
              'pump',
              `${safety.maxPumpRuntimeSec}s Safety Cutoff Triggered`,
              `Pump forced OFF after continuous ${safety.maxPumpRuntimeSec}s run to prevent over-watering.`,
              true,
            );
          }
        }
      } else {
        this.pumpRuntimeSec = 0;
        this.lastMaxRuntimeAlert = false;
      }

      // Automatic closed-loop hysteresis control
      if (safety.autoMode && !sensorDisconnected && !moistureStuck) {
        if (!this.pumpOn && this.soilMoisture < profile.minMoisture) {
          if (!dryRunBlocked) {
            this.pumpOn = true;
            this.pumpRuntimeSec = 0;
            this.totalPumpCyclesToday += 1;
            this.hooks.onAlert(
              'info',
              'pump',
              'Auto Watering Started',
              `Soil dipped to ${this.soilMoisture.toFixed(0)}% (<${profile.minMoisture}%). Relay closed.`,
              true,
            );
          }
        } else if (this.pumpOn && this.soilMoisture >= profile.maxMoisture) {
          this.pumpOn = false;
          this.pumpRuntimeSec = 0;
          this.hooks.onAlert(
            'resolved',
            'soil',
            'Wet Target Reached',
            `Soil reached ${this.soilMoisture.toFixed(0)}% (≥${profile.maxMoisture}%). Pump switched OFF.`,
            true,
          );
        }
      }

      if (this.soilMoisture < profile.minMoisture && !this.lastLowSoilAlert && !this.pumpOn) {
        this.lastLowSoilAlert = true;
        this.stressEventsToday += 1;
        this.hooks.onAlert(
          'warning',
          'soil',
          'Low Soil Moisture',
          `Soil dropped to ${this.soilMoisture.toFixed(0)}% below ${profile.name} threshold (${profile.minMoisture}%).`,
          true,
        );
      } else if (this.soilMoisture >= profile.minMoisture + 4) {
        this.lastLowSoilAlert = false;
      }

      // Physics update scaled cleanly by simulation speed
      if (this.pumpOn && !dryRunBlocked) {
        this.soilMoisture = clamp(this.soilMoisture + 2.8 * speed, 0, 100);
        this.reservoirLevel = clamp(this.reservoirLevel - 0.65 * speed, 0, 100);
      } else if (autoEvaporate) {
        const dryStep = 0.72 * speed * profile.dryingRateMultiplier;
        this.soilMoisture = clamp(this.soilMoisture - dryStep + (Math.random() - 0.5) * 0.15, 5, 95);
        this.reservoirLevel = clamp(this.reservoirLevel - 0.02 * speed, 0, 100);
      }

      const reportedMoisture = moistureStuck ? this.stuckMoistureValue : this.soilMoisture;
      const hasFault = moistureStuck || tempOutOfRange || humidityOutOfRange || sensorDisconnected;

      this.totalSamples += 1;
      if (
        reportedMoisture >= profile.minMoisture &&
        reportedMoisture <= profile.maxMoisture &&
        !hasFault
      ) {
        this.idealSamples += 1;
      }

      const reading: TelemetryReading = {
        timestamp: Date.now(),
        label: formatClock(Date.now()),
        soilMoisture: Number(reportedMoisture.toFixed(1)),
        rawAdc: moistureToRawAdc(reportedMoisture),
        temperature: Number(temp.toFixed(1)),
        humidity: Number(humidity.toFixed(0)),
        reservoirLevel: Number(this.reservoirLevel.toFixed(0)),
        pumpOn: this.pumpOn,
        pumpRuntimeSec: Number(this.pumpRuntimeSec.toFixed(1)),
        totalPumpCyclesToday: this.totalPumpCyclesToday,
        stressEventsToday: this.stressEventsToday,
        idealBandPercent: Math.round((this.idealSamples / Math.max(1, this.totalSamples)) * 100),
        packetCount: this.packetCount,
        healthScore: computeHealthScore(
          reportedMoisture,
          naturalTemp,
          naturalHum,
          this.reservoirLevel,
          profile,
          hasFault,
        ),
        wifiConnected: this.wifiConnected,
        faults: {
          moistureStuck,
          tempOutOfRange,
          humidityOutOfRange,
          sensorDisconnected,
          dryRunBlocked,
          maxRuntimeTriggered,
        },
        wifiRssi: this.wifiConnected ? -52 - Math.round(Math.random() * 6) : -99,
      };

      onReading(reading);
    };

    step();
    this.timer = window.setInterval(step, 1000);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  setPumpManual(on: boolean): void {
    const safety = this.hooks.getSafetyConfig();
    if (on && this.reservoirLevel <= safety.minReservoirPercent) {
      this.hooks.onAlert(
        'critical',
        'reservoir',
        'Manual Pump Blocked',
        `Dry-run protection blocked pump start (${this.reservoirLevel.toFixed(0)}% ≤ ${safety.minReservoirPercent}%).`,
        true,
      );
      this.pumpOn = false;
      return;
    }
    this.pumpOn = on;
    if (on) {
      this.pumpRuntimeSec = 0;
      this.totalPumpCyclesToday += 1;
      this.hooks.onAlert('info', 'pump', 'Pump Switched ON', 'Relay energized manually.', false);
    } else {
      this.pumpRuntimeSec = 0;
      this.hooks.onAlert('info', 'pump', 'Pump Switched OFF', 'Relay opened manually.', false);
    }
  }

  triggerCutoffTest(): void {
    const safety = this.hooks.getSafetyConfig();
    if (this.reservoirLevel <= safety.minReservoirPercent) {
      this.reservoirLevel = 65;
    }
    this.pumpOn = true;
    this.pumpRuntimeSec = Math.max(0, safety.maxPumpRuntimeSec - 1);
    this.hooks.onAlert(
      'info',
      'pump',
      'Safety Cutoff Test Armed',
      `Simulating continuous run near ${safety.maxPumpRuntimeSec}s cutoff limit.`,
      false,
    );
  }

  injectFault(fault: FaultType): void {
    this.faultMode = fault;
    if (fault === 'stuck_moisture') {
      this.stuckMoistureValue = this.soilMoisture;
    }
  }

  setReservoirLevel(level: number): void {
    this.reservoirLevel = clamp(level, 0, 100);
  }

  setSoilMoisture(level: number): void {
    this.soilMoisture = clamp(level, 0, 100);
    if (this.faultMode === 'stuck_moisture') {
      this.stuckMoistureValue = this.soilMoisture;
    }
  }

  setTempOverride(val: number | null): void {
    this.tempOverride = val;
    if (val !== null) this.temperature = val;
  }

  setHumidityOverride(val: number | null): void {
    this.humidityOverride = val;
    if (val !== null) this.humidity = val;
  }

  toggleWifi(): void {
    this.wifiConnected = !this.wifiConnected;
    this.hooks.onAlert(
      this.wifiConnected ? 'resolved' : 'warning',
      'system',
      this.wifiConnected ? 'Wi-Fi Reconnected' : 'Wi-Fi Signal Dropped',
      this.wifiConnected
        ? 'ESP32 telemetry uplink restored.'
        : 'Operating autonomously on local edge loop until Wi-Fi returns.',
      false,
    );
  }
}

export class WebSocketTelemetryAdapter implements TelemetryAdapter {
  readonly mode: AdapterMode = 'websocket';
  private socket: WebSocket | null = null;
  private config: AdapterConfig;

  constructor(config: AdapterConfig) {
    this.config = config;
  }

  start(
    onReading: (reading: TelemetryReading) => void,
    onStatus: (status: ConnectionStatus) => void,
  ): void {
    this.stop();
    if (!this.config.wsUrl || !/^wss?:\/\//i.test(this.config.wsUrl)) {
      onStatus('fallback');
      return;
    }
    try {
      onStatus('connecting');
      this.socket = new WebSocket(this.config.wsUrl);
      this.socket.onopen = () => onStatus('connected');
      this.socket.onerror = () => onStatus('fallback');
      this.socket.onclose = () => onStatus('fallback');
      this.socket.onmessage = (ev) => {
        try {
          const p = JSON.parse(String(ev.data)) as Partial<TelemetryReading>;
          if (typeof p.soilMoisture === 'number') {
            onReading({
              timestamp: p.timestamp ?? Date.now(),
              label: formatClock(p.timestamp ?? Date.now()),
              soilMoisture: p.soilMoisture,
              rawAdc: p.rawAdc ?? moistureToRawAdc(p.soilMoisture),
              temperature: p.temperature ?? 27.5,
              humidity: p.humidity ?? 58,
              reservoirLevel: p.reservoirLevel ?? 60,
              pumpOn: Boolean(p.pumpOn),
              pumpRuntimeSec: p.pumpRuntimeSec ?? 0,
              totalPumpCyclesToday: p.totalPumpCyclesToday ?? 0,
              stressEventsToday: p.stressEventsToday ?? 0,
              idealBandPercent: p.idealBandPercent ?? 100,
              packetCount: p.packetCount ?? 0,
              healthScore: p.healthScore ?? 85,
              wifiConnected: true,
              faults: p.faults ?? {
                moistureStuck: false,
                tempOutOfRange: false,
                humidityOutOfRange: false,
                sensorDisconnected: false,
                dryRunBlocked: false,
                maxRuntimeTriggered: false,
              },
              wifiRssi: p.wifiRssi ?? -55,
            });
          }
        } catch {
          // Ignore malformed telemetry frame
        }
      };
    } catch {
      onStatus('fallback');
    }
  }

  stop(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}

export class RestPollingAdapter implements TelemetryAdapter {
  readonly mode: AdapterMode = 'rest';
  private timer: number | null = null;
  private config: AdapterConfig;

  constructor(config: AdapterConfig) {
    this.config = config;
  }

  start(
    onReading: (reading: TelemetryReading) => void,
    onStatus: (status: ConnectionStatus) => void,
  ): void {
    this.stop();
    if (!this.config.restEndpoint) {
      onStatus('fallback');
      return;
    }
    const poll = async () => {
      try {
        const res = await fetch(this.config.restEndpoint, { signal: AbortSignal.timeout(2500) });
        if (!res.ok) throw new Error('Non-2xx');
        const data = (await res.json()) as TelemetryReading;
        onStatus('connected');
        onReading({
          ...data,
          timestamp: data.timestamp ?? Date.now(),
          label: formatClock(data.timestamp ?? Date.now()),
        });
      } catch {
        onStatus('fallback');
      }
    };
    onStatus('connecting');
    void poll();
    this.timer = window.setInterval(() => void poll(), Math.max(1000, this.config.pollIntervalMs));
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export class SupabaseRealtimeAdapter implements TelemetryAdapter {
  readonly mode: AdapterMode = 'supabase';
  private config: AdapterConfig;

  constructor(config: AdapterConfig) {
    this.config = config;
  }

  start(
    _onReading: (reading: TelemetryReading) => void,
    onStatus: (status: ConnectionStatus) => void,
  ): void {
    if (!this.config.supabaseUrl) {
      onStatus('fallback');
      return;
    }
    onStatus('fallback');
  }

  stop(): void {
    // Unsubscribe channel when wired to @supabase/supabase-js
  }
}
