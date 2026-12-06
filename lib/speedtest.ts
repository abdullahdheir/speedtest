import type { TestResult } from "./types";

/** How long each throughput phase runs. */
const PHASE_MS = 10_000;
/** Sampling interval for the byte counter. */
const SAMPLE_MS = 200;
/** Share of each phase discarded as TCP ramp-up before averaging. */
const WARMUP_FRACTION = 0.2;
/** Window used for the live (gauge) speed. */
const LIVE_WINDOW_MS = 1_000;

const DOWNLOAD_STREAMS = 4;
const DOWNLOAD_REQUEST_BYTES = 25 * 1024 * 1024; // server caps at 25 MB
const UPLOAD_STREAMS = 3;
// Vercel rejects function request bodies over 4.5 MB; stay at 4 MB.
const UPLOAD_REQUEST_BYTES = 4_000_000;
const PING_COUNT = 10;
const PING_WARMUPS = 3;

export type ProgressCallback = (mbps: number) => void;

type Sample = { t: number; bytes: number };

const toMbps = (bytes: number, ms: number) => (ms > 0 ? (bytes * 8) / (ms / 1000) / 1e6 : 0);

function cacheBust() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function abortError() {
  return new DOMException("Test cancelled", "AbortError");
}

/**
 * Runs `worker` streams in parallel for PHASE_MS, sampling a shared byte
 * counter every SAMPLE_MS. Returns the average speed after the warm-up share.
 */
async function measureThroughput(
  streams: number,
  worker: (addBytes: (n: number) => void, signal: AbortSignal) => Promise<void>,
  onProgress: ProgressCallback,
  outer: AbortSignal,
): Promise<number> {
  if (outer.aborted) throw abortError();

  const controller = new AbortController();
  const stop = () => controller.abort();
  outer.addEventListener("abort", stop);

  let total = 0;
  const addBytes = (n: number) => {
    total += n;
  };
  const start = performance.now();
  const samples: Sample[] = [{ t: 0, bytes: 0 }];

  const timer = setInterval(() => {
    const t = performance.now() - start;
    samples.push({ t, bytes: total });
    const ref = [...samples].reverse().find((s) => t - s.t >= LIVE_WINDOW_MS) ?? samples[0];
    onProgress(toMbps(total - ref.bytes, t - ref.t));
  }, SAMPLE_MS);

  const deadline = setTimeout(stop, PHASE_MS);

  const workers = Array.from({ length: streams }, async () => {
    while (!controller.signal.aborted) {
      try {
        await worker(addBytes, controller.signal);
      } catch {
        if (controller.signal.aborted) return;
        // Transient network error: back off briefly, then retry.
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  });

  await Promise.all(workers);
  clearInterval(timer);
  clearTimeout(deadline);
  outer.removeEventListener("abort", stop);

  if (outer.aborted) throw abortError();

  const end = performance.now() - start;
  samples.push({ t: end, bytes: total });
  const cut = end * WARMUP_FRACTION;
  const from = samples.find((s) => s.t >= cut) ?? samples[0];
  return toMbps(total - from.bytes, end - from.t);
}

async function downloadWorker(addBytes: (n: number) => void, signal: AbortSignal) {
  const res = await fetch(`/api/download?bytes=${DOWNLOAD_REQUEST_BYTES}&r=${cacheBust()}`, {
    cache: "no-store",
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status}`);
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    addBytes(value.byteLength);
  }
}

let uploadPayload: Blob | null = null;

function getUploadPayload(): Blob {
  if (!uploadPayload) {
    // Random bytes so nothing along the way can compress the body.
    const bytes = new Uint8Array(UPLOAD_REQUEST_BYTES);
    for (let i = 0; i < bytes.length; i += 65_536) {
      crypto.getRandomValues(bytes.subarray(i, i + 65_536));
    }
    uploadPayload = new Blob([bytes], { type: "application/octet-stream" });
  }
  return uploadPayload;
}

function uploadWorker(addBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let reported = 0;
    const onAbort = () => xhr.abort();
    signal.addEventListener("abort", onAbort);
    const cleanup = () => signal.removeEventListener("abort", onAbort);

    xhr.upload.onprogress = (e) => {
      addBytes(e.loaded - reported);
      reported = e.loaded;
    };
    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload failed: ${xhr.status}`));
    };
    xhr.onerror = () => {
      cleanup();
      reject(new Error("Upload failed"));
    };
    xhr.onabort = () => {
      cleanup();
      resolve();
    };

    xhr.open("POST", `/api/upload?r=${cacheBust()}`);
    xhr.send(getUploadPayload());
  });
}

/** One ping may take at most this long before it counts as lost. */
const PING_TIMEOUT_MS = 5_000;
/** The whole ping phase (warm-ups included) stops collecting after this. */
const PING_PHASE_MS = 15_000;

/**
 * A signal that aborts when `outer` aborts or after `ms`, whichever is first.
 * Hand-rolled instead of AbortSignal.any/timeout for older Safari.
 */
function withTimeout(outer: AbortSignal, ms: number) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ms);
  outer.addEventListener("abort", abort);
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      outer.removeEventListener("abort", abort);
    },
  };
}

/**
 * Times up to PING_COUNT round trips after PING_WARMUPS warm-up requests.
 * The warm-ups absorb connection setup and serverless cold starts, which on
 * Vercel added seconds to the first few round trips.
 *
 * Each request is capped at PING_TIMEOUT_MS and the phase at PING_PHASE_MS:
 * on lossy connections a single request can go unanswered forever, which
 * used to stall the whole test. Lost pings are skipped; the result uses the
 * pings that did return, and the phase fails only if none did.
 */
export async function measurePing(signal: AbortSignal): Promise<{ pingMs: number; jitterMs: number }> {
  const deadline = performance.now() + PING_PHASE_MS;

  /** Round-trip time in ms, or null if the ping was lost or failed. */
  const once = async (): Promise<number | null> => {
    const budget = Math.min(PING_TIMEOUT_MS, deadline - performance.now());
    if (budget <= 0) return null;
    const timeout = withTimeout(signal, budget);
    const t0 = performance.now();
    try {
      const res = await fetch(`/api/ping?r=${cacheBust()}`, { cache: "no-store", signal: timeout.signal });
      return res.ok ? performance.now() - t0 : null;
    } catch {
      if (signal.aborted) throw abortError();
      return null;
    } finally {
      timeout.clear();
    }
  };

  for (let i = 0; i < PING_WARMUPS && performance.now() < deadline; i++) await once();
  const times: number[] = [];
  for (let i = 0; i < PING_COUNT && performance.now() < deadline; i++) {
    const t = await once();
    if (t !== null) times.push(t);
  }
  if (signal.aborted) throw abortError();
  if (times.length === 0) throw new Error("The test server did not answer. Check your connection and try again.");

  const sorted = [...times].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const pingMs = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  let diffs = 0;
  for (let i = 1; i < times.length; i++) diffs += Math.abs(times[i] - times[i - 1]);
  const jitterMs = times.length > 1 ? diffs / (times.length - 1) : 0;
  return { pingMs, jitterMs };
}

export const measureDownload = (onProgress: ProgressCallback, signal: AbortSignal) =>
  measureThroughput(DOWNLOAD_STREAMS, downloadWorker, onProgress, signal);

export const measureUpload = (onProgress: ProgressCallback, signal: AbortSignal) =>
  measureThroughput(UPLOAD_STREAMS, uploadWorker, onProgress, signal);

export type TestCallbacks = {
  onPhase: (phase: "ping" | "download" | "upload") => void;
  onProgress: ProgressCallback;
  onPartial: (partial: Partial<TestResult>) => void;
};

/** Full test: ping/jitter, then download, then upload. */
export async function runSpeedTest(cb: TestCallbacks, signal: AbortSignal): Promise<TestResult> {
  cb.onPhase("ping");
  const { pingMs, jitterMs } = await measurePing(signal);
  cb.onPartial({ pingMs, jitterMs });

  cb.onPhase("download");
  const downloadMbps = await measureDownload(cb.onProgress, signal);
  cb.onPartial({ downloadMbps });

  cb.onPhase("upload");
  const uploadMbps = await measureUpload(cb.onProgress, signal);
  cb.onPartial({ uploadMbps });

  return { timestamp: Date.now(), downloadMbps, uploadMbps, pingMs, jitterMs };
}

export function formatMbps(mbps: number): string {
  if (mbps >= 100) return mbps.toFixed(0);
  if (mbps >= 10) return mbps.toFixed(1);
  return mbps.toFixed(2);
}
