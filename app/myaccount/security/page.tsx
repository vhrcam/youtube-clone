import type { Metadata } from "next";
import { Cards, Chip, Row, Section, Title } from "@/components/google/cards";
import PageSuspense from "@/components/PageSuspense";
import { formatDate } from "@/lib/format";
import { accountInfo, accountOwner, type Device, devices } from "@/lib/google";
import { formatPhone } from "@/lib/phone";
import { requestTime } from "@/lib/time";

export const metadata: Metadata = { title: "Security & sign-in" };

const RECENT = 28 * 86_400_000;

function groups(list: Device[]) {
  const names = [...new Set(list.map((d) => d.name))];
  return names.map((name) => {
    const own = list.filter((d) => d.name === name);
    return { name, kind: own[0].kind, count: own.length, browsers: [...new Set(own.map((d) => d.browser).filter(Boolean))].join(", ") };
  });
}

async function SignIn() {
  const [me, now] = await Promise.all([accountOwner("/myaccount/security"), requestTime()]);
  const [info, list] = await Promise.all([accountInfo(me.id), devices(me.id)]);
  const events = [
    ...list.map((d) => ({ at: d.since, title: `New sign-in on ${d.name}`, icon: "signin" as const })),
    ...(info.passwordChangedAt ? [{ at: info.passwordChangedAt, title: "Password changed", icon: "password" as const }] : []),
  ]
    .filter((e) => e.at > now - RECENT)
    .sort((a, b) => b.at - a.at)
    .slice(0, 5);
  return (
    <>
      <Title text="Settings and recommendations to help you keep your account secure">Security &amp; sign-in</Title>
      <div className="-mt-8">
        <Section title="Recent security activity" text={events.length ? undefined : "No security activity or alerts in the last 28 days"}>
          {events.length > 0 && (
            <Cards>
              {events.map((e) => (
                <Row key={`${e.title}${e.at}`} icon={e.icon} title={e.title}>
                  {formatDate(e.at)}
                </Row>
              ))}
            </Cards>
          )}
        </Section>
        <Section title="How you sign in to Google" text="Make sure you can always access your Google Account by keeping this information up to date">
          <Cards>
            <Row icon="password" title="Password" href="/myaccount/password">
              Last changed {formatDate(info.passwordAt)}
            </Row>
            <Row icon="phone" title="Recovery phone" href="/myaccount/phone">
              {info.phone ? formatPhone(info.phone) : "Add a mobile phone number"}
            </Row>
            <Row icon="mail" title="Recovery email" href="/myaccount/recovery-email">
              {info.recoveryEmail ?? "Add an email address"}
            </Row>
          </Cards>
        </Section>
        <Section title="Your devices" text="Where you’re signed in">
          <Cards>
            {groups(list).map((g) => (
              <Row key={g.name} icon={g.kind} title={g.count === 1 ? g.name : `${g.count} sessions on ${g.name}`} href="/myaccount/device-activity">
                {g.browsers}
              </Row>
            ))}
          </Cards>
          <div className="mt-4 px-2">
            <Chip href="/myaccount/device-activity" icon="devices">
              Manage all devices
            </Chip>
          </div>
        </Section>
      </div>
    </>
  );
}

export default function Security() {
  return (
    <PageSuspense>
      <SignIn />
    </PageSuspense>
  );
}
