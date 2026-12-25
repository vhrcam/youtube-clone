"use client";

import { useState } from "react";
import { formatDuration } from "@/lib/format";
import ReportChart from "./insights/ReportChart";

export type Unit = "%" | "time" | "$" | "hours";

const short = (v: number) => (v >= 10_000 ? `${Math.round(v / 1000)}K` : String(Math.round(v * 10) / 10));
const count = (v: number) => Math.round(v).toLocaleString("en-US");
const TICKS: Record<Unit, (v: number) => string> = { "%": (v) => `${Math.round(v * 10) / 10}%`, time: formatDuration, $: (v) => `$${v < 10 ? v.toFixed(2) : short(v)}`, hours: short };
const FULL: Record<Unit, (v: number) => string> = { "%": (v) => `${v.toFixed(1)}%`, time: formatDuration, $: (v) => `$${v.toFixed(2)}`, hours: (v) => v.toFixed(1) };

export default function TrendChart({ name, values, labels, tips, unit, cap }: { name: string; values: (number | null)[]; labels: string[]; tips?: string[]; unit?: Unit; cap?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <ReportChart
      lines={[{ key: name, label: name, slot: 1, values }]}
      labels={labels}
      tips={tips}
      kind="line"
      time={unit === "time"}
      cap={cap}
      format={unit ? FULL[unit] : count}
      tick={unit ? TICKS[unit] : short}
      hover={hover}
      onHover={setHover}
    />
  );
}
