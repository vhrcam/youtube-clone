import type { Metadata } from "next";
import Link from "next/link";
import { ActivityHeading, line, muted } from "@/components/history/activity";
import { GOOGLE } from "@/lib/brand";

export const metadata: Metadata = { title: `Other ${GOOGLE} activity` };

const CARDS = [
  { title: "YouTube comments", text: "View and delete the comments you've posted on YouTube videos and posts", action: "View comments", href: "/myactivity/page?page=youtube_comments" },
  {
    title: "YouTube live chat messages",
    text: "View and delete the messages you've sent in YouTube live chats",
    action: "View live chat messages",
    href: "/myactivity/page?page=youtube_live_chat",
  },
  { title: "YouTube posts activity", text: "View and remove your likes, dislikes and poll votes on YouTube posts", action: "View posts activity", href: "/myactivity/page?page=youtube_posts_activity" },
];

export default function OtherActivity() {
  return (
    <div className="mx-auto max-w-[720px]">
      <ActivityHeading title={`Other ${GOOGLE} activity`} text="Some of your activity isn't part of YouTube History, like the things you post. You can view and delete it here." icon={null} />
      <div className="flex flex-col gap-4">
        {CARDS.map((card) => (
          <section key={card.title} className={`rounded-xl border p-6 ${line}`}>
            <h2 className="text-base font-medium">{card.title}</h2>
            <p className={`mt-1 text-sm leading-5 ${muted}`}>{card.text}</p>
            <Link href={card.href} className="mt-4 -ml-3 inline-flex h-10 items-center rounded-full px-3 text-sm font-medium text-[#0b57d0] hover:bg-[#0b57d0]/[.08] dark:text-[#a8c7fa] dark:hover:bg-[#a8c7fa]/[.08]">
              {card.action}
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}
