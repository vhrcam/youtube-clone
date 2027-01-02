import type { Metadata } from "next";
import { Cards, Row, Section, Title } from "@/components/google/cards";
import PageSuspense from "@/components/PageSuspense";
import { accountOwner } from "@/lib/google";
import { userMemberships } from "@/lib/memberships";
import { PREMIUM_PLANS } from "@/lib/premium";
import { premiumState, userPurchases } from "@/lib/purchases";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/supers";

export const metadata: Metadata = { title: "Wallet & subscriptions" };

async function Subscriptions() {
  const me = await accountOwner("/myaccount/payments-and-subscriptions");
  await premiumState(me.id);
  const [memberships, purchases] = await Promise.all([userMemberships(me.id), userPurchases(me.id)]);
  const subscriptions = [...(me.premiumPlan ? [`YouTube ${PREMIUM_PLANS[me.premiumPlan].name}`] : []), ...memberships.map((m) => m.channel.name)];
  return (
    <>
      <Title text="Your payment info, transactions, recurring payments, and reservations">Wallet &amp; subscriptions</Title>
      <div className="-mt-8">
        <Section title="Subscriptions" text="Your recurring payments for subscription services">
          <Cards>
            <Row icon="renew" title="Manage subscriptions" href="/paid_memberships">
              {subscriptions.length ? subscriptions.join(", ") : "No subscriptions"}
            </Row>
          </Cards>
        </Section>
        <Section title="Purchases" text="Your purchases, including deliveries and online orders">
          <Cards>
            {purchases.slice(0, 3).map((p) => (
              <Row key={p.id} icon="bag" title={p.item} end={<span className="shrink-0 text-sm font-medium">{`${p.refunded ? "Refunded " : ""}${formatMoney(p.amount)}`}</span>}>
                {formatDate(p.createdAt)}
              </Row>
            ))}
            <Row icon="wallet" title="Manage purchases" href="/account_billing">
              {purchases.length ? `${purchases.length} ${purchases.length === 1 ? "purchase" : "purchases"}` : "No purchases"}
            </Row>
          </Cards>
        </Section>
      </div>
    </>
  );
}

export default function Wallet() {
  return (
    <PageSuspense>
      <Subscriptions />
    </PageSuspense>
  );
}
