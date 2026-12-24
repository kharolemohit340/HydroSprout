import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { createProceduralTextures } from '../../utils/proceduralTextures';
import { HARDWARE_SPECS } from '../../data/hardwareMeta';
import type { HardwareId, TelemetryReading } from '../../types/hydro';

interface HardwareAssemblyProps {
  reading: TelemetryReading;
  selectedId: HardwareId | null;
  hoveredId: HardwareId | null;
  showSignalFlow: boolean;
  exploded: boolean;
  labelElsRef: React.MutableRefObject<Partial<Record<HardwareId, HTMLButtonElement | null>>>;
  onSelect: (id: HardwareId | null) => void;
  onHover: (id: HardwareId | null) => void;
}

const BASE_TOP_Y = 0.14;
const DRY_SOIL_COLOR = new THREE.Color('#A68362');
const MOIST_SOIL_COLOR = new THREE.Color('#2B1D14');
const _soilColor = new THREE.Color();
const _matrix = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const ALL_HW_IDS = Object.keys(HARDWARE_SPECS) as HardwareId[];

// Silicone delivery tubing: pump outlet -> tank lid grommet -> overhead arch -> drip emitter
const TUBE_POINTS = [
  new THREE.Vector3(1.24, BASE_TOP_Y + 0.54, -0.05),
  new THREE.Vector3(1.24, BASE_TOP_Y + 1.62, -0.05),
  new THREE.Vector3(1.06, BASE_TOP_Y + 2.04, -0.05),
  new THREE.Vector3(0.08, BASE_TOP_Y + 2.15, -0.03),
  new THREE.Vector3(-0.92, BASE_TOP_Y + 2.04, -0.01),
  new THREE.Vector3(-1.3, BASE_TOP_Y + 1.66, 0.02),
  new THREE.Vector3(-1.3, BASE_TOP_Y + 1.46, 0.02),
];

// Color-coded jumper wires carrying real telemetry/control/power signals
const WIRE_PATHS: {
  id: HardwareId;
  color: string;
  pulseColor: string;
  points: THREE.Vector3[];
  requiresPump?: boolean;
  speed: number;
}[] = [
  // Probe -> ESP32 GPIO 34 (yellow ADC)
  {
    id: 'soil_probe',
    color: '#C79616',
    pulseColor: '#FDE047',
    speed: 0.42,
    points: [
      new THREE.Vector3(-1.04, BASE_TOP_Y + 1.41, 0.36),
      new THREE.Vector3(-0.88, BASE_TOP_Y + 0.85, 0.65),
      new THREE.Vector3(-0.78, BASE_TOP_Y + 0.09, 0.85),
      new THREE.Vector3(-0.62, BASE_TOP_Y + 0.09, 1.12),
      new THREE.Vector3(-0.56, BASE_TOP_Y + 0.14, 1.24),
    ],
  },
  // DHT11 -> ESP32 GPIO 4 (teal digital)
  {
    id: 'dht11',
    color: '#0D9488',
    pulseColor: '#5EEAD4',
    speed: 0.38,
    points: [
      new THREE.Vector3(-0.2, BASE_TOP_Y + 1.1, -0.78),
      new THREE.Vector3(-0.2, BASE_TOP_Y + 0.14, -0.72),
      new THREE.Vector3(-0.2, BASE_TOP_Y + 0.06, 0.42),
      new THREE.Vector3(-0.36, BASE_TOP_Y + 0.06, 1.12),
      new THREE.Vector3(-0.38, BASE_TOP_Y + 0.14, 1.22),
    ],
  },
  // Water level sensor -> ESP32 GPIO 35 (orange ADC)
  {
    id: 'water_sensor',
    color: '#D97706',
    pulseColor: '#FDBA74',
    speed: 0.35,
    points: [
      new THREE.Vector3(1.96, BASE_TOP_Y + 1.32, 0.36),
      new THREE.Vector3(2.08, BASE_TOP_Y + 0.12, 0.6),
      new THREE.Vector3(1.76, BASE_TOP_Y + 0.05, 0.94),
      new THREE.Vector3(0.45, BASE_TOP_Y + 0.05, 0.94),
      new THREE.Vector3(-0.24, BASE_TOP_Y + 0.14, 1.22),
    ],
  },
  // ESP32 GPIO 26 -> Relay IN (blue control signal)
  {
    id: 'relay',
    color: '#2563EB',
    pulseColor: '#93C5FD',
    speed: 0.85,
    requiresPump: true,
    points: [
      new THREE.Vector3(-0.08, BASE_TOP_Y + 0.14, 1.38),
      new THREE.Vector3(0.18, BASE_TOP_Y + 0.06, 1.44),
      new THREE.Vector3(0.46, BASE_TOP_Y + 0.06, 1.44),
      new THREE.Vector3(0.55, BASE_TOP_Y + 0.14, 1.38),
    ],
  },
  // Relay NO/COM -> Submersible pump 5V DC power (red)
  {
    id: 'pump',
    color: '#B91C1C',
    pulseColor: '#FCA5A5',
    speed: 0.72,
    requiresPump: true,
    points: [
      new THREE.Vector3(1.12, BASE_TOP_Y + 0.16, 1.32),
      new THREE.Vector3(1.38, BASE_TOP_Y + 0.08, 1.02),
      new THREE.Vector3(1.38, BASE_TOP_Y + 0.08, 0.56),
      new THREE.Vector3(1.24, BASE_TOP_Y + 0.28, 0.14),
    ],
  },
];

// Organic root curves inside the cutaway soil cross-section
const ROOT_PATHS: THREE.Vector3[][] = [
  [
    new THREE.Vector3(-1.5, BASE_TOP_Y + 1.15, 0.05),
    new THREE.Vector3(-1.42, BASE_TOP_Y + 0.88, 0.28),
    new THREE.Vector3(-1.26, BASE_TOP_Y + 0.62, 0.4),
    new THREE.Vector3(-1.18, BASE_TOP_Y + 0.42, 0.34),
  ],
  [
    new THREE.Vector3(-1.52, BASE_TOP_Y + 1.15, 0.08),
    new THREE.Vector3(-1.62, BASE_TOP_Y + 0.85, 0.32),
    new THREE.Vector3(-1.74, BASE_TOP_Y + 0.58, 0.38),
    new THREE.Vector3(-1.68, BASE_TOP_Y + 0.38, 0.36),
  ],
  [
    new THREE.Vector3(-1.48, BASE_TOP_Y + 1.12, 0.12),
    new THREE.Vector3(-1.46, BASE_TOP_Y + 0.74, 0.42),
    new THREE.Vector3(-1.4, BASE_TOP_Y + 0.48, 0.48),
  ],
  [
    new THREE.Vector3(-1.56, BASE_TOP_Y + 1.08, 0.18),
    new THREE.Vector3(-1.54, BASE_TOP_Y + 0.7, 0.46),
    new THREE.Vector3(-1.46, BASE_TOP_Y + 0.5, 0.44),
  ],
];

// Realistic curved leaf blade mesh (heart-shaped botanical silhouette with organic camber)
function createCurvedLeafGeometry(): THREE.BufferGeometry {
  const segX = 12;
  const segY = 18;
  const geom = new THREE.PlaneGeometry(0.62, 0.88, segX, segY);
  const pos = geom.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.31..0.31
    const y = pos.getY(i) + 0.44; // 0..0.88
    const v = THREE.MathUtils.clamp(y / 0.88, 0, 1);

    // Taper to heart-shaped botanical outline
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - 0.18 * v);
    const nx = x * widthProfile * 1.38;

    // Gentle arch downward toward tip + V-trough fold along midrib
    const archZ = -Math.pow(v, 1.8) * 0.24;
    const midribFold = Math.abs(nx) * 0.22;
    const slightWave = Math.sin(v * Math.PI * 3) * 0.012 * Math.sign(nx);

    pos.setXYZ(i, nx, y, archZ + midribFold + slightWave);
  }
  geom.computeVertexNormals();
  return geom;
}

const LEAF_CONFIGS: {
  base: [number, number, number];
  ctrl: [number, number, number];
  tip: [number, number, number];
  rot: [number, number, number];
  scale: number;
  tint: string;
}[] = [
  {
    base: [-1.52, BASE_TOP_Y + 1.18, -0.06],
    ctrl: [-1.72, BASE_TOP_Y + 1.72, -0.26],
    tip: [-1.96, BASE_TOP_Y + 2.02, -0.38],
    rot: [-0.36, -0.42, 0.28],
    scale: 1.08,
    tint: '#D4EAD9',
  },
  {
    base: [-1.46, BASE_TOP_Y + 1.18, -0.04],
    ctrl: [-1.36, BASE_TOP_Y + 1.88, -0.2],
    tip: [-1.18, BASE_TOP_Y + 2.28, -0.34],
    rot: [-0.28, 0.36, -0.22],
    scale: 1.16,
    tint: '#E0F2E4',
  },
  {
    base: [-1.58, BASE_TOP_Y + 1.18, 0.02],
    ctrl: [-1.9, BASE_TOP_Y + 1.62, 0.12],
    tip: [-2.18, BASE_TOP_Y + 1.82, 0.22],
    rot: [-0.2, -0.92, 0.36],
    scale: 0.96,
    tint: '#C9E3D0',
  },
  {
    base: [-1.48, BASE_TOP_Y + 1.18, -0.08],
    ctrl: [-1.56, BASE_TOP_Y + 2.0, -0.42],
    tip: [-1.58, BASE_TOP_Y + 2.42, -0.58],
    rot: [-0.45, 0.08, 0.05],
    scale: 1.02,
    tint: '#BBD8C3',
  },
  {
    base: [-1.44, BASE_TOP_Y + 1.18, 0.04],
    ctrl: [-1.22, BASE_TOP_Y + 1.64, 0.18],
    tip: [-0.98, BASE_TOP_Y + 1.84, 0.26],
    rot: [-0.18, 1.05, -0.26],
    scale: 0.88,
    tint: '#D2E8D6',
  },
  {
    base: [-1.5, BASE_TOP_Y + 1.18, 0.0],
    ctrl: [-1.62, BASE_TOP_Y + 1.56, 0.22],
    tip: [-1.72, BASE_TOP_Y + 1.72, 0.38],
    rot: [-0.32, -0.18, 0.12],
    scale: 0.72,
    tint: '#E6F5E9',
  },
];

// Pot cutaway angles: open front wedge facing camera (+Z / +X quadrant)
const CUT_PHI_START = Math.PI * 0.42;
const CUT_PHI_LEN = Math.PI * 1.42;

export const HardwareAssembly: React.FC<HardwareAssemblyProps> = ({
  reading,
  selectedId,
  hoveredId,
  showSignalFlow,
  exploded,
  labelElsRef,
  onSelect,
  onHover,
}) => {
  const textures = useMemo(() => createProceduralTextures(), []);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  // Redraw crisp mini SSD1306 OLED screen whenever telemetry changes
  useEffect(() => {
    const ctx = textures.oledCtx;
    ctx.fillStyle = '#071117';
    ctx.fillRect(0, 0, 256, 128);
    // Yellow SSD1306 top header band
    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('HYDROSPROUT v1', 12, 24);
    ctx.fillStyle = '#1E3A4C';
    ctx.fillRect(10, 32, 236, 2);

    // Cyan SSD1306 body readout
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`SOIL: ${reading.soilMoisture.toFixed(1)}%`, 12, 60);
    ctx.font = '16px monospace';
    ctx.fillText(
      reading.faults.sensorDisconnected
        ? 'AIR : OFFLINE'
        : `AIR : ${reading.temperature.toFixed(1)}C  ${reading.humidity.toFixed(0)}%`,
      12,
      86,
    );
    ctx.fillStyle = reading.pumpOn ? '#4ADE80' : reading.faults.dryRunBlocked ? '#F87171' : '#94A3B8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(
      `TANK:${reading.reservoirLevel.toFixed(0)}%  PUMP:${reading.pumpOn ? 'ON ' : 'OFF'}`,
      12,
      114,
    );
    textures.oledTexture.needsUpdate = true;
  }, [reading, textures]);

  const geometries = useMemo(() => {
    // True thick-walled cutaway terracotta pot
    const potPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.57, 0.0),
      new THREE.Vector2(0.78, 1.18),
      new THREE.Vector2(0.85, 1.18),
      new THREE.Vector2(0.86, 1.33),
      new THREE.Vector2(0.72, 1.33),
      new THREE.Vector2(0.71, 1.18),
      new THREE.Vector2(0.51, 0.08),
      new THREE.Vector2(0.01, 0.08),
    ];
    const potShell = new THREE.LatheGeometry(potPts, 48, CUT_PHI_START, CUT_PHI_LEN);

    // Wall cross-section cap shape (closes the thick ceramic edge on both cut faces)
    const wallShape = new THREE.Shape();
    wallShape.moveTo(0.51, 0.08);
    wallShape.lineTo(0.71, 1.18);
    wallShape.lineTo(0.72, 1.33);
    wallShape.lineTo(0.86, 1.33);
    wallShape.lineTo(0.85, 1.18);
    wallShape.lineTo(0.78, 1.18);
    wallShape.lineTo(0.57, 0.0);
    wallShape.lineTo(0.01, 0.0);
    wallShape.lineTo(0.01, 0.08);
    wallShape.closePath();
    const wallCapGeom = new THREE.ShapeGeometry(wallShape);

    // Matching cutaway soil strata (exact same angular slice — NO sticking out!)
    const gravelCyl = new THREE.CylinderGeometry(0.54, 0.51, 0.22, 36, 1, false, CUT_PHI_START, CUT_PHI_LEN);
    const charcoalCyl = new THREE.CylinderGeometry(0.56, 0.54, 0.07, 36, 1, false, CUT_PHI_START, CUT_PHI_LEN);
    const mainSoilCyl = new THREE.CylinderGeometry(0.7, 0.56, 0.74, 36, 1, false, CUT_PHI_START, CUT_PHI_LEN);
    const mulchCyl = new THREE.CylinderGeometry(0.705, 0.7, 0.08, 36, 1, false, CUT_PHI_START, CUT_PHI_LEN);

    // Organic root tubes
    const rootGeoms = ROOT_PATHS.map(
      (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.014, 7, false),
    );

    // Curved botanical leaves & stems
    const stems = LEAF_CONFIGS.map((cfg) => {
      const c = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...cfg.base),
        new THREE.Vector3(...cfg.ctrl),
        new THREE.Vector3(...cfg.tip),
      );
      return new THREE.TubeGeometry(c, 18, 0.022, 8, false);
    });
    const leafGeom = createCurvedLeafGeometry();

    // Silicone tube
    const tubeCurve = new THREE.CatmullRomCurve3(TUBE_POINTS);
    const tubeGeom = new THREE.TubeGeometry(tubeCurve, 72, 0.044, 14, false);

    // Signal & power jumper wire harnesses
    const wires = WIRE_PATHS.map((w) => {
      const curve = new THREE.CatmullRomCurve3(w.points);
      return {
        ...w,
        curve,
        geom: new THREE.TubeGeometry(curve, 32, 0.016, 8, false),
      };
    });

    // USB power cord plugged into ESP32 micro-USB port running to back edge
    const usbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, BASE_TOP_Y + 0.13, 1.38),
      new THREE.Vector3(-1.18, BASE_TOP_Y + 0.11, 1.38),
      new THREE.Vector3(-1.26, BASE_TOP_Y + 0.04, 1.56),
      new THREE.Vector3(-1.26, BASE_TOP_Y + 0.03, 2.02),
    ]);
    const usbGeom = new THREE.TubeGeometry(usbCurve, 24, 0.02, 8, false);

    const dropGeom = new THREE.CapsuleGeometry(0.025, 0.065, 4, 8);
    const bubbleGeom = new THREE.SphereGeometry(0.026, 10, 10);
    const pulseGeom = new THREE.SphereGeometry(0.036, 10, 10);

    return {
      potShell,
      wallCapGeom,
      gravelCyl,
      charcoalCyl,
      mainSoilCyl,
      mulchCyl,
      rootGeoms,
      stems,
      leafGeom,
      tubeCurve,
      tubeGeom,
      wires,
      usbGeom,
      dropGeom,
      bubbleGeom,
      pulseGeom,
    };
  }, []);

  useEffect(() => {
    return () => {
      geometries.potShell.dispose();
      geometries.wallCapGeom.dispose();
      geometries.gravelCyl.dispose();
      geometries.charcoalCyl.dispose();
      geometries.mainSoilCyl.dispose();
      geometries.mulchCyl.dispose();
      geometries.rootGeoms.forEach((g) => g.dispose());
      geometries.stems.forEach((s) => s.dispose());
      geometries.leafGeom.dispose();
      geometries.tubeGeom.dispose();
      geometries.wires.forEach((w) => w.geom.dispose());
      geometries.usbGeom.dispose();
      geometries.dropGeom.dispose();
      geometries.bubbleGeom.dispose();
      geometries.pulseGeom.dispose();
    };
  }, [geometries]);

  const waterVolumeRef = useRef<THREE.Mesh>(null);
  const waterSurfaceRef = useRef<THREE.Mesh>(null);
  const levelPointerRef = useRef<THREE.Mesh>(null);
  const dropletsRef = useRef<THREE.InstancedMesh>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const dripRef = useRef<THREE.Mesh>(null);
  const dampRingRef = useRef<THREE.Mesh>(null);
  const tankLidRef = useRef<THREE.Group>(null);
  const dhtGroupRef = useRef<THREE.Group>(null);
  const impellerRef = useRef<THREE.Mesh>(null);
  const soilMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const mulchMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pulseRefs = useRef<(THREE.Mesh | null)[]>([]);
  const waterProgressRef = useRef<number>(0);

  const dropletCount = 18;
  const bubbleCount = 12;
  const maxWaterHeight = 1.48;

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    // Smooth exploded-view lift for easy inspection of tank interior and sensor standoffs
    if (tankLidRef.current) {
      const targetLidY = exploded ? 0.56 : 0;
      tankLidRef.current.position.y = THREE.MathUtils.damp(tankLidRef.current.position.y, targetLidY, 5, dt);
    }
    if (dhtGroupRef.current) {
      const targetDhtY = BASE_TOP_Y + (exploded ? 0.34 : 0);
      dhtGroupRef.current.position.y = THREE.MathUtils.damp(dhtGroupRef.current.position.y, targetDhtY, 5, dt);
    }

    // Dynamic soil tint & sheen from moisture percentage
    const moistureRatio = THREE.MathUtils.clamp(reading.soilMoisture / 100, 0, 1);
    _soilColor.copy(DRY_SOIL_COLOR).lerp(MOIST_SOIL_COLOR, moistureRatio);
    if (soilMatRef.current) {
      soilMatRef.current.color.lerp(_soilColor, 1 - Math.exp(-6 * dt));
      soilMatRef.current.roughness = THREE.MathUtils.lerp(0.96, 0.56, moistureRatio);
    }
    if (mulchMatRef.current) {
      mulchMatRef.current.color.lerp(_soilColor, 1 - Math.exp(-6 * dt));
    }

    // Animated reservoir water level + meniscus + external level pointer
    const targetLevel = Math.max(0.04, THREE.MathUtils.clamp(reading.reservoirLevel / 100, 0, 1));
    if (waterVolumeRef.current) {
      const nextH = THREE.MathUtils.damp(waterVolumeRef.current.scale.y, targetLevel, 5, dt);
      waterVolumeRef.current.scale.y = nextH;
      waterVolumeRef.current.position.y = BASE_TOP_Y + 0.04 + (nextH * maxWaterHeight) / 2;

      const topY = BASE_TOP_Y + 0.04 + nextH * maxWaterHeight;
      if (waterSurfaceRef.current) {
        const wobble = reading.pumpOn ? Math.sin(t * 7.8) * 0.014 : Math.sin(t * 1.3) * 0.004;
        waterSurfaceRef.current.position.y = topY + wobble;
        waterSurfaceRef.current.rotation.z = reading.pumpOn ? Math.sin(t * 4.5) * 0.02 : 0;
      }
      if (levelPointerRef.current) {
        levelPointerRef.current.position.y = topY;
      }
    }

    // Impeller spin when pump ON
    if (impellerRef.current && reading.pumpOn) {
      impellerRef.current.rotation.y += dt * 18;
    }

    // Animated water droplets rushing through silicone delivery tubing
    if (dropletsRef.current) {
      dropletsRef.current.visible = reading.pumpOn;
      if (reading.pumpOn) {
        waterProgressRef.current = (waterProgressRef.current + dt * 0.58) % 1;
        for (let i = 0; i < dropletCount; i++) {
          const u = (waterProgressRef.current + i / dropletCount) % 1;
          geometries.tubeCurve.getPointAt(u, _pos);
          geometries.tubeCurve.getTangentAt(u, _tangent);
          _quat.setFromUnitVectors(_up, _tangent.normalize());
          const s = 0.85 + Math.sin(u * Math.PI) * 0.28;
          _scale.set(s, s, s);
          _matrix.compose(_pos, _quat, _scale);
          dropletsRef.current.setMatrixAt(i, _matrix);
        }
        dropletsRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Falling drip from brass nozzle onto soil surface + expanding wet ring
    if (dripRef.current) {
      dripRef.current.visible = reading.pumpOn;
      if (reading.pumpOn) {
        const fall = (t * 2.2) % 1;
        dripRef.current.position.y = BASE_TOP_Y + 1.38 - fall * 0.18;
        const s = 0.75 + fall * 0.3;
        dripRef.current.scale.set(s, s * 1.3, s);
      }
    }
    if (dampRingRef.current) {
      dampRingRef.current.visible = reading.pumpOn || reading.soilMoisture > 55;
      const mat = dampRingRef.current.material as THREE.MeshStandardMaterial;
      if (reading.pumpOn) {
        const p = (t * 1.2) % 1;
        const r = 0.4 + p * 1.5;
        dampRingRef.current.scale.set(r, r, 1);
        mat.opacity = 0.55 * (1 - p);
      } else {
        dampRingRef.current.scale.set(1.15, 1.15, 1);
        mat.opacity = 0.2;
      }
    }

    // Rising aeration bubbles inside reservoir when pump is running
    if (bubblesRef.current) {
      bubblesRef.current.visible = reading.pumpOn;
      if (reading.pumpOn) {
        const maxRise = Math.max(0.2, (reading.reservoirLevel / 100) * maxWaterHeight - 0.15);
        for (let i = 0; i < bubbleCount; i++) {
          const phase = (t * 0.65 + i * 0.19) % 1;
          const bx = 1.18 + Math.sin(i * 3.1 + t * 3) * 0.16;
          const bz = -0.05 + Math.cos(i * 2.4 + t * 2.5) * 0.16;
          const by = BASE_TOP_Y + 0.3 + phase * maxRise;
          const s = 0.45 + (i % 3) * 0.22;
          _pos.set(bx, by, bz);
          _quat.identity();
          _scale.set(s, s, s);
          _matrix.compose(_pos, _quat, _scale);
          bubblesRef.current.setMatrixAt(i, _matrix);
        }
        bubblesRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    // Animated data & power flow beads traveling along jumper cables
    geometries.wires.forEach((w, idx) => {
      const mesh = pulseRefs.current[idx];
      if (!mesh) return;
      const active = showSignalFlow && (!w.requiresPump || reading.pumpOn);
      mesh.visible = active;
      if (active) {
        const u = (t * w.speed + idx * 0.23) % 1;
        w.curve.getPointAt(u, mesh.position);
      }
    });

    // Project 3D label anchors cleanly to sibling DOM overlay buttons (zero nested React roots)
    const width = state.size.width;
    const height = state.size.height;
    const els = labelElsRef.current;
    for (let i = 0; i < ALL_HW_IDS.length; i++) {
      const id = ALL_HW_IDS[i];
      const el = els[id];
      if (!el) continue;
      const anchor = HARDWARE_SPECS[id].labelAnchor;
      _proj.set(anchor[0], anchor[1], anchor[2]);
      _proj.project(state.camera);
      if (_proj.z > 1 || _proj.z < -1) {
        el.style.visibility = 'hidden';
      } else {
        const x = (_proj.x * 0.5 + 0.5) * width;
        const y = (-_proj.y * 0.5 + 0.5) * height;
        el.style.visibility = 'visible';
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    }
  });

  const makeHandlers = (id: HardwareId) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
      onHover(id);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'auto';
      onHover(null);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelect(selectedId === id ? null : id);
    },
  });

  const isHighlighted = (id: HardwareId) => selectedId === id || hoveredId === id;
  const getHighlightEmissive = (id: HardwareId): string => {
    if (selectedId === id) return '#0F766E';
    if (hoveredId === id) return '#0284C7';
    return '#000000';
  };

  // Correct rotation for LatheGeometry cutaway end-caps
  // In Three.js LatheGeometry, angle phi maps (r,y) -> (r*sin(phi), y, r*cos(phi))
  const capRotA = CUT_PHI_START - Math.PI / 2;
  const capRotB = CUT_PHI_START + CUT_PHI_LEN - Math.PI / 2;

  return (
    <group position={[0, 0, 0]}>
      {/* LABORATORY PLINTH WITH ENGRAVED BLUEPRINT LEGEND */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect(null);
        }}
      >
        <mesh position={[0, BASE_TOP_Y / 2, 0.25]} receiveShadow castShadow>
          <boxGeometry args={[5.6, BASE_TOP_Y, 3.6]} />
          <meshStandardMaterial map={textures.workbenchTop} roughness={0.8} metalness={0.04} />
        </mesh>
        {/* Anodized perimeter frame rail */}
        <mesh position={[0, 0.028, 0.25]} receiveShadow>
          <boxGeometry args={[5.7, 0.056, 3.7]} />
          <meshStandardMaterial color="#7C8A84" roughness={0.32} metalness={0.78} />
        </mesh>
        {/* Printed technical zone schematic overlay */}
        {showSignalFlow && (
          <mesh
            position={[0, BASE_TOP_Y + 0.003, 0.25]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[5.6, 3.6]} />
            <meshBasicMaterial
              map={textures.workbenchLegend}
              transparent
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        )}
      </group>

      {/* 1. TRUE THICK-WALLED CUTAWAY PLANT POT & STRATIFIED SOIL */}
      <group position={[-1.5, BASE_TOP_Y, -0.05]} {...makeHandlers('pot')}>
        {/* Pot saucer */}
        <mesh position={[0, 0.032, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[0.74, 0.67, 0.064, 48]} />
          <meshStandardMaterial color="#9A5338" roughness={0.78} />
        </mesh>
        {/* Terracotta cutaway outer/inner shell */}
        <mesh geometry={geometries.potShell} castShadow receiveShadow>
          <meshStandardMaterial
            map={textures.terracotta}
            roughness={0.8}
            metalness={0.02}
            side={THREE.DoubleSide}
            emissive={getHighlightEmissive('pot')}
            emissiveIntensity={isHighlighted('pot') ? 0.16 : 0}
          />
        </mesh>
        {/* Solid ceramic thickness caps closing the two vertical cut edges */}
        <mesh geometry={geometries.wallCapGeom} rotation={[0, capRotA, 0]} castShadow>
          <meshStandardMaterial color="#A85D40" roughness={0.84} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geometries.wallCapGeom} rotation={[0, capRotB, 0]} castShadow>
          <meshStandardMaterial color="#A85D40" roughness={0.84} side={THREE.DoubleSide} />
        </mesh>

        {/* Stratified cutaway soil layers (exact angular wedge matching pot opening!) */}
        <mesh geometry={geometries.gravelCyl} position={[0, 0.19, 0]} receiveShadow>
          <meshStandardMaterial color="#7E7970" roughness={0.96} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geometries.charcoalCyl} position={[0, 0.335, 0]} receiveShadow>
          <meshStandardMaterial color="#383633" roughness={0.98} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={geometries.mainSoilCyl} position={[0, 0.74, 0]} receiveShadow>
          <meshStandardMaterial
            ref={soilMatRef}
            map={textures.soil}
            roughnessMap={textures.soilRoughness}
            color="#5C402C"
            roughness={0.9}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={geometries.mulchCyl} position={[0, 1.15, 0]} receiveShadow>
          <meshStandardMaterial
            ref={mulchMatRef}
            map={textures.soil}
            color="#493122"
            roughness={0.94}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Exposed drainage pebbles inside gravel slice */}
        {[
          [-0.08, 0.16, 0.44],
          [0.08, 0.21, 0.42],
          [0.18, 0.14, 0.35],
          [-0.22, 0.22, 0.34],
          [0.02, 0.14, 0.47],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <dodecahedronGeometry args={[0.048, 0]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#A8A29A' : '#6A655D'} roughness={0.92} />
          </mesh>
        ))}

        {/* Expanding damp watering ring under brass drip emitter */}
        <mesh
          ref={dampRingRef}
          position={[0.2, 1.196, 0.07]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.06, 0.16, 28]} />
          <meshStandardMaterial
            color="#0284C7"
            transparent
            opacity={0.45}
            roughness={0.2}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Exposed organic root tendrils threading around moisture probe */}
      <group {...makeHandlers('pot')}>
        {geometries.rootGeoms.map((rg, idx) => (
          <mesh key={idx} geometry={rg} castShadow>
            <meshStandardMaterial color="#B9A07E" roughness={0.82} />
          </mesh>
        ))}
      </group>

      {/* Realistic Arched Botanical Plant with Veined Leaves */}
      <group {...makeHandlers('pot')}>
        {/* Central woody stem crown */}
        <mesh position={[-1.5, BASE_TOP_Y + 1.2, -0.04]} castShadow>
          <cylinderGeometry args={[0.065, 0.09, 0.16, 12]} />
          <meshStandardMaterial color="#2C5E3E" roughness={0.72} />
        </mesh>
        {geometries.stems.map((sGeom, i) => (
          <mesh key={`stem-${i}`} geometry={sGeom} castShadow>
            <meshStandardMaterial color="#285F42" roughness={0.58} />
          </mesh>
        ))}
        {LEAF_CONFIGS.map((cfg, i) => (
          <mesh
            key={`leaf-${i}`}
            geometry={geometries.leafGeom}
            position={cfg.tip}
            rotation={cfg.rot}
            scale={cfg.scale * 0.72}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial
              map={textures.leafMap}
              color={cfg.tint}
              roughness={0.38}
              clearcoat={0.25}
              clearcoatRoughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* 2. CAPACITIVE SOIL MOISTURE PROBE v1.2 (clearly exposed inside cutaway wedge) */}
      <group
        position={[-1.08, BASE_TOP_Y + 0.96, 0.34]}
        rotation={[0.06, -0.32, -0.05]}
        {...makeHandlers('soil_probe')}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.96, 0.024]} />
          <meshStandardMaterial
            map={textures.probeSilkscreen}
            roughness={0.4}
            metalness={0.18}
            emissive={getHighlightEmissive('soil_probe')}
            emissiveIntensity={isHighlighted('soil_probe') ? 0.3 : 0}
          />
        </mesh>
        {/* JST 3-pin header housing */}
        <mesh position={[0, 0.43, 0.036]} castShadow>
          <boxGeometry args={[0.14, 0.09, 0.06]} />
          <meshStandardMaterial color="#F1F5F2" roughness={0.52} />
        </mesh>
        {/* Op-amp & voltage regulator components */}
        <mesh position={[-0.035, 0.27, 0.02]}>
          <boxGeometry args={[0.065, 0.06, 0.018]} />
          <meshStandardMaterial color="#181C1E" roughness={0.35} />
        </mesh>
        <mesh position={[0.045, 0.22, 0.02]}>
          <boxGeometry args={[0.04, 0.03, 0.016]} />
          <meshStandardMaterial color="#181C1E" roughness={0.35} />
        </mesh>
        {/* Probe health LED */}
        <mesh position={[0.06, 0.29, 0.024]}>
          <sphereGeometry args={[0.019, 12, 12]} />
          <meshStandardMaterial
            color={reading.faults.moistureStuck ? '#F59E0B' : '#10B981'}
            emissive={reading.faults.moistureStuck ? '#F59E0B' : '#10B981'}
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>

      {/* 3. DHT11 MODULE (on acrylic riser facing ambient canopy air) */}
      <group ref={dhtGroupRef} position={[-0.2, BASE_TOP_Y, -0.78]} {...makeHandlers('dht11')}>
        <mesh position={[0, 0.62, -0.05]} castShadow>
          <boxGeometry args={[0.085, 1.24, 0.06]} />
          <meshPhysicalMaterial
            color="#E2EDF2"
            transparent
            opacity={0.68}
            roughness={0.12}
            clearcoat={0.8}
          />
        </mesh>
        <mesh position={[0, 0.026, -0.05]} receiveShadow>
          <cylinderGeometry args={[0.17, 0.19, 0.052, 24]} />
          <meshStandardMaterial color="#75857E" metalness={0.55} roughness={0.38} />
        </mesh>
        {/* Carrier PCB */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <boxGeometry args={[0.4, 0.46, 0.03]} />
          <meshStandardMaterial
            color="#154360"
            roughness={0.42}
            emissive={getHighlightEmissive('dht11')}
            emissiveIntensity={isHighlighted('dht11') ? 0.28 : 0}
          />
        </mesh>
        {/* Signature perforated sky-blue DHT11 housing */}
        <mesh position={[0, 1.36, 0.086]} castShadow>
          <boxGeometry args={[0.32, 0.35, 0.15]} />
          <meshStandardMaterial map={textures.dht11Grille} roughness={0.34} metalness={0.05} />
        </mesh>
        {/* 3 brass pins + black Dupont shroud */}
        {[-0.08, 0, 0.08].map((x, idx) => (
          <mesh key={idx} position={[x, 1.07, 0.02]}>
            <cylinderGeometry args={[0.011, 0.011, 0.11, 8]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.88} roughness={0.22} />
          </mesh>
        ))}
        <mesh position={[0, 1.02, 0.02]}>
          <boxGeometry args={[0.21, 0.06, 0.045]} />
          <meshStandardMaterial color="#1E293B" roughness={0.55} />
        </mesh>
        {/* Sensor status LED */}
        <mesh position={[0.135, 1.15, 0.025]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial
            color={reading.faults.sensorDisconnected || reading.faults.tempOutOfRange ? '#EF4444' : '#06B6D4'}
            emissive={reading.faults.sensorDisconnected || reading.faults.tempOutOfRange ? '#EF4444' : '#06B6D4'}
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>

      {/* 4. ACRYLIC RESERVOIR TANK + ANIMATED WATER & LEVEL POINTER */}
      <group position={[1.55, BASE_TOP_Y, -0.05]} {...makeHandlers('reservoir')}>
        {/* Silicone gasket base */}
        <mesh position={[0, 0.022, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.48, 0.044, 1.32]} />
          <meshStandardMaterial color="#586970" roughness={0.6} />
        </mesh>

        {/* Animated translucent water body */}
        <mesh
          ref={waterVolumeRef}
          position={[0, 0.04 + (maxWaterHeight * 0.7) / 2, 0]}
          scale={[1, 0.7, 1]}
          renderOrder={2}
        >
          <boxGeometry args={[1.38, maxWaterHeight, 1.22]} />
          <meshPhysicalMaterial
            color={reading.faults.dryRunBlocked ? '#F59E0B' : '#0EA5E9'}
            transparent
            opacity={0.44}
            roughness={0.1}
            clearcoat={0.9}
            depthWrite={false}
          />
        </mesh>
        {/* Crisp top meniscus plane */}
        <mesh
          ref={waterSurfaceRef}
          position={[0, 0.04 + maxWaterHeight * 0.7, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={3}
        >
          <planeGeometry args={[1.38, 1.22]} />
          <meshPhysicalMaterial
            color={reading.faults.dryRunBlocked ? '#FBBF24' : '#38BDF8'}
            transparent
            opacity={0.64}
            roughness={0.06}
            metalness={0.12}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Red/Cyan external meniscus level indicator marker */}
        <mesh ref={levelPointerRef} position={[-0.75, 0.9, 0.64]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.045, 0.1, 4]} />
          <meshStandardMaterial
            color={reading.faults.dryRunBlocked ? '#DC2626' : '#0284C7'}
            roughness={0.35}
          />
        </mesh>

        {/* Clear Acrylic Walls */}
        <mesh position={[0, 0.84, 0]} renderOrder={5}>
          <boxGeometry args={[1.44, 1.62, 1.28]} />
          <meshPhysicalMaterial
            color="#E0F2FE"
            transparent
            opacity={0.16}
            roughness={0.05}
            metalness={0.04}
            clearcoat={1}
            depthWrite={false}
            emissive={getHighlightEmissive('reservoir')}
            emissiveIntensity={isHighlighted('reservoir') ? 0.16 : 0}
          />
        </mesh>
        {/* Graduated scale + dry-run cutoff line on front acrylic panel */}
        <mesh position={[-0.24, 0.84, 0.648]} renderOrder={6}>
          <planeGeometry args={[0.92, 1.52]} />
          <meshBasicMaterial map={textures.tankScale} transparent depthWrite={false} />
        </mesh>
        {/* Brushed aluminum corner posts */}
        {[
          [-0.72, -0.64],
          [0.72, -0.64],
          [-0.72, 0.64],
          [0.72, 0.64],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.84, z]} castShadow>
            <boxGeometry args={[0.042, 1.64, 0.042]} />
            <meshStandardMaterial color="#83949C" metalness={0.76} roughness={0.28} />
          </mesh>
        ))}

        {/* Removable lid (lifts smoothly in Exploded View) */}
        <group ref={tankLidRef}>
          <mesh position={[0, 1.66, 0]} castShadow>
            <boxGeometry args={[1.5, 0.044, 1.34]} />
            <meshPhysicalMaterial color="#CBD5D9" transparent opacity={0.54} roughness={0.18} />
          </mesh>
          {/* Brass bulkhead grommet for tube pass-through */}
          <mesh position={[-0.31, 1.69, 0]}>
            <cylinderGeometry args={[0.082, 0.082, 0.06, 18]} />
            <meshStandardMaterial color="#C9A45C" metalness={0.86} roughness={0.24} />
          </mesh>
          <mesh position={[-0.31, 1.72, 0]}>
            <cylinderGeometry args={[0.056, 0.056, 0.04, 16]} />
            <meshStandardMaterial color="#1F2937" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* Rising aeration bubbles inside tank when pump runs */}
      <instancedMesh
        ref={bubblesRef}
        args={[geometries.bubbleGeom, undefined, bubbleCount]}
        frustumCulled={false}
      >
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.72}
          roughness={0.05}
          metalness={0.1}
        />
      </instancedMesh>

      {/* 5. WATER LEVEL SENSOR STRIP (mounted cleanly inside tank front-right) */}
      <group position={[1.96, BASE_TOP_Y + 0.72, 0.36]} {...makeHandlers('water_sensor')}>
        <mesh castShadow>
          <boxGeometry args={[0.26, 1.16, 0.026]} />
          <meshStandardMaterial
            map={textures.waterSensorSilkscreen}
            roughness={0.42}
            metalness={0.22}
            emissive={getHighlightEmissive('water_sensor')}
            emissiveIntensity={isHighlighted('water_sensor') ? 0.3 : 0}
          />
        </mesh>
        <mesh position={[0, 0.58, 0.022]}>
          <boxGeometry args={[0.22, 0.13, 0.065]} />
          <meshStandardMaterial color="#1E2529" roughness={0.5} />
        </mesh>
      </group>

      {/* 6. 3-6V MINI SUBMERSIBLE WATER PUMP */}
      <group position={[1.24, BASE_TOP_Y + 0.24, -0.05]} {...makeHandlers('pump')}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.19, 0.19, 0.44, 28]} />
          <meshStandardMaterial
            color="#F1F5F9"
            roughness={0.3}
            metalness={0.06}
            emissive={getHighlightEmissive('pump')}
            emissiveIntensity={isHighlighted('pump') ? 0.28 : 0}
          />
        </mesh>
        {/* Intake strainer cage */}
        <mesh position={[0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.165, 0.165, 0.1, 18]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
        {/* Outlet brass barb collar */}
        <mesh position={[0, 0.24, 0]} castShadow>
          <cylinderGeometry args={[0.062, 0.072, 0.2, 18]} />
          <meshStandardMaterial color="#C9A45C" metalness={0.85} roughness={0.25} />
        </mesh>
        {/* Suction base pad */}
        <mesh position={[0, -0.18, 0]}>
          <boxGeometry args={[0.34, 0.045, 0.3]} />
          <meshStandardMaterial color="#1E293B" roughness={0.82} />
        </mesh>
        {/* Spinning impeller ring indicator */}
        <mesh ref={impellerRef} position={[0, 0, 0.2]}>
          <torusGeometry args={[0.085, 0.02, 8, 20]} />
          <meshStandardMaterial
            color={reading.pumpOn ? '#06B6D4' : '#64748B'}
            emissive={reading.pumpOn ? '#0EA5E9' : '#000000'}
            emissiveIntensity={reading.pumpOn ? 1.6 : 0}
          />
        </mesh>
      </group>

      {/* 7. SILICONE TUBING + BRASS DRIP EMITTER + FALLING WATER DROP */}
      <group {...makeHandlers('tubing')}>
        <mesh geometry={geometries.tubeGeom} castShadow>
          <meshPhysicalMaterial
            color={reading.pumpOn ? '#BAE6FD' : '#E2E8F0'}
            transparent
            opacity={0.56}
            roughness={0.12}
            clearcoat={0.9}
            emissive={getHighlightEmissive('tubing')}
            emissiveIntensity={isHighlighted('tubing') ? 0.25 : 0}
          />
        </mesh>
        {/* Brass drip emitter nozzle & support clip */}
        <mesh position={[-1.3, BASE_TOP_Y + 1.44, 0.02]} castShadow>
          <cylinderGeometry args={[0.058, 0.032, 0.13, 18]} />
          <meshStandardMaterial color="#C9A45C" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Falling drip droplet onto soil bed */}
        <mesh ref={dripRef} position={[-1.3, BASE_TOP_Y + 1.32, 0.02]}>
          <sphereGeometry args={[0.034, 12, 12]} />
          <meshPhysicalMaterial
            color="#38BDF8"
            emissive="#0284C7"
            emissiveIntensity={0.6}
            roughness={0.05}
            transparent
            opacity={0.9}
          />
        </mesh>
        {/* Animated water droplets flowing through tube */}
        <instancedMesh
          ref={dropletsRef}
          args={[geometries.dropGeom, undefined, dropletCount]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color="#0284C7"
            emissive="#38BDF8"
            emissiveIntensity={1.2}
            roughness={0.08}
          />
        </instancedMesh>
      </group>

      {/* 8. ESP32-WROOM-32 DEVKIT + USB CABLE + LIVE SSD1306 OLED */}
      <group position={[-0.45, BASE_TOP_Y, 1.38]} {...makeHandlers('esp32')}>
        {/* 4 Brass standoffs */}
        {[
          [-0.42, -0.24],
          [0.42, -0.24],
          [-0.42, 0.24],
          [0.42, 0.24],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.04, z]}>
            <cylinderGeometry args={[0.026, 0.026, 0.08, 12]} />
            <meshStandardMaterial color="#C9A45C" metalness={0.86} roughness={0.24} />
          </mesh>
        ))}
        {/* Main dark PCB */}
        <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.98, 0.036, 0.56]} />
          <meshStandardMaterial
            map={textures.esp32Pcb}
            roughness={0.44}
            metalness={0.18}
            emissive={getHighlightEmissive('esp32')}
            emissiveIntensity={isHighlighted('esp32') ? 0.26 : 0}
          />
        </mesh>
        {/* Brushed silver ESP-WROOM-32 RF shield */}
        <mesh position={[0.16, 0.148, 0]} castShadow>
          <boxGeometry args={[0.42, 0.07, 0.36]} />
          <meshStandardMaterial map={textures.esp32Shield} metalness={0.86} roughness={0.24} />
        </mesh>
        {/* Wi-Fi PCB meander antenna */}
        <mesh position={[0.42, 0.116, 0]}>
          <boxGeometry args={[0.1, 0.012, 0.32]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.82} roughness={0.28} />
        </mesh>
        {/* Micro-USB port */}
        <mesh position={[-0.48, 0.132, 0]} castShadow>
          <boxGeometry args={[0.12, 0.055, 0.16]} />
          <meshStandardMaterial color="#CBD5E1" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Dual pin header rails */}
        {[-0.24, 0.24].map((z, idx) => (
          <mesh key={idx} position={[0, 0.125, z]}>
            <boxGeometry args={[0.78, 0.036, 0.042]} />
            <meshStandardMaterial color="#0F172A" roughness={0.58} />
          </mesh>
        ))}
        {/* Tactile EN / BOOT buttons */}
        {[-0.14, 0.14].map((z, idx) => (
          <mesh key={idx} position={[-0.36, 0.122, z]}>
            <boxGeometry args={[0.045, 0.025, 0.045]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.7} roughness={0.3} />
          </mesh>
        ))}
        {/* Power / Wi-Fi LEDs */}
        <mesh position={[-0.27, 0.125, 0.1]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.6} />
        </mesh>
        <mesh position={[-0.27, 0.125, -0.1]}>
          <sphereGeometry args={[0.018, 10, 10]} />
          <meshStandardMaterial
            color={reading.faults.sensorDisconnected ? '#F59E0B' : '#3B82F6'}
            emissive={reading.faults.sensorDisconnected ? '#F59E0B' : '#3B82F6'}
            emissiveIntensity={1.7}
          />
        </mesh>

        {/* Live SSD1306 Mini OLED Display mounted tilted on plinth front */}
        <group position={[0.02, 0.2, 0.44]} rotation={[-0.48, 0, 0]}>
          {/* Dark matte frame bezel */}
          <mesh castShadow>
            <boxGeometry args={[0.64, 0.36, 0.04]} />
            <meshStandardMaterial color="#182126" roughness={0.5} metalness={0.18} />
          </mesh>
          {/* Active emissive OLED screen */}
          <mesh position={[0, 0, 0.022]}>
            <planeGeometry args={[0.56, 0.28]} />
            <meshBasicMaterial map={textures.oledTexture} />
          </mesh>
        </group>
      </group>

      {/* Black braided 5V USB power cable plugged into ESP32 */}
      <mesh geometry={geometries.usbGeom} castShadow>
        <meshStandardMaterial color="#202529" roughness={0.72} />
      </mesh>

      {/* 9. 1-CHANNEL 5V RELAY MODULE */}
      <group position={[0.82, BASE_TOP_Y, 1.38]} {...makeHandlers('relay')}>
        {[
          [-0.32, -0.22],
          [0.32, -0.22],
          [-0.32, 0.22],
          [0.32, 0.22],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.04, z]}>
            <cylinderGeometry args={[0.024, 0.024, 0.08, 10]} />
            <meshStandardMaterial color="#C9A45C" metalness={0.86} roughness={0.24} />
          </mesh>
        ))}
        <mesh position={[0, 0.095, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.76, 0.034, 0.52]} />
          <meshStandardMaterial
            color="#152836"
            roughness={0.44}
            metalness={0.15}
            emissive={getHighlightEmissive('relay')}
            emissiveIntensity={isHighlighted('relay') ? 0.28 : 0}
          />
        </mesh>
        {/* Songle blue cube relay */}
        <mesh position={[0.02, 0.265, 0]} castShadow>
          <boxGeometry args={[0.37, 0.31, 0.29]} />
          <meshStandardMaterial map={textures.relayTop} roughness={0.26} metalness={0.05} />
        </mesh>
        {/* Green screw terminal block */}
        <mesh position={[0.28, 0.175, 0]} castShadow>
          <boxGeometry args={[0.145, 0.145, 0.37]} />
          <meshStandardMaterial color="#15803D" roughness={0.4} />
        </mesh>
        {[-0.11, 0, 0.11].map((z, idx) => (
          <mesh key={idx} position={[0.28, 0.254, z]}>
            <cylinderGeometry args={[0.028, 0.028, 0.015, 12]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
        {/* Optocoupler IC */}
        <mesh position={[-0.22, 0.12, -0.1]}>
          <boxGeometry args={[0.09, 0.03, 0.06]} />
          <meshStandardMaterial color="#181C1E" roughness={0.38} />
        </mesh>
        {/* Active relay coil LED */}
        <mesh position={[-0.24, 0.132, 0.11]}>
          <sphereGeometry args={[0.022, 10, 10]} />
          <meshStandardMaterial
            color={reading.pumpOn ? '#22C55E' : reading.faults.dryRunBlocked ? '#F59E0B' : '#475569'}
            emissive={reading.pumpOn ? '#22C55E' : reading.faults.dryRunBlocked ? '#F59E0B' : '#000000'}
            emissiveIntensity={reading.pumpOn || reading.faults.dryRunBlocked ? 1.8 : 0}
          />
        </mesh>
        {/* Input pin header */}
        <mesh position={[-0.31, 0.135, -0.04]}>
          <boxGeometry args={[0.05, 0.07, 0.18]} />
          <meshStandardMaterial color="#0F172A" roughness={0.6} />
        </mesh>
      </group>

      {/* Jumper wires + Animated signal/power flow pulses */}
      {geometries.wires.map((w, idx) => (
        <React.Fragment key={idx}>
          <mesh geometry={w.geom} castShadow>
            <meshStandardMaterial color={w.color} roughness={0.52} />
          </mesh>
          <mesh
            ref={(el) => {
              pulseRefs.current[idx] = el;
            }}
            geometry={geometries.pulseGeom}
            visible={showSignalFlow}
          >
            <meshBasicMaterial color={w.pulseColor} />
          </mesh>
        </React.Fragment>
      ))}

    </group>
  );
};
