"use client";

import { useState } from "react";

export default function AlsoWatched({ first, rest }: { first: React.ReactNode; rest: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="border-y border-divider py-4">
      <h2 className="mb-4 text-xl font-bold">People also watched</h2>
      <div className="space-y-4">
        {first}
        {open && rest}
      </div>
      {!open && rest && (
        <button onClick={() => setOpen(true)} className="mt-4 h-9 w-full rounded-full text-sm font-medium hover:bg-chip-hover">
          Show more
        </button>
      )}
    </section>
  );
}
