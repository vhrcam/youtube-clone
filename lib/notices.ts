import type { AdState } from "./adTypes";

export type Notice = { tone: "red" | "yellow" | "gray"; label: string; cause: string; impact: string; href?: string };

export type Noticed = { id: string; copyright: "scheduled" | "removed" | null; ageRestricted: boolean; madeForKids: boolean; ads: AdState };

export function noticesFor(v: Noticed, partner: boolean): Notice[] {
  const ads = `/studio/video/${v.id}/monetization`;
  const list: (Notice | false)[] = [
    v.copyright === "removed" && { tone: "red", label: "Removed", cause: "Copyright removal request", impact: "This video can't be watched on YouTube." },
    v.copyright === "scheduled" && { tone: "yellow", label: "Removal scheduled", cause: "Copyright removal request", impact: "This video will be removed in 7 days." },
    v.ageRestricted && { tone: "yellow", label: "Viewable by 18+", cause: "Age restriction", impact: "Viewers must be signed in and over 18 to watch this video." },
    partner && v.ads === "limited" && { tone: "yellow", label: "Limited ad earnings", cause: "Ad suitability", impact: "Most advertisers won't show ads on this video.", href: ads },
    partner && v.ads === "off" && { tone: "gray", label: "No ad earnings", cause: "Ads are turned off", impact: "This video doesn't earn money from ads.", href: ads },
    v.madeForKids && { tone: "gray", label: "Made for kids", cause: "Audience setting", impact: "Comments, personalized ads and some other features aren't available." },
  ];
  return list.filter((n): n is Notice => Boolean(n));
}
