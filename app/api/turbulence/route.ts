import { NextRequest, NextResponse } from "next/server";
import { cacheFor, timestamp, usable, validAltitude, validPoint } from "../../live";
import {
  comfortSignal, evidenceExpiry, HOUR, modelSignal, nearestPressureLevels, OUTLOOK_VERSION,
  REPORT_CLOCK_SKEW, REPORT_WINDOW, reportRank, rideHazard
} from "../../outlook";
import { ADVISORY_RADIUS_KM, advisoryDistance, haversineKm, type Point } from "./geometry";

type ProviderRecord = Record<string, unknown>;
// When the same data would next give a different answer. Known even if the source is not usable yet.
type Reading<T> = { value: T | null; changesAt: number };
type Report = { intensity: string; altitudeFt: number | null; distanceKm: number | null; age: string; raw: string };

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const result = typeof value === "number" ? value : Number(value);
  return Number.isFinite(result) ? result : null;
}

function textValue(record: ProviderRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function vectorWind(speedKt: number, directionDeg: number) {
  const radians = directionDeg * Math.PI / 180;
  return { u: -speedKt * Math.sin(radians), v: -speedKt * Math.cos(radians) };
}

function forecastAt(weather: unknown, point: Point, levels: ReturnType<typeof nearestPressureLevels>, now: number) {
  let changesAt = Infinity;
  const unavailable = () => ({ value: null, changesAt });
  if (!usable(weather) || !usable(weather.hourly)) return unavailable();
  const { hourly, hourly_units: units, latitude, longitude } = weather;
  if (units !== undefined && !usable(units)) return unavailable();
  if (weather.utc_offset_seconds !== undefined && weather.utc_offset_seconds !== 0) return unavailable();
  if (weather.timezone !== undefined && (typeof weather.timezone !== "string" || !/^(Etc\/)?(GMT|UTC)$/.test(weather.timezone))) return unavailable();
  if (units?.time !== undefined && units.time !== "iso8601" && units.time !== "unixtime") return unavailable();
  // Allow for the provider rounding the requested position to a nearby grid centre.
  if (latitude !== undefined || longitude !== undefined) {
    if (typeof latitude !== "number" || typeof longitude !== "number" || !validPoint(latitude, longitude)
      || haversineKm(point, { lat: latitude, lon: longitude }) > 50) return unavailable();
  }
  const hour = now - now % HOUR;
  if (hourly.time !== undefined && !Array.isArray(hourly.time)) return unavailable();
  const times = hourly.time?.map(timestamp) ?? [hour];
  // The next hour can bring a stronger signal, even if this hour has no reading at all.
  changesAt = Math.min(...times.filter(time => time > now));
  const index = times.indexOf(hour);
  if (index < 0 || index !== times.lastIndexOf(hour)) return unavailable();
  // A conflicting time axis can hide a stronger signal in another field.
  if (!times.every(Number.isFinite)
    || Object.values(hourly).some(series => Array.isArray(series) && series.length !== times.length)) return unavailable();

  const reading = (key: string, unit: string, max: number) => {
    const values = hourly[key];
    if (!Array.isArray(values) || (units?.[key] !== undefined && units[key] !== unit)) return null;
    const value = values[index];
    return typeof value === "number" && value >= 0 && value <= max ? value : null;
  };
  const [low, high] = levels.map(({ hpa, feet }) => {
    const speed = reading(`wind_speed_${hpa}hPa`, "kn", 400);
    const direction = reading(`wind_direction_${hpa}hPa`, "°", 360);
    return speed == null || direction == null ? null : { feet, ...vectorWind(speed, direction) };
  });
  const shear = low && high
    ? Math.hypot(high.u - low.u, high.v - low.v) / (Math.abs(high.feet - low.feet) / 1000)
    : null;
  const readings = {
    shearKtPer1000Ft: shear,
    cape: reading("cape", "J/kg", 20000),
    showersMm: reading("showers", "mm", 1000),
    precipitationMm: reading("precipitation", "mm", 1000),
    weatherCode: reading("weather_code", "wmo code", 99)
  };
  const signal = modelSignal(readings);
  if (!signal) return unavailable();
  return { changesAt, value: {
    signal,
    ...readings,
    levels: levels.map(level => level.hpa),
    note: "Heuristic comfort signal from forecast upper-air wind shear and convective weather; not WAFS EDR."
  } };
}

function rideReports(payload: unknown, point: Point, now: number): Reading<Report[]> {
  const rows = Array.isArray(payload) ? payload : usable(payload) ? payload.data : null;
  let changesAt = Infinity;
  if (!Array.isArray(rows)) return { value: null, changesAt };
  // Keep bounded display details while considering both AWC layers and every report.
  const groups: Report[][] = [[], [], []];
  // The strongest report with an unreadable place or time. Milder ones cannot give an all-clear beside it.
  let unreadable = -1;
  for (const row of rows) {
    if (!usable(row)) continue;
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
    let distanceKm = null;
    let placed = true;
    if ("lat" in row || "lon" in row || "latitude" in row || "longitude" in row) {
      const lat = numeric(row.lat ?? row.latitude);
      const lon = numeric(row.lon ?? row.longitude);
      placed = lat != null && lon != null && validPoint(lat, lon);
      if (lat != null && lon != null && placed) {
        // Check the requested bounding box with room for its two-decimal rounding.
        const deltaLon = Math.abs(lon - point.lon);
        if (Math.abs(lat - point.lat) > 3.01 || Math.min(deltaLon, 360 - deltaLon) > 4.01) continue;
        distanceKm = Math.round(haversineKm(point, { lat, lon }));
      }
    }
    const time = row.obsTime ?? row.observationTime ?? row.reportTime ?? row.receiptTime;
    const observed = time === undefined ? null : timestamp(time);
    if (observed != null && Number.isFinite(observed)) {
      if (now >= observed + REPORT_WINDOW) continue;
      const countsFrom = observed - REPORT_CLOCK_SKEW;
      if (countsFrom > now) {
        changesAt = Math.min(changesAt, countsFrom);
        continue;
      }
      changesAt = Math.min(changesAt, observed + REPORT_WINDOW);
    }
    if (!placed || Number.isNaN(observed)) {
      unreadable = Math.max(unreadable, rank);
      continue;
    }
    const flightLevel = numeric(row.fltLvl ?? row.flightLevel ?? row.altitude);
    groups[rank].push({
      intensity,
      altitudeFt: flightLevel == null ? null : flightLevel < 1000 ? flightLevel * 100 : flightLevel,
      distanceKm,
      age: observed == null ? "" : new Date(observed).toISOString(),
      raw: textValue(row, ["rawOb", "rawText", "rawReport"]).slice(0, 180)
    });
  }
  const strongest = groups.findLastIndex(group => group.length);
  const reports = groups.reverse().flat().slice(0, 5);
  return { value: (rows.length && !reports.length) || unreadable > strongest ? null : reports, changesAt };
}

function nearbyAdvisories(payload: unknown, point: Point, now: number) {
  const advisories = [];
  let changesAt = Infinity;
  if (!usable(payload) || !Array.isArray(payload.features)
    || (payload.type !== undefined && payload.type !== "FeatureCollection")) return { value: null, changesAt };
  // Any active advisory shows that the list is current. Only nearby ride hazards affect the signal.
  let currentUntil = payload.features.length ? -Infinity : Infinity;
  let currentFrom = Infinity;
  let unplaced = false;
  for (const feature of payload.features) {
    if (!usable(feature) || !usable(feature.properties)) continue;
    if (feature.type !== undefined && feature.type !== "Feature") continue;
    const properties = feature.properties;
    const start = [properties.validTimeFrom, properties.validFrom, properties.startTime].find(t => t !== undefined);
    const end = [properties.validTimeTo, properties.validTo, properties.endTime].find(t => t !== undefined);
    const validTo = end === undefined ? Infinity : timestamp(end);
    const validFrom = start === undefined ? -Infinity : timestamp(start);
    if (!(validTo > Math.max(now, validFrom))) continue;
    const hazard = textValue(properties, ["hazard", "phenomenon", "type"]);
    const relevant = rideHazard(hazard);
    if (!relevant && !/^(ICE|ICING|MTW|DS|SS|TC|VA)$/i.test(hazard)) continue;
    const active = validFrom <= now;
    let distance = null;
    if (feature.geometry !== undefined) {
      distance = usable(feature.geometry) ? advisoryDistance(point, feature.geometry) : NaN;
      if (!Number.isFinite(distance)) {
        // A ride hazard that cannot be placed could be here, so the rest of the list is no all-clear.
        if (relevant) {
          unplaced ||= active;
          changesAt = Math.min(changesAt, active ? validTo : validFrom);
        }
        continue;
      }
    }
    const nearby = relevant && (distance == null || distance <= ADVISORY_RADIUS_KM + 1e-8);
    if (active) currentUntil = Math.max(currentUntil, validTo);
    else currentFrom = Math.min(currentFrom, validFrom);
    if (nearby) changesAt = Math.min(changesAt, active ? validTo : validFrom);
    if (!nearby || !active) continue;
    advisories.push({
      hazard,
      name: textValue(properties, ["firName", "firId", "icaoId", "name"]) || "International SIGMET",
      validTo: end === undefined ? "" : new Date(validTo).toISOString(),
      distanceKm: distance == null ? null : Math.round(distance)
    });
    if (advisories.length === 5) break;
  }
  const available = currentUntil > now && (advisories.length > 0 || !unplaced);
  return { value: available ? advisories : null, changesAt: Math.min(changesAt, available ? currentUntil : currentFrom) };
}

function decode<T>(response: PromiseSettledResult<unknown>, parse: (data: unknown) => Reading<T>): Reading<T> {
  const failed = { value: null, changesAt: Infinity };
  if (response.status !== "fulfilled") return failed;
  try { return parse(response.value); } catch { return failed; }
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
  // An aircraft on the ground, or one that omits its altitude, has no known layer. Never assume cruise.
  const altitude = request.nextUrl.searchParams.get("altitudeFt");
  const altitudeFt = numeric(altitude);
  if (lat == null || lon == null || !validPoint(lat, lon)
    || (altitude != null && (altitudeFt == null || !validAltitude(altitudeFt)))) {
    return NextResponse.json({ error: "A valid aircraft position is required, and any altitude must be valid." },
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
  const [forecast, rides, warnings] = await Promise.allSettled([
    fetchJson(weatherUrl.toString(), deadline, "TakeoffCalmCompanion/1.0"),
    fetchJson(pirepUrl.toString(), deadline),
    fetchJson(isigmetUrl, deadline)
  ]);

  // A slow peer can take us past a validity boundary. Check all sources at the same instant.
  const generatedAt = Date.now();
  const modelReading = decode(forecast, data => forecastAt(data, point, levels, generatedAt));
  const reportReading = decode(rides, data => rideReports(data, point, generatedAt));
  const advisoryReading = decode(warnings, data => nearbyAdvisories(data, point, generatedAt));
  const model = modelReading.value;
  const reports = reportReading.value;
  const advisories = advisoryReading.value;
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

  const evidence = { generatedAt, model, reports: reports ?? [], advisories: advisories ?? [] };
  // A source that cannot contribute yet still limits how long its peers' answer stands.
  const expiresAt = Math.min(evidenceExpiry(evidence),
    modelReading.changesAt, reportReading.changesAt, advisoryReading.changesAt);
  return NextResponse.json({
    version: OUTLOOK_VERSION,
    ...evidence,
    expiresAt,
    signal,
    message,
    position: { lat, lon, altitudeFt },
    availability,
    sources: {
      advisories: "NOAA/NWS Aviation Weather Center international SIGMETs",
      reports: "NOAA/NWS Aviation Weather Center PIREPs/AIREPs",
      model: "Open-Meteo upper-air forecast model"
    }
  }, { headers: { "Cache-Control": cacheFor(expiresAt - Date.now(), 30, 60) } });
}
