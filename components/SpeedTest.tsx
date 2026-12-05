"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import Gauge from "./Gauge";
import History from "./History";
import InfoBar from "./InfoBar";
import ResultCards from "./ResultCards";
import ShareButton from "./ShareButton";
import { runSpeedTest } from "@/lib/speedtest";
import {
  addResult,
  clearHistory,
  getHistorySnapshot,
  getServerHistorySnapshot,
  parseHistory,
  subscribeHistory,
} from "@/lib/history";
import type { Phase, TestResult } from "@/lib/types";

const STEPS = ["ping", "download", "upload", "done"] as const;
const STEP_LABEL: Record<(typeof STEPS)[number], string> = {
  ping: "Ping",
  download: "Download",
  upload: "Upload",
  done: "Done",
};

export default function SpeedTest() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [live, setLive] = useState(0);
  const [partial, setPartial] = useState<Partial<TestResult>>({});
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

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
    try {
      const final = await runSpeedTest(
        {
          onPhase: (p) => {
            setPhase(p);
            setLive(0);
          },
          onProgress: setLive,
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

  const gaugeLabel =
    phase === "download" ? "Download" : phase === "upload" ? "Upload" : phase === "done" ? "Download" : "Ready";
  const activeStep = STEPS.indexOf(phase as (typeof STEPS)[number]);

  return (
    <div className="flex flex-col gap-6">
      <InfoBar />

      <section className="flex flex-col items-center gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/40 p-6">
        <ol className="flex flex-wrap justify-center gap-2 text-xs font-medium" aria-label="Test progress">
          {STEPS.map((step, i) => {
            const state = activeStep === -1 ? "todo" : i < activeStep ? "past" : i === activeStep ? "now" : "todo";
            return (
              <li
                key={step}
                aria-current={state === "now" ? "step" : undefined}
                className={`rounded-full px-3 py-1 ${
                  state === "now"
                    ? "bg-cyan-400 text-zinc-950"
                    : state === "past"
                      ? "bg-zinc-700 text-zinc-100"
                      : "bg-zinc-800 text-zinc-500"
                }`}
              >
                {STEP_LABEL[step]}
              </li>
            );
          })}
        </ol>

        <Gauge value={live} label={phase === "ping" ? "Measuring ping…" : gaugeLabel} active={running} />

        <div className="flex flex-wrap items-center justify-center gap-3">
          {running ? (
            <button
              type="button"
              onClick={cancel}
              className="h-14 rounded-full border border-zinc-600 px-8 text-base font-semibold hover:bg-zinc-800"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={start}
              className="h-20 w-20 rounded-full bg-linear-to-br from-cyan-400 to-violet-500 text-2xl font-bold text-zinc-950 shadow-lg shadow-cyan-500/20 transition-transform hover:scale-105 active:scale-95"
            >
              {phase === "idle" ? "GO" : "Again"}
            </button>
          )}
          {phase === "done" && result && <ShareButton result={result} />}
        </div>

        <p className="min-h-5 text-sm text-zinc-400" role="status">
          {phase === "cancelled" && "Test cancelled."}
          {phase === "error" && `Test failed: ${error}`}
          {phase === "done" && "Done"}
        </p>
      </section>

      <ResultCards result={result ?? partial} />

      <History results={history} onClear={clearHistory} />
    </div>
  );
}
