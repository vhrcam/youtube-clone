import type { Metadata } from "next";
import { Cards, inline, Row, Section, Title } from "@/components/google/cards";
import SignOutDevice from "@/components/google/SignOutDevice";
import PageSuspense from "@/components/PageSuspense";
import { formatDate } from "@/lib/format";
import { accountOwner, devices } from "@/lib/google";

export const metadata: Metadata = { title: "Your devices" };

async function DeviceList() {
  const me = await accountOwner("/myaccount/device-activity");
  const list = await devices(me.id);
  const names = [...new Set(list.map((d) => d.name))];
  return (
    <>
      <Title
        text={
          <>
            You’re currently signed in to your Google Account on these devices. If you don’t recognize one, sign out of it and change your password.{" "}
            <a href="https://support.google.com/accounts/answer/3067630" target="_blank" rel="noreferrer" className={inline}>
              Learn more
            </a>
          </>
        }
      >
        Your devices
      </Title>
      <div className="-mt-8">
        {names.map((name) => {
          const sessions = list.filter((d) => d.name === name);
          return (
            <Section key={name} title={sessions.length === 1 ? name : `${sessions.length} sessions on ${name}`} small>
              <Cards>
                {sessions.map((d) => (
                  <Row key={d.id} icon={d.kind} title={d.browser ?? d.name} end={d.current ? <span className="text-sm font-medium text-[#146c2e] dark:text-[#6dd58c]">This device</span> : <SignOutDevice id={d.id} name={d.name} />}>
                    Signed in {formatDate(d.since)}
                  </Row>
                ))}
              </Cards>
            </Section>
          );
        })}
      </div>
    </>
  );
}

export default function Devices() {
  return (
    <PageSuspense>
      <DeviceList />
    </PageSuspense>
  );
}
