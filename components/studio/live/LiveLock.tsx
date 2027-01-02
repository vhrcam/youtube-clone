"use client";

import { Icon } from "@/components/icons";
import { needs, unlocks } from "@/lib/featureTypes";
import { useLevel, useRole } from "../Access";
import { openStudioSettings } from "../events";
import { primary } from "../styles";

export default function LiveLock({ children }: { children: React.ReactNode }) {
  const role = useRole();
  if (unlocks(useLevel(), "live") || !role) return children;
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <Icon name="goLive" size={96} className="text-muted" />
      <h1 className="mt-6 text-2xl">{needs("live")}</h1>
      <p className="mt-2 text-sm text-muted">Live streaming is part of intermediate features.</p>
      <button type="button" onClick={() => openStudioSettings("intermediate")} className={`${primary} mt-6`}>
        Get started
      </button>
    </div>
  );
}
