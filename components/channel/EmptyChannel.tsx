import Link from "next/link";
import { Icon } from "@/components/icons";

export default function EmptyChannel({ own }: { own: boolean }) {
  return own ? (
    <div className="flex flex-col items-center py-20 text-center">
      <div className="flex size-[120px] items-center justify-center rounded-full bg-chip text-muted">
        <Icon name="upload" size={56} />
      </div>
      <h2 className="mt-6 text-xl font-bold">Create content on any device</h2>
      <p className="mt-2 max-w-[400px] text-sm text-muted">Upload and record at home or on the go. Everything you make public will appear here.</p>
      <Link href="/studio/content?upload=1" className="mt-6 flex h-9 items-center rounded-full bg-cta px-4 text-sm font-medium text-cta-text">
        Create
      </Link>
    </div>
  ) : (
    <p className="py-20 text-center text-base text-muted">This channel doesn&apos;t have any content</p>
  );
}
