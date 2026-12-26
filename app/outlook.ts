import { MAX_AGE_MS, timestamp } from "./live";

export const OUTLOOK_VERSION = 2;
export const HOUR = 3600000;
export const REPORT_WINDOW = 3 * HOUR;
export const REPORT_CLOCK_SKEW = 5 * 60000;
export type Signal = "lower" | "some" | "elevated";
export type Readings = {
  shearKtPer1000Ft: number | null;
  cape: number | null;
  showersMm: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
};

// Keep the evidence behind the signal available for validation on the page.
export function modelSignal(readings: Readings): Signal | null {
  const { shearKtPer1000Ft: shear, cape, showersMm: showers, precipitationMm: rain, weatherCode: code } = readings;
  const bounded = (n: number | null, max: number) => n === null || (Number.isFinite(n) && n >= 0 && n <= max);
  if (!bounded(shear, 400) || !bounded(cape, 20000) || !bounded(showers, 1000) || !bounded(rain, 1000)) return null;
  if (code !== null && ![0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
    80, 81, 82, 85, 86, 95, 96, 97, 98, 99].includes(code)) return null;
  if (shear == null && cape == null && showers == null && code == null) return null;
  const convective = (cape ?? 0) >= 1000 && ((showers ?? 0) > 0 || (rain ?? 0) > 0) || (code ?? 0) >= 95;
  const mixed = (cape ?? 0) >= 500 || (showers ?? 0) >= 0.5 || (shear ?? 0) >= 3;
  return convective || (shear ?? 0) >= 6 ? "elevated" : mixed ? "some" : "lower";
}

// The latest that displayed evidence can last. The API also knows about evidence that has not started yet.
export function evidenceExpiry(data: {
  generatedAt: number; model: Readings | null; reports: { age: string }[]; advisories: { validTo: string }[];
}) {
  let end = data.generatedAt + MAX_AGE_MS;
  if (data.model) end = Math.min(end, data.generatedAt - data.generatedAt % HOUR + HOUR);
  for (const report of data.reports) {
    if (report.age === "") continue;
    const observed = timestamp(report.age);
    if (observed > data.generatedAt + REPORT_CLOCK_SKEW) return NaN;
    end = Math.min(end, observed + REPORT_WINDOW);
  }
  for (const advisory of data.advisories) {
    if (advisory.validTo !== "") end = Math.min(end, timestamp(advisory.validTo));
  }
  return end;
}

const PRESSURE_LEVELS = [
  { hpa: 150, feet: 44300 }, { hpa: 200, feet: 38700 }, { hpa: 250, feet: 34100 },
  { hpa: 300, feet: 30200 }, { hpa: 400, feet: 23600 }, { hpa: 500, feet: 18400 },
  { hpa: 600, feet: 13800 }, { hpa: 700, feet: 9800 }, { hpa: 850, feet: 4900 },
  { hpa: 925, feet: 2600 }, { hpa: 1000, feet: 360 }
];

// Without an altitude there is no layer to choose, so no upper-air wind can describe the aircraft.
export function nearestPressureLevels(altitudeFt: number | null) {
  if (altitudeFt == null) return [];
  const sorted = [...PRESSURE_LEVELS].sort((a, b) => Math.abs(a.feet - altitudeFt) - Math.abs(b.feet - altitudeFt));
  return sorted.slice(0, 2).sort((a, b) => a.feet - b.feet);
}

// AWC can report a range (for example LGT-MOD) on either turbulence layer.
export function reportRank(value: unknown) {
  if (typeof value !== "string") return -1;
  const label = value.trim().toUpperCase();
  if (label === "NEG") return 0;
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
