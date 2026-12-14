import type { Metadata } from "next";

export const metadata: Metadata = { title: "Coming soon" };

export default function StudioUnavailable() {
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <h1 className="text-2xl">This part of YouTube Studio isn&apos;t available</h1>
      <p className="mt-2 text-sm text-muted">Try Dashboard, Content, Analytics, Community or Customization.</p>
    </div>
  );
}
