import type { Metadata } from "next";

export const metadata: Metadata = { title: "This page isn't available" };

export default function Unavailable() {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <div className="mb-6 flex size-[120px] items-center justify-center rounded-full bg-chip text-5xl text-muted">?</div>
      <h1 className="text-2xl leading-8">This page isn&apos;t available. Sorry about that.</h1>
      <p className="mt-2 text-base text-muted">Try searching for something else.</p>
    </div>
  );
}
