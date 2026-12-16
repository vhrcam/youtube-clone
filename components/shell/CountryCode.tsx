"use client";

import { useSyncExternalStore } from "react";

const read = () => document.cookie.match(/(?:^|; )gl=([A-Z]{2})/)?.[1] ?? "US";

export const useLocationCode = () => useSyncExternalStore(() => () => {}, read, () => "US");

export default function CountryCode() {
  const code = useLocationCode();
  if (code === "US") return null;
  return <span className="absolute top-[14px] right-1.5 text-[10px] leading-none text-muted">{code}</span>;
}
