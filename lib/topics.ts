export const HIDDEN_TOPICS = "topics_off";

export type TopicPanel = { id: string; title: string; text: string; source: string; url: string };

const wikipedia = (title: string, text: string): TopicPanel => {
  const id = title.replaceAll(" ", "_");
  return { id, title, text, source: "Wikipedia", url: `https://en.wikipedia.org/wiki/${id}` };
};

const TOPICS: [match: RegExp, panel: TopicPanel][] = [
  [
    /\b(moon|lunar) landings?\b|\bland(ed|ing)? on the moon\b|\bapollo (program|missions?|[1-9]|1[0-7])\b/i,
    wikipedia(
      "Moon landing",
      "A Moon landing is the arrival of a crewed or robotic lander on the Moon. The first human-made object to touch the Moon was Luna 2 in 1959, and the first crewed mission to land on the Moon was Apollo 11 in 1969.",
    ),
  ],
  [
    /\bclimate (change|crisis)\b|\bglobal warming\b/i,
    wikipedia("Climate change", "Present-day climate change includes both global warming—the ongoing increase in global average temperature—and its wider effects on Earth's climate system."),
  ],
  [/\bflat[ -]earth(ers?)?\b/i, wikipedia("Flat Earth", "Flat Earth is an archaic and scientifically disproven conception of Earth's shape as a plane or disk.")],
  [
    /\bchem ?trails?\b/i,
    wikipedia(
      "Chemtrail conspiracy theory",
      'The chemtrail conspiracy theory is the erroneous belief that long-lasting condensation trails left in the sky by high-flying aircraft are actually "chemtrails" consisting of chemical or biological agents, sprayed for nefarious purposes undisclosed to the general public.',
    ),
  ],
  [
    /\bseptember 11(th)? attacks?\b|\bseptember 11(th)?,? 2001\b|\b9\/11\b(?!\/)/i,
    wikipedia(
      "September 11 attacks",
      "The September 11 attacks, colloquially known as 9/11, were a coordinated series of suicide attacks perpetrated by the Islamic terrorist organization al-Qaeda against the United States in 2001.",
    ),
  ],
];

export const topicPanel = (text: string) => TOPICS.find(([match]) => match.test(text))?.[1] ?? null;
