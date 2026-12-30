"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { openReport } from "@/components/shell/ReportDialog";
import { toast } from "@/components/Toast";
import { useEscape } from "@/components/useEscape";
import { contactEmail } from "@/lib/actions/channel";
import { leave } from "@/lib/leave";

export type About = {
  id: string;
  name: string;
  handle: string;
  description: string;
  links: { title: string; url: string }[];
  subscribers: string;
  videos: string;
  views: string;
  joined: string;
  country: string | null;
  email: boolean;
  signedIn: boolean;
};

const host = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function Row({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-6 py-2 text-sm">
      <Icon name={icon} className="shrink-0" />
      <span className="min-w-0">{children}</span>
    </div>
  );
}

function Email({ about }: { about: About }) {
  const pathname = usePathname();
  const [email, setEmail] = useState<string | null>(null);
  if (email)
    return (
      <a href={`mailto:${email}`} className="break-all text-blue">
        {email}
      </a>
    );
  return about.signedIn ? (
    <button type="button" onClick={async () => setEmail(await contactEmail(about.id))} className="flex h-9 items-center rounded-full bg-chip px-4 text-sm font-medium hover:bg-chip-hover">
      View email address
    </button>
  ) : (
    <>
      <Link href={`/signin?next=${encodeURIComponent(pathname)}`} className="text-blue">
        Sign in
      </Link>{" "}
      to see email address
    </>
  );
}

export default function AboutDialog({ about, children, className = "" }: { about: About; children: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  useEscape(() => setOpen(false), open);
  const url = `${typeof location === "undefined" ? "" : location.origin}/@${about.handle}`;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-[2200] flex items-center justify-center bg-scrim p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="About" className="max-h-[calc(100vh-48px)] w-[592px] max-w-full overflow-y-auto rounded-xl bg-menu" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between bg-menu px-6 pt-4 pb-2">
              <h2 className="text-xl leading-7 font-bold">About</h2>
              <button aria-label="Close" onClick={() => setOpen(false)} className="-mr-2 flex size-10 items-center justify-center rounded-full hover:bg-hover">
                <Icon name="close" />
              </button>
            </div>
            <div className="px-6 pb-6">
              {about.description && <p translate="no" className="text-sm leading-5 whitespace-pre-wrap">{about.description}</p>}
              {about.links.length > 0 && (
                <>
                  <h3 className="mt-6 mb-2 text-xl leading-7 font-bold">Links</h3>
                  {about.links.map((l) => (
                    <a key={l.url} href={leave(l.url, "channel_description")} target="_blank" rel="nofollow" className="flex items-center gap-4 py-2">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded bg-chip">
                        <Icon name="link" size={16} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{l.title}</span>
                        <span className="block truncate text-sm text-blue">{host(l.url)}</span>
                      </span>
                    </a>
                  ))}
                </>
              )}
              <h3 className="mt-6 mb-2 text-xl leading-7 font-bold">Channel details</h3>
              {about.email && (
                <Row icon="mail">
                  <Email about={about} />
                </Row>
              )}
              <Row icon="globe">
                <span translate="no" className="text-blue">www.youtube.com/@{about.handle}</span>
              </Row>
              <Row icon="account">{about.subscribers}</Row>
              <Row icon="yourVideos">{about.videos}</Row>
              <Row icon="trending">{about.views}</Row>
              <Row icon="info">{about.joined}</Row>
              {about.country && <Row icon="location">{about.country}</Row>}
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(url);
                    toast("Link copied to clipboard");
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-chip pr-4 pl-3 text-sm font-medium hover:bg-chip-hover"
                >
                  <Icon name="share" />
                  Share channel
                </button>
                <button
                  onClick={() => {
                    setOpen(false);
                    openReport({ channelId: about.id });
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-full bg-chip pr-4 pl-3 text-sm font-medium hover:bg-chip-hover"
                >
                  <Icon name="flag" />
                  Report user
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
