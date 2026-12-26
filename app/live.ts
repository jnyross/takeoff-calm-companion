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

const STATUS_FIELDS = [
  "status", "statusCode", "status_code", "httpStatus", "http_status",
  "httpStatusCode", "http_status_code", "statusText", "status_text"
];

// AWC uses "success". A provider can also embed an HTTP status line in a 200 response.
function successfulStatus(status: unknown) {
  if (status === undefined || status === 200) return true;
  return typeof status === "string"
    && /^(?:success|ok|(?:HTTP(?:\/\d+(?:\.\d+)?)?\s+)?200(?:\s+OK)?)$/i.test(status.trim());
}

// Generic fields can also contain non-HTTP data, so only reject explicit failures there.
function failureDetail(value: unknown) {
  if (typeof value !== "string" && typeof value !== "number") return false;
  return /^(?:(?:HTTP(?:\/[\d.]+)?\s+)?[45]\d{2}(?!\d)|(?:service\s+)?unavailable\b)/i.test(String(value).trim());
}

export function usable(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  const { error, errors, success, ok } = record;
  if (error || (Array.isArray(errors) ? errors.length : errors) || success === false || ok === false) return false;
  return STATUS_FIELDS.every(field => successfulStatus(record[field]))
    && !failureDetail(record.code) && !failureDetail(record.message) && !failureDetail(record.reason);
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
