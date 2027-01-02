import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/AuthCard";
import RemoveContent from "@/components/auth/RemoveContent";
import PageSuspense from "@/components/PageSuspense";
import { run } from "@/lib/db";
import { removalSummary } from "@/lib/removal";
import { can } from "@/lib/roles";
import { loginViewer, viewer } from "@/lib/session";

export const metadata: Metadata = { title: { absolute: "Remove YouTube content" } };

async function Flow() {
  const [me, login] = await Promise.all([viewer(), loginViewer()]);
  if (!me) redirect("/signin?next=/remove_content");
  if (!me.channel || !can(me.role, "own")) redirect("/account_advanced");
  const [summary, { rows }] = await Promise.all([removalSummary(me.channel.id, me.id), run("select hidden_at from channels where id = ?", [me.channel.id])]);
  return <RemoveContent email={me.email} firstName={login!.firstName} channel={me.channel} hidden={Boolean(rows[0]?.hidden_at)} summary={summary} />;
}

export default function RemoveContentPage() {
  return (
    <AuthPage>
      <PageSuspense>
        <Flow />
      </PageSuspense>
    </AuthPage>
  );
}
