import assert from "node:assert/strict";
import test from "node:test";
import { Window } from "happy-dom";
import { NextRequest } from "next/server.js";
import { act, createElement } from "react";
import { runnerImport } from "vite";

const { module: { GET } } = await runnerImport("./app/api/turbulence/route.ts");
const { module: { GET: flight } } = await runnerImport("./app/api/flight/route.ts");
const { module: { default: Page } } = await runnerImport("./app/page.tsx");
const request = new NextRequest("https://example.test/api/turbulence?lat=35&lon=2&altitudeFt=30500");
const unavailable = { model: false, reports: false, advisories: false };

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

test("real zeroes and valid empty report and advisory lists remain available", async t => {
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
  let ac = [{ flight: "TEST", lat: 35, lon: 2 }];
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
  timeout.abort();
  const response = await pending;
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.availability, { ...unavailable, reports: true });
  assert.equal(body.signal, "elevated");
});

async function mount(t) {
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
    flight: () => Response.json({ callsign: "TEST", lat: 35, lon: 2, groundSpeedKt: 360, receivedAt: Date.now() }),
    outlook: () => Response.json({
      signal: "elevated", message: "Recent report", generatedAt: Date.now(),
      availability: { ...unavailable, reports: true }, reports: [{ intensity: "SEV" }], advisories: [], model: null
    })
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
