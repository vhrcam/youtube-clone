"use client";

import { useState } from "react";
import { LineChart, type Unit } from "./Charts";

type Metric = { key: string; label: string; total: string; change: number | null; values: number[]; unit?: Unit };

export default function MetricTabs({ metrics, labels }: { metrics: Metric[]; labels: string[] }) {
  const [active, setActive] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === active) ?? metrics[0];
  return (
    <div>
      <div className="no-scrollbar grid auto-cols-[minmax(124px,1fr)] grid-flow-col grid-rows-[1fr_auto_auto] overflow-x-auto border-b border-studio-border">
        {metrics.map((m) => (
          <button key={m.key} onClick={() => setActive(m.key)} className={`row-span-3 grid grid-rows-subgrid border-b-2 px-4 py-4 text-left ${m.key === active ? "border-blue bg-studio-bg" : "border-transparent hover:bg-studio-bg"}`}>
            <span className="text-[13px] text-muted">{m.label}</span>
            <span className="mt-1 text-[28px] leading-tight">{m.total}</span>
            {m.change != null && (
              <span className={`text-xs ${m.change >= 0 ? "text-[#2ba640]" : "text-[#cc0000]"}`}>
                {m.change >= 0 ? "↑" : "↓"} {Math.abs(Math.round(m.change * 100))}% {m.change >= 0 ? "more" : "less"} than previous 28 days
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="px-4 pt-6 pb-2">
        <LineChart values={metric.values} labels={labels} unit={metric.unit} />
      </div>
    </div>
  );
}
