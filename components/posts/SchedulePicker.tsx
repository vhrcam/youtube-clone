"use client";

import { useState } from "react";
import { type ZonedTime, zoneOptions } from "@/lib/zones";

const FIELD = "h-10 rounded-lg border border-divider bg-transparent px-3 text-sm outline-none focus:border-text";

export default function SchedulePicker({ value, onChange }: { value: ZonedTime; onChange: (value: ZonedTime) => void }) {
  const [zones] = useState(() => zoneOptions(Date.now()));
  return (
    <div className="flex flex-wrap gap-2">
      <input type="date" aria-label="Date" value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} className={FIELD} />
      <input type="time" aria-label="Time" value={value.time} onChange={(e) => onChange({ ...value, time: e.target.value })} className={FIELD} />
      <select aria-label="Time zone" value={value.zone} onChange={(e) => onChange({ ...value, zone: e.target.value })} className={`max-w-[260px] min-w-0 ${FIELD}`}>
        {zones.map((z) => (
          <option key={z.zone} value={z.zone} className="bg-menu">
            {z.label}
          </option>
        ))}
      </select>
    </div>
  );
}
