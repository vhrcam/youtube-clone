import type { Metadata } from "next";
import Link from "next/link";
import PageSuspense from "@/components/PageSuspense";
import SettingsShell, { Section } from "@/components/settings/SettingsShell";
import SignedOutPrompt from "@/components/SignedOutPrompt";
import { formatDate } from "@/lib/format";
import { userPurchases } from "@/lib/purchases";
import { viewer } from "@/lib/session";
import { formatMoney } from "@/lib/supers";

export const metadata: Metadata = { title: "Billing and payments" };

async function Billing() {
  const me = await viewer();
  if (!me) return <SignedOutPrompt icon="purchases" title="Manage billing and payments" text="Sign in to see your purchases and payment methods" next="/account_billing" />;
  const purchases = await userPurchases(me.id);
  return (
    <SettingsShell active="billing" title="Billing and payments" subtitle="Manage your purchases, memberships and payment methods">
      <Section title="Purchases and memberships" text="See the memberships and content you've bought on YouTube">
        <Link href="/paid_memberships" className="text-sm text-blue hover:underline">
          Manage purchases and memberships
        </Link>
      </Section>
      <Section title="Payment methods" text="Payment methods you add are used for memberships and purchases">
        <p className="text-sm">{purchases.length ? "Test card, always approves" : "You don't have any saved payment methods."}</p>
      </Section>
      <Section title="Transactions" text="Charges for Premium, memberships and Supers">
        {purchases.length ? (
          <ul className="divide-y divide-divider text-sm">
            {purchases.slice(0, 50).map((p) => (
              <li key={p.id} className="flex items-center gap-4 py-2.5">
                <span className="w-28 shrink-0 text-muted">{formatDate(p.createdAt)}</span>
                <span className="min-w-0 flex-1">{p.item}</span>
                <span className="shrink-0 font-medium">{`${p.refunded ? "Refunded " : ""}${formatMoney(p.amount)}`}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">No transactions yet.</p>
        )}
      </Section>
    </SettingsShell>
  );
}

export default function BillingSettings() {
  return (
    <PageSuspense>
      <Billing />
    </PageSuspense>
  );
}
