import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ComposedChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Droplet, Pause, Thermometer, Wifi, Zap } from 'lucide-react';
import { PLANT_PROFILES } from '../../data/hardwareMeta';
import type {
  FaultType,
  PlantProfile,
  PredictionResult,
  SafetyConfig,
  SimSpeed,
  TelemetryReading,
} from '../../types/hydro';

/* ---------- 1. Semicircular Arc Gauge helper ---------- */
function SemiArcGauge({
  value,
  max = 100,
  color,
  centerText,
  subText,
}: {
  value: number;
  max?: number;
  color: string;
  centerText: string;
  subText: string;
}) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 64;
  const cx = 86;
  const cy = 78;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - pct);

  return (
    <svg viewBox="0 0 172 98" className="w-[172px] h-[98px] mx-auto block" aria-hidden="true">
      {/* Track arc */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="#E6ECEF"
        strokeWidth="12"
        strokeLinecap="round"
      />
      {/* Active arc */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        style={{ transition: 'stroke-dashoffset 450ms ease, stroke 300ms ease' }}
      />
      <text
        x={cx}
        y={cy - 14}
        textAnchor="middle"
        fill="#0F2433"
        fontSize="26"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {centerText}
      </text>
      <text
        x={cx}
        y={cy + 6}
        textAnchor="middle"
        fill="#64748B"
        fontSize="11"
        fontFamily="JetBrains Mono, monospace"
      >
        {subText}
      </text>
    </svg>
  );
}

/* ---------- 2. Live Soil Moisture Card ---------- */
export const MoistureGaugeCard: React.FC<{
  reading: TelemetryReading;
  profile: PlantProfile;
}> = ({ reading, profile }) => {
  const status = reading.faults.moistureStuck
    ? { label: 'FAULT', cls: 'bg-[#FEF2F2] text-[#B91C1C]', color: '#DC2626' }
    : reading.soilMoisture < profile.minMoisture
      ? { label: 'DRY', cls: 'bg-[#FEF3C7] text-[#B45309]', color: '#D97706' }
      : reading.soilMoisture > profile.maxMoisture
        ? { label: 'WET', cls: 'bg-[#ECFDF5] text-[#047857]', color: '#10B981' }
        : { label: 'OPTIMAL', cls: 'bg-[#E0F2FE] text-[#0369A1]', color: '#0284C7' };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#0F2433]">Live Soil Moisture</h3>
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${status.cls}`}>
          {status.label}
        </span>
      </div>

      <div className="my-2">
        <SemiArcGauge
          value={reading.soilMoisture}
          color={status.color}
          centerText={`${Math.round(reading.soilMoisture)}%`}
          subText={`ADC: ${reading.rawAdc}`}
        />
      </div>

      <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between text-xs text-[#64748B]">
        <div>
          Dry ON: <span className="font-mono font-semibold text-[#0F2433]">&lt;{profile.minMoisture}%</span>
        </div>
        <div className="text-right">
          <div>
            Wet OFF: <span className="font-mono font-semibold text-[#0F2433]">≥{profile.maxMoisture}%</span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#94A3B8] mt-0.5">
            Updated: {reading.label}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 3. Plant Health Score Card ---------- */
export const HealthGaugeCard: React.FC<{ reading: TelemetryReading }> = ({ reading }) => {
  const status =
    reading.healthScore >= 85
      ? { label: 'EXCELLENT', cls: 'bg-[#DCFCE7] text-[#15803D]', color: '#0E9F6E' }
      : reading.healthScore >= 60
        ? { label: 'GOOD', cls: 'bg-[#E0F2FE] text-[#0369A1]', color: '#0284C7' }
        : { label: 'STRESS', cls: 'bg-[#FEF2F2] text-[#B91C1C]', color: '#DC2626' };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#0F2433]">Plant Health Score</h3>
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${status.cls}`}>
          {status.label}
        </span>
      </div>

      <div className="my-2">
        <SemiArcGauge
          value={reading.healthScore}
          color={status.color}
          centerText={`${reading.healthScore}`}
          subText="out of 100"
        />
      </div>

      <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between text-xs text-[#64748B]">
        <div>
          In Ideal Band:{' '}
          <span className="font-mono font-semibold text-[#0F2433]">{reading.idealBandPercent}%</span>
        </div>
        <div className="text-right">
          <div>
            Stress Events:{' '}
            <span className="font-mono font-semibold text-[#0F2433]">{reading.stressEventsToday}</span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[#94A3B8] mt-0.5">
            Updated: {reading.label}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 4. Water Tank Level Card ---------- */
export const TankLevelCard: React.FC<{
  reading: TelemetryReading;
  safety: SafetyConfig;
}> = ({ reading, safety }) => {
  const level = Math.max(0, Math.min(100, reading.reservoirLevel));
  const status = reading.faults.dryRunBlocked
    ? { label: 'LOW', cls: 'bg-[#FEF2F2] text-[#B91C1C]', desc: 'Empty / Cutoff', sub: 'Pump Locked' }
    : level < 35
      ? { label: 'LOW', cls: 'bg-[#FEF3C7] text-[#B45309]', desc: 'Low Reservoir', sub: 'Refill Soon' }
      : level < 70
        ? { label: 'MEDIUM', cls: 'bg-[#E0F2FE] text-[#0369A1]', desc: 'Moderate Reservoir', sub: 'Pump Ready' }
        : { label: 'FULL', cls: 'bg-[#DCFCE7] text-[#15803D]', desc: 'High Reservoir', sub: 'Pump Ready' };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#0F2433]">Water Tank Level</h3>
        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${status.cls}`}>
          {status.label}
        </span>
      </div>

      <div className="flex items-center gap-5 my-4">
        {/* Visual vertical reservoir schematic */}
        <div className="relative w-[62px] h-[108px] rounded-xl border-2 border-[#CBD5E1] bg-[#F1F5F9] overflow-hidden shrink-0">
          <div
            className="absolute bottom-0 left-0 right-0 transition-all duration-500"
            style={{
              height: `${level}%`,
              background: reading.faults.dryRunBlocked
                ? 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)'
                : 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)',
            }}
          />
          {/* Graduations */}
          <span className="absolute top-1 left-1 text-[9px] font-mono text-[#64748B]">100%</span>
          <span className="absolute top-1/2 -translate-y-1/2 left-1 text-[9px] font-mono text-[#475569]">
            50%
          </span>
          {/* Safety cutoff dashed line */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-[#DC2626]"
            style={{ bottom: `${safety.minReservoirPercent}%` }}
          >
            <span className="absolute left-1 bottom-0.5 text-[8px] font-mono font-semibold text-[#B91C1C]">
              {safety.minReservoirPercent}%
            </span>
          </div>
        </div>

        <div>
          <div className="text-4xl font-bold font-mono tabular-nums text-[#0F2433]">
            {Math.round(level)}%
          </div>
          <div
            className={`text-sm font-semibold mt-1 ${
              reading.faults.dryRunBlocked ? 'text-[#B91C1C]' : 'text-[#0E9F6E]'
            }`}
          >
            {status.desc}
          </div>
          <div className="text-xs text-[#64748B] mt-0.5">{status.sub}</div>
        </div>
      </div>

      <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>
          Safety Cutoff:{' '}
          <strong className="font-mono text-[#0F2433]">≤{safety.minReservoirPercent}%</strong>
        </span>
        <span className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
          Updated: {reading.label}
        </span>
      </div>
    </div>
  );
};

/* ---------- 5. Climate Sparkline Card (Temperature & Humidity) ---------- */
export const ClimateSparkCard: React.FC<{
  kind: 'temperature' | 'humidity';
  reading: TelemetryReading;
  history: TelemetryReading[];
}> = ({ kind, reading, history }) => {
  const isTemp = kind === 'temperature';
  const disconnected = reading.faults.sensorDisconnected;
  const outOfRange = isTemp ? reading.faults.tempOutOfRange : reading.faults.humidityOutOfRange;

  const series = useMemo(
    () =>
      history.slice(-24).map((pt, i) => ({
        i,
        val: isTemp
          ? pt.temperature < -10
            ? null
            : pt.temperature
          : pt.humidity < 0
            ? null
            : pt.humidity,
      })),
    [history, isTemp],
  );

  const validVals = series.map((s) => s.val).filter((v): v is number => v !== null);
  const minVal = validVals.length ? Math.min(...validVals) : isTemp ? 27.5 : 58;
  const maxVal = validVals.length ? Math.max(...validVals) : isTemp ? 27.5 : 58;

  const stroke = isTemp ? '#F59E0B' : '#0EA5E9';
  const badge = disconnected || outOfRange
    ? { label: 'FAULT', cls: 'bg-[#FEF2F2] text-[#B91C1C]' }
    : isTemp
      ? { label: 'NORMAL', cls: 'bg-[#DCFCE7] text-[#15803D]' }
      : { label: 'OPTIMAL', cls: 'bg-[#DCFCE7] text-[#15803D]' };

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#0F2433]">
            {isTemp ? 'Temperature (DHT11)' : 'Air Humidity (DHT11)'}
          </h3>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#0F2433] mt-1">
            {disconnected
              ? '--'
              : isTemp
                ? `${reading.temperature.toFixed(1)}°C`
                : `${reading.humidity.toFixed(0)}%`}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#64748B] mt-0.5">
            {isTemp
              ? `Min ${minVal.toFixed(1)}°C · Max ${maxVal.toFixed(1)}°C`
              : `Min ${Math.round(minVal)}% · Max ${Math.round(maxVal)}%`}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wide ${badge.cls}`}>
            {badge.label}
          </span>
          <div className="w-9 h-9 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center">
            {isTemp ? (
              <Thermometer className="w-4 h-4 text-[#E11D48]" />
            ) : (
              <Droplet className="w-4 h-4 text-[#0284C7]" />
            )}
          </div>
        </div>
      </div>

      <div className="h-[88px] w-full mt-3 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9] px-1 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 4, right: 4, left: 4, bottom: 2 }}>
            <defs>
              <linearGradient id={`grad-${kind}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={stroke} stopOpacity={0.22} />
                <stop offset="95%" stopColor={stroke} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#E2E8F0" vertical={false} strokeDasharray="3 3" />
            <YAxis hide domain={isTemp ? [15, 42] : [20, 95]} />
            <Area
              type="monotone"
              dataKey="val"
              stroke={stroke}
              strokeWidth={2}
              fill={`url(#grad-${kind})`}
              isAnimationActive={false}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="pt-2 mt-2 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>
          Sensor:{' '}
          <strong className={disconnected || outOfRange ? 'text-[#B91C1C]' : 'text-[#0F2433]'}>
            {disconnected ? 'DHT11 OFFLINE' : outOfRange ? 'DHT11 FAULT' : 'DHT11 OK'}
          </strong>
        </span>
        <span className="text-[10px] font-mono tabular-nums text-[#94A3B8]">
          Updated: {reading.label}
        </span>
      </div>
    </div>
  );
};

/* ---------- 6. Smart Watering Prediction Card ---------- */
export const PredictionCard: React.FC<{
  reading: TelemetryReading;
  profile: PlantProfile;
  prediction: PredictionResult;
}> = ({ reading, profile, prediction }) => {
  const headline = reading.pumpOn
    ? 'Watering Active'
    : prediction.nextWateringMinutes === null
      ? 'Calibrating...'
      : prediction.nextWateringMinutes === 0
        ? 'Watering Due Now'
        : prediction.nextWateringMinutes >= 15
          ? `Stable (>${Math.min(15, prediction.nextWateringMinutes)}m)`
          : `Next in ~${prediction.nextWateringMinutes}m`;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#0F2433]">Smart Watering Prediction</h3>
        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#E0F2FE] text-[#0369A1]">
          Drying Model
        </span>
      </div>

      <div className="my-3">
        <div className="text-2xl font-bold text-[#0F2433]">{headline}</div>
        <div className="text-xs font-mono tabular-nums text-[#64748B] mt-1">
          Drying slope: {prediction.dryingSlopePerSec.toFixed(2)}%/s
        </div>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
          <span className="text-[#64748B]">Target Profile</span>
          <span className="font-semibold text-[#0F2433]">{profile.name}</span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
          <span className="text-[#64748B]">Fixed Threshold</span>
          <span className="font-mono font-semibold text-[#0F2433]">
            Triggers at &lt;{profile.minMoisture}%
          </span>
        </div>
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#F1F5F9]">
          <span className="text-[#64748B]">Model Confidence</span>
          <span className="font-semibold text-[#0F2433]">{prediction.confidenceLabel}</span>
        </div>
      </div>
    </div>
  );
};

/* ---------- 7. Actuator & Tank State Card ---------- */
export const ActuatorStateCard: React.FC<{
  reading: TelemetryReading;
  safety: SafetyConfig;
  soundEnabled: boolean;
}> = ({ reading, safety, soundEnabled }) => {
  const rows: { name: string; value: string; cls: string }[] = [
    {
      name: 'Relay / Water Pump',
      value: reading.pumpOn ? `ACTIVE (${reading.pumpRuntimeSec.toFixed(1)}s)` : 'IDLE (OFF)',
      cls: reading.pumpOn ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F1F5F9] text-[#475569]',
    },
    {
      name: 'Water Tank Float',
      value: reading.faults.dryRunBlocked
        ? `EMPTY (${Math.round(reading.reservoirLevel)}%)`
        : `OK (${Math.round(reading.reservoirLevel)}%)`,
      cls: reading.faults.dryRunBlocked
        ? 'bg-[#FEF2F2] text-[#B91C1C]'
        : 'bg-[#DCFCE7] text-[#15803D]',
    },
    {
      name: 'Soil Sensor Health',
      value: reading.faults.moistureStuck ? 'FAULT (STUCK)' : 'NORMAL',
      cls: reading.faults.moistureStuck
        ? 'bg-[#FEF3C7] text-[#B45309]'
        : 'bg-[#DCFCE7] text-[#15803D]',
    },
    {
      name: 'DHT11 Climate',
      value: reading.faults.sensorDisconnected || reading.faults.tempOutOfRange ? 'OFFLINE' : 'ONLINE',
      cls:
        reading.faults.sensorDisconnected || reading.faults.tempOutOfRange
          ? 'bg-[#FEF2F2] text-[#B91C1C]'
          : 'bg-[#DCFCE7] text-[#15803D]',
    },
    {
      name: `${safety.maxPumpRuntimeSec}s Safety Cutoff`,
      value: reading.faults.maxRuntimeTriggered
        ? 'TRIPPED'
        : `ARMED (${reading.pumpRuntimeSec.toFixed(1)}s)`,
      cls: reading.faults.maxRuntimeTriggered
        ? 'bg-[#FEF3C7] text-[#B45309]'
        : 'bg-[#DCFCE7] text-[#15803D]',
    },
    {
      name: 'Low-Moisture Buzzer',
      value: soundEnabled
        ? reading.faults.dryRunBlocked || reading.faults.moistureStuck
          ? 'ALERTING'
          : 'ARMED'
        : 'MUTED (SOUND OFF)',
      cls: soundEnabled ? 'bg-[#E0F2FE] text-[#0369A1]' : 'bg-[#F1F5F9] text-[#475569]',
    },
  ];

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-sm font-semibold text-[#0F2433]">Actuator &amp; Tank State</h3>
        <span
          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
            reading.wifiConnected ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF2F2] text-[#B91C1C]'
          }`}
        >
          {reading.wifiConnected ? 'Wi-Fi OK' : 'Wi-Fi Lost'}
        </span>
      </div>

      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.name}
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#F1F5F9] text-xs"
          >
            <span className="text-[#475569] font-medium">{r.name}</span>
            <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[10px] ${r.cls}`}>
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------- 8. Live Soil Moisture & Prediction Chart (with Pump Active bands!) ---------- */
export const MoisturePredictionChart: React.FC<{
  history: TelemetryReading[];
  profile: PlantProfile;
  onSelectProfile: (id: string) => void;
}> = ({ history, profile, onSelectProfile }) => {
  const data = useMemo(
    () =>
      history.slice(-36).map((pt, idx) => ({
        idx,
        time: pt.label.slice(0, 5),
        moisture: pt.soilMoisture,
        pumpOn: pt.pumpOn,
      })),
    [history],
  );

  // Build contiguous blue shaded ranges where pumpOn === true
  const pumpBands = useMemo(() => {
    const bands: { x1: number; x2: number }[] = [];
    let start: number | null = null;
    for (let i = 0; i < data.length; i++) {
      if (data[i].pumpOn && start === null) {
        start = data[i].idx;
      } else if (!data[i].pumpOn && start !== null) {
        bands.push({ x1: start, x2: data[i - 1].idx + 0.5 });
        start = null;
      }
    }
    if (start !== null && data.length > 0) {
      bands.push({ x1: start, x2: data[data.length - 1].idx });
    }
    return bands;
  }, [data]);

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#0F2433]">
            Live Soil Moisture &amp; Prediction Chart
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Sky shade = Pump ON · Dashed = Dry/Wet thresholds &amp; auto cycle tracking
          </p>
        </div>

        <select
          aria-label="Select plant profile"
          value={profile.id}
          onChange={(e) => onSelectProfile(e.target.value)}
          className="px-3 py-1.5 text-xs font-medium text-[#0F2433] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#0E9F6E] cursor-pointer"
        >
          {PLANT_PROFILES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.minMoisture}%–{p.maxMoisture}%)
            </option>
          ))}
        </select>
      </div>

      <div className="h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="idx"
              tickFormatter={(i) => data[Number(i)]?.time ?? ''}
              tick={{ fontSize: 10, fill: '#64748B' }}
              tickLine={false}
              axisLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}%`}
              tick={{ fontSize: 10, fill: '#64748B' }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                fontSize: '11px',
                fontFamily: 'JetBrains Mono, monospace',
              }}
              labelFormatter={(idx) => `Time ${data[Number(idx)]?.time ?? ''}`}
              formatter={(v) => [`${v}%`, 'Soil Moisture']}
            />

            {/* Sky-blue vertical bands for Pump Active windows */}
            {pumpBands.map((b, i) => (
              <ReferenceArea
                key={i}
                x1={b.x1}
                x2={b.x2}
                fill="#BAE6FD"
                fillOpacity={0.55}
              />
            ))}

            {/* Dry ON & Wet OFF threshold dashed lines */}
            <ReferenceLine y={profile.minMoisture} stroke="#F59E0B" strokeDasharray="5 4" strokeWidth={1.5} />
            <ReferenceLine y={profile.maxMoisture} stroke="#10B981" strokeDasharray="5 4" strokeWidth={1.5} />

            <Line
              type="monotone"
              dataKey="moisture"
              stroke="#0284C7"
              strokeWidth={2.2}
              dot={false}
              activeDot={{ r: 4, fill: '#0284C7' }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Clean legend matching screenshot */}
      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> Moisture %
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> Dry ON Threshold
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Wet OFF Threshold
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#BAE6FD] border border-[#7DD3FC]" /> Pump Active
        </span>
      </div>
    </div>
  );
};

/* ---------- 9. 16x2 I2C LCD Mirror (0x27) + Latest ESP32 JSON POST ---------- */
export const LcdAndJsonCard: React.FC<{ reading: TelemetryReading }> = ({ reading }) => {
  const wifiTxt = reading.wifiConnected ? 'WiFi' : 'NoWi';
  const tankTxt = reading.faults.dryRunBlocked ? 'TankLO' : 'TankOK';
  const pumpTxt = reading.pumpOn ? 'RUN ' : 'IDLE';
  const line1 = `Moist:${String(Math.round(reading.soilMoisture)).padEnd(3, ' ')}%  ${wifiTxt}`.slice(0, 16);
  const line2 = `Pump:${pumpTxt} ${tankTxt}`.slice(0, 16);

  const jsonPayload = useMemo(
    () =>
      JSON.stringify(
        {
          raw_value: reading.rawAdc,
          moisture: Math.round(reading.soilMoisture),
          water_level: Math.round(reading.reservoirLevel),
          temperature: reading.faults.sensorDisconnected ? null : Number(reading.temperature.toFixed(1)),
          humidity: reading.faults.sensorDisconnected ? null : Math.round(reading.humidity),
          pump_status: reading.pumpOn ? 1 : 0,
          tank_empty: reading.faults.dryRunBlocked ? 1 : 0,
          sensor_fault:
            reading.faults.moistureStuck ||
            reading.faults.tempOutOfRange ||
            reading.faults.sensorDisconnected
              ? 1
              : 0,
        },
        null,
        2,
      ),
    [reading],
  );

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="text-sm font-semibold text-[#0F2433]">16×2 I2C LCD Mirror (0x27)</h3>
          <span className="text-[10px] font-mono text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded">
            SDA:6 · SCL:7
          </span>
        </div>
        {/* Authentic chartreuse backlit LCD bezel */}
        <div className="rounded-xl bg-[#0D2130] p-2">
          <div className="rounded-lg bg-[#9CD31B] border-2 border-[#7CA814] px-3.5 py-2.5 font-mono text-[15px] leading-snug font-bold text-[#142904] tracking-wider whitespace-pre overflow-x-auto shadow-inner">
            <div>{line1}</div>
            <div>{line2}</div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-[#475569]">Latest ESP32 JSON POST</span>
          <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
            {reading.packetCount} packets
          </span>
        </div>
        <pre className="rounded-xl bg-[#0C1F2D] text-[#E2EEF4] p-3.5 text-[11px] font-mono leading-relaxed overflow-x-auto">
          {jsonPayload}
        </pre>
      </div>
    </div>
  );
};

/* ---------- 10. Interactive Soil & Fault Simulator Card ---------- */
export const SimulatorControlCard: React.FC<{
  reading: TelemetryReading;
  profile: PlantProfile;
  safety: SafetyConfig;
  simSpeed: SimSpeed;
  autoEvaporate: boolean;
  activeFault: FaultType;
  onChangeSpeed: (s: SimSpeed) => void;
  onToggleAutoEvaporate: () => void;
  onSetSoil: (val: number) => void;
  onSetReservoir: (val: number) => void;
  onSetTemp: (val: number) => void;
  onSetHumidity: (val: number) => void;
  onUpdateThresholds: (min: number, max: number) => void;
  onUpdateSafety: (patch: Partial<SafetyConfig>) => void;
  onInjectFault: (fault: FaultType) => void;
  onTriggerCutoffTest: () => void;
  onToggleWifi: () => void;
}> = ({
  reading,
  profile,
  safety,
  simSpeed,
  autoEvaporate,
  activeFault,
  onChangeSpeed,
  onToggleAutoEvaporate,
  onSetSoil,
  onSetReservoir,
  onSetTemp,
  onSetHumidity,
  onUpdateThresholds,
  onUpdateSafety,
  onInjectFault,
  onTriggerCutoffTest,
  onToggleWifi,
}) => {
  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs space-y-4">
      {/* Header + speed selector */}
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#0F2433] leading-snug">
          Interactive Soil &amp; Fault Simulator
        </h3>
        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] shrink-0">
          {([0, 1, 2, 5] as SimSpeed[]).map((spd) => {
            const active = simSpeed === spd;
            return (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors cursor-pointer ${
                  active ? 'bg-[#0C1F2D] text-white' : 'text-[#475569] hover:text-[#0F2433]'
                }`}
                aria-label={spd === 0 ? 'Pause simulation' : `${spd}x speed`}
              >
                {spd === 0 ? <Pause className="w-3 h-3" /> : `${spd}×`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Soil Moisture slider & presets */}
      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="font-medium text-[#334155]">Simulate Soil Moisture</span>
          <span className="font-mono font-bold tabular-nums text-[#0F2433]">
            {Math.round(reading.soilMoisture)}%
          </span>
        </div>
        <input
          type="range"
          min={5}
          max={95}
          value={Math.round(reading.soilMoisture)}
          onChange={(e) => onSetSoil(Number(e.target.value))}
          className="w-full accent-[#108F67] cursor-pointer"
        />
        <div className="grid grid-cols-3 gap-1.5 mt-2">
          <button
            type="button"
            onClick={() => onSetSoil(22)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] transition-colors cursor-pointer"
          >
            Dry Soil (22%)
          </button>
          <button
            type="button"
            onClick={() => onSetSoil(52)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            Optimal (52%)
          </button>
          <button
            type="button"
            onClick={() => onSetSoil(80)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            Wet (80%)
          </button>
        </div>
      </div>

      {/* Water Tank slider & presets */}
      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="font-medium text-[#334155]">Water Tank Level</span>
          <span className="font-mono font-bold tabular-nums text-[#0F2433]">
            {Math.round(reading.reservoirLevel)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(reading.reservoirLevel)}
          onChange={(e) => onSetReservoir(Number(e.target.value))}
          className="w-full accent-[#108F67] cursor-pointer"
        />
        <div className="grid grid-cols-3 gap-1.5 mt-2">
          <button
            type="button"
            onClick={() => onSetReservoir(90)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            Refill (90%)
          </button>
          <button
            type="button"
            onClick={() => onSetReservoir(18)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] transition-colors cursor-pointer"
          >
            Low (18%)
          </button>
          <button
            type="button"
            onClick={() => onSetReservoir(5)}
            className="py-1.5 px-2 text-[10px] font-semibold rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
          >
            Empty (5%)
          </button>
        </div>
      </div>

      {/* Temp & Humidity sliders */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-[#475569]">Temp (°C)</span>
            <span className="font-mono font-semibold text-[#0F2433]">
              {reading.faults.sensorDisconnected ? '--' : `${reading.temperature.toFixed(1)}°C`}
            </span>
          </div>
          <input
            type="range"
            min={16}
            max={40}
            step={0.5}
            value={reading.faults.sensorDisconnected ? 27.5 : reading.temperature}
            onChange={(e) => onSetTemp(Number(e.target.value))}
            className="w-full accent-[#108F67] cursor-pointer"
          />
        </div>
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-[#475569]">Humidity (%)</span>
            <span className="font-mono font-semibold text-[#0F2433]">
              {reading.faults.sensorDisconnected ? '--' : `${Math.round(reading.humidity)}%`}
            </span>
          </div>
          <input
            type="range"
            min={20}
            max={90}
            value={reading.faults.sensorDisconnected ? 58 : Math.round(reading.humidity)}
            onChange={(e) => onSetHumidity(Number(e.target.value))}
            className="w-full accent-[#108F67] cursor-pointer"
          />
        </div>
      </div>

      {/* Numeric thresholds & Cutoff inputs */}
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F1F5F9]">
        <label className="block">
          <span className="text-[10px] font-medium text-[#64748B]">Dry ON (%)</span>
          <input
            type="number"
            min={10}
            max={profile.maxMoisture - 5}
            value={profile.minMoisture}
            onChange={(e) => onUpdateThresholds(Number(e.target.value), profile.maxMoisture)}
            className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#108F67]"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-medium text-[#64748B]">Wet OFF (%)</span>
          <input
            type="number"
            min={profile.minMoisture + 5}
            max={95}
            value={profile.maxMoisture}
            onChange={(e) => onUpdateThresholds(profile.minMoisture, Number(e.target.value))}
            className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#108F67]"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-medium text-[#64748B]">Cutoff (s)</span>
          <input
            type="number"
            min={5}
            max={60}
            value={safety.maxPumpRuntimeSec}
            onChange={(e) => onUpdateSafety({ maxPumpRuntimeSec: Math.max(5, Number(e.target.value)) })}
            className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#108F67]"
          />
        </label>
      </div>

      {/* Fault injection buttons */}
      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#F1F5F9]">
        <button
          type="button"
          onClick={() =>
            onInjectFault(activeFault === 'stuck_moisture' ? 'none' : 'stuck_moisture')
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg border transition-colors cursor-pointer ${
            activeFault === 'stuck_moisture'
              ? 'bg-[#D97706] border-[#D97706] text-white'
              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9]'
          }`}
        >
          <Zap className="w-3 h-3" /> Soil Fault
        </button>
        <button
          type="button"
          onClick={() =>
            onInjectFault(activeFault === 'sensor_disconnect' ? 'none' : 'sensor_disconnect')
          }
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg border transition-colors cursor-pointer ${
            activeFault === 'sensor_disconnect'
              ? 'bg-[#DC2626] border-[#DC2626] text-white'
              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9]'
          }`}
        >
          <Thermometer className="w-3 h-3" /> DHT11 Fault
        </button>
        <button
          type="button"
          onClick={onTriggerCutoffTest}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
        >
          Test {safety.maxPumpRuntimeSec}s Cutoff
        </button>
        <button
          type="button"
          onClick={onToggleWifi}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
        >
          <Wifi className="w-3 h-3" /> Toggle Wi-Fi
        </button>
      </div>

      {/* Auto-evaporate checkbox */}
      <div className="flex items-center justify-end">
        <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
          <input
            type="checkbox"
            checked={autoEvaporate}
            onChange={onToggleAutoEvaporate}
            className="w-3.5 h-3.5 accent-[#0284C7] rounded cursor-pointer"
          />
          <span>Auto-evaporate</span>
        </label>
      </div>
    </div>
  );
};
