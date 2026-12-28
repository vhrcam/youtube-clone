const REPLIES: [RegExp, string[]][] = [
  [/\b(thank(s| you)|helpful|learned|finally understand|explains?|tips?|advice)\b/i, ["Glad you found it helpful!", "Appreciate the kind words! 💪"]],
  [/\b(new (sub|here)|just (subscribed|found)|first (time|video)|big fan|subscribed)\b/i, ["Thank you for the support! :)", "Glad to have you here! 🙌"]],
  [/\b(part (2|two)|more of|next (video|one|episode)|please (do|make|cover))\b/i, ["More on the way!", "Great idea!", "What should I cover next?"]],
  [/\?/, ["Good question!", "Not really", "What do you think?"]],
  [/\b(bad|worst|boring|wrong|disappoint\w*|quiet|loud|blurry|clickbait|confusing)\b/i, ["Thanks for the feedback", "Sorry about that!", "I'll fix that next time"]],
  [/\b(love|great|amazing|awesome|best|incredible|perfect|beautiful|unreal|good|fire|insane)\b|[❤🔥😍👏🙌🎉]/iu, ["Appreciate the kind words! 💪", "Thank you for the support! :)"]],
];

export const suggestionsFor = (text: string) => REPLIES.find(([pattern]) => pattern.test(text))?.[1] ?? ["Thanks for watching!", "Thank you for the support! :)"];
