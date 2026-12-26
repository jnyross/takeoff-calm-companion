import { NextRequest, NextResponse } from "next/server";
import { cacheFor, timestamp, usable, validAltitude, validPoint } from "../../live";
import {
  comfortSignal, evidenceExpiry, HOUR, modelSignal, nearestPressureLevels, OUTLOOK_VERSION,
  REPORT_CLOCK_SKEW, REPORT_WINDOW, reportRank, rideHazard
} from "../../outlook";
import { ADVISORY_RADIUS_KM, advisoryDistance, haversineKm, type Point } from "./geometry";

type ProviderRecord = Record<string, unknown>;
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
  if (hourly.time !== undefined && !Array.isArray(hourly.time)) return null;
  const times = hourly.time?.map(timestamp) ?? [hour];
  const index = times.indexOf(hour);
  if (index < 0 || index !== times.lastIndexOf(hour)) return null;
  // A conflicting time axis can hide a stronger signal in another field.
  if (!times.every(Number.isFinite)
    || Object.values(hourly).some(series => Array.isArray(series) && series.length !== times.length)) return null;

  const reading = (key: string, unit: string, max: number) => {
    const values = hourly[key];
    if (!Array.isArray(values) || (units?.[key] !== undefined && units[key] !== unit)) return null;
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
  const readings = {
    shearKtPer1000Ft: shear,
    cape: reading("cape", "J/kg", 20000),
    showersMm: reading("showers", "mm", 1000),
    precipitationMm: reading("precipitation", "mm", 1000),
    weatherCode: reading("weather_code", "wmo code", 99)
  };
  const signal = modelSignal(readings);
  if (!signal) return null;
  return {
    signal,
    ...readings,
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
    const time = row.obsTime ?? row.observationTime ?? row.reportTime ?? row.receiptTime;
    const observed = time === undefined ? null : timestamp(time);
    if (observed != null) {
      const age = now - observed;
      if (!(age >= -REPORT_CLOCK_SKEW && age < REPORT_WINDOW)) continue;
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
    const flightLevel = numeric(row.fltLvl ?? row.flightLevel ?? row.altitude);
    groups[rank].push({
      intensity,
      altitudeFt: flightLevel == null ? null : flightLevel < 1000 ? flightLevel * 100 : flightLevel,
      distanceKm,
      age: observed == null ? "" : new Date(observed).toISOString(),
      raw: textValue(row, ["rawOb", "rawText", "rawReport"]).slice(0, 180)
    });
  }
  const reports = groups.reverse().flat().slice(0, 5);
  return rows.length && !reports.length ? null : reports;
}

function nearbyAdvisories(payload: unknown, point: Point, now: number) {
  if (!usable(payload) || !Array.isArray(payload.features)) return null;
  if (payload.type !== undefined && payload.type !== "FeatureCollection") return null;
  const advisories = [];
  let expiresAt = Infinity;
  let available = payload.features.length === 0;
  for (const feature of payload.features) {
    if (!usable(feature) || !usable(feature.properties)) continue;
    if (feature.type !== undefined && feature.type !== "Feature") continue;
    const properties = feature.properties;
    const start = [properties.validTimeFrom, properties.validFrom, properties.startTime].find(t => t !== undefined);
    const end = [properties.validTimeTo, properties.validTo, properties.endTime].find(t => t !== undefined);
    const validTo = end === undefined ? Infinity : timestamp(end);
    if (!(validTo > now)) continue;
    const validFrom = start === undefined ? -Infinity : timestamp(start);
    if (!(validFrom <= now)) {
      if (validFrom > now) expiresAt = Math.min(expiresAt, validFrom);
      continue;
    }
    const hazard = textValue(properties, ["hazard", "phenomenon", "type"]);
    const relevant = rideHazard(hazard);
    if (!relevant && !/^(ICE|ICING|MTW|DS|SS|TC|VA)$/i.test(hazard)) continue;
    let distance = null;
    if (feature.geometry !== undefined) {
      if (!usable(feature.geometry)) continue;
      distance = advisoryDistance(point, feature.geometry);
      if (!Number.isFinite(distance)) continue;
    }
    available = true;
    expiresAt = Math.min(expiresAt, validTo);
    if (!relevant || (distance != null && distance > ADVISORY_RADIUS_KM + 1e-8)) continue;
    advisories.push({
      hazard,
      name: textValue(properties, ["firName", "firId", "icaoId", "name"]) || "International SIGMET",
      validTo: end === undefined ? "" : new Date(validTo).toISOString(),
      distanceKm: distance == null ? null : Math.round(distance)
    });
    if (advisories.length === 5) break;
  }
  return available ? { advisories, expiresAt } : null;
}

function decode<T>(response: PromiseSettledResult<unknown>, parse: (data: unknown) => T) {
  if (response.status !== "fulfilled") return null;
  try { return parse(response.value); } catch { return null; }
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
  if (lat == null || lon == null || !validPoint(lat, lon) || altitudeFt == null || !validAltitude(altitudeFt)) {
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
  const [forecast, rides, warnings] = await Promise.allSettled([
    fetchJson(weatherUrl.toString(), deadline, "TakeoffCalmCompanion/1.0"),
    fetchJson(pirepUrl.toString(), deadline),
    fetchJson(isigmetUrl, deadline)
  ]);

  // A slow peer can take us past a validity boundary. Check all sources at the same instant.
  const generatedAt = Date.now();
  const model = decode(forecast, data => forecastAt(data, point, levels, generatedAt));
  const reports = decode(rides, data => rideReports(data, point, generatedAt));
  const nearby = decode(warnings, data => nearbyAdvisories(data, point, generatedAt));
  const advisories = nearby?.advisories;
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
  const expiresAt = Math.min(evidenceExpiry(evidence), nearby?.expiresAt ?? Infinity);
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
