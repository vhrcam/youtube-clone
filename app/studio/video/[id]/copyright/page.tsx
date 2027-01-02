import type { Metadata } from "next";
import PageSuspense from "@/components/PageSuspense";
import ClaimsView from "@/components/studio/copyright/ClaimsView";
import NoAccess from "@/components/studio/NoAccess";
import { access } from "@/lib/access";
import { loadClaims } from "@/lib/actions/claims";

export const metadata: Metadata = { title: "Video claims" };

async function VideoClaims({ params }: { params: PageProps<"/studio/video/[id]/copyright">["params"] }) {
  const [{ id }, me] = await Promise.all([params, access("view")]);
  if (!me) return <NoAccess />;
  const data = await loadClaims(id);
  if (!data) return <p className="px-8 pt-10 text-base">This video isn&apos;t available.</p>;
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="mb-4 text-[32px] leading-10 font-bold">Claims</h1>
      <ClaimsView key={data.content.map((c) => c.id).join()} data={data} />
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
