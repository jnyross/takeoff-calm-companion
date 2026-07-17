import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("takeoff companion includes offline and safety essentials", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const sw = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
  assert.match(page, /Reassurance aid—not a flight instrument/);
  assert.match(page, /GPS and ADS-B speed are ground speed/);
  assert.match(page, /requestPermission/);
  assert.match(page, /watchPosition/);
  assert.match(page, /10-minute companion/);
  assert.match(page, /FLIGHT-PATH EST/);
  assert.match(page, /LIVE BANK EST/);
  assert.match(sw, /caches\.open/);
  assert.match(sw, /path\.startsWith\("\/assets\/"\)/);
  assert.match(sw, /event\.request\.mode === "navigate"/);
});

test("live data route and map are present", async () => {
  const route = await readFile(new URL("../app/api/flight/route.ts", import.meta.url), "utf8");
  const map = await readFile(new URL("../app/FlightMap.tsx", import.meta.url), "utf8");
  assert.match(route, /api\.adsb\.lol\/v2\/callsign/);
  assert.match(route, /groundSpeedKt/);
  assert.match(map, /OpenStreetMap/);
});

test("reading library offers offline educational articles", async () => {
  const page = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  const component = await readFile(new URL("../app/Library.tsx", import.meta.url), "utf8");
  const library = await readFile(new URL("../app/library-content.ts", import.meta.url), "utf8");
  assert.match(page, /<Library offlineReady=\{offlineReady\} \/>/);
  assert.match(component, /once the status above says Offline ready/);
  assert.match(component, /READ WHILE YOU WAIT/);
  assert.match(library, /Why flying is this safe/);
  assert.match(library, /Take-off, step by step/);
  assert.match(library, /Turbulence, in honest terms/);
  assert.match(library, /this app will not pretend otherwise/);
  assert.match(library, /None of this can promise you a smooth ride/);
  const articleCount = (library.match(/minutes: \d/g) || []).length;
  assert.ok(articleCount >= 6, `expected at least six articles, found ${articleCount}`);
});

test("library spans written, visual and film formats", async () => {
  const library = await readFile(new URL("../app/library-content.ts", import.meta.url), "utf8");
  const component = await readFile(new URL("../app/Library.tsx", import.meta.url), "utf8");
  const diagrams = await readFile(new URL("../app/Diagrams.tsx", import.meta.url), "utf8");
  const explainers = await readFile(new URL("../app/Explainers.tsx", import.meta.url), "utf8");
  assert.match(library, /Landing, step by step/);
  assert.match(library, /Common worries, honestly answered/);
  const articleCount = (library.match(/minutes: \d/g) || []).length;
  assert.ok(articleCount >= 10, `expected at least ten articles, found ${articleCount}`);
  assert.match(diagrams, /takeoff-profile/);
  assert.match(diagrams, /Not to scale/i);
  assert.match(explainers, /scene-captions/);
  assert.match(component, /NEEDS INTERNET/);
  assert.match(component, /need an internet connection/);
});

test("turbulence outlook separates official, report and model sources", async () => {
  const page = await readFile("app/page.tsx", "utf8");
  const route = await readFile("app/api/turbulence/route.ts", "utf8");
  assert.match(page, /LIVE TURBULENCE OUTLOOK/);
  assert.match(page, /does not invent an EDR value/);
  assert.match(route, /aviationweather\.gov\/api\/data\/isigmet/);
  assert.match(route, /aviationweather\.gov\/api\/data\/pirep/);
  assert.match(route, /api\.open-meteo\.com/);
});
