import { formatMbps } from "@/lib/speedtest";

const MAX_MBPS = 1000;
const START_ANGLE = -135; // degrees from 12 o'clock
const SWEEP = 270;
const TICKS = [0, 1, 5, 10, 50, 100, 250, 500, 1000];

const CX = 150;
const CY = 150;
const R = 120;

/** Log-ish scale so 1–100 Mbps uses most of the dial. */
function fraction(mbps: number): number {
  const v = Math.min(Math.max(mbps, 0), MAX_MBPS);
  return Math.log10(1 + v) / Math.log10(1 + MAX_MBPS);
}

function point(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

function arc(fromDeg: number, toDeg: number, radius: number) {
  const a = point(fromDeg, radius);
  const b = point(toDeg, radius);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 ${large} 1 ${b.x} ${b.y}`;
}

type GaugeProps = {
  value: number;
  label: string;
  unit?: string;
  active: boolean;
};

export default function Gauge({ value, label, unit = "Mbps", active }: GaugeProps) {
  const f = fraction(value);
  const needleAngle = START_ANGLE + f * SWEEP;
  const end = START_ANGLE + SWEEP;

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 300 270" className="w-full" role="img" aria-label={`${label}: ${formatMbps(value)} ${unit}`}>
        <defs>
          <linearGradient id="gauge-fill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <path d={arc(START_ANGLE, end, R)} stroke="#27272a" strokeWidth="18" fill="none" strokeLinecap="round" />
        {f > 0.001 && (
          <path
            d={arc(START_ANGLE, needleAngle, R)}
            stroke="url(#gauge-fill)"
            strokeWidth="18"
            fill="none"
            strokeLinecap="round"
          />
        )}
        {TICKS.map((t) => {
          const angle = START_ANGLE + fraction(t) * SWEEP;
          const p = point(angle, R - 32);
          return (
            <text
              key={t}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-zinc-500 text-[11px]"
            >
              {t}
            </text>
          );
        })}
        <g
          style={{
            transform: `rotate(${needleAngle}deg)`,
            transformOrigin: `${CX}px ${CY}px`,
            transition: "transform 200ms linear",
          }}
        >
          <line x1={CX} y1={CY} x2={CX} y2={CY - R + 26} stroke={active ? "#f4f4f5" : "#52525b"} strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx={CX} cy={CY} r="8" className="fill-zinc-200" />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center">
        <div className="font-mono text-5xl font-semibold tabular-nums">{formatMbps(value)}</div>
        <div className="mt-1 text-sm text-zinc-400">
          {unit} · {label}
        </div>
      </div>
    </div>
  );
}
