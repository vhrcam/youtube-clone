import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthCard";
import RecoveryFlow from "@/components/google/RecoveryFlow";
import { recoveryWays } from "@/lib/actions/recovery";
import { ownPath } from "@/lib/leave";

export const metadata: Metadata = { title: { absolute: "Google Account Recovery" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin/recovery">["searchParams"] }) {
  const { email, next, add } = await searchParams;
  const login = typeof email === "string" ? email : "";
  const { ways } = login ? await recoveryWays(login) : {};
  return <RecoveryFlow account={ways ? { login, ways } : null} next={ownPath(String(next ?? "/"))} add={add === "1"} />;
}

export default function Recovery({ searchParams }: PageProps<"/signin/recovery">) {
  return (
    <AuthPage>
      <Suspense>
        <Flow searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
