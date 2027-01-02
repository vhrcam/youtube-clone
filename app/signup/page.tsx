import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthCard";
import SignUpFlow from "@/components/auth/SignUpFlow";
import PageSuspense from "@/components/PageSuspense";

export const metadata: Metadata = { title: { absolute: "Create your Google Account" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const { next, add } = await searchParams;
  return <SignUpFlow next={typeof next === "string" ? next : "/"} add={add === "1"} />;
}

export default function SignUp({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthPage>
      <PageSuspense>
        <Flow searchParams={searchParams} />
      </PageSuspense>
    </AuthPage>
  );
}
