import { NextRequest, NextResponse } from "next/server";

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
  seen?: number;
  seen_pos?: number;
  hex?: string;
  r?: string;
  t?: string;
};

function normaliseCallsign(input: string) {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^BA\d+$/.test(compact)) return `BAW${compact.slice(2)}`;
  return compact;
}

export async function GET(request: NextRequest) {
  const callsign = normaliseCallsign(request.nextUrl.searchParams.get("callsign") || "BAW584");
  if (!/^[A-Z0-9]{3,10}$/.test(callsign)) {
    return NextResponse.json({ error: "Enter a valid flight callsign." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://api.adsb.lol/v2/callsign/${encodeURIComponent(callsign)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`Live aircraft provider returned ${response.status}`);
    const payload = await response.json() as { ac?: AdsbAircraft[]; total?: number };
    const aircraft = payload.ac?.find(item => item.lat != null && item.lon != null) ?? payload.ac?.[0];
    if (!aircraft || aircraft.lat == null || aircraft.lon == null) {
      return NextResponse.json({ error: `${callsign} is not currently visible to the live ADS-B network.` }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }

    const altitudeFt = typeof aircraft.alt_baro === "number" ? aircraft.alt_baro : aircraft.alt_geom ?? null;
    return NextResponse.json({
      callsign: (aircraft.flight || callsign).trim(),
      registration: aircraft.r ?? null,
      aircraftType: aircraft.t ?? null,
      hex: aircraft.hex ?? null,
      lat: aircraft.lat,
      lon: aircraft.lon,
      altitudeFt,
      groundSpeedKt: aircraft.gs ?? null,
      trackDeg: aircraft.track ?? null,
      verticalRateFpm: aircraft.baro_rate ?? aircraft.geom_rate ?? null,
      seenSeconds: aircraft.seen_pos ?? aircraft.seen ?? null,
      receivedAt: Date.now(),
      provider: "adsb.lol"
    }, {
      headers: {
        "Cache-Control": "public, max-age=4, s-maxage=5, must-revalidate"
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Live aircraft data is unavailable.";
    return NextResponse.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
