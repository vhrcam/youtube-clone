"use client";

import { useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import type { MemberStats } from "@/lib/memberships";
import { addMonths } from "@/lib/premium";
import { formatMoney } from "@/lib/supers";
import ReportChart, { type Line, seriesColor } from "../insights/ReportChart";
import Select from "../Select";
import { card } from "../styles";

const RANGES = [[28, "Last 28 days"], [90, "Last 90 days"], [365, "Last 365 days"]] as const;
const count = (n: number) => n.toLocaleString("en-US");
const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const versus = ([now, before]: [number, number], show = count) =>
  now === before ? "Same as the previous billing period" : `${show(Math.abs(now - before))} ${now > before ? "more" : "less"} than the previous billing period`;

function Figure({ label, values, show = count }: { label: string; values: [number, number]; show?: (n: number) => string }) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-sm">{label}</span>
        <span className="text-2xl leading-9 font-bold">{show(values[0])}</span>
      </span>
      <span className="block text-xs text-muted italic">{versus(values, show)}</span>
    </>
  );
}

function Cancellations({ values, reasons }: { values: [number, number]; reasons: MemberStats["reasons"] }) {
  const tip = useRef<HTMLDivElement>(null);
  const answers = reasons.reduce((n, r) => n + r.count, 0);
  return (
    <div onMouseLeave={() => tip.current?.hidePopover()}>
      <button type="button" popoverTarget="member-feedback" onMouseEnter={() => tip.current?.showPopover()} style={{ anchorName: "--member-feedback" }} className="-mx-3 block w-[calc(100%+24px)] rounded-lg px-3 py-2 text-left hover:bg-hover">
        <Figure label="Cancellations" values={values} />
      </button>
      <div
        ref={tip}
        id="member-feedback"
        popover="auto"
        style={{ positionAnchor: "--member-feedback", positionArea: "bottom span-left", positionTryFallbacks: "flip-block" }}
        className="m-0 w-[min(340px,calc(100vw-32px))] rounded-lg bg-menu p-4 text-sm text-text shadow-[0_4px_32px_0_rgba(0,0,0,0.2)]"
      >
        <p className="font-medium">Cancellation feedback</p>
        {answers ? (
          reasons.map((r) => (
            <div key={r.reason} className="mt-3">
              <p className="flex justify-between gap-4">
                <span>{r.reason}</span>
                <span>{`${count(r.count)} (${Math.round((r.count / answers) * 100)}%)`}</span>
              </p>
              <div className="mt-1 h-1.5 rounded-full bg-chip">
                <div className="h-full rounded-full bg-[var(--viz-main)]" style={{ width: `${(r.count / answers) * 100}%` }} />
              </div>
            </div>
          ))
        ) : (
          <p className="mt-2 text-muted">No one gave a reason in the last billing period.</p>
        )}
      </div>
    </div>
  );
}

export default function Stats({ stats, levels, total, active, now }: { stats: MemberStats; levels: { id: string; name: string }[]; total: number; active: number; now: number }) {
  const [kind, setKind] = useState<"total" | "active">("total");
  const [range, setRange] = useState<number>(90);
  const [hover, setHover] = useState<number | null>(null);
  const days = stats.days.slice(-range);
  const lines: Line[] = levels.map((l, i) => ({ key: l.id, label: l.name, slot: i + 1, values: stats.levels[l.id]?.[kind].slice(-range) ?? days.map(() => 0) }));
  const period = `Last billing period • ${day(addMonths(now, -1))} – ${day(now)}`;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
      <section className={`${card} min-w-0 overflow-hidden`}>
        <div role="tablist" aria-label="Members" className="grid grid-cols-2">
          {([["total", "Total members", total, "Everyone with access to perks"], ["active", "Active members", active, "Members who haven't canceled"]] as const).map(([key, label, value, note]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={kind === key}
              onClick={() => setKind(key)}
              className={`flex flex-col items-center border-l border-studio-border px-2 pt-4 pb-5 first:border-0 ${kind === key ? "" : "bg-chip hover:bg-chip-hover"}`}
            >
              <span className="text-xs font-medium text-muted">{label}</span>
              <span className="text-2xl leading-9 font-bold">{count(value)}</span>
              <span className="mt-1 text-xs text-muted">{note}</span>
            </button>
          ))}
        </div>
        <div className="px-6 pt-5 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Members by level</h2>
            <Select name="Time period" value={range} options={RANGES} onChange={setRange} className="w-44" />
          </div>
          <ul className="mt-3 mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {lines.map((l) => (
              <li key={l.key} className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded-full" style={{ background: seriesColor(l.slot) }} />
                {l.label}
              </li>
            ))}
          </ul>
          <ReportChart lines={lines} labels={days.map(day)} tips={days.map(formatDate)} kind="line" height={160} axis="right" whole format={count} hover={hover} onHover={setHover} />
        </div>
      </section>
      <div className="flex flex-col gap-6">
        <section className={`${card} px-6 py-5`}>
          <h2 className="text-lg font-bold">Revenue</h2>
          <p className="mb-2 text-xs text-muted">{period}</p>
          <Figure label="Memberships and gifts" values={stats.revenue} show={formatMoney} />
        </section>
        <section className={`${card} px-6 py-5`}>
          <h2 className="text-lg font-bold">Sign-ups and cancellations</h2>
          <p className="mb-2 text-xs text-muted">{period}</p>
          <Figure label="Sign-ups" values={stats.joined} />
          <div className="mt-2">
            <Cancellations values={stats.canceled} reasons={stats.reasons} />
          </div>
        </section>
      </div>
    </div>
  );
}
