import type { Metadata } from "next";
import { Cards, Row, Section, Title } from "@/components/google/cards";
import PageSuspense from "@/components/PageSuspense";
import { blockedPeople } from "@/lib/blocks";
import { FAMILY_LIMIT, familyGroup, familyInvites } from "@/lib/family";
import { accountOwner } from "@/lib/google";
import { viewer } from "@/lib/session";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "People & sharing" };

async function People() {
  const me = await accountOwner("/myaccount/people-and-sharing");
  const [now, acting] = await Promise.all([requestTime(), viewer()]);
  const [blocked, group, invites] = await Promise.all([blockedPeople(acting!.id), familyGroup(me.id, now), familyInvites(me.id, now)]);
  const members = group?.people.filter((p) => p.name).length;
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
        <Section title="Your family on Google">
          <Cards>
            <Row icon="family" title="Family Group" href="/myaccount/family">
              {invites.length ? `${invites.length} ${invites.length === 1 ? "invitation" : "invitations"} waiting` : members ? `${members} ${members === 1 ? "person" : "people"}` : `Share YouTube Premium with up to ${FAMILY_LIMIT} people`}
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
    <PageSuspense>
      <People />
    </PageSuspense>
  );
}
