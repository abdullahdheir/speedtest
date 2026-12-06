import type { MeasurementConfig } from "@cloudflare/speedtest";
import type { TestResult } from "./types";

/**
 * Speed test engine: a thin wrapper around Cloudflare's open-source
 * `@cloudflare/speedtest` package, which measures against the nearest
 * Cloudflare data centre (speed.cloudflare.com/__down and /__up).
 *
 * Sequence: unloaded latency, then download, then upload. Each direction
 * ramps up through growing request sizes and stops ramping once a request
 * takes ≥ 1 s (`bandwidthFinishRequestDuration`); the reported bandwidth is
 * the 90th percentile of the per-request samples. The sets below are sized
 * so a ~1 Mbps line still finishes each direction in about 10 s: the set that
 * first crosses 1 s per request has few requests.
 */
const MEASUREMENTS: MeasurementConfig[] = [
  { type: "latency", numPackets: 20 },
  { type: "download", bytes: 1e5, count: 5 },
  { type: "download", bytes: 2.5e5, count: 3 },
  { type: "download", bytes: 1e6, count: 4 },
  { type: "download", bytes: 1e7, count: 4 },
  { type: "download", bytes: 2.5e7, count: 3 },
  { type: "download", bytes: 1e8, count: 2 },
  { type: "download", bytes: 2.5e8, count: 2 },
  { type: "upload", bytes: 1e5, count: 5 },
  { type: "upload", bytes: 2.5e5, count: 3 },
  { type: "upload", bytes: 1e6, count: 4 },
  { type: "upload", bytes: 1e7, count: 3 },
  { type: "upload", bytes: 2.5e7, count: 2 },
  { type: "upload", bytes: 5e7, count: 2 },
];

/** A request taking longer than this is aborted and skipped, so a lost request can't stall the test. */
const ABORT_REQUEST_MS = 20_000;
/** The whole test ends with what it has after this long. */
const ABORT_TEST_MS = 90_000;

const PLANNED = {
  download: MEASUREMENTS.filter((m) => m.type === "download").reduce((n, m) => n + ("count" in m ? m.count : 0), 0),
  upload: MEASUREMENTS.filter((m) => m.type === "upload").reduce((n, m) => n + ("count" in m ? m.count : 0), 0),
};

/** `mbps` is the latest sample; `fraction` (0–1) is how far through the planned requests the phase is. */
export type ProgressCallback = (mbps: number, fraction: number) => void;

export type TestCallbacks = {
  onPhase: (phase: "ping" | "download" | "upload") => void;
  onProgress: ProgressCallback;
  onPartial: (partial: Partial<TestResult>) => void;
};

function abortError() {
  return new DOMException("Test cancelled", "AbortError");
}

const toMbps = (bps: number | undefined) => (bps ?? 0) / 1e6;

/** Full test: latency/jitter, then download, then upload. */
export async function runSpeedTest(cb: TestCallbacks, signal: AbortSignal): Promise<TestResult> {
  if (signal.aborted) throw abortError();
  // Browser-only module: load it on demand, never during server rendering.
  const { default: SpeedTest } = await import("@cloudflare/speedtest");

  const engine = new SpeedTest({
    autoStart: false,
    measurements: MEASUREMENTS,
    // Don't send each visitor's results to Cloudflare's results endpoint.
    logAimApiUrl: null,
    // Extra latency probes during transfers compete for bandwidth on slow lines.
    measureDownloadLoadedLatency: false,
    measureUploadLoadedLatency: false,
    abortRequestDuration: ABORT_REQUEST_MS,
    abortTestDuration: ABORT_TEST_MS,
  });

  return new Promise<TestResult>((resolve, reject) => {
    let phase: "ping" | "download" | "upload" | null = null;
    let lastError: string | null = null;

    const onAbort = () => {
      engine.pause();
      reject(abortError());
    };
    signal.addEventListener("abort", onAbort, { once: true });

    const reportPing = () => {
      const r = engine.results;
      const pingMs = r.getUnloadedLatency();
      if (pingMs !== undefined) cb.onPartial({ pingMs, jitterMs: r.getUnloadedJitter() ?? 0 });
    };

    engine.onPhaseChange = ({ measurement }) => {
      const next =
        measurement.type === "latency"
          ? "ping"
          : measurement.type === "download"
            ? "download"
            : measurement.type === "upload"
              ? "upload"
              : null;
      if (!next || next === phase) return;
      if (phase === "ping") reportPing();
      if (phase === "download") cb.onPartial({ downloadMbps: toMbps(engine.results.getDownloadBandwidth()) });
      phase = next;
      cb.onPhase(next);
    };

    engine.onResultsChange = ({ type }) => {
      const r = engine.results;
      if (type === "latency") reportPing();
      if (type === "download" || type === "upload") {
        const points = type === "download" ? r.getDownloadBandwidthPoints() : r.getUploadBandwidthPoints();
        const last = points?.at(-1);
        cb.onProgress(toMbps(last?.bps), Math.min(1, (points?.length ?? 0) / PLANNED[type]));
      }
    };

    engine.onError = (message) => {
      // Most errors don't stop the engine; keep the last one for a failed result.
      lastError = message;
    };

    engine.onFinish = (results) => {
      signal.removeEventListener("abort", onAbort);
      const s = results.getSummary();
      if (s.download === undefined || s.upload === undefined || s.latency === undefined) {
        reject(
          new Error(
            lastError
              ? `Could not complete the test (${lastError}).`
              : "Could not complete the test on this connection. Try again.",
          ),
        );
        return;
      }
      resolve({
        timestamp: Date.now(),
        downloadMbps: toMbps(s.download),
        uploadMbps: toMbps(s.upload),
        pingMs: s.latency,
        jitterMs: s.jitter ?? 0,
      });
    };

    engine.play();
  });
}

/** Looks up which Cloudflare data centre will serve the test (e.g. "ZDM"), or null. */
export async function getTestServer(signal: AbortSignal): Promise<string | null> {
  try {
    // Browsers don't receive the cf-meta-colo header (curl does), so read the
    // edge trace instead: plain text with a "colo=XXX" line, CORS-readable.
    const res = await fetch("https://speed.cloudflare.com/cdn-cgi/trace", { cache: "no-store", signal });
    if (!res.ok) return null;
    return /^colo=(\w+)$/m.exec(await res.text())?.[1] ?? null;
  } catch {
    return null;
  }
}

export function formatMbps(mbps: number): string {
  if (mbps >= 100) return mbps.toFixed(0);
  if (mbps >= 10) return mbps.toFixed(1);
  return mbps.toFixed(2);
}
