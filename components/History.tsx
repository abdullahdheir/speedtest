"use client";

import { useState } from "react";
import { TrashIcon } from "./icons";
import { formatMbps } from "@/lib/speedtest";
import type { TestResult } from "@/lib/types";

/** Rounds up to 1, 2 or 5 × 10ⁿ so axis labels stay readable. */
function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const n = value / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * exp;
}

const xPct = (i: number, n: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
const yPct = (v: number, max: number) => (1 - v / max) * 100;

function linePoints(values: number[], max: number) {
  return values.map((v, i) => `${xPct(i, values.length)},${yPct(v, max)}`).join(" ");
}

function formatDate(ts: number) {
  return new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

type Props = { results: TestResult[]; onClear: () => void };

export default function History({ results, onClear }: Props) {
  const [hover, setHover] = useState<number | null>(null);

  if (results.length === 0) {
    return (
      <section
        data-testid="history"
        aria-label="History"
        className="rounded-2xl border border-dashed border-line-strong bg-surface/50 p-6 text-center text-sm text-muted"
      >
        No tests yet. Your results are saved in this browser only.
      </section>
    );
  }

  // Oldest → newest for the chart.
  const chrono = [...results].reverse();
  const n = chrono.length;
  const max = niceMax(Math.max(...chrono.map((r) => Math.max(r.downloadMbps, r.uploadMbps))) * 1.05);
  const down = chrono.map((r) => r.downloadMbps);
  const up = chrono.map((r) => r.uploadMbps);
  const ticks = [max, max / 2, 0];
  const active = hover !== null ? chrono[hover] : null;

  return (
    <section data-testid="history" aria-label="History" className="rounded-2xl border border-line bg-surface/80 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">History</h2>
          <p className="text-xs text-muted">
            Last {n} {n === 1 ? "test" : "tests"} · stored in this browser
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-xs font-medium text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-fg"
        >
          <TrashIcon /> Clear
        </button>
      </div>

      <div className="flex gap-3">
        {/* Y axis */}
        <div className="relative h-44 w-12 shrink-0 text-right font-mono text-[11px] text-muted" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${yPct(t, max)}%` }}>
              {t >= 10 || t === 0 ? t.toFixed(0) : formatMbps(t)}
            </span>
          ))}
        </div>

        {/* Plot */}
        <div className="relative mx-2 h-44 flex-1" onMouseLeave={() => setHover(null)}>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden="true"
          >
            {ticks.map((t) => (
              <line
                key={t}
                x1="0"
                x2="100"
                y1={yPct(t, max)}
                y2={yPct(t, max)}
                stroke="var(--color-line)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {n > 1 && (
              <polygon points={`0,100 ${linePoints(down, max)} 100,100`} fill="var(--color-download)" fillOpacity="0.12" />
            )}
            {n > 1 && (
              <>
                <polyline
                  points={linePoints(down, max)}
                  fill="none"
                  stroke="var(--color-download)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points={linePoints(up, max)}
                  fill="none"
                  stroke="var(--color-upload)"
                  strokeWidth="2.5"
                  strokeDasharray="6 5"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
            {hover !== null && (
              <line
                x1={xPct(hover, n)}
                x2={xPct(hover, n)}
                y1="0"
                y2="100"
                stroke="var(--color-line-strong)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Points (HTML so they stay round under the stretched SVG) */}
          {chrono.map((r, i) => (
            <div key={r.timestamp} aria-hidden="true">
              <span
                className={`absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-download transition-transform ${hover === i ? "scale-150" : ""}`}
                style={{ left: `${xPct(i, n)}%`, top: `${yPct(r.downloadMbps, max)}%` }}
              />
              <span
                className={`absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-upload transition-transform ${hover === i ? "scale-150" : ""}`}
                style={{ left: `${xPct(i, n)}%`, top: `${yPct(r.uploadMbps, max)}%` }}
              />
            </div>
          ))}

          {/* Hit areas: hover, tap or keyboard focus shows the tooltip */}
          {chrono.map((r, i) => {
            // Each area reaches halfway to its neighbours, clamped to the plot.
            const half = n === 1 ? 50 : 50 / (n - 1);
            const left = Math.max(0, xPct(i, n) - half);
            const right = Math.min(100, xPct(i, n) + half);
            return (
              <button
                key={r.timestamp}
                type="button"
                className="absolute inset-y-0 rounded-md focus-visible:outline-offset-0"
                style={{ left: `${left}%`, width: `${right - left}%` }}
                aria-label={`${formatDate(r.timestamp)}: download ${formatMbps(r.downloadMbps)} Mbps, upload ${formatMbps(r.uploadMbps)} Mbps, ping ${r.pingMs.toFixed(0)} ms`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => setHover(i)}
              />
            );
          })}

          {active && hover !== null && (
            <div
              role="tooltip"
              className="pointer-events-none absolute top-1 z-10 w-max rounded-xl border border-line-strong bg-surface-2 px-3 py-2 text-xs shadow-xl shadow-black/50"
              style={{
                left: `${xPct(hover, n)}%`,
                transform: `translate(${xPct(hover, n) < 20 ? "0" : xPct(hover, n) > 80 ? "-100%" : "-50%"}, 0)`,
              }}
            >
              <div className="mb-1 text-muted">{formatDate(active.timestamp)}</div>
              <div className="flex gap-3 font-mono tabular-nums">
                <span className="text-download">↓ {formatMbps(active.downloadMbps)}</span>
                <span className="text-upload">↑ {formatMbps(active.uploadMbps)}</span>
                <span className="text-ping">{active.pingMs.toFixed(0)} ms</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 pl-[3.75rem] text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden="true"><line x1="0" y1="2" x2="18" y2="2" stroke="var(--color-download)" strokeWidth="2.5" /></svg>
          Download (Mbps)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="18" height="4" aria-hidden="true"><line x1="0" y1="2" x2="18" y2="2" stroke="var(--color-upload)" strokeWidth="2.5" strokeDasharray="4 3" /></svg>
          Upload (Mbps)
        </span>
      </div>

      <details className="group mt-4 border-t border-line pt-3">
        <summary className="cursor-pointer select-none text-xs font-medium text-muted hover:text-fg">Show as table</summary>
        <div className="mt-3 max-h-64 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface text-xs text-muted">
              <tr>
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 text-right font-medium">Down</th>
                <th className="py-1.5 text-right font-medium">Up</th>
                <th className="py-1.5 text-right font-medium">Ping</th>
                <th className="py-1.5 text-right font-medium">Jitter</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {results.map((r) => (
                <tr key={r.timestamp} className="border-t border-line">
                  <td className="py-1.5 font-sans text-muted">{formatDate(r.timestamp)}</td>
                  <td className="py-1.5 text-right text-download">{formatMbps(r.downloadMbps)}</td>
                  <td className="py-1.5 text-right text-upload">{formatMbps(r.uploadMbps)}</td>
                  <td className="py-1.5 text-right">{r.pingMs.toFixed(0)}</td>
                  <td className="py-1.5 text-right">{r.jitterMs.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
