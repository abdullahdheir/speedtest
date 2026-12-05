import { formatMbps } from "@/lib/speedtest";
import type { TestResult } from "@/lib/types";

type Props = { result: Partial<TestResult> };

function Tile({ label, value, unit, accent }: { label: string; value: string; unit: string; accent: string }) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4" data-testid={`result-${label.toLowerCase()}`}>
      <div className={`text-xs font-medium uppercase tracking-wide ${accent}`}>{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">
        {value}
        <span className="ml-1 text-sm font-normal text-zinc-400">{unit}</span>
      </div>
    </div>
  );
}

const dash = "–";

export default function ResultCards({ result }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tile
        label="Download"
        accent="text-cyan-400"
        unit="Mbps"
        value={result.downloadMbps === undefined ? dash : formatMbps(result.downloadMbps)}
      />
      <Tile
        label="Upload"
        accent="text-violet-400"
        unit="Mbps"
        value={result.uploadMbps === undefined ? dash : formatMbps(result.uploadMbps)}
      />
      <Tile
        label="Ping"
        accent="text-emerald-400"
        unit="ms"
        value={result.pingMs === undefined ? dash : result.pingMs.toFixed(0)}
      />
      <Tile
        label="Jitter"
        accent="text-amber-400"
        unit="ms"
        value={result.jitterMs === undefined ? dash : result.jitterMs.toFixed(1)}
      />
    </div>
  );
}
