import { NextRequest, NextResponse } from "next/server";

type Point = { lat: number; lon: number };
type GeoFeature = {
  geometry?: { type?: string; coordinates?: unknown };
  properties?: Record<string, unknown>;
};
type Pirep = Record<string, unknown>;

const PRESSURE_LEVELS = [
  { hpa: 150, feet: 44300 }, { hpa: 200, feet: 38700 }, { hpa: 250, feet: 34100 },
  { hpa: 300, feet: 30200 }, { hpa: 400, feet: 23600 }, { hpa: 500, feet: 18400 },
  { hpa: 600, feet: 13800 }, { hpa: 700, feet: 9800 }, { hpa: 850, feet: 4900 },
  { hpa: 925, feet: 2600 }, { hpa: 1000, feet: 360 }
];

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const result = typeof value === "number" ? value : Number(value);
  return Number.isFinite(result) ? result : null;
}

function textValue(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  return "";
}

function haversineKm(a: Point, b: Point) {
  const toRad = (value: number) => value * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function coordinatePairs(input: unknown, result: Point[] = []): Point[] {
  if (!Array.isArray(input)) return result;
  if (input.length >= 2 && typeof input[0] === "number" && typeof input[1] === "number") {
    result.push({ lon: input[0], lat: input[1] });
  } else {
    input.forEach(item => coordinatePairs(item, result));
  }
  return result;
}

function nearestPressureLevels(altitudeFt: number) {
  const sorted = [...PRESSURE_LEVELS].sort((a, b) => Math.abs(a.feet - altitudeFt) - Math.abs(b.feet - altitudeFt));
  return sorted.slice(0, 2).sort((a, b) => a.feet - b.feet);
}

function vectorWind(speedKt: number, directionDeg: number) {
  const radians = directionDeg * Math.PI / 180;
  return { u: -speedKt * Math.sin(radians), v: -speedKt * Math.cos(radians) };
}

async function fetchJson(url: string, signal: AbortSignal, userAgent = "TakeoffCalmCompanion/1.0 contact: site-owner") {
  const response = await fetch(url, {
    headers: { Accept: "application/json, application/geo+json", "User-Agent": userAgent },
    cache: "no-store",
    signal
  });
  if (!response.ok) throw new Error(`${new URL(url).hostname} returned ${response.status}`);
  return response.json() as Promise<unknown>;
}

export async function GET(request: NextRequest) {
  const lat = numeric(request.nextUrl.searchParams.get("lat"));
  const lon = numeric(request.nextUrl.searchParams.get("lon"));
  const altitudeFt = numeric(request.nextUrl.searchParams.get("altitudeFt")) ?? 30000;
  if (lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || altitudeFt < -1000 || altitudeFt > 65000) {
    return NextResponse.json({ error: "A valid aircraft position and altitude are required." }, { status: 400 });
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
  const settled = await Promise.allSettled([
    fetchJson(weatherUrl.toString(), deadline, "TakeoffCalmCompanion/1.0"),
    fetchJson(pirepUrl.toString(), deadline),
    fetchJson(isigmetUrl, deadline)
  ]);

  let model: { signal: "lower" | "some" | "elevated"; shearKtPer1000Ft: number | null; cape: number | null; precipitationMm: number | null; levels: number[]; note: string } | null = null;
  if (settled[0].status === "fulfilled") {
    const weather = settled[0].value as { hourly?: Record<string, unknown> } | null;
    const reading = (key: string) => {
      const series = weather?.hourly?.[key];
      return Array.isArray(series) ? numeric(series[0]) : null;
    };
    const lowSpeed = reading(`wind_speed_${levels[0].hpa}hPa`);
    const lowDir = reading(`wind_direction_${levels[0].hpa}hPa`);
    const highSpeed = reading(`wind_speed_${levels[1].hpa}hPa`);
    const highDir = reading(`wind_direction_${levels[1].hpa}hPa`);
    let shear: number | null = null;
    if (lowSpeed != null && lowDir != null && highSpeed != null && highDir != null) {
      const low = vectorWind(lowSpeed, lowDir);
      const high = vectorWind(highSpeed, highDir);
      const vectorChange = Math.hypot(high.u - low.u, high.v - low.v);
      shear = vectorChange / (Math.abs(levels[1].feet - levels[0].feet) / 1000);
    }
    const cape = reading("cape");
    const showers = reading("showers");
    const precipitation = reading("precipitation");
    const weatherCode = reading("weather_code");
    const convective = (cape ?? 0) >= 1000 && ((showers ?? 0) > 0 || (precipitation ?? 0) > 0) || (weatherCode ?? 0) >= 95;
    const mixed = (cape ?? 0) >= 500 || (showers ?? 0) >= 0.5 || (shear ?? 0) >= 3;
    const signal = convective || (shear ?? 0) >= 6 ? "elevated" : mixed ? "some" : "lower";
    const hasReadings = shear != null || cape != null || showers != null || weatherCode != null;
    model = hasReadings ? {
      signal,
      shearKtPer1000Ft: shear == null ? null : Math.round(shear * 10) / 10,
      cape,
      precipitationMm: precipitation,
      levels: levels.map(level => level.hpa),
      note: "Heuristic comfort signal from forecast upper-air wind shear and convective weather; not WAFS EDR."
    } : null;
  }

  const availability = { model: model != null, reports: false, advisories: false };
  const reports: Array<{ intensity: string; altitudeFt: number | null; distanceKm: number | null; age: string; raw: string }> = [];
  const payload = settled[1].status === "fulfilled" ? settled[1].value : null;
  const rows = Array.isArray(payload) ? payload : (payload as { data?: unknown } | null)?.data;
  if (Array.isArray(rows)) {
    availability.reports = rows.length === 0;
    for (const value of rows.slice(0, 100)) {
      if (!value || typeof value !== "object") continue;
      const row = value as Pirep;
      const intensity = textValue(row, ["turbInten", "turbulenceIntensity", "turbulence"]).trim();
      const reportLat = numeric(row.lat ?? row.latitude);
      const reportLon = numeric(row.lon ?? row.longitude);
      if (intensity || (reportLat != null && reportLon != null)) availability.reports = true;
      if (!intensity) continue;
      const flightLevel = numeric(row.fltLvl ?? row.flightLevel ?? row.altitude);
      reports.push({
        intensity,
        altitudeFt: flightLevel == null ? null : flightLevel < 1000 ? flightLevel * 100 : flightLevel,
        distanceKm: reportLat == null || reportLon == null ? null : Math.round(haversineKm(point, { lat: reportLat, lon: reportLon })),
        age: textValue(row, ["obsTime", "observationTime", "reportTime"]),
        raw: textValue(row, ["rawOb", "rawText", "rawReport"]).slice(0, 180)
      });
    }
  }

  const advisories: Array<{ hazard: string; name: string; validTo: string; distanceKm: number | null }> = [];
  const geojson = settled[2].status === "fulfilled" ? settled[2].value as { features?: GeoFeature[] } | null : null;
  if (Array.isArray(geojson?.features)) {
    availability.advisories = geojson.features.length === 0;
    for (const feature of geojson.features) {
      const properties = feature?.properties;
      if (!properties || typeof properties !== "object") continue;
      const summary = Object.values(properties).filter(value => typeof value === "string").join(" ");
      if (!summary.trim()) continue;
      availability.advisories = true;
      if (!/TURB|THUNDER|\bTS\b|CONVECT|CB/i.test(summary)) continue;
      const pairs = coordinatePairs(feature.geometry?.coordinates);
      const distance = pairs.length ? Math.min(...pairs.map(pair => haversineKm(point, pair))) : null;
      if (distance != null && distance > 500) continue;
      advisories.push({
        hazard: textValue(properties, ["hazard", "phenomenon", "type"]) || (/TURB/i.test(summary) ? "Turbulence" : "Convective weather"),
        name: textValue(properties, ["firName", "firId", "icaoId", "name"]) || "International SIGMET",
        validTo: textValue(properties, ["validTimeTo", "validTo", "endTime"]),
        distanceKm: distance == null ? null : Math.round(distance)
      });
    }
  }

  if (!availability.model && !availability.reports && !availability.advisories) {
    return NextResponse.json({
      error: "The turbulence outlook is unavailable. No weather source could be checked.",
      signal: null, availability, model, reports, advisories
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const reportSeverity = reports.some(report => /SEV|EXTRM/i.test(report.intensity)) ? "elevated"
    : reports.some(report => /MOD|LGT|LIGHT/i.test(report.intensity)) ? "some" : "lower";
  const signal = advisories.length ? "elevated"
    : reportSeverity === "elevated" ? "elevated"
    : reportSeverity === "some" || model?.signal === "some" || model?.signal === "elevated" ? "some" : "lower";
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
    reports: reports.slice(0, 5),
    advisories: advisories.slice(0, 5),
    availability,
    sources: {
      advisories: "NOAA/NWS Aviation Weather Center international SIGMETs",
      reports: "NOAA/NWS Aviation Weather Center PIREPs/AIREPs",
      model: "Open-Meteo upper-air forecast model"
    }
  }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60, must-revalidate" } });
}
