"use client";

import { useState } from "react";
import { danger, secondary } from "../styles";

export default function EndButton({ onEnd }: { onEnd: () => Promise<unknown> }) {
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState(false);
  return (
    <>
      <button disabled={ending} onClick={() => setAsking(true)} className={danger}>
        {ending ? "Ending stream" : "End stream"}
      </button>
      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <div role="dialog" aria-label="End stream" className="w-[400px] max-w-full rounded-2xl bg-studio-card p-6 shadow-2xl">
            <h2 className="text-xl font-medium">End live stream?</h2>
            <p className="mt-3 text-[15px] text-muted">Your stream will end for everyone who&apos;s watching. You can&apos;t start it again.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setAsking(false)} className={secondary}>
                Cancel
              </button>
              <button
                onClick={() => {
                  setAsking(false);
                  setEnding(true);
                  void onEnd().finally(() => setEnding(false));
                }}
                className={`${secondary} text-[#cc0000] dark:text-[#ff4e45]`}
              >
                End
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
