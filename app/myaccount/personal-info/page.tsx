import type { Metadata } from "next";
import Avatar from "@/components/Avatar";
import { Cards, inline, Row, Section, Title } from "@/components/google/cards";
import PageSuspense from "@/components/PageSuspense";
import { formatDate } from "@/lib/format";
import { accountInfo, accountOwner } from "@/lib/google";
import { formatPhone } from "@/lib/phone";

export const metadata: Metadata = { title: "Personal info" };

async function Info() {
  const me = await accountOwner("/myaccount/personal-info");
  const info = await accountInfo(me.id);
  return (
    <>
      <Title text="Info about you and your preferences across Google services">Personal info</Title>
      <div className="-mt-8">
        <Section
          title="Basic info"
          text={
            <>
              Some info may be visible to other people using Google services.{" "}
              <a href="https://support.google.com/accounts/answer/6304920" target="_blank" rel="noreferrer" className={inline}>
                Learn more
              </a>
            </>
          }
        >
          <Cards>
            <Row icon="person" title="Profile picture" href={me.channel ? "/studio/customization" : undefined} end={<Avatar src={me.channel?.avatar ?? null} name={me.name} size={44} />}>
              A profile picture helps personalize your account
            </Row>
            <Row icon="badge" title="Name" href="/myaccount/name">
              {me.name}
            </Row>
            <Row icon="cake" title="Birthday" href="/myaccount/birthday">
              {info.birthday ? new Date(`${info.birthday}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }) : "Not set"}
            </Row>
            <Row icon="gender" title="Gender" href="/myaccount/gender">
              {info.gender ?? "Not set"}
            </Row>
          </Cards>
        </Section>
        <Section title="Contact info">
          <Cards>
            <Row icon="mail" title="Email">
              {info.email}
            </Row>
            <Row icon="phone" title="Phone" href="/myaccount/phone">
              {info.phone ? formatPhone(info.phone) : "Add a phone number"}
            </Row>
          </Cards>
        </Section>
        <Section title="Other info and preferences for Google services" text="Ways to verify it's you and settings for the web">
          <Cards>
            <Row icon="password" title="Password" href="/myaccount/password">
              Last changed {formatDate(info.passwordAt)}
            </Row>
          </Cards>
        </Section>
      </div>
    </>
  );
}

export default function PersonalInfo() {
  return (
    <PageSuspense>
      <Info />
    </PageSuspense>
  );
}
