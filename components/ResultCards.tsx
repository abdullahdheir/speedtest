import type { ComponentType, SVGProps } from "react";
import { ArrowDownIcon, ArrowUpIcon, PulseIcon, WaveIcon } from "./icons";
import { formatMbps } from "@/lib/speedtest";
import type { Phase, TestResult } from "@/lib/types";

type TileProps = {
  label: string;
  value: string;
  unit: string;
  text: string;
  ring: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  active: boolean;
};

function Tile({ label, value, unit, text, ring, Icon, active }: TileProps) {
  return (
    <div
      data-testid={`result-${label.toLowerCase()}`}
      className={`rounded-2xl border bg-surface/80 p-4 transition-colors duration-300 ${
        active ? `${ring} bg-surface-2` : "border-line"
      }`}
    >
      <div className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${text}`}>
        <Icon className="size-4" />
        {label}
      </div>
      <div className="mt-2 font-mono text-3xl font-semibold tabular-nums">
        {value}
        <span className="ml-1.5 text-sm font-normal text-muted">{unit}</span>
      </div>
    </div>
  );
}

const dash = "–";

type Props = { result: Partial<TestResult>; active: Phase | null };

export default function ResultCards({ result, active }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Tile
        label="Download"
        text="text-download"
        ring="border-download/60"
        Icon={ArrowDownIcon}
        active={active === "download"}
        unit="Mbps"
        value={result.downloadMbps === undefined ? dash : formatMbps(result.downloadMbps)}
      />
      <Tile
        label="Upload"
        text="text-upload"
        ring="border-upload/60"
        Icon={ArrowUpIcon}
        active={active === "upload"}
        unit="Mbps"
        value={result.uploadMbps === undefined ? dash : formatMbps(result.uploadMbps)}
      />
      <Tile
        label="Ping"
        text="text-ping"
        ring="border-ping/60"
        Icon={PulseIcon}
        active={active === "ping"}
        unit="ms"
        value={result.pingMs === undefined ? dash : result.pingMs.toFixed(0)}
      />
      <Tile
        label="Jitter"
        text="text-jitter"
        ring="border-jitter/60"
        Icon={WaveIcon}
        active={active === "ping"}
        unit="ms"
        value={result.jitterMs === undefined ? dash : result.jitterMs.toFixed(1)}
      />
    </div>
  );
}
