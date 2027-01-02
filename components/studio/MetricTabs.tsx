"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { type Compared, isMetric, metricHref, type ReportQuery } from "@/lib/insightTypes";
import { TrendMark } from "./dashboard/Card";
import { secondary } from "./styles";
import TrendChart, { type Published, type Unit } from "./TrendChart";

type Metric = { key: string; label: string; total: string; values: (number | null)[]; unit?: Unit } & Partial<Compared>;

export default function MetricTabs({ metrics, labels, tips, published, more }: { metrics: Metric[]; labels: string[]; tips?: string[]; published?: Published; more?: Partial<ReportQuery> }) {
  const [active, setActive] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === active) ?? metrics[0];
  const asked = [metric.key, metrics[0].key, more?.columns?.[0]].find(isMetric);
  return (
    <div>
      <div role="tablist" className="no-scrollbar grid auto-cols-[minmax(150px,1fr)] grid-flow-col overflow-x-auto rounded-t-2xl">
        {metrics.map((m) => (
          <button
            key={m.key}
            type="button"
            role="tab"
            aria-selected={m === metric}
            onClick={() => setActive(m.key)}
            className={`flex min-h-[110px] flex-col items-center border-l border-studio-border px-2 pt-4 pb-5 first:border-0 ${m === metric ? "" : "bg-chip hover:bg-chip-hover"}`}
          >
            <span className="flex min-h-[18px] items-center gap-1 text-xs font-medium text-muted">
              {m.label}
              {m.key === "revenue" && <Icon name="watchLater" size={18} className="text-text" />}
            </span>
            <span className="flex items-center gap-2 text-2xl leading-9 font-bold">
              {m.total}
              {m.tone && <TrendMark trend={m.tone} size={20} />}
            </span>
            {m.note && <span className="mt-1.5 text-xs text-muted italic">{m.note}</span>}
          </button>
        ))}
      </div>
      <div className="px-6 pt-10 pb-3">
        <TrendChart name={metric.label} values={metric.values} labels={labels} tips={tips} unit={metric.unit} cap={metric.unit === "%" ? 100 : undefined} published={published} />
      </div>
      {more && asked && (
        <Link href={metricHref(asked, more)} className={`${secondary} mx-6 mb-6`}>
          See more
        </Link>
      )}
    </div>
  );
}
