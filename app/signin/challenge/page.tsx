import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthCard";
import VerifyFlow from "@/components/google/VerifyFlow";
import PageSuspense from "@/components/PageSuspense";
import { accountOwner } from "@/lib/google";
import { ownPath } from "@/lib/leave";

export const metadata: Metadata = { title: { absolute: "Google Accounts" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin/challenge">["searchParams"] }) {
  const { next } = await searchParams;
  const path = ownPath(String(next ?? "/myaccount"));
  const me = await accountOwner(path);
  return <VerifyFlow email={me.email} firstName={me.firstName} next={path} />;
}

export default function Challenge({ searchParams }: PageProps<"/signin/challenge">) {
  return (
    <AuthPage>
      <PageSuspense>
        <Flow searchParams={searchParams} />
      </PageSuspense>
    </AuthPage>
  );
}
