"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setPersonalizedAds } from "@/lib/actions/ads";
import { Row } from "./cards";

export default function AdsSwitch({ on: saved }: { on: boolean }) {
  const [on, setOn] = useOptimistic(saved);
  const [, start] = useTransition();
  const router = useRouter();
  return (
    <label className="block cursor-pointer hover:bg-[#f8fafd] dark:hover:bg-[#282a2c]">
      <input
        type="checkbox"
        role="switch"
        aria-label="Personalized ads"
        checked={on}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setOn(next);
            await setPersonalizedAds(next);
            router.refresh();
          });
        }}
        className="peer sr-only"
      />
      <Row
        icon="ads"
        title="My Ad Center"
        end={
          <span className={`relative h-8 w-[52px] shrink-0 rounded-full border-2 transition-colors ${on ? "border-[#0b57d0] bg-[#0b57d0] dark:border-[#a8c7fa] dark:bg-[#a8c7fa]" : "border-[#747775] bg-[#e1e3e1] dark:border-[#8e918f] dark:bg-[#444746]"}`}>
            <span className={`absolute top-1/2 -translate-y-1/2 rounded-full transition-all ${on ? "left-[22px] size-6 bg-white dark:bg-[#062e6f]" : "left-1.5 size-4 bg-[#747775] dark:bg-[#8e918f]"}`} />
          </span>
        }
      >
        Personalized ads on Google
      </Row>
    </label>
  );
}
