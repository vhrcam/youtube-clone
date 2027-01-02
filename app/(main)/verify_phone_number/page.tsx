import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import PhoneCheck, { PhoneVerified } from "@/components/settings/PhoneCheck";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { standing } from "@/lib/features";
import { regionsByName } from "@/lib/regions";
import { can } from "@/lib/roles";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Phone verification" };

async function Verify() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="verified" title="Verify your channel" text="Sign in to verify your channel with a phone number" next="/verify_phone_number" />;
  const studio = me.studio;
  const owner = can(studio?.role, "own");
  return (
    <div className="mx-auto max-w-[640px] px-6 pt-10 pb-16">
      {!studio || !owner ? (
        <>
          <h1 className="text-2xl font-bold">Phone verification</h1>
          <p className="mt-3 text-sm">
            {studio ? "Only the channel's owner can verify it with a phone number." : "You need a channel before you can verify it."}{" "}
            <Link href="/channel_switcher" className="text-blue">
              {studio ? "Switch channel" : "Create a channel"}
            </Link>
          </p>
        </>
      ) : (await standing(studio.channel.id)).phone ? (
        <PhoneVerified />
      ) : (
        <PhoneCheck regions={regionsByName()} home={(await cookies()).get("gl")?.value ?? "US"} />
      )}
    </div>
  );
}

export default function VerifyPhonePage() {
  return (
    <PageSuspense>
      <Verify />
    </PageSuspense>
  );
}
