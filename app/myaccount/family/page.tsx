import type { Metadata } from "next";
import { Suspense } from "react";
import Avatar from "@/components/Avatar";
import { Cards, Row, Section, Title } from "@/components/google/cards";
import { InviteCard, InviteForm, LeaveGroup, RemovePerson } from "@/components/google/Family";
import { FAMILY_LIMIT, type FamilyGroup, familyGroup, familyInvites, type FamilyPerson } from "@/lib/family";
import { formatDate } from "@/lib/format";
import { accountOwner } from "@/lib/google";
import { PREMIUM_PLANS } from "@/lib/premium";
import { formatMoney } from "@/lib/supers";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your family on Google" };

const about = (p: FamilyPerson) => (p.state === "manager" ? `Family manager • ${p.email}` : p.state === "member" ? p.email : p.state === "invited" ? `Invitation expires ${formatDate(p.expires)}` : "Invitation expired");

function Group({ group: { manages, active, left, people } }: { group: FamilyGroup }) {
  const manager = people[0].name!;
  return (
    <>
      <Section title="Family members">
        <Cards>
          {people.map((p) => (
            <Row key={p.id} icon={<Avatar src={p.avatar} name={p.name ?? p.email} size={40} />} title={p.name ?? p.email} end={manages && p.state !== "manager" && <RemovePerson person={p} />}>
              {about(p)}
            </Row>
          ))}
        </Cards>
      </Section>
      {manages && active && (
        <Section
          title="Send invitations"
          text={
            left
              ? `You can invite ${left} more ${left === 1 ? "person" : "people"}. Family members must be 13 or older and live in your household.`
              : "Your family group is full. To invite someone else, remove a member or cancel an invitation."
          }
        >
          {left > 0 && (
            <Cards>
              <InviteForm />
            </Cards>
          )}
        </Section>
      )}
      <Section title="Shared with your family group">
        <Cards>
          <Row icon="youtube" title="YouTube Premium" href={manages && !active ? "/premium" : "/paid_memberships"}>
            {active ? `For everyone in the group while ${manages ? "you keep your" : `${manager} keeps their`} family plan` : "The family plan has ended, so the group no longer has Premium"}
          </Row>
        </Cards>
      </Section>
      {!manages && (
        <div className="mt-6">
          <LeaveGroup manager={manager} />
        </div>
      )}
    </>
  );
}

async function Family() {
  const me = await accountOwner("/myaccount/family");
  const now = await requestTime();
  const [group, invites] = await Promise.all([familyGroup(me.id, now), familyInvites(me.id, now)]);
  return (
    <>
      <Title
        text={
          group?.manages ? `As the family manager, you can invite up to ${FAMILY_LIMIT} people to join your family group` : `When you join a family group, you can share family services across Google with up to ${FAMILY_LIMIT} family members`
        }
      >
        Your family on Google
      </Title>
      <div className="-mt-8">
        {invites.length > 0 && (
          <Section title="Invitations">
            <Cards>
              {invites.map((invite) => (
                <InviteCard key={invite.ownerId} invite={invite} />
              ))}
            </Cards>
          </Section>
        )}
        {group ? (
          <Group group={group} />
        ) : (
          <Section title="Start a family group" text={`Share YouTube Premium with up to ${FAMILY_LIMIT} people in your household, ages 13 and up`}>
            <Cards>
              <Row icon="youtube" title="Get family plan" href="/premium">
                {formatMoney(PREMIUM_PLANS.family.price)}/month
              </Row>
            </Cards>
          </Section>
        )}
      </div>
    </>
  );
}

export default function FamilyGroupPage() {
  return (
    <Suspense>
      <Family />
    </Suspense>
  );
}
