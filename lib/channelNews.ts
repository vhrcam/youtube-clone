export const CHANNEL_NEWS: Record<string, { text: string; href: string }> = {
  partner_eligible: { text: "Your channel is now eligible to apply to the YouTube Partner Program", href: "/studio/earn" },
  partner_accepted: { text: "Congratulations! Your channel was accepted into the YouTube Partner Program. Choose how you want to earn.", href: "/studio/earn" },
  partner_rejected: { text: "Your channel wasn't accepted into the YouTube Partner Program. See what you can do next.", href: "/studio/earn" },
  banner_gone: { text: "Your channel's banner video isn't available anymore. Choose a replacement video.", href: "/studio/customization" },
  podcast_ready: { text: "Your podcast is ready. Publish it so viewers can watch your episodes.", href: "/studio/content?tab=podcasts" },
};
