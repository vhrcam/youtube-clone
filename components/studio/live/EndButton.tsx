"use client";

import { useState } from "react";
import StudioDialog from "../StudioDialog";
import { danger, primary, secondary } from "../styles";

export default function EndButton({ onEnd }: { onEnd: () => Promise<unknown> }) {
  const [asking, setAsking] = useState(false);
  const [ending, setEnding] = useState(false);
  return (
    <>
      <button disabled={ending} onClick={() => setAsking(true)} className={danger}>
        {ending ? "Ending stream" : "End stream"}
      </button>
      {asking && (
        <StudioDialog
          title="End live stream?"
          width={440}
          onClose={() => setAsking(false)}
          actions={
            <>
              <button type="button" onClick={() => setAsking(false)} className={secondary}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAsking(false);
                  setEnding(true);
                  void onEnd().finally(() => setEnding(false));
                }}
                className={primary}
              >
                End
              </button>
            </>
          }
        >
          <p className="text-sm">Your stream will end for everyone who&apos;s watching. You can&apos;t start it again.</p>
        </StudioDialog>
      )}
    </>
  );
}
