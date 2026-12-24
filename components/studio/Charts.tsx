import { formatDuration } from "@/lib/format";

export type Unit = "%" | "time";

const W = 640;
const H = 200;

function nice(max: number) {
  if (max <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => max / s <= 4) ?? pow * 10;
  return Math.ceil(max / step) * step;
}

const shortNumber = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(Math.round(n * 10) / 10));

export function LineChart({ values, labels, percent = false, unit }: { values: number[]; labels: string[]; percent?: boolean; unit?: Unit }) {
  const max = percent ? 1 : nice(Math.max(...values, 0));
  const x = (i: number) => (values.length < 2 ? W / 2 : (i / (values.length - 1)) * W);
  const y = (v: number) => H - (Math.min(v, max) / max) * H;
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const shown = [...new Set([0, Math.floor((labels.length - 1) / 2), labels.length - 1])];
  return (
    <div>
      <svg viewBox={`-2 -6 ${W + 56} ${H + 30}`} className="w-full" role="img" aria-label="Chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={0} x2={W} y1={y(t)} y2={y(t)} className="stroke-studio-border" strokeWidth={1} />
            <text x={W + 8} y={y(t) + 4} className="fill-muted text-[11px]">
              {percent ? `${Math.round(t * 100)}%` : unit === "time" ? formatDuration(t) : `${shortNumber(t)}${unit ?? ""}`}
            </text>
          </g>
        ))}
        <path d={`${line} L${x(values.length - 1)},${H} L${x(0)},${H} Z`} className="fill-[#3ea6ff]/15" />
        <path d={line} fill="none" stroke="#3ea6ff" strokeWidth={2.5} strokeLinejoin="round" />
        {shown.map((i) => (
          <text key={i} x={x(i)} y={H + 22} textAnchor={i === 0 ? "start" : i === labels.length - 1 ? "end" : "middle"} className="fill-muted text-[11px]">
            {labels[i]}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function BarChart({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 120 / values.length;
  return (
    <svg viewBox="0 0 120 40" className="h-16 w-full" preserveAspectRatio="none" role="img" aria-label="Views, last 48 hours">
      {values.map((v, i) => (
        <rect key={i} x={i * w + 0.2} y={40 - (v / max) * 40} width={Math.max(0.3, w - 0.4)} height={(v / max) * 40} fill="#3ea6ff" />
      ))}
    </svg>
  );
}
