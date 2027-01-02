import type { Metadata } from "next";
import { Roboto_Condensed } from "next/font/google";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { Icon } from "@/components/icons";
import Logo from "@/components/Logo";
import PageSuspense from "@/components/PageSuspense";
import PremiumButton, { IndividualChoice, type PremiumAccess } from "@/components/premium/PremiumButton";
import { BRAND } from "@/lib/brand";
import { SWITCHES, type PremiumPlanId } from "@/lib/premium";
import { premiumState } from "@/lib/purchases";
import { loginViewer, viewer } from "@/lib/session";

const condensed = Roboto_Condensed({ subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = { title: `${BRAND} Premium` };

const head = `${condensed.className} font-bold tracking-tight`;
const restrictions = (
  <a href="https://www.youtube.com/t/terms_paidservice?chromeless=1#premium" target="_blank" rel="noreferrer" className="text-[#065fd4] dark:text-[#3ea6ff]">
    Restrictions apply.
  </a>
);

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" className="size-6 shrink-0" fill="currentColor" aria-hidden>
    <path d={d} />
  </svg>
);
const FAMILY = svg(
  "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
);
const STUDENT = svg("M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3 1 9l11 6 9-4.91V17h2V9L12 3z");
const CHECK = svg("M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z");
const CROSS = svg("M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z");

const access = cache(async (plan: PremiumPlanId): Promise<PremiumAccess> => {
  const [me] = await Promise.all([plan === "family" ? loginViewer() : viewer(), connection()]);
  if (!me) return "signedOut";
  const state = await premiumState(me.id);
  if (state?.active && SWITCHES[state.plan]?.includes(plan)) return "switch";
  if (me.premium) return "member";
  return state?.trialUsed ? "paid" : "trial";
});

async function Access({ plan, light, wide, link }: { plan: PremiumPlanId; light?: boolean; wide?: boolean; link?: boolean }) {
  return <PremiumButton plan={plan} access={await access(plan)} light={light} wide={wide} link={link} />;
}

function Cta({ plan = "individual", light = false, wide = false, link = false }: { plan?: PremiumPlanId; light?: boolean; wide?: boolean; link?: boolean }) {
  return (
    <Suspense fallback={<PremiumButton plan={plan} access="signedOut" light={light} wide={wide} link={link} />}>
      <Access plan={plan} light={light} wide={wide} link={link} />
    </Suspense>
  );
}

async function Individual({ monthly, annual }: { monthly: React.ReactNode; annual: React.ReactNode }) {
  return <IndividualChoice access={await access("individual")} monthly={monthly} annual={annual} />;
}

function Plan({ icon, name, children }: { icon: React.ReactNode; name: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-3xl bg-white p-4 shadow-[0_4px_24px_rgba(0,0,0,0.08)] dark:bg-[#212121]">
      <div className="flex items-center gap-3 border-b border-black/20 px-1 pt-2 pb-4 dark:border-white/20">
        {icon}
        <h3 className={`${head} text-2xl`}>{name}</h3>
      </div>
      {children}
    </div>
  );
}

function Price({ period, price, line, note }: { period: string; price: React.ReactNode; line: string; note: React.ReactNode }) {
  return (
    <div className="px-1 py-4">
      <p className="text-xs font-medium text-[#606060] dark:text-[#aaa]">{period}</p>
      <p className={`${head} mt-1 text-xl`}>{price}</p>
      <p className="text-sm font-medium">{line}</p>
      <p className="mt-0.5 text-xs leading-[18px] text-[#606060] dark:text-[#aaa]">{note}</p>
    </div>
  );
}

const COMPARE: [string, React.ReactNode, React.ReactNode, React.ReactNode][] = [
  ["Millions of videos across devices", CHECK, CHECK, CHECK],
  ["Ad-free YouTube videos", null, "Most videos*", "All videos"],
  ["Ad-free YouTube Kids", null, "Most videos*", "All videos"],
  ["Background play", null, "Most videos*", "All videos"],
  ["Download and play offline", null, "Most videos*", "All videos"],
  ["Ad-free YouTube Music app", null, null, CHECK],
  ["Continue watching, queuing, Jump ahead, high quality audio & video, and more", null, null, CHECK],
];

const FEATURES = [
  ["Stream videos without interruptions.", "Immerse yourself in more of your favorite content, ad-free."],
  ["Plus, stream music ad-free on the YouTube Music app", "Get 100+ million official songs and podcasts, plus hard-to-find live tracks, remixes, DJ sets, and covers."],
  ["Watch videos offline", "Download your favorite videos to enjoy them anytime, anywhere, with or without internet."],
  ["Play YouTube in the background", "Continue listening to videos with your screen off"],
];

export default function Premium() {
  return (
    <div className="no-guide -mt-px bg-white text-[#0f0f0f] dark:bg-[#0f0f0f] dark:text-[#f1f1f1]">
      <section className="relative overflow-hidden px-6 pt-24 pb-16 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(40%_50%_at_8%_25%,rgba(255,170,200,0.35),transparent),radial-gradient(45%_55%_at_92%_15%,rgba(150,200,255,0.45),transparent),linear-gradient(180deg,rgba(230,238,250,0.6),transparent_70%)] dark:opacity-30" />
        <div className="relative">
          <p className="flex items-center justify-center gap-1">
            <Logo className="h-8 w-[149px]" />
            <span className={`${head} text-[34px] leading-none`}>Premium</span>
          </p>
          <h1 className={`${head} mt-12 text-[64px] leading-[1.4]`}>
            All YouTube.
            <br />
            No interruptions.
          </h1>
          <p className="mt-8 text-lg">YouTube and YouTube Music ad-free, offline, and in the background</p>
          <p className="mt-5 text-lg">1-month trial for $0 • Plans starting from $8.99/month • Benefits vary by plan • Cancel anytime</p>
          <div className="mt-10 flex justify-center">
            <Cta />
          </div>
          <p className="mt-10 text-lg">
            Or save money with an{" "}
            <a href="#plans" className="text-[#065fd4] dark:text-[#3ea6ff]">
              annual, family or student plan
            </a>
          </p>
          <p className="mx-auto mt-10 max-w-[640px] text-xs leading-[18px] text-[#606060] dark:text-[#aaa]">
            You&apos;ll be reminded 7 days before your trial ends. Recurring billing. Free trial for eligible new members only.
            <br />
            {restrictions} Have questions?{" "}
            <a href="https://support.google.com/youtube/?p=CA_ARL_Main" target="_blank" rel="noreferrer" className="text-[#065fd4] dark:text-[#3ea6ff]">
              Contact us
            </a>
            .
          </p>
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-[1280px] scroll-mt-20 px-6 py-12 text-center">
        <h2 className={`${head} text-[56px] leading-tight`}>Join over 150 million Premium members</h2>
        <div className="mt-16 grid gap-8 text-left md:grid-cols-3">
          <Plan icon={<Icon name="account" />} name="Individual">
            <PageSuspense
              fallback={
                <IndividualChoice
                  access="signedOut"
                  monthly={<Price period="Monthly" price="$15.99/month" line="1-month trial for $0" note={<>Free trial for eligible new members only. {restrictions}</>} />}
                  annual={<Price period="Annual" price="12 months for $159.99" line="Save 15% vs. monthly plan" note={<>Doesn&apos;t automatically renew. {restrictions}</>} />}
                />
              }
            >
              <Individual
                monthly={<Price period="Monthly" price="$15.99/month" line="1-month trial for $0" note={<>Free trial for eligible new members only. {restrictions}</>} />}
                annual={<Price period="Annual" price="12 months for $159.99" line="Save 15% vs. monthly plan" note={<>Doesn&apos;t automatically renew. {restrictions}</>} />}
              />
            </PageSuspense>
          </Plan>
          <Plan icon={FAMILY} name="Family">
            <Price
              period="Monthly"
              price="$26.99/month"
              line="1-month trial for $0"
              note={<>Add up to 5 family members (ages 13+) in your household. Free trial for eligible new members only. {restrictions}</>}
            />
            <div className="mt-auto pt-4">
              <Cta plan="family" light wide />
            </div>
          </Plan>
          <Plan icon={STUDENT} name="Student">
            <Price
              period="Monthly"
              price="$8.99/month"
              line="1-month trial for $0"
              note={<>Eligible students only. Annual verification required. Free trial for eligible new members only. {restrictions}</>}
            />
            <div className="mt-auto pt-4">
              <Cta plan="student" light wide />
            </div>
          </Plan>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-6 py-16 text-center">
        <h2 className={`${head} text-[56px] leading-tight`}>Save 44% with Premium Lite*</h2>
        <p className="mx-auto mt-6 max-w-[520px] text-lg text-[#606060] dark:text-[#aaa]">
          Premium Lite is a lower-priced membership that offers ad-free streaming, background play, and downloads on most videos
        </p>
        <div className="mx-auto mt-12 max-w-[400px] text-left">
          <Plan icon={<Icon name="playSmall" />} name="Premium Lite">
            <Price period="Monthly" price="$8.99/month" line="1-month trial for $0" note={null} />
            <ul className="space-y-3 px-1 pb-4 text-sm">
              {["Most videos ad-free", "Background play most videos", "Download most videos"].map((perk) => (
                <li key={perk} className="flex items-center gap-3">
                  {CHECK}
                  {perk}
                </li>
              ))}
              <li className="flex items-center gap-3 text-[#606060] line-through dark:text-[#aaa]">
                {CROSS}
                Ad-free YouTube Music
              </li>
            </ul>
            <p className="px-1 pb-4 text-xs leading-[18px] text-[#606060] dark:text-[#aaa]">
              Premium Lite benefits available on most non-music content, excluding Shorts. Ads may appear when you search or browse.{" "}
              <a href="https://support.google.com/youtube/answer/15968883#background_play" target="_blank" rel="noreferrer" className="text-[#065fd4] dark:text-[#3ea6ff]">
                Learn more.
              </a>
            </p>
            <Cta plan="lite" light wide />
          </Plan>
          <p className="mt-6 text-center text-xs text-[#606060] dark:text-[#aaa]">*44% cheaper than the Premium Monthly Individual plan</p>
        </div>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-16">
        <h2 className={`${head} text-center text-[56px] leading-tight`}>Exclusive features only on Premium</h2>
        <div className="mt-12 grid gap-10 sm:grid-cols-2">
          {FEATURES.map(([title, text]) => (
            <div key={title}>
              <h3 className={`${head} text-[28px] leading-tight`}>{title}</h3>
              <p className="mt-3 text-lg text-[#606060] dark:text-[#aaa]">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-16">
        <h2 className={`${head} text-center text-[56px] leading-tight`}>Compare memberships</h2>
        <div className="mt-12 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="align-bottom">
                <th className="w-2/5" />
                <th className="px-4 pb-6 text-center">
                  <span className="block text-xl font-medium">YouTube</span>
                </th>
                {(
                  [
                    ["Premium Lite", "$8.99/mo", "lite"],
                    ["Premium", "$15.99/mo", "individual"],
                  ] as const
                ).map(([name, price, plan]) => (
                  <th key={name} className="px-4 pb-6 text-center font-normal">
                    <span className="inline-block rounded-full bg-[#def1ff] px-2 text-xs font-medium text-[#065fd4] dark:bg-[#263850] dark:text-[#3ea6ff]">New</span>
                    <span className={`${head} mt-2 block text-2xl`}>{name}</span>
                    <span className="block text-lg">{price}</span>
                    <span className="block text-xs text-[#606060] dark:text-[#aaa]">Cancel anytime</span>
                    <Cta plan={plan} link />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([label, ...cells]) => (
                <tr key={label} className="border-t border-black/10 dark:border-white/10">
                  <td className="py-4 pr-4 text-base">{label}</td>
                  {cells.map((cell, i) => (
                    <td key={i} className="px-4 py-4 text-center text-[#606060] dark:text-[#aaa]">
                      <span className="inline-flex justify-center">{cell ?? "–"}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-xs leading-[18px] text-[#606060] dark:text-[#aaa]">
          *About features on Premium Lite: Premium Lite benefits available on most non-music content, excluding Shorts. Ads may appear when you search or browse.
        </p>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-16">
        <h2 className={`${head} text-center text-[56px] leading-tight`}>Choose the Premium that works for you</h2>
        <div className="mt-10 grid gap-8 text-lg text-[#606060] sm:grid-cols-2 dark:text-[#aaa]">
          <p>Premium is all of YouTube and YouTube Music ad-free, offline, and in the background. Enjoy every Premium feature across all content types.</p>
          <p>
            Premium Lite is a good fit for you if you mainly watch creator content. Music videos, concerts, and songs may still have ads and won&apos;t be available offline or in the background.
          </p>
        </div>
      </section>

      <section className="px-6 pt-16 pb-24 text-center">
        <h2 className={`${head} text-[56px] leading-tight`}>Ready to try Premium?</h2>
        <p className="mt-6 text-lg">1-month trial for $0 • Then $15.99/month • Cancel anytime</p>
        <div className="mt-10 flex justify-center">
          <Cta />
        </div>
      </section>
    </div>
  );
}
