"use client";

import { useState } from "react";
import { toast } from "@/components/Toast";
import { saveDownloadQuality } from "@/lib/actions/settings";
import type { DownloadQuality as Quality } from "@/lib/settings";

export default function DownloadQuality({ initial, options }: { initial: Quality; options: (readonly [Quality, string])[] }) {
  const [value, setValue] = useState(initial);
  return (
    <div role="radiogroup" aria-label="Download quality">
      {options.map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center gap-4 py-2 text-sm">
          <input
            type="radio"
            name="download_quality"
            checked={value === key}
            onChange={async () => {
              setValue(key);
              await saveDownloadQuality(key);
              toast("Preference saved");
            }}
            className="size-[18px] accent-blue"
          />
          {label}
        </label>
      ))}
    </div>
  );
}
