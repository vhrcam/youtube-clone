import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthCard";
import FindEmailFlow from "@/components/google/FindEmailFlow";
import { ownPath } from "@/lib/leave";

export const metadata: Metadata = { title: { absolute: "Google Account Recovery" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin/usernamerecovery">["searchParams"] }) {
  const { next, add } = await searchParams;
  return <FindEmailFlow next={ownPath(String(next ?? "/"))} add={add === "1"} />;
}

export default function FindEmail({ searchParams }: PageProps<"/signin/usernamerecovery">) {
  return (
    <AuthPage>
      <Suspense>
        <Flow searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
