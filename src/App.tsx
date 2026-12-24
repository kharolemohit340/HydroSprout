import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellOff, Box, Menu, Volume2, VolumeX } from 'lucide-react';
import { HARDWARE_LIST, HARDWARE_SPECS, PLANT_PROFILES } from './data/hardwareMeta';
import {
  MockTelemetryAdapter,
  RestPollingAdapter,
  SupabaseRealtimeAdapter,
  WebSocketTelemetryAdapter,
} from './services/telemetryAdapter';
import { predictNextWatering } from './services/wateringPredictor';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HydroScene } from './components/scene/HydroScene';
import { InspectorOverlay } from './components/ui/InspectorOverlay';
import { Sidebar } from './components/ui/Sidebar';
import { AlertLogPanel } from './components/ui/AlertLogPanel';
import {
  ActuatorStateCard,
  ClimateSparkCard,
  HealthGaugeCard,
  LcdAndJsonCard,
  MoistureGaugeCard,
  MoisturePredictionChart,
  PredictionCard,
  SimulatorControlCard,
  TankLevelCard,
} from './components/ui/DashboardWidgets';
import type {
  AdapterConfig,
  AdapterMode,
  AlertEvent,
  AlertSeverity,
  CameraPresetId,
  ConnectionStatus,
  FaultType,
  HardwareId,
  NavTab,
  PlantProfile,
  SafetyConfig,
  SimSpeed,
  TelemetryReading,
} from './types/hydro';

function playAlertTone(severity: AlertSeverity) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = severity === 'critical' ? 680 : 480;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
  } catch {
    // Ignore audio context blocks
  }
}

const INITIAL_ALERTS: AlertEvent[] = [
  {
    id: 'seed-1',
    timestamp: Date.now() - 95_000,
    timeStr: new Date(Date.now() - 95_000).toLocaleTimeString('en-US', { hour12: false }),
    severity: 'resolved',
    category: 'soil',
    title: 'Wet Target Reached',
    message: 'Soil moisture rose to 65% (Indoor Foliage target). Automatic pump switched OFF.',
    telegramSent: true,
  },
  {
    id: 'seed-2',
    timestamp: Date.now() - 165_000,
    timeStr: new Date(Date.now() - 165_000).toLocaleTimeString('en-US', { hour12: false }),
    severity: 'info',
    category: 'pump',
    title: 'Auto Watering Started',
    message: 'Soil dropped below 35% threshold. Relay GPIO 26 closed automatically.',
    telegramSent: true,
  },
];

const INITIAL_READING: TelemetryReading = {
  timestamp: Date.now(),
  label: new Date().toLocaleTimeString('en-US', { hour12: false }),
  soilMoisture: 55.0,
  rawAdc: 2203,
  temperature: 27.5,
  humidity: 58,
  reservoirLevel: 56,
  pumpOn: false,
  pumpRuntimeSec: 0,
  totalPumpCyclesToday: 3,
  stressEventsToday: 0,
  idealBandPercent: 100,
  packetCount: 34,
  healthScore: 98,
  wifiConnected: true,
  faults: {
    moistureStuck: false,
    tempOutOfRange: false,
    humidityOutOfRange: false,
    sensorDisconnected: false,
    dryRunBlocked: false,
    maxRuntimeTriggered: false,
  },
  wifiRssi: -54,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('monitor');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<PlantProfile>(PLANT_PROFILES[0]);
  const [safety, setSafety] = useState<SafetyConfig>({
    minReservoirPercent: 15,
    maxPumpRuntimeSec: 20,
    autoMode: true,
  });

  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [autoEvaporate, setAutoEvaporate] = useState(true);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [adapterMode, setAdapterMode] = useState<AdapterMode>('mock');
  const [adapterConfig, setAdapterConfig] = useState<AdapterConfig>({
    wsUrl: 'ws://esp32.local:81/ws',
    restEndpoint: 'http://esp32.local/api/telemetry',
    pollIntervalMs: 2000,
    supabaseUrl: '',
    supabaseTable: 'hydro_telemetry',
  });
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('simulated');
  const [activeFault, setActiveFault] = useState<FaultType>('none');

  const [reading, setReading] = useState<TelemetryReading>(INITIAL_READING);
  const [history, setHistory] = useState<TelemetryReading[]>([]);
  const [alerts, setAlerts] = useState<AlertEvent[]>(INITIAL_ALERTS);

  // 3D Hardware Twin state
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [selectedId, setSelectedId] = useState<HardwareId | null>(null);
  const [hoveredId, setHoveredId] = useState<HardwareId | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [showSignalFlow, setShowSignalFlow] = useState(true);
  const [exploded, setExploded] = useState(false);

  // Live refs read by simulator interval without resetting loop
  const profileRef = useRef(profile);
  const safetyRef = useRef(safety);
  const simSpeedRef = useRef(simSpeed);
  const autoEvapRef = useRef(autoEvaporate);
  const alertsEnabledRef = useRef(alertsEnabled);
  const soundEnabledRef = useRef(soundEnabled);

  profileRef.current = profile;
  safetyRef.current = safety;
  simSpeedRef.current = simSpeed;
  autoEvapRef.current = autoEvaporate;
  alertsEnabledRef.current = alertsEnabled;
  soundEnabledRef.current = soundEnabled;

  const pushAlert = useCallback(
    (
      severity: AlertSeverity,
      category: AlertEvent['category'],
      title: string,
      message: string,
      telegramSent = false,
    ) => {
      if (!alertsEnabledRef.current) return;
      if (soundEnabledRef.current && (severity === 'critical' || severity === 'warning')) {
        playAlertTone(severity);
      }
      const now = Date.now();
      const event: AlertEvent = {
        id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: now,
        timeStr: new Date(now).toLocaleTimeString('en-US', { hour12: false }),
        severity,
        category,
        title,
        message,
        telegramSent,
      };
      setAlerts((prev) => [event, ...prev].slice(0, 50));
    },
    [],
  );

  const mockAdapterRef = useRef<MockTelemetryAdapter | null>(null);

  useEffect(() => {
    const mock = new MockTelemetryAdapter({
      getProfile: () => profileRef.current,
      getSafetyConfig: () => safetyRef.current,
      getSimSpeed: () => simSpeedRef.current,
      getAutoEvaporate: () => autoEvapRef.current,
      onAlert: pushAlert,
    });
    mockAdapterRef.current = mock;
    const seed = mock.generateSeedHistory(34);
    setHistory(seed);
    setReading(seed[seed.length - 1]);

    return () => {
      mock.stop();
      mockAdapterRef.current = null;
    };
  }, [pushAlert]);

  useEffect(() => {
    const mock = mockAdapterRef.current;
    if (!mock) return;

    const handleReading = (next: TelemetryReading) => {
      setReading(next);
      setHistory((prev) => [...prev.slice(-60), next]);
    };

    if (adapterMode === 'mock') {
      mock.start(handleReading, setConnectionStatus);
      return () => mock.stop();
    }

    const external =
      adapterMode === 'websocket'
        ? new WebSocketTelemetryAdapter(adapterConfig)
        : adapterMode === 'rest'
          ? new RestPollingAdapter(adapterConfig)
          : new SupabaseRealtimeAdapter(adapterConfig);

    external.start(handleReading, (status) => {
      setConnectionStatus(status);
      if (status === 'fallback') {
        mock.start(handleReading, () => setConnectionStatus('fallback'));
      } else if (status === 'connected') {
        mock.stop();
      }
    });

    return () => {
      external.stop();
      mock.stop();
    };
  }, [adapterMode, adapterConfig]);

  const prediction = useMemo(() => predictNextWatering(history, profile), [history, profile]);

  const handleSelectProfile = (profileId: string) => {
    const found = PLANT_PROFILES.find((p) => p.id === profileId);
    if (found) {
      setProfile({ ...found });
      pushAlert(
        'info',
        'system',
        `Profile Switched: ${found.name}`,
        `Moisture hysteresis set to ${found.minMoisture}% – ${found.maxMoisture}%.`,
        false,
      );
    }
  };

  const handleUpdateThresholds = (min: number, max: number) => {
    setProfile((prev) => ({
      ...prev,
      minMoisture: Math.min(Math.max(5, min), max - 5),
      maxMoisture: Math.max(Math.min(95, max), min + 5),
    }));
  };

  const handleUpdateSafety = (patch: Partial<SafetyConfig>) => {
    setSafety((prev) => ({ ...prev, ...patch }));
  };

  const handleManualPump = (on: boolean) => {
    mockAdapterRef.current?.setPumpManual(on);
  };

  const handleInjectFault = (fault: FaultType) => {
    setActiveFault(fault);
    mockAdapterRef.current?.injectFault(fault);
  };

  const handleQuickReservoir = (level: number) => {
    mockAdapterRef.current?.setReservoirLevel(level);
  };

  const handleQuickSoil = (level: number) => {
    mockAdapterRef.current?.setSoilMoisture(level);
  };

  const handleSelectComponent = (id: HardwareId | null) => {
    setSelectedId(id);
    if (id) {
      setActivePreset(HARDWARE_SPECS[id].focusPreset);
    }
  };

  const unreadCriticalCount = alerts.filter(
    (a) => a.severity === 'critical' || a.severity === 'warning',
  ).length;

  return (
    <div className="min-h-screen flex bg-[#F2F6F8] text-[#0F2433]">
      {/* Dark Navy-Slate Sidebar matching screenshot */}
      <Sidebar
        activeTab={activeTab}
        alertCount={unreadCriticalCount}
        mobileOpen={mobileMenuOpen}
        onSelectTab={setActiveTab}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean White Top Application Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
          <div className="px-4 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#0F2433] truncate">
                    Plant Watering &amp; Environment Monitoring
                  </h1>
                  <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] text-[10px] font-semibold whitespace-nowrap">
                    XIAO ESP32C6 IoT
                  </span>
                </div>
                <p className="text-xs text-[#64748B] truncate mt-0.5">
                  Live soil moisture, tank water level, DHT11 climate sensing &amp; safety interlocks
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Segmented Source Toggle */}
              <div className="inline-flex p-0.5 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setAdapterMode('mock')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    adapterMode === 'mock'
                      ? 'bg-[#0C1F2D] text-white'
                      : 'text-[#475569] hover:text-[#0F2433]'
                  }`}
                >
                  Simulator
                </button>
                <button
                  type="button"
                  onClick={() => setAdapterMode('rest')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    adapterMode !== 'mock'
                      ? 'bg-[#0C1F2D] text-white'
                      : 'text-[#475569] hover:text-[#0F2433]'
                  }`}
                >
                  Live ESP32 API
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAlertsEnabled((a) => !a)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  alertsEnabled
                    ? 'bg-white border-[#CBD5E1] text-[#0F2433] hover:bg-[#F8FAFC]'
                    : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                {alertsEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span>Alerts: {alertsEnabled ? 'On' : 'Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]'
                    : 'bg-white border-[#CBD5E1] text-[#0F2433] hover:bg-[#F8FAFC]'
                }`}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>Sound: {soundEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Live ESP32 API Connection Strip (shown only when Live API mode selected) */}
          {adapterMode !== 'mock' && (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#0F2433]">API Endpoint:</span>
                <select
                  value={adapterMode}
                  onChange={(e) => setAdapterMode(e.target.value as AdapterMode)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] font-medium text-xs"
                >
                  <option value="rest">REST GET</option>
                  <option value="websocket">WebSocket</option>
                  <option value="supabase">Supabase Realtime</option>
                </select>
                {adapterMode === 'rest' && (
                  <input
                    type="text"
                    value={adapterConfig.restEndpoint}
                    onChange={(e) =>
                      setAdapterConfig((c) => ({ ...c, restEndpoint: e.target.value }))
                    }
                    className="px-3 py-1.5 w-64 rounded-lg border border-[#CBD5E1] font-mono text-xs"
                  />
                )}
                {adapterMode === 'websocket' && (
                  <input
                    type="text"
                    value={adapterConfig.wsUrl}
                    onChange={(e) => setAdapterConfig((c) => ({ ...c, wsUrl: e.target.value }))}
                    className="px-3 py-1.5 w-64 rounded-lg border border-[#CBD5E1] font-mono text-xs"
                  />
                )}
                {adapterMode === 'supabase' && (
                  <input
                    type="text"
                    value={adapterConfig.supabaseUrl}
                    onChange={(e) =>
                      setAdapterConfig((c) => ({ ...c, supabaseUrl: e.target.value }))
                    }
                    placeholder="https://project.supabase.co"
                    className="px-3 py-1.5 w-64 rounded-lg border border-[#CBD5E1] font-mono text-xs"
                  />
                )}
              </div>
              <span className="text-[11px] font-mono text-[#64748B]">
                Status: {connectionStatus} (fallback active if unreachable)
              </span>
            </div>
          )}

          {/* ==================== TAB 1: LIVE MONITOR (Dashboard + Embedded Live 3D Cutaway) ==================== */}
          {activeTab === 'monitor' && (
            <>
              {/* Featured Live 3D Hardware Cutaway right on the main dashboard */}
              <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-xs">
                <div className="px-5 py-3 border-b border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-sm font-semibold text-[#0F2433]">
                      Live 3D Hardware Cutaway
                    </h2>
                    <span className="px-2 py-0.5 rounded-md bg-[#E0F2FE] text-[#0369A1] text-[10px] font-semibold">
                      Interactive · Drag to Orbit
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleQuickSoil(22)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                    >
                      Test Dry Soil
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickReservoir(90)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                    >
                      Refill Tank
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('twin')}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#0C1F2D] text-white hover:bg-[#132E40] transition-colors cursor-pointer"
                    >
                      Fullscreen 3D
                    </button>
                  </div>
                </div>
                <div className="relative w-full h-[380px] sm:h-[430px] bg-[#EBF0EE]">
                  <ErrorBoundary fallbackTitle="3D Cutaway Renderer Interrupted">
                    <HydroScene
                      reading={reading}
                      activePreset={activePreset}
                      selectedId={selectedId}
                      hoveredId={hoveredId}
                      showLabels={showLabels}
                      showSignalFlow={showSignalFlow}
                      exploded={exploded}
                      onSelect={handleSelectComponent}
                      onHover={setHoveredId}
                    />
                  </ErrorBoundary>

                  <InspectorOverlay
                    reading={reading}
                    activePreset={activePreset}
                    selectedId={selectedId}
                    hoveredId={hoveredId}
                    showLabels={showLabels}
                    showSignalFlow={showSignalFlow}
                    exploded={exploded}
                    onSelectPreset={setActivePreset}
                    onToggleLabels={() => setShowLabels((s) => !s)}
                    onToggleSignalFlow={() => setShowSignalFlow((s) => !s)}
                    onToggleExploded={() => setExploded((s) => !s)}
                    onClearSelection={() => setSelectedId(null)}
                  />
                </div>
              </div>

              {/* Row 1: Semicircular Arc Gauges */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <MoistureGaugeCard reading={reading} profile={profile} />
                <HealthGaugeCard reading={reading} />
              </div>

              {/* Row 2: Tank Level Graphic & DHT11 Temperature Sparkline */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <TankLevelCard reading={reading} safety={safety} />
                <ClimateSparkCard kind="temperature" reading={reading} history={history} />
              </div>

              {/* Row 3: DHT11 Humidity Sparkline & Smart Watering Prediction */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <ClimateSparkCard kind="humidity" reading={reading} history={history} />
                <PredictionCard reading={reading} profile={profile} prediction={prediction} />
              </div>

              {/* Row 4: Actuator & Tank State + Quick 3D Hardware Twin Preview Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <ActuatorStateCard
                  reading={reading}
                  safety={safety}
                  soundEnabled={soundEnabled}
                />

                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#0F2433]">
                        Automatic Pump &amp; 3D Twin
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          safety.autoMode
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {safety.autoMode ? 'AUTO LOOP' : 'MANUAL'}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-2 leading-relaxed">
                      Closed-loop hysteresis runs the 5V submersible pump automatically when soil
                      dips below <strong>{profile.minMoisture}%</strong> and stops at{' '}
                      <strong>{profile.maxMoisture}%</strong> (unless tank is ≤
                      {safety.minReservoirPercent}%).
                    </p>
                  </div>

                  <div className="my-4 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleUpdateSafety({ autoMode: !safety.autoMode })}
                      className="py-2.5 px-3 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F2433] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                    >
                      Mode: {safety.autoMode ? 'Auto ON' : 'Manual'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleManualPump(!reading.pumpOn)}
                      className={`py-2.5 px-3 text-xs font-semibold rounded-xl text-white transition-colors cursor-pointer ${
                        reading.pumpOn
                          ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                          : 'bg-[#108F67] hover:bg-[#0D7856]'
                      }`}
                    >
                      {reading.pumpOn ? 'Stop Pump' : 'Run Pump'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('twin')}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0C1F2D] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#132E40] transition-colors cursor-pointer"
                  >
                    <Box className="w-4 h-4" />
                    <span>Open Interactive 3D Hardware Twin</span>
                  </button>
                </div>
              </div>

              {/* Row 5: Main Chart (8 cols) + LCD/JSON & Interactive Simulator (4 cols) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-8 space-y-5">
                  <MoisturePredictionChart
                    history={history}
                    profile={profile}
                    onSelectProfile={handleSelectProfile}
                  />
                </div>
                <div className="xl:col-span-4 space-y-5">
                  <LcdAndJsonCard reading={reading} />
                  <SimulatorControlCard
                    reading={reading}
                    profile={profile}
                    safety={safety}
                    simSpeed={simSpeed}
                    autoEvaporate={autoEvaporate}
                    activeFault={activeFault}
                    onChangeSpeed={setSimSpeed}
                    onToggleAutoEvaporate={() => setAutoEvaporate((e) => !e)}
                    onSetSoil={handleQuickSoil}
                    onSetReservoir={handleQuickReservoir}
                    onSetTemp={(v) => mockAdapterRef.current?.setTempOverride(v)}
                    onSetHumidity={(v) => mockAdapterRef.current?.setHumidityOverride(v)}
                    onUpdateThresholds={handleUpdateThresholds}
                    onUpdateSafety={handleUpdateSafety}
                    onInjectFault={handleInjectFault}
                    onTriggerCutoffTest={() => mockAdapterRef.current?.triggerCutoffTest()}
                    onToggleWifi={() => mockAdapterRef.current?.toggleWifi()}
                  />
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB 2: ALERTS & WARNINGS ==================== */}
          {activeTab === 'alerts' && (
            <AlertLogPanel alerts={alerts} onClear={() => setAlerts([])} />
          )}

          {/* ==================== TAB 3: SYSTEM SAFETY ==================== */}
          {activeTab === 'safety' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="space-y-5">
                <ActuatorStateCard
                  reading={reading}
                  safety={safety}
                  soundEnabled={soundEnabled}
                />
                <LcdAndJsonCard reading={reading} />
              </div>
              <SimulatorControlCard
                reading={reading}
                profile={profile}
                safety={safety}
                simSpeed={simSpeed}
                autoEvaporate={autoEvaporate}
                activeFault={activeFault}
                onChangeSpeed={setSimSpeed}
                onToggleAutoEvaporate={() => setAutoEvaporate((e) => !e)}
                onSetSoil={handleQuickSoil}
                onSetReservoir={handleQuickReservoir}
                onSetTemp={(v) => mockAdapterRef.current?.setTempOverride(v)}
                onSetHumidity={(v) => mockAdapterRef.current?.setHumidityOverride(v)}
                onUpdateThresholds={handleUpdateThresholds}
                onUpdateSafety={handleUpdateSafety}
                onInjectFault={handleInjectFault}
                onTriggerCutoffTest={() => mockAdapterRef.current?.triggerCutoffTest()}
                onToggleWifi={() => mockAdapterRef.current?.toggleWifi()}
              />
            </div>
          )}

          {/* ==================== TAB 4: REPORTS & DOCS ==================== */}
          {activeTab === 'docs' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs">
                <h2 className="text-base font-semibold text-[#0F2433] mb-3">
                  Hardware Pinout &amp; GPIO Reference
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                        <th className="py-2.5 pr-4 font-semibold">Component</th>
                        <th className="py-2.5 pr-4 font-semibold">Model</th>
                        <th className="py-2.5 pr-4 font-semibold">GPIO / Bus</th>
                        <th className="py-2.5 pr-4 font-semibold">Supply</th>
                        <th className="py-2.5 font-semibold">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {HARDWARE_LIST.map((h) => (
                        <tr key={h.id}>
                          <td className="py-2.5 pr-4 font-semibold text-[#0F2433]">{h.name}</td>
                          <td className="py-2.5 pr-4 text-[#475569]">{h.model}</td>
                          <td className="py-2.5 pr-4 font-mono text-[#0E9F6E]">{h.gpio}</td>
                          <td className="py-2.5 pr-4 font-mono text-[#475569]">{h.voltage}</td>
                          <td className="py-2.5 text-[#475569]">{h.role}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs">
                  <h3 className="text-sm font-semibold text-[#0F2433]">Setup Commands</h3>
                  <pre className="mt-3 p-4 rounded-xl bg-[#0C1F2D] text-[#E2EEF4] text-xs font-mono leading-relaxed overflow-x-auto">
{`npm install
npm run dev
# Production build
npm run build`}
                  </pre>
                </div>
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-xs">
                  <h3 className="text-sm font-semibold text-[#0F2433]">Folder Structure</h3>
                  <pre className="mt-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F2433] text-xs font-mono leading-relaxed overflow-x-auto">
{`src/
  types/hydro.ts               # Shared telemetry & nav types
  data/hardwareMeta.ts         # Pinouts, camera presets, profiles
  services/telemetryAdapter.ts # Auto simulator + WS/REST/Supabase
  services/wateringPredictor.ts# Drying-rate linear regression
  utils/proceduralTextures.ts  # Zero-404 PCB/leaf/OLED textures
  components/scene/            # HydroScene + cutaway 3D hardware
  components/ui/               # Sidebar, gauges, LCD, charts, alerts`}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: 3D HARDWARE TWIN ==================== */}
          {activeTab === 'twin' && (
            <div className="space-y-4">
              <div className="relative w-full h-[540px] lg:h-[620px] rounded-2xl border border-[#CBD5E1] overflow-hidden bg-[#EDF1EE] shadow-xs">
                <ErrorBoundary fallbackTitle="3D Cutaway Renderer Interrupted">
                  <HydroScene
                    reading={reading}
                    activePreset={activePreset}
                    selectedId={selectedId}
                    hoveredId={hoveredId}
                    showLabels={showLabels}
                    showSignalFlow={showSignalFlow}
                    exploded={exploded}
                    onSelect={handleSelectComponent}
                    onHover={setHoveredId}
                  />
                </ErrorBoundary>

                <InspectorOverlay
                  reading={reading}
                  activePreset={activePreset}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  showLabels={showLabels}
                  showSignalFlow={showSignalFlow}
                  exploded={exploded}
                  onSelectPreset={setActivePreset}
                  onToggleLabels={() => setShowLabels((s) => !s)}
                  onToggleSignalFlow={() => setShowSignalFlow((s) => !s)}
                  onToggleExploded={() => setExploded((s) => !s)}
                  onClearSelection={() => setSelectedId(null)}
                />
              </div>

              {/* Compact Quick Test Bar under 3D Twin */}
              <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0F2433]">Quick Live Tests:</span>
                  <button
                    type="button"
                    onClick={() => handleQuickSoil(22)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[#B45309] font-semibold hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    Dry Soil (Auto Pump ON)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickReservoir(90)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] font-semibold hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    Refill Tank (90%)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickReservoir(5)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-semibold hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    Empty Tank (Cutoff)
                  </button>
                </div>
                <span className="font-mono tabular-nums text-[#64748B]">
                  Soil {Math.round(reading.soilMoisture)}% · Tank {Math.round(reading.reservoirLevel)}% · Pump {reading.pumpOn ? 'ON' : 'OFF'}
                </span>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
