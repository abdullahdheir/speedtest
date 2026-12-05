"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Gauge, { type GaugeTone } from "./Gauge";
import History from "./History";
import InfoBar from "./InfoBar";
import ResultCards from "./ResultCards";
import ShareButton from "./ShareButton";
import { CheckIcon, RefreshIcon, StopIcon } from "./icons";
import { formatMbps, runSpeedTest } from "@/lib/speedtest";
import {
  addResult,
  clearHistory,
  getHistorySnapshot,
  getServerHistorySnapshot,
  parseHistory,
  subscribeHistory,
} from "@/lib/history";
import type { Phase, TestResult } from "@/lib/types";

/** Display-only: matches PHASE_MS in lib/speedtest.ts, used for the progress bars. */
const EXPECTED_PHASE_MS = 10_000;

type Step = "ping" | "download" | "upload";
const STEPS: { id: Step; label: string; color: string }[] = [
  { id: "ping", label: "Ping", color: "bg-ping" },
  { id: "download", label: "Download", color: "bg-download" },
  { id: "upload", label: "Upload", color: "bg-upload" },
];

const PHASE_LABEL: Record<Phase, string> = {
  idle: "Ready",
  ping: "Measuring latency",
  download: "Download",
  upload: "Upload",
  done: "Download",
  cancelled: "Ready",
  error: "Ready",
};

function stepState(step: Step, phase: Phase) {
  const order: Phase[] = ["ping", "download", "upload", "done"];
  const current = order.indexOf(phase);
  const index = order.indexOf(step);
  if (current === -1) return "todo";
  if (index < current) return "done";
  if (index === current) return "active";
  return "todo";
}

export default function SpeedTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [live, setLive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [partial, setPartial] = useState<Partial<TestResult>>({});
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const phaseStartRef = useRef(0);

  const rawHistory = useSyncExternalStore(subscribeHistory, getHistorySnapshot, getServerHistorySnapshot);
  const history = useMemo(() => parseHistory(rawHistory), [rawHistory]);

  const running = phase === "ping" || phase === "download" || phase === "upload";

  async function start() {
    const controller = new AbortController();
    controllerRef.current = controller;
    setPartial({});
    setResult(null);
    setError(null);
    setLive(0);
    setProgress(0);
    try {
      const final = await runSpeedTest(
        {
          onPhase: (p) => {
            phaseStartRef.current = performance.now();
            setPhase(p);
            setLive(0);
            setProgress(0);
          },
          onProgress: (mbps) => {
            setLive(mbps);
            setProgress(Math.min(1, (performance.now() - phaseStartRef.current) / EXPECTED_PHASE_MS));
          },
          onPartial: (p) => setPartial((prev) => ({ ...prev, ...p })),
        },
        controller.signal,
      );
      setResult(final);
      setLive(final.downloadMbps);
      setPhase("done");
      addResult(final);
    } catch (err) {
      if (controller.signal.aborted) {
        setPhase("cancelled");
      } else {
        setPhase("error");
        setError(err instanceof Error ? err.message : "Test failed");
      }
      setLive(0);
    } finally {
      controllerRef.current = null;
    }
  }

  function cancel() {
    controllerRef.current?.abort();
  }

  const tone: GaugeTone =
    phase === "download" || phase === "done" ? "download" : phase === "upload" ? "upload" : phase === "ping" ? "ping" : "idle";
  const showGo = phase === "idle" || phase === "cancelled" || phase === "error";
  const shown = result ?? partial;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* Test panel */}
      <section
        aria-label="Speed test"
        className="flex flex-col items-center gap-5 rounded-3xl border border-line bg-surface/80 p-5 shadow-2xl shadow-black/40 backdrop-blur sm:p-7"
      >
        <ol className="grid w-full grid-cols-3 gap-2" aria-label="Test progress">
          {STEPS.map((s) => {
            const state = stepState(s.id, phase);
            const fill =
              state === "done" ? 1 : state === "active" && s.id !== "ping" ? progress : 0;
            return (
              <li key={s.id} aria-current={state === "active" ? "step" : undefined} className="flex flex-col gap-1.5">
                <span
                  className={`flex items-center gap-1 text-xs font-medium ${
                    state === "todo" ? "text-muted" : "text-fg"
                  }`}
                >
                  {state === "done" && <CheckIcon className="text-ping" />}
                  {s.label}
                </span>
                <span className="relative h-1.5 overflow-hidden rounded-full bg-surface-2">
                  {state === "active" && s.id === "ping" ? (
                    <span className={`absolute inset-y-0 w-2/5 rounded-full ${s.color} animate-[indeterminate_1.1s_ease-in-out_infinite]`} />
                  ) : (
                    <span
                      className={`absolute inset-y-0 left-0 rounded-full ${s.color} transition-[width] duration-200 ease-linear`}
                      style={{ width: `${fill * 100}%` }}
                    />
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        <Gauge
          value={tone === "ping" ? 0 : live}
          tone={tone}
          label={phase === "upload" ? "Upload speed" : "Download speed"}
        >
          {showGo ? (
            <button
              type="button"
              onClick={start}
              aria-label="Start speed test"
              className="flex size-32 items-center justify-center rounded-full bg-linear-to-br from-accent to-accent-2 text-3xl font-bold tracking-wide text-bg transition-transform duration-200 ease-out-soft hover:scale-105 active:scale-95 motion-safe:animate-[go-glow_2.4s_ease-in-out_infinite] sm:size-36"
            >
              GO
            </button>
          ) : (
            <div className="flex flex-col items-center text-center">
              {phase === "ping" ? (
                <>
                  <span className="font-mono text-4xl font-semibold tabular-nums text-ping">
                    {shown.pingMs !== undefined ? shown.pingMs.toFixed(0) : "…"}
                  </span>
                  <span className="mt-1 text-sm text-muted">ms · latency</span>
                </>
              ) : (
                <>
                  <span className="font-mono text-5xl font-semibold tabular-nums sm:text-6xl">{formatMbps(live)}</span>
                  <span className="mt-1 text-sm text-muted">Mbps · {PHASE_LABEL[phase]}</span>
                </>
              )}
            </div>
          )}
        </Gauge>

        <div
          className={`${running || phase === "done" ? "flex" : "hidden"} min-h-12 flex-wrap items-center justify-center gap-3`}
        >
          {running && (
            <button
              type="button"
              onClick={cancel}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-line-strong px-6 text-sm font-semibold transition-colors duration-200 hover:bg-surface-2"
            >
              <StopIcon /> Cancel
            </button>
          )}
          {phase === "done" && (
            <>
              <button
                type="button"
                onClick={start}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-linear-to-br from-accent to-accent-2 px-6 text-sm font-semibold text-bg transition-transform duration-200 hover:scale-[1.03] active:scale-95"
              >
                <RefreshIcon /> Test again
              </button>
              {result && <ShareButton result={result} />}
            </>
          )}
        </div>

        <p className="min-h-5 text-sm text-muted" role="status">
          {phase === "cancelled" && "Test cancelled."}
          {phase === "error" && <span className="text-danger">Test failed: {error}</span>}
          {phase === "done" && "Done"}
        </p>
      </section>

      <div className="flex flex-col gap-5">
        <ResultCards result={shown} active={running ? phase : null} />
        <InfoBar />
      </div>

      <div className="lg:col-span-2">
        <History results={history} onClear={clearHistory} />
      </div>
    </div>
  );
}
