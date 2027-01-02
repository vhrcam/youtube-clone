import type { Metadata } from "next";
import Avatar from "@/components/Avatar";
import { Cards, inline, Row, Title } from "@/components/google/cards";
import Unblock from "@/components/google/Unblock";
import PageSuspense from "@/components/PageSuspense";
import { blockedPeople } from "@/lib/blocks";
import { accountOwner } from "@/lib/google";
import { viewer } from "@/lib/session";

export const metadata: Metadata = { title: "Blocked" };

async function List() {
  await accountOwner("/myaccount/blocklist");
  const people = await blockedPeople((await viewer())!.id);
  return (
    <>
      <Title
        back="/myaccount/people-and-sharing"
        text={
          <>
            When you block someone on YouTube, you no longer see each other’s messages in live chat or comments, or get each other’s mentions.{" "}
            <a href="https://support.google.com/youtube/answer/7663906" target="_blank" rel="noreferrer" className={inline}>
              Learn more
            </a>
          </>
        }
      >
        Blocked
      </Title>
      <Cards>
        {people.length ? (
          people.map((p) => (
            <Row key={p.id} icon={<Avatar src={p.avatar} name={p.name} size={40} />} title={p.name} end={<Unblock id={p.id} name={p.name} />}>
              @{p.handle}
            </Row>
          ))
        ) : (
          <p className="p-6 text-sm leading-5">You haven’t blocked anyone</p>
        )}
      </Cards>
    </>
  );
}

export default function Blocklist() {
  return (
    <PageSuspense>
      <List />
    </PageSuspense>
  );
}
