const INSULTS = /\b(kys|kill yourself|idiots?|morons?)\b/i;
const RUDE = /\b(stupid|dumb|ugly|losers?|shut up|pathetic|you suck)\b/i;
const BASIC = [/https?:\/\/|www\./i, INSULTS];
const STRICT = [...BASIC, RUDE, /\b[\w-]+\.(com|net|org|io|co|tv|gg|me|ly)\b/i, /\b(trash|garbage|hate|sucks|damn|crap)\b/i, /(\d[ ().-]?){9}/, /(.)\1{4}/, /^(?=[^a-z]*[A-Z]{4})[^a-z]{15,}$/];

export const isRisky = (text: string, strict = false) => (strict ? STRICT : BASIC).some((pattern) => pattern.test(text));
export const mayOffend = (text: string) => INSULTS.test(text) || RUDE.test(text);
