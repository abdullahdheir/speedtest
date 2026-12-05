"use client";

import { formatMbps } from "@/lib/speedtest";
import type { TestResult } from "@/lib/types";

const W = 600;
const H = 140;
const PAD = 8;

function line(values: number[], max: number) {
  if (values.length === 1) {
    const y = H - PAD - (values[0] / max) * (H - 2 * PAD);
    return `${PAD},${y} ${W - PAD},${y}`;
  }
  return values
    .map((v, i) => {
      const x = PAD + (i / (values.length - 1)) * (W - 2 * PAD);
      const y = H - PAD - (v / max) * (H - 2 * PAD);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

type Props = { results: TestResult[]; onClear: () => void };

export default function History({ results, onClear }: Props) {
  if (results.length === 0) {
    return (
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 text-sm text-zinc-400" data-testid="history">
        No tests yet. Results are saved in this browser only.
      </section>
    );
  }

  // Oldest → newest for the chart.
  const chrono = [...results].reverse();
  const max = Math.max(1, ...chrono.map((r) => Math.max(r.downloadMbps, r.uploadMbps))) * 1.1;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4" data-testid="history">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          History <span className="font-normal text-zinc-500">({results.length})</span>
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="rounded-full px-3 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
        >
          Clear
        </button>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="h-32 w-full" preserveAspectRatio="none" role="img" aria-label="Speed history chart">
        <polyline points={line(chrono.map((r) => r.downloadMbps), max)} fill="none" stroke="#22d3ee" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <polyline points={line(chrono.map((r) => r.uploadMbps), max)} fill="none" stroke="#a78bfa" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex gap-4 text-xs text-zinc-400">
        <span><span className="text-cyan-400">■</span> Download</span>
        <span><span className="text-violet-400">■</span> Upload</span>
      </div>

      <div className="mt-3 max-h-64 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-zinc-900 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="py-1 font-medium">Date</th>
              <th className="py-1 text-right font-medium">Down</th>
              <th className="py-1 text-right font-medium">Up</th>
              <th className="py-1 text-right font-medium">Ping</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {results.map((r) => (
              <tr key={r.timestamp} className="border-t border-zinc-800">
                <td className="py-1 font-sans text-zinc-400">{new Date(r.timestamp).toLocaleString()}</td>
                <td className="py-1 text-right">{formatMbps(r.downloadMbps)}</td>
                <td className="py-1 text-right">{formatMbps(r.uploadMbps)}</td>
                <td className="py-1 text-right">{r.pingMs.toFixed(0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
