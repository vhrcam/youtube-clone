import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthCard";
import FindEmailFlow from "@/components/google/FindEmailFlow";
import PageSuspense from "@/components/PageSuspense";
import { ownPath } from "@/lib/leave";

export const metadata: Metadata = { title: { absolute: "Google Account Recovery" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin/usernamerecovery">["searchParams"] }) {
  const { next, add } = await searchParams;
  return <FindEmailFlow next={ownPath(String(next ?? "/"))} add={add === "1"} />;
}

export default function FindEmail({ searchParams }: PageProps<"/signin/usernamerecovery">) {
  return (
    <AuthPage>
      <PageSuspense>
        <Flow searchParams={searchParams} />
      </PageSuspense>
    </AuthPage>
  );
}
