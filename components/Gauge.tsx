import type { ReactNode } from "react";
import { formatMbps } from "@/lib/speedtest";

const MAX_MBPS = 1000;
const START = -135; // degrees clockwise from 12 o'clock
const SWEEP = 270;
const TICKS = [0, 1, 5, 10, 50, 100, 250, 500, 1000];

// viewBox 320×278; the dial is centred at (CX, CY).
const VB_W = 320;
const VB_H = 278;
const CX = 160;
const CY = 160;
const R = 112;
const LABEL_R = R + 26;

export type GaugeTone = "idle" | "ping" | "download" | "upload";

const TONE_COLOR: Record<GaugeTone, string> = {
  idle: "var(--color-line-strong)",
  ping: "var(--color-ping)",
  download: "var(--color-download)",
  upload: "var(--color-upload)",
};

/** Log-ish scale so 1–100 Mbps uses most of the dial. */
function fraction(mbps: number): number {
  const v = Math.min(Math.max(mbps, 0), MAX_MBPS);
  return Math.log10(1 + v) / Math.log10(1 + MAX_MBPS);
}

function point(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

const a = point(START, R);
const b = point(START + SWEEP, R);
/** The full 270° track; the value arc reuses it with a dash. */
const TRACK = `M ${a.x} ${a.y} A ${R} ${R} 0 1 1 ${b.x} ${b.y}`;

type GaugeProps = {
  value: number;
  tone: GaugeTone;
  /** Accessible name, e.g. "Download speed". */
  label: string;
  /** Centre content: the readout or the GO button. */
  children: ReactNode;
};

export default function Gauge({ value, tone, label, children }: GaugeProps) {
  const f = fraction(value);
  const color = TONE_COLOR[tone];
  const showValue = tone !== "idle" && f > 0.002;

  return (
    <div className="relative mx-auto w-full max-w-[360px]">
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full overflow-visible"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={MAX_MBPS}
        aria-valuenow={Math.round(value)}
        aria-valuetext={`${formatMbps(value)} Mbps`}
      >
        {/* Track */}
        <path d={TRACK} stroke="var(--color-surface-2)" strokeWidth="16" fill="none" strokeLinecap="round" />
        <path d={TRACK} stroke="var(--color-line)" strokeWidth="16" fill="none" strokeLinecap="round" />

        {/* Value arc */}
        <path
          d={TRACK}
          pathLength={1}
          stroke={color}
          strokeWidth="16"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${f} 1`}
          style={{
            opacity: showValue ? 1 : 0,
            filter: `drop-shadow(0 0 8px ${color})`,
            transition: "stroke-dasharray 220ms linear, stroke 300ms ease, opacity 200ms ease",
          }}
        />

        {/* Scale labels sit outside the arc so nothing covers them */}
        {TICKS.map((t) => {
          const angle = START + fraction(t) * SWEEP;
          const p = point(angle, LABEL_R);
          const tick1 = point(angle, R - 14);
          const tick2 = point(angle, R - 20);
          const passed = showValue && value >= t;
          return (
            <g key={t}>
              <line
                x1={tick1.x}
                y1={tick1.y}
                x2={tick2.x}
                y2={tick2.y}
                stroke={passed ? color : "var(--color-line-strong)"}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text
                x={p.x}
                y={p.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={passed ? "var(--color-fg)" : "var(--color-muted)"}
                className="font-mono text-[12px] tabular-nums"
              >
                {t}
              </text>
            </g>
          );
        })}

        {/* Marker at the end of the value arc */}
        <g
          style={{
            transform: `rotate(${START + f * SWEEP}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            transition: "transform 220ms linear, opacity 200ms ease",
            opacity: showValue ? 1 : 0,
          }}
        >
          <circle cx={CX} cy={CY - R} r="11" fill="var(--color-bg)" stroke={color} strokeWidth="4" />
        </g>
      </svg>

      {/* Centre content, aligned with the dial centre (CY / VB_H) */}
      <div
        className="absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
        style={{ top: `${(CY / VB_H) * 100}%` }}
      >
        {children}
      </div>
    </div>
  );
}
