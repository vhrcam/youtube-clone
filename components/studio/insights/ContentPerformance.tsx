"use client";

import { useState } from "react";
import { formatMoney } from "@/lib/supers";
import { Panel } from "../AnalyticsParts";
import { Table, VideoCell } from "./ContentCards";

export type Earner = { id: string; title: string; thumbnail: string; short: boolean; views: number; rpm: number; revenue: number };
export type Format = { type: string; label: string; revenue: number; rpm: number; top: Earner[] };

export function Earners({ rows, rpm = false }: { rows: Earner[]; rpm?: boolean }) {
  return rows.length ? (
    <Table
      name="Content"
      cell={(r) => <VideoCell {...r} tab="revenue" />}
      columns={[
        ["Views", (r) => r.views.toLocaleString("en-US")],
        ...(rpm ? ([["RPM", (r) => formatMoney(r.rpm)]] as [string, (r: Earner) => string][]) : []),
        ["Estimated revenue", (r) => formatMoney(r.revenue)],
      ]}
      rows={rows}
    />
  ) : (
    <p className="px-6 pt-6 pb-10 text-center text-sm text-muted">No revenue in this period</p>
  );
}

export default function ContentPerformance({ formats, more }: { formats: Format[]; more: string }) {
  const [type, setType] = useState(formats[0].type);
  const format = formats.find((f) => f.type === type) ?? formats[0];
  return (
    <Panel title="Content performance" more={more}>
      <div role="tablist" className="no-scrollbar mt-2 mb-2 grid auto-cols-[minmax(140px,1fr)] grid-flow-col overflow-x-auto border-y border-studio-border">
        {formats.map((f) => (
          <button
            key={f.type}
            type="button"
            role="tab"
            aria-selected={f === format}
            onClick={() => setType(f.type)}
            className={`flex flex-col items-center border-l border-studio-border px-2 pt-3 pb-4 first:border-0 ${f === format ? "" : "bg-chip hover:bg-chip-hover"}`}
          >
            <span className="text-xs font-medium text-muted">{f.label}</span>
            <span className="text-2xl leading-9 font-bold">{formatMoney(f.revenue)}</span>
            <span className="text-xs text-muted">{formatMoney(f.rpm)} RPM</span>
          </button>
        ))}
      </div>
      <Earners rows={format.top} rpm />
    </Panel>
  );
}
