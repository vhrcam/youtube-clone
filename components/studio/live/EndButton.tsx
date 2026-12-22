"use client";

import { useState } from "react";

export default function EndButton({ onEnd }: { onEnd: () => Promise<unknown> }) {
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState(false);
  return (
    <>
      <button disabled={ending} onClick={() => setAsking(true)} className="h-9 rounded-sm bg-[#cc0000] px-4 text-sm font-medium text-white uppercase disabled:opacity-60">
        {ending ? "Ending stream" : "End stream"}
      </button>
      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <div role="dialog" aria-label="End stream" className="w-[400px] max-w-full rounded-xl bg-studio-card p-6 shadow-2xl">
            <h2 className="text-xl font-medium">End live stream?</h2>
            <p className="mt-3 text-[15px] text-muted">Your stream will end for everyone who&apos;s watching. You can&apos;t start it again.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setAsking(false)} className="h-9 rounded-sm px-4 text-sm font-medium uppercase hover:bg-hover">
                Cancel
              </button>
              <button
                onClick={() => {
                  setAsking(false);
                  setEnding(true);
                  void onEnd().finally(() => setEnding(false));
                }}
                className="h-9 rounded-sm px-4 text-sm font-medium text-[#cc0000] uppercase hover:bg-hover dark:text-[#ff4e45]"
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
