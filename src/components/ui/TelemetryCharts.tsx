import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlantProfile, TelemetryReading } from '../../types/hydro';

interface TelemetryChartsProps {
  history: TelemetryReading[];
  profile: PlantProfile;
  minReservoirPercent: number;
}

export const TelemetryCharts: React.FC<TelemetryChartsProps> = ({
  history,
  profile,
  minReservoirPercent,
}) => {
  const chartData = history.map((pt) => ({
    time: pt.label.slice(0, 5),
    moisture: pt.soilMoisture,
    temp: pt.temperature < -10 ? null : pt.temperature,
    humidity: pt.humidity < 0 ? null : pt.humidity,
    tank: pt.reservoirLevel,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Soil Moisture History */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#15201B]">Soil Moisture Trend</h3>
            <p className="text-xs text-[#5B6B63] mt-0.5 font-mono tabular-nums">
              Target {profile.minMoisture}% – {profile.maxMoisture}%
            </p>
          </div>
          <span className="text-xs text-[#0F766E] font-mono tabular-nums whitespace-nowrap">
            GPIO 34
          </span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="moistureFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0F766E" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#EBF0ED" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5D0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val) => [`${val ?? '--'}%`, 'Moisture']}
              />
              <ReferenceLine y={profile.minMoisture} stroke="#D97706" strokeDasharray="4 4" />
              <ReferenceLine y={profile.maxMoisture} stroke="#0F766E" strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="moisture"
                stroke="#0F766E"
                strokeWidth={2}
                fill="url(#moistureFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Temperature & Humidity History */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#15201B]">Ambient Climate</h3>
            <p className="text-xs text-[#5B6B63] mt-0.5">Temperature (°C) · Humidity (% RH)</p>
          </div>
          <span className="text-xs text-[#0284C7] font-mono tabular-nums whitespace-nowrap">
            DHT11
          </span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="#EBF0ED" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5D0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val, name) => [
                  name === 'temp' ? `${val ?? '--'} °C` : `${val ?? '--'}% RH`,
                  name === 'temp' ? 'Temperature' : 'Humidity',
                ]}
              />
              <Line
                type="monotone"
                dataKey="temp"
                stroke="#D97706"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="humidity"
                stroke="#0284C7"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Reservoir Water Level */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#15201B]">Reservoir Level</h3>
            <p className="text-xs text-[#5B6B63] mt-0.5 font-mono tabular-nums">
              Dry-run cutoff at {minReservoirPercent}%
            </p>
          </div>
          <span className="text-xs text-[#0284C7] font-mono tabular-nums whitespace-nowrap">
            GPIO 35
          </span>
        </div>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="tankFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0284C7" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#0284C7" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#EBF0ED" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#63746B' }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #CBD5D0',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(val) => [`${val ?? '--'}%`, 'Reservoir']}
              />
              <ReferenceLine y={minReservoirPercent} stroke="#DC2626" strokeDasharray="4 4" />
              <Area
                type="monotone"
                dataKey="tank"
                stroke="#0284C7"
                strokeWidth={2}
                fill="url(#tankFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
