import { NextRequest, NextResponse } from "next/server";
import { cacheFor, MAX_AGE_MS, normaliseCallsign, positionAgeMs, timestamp, usable, validAltitude, validPoint } from "../../live";

type AdsbAircraft = {
  flight?: string;
  lat?: number;
  lon?: number;
  alt_baro?: number | "ground";
  alt_geom?: number;
  gs?: number;
  track?: number;
  baro_rate?: number;
  geom_rate?: number;
  seen_pos?: number;
  hex?: string;
  r?: string;
  t?: string;
};

function altitude(aircraft: AdsbAircraft) {
  return aircraft.alt_baro === "ground" ? aircraft.alt_geom ?? null : aircraft.alt_baro ?? aircraft.alt_geom ?? null;
}

export async function GET(request: NextRequest) {
  const callsign = normaliseCallsign(request.nextUrl.searchParams.get("callsign"));
  if (!/^[A-Z0-9]{3,10}$/.test(callsign)) {
    return NextResponse.json({ error: "Enter a valid flight callsign." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const response = await fetch(`https://api.adsb.lol/v2/callsign/${encodeURIComponent(callsign)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`Live aircraft provider returned ${response.status}`);
    const payload: unknown = await response.json();
    if (!usable(payload) || !Array.isArray(payload.ac)) throw new Error("Live aircraft data is unavailable.");
    const receivedAt = Date.now();
    const sourceTime = payload.now === undefined ? receivedAt : timestamp(payload.now);
    // seen is the age of any message. Only seen_pos dates the position itself.
    const aircraft = (payload.ac as AdsbAircraft[]).find(item => {
      if (!usable(item) || normaliseCallsign(item.flight) !== callsign
        || item.lat == null || item.lon == null || !validPoint(item.lat, item.lon)) return false;
      const feet = altitude(item);
      return (feet == null || validAltitude(feet)) && positionAgeMs(item.seen_pos, sourceTime, receivedAt) < MAX_AGE_MS;
    });
    if (!aircraft) {
      return NextResponse.json({ error: `${callsign} is not currently visible to the live ADS-B network.` }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const ageMs = positionAgeMs(aircraft.seen_pos, sourceTime, receivedAt);
    return NextResponse.json({
      callsign,
      registration: aircraft.r ?? null,
      aircraftType: aircraft.t ?? null,
      hex: aircraft.hex ?? null,
      lat: aircraft.lat,
      lon: aircraft.lon,
      altitudeFt: altitude(aircraft),
      groundSpeedKt: aircraft.gs ?? null,
      trackDeg: aircraft.track ?? null,
      verticalRateFpm: aircraft.baro_rate ?? aircraft.geom_rate ?? null,
      seenSeconds: ageMs / 1000,
      receivedAt,
      provider: "adsb.lol"
    }, {
      headers: {
        "Cache-Control": cacheFor(MAX_AGE_MS - ageMs, 4, 5)
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Live aircraft data is unavailable.";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
