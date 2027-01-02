import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import Claims from "@/components/studio/copyright/Claims";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { lastContact, removedBy, videoClaims } from "@/lib/copyright";
import { NO_ADDRESS } from "@/lib/copyrightTypes";
import { optionsVideo, studioVideo } from "@/lib/studio";

export const metadata: Metadata = { title: "Video claims" };

async function VideoClaims({ params }: { params: PageProps<"/studio/video/[id]/copyright">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const v = await studioVideo(id, "view");
  if (!v) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  const [{ claims, letters }, blocked, contact] = await Promise.all([videoClaims(id), v.copyright === "blocked" ? removedBy(id) : null, lastContact(me.channel.id)]);
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Claims</h1>
      <Claims video={optionsVideo(v)} blocked={blocked} claims={claims} letters={letters} contact={contact ?? { ...NO_ADDRESS, name: me.name, email: me.email }} />
    </div>
  );
}

export default function VideoClaimsPage({ params }: PageProps<"/studio/video/[id]/copyright">) {
  return (
    <PageSuspense>
      <VideoClaims params={params} />
    </PageSuspense>
  );
}
