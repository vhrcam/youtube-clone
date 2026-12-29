"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

export default function useSort<K extends string>(first: K) {
  const [{ by, up }, setSort] = useState<{ by: K; up: boolean }>({ by: first, up: false });
  const heading = (key: K, label: string) => (
    <button type="button" onClick={() => setSort({ by: key, up: by === key && !up })} className={`inline-flex items-center gap-1 font-medium ${by === key ? "text-text" : "hover:text-text"}`}>
      {label}
      {by === key && <Icon name="arrowDown" size={16} className={up ? "rotate-180" : ""} />}
    </button>
  );
  return { by, sign: up ? -1 : 1, heading };
}
