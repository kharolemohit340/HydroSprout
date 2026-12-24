import type { CameraPreset, HardwareId, HardwareSpec, PlantProfile } from '../types/hydro';

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Overview',
    position: [4.8, 3.8, 6.2],
    target: [0.05, 0.85, 0.0],
  },
  {
    id: 'soil',
    label: 'Soil & Probe',
    position: [-2.85, 2.35, 3.3],
    target: [-1.45, 0.95, 0.05],
  },
  {
    id: 'reservoir',
    label: 'Reservoir & Pump',
    position: [2.75, 2.25, 3.3],
    target: [1.35, 0.72, -0.05],
  },
  {
    id: 'electronics',
    label: 'ESP32 & Relay',
    position: [0.15, 2.15, 3.25],
    target: [0.0, 0.25, 1.35],
  },
];

export const HARDWARE_SPECS: Record<HardwareId, HardwareSpec> = {
  pot: {
    id: 'pot',
    name: 'Plant Pot & Soil Bed',
    shortLabel: 'Plant & Soil',
    model: 'Cutaway Terracotta + Potting Mix',
    gpio: 'Mechanical',
    voltage: 'Passive',
    role: 'Growing medium & drainage zone',
    description:
      '240-degree cutaway container revealing gravel drainage, potting substrate, and root moisture zone. Soil tint shifts dynamically with live capacitive moisture readings.',
    focusPreset: 'soil',
    labelAnchor: [-1.6, 1.85, 0.0],
  },
  soil_probe: {
    id: 'soil_probe',
    name: 'Capacitive Soil Moisture Probe',
    shortLabel: 'Soil Probe',
    model: 'v1.2 Corrosion-Resistant Sensor',
    gpio: 'GPIO 34 (ADC1_CH6)',
    voltage: '3.3V – 5V DC',
    role: 'Analog dielectric moisture sensing',
    description:
      'Measures changes in soil capacitance rather than exposed resistance, preventing probe corrosion. Calibrated between dry air (3400 ADC) and saturated water (1450 ADC).',
    focusPreset: 'soil',
    labelAnchor: [-1.05, 1.62, 0.56],
  },
  dht11: {
    id: 'dht11',
    name: 'DHT11 Environment Module',
    shortLabel: 'DHT11 Sensor',
    model: 'Digital Temp & Humidity Sensor',
    gpio: 'GPIO 4 (Data + 10kΩ Pull-up)',
    voltage: '3.3V – 5V DC',
    role: 'Ambient climate monitoring',
    description:
      'Tracks ambient air temperature (0–50 °C) and relative humidity (20–90% RH) around the canopy to detect heat stress and refine watering predictions.',
    focusPreset: 'overview',
    labelAnchor: [-0.2, 2.08, -0.78],
  },
  reservoir: {
    id: 'reservoir',
    name: 'Acrylic Reservoir Tank',
    shortLabel: 'Reservoir Tank',
    model: '2.5L Graduated Water Chamber',
    gpio: 'Mechanical',
    voltage: 'Passive',
    role: 'Source water storage & dry-run guard',
    description:
      'Clear acrylic vessel with volume graduations and anti-siphon tube grommet. Translucent water volume animates directly from tank-level telemetry.',
    focusPreset: 'reservoir',
    labelAnchor: [1.58, 2.05, 0.05],
  },
  water_sensor: {
    id: 'water_sensor',
    name: 'Water Level Sensor Strip',
    shortLabel: 'Level Sensor',
    model: 'Conductive Trace Analog Module',
    gpio: 'GPIO 35 (ADC1_CH7)',
    voltage: '3.3V – 5V DC',
    role: 'Dry-run protection feedback',
    description:
      'Exposed parallel copper traces detect immersion depth inside the tank. Immediately locks out the relay and triggers an alert below the configured dry-run threshold.',
    focusPreset: 'reservoir',
    labelAnchor: [2.05, 1.15, 0.42],
  },
  pump: {
    id: 'pump',
    name: 'Mini Submersible Water Pump',
    shortLabel: 'Water Pump',
    model: 'DC 3–6V Centrifugal Micro-Pump',
    gpio: 'Via Relay NO / COM',
    voltage: '5V DC (USB Rail)',
    role: 'Active irrigation actuator',
    description:
      'Compact brushless submersible pump rated at 80–120 L/hr. Powered exclusively through the isolated relay contact with hardware max-runtime protection.',
    focusPreset: 'reservoir',
    labelAnchor: [1.82, 0.68, 0.72],
  },
  tubing: {
    id: 'tubing',
    name: 'Silicone Delivery Tubing',
    shortLabel: 'Water Tubing',
    model: '6mm ID Food-Grade Silicone Line',
    gpio: 'Hydraulic Path',
    voltage: 'Passive',
    role: 'Pressurized water transport',
    description:
      'Flexible arch linking the submerged pump nozzle to the drip emitter over the soil bed. Animated droplets indicate active pumping flow.',
    focusPreset: 'overview',
    labelAnchor: [-0.08, 2.08, 0.05],
  },
  relay: {
    id: 'relay',
    name: '1-Channel Relay Module',
    shortLabel: 'Relay Module',
    model: '5V Optocoupler SRD-05VDC-SL-C',
    gpio: 'GPIO 26 (Active LOW)',
    voltage: '5V Coil / 3.3V Logic',
    role: 'Isolated pump power switching',
    description:
      'Electromagnetically isolates the ESP32 logic pin from the pump motor inductive load. Status LED lights whenever the coil closes to drive irrigation.',
    focusPreset: 'electronics',
    labelAnchor: [0.95, 0.82, 1.52],
  },
  esp32: {
    id: 'esp32',
    name: 'ESP32 Wi-Fi Controller',
    shortLabel: 'ESP32 DevKit',
    model: 'ESP32-WROOM-32 (Dual-Core)',
    gpio: 'Master MCU + Wi-Fi 2.4GHz',
    voltage: '5V USB / 3.3V Logic',
    role: 'Edge logic, telemetry & safety loop',
    description:
      'Runs closed-loop hysteresis watering control, dry-run interlock, watchdog max-runtime cutoff, and streams JSON telemetry over WebSocket/REST to this dashboard.',
    focusPreset: 'electronics',
    labelAnchor: [-0.62, 0.82, 1.52],
  },
};

export const PLANT_PROFILES: PlantProfile[] = [
  {
    id: 'foliage',
    name: 'Indoor Foliage',
    botanicalExample: 'Monstera / Pothos',
    minMoisture: 35,
    maxMoisture: 65,
    idealTempRange: [19, 30],
    idealHumidityRange: [45, 78],
    dryingRateMultiplier: 1.0,
  },
  {
    id: 'herbs',
    name: 'Kitchen Herbs',
    botanicalExample: 'Basil / Mint / Tomato',
    minMoisture: 45,
    maxMoisture: 75,
    idealTempRange: [18, 28],
    idealHumidityRange: [45, 70],
    dryingRateMultiplier: 1.25,
  },
  {
    id: 'fern',
    name: 'Moisture-Loving Fern',
    botanicalExample: 'Boston Fern / Calathea',
    minMoisture: 55,
    maxMoisture: 82,
    idealTempRange: [18, 26],
    idealHumidityRange: [60, 85],
    dryingRateMultiplier: 1.15,
  },
  {
    id: 'succulent',
    name: 'Arid Succulent',
    botanicalExample: 'Echeveria / Aloe Vera',
    minMoisture: 18,
    maxMoisture: 42,
    idealTempRange: [20, 34],
    idealHumidityRange: [25, 55],
    dryingRateMultiplier: 0.55,
  },
];

export const HARDWARE_LIST: HardwareSpec[] = Object.values(HARDWARE_SPECS);
