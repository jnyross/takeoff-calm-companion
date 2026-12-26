import { validPoint } from "../../live";

export type Point = { lat: number; lon: number };
export const ADVISORY_RADIUS_KM = 500;

export function haversineKm(a: Point, b: Point) {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

// Keep each GeoJSON edge on the short side of the date line.
function wrap(degrees: number) {
  return degrees > 180 ? degrees - 360 : degrees < -180 ? degrees + 360 : degrees;
}

function position(value: unknown): value is number[] {
  return Array.isArray(value) && (value.length === 2 || value.length === 3)
    && value.every(Number.isFinite) && validPoint(value[1], value[0]);
}

function polygonDistance(point: Point, rings: unknown) {
  if (!Array.isArray(rings) || !rings.length) return NaN;
  let nearest = Infinity;
  let covered = false;
  for (const [index, ring] of rings.entries()) {
    if (!Array.isArray(ring) || ring.length < 4 || !position(ring[0])) return NaN;
    const first: number[] = ring[0];
    const last = ring[ring.length - 1];
    if (!position(last) || first.length !== last.length || first.some((n, i) => n !== last[i])) return NaN;

    let x = wrap(first[0] - point.lon);
    let y = first[1] - point.lat;
    const startX = x;
    let area = 0;
    let inside = false;
    let previous = haversineKm(point, { lon: first[0], lat: first[1] });
    nearest = Math.min(nearest, previous);
    for (let i = 1; i < ring.length; i++) {
      const next = ring[i];
      if (!position(next) || next.length !== first.length) return NaN;
      const dx = wrap(next[0] - ring[i - 1][0]);
      const dy = next[1] - ring[i - 1][1];
      if (Math.abs(dx) === 180) return NaN;
      const nextY = next[1] - point.lat;
      // Count crossings of an eastward ray in continuous, aircraft-relative longitude.
      if ((y > 0) !== (nextY > 0) && x - y * dx / dy > 0) inside = !inside;
      area += x * dy - y * dx;

      const distance = haversineKm(point, { lon: next[0], lat: next[1] });
      nearest = Math.min(nearest, distance);
      // A straight GeoJSON edge can be nearby even if both endpoints are far away.
      // Skip edges that cannot be nearer and within range, then refine to within a metre.
      const length = 112 * Math.hypot(dx, dy);
      if (length && previous + distance - length <= 2 * Math.min(nearest, ADVISORY_RADIUS_KM)) {
        const at = (t: number) => haversineKm(point, { lon: point.lon + x + dx * t, lat: point.lat + y + dy * t });
        let left = 0, right = 1;
        while ((right - left) * length > 0.001) {
          const third = (right - left) / 3;
          if (at(left + third) < at(right - third)) right -= third;
          else left += third;
        }
        nearest = Math.min(nearest, at((left + right) / 2));
      }
      previous = distance;
      x += dx;
      y = nextY;
    }
    if (Math.abs(area) < 1e-12 || Math.abs(x - startX) > 1e-7) return NaN;
    if (index === 0) covered = inside;
    else if (inside) covered = false;
  }
  return covered ? 0 : nearest;
}

export function advisoryDistance(point: Point, geometry: Record<string, unknown>) {
  const { type, coordinates } = geometry;
  if (type === undefined || type === "Polygon") return polygonDistance(point, coordinates);
  if (type !== "MultiPolygon" || !Array.isArray(coordinates) || !coordinates.length) return NaN;
  let nearest = Infinity;
  for (const polygon of coordinates) nearest = Math.min(nearest, polygonDistance(point, polygon));
  return nearest;
}
