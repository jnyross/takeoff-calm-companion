import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { Window } from "happy-dom";
import { NextRequest } from "next/server.js";
import { act, createElement } from "react";
import { runnerImport } from "vite";

const { module: { GET } } = await runnerImport("./app/api/turbulence/route.ts");
const { module: { GET: flight } } = await runnerImport("./app/api/flight/route.ts");
const { module: { default: Page } } = await runnerImport("./app/page.tsx");
const request = new NextRequest("https://example.test/api/turbulence?lat=35&lon=2&altitudeFt=30500");
const unavailable = { model: false, reports: false, advisories: false };

async function weather(t, { model, reports, advisories }, query = request) {
  const fetch = t.mock.method(globalThis, "fetch", async url => {
    const data = url.includes("isigmet") ? advisories : url.includes("pirep") ? reports : model;
    return data === undefined ? new Response(null, { status: 503 }) : Response.json(data);
  });
  try {
    const response = await GET(query);
    assert.equal(fetch.mock.callCount(), 3);
    for (const call of fetch.mock.calls) assert.equal(call.arguments[1].cache, "no-store");
    return response;
  } finally {
    fetch.mock.restore();
  }
}

test("an invalid altitude cannot silently select a different forecast layer", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => Response.json({ hourly: { cape: [0] } }));
  const response = await GET(new NextRequest("https://example.test/api/turbulence?lat=35&lon=2&altitudeFt=invalid"));
  assert.equal(response.status, 400);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(fetch.mock.callCount(), 0);
});

test("no usable weather source returns an uncacheable error without a comfort signal", async t => {
  for (const upstream of [
    () => { throw new Error("offline"); },
    () => new Response(null, { status: 500 }),
    () => new Response(null, { status: 204 }),
    () => Response.json(null),
    () => Response.json({ hourly: {}, data: {}, features: {} }),
    () => Response.json({ hourly: { cape: [false], showers: [" "] }, data: [null], features: [null] })
  ]) {
    const fetch = t.mock.method(globalThis, "fetch", upstream);
    const response = await GET(request);
    fetch.mock.restore();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.deepEqual(body.availability, unavailable);
    assert.equal(body.signal, null);
    assert.match(body.error, /unavailable/i);
  }
});

test("HTTP 200 errors, stale observations and invalid provider values cannot imply a lower signal", async t => {
  const zero = { hourly: { cape: [0] } };
  const hour = Date.UTC(2026, 0, 1, 12) / 1000;
  t.mock.method(Date, "now", () => (hour + 1800) * 1000);
  const invalid = [
    { reports: { status: "503", message: "Service unavailable", data: [] } },
    { advisories: { status: 503, features: [] } },
    { model: { ...zero, status: " 403 " } },
    { model: { hourly: { time: [hour, hour], weather_code: [0, 95] } } },
    { model: { hourly: { time: [hour], cape: [0, 1500] } } },
    { model: { hourly: { time: [hour], cape: [0], weather_code: [0, 95] } } },
    { model: { hourly: { time: [hour, "invalid"], weather_code: [0, 95] } } },
    { reports: { error: "access denied", data: [] } },
    { reports: [{ turbInten: "unavailable", lat: 35, lon: 2 }] },
    { reports: [{ turbInten: "NEG", lat: 999, lon: 999 }] },
    { reports: [{ turbInten: "NEG", obsTime: "2000-01-01T00:00:00Z" }] },
    { advisories: { error: true, features: [] } },
    { advisories: { features: [{ properties: { error: "upstream unavailable" } }] } },
    { advisories: { features: [{ properties: { name: "unrelated metadata" } }] } },
    { advisories: { features: [{ properties: { hazard: "ICE", validTimeTo: 946684800 } }] } },
    { advisories: { features: [{ properties: { hazard: "ICE", validTimeTo: null } }] } },
    { advisories: { features: [{ properties: { hazard: "TURB" }, geometry: { coordinates: [[999, 999]] } }] } },
    { model: { ...zero, error: true } },
    { model: { ...zero, latitude: -35, longitude: 2 } },
    { model: { ...zero, utc_offset_seconds: 3600 } },
    { model: { ...zero, hourly_units: { cape: "kJ/kg" } } },
    { model: { hourly: { time: ["2000-01-01T00:00"], cape: [0] } } },
    { model: { hourly: { time: ["invalid"], cape: [0] } } },
    { model: { hourly: { cape: [-9999], weather_code: [-1], showers: [-2] } } },
    { model: { hourly: { wind_speed_300hPa: [-1], wind_direction_300hPa: [361],
      wind_speed_250hPa: [0], wind_direction_250hPa: [0] } } }
  ];
  for (const sources of invalid) {
    const response = await weather(t, sources);
    assert.equal(response.status, 503, JSON.stringify(sources));
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.equal(body.signal, null);
    assert.deepEqual(body.availability, unavailable);
  }
});

test("provider status lines cannot turn failed aircraft or weather lookups into usable data", async t => {
  const query = new NextRequest("https://example.test/api/flight?callsign=TEST");
  const ac = [{ flight: "TEST", lat: 35, lon: 2, seen_pos: 0 }];
  for (const envelope of [
    { status: "503 Service Unavailable" }, { status: "403 Forbidden" }, { status: " HTTP/1.1 429 Too Many Requests " },
    { status: "HTTP/2 502 Bad Gateway" }, { status: "unavailable" }, { status: "Service Unavailable" },
    { statusCode: "500 Internal Server Error" }, { status_code: 401 },
    { httpStatus: "400 Bad Request" }, { http_status: 503 }, { httpStatusCode: 404 },
    { code: 503, message: "Service Unavailable" }, { code: "403 Forbidden" }, { statusText: "Service Unavailable" },
    { message: "HTTP/2 429 Too Many Requests" }, { message: "Service Unavailable" }
  ]) {
    const fetch = t.mock.method(globalThis, "fetch", () => Response.json({ ...envelope, ac }));
    const aircraft = await flight(query);
    fetch.mock.restore();
    assert.equal(aircraft.status, 502, JSON.stringify(envelope));
    assert.equal(aircraft.headers.get("cache-control"), "no-store");
    const response = await weather(t, {
      model: { ...envelope, hourly: { cape: [0] } },
      reports: { ...envelope, data: [] },
      advisories: { ...envelope, features: [] }
    });
    assert.equal(response.status, 503, JSON.stringify(envelope));
    assert.equal(response.headers.get("cache-control"), "no-store");
    const data = await response.json();
    assert.equal(data.signal, null);
    assert.deepEqual(data.availability, unavailable);
  }
  const valid = await (await weather(t, {
    model: { status: 200, hourly: { cape: [0] } },
    reports: { status: "success", code: 0, data: [] },
    advisories: { status: "HTTP/1.1 200 OK", features: [] }
  })).json();
  assert.deepEqual(valid.availability, { model: true, reports: true, advisories: true });
  assert.equal(valid.signal, "lower");
  const partial = await (await weather(t, {
    reports: { status: "403 Forbidden", data: [] },
    advisories: polygon([[-5, 30], [9, 30], [9, 40], [-5, 40], [-5, 30]])
  })).json();
  assert.equal(partial.signal, "elevated");
  assert.equal(partial.availability.reports, false);
});

function polygon(ring) {
  return { type: "FeatureCollection", features: [{
    type: "Feature", properties: { hazard: "TURB" }, geometry: { type: "Polygon", coordinates: [ring] }
  }] };
}

test("advisory distance includes interiors, boundaries and the short crossing of the antimeridian", async t => {
  const rectangle = (west, east, south, north) => polygon([
    [west, south], [east, south], [east, north], [west, north], [west, south]
  ]);
  const dateLine = rectangle(172, -172, 29, 41);
  const fromKm = km => 35 + km / 6371 * 180 / Math.PI;
  for (const [advisories, lon, km] of [
    [rectangle(-5, 9, 30, 40), 2, 0],
    [rectangle(-10, 14, 35, 44), 2, 0],
    [rectangle(-10, 14, 39, 44), 2, 445],
    [rectangle(-10, 14, fromKm(499.9), 44), 2, 500],
    [rectangle(-10, 14, fromKm(500), 44), 2, 500],
    [rectangle(-10, 14, fromKm(500.1), 44), 2, null],
    [rectangle(10, 12, 30, 40), 2, null],
    [dateLine, 179, 0], [dateLine, -179, 0], [dateLine, 2, null]
  ]) {
    const query = new NextRequest(`https://example.test/api/turbulence?lat=35&lon=${lon}&altitudeFt=30500`);
    const response = await weather(t, { advisories }, query);
    const data = await response.json();
    assert.equal(data.signal, km === null ? "lower" : "elevated", JSON.stringify({ advisories, lon }));
    assert.equal(data.advisories[0]?.distanceKm ?? null, km);
  }
});

test("a broken polygon never supplies an all-clear or hides another source", async t => {
  for (const ring of [[[10, 30]], [[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [1, 0], [2, 0], [0, 0]]]) {
    const advisories = polygon(ring);
    assert.equal((await weather(t, { advisories })).status, 503);
    const partial = await (await weather(t, { advisories, reports: [{ tbInt1: "SEV" }] })).json();
    assert.equal(partial.availability.advisories, false);
    assert.equal(partial.signal, "elevated");
  }
});

test("use the current UTC forecast hour and only active reports and advisories", async t => {
  const now = Date.UTC(2026, 0, 1, 12, 30);
  t.mock.method(Date, "now", () => now);
  const model = {
    latitude: 35.05, longitude: 2, utc_offset_seconds: 0,
    hourly_units: { cape: "J/kg", weather_code: "wmo code" },
    hourly: { time: ["2026-01-01T11:00", "2026-01-01T12:00"], cape: [0, 0], weather_code: [0, 95] }
  };
  const reports = [{ obsTime: now / 1000 - 10801, tbInt1: "SEV" }, { obsTime: now / 1000, tbInt1: "NEG" }];
  const advisories = { features: [
    { properties: { hazard: "TURB", validTimeFrom: now / 1000 + 3600 } },
    { properties: { hazard: "TS", validTimeTo: now / 1000 - 1 } },
    { properties: { hazard: "ICE", validTimeFrom: now / 1000 - 60, validTimeTo: now / 1000 + 60 } }
  ] };
  const result = await (await weather(t, { model, reports, advisories })).json();
  assert.deepEqual(result.availability, { model: true, reports: true, advisories: true });
  assert.equal(result.model.cape, 0);
  assert.equal(result.model.signal, "elevated");
  assert.equal(result.signal, "some");
  assert.deepEqual(result.reports.map(r => r.intensity), ["NEG"]);
  assert.deepEqual(result.advisories, []);
});

test("score both reported layers and all rows before limiting the displayed reports", async t => {
  for (const severe of [
    { turbInten: "SEV" },
    { turbInten: " ", turbulenceIntensity: "SEV" },
    { tbInt1: "NEG", tbInt2: "MOD-EXTM", obsTime: Math.floor(Date.now() / 1000) }
  ]) {
    const reports = { data: [...Array(100).fill({ turbInten: "NEG" }), severe] };
    const result = await (await weather(t, { model: { hourly: { cape: [0] } }, reports })).json();
    assert.equal(result.signal, "elevated");
    assert.equal(result.reports.length, 5);
    assert.match(result.reports[0].intensity, /SEV|EXTM/);
  }
});

test("real zeroes and valid empty report and advisory lists remain available", async t => {
  t.mock.method(Date, "now", () => Date.UTC(2026, 0, 1, 12, 30));
  t.mock.method(globalThis, "fetch", async url => {
    if (url.includes("isigmet")) return Response.json({ features: [] });
    if (url.includes("pirep")) return Response.json([]);
    return Response.json({ hourly: {
      wind_speed_300hPa: [0], wind_direction_300hPa: [0],
      wind_speed_250hPa: [0], wind_direction_250hPa: [0], cape: [0]
    } });
  });
  const response = await GET(request);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /must-revalidate/);
  const body = await response.json();
  assert.deepEqual(body.availability, { model: true, reports: true, advisories: true });
  assert.equal(body.model.shearKtPer1000Ft, 0);
  assert.equal(body.signal, "lower");
});

test("a missing aircraft cannot reuse a cached successful lookup", async t => {
  const query = new NextRequest("https://example.test/api/flight?callsign=TEST");
  let ac = [{ flight: "TEST", lat: 35, lon: 2, seen_pos: 0 }];
  const fetch = t.mock.method(globalThis, "fetch", () => Response.json({ ac }));
  const found = await flight(query);
  assert.equal(found.status, 200);
  assert.match(found.headers.get("cache-control"), /must-revalidate/);
  ac = [];
  const lost = await flight(query);
  assert.equal(lost.status, 404);
  assert.equal(lost.headers.get("cache-control"), "no-store");
  assert.equal(fetch.mock.calls[1].arguments[1].cache, "no-store");
});

test("select a fresh matching aircraft and reject errors, stale or invalid fixes without caching", async t => {
  const now = Date.UTC(2026, 0, 1, 12, 30);
  t.mock.method(Date, "now", () => now);
  const query = new NextRequest("https://example.test/api/flight?callsign=ba584");
  const fix = { flight: "BAW584  ", lat: 0, lon: 0, alt_baro: 0, gs: 0, seen_pos: 0 };
  const wrong = { ...fix, flight: "BAW999" };
  const stale = { ...fix, seen_pos: 86400, seen: 1 };
  let payload = { ac: [null, wrong, stale, fix] };
  t.mock.method(globalThis, "fetch", () => Response.json(payload));
  const found = await (await flight(query)).json();
  assert.equal(found.callsign, "BAW584");
  assert.deepEqual([found.seenSeconds, found.altitudeFt, found.groundSpeedKt, found.lat, found.lon], [0, 0, 0, 0, 0]);
  payload = { ac: [{ ...fix, seen_pos: 108 }], now: now / 1000 - 10 };
  assert.match((await flight(query)).headers.get("cache-control"), /max-age=2, s-maxage=2/);
  for (payload of [
    { ac: [wrong] }, { ac: [stale] }, { ac: [{ ...fix, lat: 999 }] }, { ac: [{ ...fix, seen_pos: -1 }] },
    { ac: [{ ...fix, alt_baro: 999999 }] },
    { ac: [{ ...fix, flight: "" }] }, { ac: [{ ...fix, seen_pos: null, seen: 1 }] },
    { ac: [{ ...fix, seen_pos: 110 }], now: now - 10000 },
    { ac: [fix], error: "access denied" }, { ac: [fix], status: "503" }, { ac: [fix], now: 946684800 }
  ]) {
    const response = await flight(query);
    assert.ok(!response.ok, JSON.stringify(payload));
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).lat, undefined);
  }
});

test("the offline cache handles the page and bypasses both live APIs", async () => {
  const origin = "https://example.test";
  const handlers = {};
  const self = { location: { origin }, addEventListener: (event, fn) => { handlers[event] = fn; } };
  const caches = { match: async () => "cached" };
  runInNewContext(await readFile("public/sw.js", "utf8"), { self, URL, caches });
  const dispatch = path => {
    let response;
    handlers.fetch({ request: { url: origin + path, method: "GET" }, respondWith: value => { response = value; } });
    return response;
  };
  assert.equal(await dispatch("/"), "cached");
  assert.equal(dispatch("/api/flight?callsign=TEST"), undefined);
  assert.equal(dispatch("/api/turbulence?lat=35&lon=2"), undefined);
});

test("a stalled model and malformed advisories do not hide a severe ride report", async t => {
  const timeout = new AbortController();
  t.mock.method(AbortSignal, "timeout", () => timeout.signal);
  const fetch = t.mock.method(globalThis, "fetch", async (url, { signal }) => {
    if (url.includes("pirep")) return Response.json({ data: [{ turbInten: "SEV" }] });
    if (url.includes("isigmet")) return Response.json({ unknown: true });
    return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  });
  const pending = GET(request);
  assert.equal(fetch.mock.callCount(), 3);
  for (const call of fetch.mock.calls) assert.equal(call.arguments[1].signal, timeout.signal);
  await new Promise(resolve => setImmediate(resolve));
  timeout.abort();
  const response = await pending;
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.availability, { ...unavailable, reports: true });
  assert.equal(body.signal, "elevated");
});

function captureTimeouts() {
  const timeouts = new Map();
  let id = 0;
  window.setTimeout = (fn, ms) => { timeouts.set(++id, { fn, at: Date.now() + ms }); return id; };
  window.clearTimeout = key => timeouts.delete(key);
  return async () => {
    for (const [key, { fn, at }] of timeouts) {
      if (at <= Date.now()) {
        timeouts.delete(key);
        await act(async () => fn());
      }
    }
  };
}

async function mount(t) {
  const severe = await (await weather(t, { reports: [{ tbInt1: "SEV" }] })).json();
  const window = new Window();
  const document = window.document;
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.body);
  t.after(async () => {
    await act(async () => root.unmount());
    await window.happyDOM.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  const timers = new Map();
  window.setInterval = (fn, ms) => { timers.set(ms, fn); return ms; };
  window.clearInterval = ms => timers.delete(ms);
  const api = {
    flight: () => Response.json({ callsign: "BAW584", lat: 35, lon: 2, altitudeFt: 30500, groundSpeedKt: 360, seenSeconds: 0, receivedAt: Date.now() }),
    outlook: () => Response.json({ ...severe, message: "Recent report" })
  };
  const fetch = t.mock.method(globalThis, "fetch", async url => url.startsWith("/api/flight?") ? api.flight() : api.outlook());
  await act(async () => root.render(createElement(Page)));
  const find = selector => document.querySelector(selector);
  const toggle = () => act(async () => find(".live-controls button").click());
  const refresh = () => act(async () => find(".forecast-actions button").click());
  const badge = () => find(".outlook-badge").textContent;
  const network = state => act(async () => { window.dispatchEvent(new window.Event(state)); });
  return { api, fetch, find, toggle, refresh, badge, network, timers };
}

test("the page rejects stale, mismatched and malformed replies and recovers with actual API results", async t => {
  t.mock.method(Date, "now", () => Date.UTC(2026, 0, 1, 12, 30));
  const model = { hourly: { cape: [0] } };
  const zero = await (await weather(t, { model })).json();
  const empty = await (await weather(t, { reports: { data: [] }, advisories: { features: [] } })).json();
  const showers = await (await weather(t, { model: { hourly: { showers: [0] } } })).json();
  const thunder = await (await weather(t, { model: { hourly: { weather_code: [95] } } })).json();
  const failed = await weather(t, { reports: { error: true, data: [] } });
  const severe = await weather(t, { model, reports: [...Array(100).fill({ tbInt1: "NEG" }), { tbInt1: "SEV" }] });
  const { api, toggle, refresh, badge, find } = await mount(t);
  api.outlook = () => Response.json(zero);
  await toggle();
  assert.equal(badge(), "lower signal");
  for (const [data, signal] of [[showers, "lower"], [thunder, "some"]]) {
    api.outlook = () => Response.json(data);
    await refresh();
    assert.equal(badge(), signal + " signal");
  }
  for (const invalid of [
    () => failed,
    () => Response.json({ ...zero, status: "503 Service Unavailable" }),
    () => Response.json({ ...zero, model: { ...zero.model, status: "unavailable" } }),
    () => Response.json({ ...empty, version: undefined }),
    () => Response.json({ ...zero, position: undefined }),
    () => Response.json({ ...zero, model: { ...zero.model, cape: 999999 } }),
    () => Response.json({ ...zero, model: { ...zero.model, cape: 1500 } }),
    () => Response.json({ ...empty, reports: [{ intensity: "NEG", age: "2000-01-01T00:00:00Z" }] }),
    () => Response.json({ ...zero, generatedAt: Date.UTC(2000, 0, 1) }),
    () => Response.json({ ...zero, position: { ...zero.position, lat: -35 } }),
    () => Response.json({ ...zero, model: false }),
    () => Response.json({ ...zero, model: { ...zero.model, signal: "unknown" } }),
    () => Response.json({ ...zero, model: { ...zero.model, levels: [1000, 925] } }),
    () => Response.json({ ...zero, availability: { ...zero.availability, reports: "true" } }),
    () => Response.json({ ...empty, reports: [{ intensity: "SEV" }] }),
    () => Response.json({ ...empty, reports: [{}] })
  ]) {
    api.outlook = invalid;
    await refresh();
    assert.equal(badge(), "Unavailable");
    assert.doesNotMatch(find(".turbulence-panel").textContent, /Updated|None found|None nearby/);
    api.outlook = () => Response.json(empty);
    await refresh();
    assert.equal(badge(), "lower signal");
    assert.match(find(".source-grid").textContent, /None nearby.*None found/);
  }
  api.outlook = () => severe;
  await refresh();
  assert.equal(badge(), "elevated signal");
  assert.match(find(".source-grid").textContent, /SEV/);
});

test("the cache and the rendered outlook expire with the evidence, including during display", async t => {
  const start = Date.UTC(2026, 0, 1, 12, 59, 50);
  let now = start;
  t.mock.method(Date, "now", () => now);
  const nearExpiry = [];
  for (const sources of [
    { reports: [{ tbInt1: "NEG", obsTime: start / 1000 - 10790 }] },
    { advisories: { features: [{ properties: { hazard: "TURB", validTimeTo: start / 1000 + 10 } }] } },
    { model: { hourly: { time: ["2026-01-01T12:00"], cape: [0] } } }
  ]) {
    const response = await weather(t, sources);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /max-age=10, s-maxage=10, must-revalidate/);
    nearExpiry.push(await response.json());
  }
  const { api, toggle, refresh, badge } = await mount(t);
  const expire = captureTimeouts();
  api.outlook = () => Response.json(nearExpiry[0]);
  await toggle();
  assert.equal(badge(), "lower signal");
  now += 10000;
  await expire();
  assert.equal(badge(), "Unavailable");
  now += 15000;
  for (const data of nearExpiry) {
    api.outlook = () => Response.json(data);
    await refresh();
    assert.equal(badge(), "Unavailable");
  }
});

test("the rendered outlook clears old signals on 503, offline fetch and a legacy all-false success", async t => {
  const { api, find, toggle, refresh, badge } = await mount(t);
  const success = api.outlook;
  api.outlook = () => Response.json({ signal: "lower", message: "No signal found", availability: unavailable, reports: [], advisories: [], generatedAt: Date.now() });
  await toggle();
  assert.equal(badge(), "Unavailable");
  for (const fail of [
    () => Response.json({ error: "No outlook" }, { status: 503 }),
    () => { throw new Error("offline"); },
    () => new Response("no JSON")
  ]) {
    api.outlook = success;
    await refresh();
    assert.equal(badge(), "elevated signal");
    api.outlook = fail;
    await refresh();
    assert.equal(badge(), "Unavailable");
    assert.deepEqual([...find(".source-grid").querySelectorAll("strong")].map(node => node.textContent), Array(3).fill("Unavailable"));
    assert.doesNotMatch(find(".turbulence-panel").textContent, /Recent report|SEV|Updated/);
    assert.equal(find(".forecast-actions button").disabled, false);
  }
});

test("late results cannot overwrite a newer outlook or restore live data after Stop", async t => {
  const { api, fetch, find, toggle, refresh, badge, timers } = await mount(t);
  await toggle();
  const success = api.outlook;
  const held = Promise.withResolvers();
  api.outlook = () => held.promise;
  await refresh();
  assert.equal(badge(), "Checking");
  api.outlook = () => Response.json({}, { status: 503 });
  await refresh();
  await act(async () => held.resolve(success()));
  assert.equal(badge(), "Unavailable");
  const staleError = Promise.withResolvers();
  api.outlook = () => staleError.promise;
  await refresh();
  api.outlook = success;
  await refresh();
  await act(async () => staleError.reject(new Error("offline")));
  assert.equal(badge(), "elevated signal");
  const late = Promise.withResolvers();
  api.outlook = () => late.promise;
  await refresh();
  await toggle();
  await act(async () => late.resolve(success()));
  assert.equal(badge(), "Waiting");
  assert.equal(find(".network-state").textContent, "Not connected");
  assert.equal(find(".forecast-actions button").disabled, true);
  assert.equal(timers.size, 0);
  const calls = fetch.mock.callCount();
  await refresh();
  assert.equal(fetch.mock.callCount(), calls);
  for (const call of fetch.mock.calls) assert.equal(call.arguments[1].cache, "no-store");
});

test("changing callsigns discards both late aircraft and late weather responses", async t => {
  const { api, fetch, find, toggle, refresh, badge, timers } = await mount(t);
  await toggle();
  const { flight, outlook } = api;
  const oldFlight = Promise.withResolvers();
  const oldWeather = Promise.withResolvers();
  api.flight = () => oldFlight.promise;
  api.outlook = () => oldWeather.promise;
  await refresh();
  await act(async () => { void timers.get(8000)(); });
  api.flight = () => Response.json({ callsign: "NEW", lat: 5, lon: 6, seenSeconds: 0, receivedAt: Date.now() });
  api.outlook = () => Response.json({}, { status: 503 });
  await act(async () => {
    const input = find("#callsign");
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "NEW");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await act(async () => { oldFlight.resolve(flight()); oldWeather.resolve(outlook()); });
  assert.equal(badge(), "Unavailable");
  assert.match(find(".live-panel .external-status").textContent, /NEW/);
  assert.match(fetch.mock.calls.at(-1).arguments[0], /lat=5&lon=6/);
});

test("aircraft identity and position age include elapsed time after receipt", async t => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const { api, fetch, toggle, refresh, badge, timers, find } = await mount(t);
  const fix = await api.flight().json();
  api.flight = () => Response.json({ ...fix, callsign: "OTHER" });
  await toggle();
  assert.equal(fetch.mock.callCount(), 1);
  for (const overrides of [
    { seenSeconds: 86400 }, { error: "denied" }, { status: "503 Service Unavailable" },
    { seenSeconds: 105, receivedAt: now - 25000 }
  ]) {
    api.flight = () => Response.json({ ...fix, ...overrides });
    await act(async () => timers.get(8000)());
    assert.equal(find(".network-state").textContent, "Not connected");
    assert.equal(badge(), "Unavailable");
  }
  assert.equal(fetch.mock.callCount(), 5);
  api.flight = () => Response.json({ ...fix, seenSeconds: 105 });
  await act(async () => timers.get(8000)());
  assert.equal(badge(), "elevated signal");
  now += 25000;
  await refresh();
  assert.equal(fetch.mock.callCount(), 7);
  assert.equal(badge(), "Unavailable");
  assert.equal(find(".network-state").textContent, "Not connected");
});

test("expiring a position clears its outlook while a newer aircraft lookup can still finish", async t => {
  let now = Date.UTC(2026, 0, 1, 12, 30);
  t.mock.method(Date, "now", () => now);
  const { api, toggle, timers, badge, find } = await mount(t);
  const fresh = api.flight;
  const expire = captureTimeouts();
  api.flight = async () => Response.json({ ...await fresh().json(), seenSeconds: 110 });
  await toggle();
  assert.equal(badge(), "elevated signal");
  const pending = Promise.withResolvers();
  api.flight = () => pending.promise;
  now += 8000;
  await act(async () => { void timers.get(8000)(); });
  now += 2000;
  await expire();
  assert.equal(badge(), "Unavailable");
  assert.equal(find(".network-state").textContent, "Not connected");
  await act(async () => pending.resolve(fresh()));
  assert.equal(badge(), "elevated signal");
  assert.equal(find(".network-state").textContent, "Connected");
});

for (const timing of ["before the next fix", "after the next fix", "after expiry"]) {
  test(`weather arriving ${timing} cannot outlive its own aircraft position`, async t => {
    const start = Date.UTC(2026, 0, 1, 12, 30);
    let now = start;
    t.mock.method(Date, "now", () => now);
    const advisories = polygon([[-5, 39.6], [9, 39.6], [9, 45], [-5, 45], [-5, 39.6]]);
    const distant = await weather(t, { advisories });
    const nearby = await weather(t, { advisories }, new NextRequest(
      "https://example.test/api/turbulence?lat=35.22&lon=2&altitudeFt=30500"
    ));
    const { api, fetch, toggle, timers, badge, find } = await mount(t);
    const expire = captureTimeouts();
    const first = Promise.withResolvers();
    const next = Promise.withResolvers();
    const lookups = () => fetch.mock.calls.filter(call => call.arguments[0].startsWith("/api/turbulence"));
    const fix = await api.flight().json();
    api.flight = () => Response.json({ ...fix, seenSeconds: 110 });
    api.outlook = () => first.promise;
    await toggle();
    if (timing === "before the next fix") await act(async () => first.resolve(distant));
    now = start + 8000;
    api.flight = () => Response.json({ ...fix, lat: 35.22, receivedAt: now });
    api.outlook = () => next.promise;
    await act(async () => timers.get(8000)());
    now = start + 9000;
    if (timing === "after the next fix") await act(async () => first.resolve(distant));
    assert.equal(badge(), timing === "after expiry" ? "Checking" : "lower signal");
    assert.equal(lookups().length, 1);
    now = start + 10000;
    await expire();
    assert.equal(find(".network-state").textContent, "Connected");
    assert.equal(badge(), "Checking");
    assert.doesNotMatch(find(".turbulence-panel").textContent, /Updated|None nearby/);
    assert.equal(lookups().length, 2);
    assert.match(lookups()[1].arguments[0], /lat=35\.22&/);
    await act(async () => next.resolve(nearby));
    if (timing === "after expiry") await act(async () => first.resolve(distant));
    for (let poll = 2; poll <= 7; poll++) {
      now = start + poll * 8000;
      await act(async () => timers.get(8000)());
      await expire();
    }
    assert.equal(lookups().length, 2);
    assert.equal(badge(), "elevated signal");
    assert.match(find(".source-grid").textContent, /TURB · 487 km/);
  });
}

test("a replayed or expired aircraft fix cannot start another weather lookup", async t => {
  const { api, fetch, toggle, refresh, badge, timers } = await mount(t);
  const flight = api.flight;
  api.flight = () => Response.json({ lat: 35, lon: 2, receivedAt: Date.UTC(2000, 0, 1) });
  await toggle();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(badge(), "Unavailable");
  api.flight = flight;
  await act(async () => timers.get(8000)());
  assert.equal(badge(), "elevated signal");
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 180000);
  await refresh();
  assert.equal(fetch.mock.callCount(), 3);
  assert.equal(badge(), "Unavailable");
});

test("offline and lost aircraft clear ADS-B and weather until a new flight fix", async t => {
  const { api, find, toggle, badge, network, timers } = await mount(t);
  await toggle();
  assert.equal(badge(), "elevated signal");
  const pending = Promise.withResolvers();
  const flight = api.flight;
  api.flight = () => pending.promise;
  await act(async () => { void timers.get(8000)(); });
  await network("offline");
  await act(async () => pending.resolve(flight()));
  assert.equal(timers.size, 0);
  assert.equal(badge(), "Unavailable");
  assert.equal(find(".network-state").textContent, "Not connected");
  assert.doesNotMatch(find(".metrics").textContent, /LIVE ADS-B/);
  assert.equal(find(".forecast-actions button").disabled, true);
  api.flight = flight;
  await network("online");
  assert.equal(badge(), "elevated signal");
  api.flight = () => Response.json({}, { status: 404 });
  await act(async () => timers.get(8000)());
  assert.equal(badge(), "Unavailable");
  assert.equal(find(".network-state").textContent, "Not connected");
});
