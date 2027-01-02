import type { AdState } from "./adTypes";
import type { ClaimState } from "./copyrightTypes";

export type Notice = { tone: "red" | "yellow" | "gray"; label: string; cause: string; impact: string; link?: [href: string, label: string] };

export type Noticed = { id: string; copyright: ClaimState; ageRestricted: boolean; madeForKids: boolean; ads: AdState };

export function noticesFor(v: Noticed, partner: boolean): Notice[] {
  const ads: Notice["link"] = [`/studio/video/${v.id}/monetization`, "Review"];
  const claims: Notice["link"] = [`/studio/video/${v.id}/copyright`, "See details"];
  const list: (Notice | false)[] = [
    v.copyright === "removed" && { tone: "red", label: "Copyright", cause: "Copyright removal request", impact: "This video was removed and can't be watched on YouTube.", link: claims },
    v.copyright === "blocked" && { tone: "red", label: "Terms and policies", cause: "Copy of a removed video", impact: "This video can't be watched on YouTube.", link: claims },
    v.copyright === "claim_blocked" && { tone: "red", label: "Claims", cause: "Content ID claim", impact: "This video is blocked and can't be watched on YouTube.", link: claims },
    v.copyright === "claimed" && { tone: "yellow", label: "Claims", cause: "Content ID claim", impact: "Video cannot be monetized. This isn't a copyright strike.", link: claims },
    v.copyright === "scheduled" && { tone: "yellow", label: "Copyright", cause: "Pending takedown", impact: "This video will be removed within 7 days unless you delete it.", link: claims },
    v.ageRestricted && { tone: "yellow", label: "Viewable by 18+", cause: "Age restriction", impact: "Viewers must be signed in and over 18 to watch this video." },
    partner && v.ads === "limited" && { tone: "yellow", label: "Limited ad earnings", cause: "Ad suitability", impact: "Most advertisers won't show ads on this video.", link: ads },
    partner && v.ads === "off" && { tone: "gray", label: "No ad earnings", cause: "Ads are turned off", impact: "This video doesn't earn money from ads.", link: ads },
    v.madeForKids && { tone: "gray", label: "Made for kids", cause: "Audience setting", impact: "Comments, personalized ads and some other features aren't available." },
  ];
  return list.filter((n): n is Notice => Boolean(n));
}
