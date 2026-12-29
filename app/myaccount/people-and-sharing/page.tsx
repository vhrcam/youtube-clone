import type { Metadata } from "next";
import { Suspense } from "react";
import { Cards, Row, Section, Title } from "@/components/google/cards";
import { blockedPeople } from "@/lib/blocks";
import { accountOwner } from "@/lib/google";

export const metadata: Metadata = { title: "People & sharing" };

async function People() {
  const me = await accountOwner("/myaccount/people-and-sharing");
  const blocked = await blockedPeople(me.id);
  return (
    <>
      <Title text="The people you interact with and the info you choose to make visible on Google services">People &amp; sharing</Title>
      <div className="-mt-8">
        <Section title="Contacts">
          <Cards>
            <Row icon="block" title="Blocked" href="/myaccount/blocklist">
              {blocked.length ? `${blocked.length} ${blocked.length === 1 ? "person" : "people"}` : "No one is blocked"}
            </Row>
          </Cards>
        </Section>
        <Section title="Choose what others see">
          <Cards>
            <Row icon="youtube" title="YouTube privacy" href="/account_privacy">
              Choose who can see your saved playlists and subscriptions
            </Row>
          </Cards>
        </Section>
      </div>
    </>
  );
}

export default function PeopleAndSharing() {
  return (
    <Suspense>
      <People />
    </Suspense>
  );
}
