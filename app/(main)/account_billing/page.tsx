import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Billing and payments" };

async function Billing() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="purchases" title="Manage billing and payments" text="Sign in to see your purchases and payment methods" next="/account_billing" />;
  return (
    <SettingsShell active="billing" title="Billing and payments" subtitle="Manage your purchases, memberships and payment methods">
      <Section title="Purchases and memberships" text="See the memberships and content you've bought on YouTube">
        <Link href="/paid_memberships" className="text-sm text-blue hover:underline">
          Manage purchases and memberships
        </Link>
      </Section>
      <Section title="Payment methods" text="Payment methods you add are used for memberships and purchases">
        <p className="text-sm">You don&apos;t have any saved payment methods.</p>
      </Section>
    </SettingsShell>
  );
}

export default function BillingSettings() {
  return (
    <Suspense>
      <Billing />
    </Suspense>
  );
}
