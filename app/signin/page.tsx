import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/AuthCard";
import SignInFlow from "@/components/auth/SignInFlow";
import PageSuspense from "@/components/PageSuspense";

export const metadata: Metadata = { title: { absolute: "YouTube" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const { next, add, email } = await searchParams;
  return <SignInFlow next={typeof next === "string" ? next : "/"} add={add === "1"} known={typeof email === "string" ? email : ""} />;
}

export default function SignIn({ searchParams }: PageProps<"/signin">) {
  return (
    <AuthPage>
      <PageSuspense>
        <Flow searchParams={searchParams} />
      </PageSuspense>
    </AuthPage>
  );
}
