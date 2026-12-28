import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthPage } from "@/components/auth/AuthCard";
import SignInFlow from "@/components/auth/SignInFlow";

export const metadata: Metadata = { title: { absolute: "YouTube" } };

async function Flow({ searchParams }: { searchParams: PageProps<"/signin">["searchParams"] }) {
  const { next, add, email } = await searchParams;
  return <SignInFlow next={typeof next === "string" ? next : "/"} add={add === "1"} known={typeof email === "string" ? email : ""} />;
}

export default function SignIn({ searchParams }: PageProps<"/signin">) {
  return (
    <AuthPage>
      <Suspense>
        <Flow searchParams={searchParams} />
      </Suspense>
    </AuthPage>
  );
}
