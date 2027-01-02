import Link from "next/link";
import Logo from "@/components/Logo";

type Action = "home" | "signin" | "watch" | "learn";

const SCREENS = {
  gone: ["Video unavailable", "This video is unavailable", "home"],
  private: ["Private video", "If the owner of this video has granted you access, please sign in.", "signin"],
  closed: ["Video unavailable", "This video is private", "home"],
  copyright: ["Video unavailable", "This video is no longer available due to a copyright claim by {by}", "home"],
  claimed: ["Video unavailable", "This video contains content from {by}, who has blocked it on copyright grounds", "home"],
  processing: ["Video unavailable", "We're processing this video. Check back later.", "home"],
  recording: ["Video unavailable", "This live stream recording is not available.", "home"],
  clip: ["Video unavailable", "This clip isn't available anymore", "home"],
  members: ["Video unavailable", "Join this channel to get access to members-only content like this video, and other exclusive perks.", "home"],
  restricted: ["Video unavailable", "This video is unavailable with Restricted Mode enabled. To view this video, you will need to disable Restricted Mode."],
  age: ["Sign in to confirm your age", "This video may be inappropriate for some users.", "signin"],
  young: ["Sorry, this content is age-restricted", "", "home"],
  embedGone: ["This video is unavailable", ""],
  embedPrivate: ["This video is private", "If the owner of this video has granted you access, please sign in.", "signin"],
  embedCopyright: ["Video unavailable", "This video is no longer available due to a copyright claim by {by}"],
  embedClaimed: ["Video unavailable", "This video contains content from {by}, who has blocked it on copyright grounds"],
  embedMembers: ["Video unavailable", "Join this channel to get access to members-only content like this video, and other exclusive perks.", "watch"],
  embedPaid: ["Video unavailable", "This video requires payment to watch", "watch"],
  embedOff: ["Video unavailable", "Playback on other websites has been disabled by the video owner", "watch"],
  embedAge: ["Sorry, this content is age-restricted", "This video is age-restricted and only available on YouTube", "watch", "learn"],
} satisfies Record<string, [title: string, text: string, ...actions: Action[]]>;

export type Screen = keyof typeof SCREENS;

const LABELS: Record<Action, string> = { home: "Go to Home", signin: "Sign in", watch: "Watch on YouTube", learn: "Learn more" };

export default function Interstitial({ screen, path, by, embed = false }: { screen: Screen; path: string; by?: string; embed?: boolean }) {
  const [title, text, ...actions]: [string, string, ...Action[]] = SCREENS[screen];
  const links: Record<Action, string> = { home: "/", signin: `/signin?next=${encodeURIComponent(path)}`, watch: path, learn: "https://support.google.com/youtube/answer/2802167" };
  const size = screen === "age" ? "h-12 px-5 text-lg" : `${embed ? "h-9" : "h-10"} px-4 text-sm`;
  return (
    <div className={`absolute inset-0 flex flex-col items-start justify-center gap-4 bg-[#0f0f0f] pt-2 pl-[12%] text-white ${actions.length ? "" : "pb-4"}`}>
      <span className="absolute inset-0 bg-[linear-gradient(90deg,transparent_35%,rgba(170,9,170,0.2)_0,rgba(169,0,255,0.2)_84%,rgba(254,70,160,0.2))] [mask:radial-gradient(27%_58%_at_77%_50%,#0f0f0f_0,transparent_100%)_no-repeat]" />
      {embed && text && <Logo className="relative h-6 w-[106px]" />}
      <h1 className={`relative max-w-[76%] text-2xl font-bold ${embed ? "leading-8" : "leading-[34px]"}`}>{title}</h1>
      {text && <p className="relative max-w-[76%] text-sm leading-5 text-white/70">{text.replace("{by}", by ?? "")}</p>}
      {actions.length > 0 && (
        <div className="relative flex flex-wrap">
          {actions.map((action, i) => (
            <Link
              key={action}
              href={links[action]}
              target={embed ? "_blank" : undefined}
              className={`flex items-center rounded-full font-medium ${size} ${i ? "bg-white/10 hover:bg-white/20" : "bg-white text-[#0f0f0f] hover:bg-[#d9d9d9]"} ${i < actions.length - 1 ? "mr-2 mb-2" : ""}`}
            >
              {LABELS[action]}
            </Link>
          ))}
        </div>
      )}
      {screen === "restricted" && <span className="absolute right-5 bottom-3 text-sm leading-5 text-white/70">Error code: 151</span>}
    </div>
  );
}
