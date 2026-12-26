export const MAX_AGE_MS = 120000;

export function normaliseCallsign(input: unknown) {
  const compact = typeof input === "string" ? input.toUpperCase().replace(/[\s-]/g, "") : "";
  return /^BA\d+$/.test(compact) ? `BAW${compact.slice(2)}` : compact;
}

export function validPoint(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

export function validAltitude(feet: number) {
  return Number.isFinite(feet) && feet >= -1000 && feet <= 65000;
}

export function positionAgeMs(seenSeconds: unknown, receivedAt: number, now = Date.now()) {
  if (typeof seenSeconds !== "number" || !Number.isFinite(seenSeconds) || seenSeconds < 0
    || !Number.isFinite(receivedAt) || receivedAt - now > MAX_AGE_MS) return Infinity;
  return seenSeconds * 1000 + Math.max(0, now - receivedAt);
}

export function usable(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { error, errors, success, ok, status } = value as Record<string, unknown>;
  if (error || (Array.isArray(errors) ? errors.length : errors) || success === false || ok === false) return false;
  if (typeof status === "string" && /^(error|failed|failure)$/i.test(status.trim())) return false;
  return !((typeof status === "number" || typeof status === "string") && Number(status) >= 400);
}

// AWC uses epoch seconds. Open-Meteo's ISO timestamps omit the requested UTC zone.
export function timestamp(value: unknown) {
  if (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))) {
    const epoch = Number(value);
    return new Date(epoch < 1e11 ? epoch * 1000 : epoch).getTime();
  }
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(value)) return NaN;
  return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z");
}

export function cacheFor(remainingMs: number, browserSeconds: number, sharedSeconds: number) {
  const seconds = Math.floor(remainingMs / 1000);
  return seconds > 0
    ? `public, max-age=${Math.min(browserSeconds, seconds)}, s-maxage=${Math.min(sharedSeconds, seconds)}, must-revalidate`
    : "no-store";
}
