const BASIC = [/https?:\/\/|www\./i, /\b(kys|kill yourself|idiots?|morons?)\b/i];
const STRICT = [
  ...BASIC,
  /\b[\w-]+\.(com|net|org|io|co|tv|gg|me|ly)\b/i,
  /\b(stupid|dumb|ugly|trash|garbage|losers?|hate|sucks|shut up|damn|crap)\b/i,
  /(\d[ ().-]?){9}/,
  /(.)\1{4}/,
  /^(?=[^a-z]*[A-Z]{4})[^a-z]{15,}$/,
];

export const isRisky = (text: string, strict = false) => (strict ? STRICT : BASIC).some((pattern) => pattern.test(text));
