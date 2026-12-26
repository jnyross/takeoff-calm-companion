export type Signal = "lower" | "some" | "elevated";

const PRESSURE_LEVELS = [
  { hpa: 150, feet: 44300 }, { hpa: 200, feet: 38700 }, { hpa: 250, feet: 34100 },
  { hpa: 300, feet: 30200 }, { hpa: 400, feet: 23600 }, { hpa: 500, feet: 18400 },
  { hpa: 600, feet: 13800 }, { hpa: 700, feet: 9800 }, { hpa: 850, feet: 4900 },
  { hpa: 925, feet: 2600 }, { hpa: 1000, feet: 360 }
];

export function nearestPressureLevels(altitudeFt: number) {
  const sorted = [...PRESSURE_LEVELS].sort((a, b) => Math.abs(a.feet - altitudeFt) - Math.abs(b.feet - altitudeFt));
  return sorted.slice(0, 2).sort((a, b) => a.feet - b.feet);
}

// AWC can report a range (for example LGT-MOD) on either turbulence layer.
export function reportRank(value: unknown) {
  if (typeof value !== "string") return -1;
  const label = value.trim().toUpperCase();
  const intensity = /^(NEG|SMTH|SMOOTH|LGT|LIGHT|MOD|MODERATE|SEV|SEVERE|EXTM|EXTRM|EXTREME)$/;
  if (!label.split(/[- /]+/).every(part => intensity.test(part))) return -1;
  return /SEV|EXT/.test(label) ? 2 : /MOD|LGT|LIGHT/.test(label) ? 1 : 0;
}

export function rideHazard(value: unknown) {
  return typeof value === "string" && /^(?:(?:SEV|EMBD|FRQ|OBSC|SQL) )?(TURB|TURBULENCE|TS|TSGR|THUNDERSTORMS?|CONV|CONVECTIVE|CB)$/i.test(value);
}

export function comfortSignal(model: Signal | undefined, reports: { intensity: string }[], advisories: unknown[]): Signal {
  if (advisories.length || reports.some(r => reportRank(r.intensity) === 2)) return "elevated";
  if (model === "some" || model === "elevated" || reports.some(r => reportRank(r.intensity) === 1)) return "some";
  return "lower";
}
