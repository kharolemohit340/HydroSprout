import React from 'react';
import { Activity, Crosshair, Layers, Tag, X } from 'lucide-react';
import { CAMERA_PRESETS, HARDWARE_SPECS } from '../../data/hardwareMeta';
import type { CameraPresetId, HardwareId, TelemetryReading } from '../../types/hydro';

interface InspectorOverlayProps {
  reading: TelemetryReading;
  activePreset: CameraPresetId;
  selectedId: HardwareId | null;
  hoveredId: HardwareId | null;
  showLabels: boolean;
  showSignalFlow: boolean;
  exploded: boolean;
  onSelectPreset: (preset: CameraPresetId) => void;
  onToggleLabels: () => void;
  onToggleSignalFlow: () => void;
  onToggleExploded: () => void;
  onClearSelection: () => void;
}

function getLiveMetricLine(id: HardwareId, r: TelemetryReading): string {
  switch (id) {
    case 'pot':
      return `Soil moisture ${r.soilMoisture.toFixed(1)}% · Health ${r.healthScore}/100`;
    case 'soil_probe':
      return r.faults.moistureStuck
        ? `Fault: stuck at ${r.soilMoisture.toFixed(1)}%`
        : `Live capacitance reading ${r.soilMoisture.toFixed(1)}%`;
    case 'dht11':
      return r.faults.sensorDisconnected
        ? 'Fault: sensor disconnected'
        : `${r.temperature.toFixed(1)} °C · ${r.humidity.toFixed(1)}% RH`;
    case 'reservoir':
      return `${r.reservoirLevel.toFixed(1)}% capacity (${((r.reservoirLevel / 100) * 2.5).toFixed(2)} L)`;
    case 'water_sensor':
      return r.faults.dryRunBlocked
        ? `Dry-run lockout active (${r.reservoirLevel.toFixed(1)}%)`
        : `Immersion depth ${r.reservoirLevel.toFixed(1)}%`;
    case 'pump':
      return r.pumpOn ? `Running · ${r.pumpRuntimeSec}s active` : `Standby · ${r.totalPumpCyclesToday} cycles today`;
    case 'tubing':
      return r.pumpOn ? 'Active flow to soil drip emitter' : 'No flow (relay open)';
    case 'relay':
      return r.pumpOn ? 'Coil energized · NO contact closed' : 'Coil idle · isolated';
    case 'esp32':
      return `Wi-Fi RSSI ${r.wifiRssi} dBm · Loop nominal`;
  }
}

export const InspectorOverlay: React.FC<InspectorOverlayProps> = ({
  reading,
  activePreset,
  selectedId,
  hoveredId,
  showLabels,
  showSignalFlow,
  exploded,
  onSelectPreset,
  onToggleLabels,
  onToggleSignalFlow,
  onToggleExploded,
  onClearSelection,
}) => {
  const activeId = selectedId ?? hoveredId;
  const spec = activeId ? HARDWARE_SPECS[activeId] : null;

  return (
    <>
      {/* Compact Hardware Spec Card (only visible when hovering or selecting a component) */}
      {spec && (
        <div className="pointer-events-auto absolute top-3 left-3 z-20 w-[235px] max-w-[calc(100%-1.5rem)] bg-white/95 border border-[#CBD5D0] rounded-lg p-3 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-[#15201B] leading-snug truncate">{spec.name}</h3>
              <p className="text-[10px] text-[#4B5A53] mt-0.5 truncate">{spec.model}</p>
            </div>
            {selectedId && (
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="Close inspector"
                className="p-0.5 text-[#63746B] hover:text-[#15201B] rounded hover:bg-[#EDF1EE] transition-colors shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <p className="text-[11px] font-mono tabular-nums text-[#0F766E] mt-1.5 font-medium">
            {getLiveMetricLine(spec.id, reading)}
          </p>

          <p className="text-[10px] text-[#3C4A43] leading-relaxed mt-1.5">{spec.description}</p>

          <div className="mt-2 pt-2 border-t border-[#E6ECE9] flex items-center justify-between text-[10px] text-[#5B6B63]">
            <span className="font-mono">{spec.gpio}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{spec.voltage}</span>
          </div>
        </div>
      )}

      {/* Compact Live Monitoring Strip (Top-Right of 3D Viewport) */}
      <div className="pointer-events-none absolute top-3 right-3 z-20 hidden sm:flex items-center gap-3 bg-white/94 border border-[#C4D0CA] rounded-lg px-2.5 py-1.5 shadow-sm text-[10px]">
        <div>
          <span className="text-[#5B6B63]">Soil </span>
          <span className="font-mono font-semibold tabular-nums text-[#0F766E]">
            {reading.soilMoisture.toFixed(1)}%
          </span>
        </div>
        <span aria-hidden="true" className="text-[#CBD5D0]">|</span>
        <div>
          <span className="text-[#5B6B63]">Tank </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              reading.faults.dryRunBlocked ? 'text-[#B91C1C]' : 'text-[#0284C7]'
            }`}
          >
            {reading.reservoirLevel.toFixed(0)}%
          </span>
        </div>
        <span aria-hidden="true" className="text-[#CBD5D0]">|</span>
        <div>
          <span className="text-[#5B6B63]">Air </span>
          <span className="font-mono font-semibold tabular-nums text-[#15201B]">
            {reading.faults.sensorDisconnected ? '--' : `${reading.temperature.toFixed(1)}°C`}
          </span>
        </div>
        <span aria-hidden="true" className="text-[#CBD5D0]">|</span>
        <div>
          <span className="text-[#5B6B63]">Pump </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              reading.pumpOn ? 'text-[#0F766E]' : 'text-[#4B5A53]'
            }`}
          >
            {reading.pumpOn ? `AUTO ON ${reading.pumpRuntimeSec}s` : 'AUTO'}
          </span>
        </div>
      </div>

      {/* Sleek Bottom Camera Preset Dock (Zero Center Occlusion) */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[94vw] overflow-x-auto">
        <div className="inline-flex items-center gap-1 p-1 bg-white/95 border border-[#CBD5D0] rounded-xl shadow-sm">
          {CAMERA_PRESETS.map((preset) => {
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#3C4A43] hover:text-[#15201B] hover:bg-[#EDF1EE]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <div className="w-px h-5 bg-[#DCE2DF] mx-1 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={onToggleSignalFlow}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSignalFlow
                ? 'bg-[#E6F4F1] text-[#0F766E]'
                : 'text-[#3C4A43] hover:text-[#15201B] hover:bg-[#EDF1EE]'
            }`}
            title="Show signal pulses and printed plinth diagram"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Signal Flow</span>
          </button>
          <button
            type="button"
            onClick={onToggleExploded}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              exploded
                ? 'bg-[#E0F2FE] text-[#0369A1]'
                : 'text-[#3C4A43] hover:text-[#15201B] hover:bg-[#EDF1EE]'
            }`}
            title="Lift tank lid and sensor mount for closer inspection"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Explode</span>
          </button>
          <button
            type="button"
            onClick={onToggleLabels}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showLabels
                ? 'bg-[#E6F4F1] text-[#0F766E]'
                : 'text-[#3C4A43] hover:text-[#15201B] hover:bg-[#EDF1EE]'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{showLabels ? 'Hide Labels' : 'Labels'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectPreset('overview');
              onClearSelection();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#3C4A43] hover:text-[#15201B] hover:bg-[#EDF1EE] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset camera view"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>
    </>
  );
};
