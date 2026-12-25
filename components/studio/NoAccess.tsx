import { redirect } from "next/navigation";
import { can } from "@/lib/roles";
import { signedInAccounts, viewer } from "@/lib/session";
import NoChannel from "./NoChannel";

export default async function NoAccess() {
  const me = await viewer();
  if (!me?.studio) return <NoChannel account={(await signedInAccounts()).find((a) => a.active)} />;
  if (!can(me.studio.role, "view")) redirect("/studio/subtitles");
  return (
    <div className="flex flex-col items-center px-6 pt-24 text-center">
      <h1 className="text-2xl">You don&apos;t have access to this page</h1>
      <p className="mt-2 text-sm text-muted">Ask the channel&apos;s owner or a manager to change your access.</p>
    </div>
  );
}
