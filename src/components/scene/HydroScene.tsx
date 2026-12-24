import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { CAMERA_PRESETS, HARDWARE_SPECS } from '../../data/hardwareMeta';
import { isSoftwareWebGL, isWebGLSupported } from '../../utils/webgl';
import { WebGLFallbackSchematic } from '../ErrorBoundary';
import { HardwareAssembly } from './HardwareAssembly';
import type { CameraPresetId, HardwareId, TelemetryReading } from '../../types/hydro';

const ALL_HW_IDS = Object.keys(HARDWARE_SPECS) as HardwareId[];
const PRIMARY_MONITORED = new Set<HardwareId>([
  'soil_probe',
  'dht11',
  'reservoir',
  'pump',
  'relay',
  'esp32',
]);

function getShortReading(id: HardwareId, reading: TelemetryReading): string {
  switch (id) {
    case 'pot':
      return `${reading.soilMoisture.toFixed(1)}% Soil`;
    case 'soil_probe':
      return reading.faults.moistureStuck ? 'Fault: Stuck' : `${reading.soilMoisture.toFixed(1)}%`;
    case 'dht11':
      return reading.faults.sensorDisconnected
        ? 'Offline'
        : `${reading.temperature.toFixed(1)}°C · ${reading.humidity.toFixed(0)}%`;
    case 'reservoir':
      return `${reading.reservoirLevel.toFixed(0)}% Full`;
    case 'water_sensor':
      return reading.faults.dryRunBlocked ? 'Low Cutoff' : `${reading.reservoirLevel.toFixed(0)}%`;
    case 'pump':
      return reading.pumpOn ? `ON · ${Math.round(reading.pumpRuntimeSec)}s` : 'OFF';
    case 'tubing':
      return reading.pumpOn ? 'Flowing' : 'Idle';
    case 'relay':
      return reading.pumpOn ? 'Closed' : 'Open';
    case 'esp32':
      return `${reading.wifiRssi} dBm`;
  }
}

interface HydroSceneProps {
  reading: TelemetryReading;
  activePreset: CameraPresetId;
  selectedId: HardwareId | null;
  hoveredId: HardwareId | null;
  showLabels: boolean;
  showSignalFlow: boolean;
  exploded: boolean;
  onSelect: (id: HardwareId | null) => void;
  onHover: (id: HardwareId | null) => void;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function CameraRig({
  activePreset,
  softGl,
}: {
  activePreset: CameraPresetId;
  softGl: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const animatingRef = useRef(true);
  const prevPresetRef = useRef<CameraPresetId>(activePreset);

  useEffect(() => {
    if (prevPresetRef.current !== activePreset) {
      prevPresetRef.current = activePreset;
      animatingRef.current = true;
    }
  }, [activePreset]);

  useFrame((_, rawDelta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
    _targetPos.set(...preset.position);
    _targetLook.set(...preset.target);

    const dt = Math.min(rawDelta, 0.05);
    const alpha = 1 - Math.exp(-6.5 * dt);
    camera.position.lerp(_targetPos, alpha);
    controlsRef.current.target.lerp(_targetLook, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(_targetPos) < 0.025 &&
      controlsRef.current.target.distanceTo(_targetLook) < 0.025
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!softGl}
      dampingFactor={0.07}
      minDistance={2.1}
      maxDistance={12}
      maxPolarAngle={Math.PI * 0.48}
      minPolarAngle={0.18}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

export const HydroScene: React.FC<HydroSceneProps> = ({
  reading,
  activePreset,
  selectedId,
  hoveredId,
  showLabels,
  showSignalFlow,
  exploded,
  onSelect,
  onHover,
}) => {
  const [contextLost, setContextLost] = useState(false);
  const labelElsRef = useRef<Partial<Record<HardwareId, HTMLButtonElement | null>>>({});
  const supported = useMemo(() => isWebGLSupported(), []);
  const softGl = useMemo(() => isSoftwareWebGL(), []);

  if (!supported || contextLost) {
    return <WebGLFallbackSchematic />;
  }

  return (
    <div className="relative w-full h-full bg-[#EBF0EE] overflow-hidden">
      <Canvas
        shadows={!softGl}
        dpr={softGl ? 1 : [1, 2]}
        camera={{ position: CAMERA_PRESETS[0].position, fov: 36, near: 0.1, far: 60 }}
        gl={{
          antialias: !softGl,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => {
            setContextLost(false);
          };
          canvas.addEventListener('webglcontextlost', handleLost, false);
          canvas.addEventListener('webglcontextrestored', handleRestored, false);
        }}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={['#EBF0EE']} />
        <fog attach="fog" args={['#EBF0EE', 12, 26]} />

        <StudioEnvironment />

        {/* Enhanced 3-Point Warm/Cool Studio Lighting Rig */}
        <hemisphereLight args={['#EFF6FB', '#B9B5A8', 0.95]} />
        <directionalLight
          position={[5.5, 9.0, 5.5]}
          intensity={1.68}
          color="#FFF7EB"
          castShadow={!softGl}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4.5}
          shadow-camera-right={4.5}
          shadow-camera-top={4.5}
          shadow-camera-bottom={-4.5}
          shadow-camera-near={1}
          shadow-camera-far={24}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <directionalLight position={[-5.5, 4.5, -3.5]} intensity={0.78} color="#C7E0F7" />
        {/* Crisp rear rim highlight to separate acrylic tank & veined leaves from backdrop */}
        <directionalLight position={[1.5, 3.8, -6.5]} intensity={0.72} color="#E6F4F1" />

        <HardwareAssembly
          reading={reading}
          selectedId={selectedId}
          hoveredId={hoveredId}
          showSignalFlow={showSignalFlow}
          exploded={exploded}
          labelElsRef={labelElsRef}
          onSelect={onSelect}
          onHover={onHover}
        />

        {!softGl && (
          <ContactShadows
            position={[0, -0.005, 0.25]}
            opacity={0.34}
            scale={10}
            blur={1.8}
            far={4}
            color="#1B2A23"
          />
        )}

        <CameraRig activePreset={activePreset} softGl={softGl} />
      </Canvas>

      {/* Pure DOM Overlay Layer for Live 3D Sensor Readings (zero nested React roots) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {ALL_HW_IDS.map((id) => {
          const spec = HARDWARE_SPECS[id];
          const isVisible =
            (showLabels && PRIMARY_MONITORED.has(id)) || hoveredId === id || selectedId === id;
          const active = selectedId === id || hoveredId === id;
          const isAlert =
            (id === 'soil_probe' && reading.faults.moistureStuck) ||
            (id === 'dht11' && (reading.faults.sensorDisconnected || reading.faults.tempOutOfRange)) ||
            ((id === 'reservoir' || id === 'water_sensor') && reading.faults.dryRunBlocked);
          const isRunning =
            (id === 'pump' || id === 'relay' || id === 'tubing') && reading.pumpOn;

          return (
            <button
              key={id}
              ref={(el) => {
                labelElsRef.current[id] = el;
              }}
              type="button"
              onClick={() => onSelect(selectedId === id ? null : id)}
              onMouseEnter={() => onHover(id)}
              onMouseLeave={() => onHover(null)}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                visibility: 'hidden',
                display: isVisible ? 'inline-flex' : 'none',
              }}
              className={`pointer-events-auto items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] leading-none whitespace-nowrap shadow-xs cursor-pointer transition-colors ${
                active
                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                  : isAlert
                    ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                    : isRunning
                      ? 'bg-[#ECFDF5] border-[#0F766E] text-[#0F5132]'
                      : 'bg-white/95 border-[#C4D0CA] text-[#15201B] hover:border-[#0F766E]'
              }`}
            >
              <span
                className={`font-medium ${
                  active ? 'text-teal-100' : isAlert ? 'text-[#B91C1C]' : 'text-[#5B6B63]'
                }`}
              >
                {spec.shortLabel}
              </span>
              <span className="font-bold font-mono tabular-nums">
                {getShortReading(id, reading)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
