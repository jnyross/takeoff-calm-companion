"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { haversineKm } from "./api/turbulence/geometry";
import Library from "./Library";
import { MAX_AGE_MS, normaliseCallsign, positionAgeMs, usable, validAltitude, validPoint } from "./live";
import {
  comfortSignal, evidenceExpiry, modelSignal, nearestPressureLevels, OUTLOOK_VERSION,
  reportRank, rideHazard, type Readings, type Signal
} from "./outlook";

type SensorValue = { value: number | null; quality: "good" | "weak" | "none"; updatedAt: number | null };
type OrientationPermissionEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };
type MapPoint = { lat: number; lon: number };
type LiveFlight = MapPoint & {
  callsign: string;
  registration: string | null;
  aircraftType: string | null;
  altitudeFt: number | null;
  groundSpeedKt: number | null;
  trackDeg: number | null;
  verticalRateFpm: number | null;
  seenSeconds: number | null;
  receivedAt: number;
  pathAngleDeg: number | null;
  bankEstimateDeg: number | null;
};
type TurbulenceOutlook = {
  version: number;
  signal: Signal;
  message: string;
  generatedAt: number;
  expiresAt: number;
  position: MapPoint & { altitudeFt: number | null };
  model: null | (Readings & { signal: Signal; levels: number[]; note: string });
  reports: Array<{ intensity: string; altitudeFt: number | null; distanceKm: number | null; age: string }>;
  advisories: Array<{ hazard: string; name: string; validTo: string; distanceKm: number | null }>;
  availability: { model: boolean; reports: boolean; advisories: boolean };
};

function currentFix(flight: LiveFlight | null, callsign: string) {
  return flight && usable(flight) && normaliseCallsign(flight.callsign) === normaliseCallsign(callsign)
    && validPoint(flight.lat, flight.lon) && (flight.altitudeFt == null || validAltitude(flight.altitudeFt))
    && positionAgeMs(flight.seenSeconds, flight.receivedAt) < MAX_AGE_MS;
}

// The weather was looked up for one fix. A different forecast layer or a jump in position needs a new lookup.
function outgrown(queried: LiveFlight | null, latest: LiveFlight) {
  const layer = (flight: LiveFlight) => nearestPressureLevels(flight.altitudeFt).map(level => level.hpa).join();
  return queried != null && (layer(queried) !== layer(latest) || haversineKm(queried, latest) > 50);
}

// Phones pause timers while asleep, so check the clock again on waking.
function atDeadline(deadline: number, expire: () => void) {
  const timer = window.setTimeout(expire, Math.max(0, Math.ceil(deadline - Date.now())));
  const wake = () => { if (Date.now() >= deadline) expire(); };
  document.addEventListener("visibilitychange", wake);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

// How far this phone's clock could be behind the server's, given when it asked and how long a cache held the reply.
function clockLag(serverTime: number, askedAt: number, response: Response) {
  return Math.max(0, serverTime + (Number(response.headers.get("age")) || 0) * 1000 - askedAt);
}

function fixDeadline(flight: LiveFlight) {
  return Date.now() + MAX_AGE_MS - positionAgeMs(flight.seenSeconds, flight.receivedAt);
}

function currentOutlook(data: TurbulenceOutlook | null, flight: LiveFlight) {
  const now = Date.now();
  if (!data?.availability || !usable(data) || data.version !== OUTLOOK_VERSION
    || !Number.isFinite(data.generatedAt) || Math.abs(now - data.generatedAt) > MAX_AGE_MS
    || !Number.isFinite(data.expiresAt) || data.expiresAt <= Math.max(now, data.generatedAt)
    || typeof data.message !== "string" || !data.message.trim()) return false;
  const { position, availability, reports, advisories, model } = data;
  if (!position || position.lat !== flight.lat || position.lon !== flight.lon
    || position.altitudeFt !== flight.altitudeFt) return false;
  const flags = [availability.model, availability.reports, availability.advisories];
  if (!flags.every(flag => typeof flag === "boolean") || !flags.some(Boolean)) return false;
  const nonNegative = (n: number) => Number.isFinite(n) && n >= 0;
  if (!Array.isArray(reports) || (!availability.reports && reports.length)
    || reports.some(r => !usable(r) || reportRank(r.intensity) < 0 || (r.distanceKm != null && !nonNegative(r.distanceKm)))) return false;
  if (!Array.isArray(advisories) || (!availability.advisories && advisories.length)
    || advisories.some(a => !usable(a) || !rideHazard(a.hazard) || (a.distanceKm != null && !nonNegative(a.distanceKm)))) return false;
  if (availability.model) {
    const levels = nearestPressureLevels(flight.altitudeFt);
    if (!usable(model) || !model.signal || model.signal !== modelSignal(model)
      || !Array.isArray(model.levels) || model.levels.length !== levels.length
      || (!levels.length && model.shearKtPer1000Ft != null)
      || !levels.every((level, i) => level.hpa === model.levels[i])) return false;
  } else if (model != null) return false;
  return data.expiresAt <= evidenceExpiry(data) && data.signal === comfortSignal(model?.signal, reports, advisories);
}

const FlightMap = dynamic(() => import("./FlightMap"), { ssr: false });

const KNOTS_PER_MPS = 1.943844;
const FEET_PER_METRE = 3.28084;
const timeline = [
  { from: 0, title: "Ready", text: "Feet down. Shoulders loose. You do not need to feel calm for the aircraft to be safe." },
  { from: 8, title: "Power", text: "The louder engines are expected. Power is building the speed that creates lift." },
  { from: 35, title: "Lift-off", text: "The nose-up feeling is normal. Let the seat support you while the aircraft climbs." },
  { from: 60, title: "Gear up", text: "Thumps and rumbling now are usually the landing gear retracting and its doors closing." },
  { from: 90, title: "Turning", text: "A bank is navigation, not struggle. Today, a right turn is the expected direction towards Milan." },
  { from: 125, title: "Climb power", text: "Quieter engines and a lighter feeling usually mean take-off thrust has changed to climb thrust." },
  { from: 180, title: "Clean-up", text: "Whirring and airflow changes are the flaps retracting as the aircraft accelerates." },
  { from: 270, title: "Settling", text: "The busiest sensations are passing. Your adrenaline can now come down in its own time." },
  { from: 420, title: "Nearly through", text: "You have already done the hardest part. Movement and noise have all been expected." },
  { from: 600, title: "You did it", text: "The first ten minutes are complete. You let the aircraft, crew and procedures carry the responsibility." }
];

function normaliseAngle(value: number) {
  let result = value;
  while (result > 180) result -= 360;
  while (result < -180) result += 360;
  return result;
}

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function qualityLabel(value: SensorValue) {
  if (value.quality === "good") return "Live";
  if (value.quality === "weak") return "Weak fix";
  return "Unavailable";
}

export default function TakeoffCompanion() {
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [sensorMessage, setSensorMessage] = useState("Tap Enable sensors while you still have a connection.");
  const [baseOrientation, setBaseOrientation] = useState<{ beta: number; gamma: number } | null>(null);
  const rawOrientation = useRef<{ beta: number; gamma: number } | null>(null);
  const [pitch, setPitch] = useState<SensorValue>({ value: null, quality: "none", updatedAt: null });
  const [bank, setBank] = useState<SensorValue>({ value: null, quality: "none", updatedAt: null });
  const [speed, setSpeed] = useState<SensorValue>({ value: null, quality: "none", updatedAt: null });
  const [altitude, setAltitude] = useState<SensorValue>({ value: null, quality: "none", updatedAt: null });
  const [relativeAltitude, setRelativeAltitude] = useState<number | null>(null);
  const [phonePosition, setPhonePosition] = useState<MapPoint | null>(null);
  const [callsign, setCallsign] = useState("BAW584");
  const [externalEnabled, setExternalEnabled] = useState(false);
  const [liveFlight, setLiveFlight] = useState<LiveFlight | null>(null);
  const [externalStatus, setExternalStatus] = useState("");
  const [outlook, setOutlook] = useState<TurbulenceOutlook | "Waiting" | "Checking" | "Unavailable">("Waiting");
  const [trackPoints, setTrackPoints] = useState<MapPoint[]>([]);
  const flightRequest = useRef<AbortController | null>(null);
  const outlookRequest = useRef<AbortController | null>(null);
  const turbulenceFlight = useRef<LiveFlight | null>(null);
  const queriedFlight = useRef<LiveFlight | null>(null);
  const previousLive = useRef<{ trackDeg: number; groundSpeedKt: number; receivedAt: number } | null>(null);
  const baseAltitude = useRef<number | null>(null);
  const previousPosition = useRef<{ lat: number; lon: number; time: number } | null>(null);
  const watchId = useRef<number | null>(null);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(async (registration) => {
      await navigator.serviceWorker.ready;
      setOfflineReady(true);
      registration.update().catch(() => undefined);
    }).catch(() => setOfflineReady(false));
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (startedAt.current) setElapsed(Math.min(600, Math.floor((Date.now() - startedAt.current) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta == null || event.gamma == null) return;
      rawOrientation.current = { beta: event.beta, gamma: event.gamma };
      if (!baseOrientation) return;
      const nextPitch = normaliseAngle(event.beta - baseOrientation.beta);
      const nextBank = normaliseAngle(event.gamma - baseOrientation.gamma);
      const now = Date.now();
      setPitch(prev => ({ value: prev.value == null ? nextPitch : prev.value * 0.82 + nextPitch * 0.18, quality: "good", updatedAt: now }));
      setBank(prev => ({ value: prev.value == null ? nextBank : prev.value * 0.82 + nextBank * 0.18, quality: "good", updatedAt: now }));
    };
    if (motionEnabled) window.addEventListener("deviceorientation", onOrientation, true);
    return () => window.removeEventListener("deviceorientation", onOrientation, true);
  }, [motionEnabled, baseOrientation]);

  useEffect(() => () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    wakeLock.current?.release().catch(() => undefined);
  }, []);

  const startGps = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setSensorMessage("This browser does not expose GPS. The timed reassurance mode still works.");
      return;
    }
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = navigator.geolocation.watchPosition(position => {
      const { latitude, longitude, altitude: metres, speed: metresPerSecond, accuracy, altitudeAccuracy } = position.coords;
      const now = position.timestamp || Date.now();
      let calculatedSpeed: number | null = metresPerSecond;
      const previous = previousPosition.current;
      if (calculatedSpeed == null && previous && now > previous.time) {
        const lat1 = previous.lat * Math.PI / 180;
        const lat2 = latitude * Math.PI / 180;
        const dLat = (latitude - previous.lat) * Math.PI / 180;
        const dLon = (longitude - previous.lon) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
        const distance = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        calculatedSpeed = distance / ((now - previous.time) / 1000);
      }
      previousPosition.current = { lat: latitude, lon: longitude, time: now };
      setPhonePosition({ lat: latitude, lon: longitude });
      const gpsQuality = accuracy <= 100 ? "good" : "weak";
      setSpeed({ value: calculatedSpeed == null ? null : Math.max(0, calculatedSpeed * KNOTS_PER_MPS), quality: calculatedSpeed == null ? "none" : gpsQuality, updatedAt: now });
      if (metres != null) {
        if (baseAltitude.current == null) baseAltitude.current = metres;
        const quality = altitudeAccuracy != null && altitudeAccuracy <= 100 ? "good" : "weak";
        setAltitude({ value: metres * FEET_PER_METRE, quality, updatedAt: now });
        setRelativeAltitude((metres - baseAltitude.current) * FEET_PER_METRE);
      } else {
        setAltitude({ value: null, quality: "none", updatedAt: now });
      }
      setSensorMessage("Sensors are running. Keep the phone aligned with the cabin for meaningful angle estimates.");
    }, error => {
      setSpeed({ value: null, quality: "none", updatedAt: null });
      setAltitude({ value: null, quality: "none", updatedAt: null });
      setSensorMessage(error.code === 1 ? "Location permission was declined. Motion and timed reassurance can still work." : "GPS has no fix inside the cabin. The timed reassurance mode still works offline.");
    }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 });
  }, []);

  const clearLive = useCallback((reason = "") => {
    outlookRequest.current?.abort();
    previousLive.current = null;
    turbulenceFlight.current = null;
    queriedFlight.current = null;
    setLiveFlight(null);
    setTrackPoints([]);
    setExternalStatus(reason);
    setOutlook(reason ? "Unavailable" : "Waiting");
  }, []);

  // An expiring fix can have a newer lookup in flight. Only cancel that lookup on a session change.
  function resetSession() {
    flightRequest.current?.abort();
    clearLive();
  }

  useEffect(() => {
    if (!liveFlight) return;
    return atDeadline(fixDeadline(liveFlight), () => {
      if (turbulenceFlight.current === liveFlight) clearLive("Waiting for a current aircraft position.");
    });
  }, [liveFlight, clearLive]);

  useEffect(() => {
    if (typeof outlook === "string") return;
    return atDeadline(outlook.expiresAt, () => {
      setOutlook(current => current === outlook ? "Unavailable" : current);
    });
    // Each aircraft poll also checks the clock, in case waking did not change the page's visibility.
  }, [outlook, liveFlight]);

  const updateTurbulence = useCallback(async function refreshOutlook() {
    const flight = turbulenceFlight.current;
    if (!flight) return;
    if (!currentFix(flight, callsign)) {
      clearLive("Waiting for a current aircraft position.");
      return;
    }
    outlookRequest.current?.abort();
    const request = new AbortController();
    outlookRequest.current = request;
    queriedFlight.current = flight;
    const askedAt = Date.now();
    setOutlook("Checking");
    // A newer aircraft poll must not extend the position used by this request or its result.
    const deadline = fixDeadline(flight);
    const cancel = atDeadline(deadline, () => {
      if (!request.signal.aborted) void refreshOutlook();
    });
    request.signal.addEventListener("abort", cancel, { once: true });
    try {
      const params = new URLSearchParams({
        lat: flight.lat.toString(),
        lon: flight.lon.toString(),
        v: String(OUTLOOK_VERSION)
      });
      if (flight.altitudeFt != null) params.set("altitudeFt", flight.altitudeFt.toString());
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10000)]);
      const response = await fetch(`/api/turbulence?${params}`, { cache: "no-store", signal });
      const data = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok || signal.aborted || !currentFix(flight, callsign) || !currentOutlook(data, flight)) {
        setOutlook("Unavailable");
        return;
      }
      setOutlook({ ...data, expiresAt: Math.min(data.expiresAt - clockLag(data.generatedAt, askedAt, response), deadline) });
    } catch {
      if (!request.signal.aborted) setOutlook("Unavailable");
    }
  }, [callsign, clearLive]);

  const updateExternalFlight = useCallback(async () => {
    flightRequest.current?.abort();
    const request = new AbortController();
    flightRequest.current = request;
    const askedAt = Date.now();
    try {
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(7000)]);
      const response = await fetch(`/api/flight?callsign=${encodeURIComponent(callsign)}&v=${OUTLOOK_VERSION}`, { cache: "no-store", signal });
      const data = await response.json();
      if (request.signal.aborted) return;
      if (!response.ok || signal.aborted || !currentFix(data, callsign)) {
        clearLive(typeof data?.error === "string" ? data.error : "Live aircraft data is unavailable.");
        return;
      }
      const groundSpeedKt = typeof data.groundSpeedKt === "number" ? data.groundSpeedKt : null;
      const verticalRateFpm = typeof data.verticalRateFpm === "number" ? data.verticalRateFpm : null;
      const pathAngleDeg = groundSpeedKt && verticalRateFpm != null
        ? Math.atan2(verticalRateFpm, groundSpeedKt * 101.269) * 180 / Math.PI
        : null;
      let bankEstimateDeg: number | null = null;
      const previous = previousLive.current;
      if (previous && typeof data.trackDeg === "number" && groundSpeedKt && data.receivedAt > previous.receivedAt) {
        const deltaTrack = normaliseAngle(data.trackDeg - previous.trackDeg);
        const seconds = (data.receivedAt - previous.receivedAt) / 1000;
        if (seconds >= 2 && Math.abs(deltaTrack) <= 90) {
          const turnRate = (deltaTrack * Math.PI / 180) / seconds;
          bankEstimateDeg = Math.atan((groundSpeedKt * 0.514444 * turnRate) / 9.80665) * 180 / Math.PI;
        }
      }
      if (typeof data.trackDeg === "number" && groundSpeedKt) {
        previousLive.current = { trackDeg: data.trackDeg, groundSpeedKt, receivedAt: data.receivedAt };
      }
      const next: LiveFlight = {
        ...data, altitudeFt: data.altitudeFt ?? null, groundSpeedKt, verticalRateFpm, pathAngleDeg, bankEstimateDeg,
        receivedAt: data.receivedAt - clockLag(data.receivedAt, askedAt, response)
      };
      const firstFix = !turbulenceFlight.current;
      turbulenceFlight.current = next;
      setLiveFlight(next);
      setTrackPoints(points => [...points, { lat: next.lat, lon: next.lon }].slice(-80));
      const age = ` · position ${Math.round(positionAgeMs(next.seenSeconds, next.receivedAt) / 1000)}s old`;
      setExternalStatus(`Live ADS-B connected to ${next.callsign}${age}.`);
      if (firstFix || outgrown(queriedFlight.current, next)) void updateTurbulence();
    } catch {
      if (!request.signal.aborted) clearLive("Live aircraft data is unavailable.");
    }
  }, [callsign, clearLive, updateTurbulence]);

  useEffect(() => {
    if (!externalEnabled || !callsign.trim()) return;
    let flightTimer: number;
    let outlookTimer: number;
    const stop = () => {
      window.clearInterval(flightTimer);
      window.clearInterval(outlookTimer);
      flightRequest.current?.abort();
      outlookRequest.current?.abort();
    };
    const offline = () => {
      stop();
      clearLive("You’re offline. The timed companion still works.");
    };
    const start = () => {
      stop();
      void updateExternalFlight();
      flightTimer = window.setInterval(updateExternalFlight, 8000);
      outlookTimer = window.setInterval(updateTurbulence, 60000);
    };
    if (window.navigator.onLine === false) offline();
    else start();
    window.addEventListener("offline", offline);
    window.addEventListener("online", start);
    return () => {
      stop();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", start);
    };
  }, [externalEnabled, callsign, clearLive, updateExternalFlight, updateTurbulence]);

  const enableSensors = useCallback(async () => {
    let motionGranted = false;
    try {
      const Orientation = DeviceOrientationEvent as OrientationPermissionEvent;
      if (typeof Orientation.requestPermission === "function") {
        motionGranted = (await Orientation.requestPermission()) === "granted";
      } else {
        motionGranted = "DeviceOrientationEvent" in window;
      }
    } catch {
      motionGranted = false;
    }
    setMotionEnabled(motionGranted);
    startGps();
    setSensorMessage(motionGranted ? "Motion enabled. Hold the phone steady and tap Calibrate while taxiing level." : "Motion permission is unavailable. GPS and timed reassurance can still work.");
  }, [startGps]);

  const calibrate = useCallback(() => {
    if (!rawOrientation.current) {
      setSensorMessage("No motion reading yet. Keep the phone still for a moment and try again.");
      return;
    }
    setBaseOrientation(rawOrientation.current);
    baseAltitude.current = altitude.value == null ? null : altitude.value / FEET_PER_METRE;
    setRelativeAltitude(0);
    setPitch({ value: 0, quality: "good", updatedAt: Date.now() });
    setBank({ value: 0, quality: "good", updatedAt: Date.now() });
    setSensorMessage("Calibrated. Keep the phone in the same orientation relative to the cabin.");
  }, [altitude.value]);

  const startSequence = useCallback(async () => {
    if (!running) {
      startedAt.current = Date.now();
      setElapsed(0);
      setRunning(true);
      try {
        if ("wakeLock" in navigator) wakeLock.current = await navigator.wakeLock.request("screen");
      } catch { /* The app still works if wake lock is unavailable. */ }
    } else {
      setRunning(false);
      startedAt.current = null;
      wakeLock.current?.release().catch(() => undefined);
      wakeLock.current = null;
    }
  }, [running]);

  const phase = useMemo(() => {
    let current = timeline[0];
    for (const item of timeline) if (elapsed >= item.from) current = item;
    return current;
  }, [elapsed]);

  const liveMessage = useMemo(() => {
    if (!running) return "When the aircraft begins its take-off roll, tap Start 10-minute companion.";
    const b = Math.abs(bank.value ?? liveFlight?.bankEstimateDeg ?? 0);
    const p = pitch.value ?? liveFlight?.pathAngleDeg ?? 0;
    if (b >= 6) return "The phone senses a bank. A smooth bank is the aircraft navigating its cleared route.";
    if (p >= 4) return "The phone senses a nose-up attitude. This is what a normal climb should feel like.";
    if ((speed.value ?? liveFlight?.groundSpeedKt ?? 0) >= 35 && elapsed < 90) return "Live data senses acceleration. Speed is building the airflow that produces lift.";
    return phase.text;
  }, [running, bank.value, pitch.value, speed.value, liveFlight, elapsed, phase.text]);

  const bestSpeed: SensorValue = speed.value != null ? speed : { value: liveFlight?.groundSpeedKt ?? null, quality: liveFlight ? "good" : "none", updatedAt: liveFlight?.receivedAt ?? null };
  const bestAltitude: SensorValue = altitude.value != null ? altitude : { value: liveFlight?.altitudeFt ?? null, quality: liveFlight?.altitudeFt != null ? "good" : "none", updatedAt: liveFlight?.receivedAt ?? null };
  const bestPitch: SensorValue = pitch.value != null ? pitch : { value: liveFlight?.pathAngleDeg ?? null, quality: liveFlight?.pathAngleDeg != null ? "weak" : "none", updatedAt: liveFlight?.receivedAt ?? null };
  const bestBank: SensorValue = bank.value != null ? bank : { value: liveFlight?.bankEstimateDeg ?? null, quality: liveFlight?.bankEstimateDeg != null ? "weak" : "none", updatedAt: liveFlight?.receivedAt ?? null };
  const mapPoint = liveFlight ? { lat: liveFlight.lat, lon: liveFlight.lon } : phonePosition;
  const flightStatus = !externalEnabled ? "Internet fallback is off."
    : externalStatus || (callsign.trim() ? "Checking live aircraft data…" : "Enter a flight callsign.");
  const turbulence = typeof outlook === "string" ? null : outlook;
  const emptySource = outlook === "Unavailable" ? "Unavailable" : "—";
  const updatedAt = useMemo(() => turbulence && new Date(turbulence.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), [turbulence]);
  const turbulenceStatus = updatedAt
    ? `Updated ${updatedAt}. Refreshes about once a minute.`
    : outlook === "Checking" ? "Checking official advisories, ride reports and upper-air weather…"
    : liveFlight ? "We’ll check again in about a minute. You can also refresh now."
    : outlook === "Unavailable" ? "We’ll check again when a live aircraft position is available."
    : "Connect live aircraft data to check the weather near the aircraft.";

  const metrics = [
    { label: "Ground speed", value: bestSpeed.value == null ? "—" : Math.round(bestSpeed.value).toString(), unit: `kt · ${speed.value != null ? "PHONE GPS" : liveFlight ? "LIVE ADS-B" : "NO FIX"}`, data: bestSpeed },
    { label: "Altitude", value: bestAltitude.value == null ? "—" : Math.round(bestAltitude.value / 10) * 10 + "", unit: `ft · ${altitude.value != null ? "PHONE GPS" : liveFlight?.altitudeFt != null ? "LIVE ADS-B" : liveFlight ? "NOT REPORTED" : "NO FIX"}`, data: bestAltitude },
    { label: "Pitch / path", value: bestPitch.value == null ? "—" : `${Math.abs(bestPitch.value).toFixed(1)}°`, unit: bestPitch.value == null ? "" : `${bestPitch.value >= 0 ? "UP" : "DOWN"} · ${pitch.value != null ? "PHONE" : "FLIGHT-PATH EST."}`, data: bestPitch },
    { label: "Bank / turn", value: bestBank.value == null ? "—" : `${Math.abs(bestBank.value).toFixed(1)}°`, unit: bestBank.value == null || Math.abs(bestBank.value) < 1 ? "LEVEL" : `${bestBank.value > 0 ? "RIGHT" : "LEFT"} · ${bank.value != null ? "PHONE" : "TURN EST."}`, data: bestBank }
  ];

  return (
    <main>
      <header className="topbar">
        <div>
          <p className="eyebrow">TAKEOFF CALM</p>
          <h1>Let the aircraft carry the responsibility.</h1>
        </div>
        <div className={`offline-pill ${offlineReady ? "ready" : "waiting"}`}>
          <span className="status-dot" />{offlineReady ? "Offline ready" : "Preparing offline"}
        </div>
      </header>

      <section className="hero" aria-live="polite">
        <div className="phase-row"><span>{phase.title}</span><strong>{formatClock(elapsed)}</strong></div>
        <p className="reassurance">{liveMessage}</p>
        <div className="breath"><span>Breathe in 4</span><i /><span>out 6</span></div>
        <div className="progress"><span style={{ width: `${Math.min(100, elapsed / 6)}%` }} /></div>
      </section>

      <section className="instrument-layout">
        <div className="attitude-wrap">
          <div className="attitude" aria-label="Estimated phone attitude display">
            <div className="attitude-world" style={{ transform: `rotate(${-(bestBank.value ?? 0)}deg) translateY(${Math.max(-45, Math.min(45, (bestPitch.value ?? 0) * 3))}px)` }}>
              <div className="sky" /><div className="horizon" /><div className="ground" />
            </div>
            <div className="aircraft-mark"><span /><b /></div>
          </div>
          <p>{pitch.value != null ? "Phone attitude estimate" : liveFlight ? "ADS-B flight-path estimate" : "Waiting for an estimate"}</p>
        </div>
        <div className="metrics">
          {metrics.map(metric => (
            <article key={metric.label} className="metric">
              <div className="metric-label">{metric.label}<span className={`quality ${metric.data.quality}`}>{qualityLabel(metric.data)}</span></div>
              <div className="metric-value">{metric.value}</div>
              <div className="metric-unit">{metric.unit}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="controls">
        <button className="primary" onClick={startSequence}>{running ? "Pause companion" : "Start 10-minute companion"}</button>
        <button onClick={enableSensors}>Enable sensors</button>
        <button onClick={calibrate} disabled={!motionEnabled}>Calibrate level</button>
      </section>

      <p className="sensor-note">{sensorMessage}</p>
      {relativeAltitude != null && <p className="relative">Relative climb since calibration: <strong>{Math.round(relativeAltitude)} ft</strong></p>}

      <Library offlineReady={offlineReady} />

      <section className="live-panel">
        <div className="live-heading">
          <div><p className="eyebrow">LIVE INTERNET FALLBACK</p><h2>Aircraft data and map</h2></div>
          <span className={`network-state ${liveFlight ? "connected" : ""}`}>{liveFlight ? "Connected" : "Not connected"}</span>
        </div>
        <div className="live-controls">
          <label htmlFor="callsign">Flight callsign<input id="callsign" value={callsign} onChange={event => {
            const next = event.target.value.toUpperCase();
            if (externalEnabled && next !== callsign) resetSession();
            setCallsign(next);
          }} autoCapitalize="characters" /></label>
          <button onClick={() => {
            resetSession();
            setExternalEnabled(!externalEnabled);
          }}>{externalEnabled ? "Stop live data" : "Use live aircraft data"}</button>
        </div>
        <p className="external-status">{flightStatus}</p>
        <div className="compare-grid">
          <div><span>PHONE PITCH</span><strong>{pitch.value == null ? "—" : `${pitch.value.toFixed(1)}°`}</strong><small>Direct phone orientation</small></div>
          <div><span>LIVE PATH ANGLE</span><strong>{liveFlight?.pathAngleDeg == null ? "—" : `${liveFlight.pathAngleDeg.toFixed(1)}°`}</strong><small>Vertical rate ÷ ground speed</small></div>
          <div><span>PHONE BANK</span><strong>{bank.value == null ? "—" : `${bank.value.toFixed(1)}°`}</strong><small>Direct phone orientation</small></div>
          <div><span>LIVE BANK EST.</span><strong>{liveFlight?.bankEstimateDeg == null ? "—" : `${liveFlight.bankEstimateDeg.toFixed(1)}°`}</strong><small>Turn rate + ground speed</small></div>
        </div>
        <div className="map-shell">
          {mapPoint ? <FlightMap point={mapPoint} track={trackPoints} /> : <div className="map-empty"><span>Map waiting for a GPS or live ADS-B position</span></div>}
        </div>
        <p className="map-note">Map and live aircraft data require an internet connection. In flight mode, turn Wi-Fi back on and connect to onboard Wi-Fi. OpenStreetMap tiles are loaded only for the visible map.</p>
      </section>

      <section className={`turbulence-panel ${turbulence?.signal ?? "waiting"}`}>
        <div className="live-heading">
          <div><p className="eyebrow">LIVE TURBULENCE OUTLOOK</p><h2>Comfort forecast near the aircraft</h2></div>
          <span className={`outlook-badge ${turbulence?.signal ?? "waiting"}`} role="status">{typeof outlook === "string" ? outlook : `${outlook.signal} signal`}</span>
        </div>
        <p className="outlook-message">{outlook === "Unavailable"
          ? "There’s no current turbulence outlook. Keep your belt comfortably fastened. The timed companion still works."
          : turbulence?.message ?? "When live aircraft data finds your flight, this combines official aviation advisories, recent ride reports and upper-air forecast data."}</p>
        <p className="external-status">{turbulenceStatus}</p>
        <div className="source-grid">
          <article>
            <span>OFFICIAL ADVISORIES</span>
            <strong>{!turbulence ? emptySource : turbulence.availability.advisories ? turbulence.advisories.length || "None nearby" : "Unavailable"}</strong>
            <small>{turbulence?.advisories[0] ? `${turbulence.advisories[0].hazard} · ${turbulence.advisories[0].distanceKm ?? "?"} km` : "Worldwide international SIGMET check"}</small>
          </article>
          <article>
            <span>RECENT RIDE REPORTS</span>
            <strong>{!turbulence ? emptySource : turbulence.availability.reports ? turbulence.reports.length || "None found" : "Unavailable"}</strong>
            <small>{turbulence?.reports[0] ? `${turbulence.reports[0].intensity} · ${turbulence.reports[0].distanceKm ?? "?"} km` : "PIREPs/AIREPs may be sparse in Europe"}</small>
          </article>
          <article>
            <span>WEATHER-MODEL SIGNAL</span>
            <strong>{turbulence?.model?.signal ?? (turbulence?.availability.model === false ? "Unavailable" : emptySource)}</strong>
            <small>{turbulence?.model?.shearKtPer1000Ft != null && turbulence.position.altitudeFt != null
              ? `${Math.round(turbulence.model.shearKtPer1000Ft * 10) / 10} kt/1,000 ft shear near FL${Math.round(turbulence.position.altitudeFt / 100)}`
              : turbulence && turbulence.position.altitudeFt == null ? "No aircraft altitude, so upper-air wind is not checked"
              : "Upper-air wind and convection"}</small>
          </article>
        </div>
        <div className="forecast-actions">
          <button onClick={updateTurbulence} disabled={!liveFlight}>Refresh outlook</button>
          <a href="https://aviationweather.gov/wafs/" target="_blank" rel="noreferrer">Open official WAFS maps</a>
        </div>
        <p className="model-note">The coloured signal is a comfort-oriented synthesis, not a safety rating. Official WAFS turbulence uses EDR, but its data API requires authorised aviation credentials; this app does not invent an EDR value. The model tile is a transparent heuristic from real forecast wind shear and convective weather.</p>
      </section>

      <section className="grounding">
        <h2>If anxiety spikes</h2>
        <div className="grounding-grid">
          <p><strong>1</strong><span>Name it</span>“This is anxiety, not evidence.”</p>
          <p><strong>2</strong><span>Exhale</span>Gently out for six seconds.</p>
          <p><strong>3</strong><span>Release</span>Jaw, shoulders, hands and toes.</p>
          <p><strong>4</strong><span>Observe</span>The cabin and crew remain ordinary.</p>
        </div>
      </section>

      <aside className="safety">
        <strong>Reassurance aid—not a flight instrument or operational weather briefing.</strong> Readings and forecasts can be delayed, incomplete, wrong or unavailable and must not be used for navigation or safety decisions. “No reports” never means “no turbulence.” GPS and ADS-B speed are ground speed, not airspeed. Phone movement changes its attitude estimate. ADS-B flight-path angle is not true nose pitch; estimated bank assumes a coordinated turn. Follow crew instructions and secure the phone whenever asked. Phone sensors stay on this device; live mode sends the callsign and aircraft position to the site’s data lookups.
      </aside>
    </main>
  );
}
