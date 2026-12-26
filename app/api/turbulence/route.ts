import { NextRequest, NextResponse } from "next/server";
import { comfortSignal, nearestPressureLevels, reportRank, rideHazard, type Signal } from "../../outlook";

type Point = { lat: number; lon: number };
type ProviderRecord = Record<string, unknown>;
type Report = { intensity: string; altitudeFt: number | null; distanceKm: number | null; age: string; raw: string };
const HOUR = 60 * 60 * 1000;

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const result = typeof value === "number" ? value : Number(value);
  return Number.isFinite(result) ? result : null;
}

function usable(value: unknown): value is ProviderRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { error, errors, success, ok, status } = value as ProviderRecord;
  return !error && !(Array.isArray(errors) ? errors.length : errors) && success !== false && ok !== false
    && !(typeof status === "number" && status >= 400) && !(typeof status === "string" && /^(error|failed|failure)$/i.test(status));
}

function textValue(record: ProviderRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

// AWC uses epoch seconds. Open-Meteo's ISO timestamps omit the zone we requested (UTC).
function timestamp(value: unknown) {
  if (typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value))) {
    const epoch = Number(value);
    return new Date(epoch < 1e11 ? epoch * 1000 : epoch).getTime();
  }
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(value)) return NaN;
  return Date.parse(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z");
}

function validPoint(lat: number, lon: number) {
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

function haversineKm(a: Point, b: Point) {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

// Scan GeoJSON without spreading an unbounded polygon into Math.min().
function nearestDistance(point: Point, coordinates: unknown, depth = 0): number {
  if (!Array.isArray(coordinates) || !coordinates.length || depth > 3) return NaN;
  const [lon, lat] = coordinates;
  if (typeof lon === "number" && typeof lat === "number") {
    return validPoint(lat, lon) ? haversineKm(point, { lat, lon }) : NaN;
  }
  let distance = Infinity;
  for (const item of coordinates) distance = Math.min(distance, nearestDistance(point, item, depth + 1));
  return distance;
}

function vectorWind(speedKt: number, directionDeg: number) {
  const radians = directionDeg * Math.PI / 180;
  return { u: -speedKt * Math.sin(radians), v: -speedKt * Math.cos(radians) };
}

function forecastAt(weather: unknown, point: Point, levels: ReturnType<typeof nearestPressureLevels>, now: number) {
  if (!usable(weather) || !usable(weather.hourly)) return null;
  const { hourly, hourly_units: units, latitude, longitude } = weather;
  if (units !== undefined && !usable(units)) return null;
  if (weather.utc_offset_seconds !== undefined && weather.utc_offset_seconds !== 0) return null;
  if (weather.timezone !== undefined && (typeof weather.timezone !== "string" || !/^(Etc\/)?(GMT|UTC)$/.test(weather.timezone))) return null;
  if (units?.time !== undefined && units.time !== "iso8601" && units.time !== "unixtime") return null;
  // Allow for the provider rounding the requested position to a nearby grid centre.
  if (latitude !== undefined || longitude !== undefined) {
    if (typeof latitude !== "number" || typeof longitude !== "number" || !validPoint(latitude, longitude)
      || haversineKm(point, { lat: latitude, lon: longitude }) > 50) return null;
  }
  const hour = now - now % HOUR;
  const index = hourly.time === undefined ? 0
    : Array.isArray(hourly.time) ? hourly.time.findIndex(time => timestamp(time) === hour) : -1;
  if (index < 0) return null;

  const reading = (key: string, unit: string, max: number) => {
    const values = hourly[key];
    if (!Array.isArray(values) || (units?.[key] !== undefined && units[key] !== unit)) return null;
    if (hourly.time === undefined && values.length !== 1) return null;
    const value = values[index];
    return typeof value === "number" && value >= 0 && value <= max ? value : null;
  };
  const lowSpeed = reading(`wind_speed_${levels[0].hpa}hPa`, "kn", 400);
  const lowDir = reading(`wind_direction_${levels[0].hpa}hPa`, "°", 360);
  const highSpeed = reading(`wind_speed_${levels[1].hpa}hPa`, "kn", 400);
  const highDir = reading(`wind_direction_${levels[1].hpa}hPa`, "°", 360);
  let shear: number | null = null;
  if (lowSpeed != null && lowDir != null && highSpeed != null && highDir != null) {
    const low = vectorWind(lowSpeed, lowDir);
    const high = vectorWind(highSpeed, highDir);
    const vectorChange = Math.hypot(high.u - low.u, high.v - low.v);
    shear = vectorChange / (Math.abs(levels[1].feet - levels[0].feet) / 1000);
  }
  const cape = reading("cape", "J/kg", 20000);
  const showers = reading("showers", "mm", 1000);
  const precipitation = reading("precipitation", "mm", 1000);
  const code = reading("weather_code", "wmo code", 99);
  const weatherCode = code != null && [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
    80, 81, 82, 85, 86, 95, 96, 97, 98, 99].includes(code) ? code : null;
  if (shear == null && cape == null && showers == null && weatherCode == null) return null;
  const convective = (cape ?? 0) >= 1000 && ((showers ?? 0) > 0 || (precipitation ?? 0) > 0) || (weatherCode ?? 0) >= 95;
  const mixed = (cape ?? 0) >= 500 || (showers ?? 0) >= 0.5 || (shear ?? 0) >= 3;
  const signal: Signal = convective || (shear ?? 0) >= 6 ? "elevated" : mixed ? "some" : "lower";
  return {
    signal,
    shearKtPer1000Ft: shear == null ? null : Math.round(shear * 10) / 10,
    cape,
    precipitationMm: precipitation,
    levels: levels.map(level => level.hpa),
    note: "Heuristic comfort signal from forecast upper-air wind shear and convective weather; not WAFS EDR."
  };
}

function rideReports(payload: unknown, point: Point, now: number) {
  const rows = Array.isArray(payload) ? payload : usable(payload) ? payload.data : null;
  if (!Array.isArray(rows)) return null;
  // Keep bounded display details while considering both AWC layers and every report.
  const groups: Report[][] = [[], [], []];
  for (const row of rows) {
    if (!usable(row)) continue;
    const time = row.obsTime ?? row.observationTime ?? row.reportTime ?? row.receiptTime;
    if (time !== undefined) {
      const age = now - timestamp(time);
      if (!(age >= -5 * 60000 && age <= 3 * HOUR)) continue;
    }
    let distanceKm = null;
    if ("lat" in row || "lon" in row || "latitude" in row || "longitude" in row) {
      const lat = numeric(row.lat ?? row.latitude);
      const lon = numeric(row.lon ?? row.longitude);
      if (lat == null || lon == null || !validPoint(lat, lon)) continue;
      // Check the requested bounding box with room for its two-decimal rounding.
      const deltaLon = Math.abs(lon - point.lon);
      if (Math.abs(lat - point.lat) > 3.01 || Math.min(deltaLon, 360 - deltaLon) > 4.01) continue;
      distanceKm = Math.round(haversineKm(point, { lat, lon }));
    }
    let rank = -1;
    let intensity = "";
    for (const key of ["tbInt1", "tbInt2", "turbInten", "turbulenceIntensity", "turbulence"]) {
      const value = row[key];
      if (typeof value !== "string") continue;
      const severity = reportRank(value);
      if (severity > rank) {
        rank = severity;
        intensity = value.trim();
      }
    }
    if (rank < 0 || groups[rank].length >= 5) continue;
    const flightLevel = numeric(row.fltLvl ?? row.flightLevel ?? row.altitude);
    groups[rank].push({
      intensity,
      altitudeFt: flightLevel == null ? null : flightLevel < 1000 ? flightLevel * 100 : flightLevel,
      distanceKm,
      age: time === undefined ? "" : new Date(timestamp(time)).toISOString(),
      raw: textValue(row, ["rawOb", "rawText", "rawReport"]).slice(0, 180)
    });
  }
  const reports = groups.reverse().flat().slice(0, 5);
  return rows.length && !reports.length ? null : reports;
}

function nearbyAdvisories(payload: unknown, point: Point, now: number) {
  if (!usable(payload) || !Array.isArray(payload.features)) return null;
  const advisories = [];
  let available = payload.features.length === 0;
  for (const feature of payload.features) {
    if (!usable(feature) || !usable(feature.properties)) continue;
    const properties = feature.properties;
    const start = properties.validTimeFrom ?? properties.validFrom ?? properties.startTime;
    const end = properties.validTimeTo ?? properties.validTo ?? properties.endTime;
    if (start !== undefined && !(timestamp(start) <= now)) continue;
    if (end !== undefined && !(timestamp(end) > now)) continue;
    const hazard = textValue(properties, ["hazard", "phenomenon", "type"]);
    const relevant = rideHazard(hazard);
    if (!relevant && !/^(ICE|ICING|MTW|DS|SS|TC|VA)$/i.test(hazard)) continue;
    let distance = null;
    if (feature.geometry !== undefined) {
      if (!usable(feature.geometry)) continue;
      distance = nearestDistance(point, feature.geometry.coordinates);
      if (!Number.isFinite(distance)) continue;
    }
    available = true;
    if (!relevant || (distance != null && distance > 500)) continue;
    advisories.push({
      hazard,
      name: textValue(properties, ["firName", "firId", "icaoId", "name"]) || "International SIGMET",
      validTo: end === undefined ? "" : new Date(timestamp(end)).toISOString(),
      distanceKm: distance == null ? null : Math.round(distance)
    });
    if (advisories.length === 5) break;
  }
  return available ? advisories : null;
}

async function fetchJson(url: string, signal: AbortSignal, userAgent = "TakeoffCalmCompanion/1.0 contact: site-owner") {
  const response = await fetch(url, {
    headers: { Accept: "application/json, application/geo+json", "User-Agent": userAgent },
    cache: "no-store",
    signal
  });
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  const body: unknown = await response.json();
  signal.throwIfAborted();
  return body;
}

export async function GET(request: NextRequest) {
  const lat = numeric(request.nextUrl.searchParams.get("lat"));
  const lon = numeric(request.nextUrl.searchParams.get("lon"));
  const altitudeFt = numeric(request.nextUrl.searchParams.get("altitudeFt") ?? 30000);
  if (lat == null || lon == null || !validPoint(lat, lon) || altitudeFt == null || altitudeFt < -1000 || altitudeFt > 65000) {
    return NextResponse.json({ error: "A valid aircraft position and altitude are required." },
      { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const point = { lat, lon };
  const levels = nearestPressureLevels(altitudeFt);
  const hourly = [
    ...levels.flatMap(level => [`wind_speed_${level.hpa}hPa`, `wind_direction_${level.hpa}hPa`]),
    "cape", "showers", "precipitation", "weather_code"
  ];
  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.searchParams.set("latitude", lat.toFixed(4));
  weatherUrl.searchParams.set("longitude", lon.toFixed(4));
  weatherUrl.searchParams.set("hourly", hourly.join(","));
  weatherUrl.searchParams.set("forecast_hours", "3");
  weatherUrl.searchParams.set("wind_speed_unit", "kn");
  weatherUrl.searchParams.set("timezone", "UTC");

  const pirepUrl = new URL("https://aviationweather.gov/api/data/pirep");
  pirepUrl.searchParams.set("bbox", `${(lat - 3).toFixed(2)},${(lon - 4).toFixed(2)},${(lat + 3).toFixed(2)},${(lon + 4).toFixed(2)}`);
  pirepUrl.searchParams.set("format", "json");
  pirepUrl.searchParams.set("age", "3");

  const isigmetUrl = "https://aviationweather.gov/api/data/isigmet?format=geojson";
  const deadline = AbortSignal.timeout(5000);
  // Isolate decoding as well as network failures so one bad source cannot hide another.
  const [forecast, rides, warnings] = await Promise.allSettled([
    fetchJson(weatherUrl.toString(), deadline, "TakeoffCalmCompanion/1.0").then(data => forecastAt(data, point, levels, Date.now())),
    fetchJson(pirepUrl.toString(), deadline).then(data => rideReports(data, point, Date.now())),
    fetchJson(isigmetUrl, deadline).then(data => nearbyAdvisories(data, point, Date.now()))
  ]);

  const model = forecast.status === "fulfilled" ? forecast.value : null;
  const reports = rides.status === "fulfilled" ? rides.value : null;
  const advisories = warnings.status === "fulfilled" ? warnings.value : null;
  const availability = { model: model != null, reports: reports != null, advisories: advisories != null };

  if (!availability.model && !availability.reports && !availability.advisories) {
    return NextResponse.json({
      error: "The turbulence outlook is unavailable. No weather source could be checked.",
      signal: null, availability, model, reports: [], advisories: []
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const signal = comfortSignal(model?.signal, reports ?? [], advisories ?? []);
  const message = signal === "elevated"
    ? "A stronger weather or reported-bump signal is nearby. This is about comfort: crews have operational weather, ride reports and options to change speed, altitude or route."
    : signal === "some"
      ? "Some bump-producing signals are nearby. Bumps can be uncomfortable without meaning the aircraft is in difficulty. Keep your belt comfortably fastened."
      : "No significant nearby advisory, ride report or strong model signal was found. That cannot promise perfectly smooth air, so keep your belt comfortably fastened.";

  return NextResponse.json({
    signal,
    message,
    generatedAt: Date.now(),
    position: { lat, lon, altitudeFt },
    model,
    reports: reports ?? [],
    advisories: advisories ?? [],
    availability,
    sources: {
      advisories: "NOAA/NWS Aviation Weather Center international SIGMETs",
      reports: "NOAA/NWS Aviation Weather Center PIREPs/AIREPs",
      model: "Open-Meteo upper-air forecast model"
    }
  }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60, must-revalidate" } });
}
