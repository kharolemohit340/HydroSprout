import React from 'react';
import { SlidersHorizontal, Radio, ShieldAlert, Droplets } from 'lucide-react';
import { PLANT_PROFILES } from '../../data/hardwareMeta';
import type {
  AdapterConfig,
  AdapterMode,
  ConnectionStatus,
  FaultType,
  PlantProfile,
  PredictionResult,
  SafetyConfig,
  TelemetryReading,
} from '../../types/hydro';

interface ControlsPanelProps {
  reading: TelemetryReading;
  activeProfile: PlantProfile;
  safety: SafetyConfig;
  prediction: PredictionResult;
  adapterMode: AdapterMode;
  adapterConfig: AdapterConfig;
  connectionStatus: ConnectionStatus;
  activeFault: FaultType;
  onSelectProfile: (profileId: string) => void;
  onUpdateThresholds: (min: number, max: number) => void;
  onUpdateSafety: (patch: Partial<SafetyConfig>) => void;
  onManualPump: (on: boolean) => void;
  onInjectFault: (fault: FaultType) => void;
  onQuickReservoir: (level: number) => void;
  onQuickSoil: (level: number) => void;
  onChangeAdapterMode: (mode: AdapterMode) => void;
  onUpdateAdapterConfig: (patch: Partial<AdapterConfig>) => void;
}

export const ControlsPanel: React.FC<ControlsPanelProps> = ({
  reading,
  activeProfile,
  safety,
  prediction,
  adapterMode,
  adapterConfig,
  connectionStatus,
  activeFault,
  onSelectProfile,
  onUpdateThresholds,
  onUpdateSafety,
  onManualPump,
  onInjectFault,
  onQuickReservoir,
  onQuickSoil,
  onChangeAdapterMode,
  onUpdateAdapterConfig,
}) => {
  const formatCountdown = (mins: number | null) => {
    if (mins === null) return 'Calibrating';
    if (mins === 0) return reading.pumpOn ? 'Watering Now' : 'Due Now';
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Column 1: Plant Profiles & Moisture Thresholds */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5 flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0F766E]" strokeWidth={1.75} />
            <h3 className="text-base font-semibold text-[#15201B]">Plant Profile &amp; Thresholds</h3>
          </div>
          <p className="text-xs text-[#5B6B63] mt-1">
            Preset soil hysteresis bounds calibrated for common indoor plants.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {PLANT_PROFILES.map((p) => {
            const active = activeProfile.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProfile(p.id)}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0F766E] bg-[#EEF8F6]'
                    : 'border-[#DCE2DF] bg-[#FAFBFA] hover:border-[#9EB2AA]'
                }`}
              >
                <div className="text-xs font-semibold text-[#15201B]">{p.name}</div>
                <div className="text-[11px] text-[#5B6B63] mt-0.5">{p.botanicalExample}</div>
                <div className="text-[11px] font-mono tabular-nums text-[#0F766E] mt-1.5">
                  {p.minMoisture}% – {p.maxMoisture}%
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-4 pt-2 border-t border-[#E6ECE9]">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[#3C4A43]">Start watering below</span>
              <span className="font-mono tabular-nums text-[#B45309] font-semibold">
                {activeProfile.minMoisture}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={Math.max(15, activeProfile.maxMoisture - 5)}
              value={activeProfile.minMoisture}
              onChange={(e) => onUpdateThresholds(Number(e.target.value), activeProfile.maxMoisture)}
              className="w-full accent-[#D97706] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[#3C4A43]">Stop watering at target</span>
              <span className="font-mono tabular-nums text-[#0F766E] font-semibold">
                {activeProfile.maxMoisture}%
              </span>
            </div>
            <input
              type="range"
              min={Math.min(90, activeProfile.minMoisture + 5)}
              max={95}
              value={activeProfile.maxMoisture}
              onChange={(e) => onUpdateThresholds(activeProfile.minMoisture, Number(e.target.value))}
              className="w-full accent-[#0F766E] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Column 2: Pump Override, Interlocks & Fault Simulator */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5 flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#B45309]" strokeWidth={1.75} />
            <h3 className="text-base font-semibold text-[#15201B]">Pump Control &amp; Safety</h3>
          </div>
          <p className="text-xs text-[#5B6B63] mt-1">
            Hysteresis loop with hardware dry-run and max-runtime protection.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center justify-between p-3 bg-[#F4F6F5] rounded-lg">
          <div>
            <div className="text-xs font-semibold text-[#15201B]">Operating Mode</div>
            <div className="text-[11px] text-[#5B6B63]">
              {safety.autoMode ? 'Automatic closed-loop control' : 'Manual operator override'}
            </div>
          </div>
          <div className="inline-flex p-0.5 bg-[#DCE2DF] rounded-md">
            <button
              type="button"
              onClick={() => onUpdateSafety({ autoMode: true })}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                safety.autoMode ? 'bg-white text-[#15201B]' : 'text-[#5B6B63]'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => onUpdateSafety({ autoMode: false })}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                !safety.autoMode ? 'bg-white text-[#15201B]' : 'text-[#5B6B63]'
              }`}
            >
              Manual
            </button>
          </div>
        </div>

        {/* Pump direct toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onManualPump(!reading.pumpOn)}
            className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              reading.pumpOn
                ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                : 'bg-[#0F766E] text-white hover:bg-[#0D625C]'
            }`}
          >
            {reading.pumpOn ? 'Stop Pump Now' : 'Run Pump Manually'}
          </button>
          <button
            type="button"
            onClick={() => onQuickReservoir(85)}
            className="py-2.5 px-3 text-xs font-medium text-[#0284C7] border border-[#CBD5D0] rounded-lg hover:bg-[#F0F9FF] transition-colors whitespace-nowrap cursor-pointer"
          >
            Refill Tank
          </button>
        </div>

        {/* Safety limits */}
        <div className="space-y-3 pt-2 border-t border-[#E6ECE9]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#3C4A43]">Dry-run tank cutoff</span>
            <span className="font-mono tabular-nums font-semibold text-[#15201B]">
              {safety.minReservoirPercent}%
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={40}
            value={safety.minReservoirPercent}
            onChange={(e) => onUpdateSafety({ minReservoirPercent: Number(e.target.value) })}
            className="w-full accent-[#DC2626] cursor-pointer"
          />

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-[#3C4A43]">Max continuous pump runtime</span>
            <span className="font-mono tabular-nums font-semibold text-[#15201B]">
              {safety.maxPumpRuntimeSec}s
            </span>
          </div>
          <input
            type="range"
            min={6}
            max={45}
            value={safety.maxPumpRuntimeSec}
            onChange={(e) => onUpdateSafety({ maxPumpRuntimeSec: Number(e.target.value) })}
            className="w-full accent-[#0F766E] cursor-pointer"
          />
        </div>

        {/* Test Scenarios (only meaningful in simulator) */}
        <div className="pt-3 border-t border-[#E6ECE9]">
          <div className="text-xs font-semibold text-[#15201B] mb-2">
            Test Safety Interlocks
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onQuickSoil(24)}
              className="py-1.5 px-2.5 text-[11px] font-medium text-[#3C4A43] bg-[#F4F6F5] hover:bg-[#E6ECE9] rounded-md transition-colors cursor-pointer"
            >
              Simulate Dry Soil
            </button>
            <button
              type="button"
              onClick={() => onQuickReservoir(8)}
              className="py-1.5 px-2.5 text-[11px] font-medium text-[#B91C1C] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-md transition-colors cursor-pointer"
            >
              Simulate Empty Tank
            </button>
            <button
              type="button"
              onClick={() =>
                onInjectFault(activeFault === 'stuck_moisture' ? 'none' : 'stuck_moisture')
              }
              className={`py-1.5 px-2.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                activeFault === 'stuck_moisture'
                  ? 'bg-[#B45309] text-white'
                  : 'text-[#3C4A43] bg-[#F4F6F5] hover:bg-[#E6ECE9]'
              }`}
            >
              {activeFault === 'stuck_moisture' ? 'Clear Stuck Fault' : 'Stuck Probe Fault'}
            </button>
            <button
              type="button"
              onClick={() =>
                onInjectFault(activeFault === 'sensor_disconnect' ? 'none' : 'sensor_disconnect')
              }
              className={`py-1.5 px-2.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                activeFault === 'sensor_disconnect'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-[#3C4A43] bg-[#F4F6F5] hover:bg-[#E6ECE9]'
              }`}
            >
              {activeFault === 'sensor_disconnect' ? 'Restore DHT11' : 'Disconnect DHT11'}
            </button>
          </div>
        </div>
      </div>

      {/* Column 3: Next-Watering Prediction + Ingestion Adapter */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5 flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-[#0284C7]" strokeWidth={1.75} />
            <h3 className="text-base font-semibold text-[#15201B]">Next-Watering Prediction</h3>
          </div>
          <p className="text-xs text-[#5B6B63] mt-1">{prediction.modelNote}</p>
        </div>

        <div className="p-4 rounded-xl bg-[#F4F8F7] border border-[#DAE6E2]">
          <div className="text-xs text-[#4B5A53]">Estimated time to threshold</div>
          <div className="text-3xl font-semibold font-mono tabular-nums text-[#0F766E] mt-1">
            {formatCountdown(prediction.nextWateringMinutes)}
          </div>
          <div className="flex items-center gap-3 mt-3 pt-2.5 border-t border-[#DAE6E2] text-xs text-[#4B5A53] font-mono tabular-nums">
            <span>Slope −{prediction.dryingRatePerHour}%/hr</span>
            <span aria-hidden="true">·</span>
            <span>R² {prediction.rSquared.toFixed(2)}</span>
            <span aria-hidden="true">·</span>
            <span>{prediction.confidenceLabel}</span>
          </div>
        </div>

        {/* Pluggable Telemetry Source Adapter */}
        <div className="pt-3 border-t border-[#E6ECE9] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#0F766E]" strokeWidth={1.75} />
              <span className="text-xs font-semibold text-[#15201B]">Data Source Adapter</span>
            </div>
            <span className="text-[11px] font-mono text-[#5B6B63] capitalize">
              {connectionStatus}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 p-0.5 bg-[#EDF1EE] rounded-lg">
            {(
              [
                { id: 'mock', label: 'Mock' },
                { id: 'websocket', label: 'WS' },
                { id: 'rest', label: 'REST' },
                { id: 'supabase', label: 'Supa' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeAdapterMode(m.id)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  adapterMode === m.id
                    ? 'bg-white text-[#15201B] shadow-xs'
                    : 'text-[#5B6B63] hover:text-[#15201B]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {adapterMode === 'websocket' && (
            <input
              type="text"
              value={adapterConfig.wsUrl}
              onChange={(e) => onUpdateAdapterConfig({ wsUrl: e.target.value })}
              placeholder="ws://esp32.local:81/ws"
              className="w-full px-3 py-2 text-xs font-mono bg-[#F4F6F5] border border-[#DCE2DF] rounded-lg text-[#15201B] focus:outline-none focus:border-[#0F766E]"
            />
          )}
          {adapterMode === 'rest' && (
            <input
              type="text"
              value={adapterConfig.restEndpoint}
              onChange={(e) => onUpdateAdapterConfig({ restEndpoint: e.target.value })}
              placeholder="http://esp32.local/api/telemetry"
              className="w-full px-3 py-2 text-xs font-mono bg-[#F4F6F5] border border-[#DCE2DF] rounded-lg text-[#15201B] focus:outline-none focus:border-[#0F766E]"
            />
          )}
          {adapterMode === 'supabase' && (
            <input
              type="text"
              value={adapterConfig.supabaseUrl}
              onChange={(e) => onUpdateAdapterConfig({ supabaseUrl: e.target.value })}
              placeholder="https://xyz.supabase.co"
              className="w-full px-3 py-2 text-xs font-mono bg-[#F4F6F5] border border-[#DCE2DF] rounded-lg text-[#15201B] focus:outline-none focus:border-[#0F766E]"
            />
          )}
          <p className="text-[11px] text-[#63746B] leading-relaxed">
            {adapterMode === 'mock'
              ? 'Physics simulator active — runs locally with no live ESP32 hardware required.'
              : 'Live adapter ready. Falls back cleanly to simulator data until an active stream responds.'}
          </p>
        </div>
      </div>
    </div>
  );
};
