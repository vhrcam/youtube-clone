"use client";

import { useState } from "react";
import { LineChart } from "./Charts";

type Metric = { key: string; label: string; total: string; change: number | null; values: number[] };

export default function MetricTabs({ metrics, labels }: { metrics: Metric[]; labels: string[] }) {
  const [active, setActive] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === active) ?? metrics[0];
  return (
    <div>
      <div className="flex border-b border-studio-border">
        {metrics.map((m) => (
          <button key={m.key} onClick={() => setActive(m.key)} className={`flex-1 border-b-2 px-4 py-4 text-left ${m.key === active ? "border-blue bg-studio-bg" : "border-transparent hover:bg-studio-bg"}`}>
            <span className="block text-[13px] text-muted">{m.label}</span>
            <span className="mt-1 block text-[28px] leading-tight">{m.total}</span>
            {m.change != null && (
              <span className={`text-xs ${m.change >= 0 ? "text-[#2ba640]" : "text-[#cc0000]"}`}>
                {m.change >= 0 ? "↑" : "↓"} {Math.abs(Math.round(m.change * 100))}% {m.change >= 0 ? "more" : "less"} than previous 28 days
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="px-4 pt-6 pb-2">
        <LineChart values={metric.values} labels={labels} />
      </div>
    </div>
  );
}
