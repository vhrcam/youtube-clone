import type { Metadata } from "next";
import AdsSwitch from "@/components/google/AdsSwitch";
import { Cards, Chip, inline, Row, Section, soft, State, Title } from "@/components/google/cards";
import PageSuspense from "@/components/PageSuspense";
import { accountInfo, accountOwner } from "@/lib/google";

export const metadata: Metadata = { title: "Data & privacy" };

async function Privacy() {
  const me = await accountOwner("/myaccount/data-and-privacy");
  const info = await accountInfo(me.id);
  return (
    <>
      <Title>Data &amp; privacy</Title>
      <div className="-mt-8">
        <Section title="Things you’ve done and places you’ve been" text="Your options for history, ads, and personalization. Rediscover the things you’ve searched for, read, and watched, and see the places you’ve visited." />
        <Section
          small
          title="History settings"
          text={
            <>
              Choose whether to save the things you do and places you go to get more relevant results, personalized maps, recommendations, and more.{" "}
              <a href="https://support.google.com/accounts/answer/7028918" target="_blank" rel="noreferrer" className={inline}>
                Learn more
              </a>
            </>
          }
        >
          <Cards>
            <Row icon="youtube" title="YouTube History" href="/myactivity/product/youtube">
              <State on={info.historyOn} />
            </Row>
          </Cards>
          <p className={`mt-4 mb-1 px-2 text-sm leading-5 ${soft}`}>See and delete your history anytime</p>
          <div className="flex flex-wrap gap-2 px-2">
            <Chip href="/myactivity/more-activity" icon="history">
              My Activity
            </Chip>
            <Chip href="/myactivity/product/youtube" icon="youtube">
              YouTube watch &amp; search history
            </Chip>
          </div>
        </Section>
        <Section small title="Personalized ads" text="You can choose whether the ads you see on Google services and partner sites are personalized">
          <Cards>
            <AdsSwitch on={info.adsOn} />
          </Cards>
        </Section>
        <Section title="Download or delete your data">
          <Cards>
            <Row icon="download" title="Download your data" href="/api/takeout" download>
              Make a copy of your data to back it up or use it with a service outside of Google
            </Row>
            <Row icon="remove" title="Delete a Google service" href="/remove_content">
              Remove services you no longer use
            </Row>
          </Cards>
        </Section>
      </div>
    </>
  );
}

export default function DataAndPrivacy() {
  return (
    <PageSuspense>
      <Privacy />
    </PageSuspense>
  );
}
