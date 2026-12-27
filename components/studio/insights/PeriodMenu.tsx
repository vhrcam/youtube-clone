"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Period } from "@/lib/insightTypes";
import { PeriodPicker } from "./Pickers";

export default function PeriodMenu({ now, months, standard, lifetime }: { now: Period; months: string[]; standard: string; lifetime?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <PeriodPicker
      plain
      value={now.period}
      text={now.text}
      months={months}
      lifetime={lifetime}
      onChange={(period) => {
        const next = new URLSearchParams(params);
        if (period === standard) next.delete("period");
        else next.set("period", period);
        router.push(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
      }}
    />
  );
}
