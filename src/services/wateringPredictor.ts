import type { PlantProfile, PredictionResult, TelemetryReading } from '../types/hydro';

export function predictNextWatering(
  history: TelemetryReading[],
  profile: PlantProfile,
): PredictionResult {
  const recent = history.filter((pt) => !pt.pumpOn && !pt.faults.moistureStuck).slice(-18);
  if (recent.length < 4) {
    return {
      nextWateringMinutes: null,
      dryingRatePerHour: 0,
      dryingSlopePerSec: -0.01,
      rSquared: 0,
      modelNote: 'Collecting initial dry-phase samples for linear fit',
      confidenceLabel: 'Calibrating',
    };
  }

  const t0 = recent[0].timestamp;
  const xs = recent.map((pt) => (pt.timestamp - t0) / 3_600_000); // hours
  const ys = recent.map((pt) => pt.soilMoisture);

  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }

  const slopePerHr = den > 1e-8 ? num / den : -2.2 * profile.dryingRateMultiplier;
  const intercept = meanY - slopePerHr * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i++) {
    const pred = intercept + slopePerHr * xs[i];
    ssTot += (ys[i] - meanY) ** 2;
    ssRes += (ys[i] - pred) ** 2;
  }
  const rSquared = ssTot > 1e-6 ? Math.max(0, Math.min(1, 1 - ssRes / ssTot)) : 0.78;

  const latest = history[history.length - 1];
  const dryingRatePerHour = slopePerHr < -0.1 ? Math.abs(slopePerHr) : 2.1 * profile.dryingRateMultiplier;
  const dryingSlopePerSec = -Math.max(0.01, dryingRatePerHour / 3600);

  if (latest.pumpOn) {
    return {
      nextWateringMinutes: 0,
      dryingRatePerHour: Number(dryingRatePerHour.toFixed(1)),
      dryingSlopePerSec: Number(dryingSlopePerSec.toFixed(2)),
      rSquared: Number(rSquared.toFixed(2)),
      modelNote: 'Pump active — forecasting resumes after target reached',
      confidenceLabel: rSquared > 0.55 ? 'High (Linear Fit)' : 'Moderate',
    };
  }

  const deltaMoisture = latest.soilMoisture - profile.minMoisture;
  if (deltaMoisture <= 0) {
    return {
      nextWateringMinutes: 0,
      dryingRatePerHour: Number(dryingRatePerHour.toFixed(1)),
      dryingSlopePerSec: Number(dryingSlopePerSec.toFixed(2)),
      rSquared: Number(rSquared.toFixed(2)),
      modelNote: `Below ${profile.name} threshold (<${profile.minMoisture}%)`,
      confidenceLabel: 'High (Linear Fit)',
    };
  }

  const hoursLeft = deltaMoisture / dryingRatePerHour;
  const minutesLeft = Math.max(1, Math.round(hoursLeft * 60));

  return {
    nextWateringMinutes: minutesLeft,
    dryingRatePerHour: Number(dryingRatePerHour.toFixed(1)),
    dryingSlopePerSec: Number(dryingSlopePerSec.toFixed(2)),
    rSquared: Number(rSquared.toFixed(2)),
    modelNote: 'scikit-learn LinearRegression placeholder (evapotranspiration slope)',
    confidenceLabel: rSquared > 0.58 ? 'High (Linear Fit)' : rSquared > 0.3 ? 'Moderate' : 'Calibrating',
  };
}
