export type Source = { nasa: string; size: "large" | "medium" } | { archive: string; file: string };

export type SeedChannel = {
  id: string;
  handle: string;
  name: string;
  email: string;
  first: string;
  last: string;
  description: string;
  verified?: boolean;
  subscribers: number;
  created: string;
  country?: string;
  links?: { title: string; url: string }[];
  avatar?: { video: string; at: number };
  banner?: { video: string; at: number };
};

export type SeedVideo = {
  id: string;
  channel: string;
  source: Source;
  title: string;
  description: string;
  tags: string[];
  category: string;
  published: string;
  views: number;
  likes: number;
  dislikes: number;
  captions?: boolean;
  short?: { start: number; length: number };
  thumb?: 1 | 2 | 3;
  license?: "cc";
};

export const PASSWORD = "test1234";

const NASA_CREDIT = "Footage: NASA Image and Video Library (public domain). NASA does not endorse this channel.";

export const CHANNELS: SeedChannel[] = [
  {
    id: "UCfJO2q_Ha28LcPaRVLQhKvQ",
    handle: "rileycarter",
    name: "Riley Carter",
    email: "tot@example.com",
    first: "Riley",
    last: "Carter",
    description: "Space nerd, early riser, occasional uploader.",
    subscribers: 12,
    created: "2023-05-20",
    country: "United States",
  },
  {
    id: "UCZZd1dlyLBLFcoqgpERYUcA",
    handle: "orbitdaily",
    name: "Orbit Daily",
    email: "orbitdaily@example.com",
    first: "Dana",
    last: "Whitfield",
    description:
      "Launches, landings and everything in between. Every video here is built from NASA's public footage, cut down to the moments worth rewatching.\n\nNew uploads most weeks.",
    verified: true,
    subscribers: 1_240_000,
    created: "2015-03-12",
    country: "United States",
    links: [{ title: "NASA Image and Video Library", url: "https://images.nasa.gov" }],
    avatar: { video: "93Zbzh1KQUc", at: 40 },
    banner: { video: "sOqwTc0K1K4", at: 60 },
  },
  {
    id: "UC0BGwico9APouibUIFFC4Fg",
    handle: "openmovienight",
    name: "Open Movie Night",
    email: "openmovienight@example.com",
    first: "Theo",
    last: "Marsh",
    description:
      "Open movies you're free to watch, share and remix. Every film on this channel is released under a Creative Commons license, and the credits are in each description.",
    verified: true,
    subscribers: 482_000,
    created: "2013-09-01",
    country: "Netherlands",
    links: [{ title: "Blender Studio", url: "https://studio.blender.org" }],
    avatar: { video: "N2RXDGmFj2g", at: 200 },
    banner: { video: "KyUKProDgJ0", at: 75 },
  },
];

export const PEOPLE: { first: string; last: string; handle: string }[] = [
  { first: "Maya", last: "Chen", handle: "mayachen" },
  { first: "Jordan", last: "Ellis", handle: "jordanellis" },
  { first: "Priya", last: "Raman", handle: "priyaraman" },
  { first: "Marcus", last: "Bell", handle: "marcusbell" },
  { first: "Sofia", last: "Alvarez", handle: "sofiaalvarez" },
  { first: "Ethan", last: "Brooks", handle: "ethanbrooks" },
  { first: "Hana", last: "Kim", handle: "hanakim" },
  { first: "Liam", last: "O'Connor", handle: "liamoconnor" },
  { first: "Zoe", last: "Martin", handle: "zoemartin" },
  { first: "Noah", last: "Patel", handle: "noahpatel" },
  { first: "Ava", last: "Thompson", handle: "avathompson" },
  { first: "Diego", last: "Ramos", handle: "diegoramos" },
  { first: "Grace", last: "Liu", handle: "graceliu" },
  { first: "Owen", last: "Gallagher", handle: "owengallagher" },
  { first: "Lena", last: "Fischer", handle: "lenafischer" },
  { first: "Sam", last: "Rivera", handle: "samrivera" },
];

const ARTEMIS_1 = { nasa: "Artemis I Launches to the Moon (Official NASA Recap)", size: "large" } as const;
const ARTEMIS_2_TRAILER = { nasa: "Around the Moon for All Humanity Artemis II (Official Launch Trailer)", size: "large" } as const;
const ARTEMIS_2_LAUNCH = { nasa: "KSC ART II Cause Way Launch low angle", size: "large" } as const;
const ARTEMIS_2_PAD = { nasa: "KSC-02032026-Artemis II_B Roll_and_Timelapes", size: "medium" } as const;
const ARTEMIS_2_ROLLOUT = { nasa: "KSC-20260117-MH-DNS01-0001-Artemis_II_Rollout_Timelapse_LC_39_Press_Site-M18870", size: "large" } as const;
const SINTEL = { archive: "Sintel", file: "sintel-2048-stereo.mp4" } as const;
const BUNNY = { archive: "BigBuckBunny_124", file: "Content/big_buck_bunny_720p_surround.mp4" } as const;

export const VIDEOS: SeedVideo[] = [
  {
    id: "ZSXkXAGHHEs",
    channel: "orbitdaily",
    source: ARTEMIS_1,
    captions: true,
    title: "Artemis I Launch Recap: Back to the Moon After 50 Years",
    description: `Fifty years after the last footprints on the Moon, Artemis I lifted off from Launch Pad 39B on November 16, 2022. This recap follows the final count, ignition and the climb over the Space Coast.

0:00 50 years later
0:15 Live on Launch Pad 39B
0:33 Go for launch
0:52 Ignition and liftoff
1:10 Climbing over the Space Coast
1:36 Why we explore
1:53 Orion flies free

${NASA_CREDIT}

#Artemis #NASA #SpaceLaunch`,
    tags: ["artemis", "artemis i", "nasa", "sls", "orion", "moon", "rocket launch"],
    category: "Science & Technology",
    published: "2022-11-17T14:00:00Z",
    views: 2_148_331,
    likes: 61_204,
    dislikes: 812,
    thumb: 2,
  },
  {
    id: "PkzECtjYeng",
    channel: "orbitdaily",
    source: ARTEMIS_2_TRAILER,
    captions: true,
    title: "Artemis II: Around the Moon for All Humanity (Launch Trailer)",
    description: `Four astronauts, one Orion capsule and a free-return trip around the Moon. The official launch trailer for Artemis II, the first crewed flight of the Artemis program.

${NASA_CREDIT}

#ArtemisII #NASA #Moon`,
    tags: ["artemis ii", "artemis 2", "nasa", "orion", "crewed mission", "moon"],
    category: "Science & Technology",
    published: "2026-03-31T16:00:00Z",
    views: 892_114,
    likes: 38_950,
    dislikes: 402,
    thumb: 2,
  },
  {
    id: "93Zbzh1KQUc",
    channel: "orbitdaily",
    source: ARTEMIS_2_LAUNCH,
    captions: true,
    title: "Artemis II Liftoff in Slow Motion: Causeway Camera (4K)",
    description: `The Space Launch System leaving Launch Pad 39B, filmed from a low camera on the causeway and slowed way down. Turn the volume up.

${NASA_CREDIT}

#ArtemisII #SlowMotion #RocketLaunch`,
    tags: ["artemis ii launch", "slow motion", "sls", "rocket launch", "4k", "kennedy space center"],
    category: "Science & Technology",
    published: "2026-04-02T13:00:00Z",
    views: 3_402_877,
    likes: 142_380,
    dislikes: 1_102,
    thumb: 2,
  },
  {
    id: "sOqwTc0K1K4",
    channel: "orbitdaily",
    source: ARTEMIS_2_PAD,
    captions: true,
    title: "Artemis II on the Pad: B-Roll and Timelapses",
    description: `SLS and Orion standing on Launch Pad 39B weeks before the Artemis II launch: close-ups, sunsets and timelapses of the pad at work.

${NASA_CREDIT}

#ArtemisII #KennedySpaceCenter #Timelapse`,
    tags: ["artemis ii", "launch pad 39b", "timelapse", "b-roll", "nasa"],
    category: "Science & Technology",
    published: "2026-02-04T18:30:00Z",
    views: 418_220,
    likes: 15_877,
    dislikes: 190,
    thumb: 1,
  },
  {
    id: "N2RXDGmFj2g",
    channel: "openmovienight",
    source: SINTEL,
    license: "cc",
    title: "Sintel: Full Short Film (Blender Foundation)",
    description: `A lonely young woman, Sintel, helps and befriends a baby dragon she calls Scales. When an adult dragon snatches him away, she sets out on a long and dangerous search to bring him home.

0:00 The storm
1:34 The shaman's hut
2:36 A wounded dragon
4:23 Scales
5:30 Taken
6:50 The long road
9:00 The dragon's lair
11:13 What remains
12:22 Credits

Sintel © copyright Blender Foundation | durian.blender.org
Released under the Creative Commons Attribution 3.0 license.

#Sintel #ShortFilm #Animation`,
    tags: ["sintel", "blender", "short film", "animation", "dragon", "open movie"],
    category: "Film & Animation",
    published: "2024-12-02T19:00:00Z",
    views: 5_611_402,
    likes: 187_330,
    dislikes: 2_210,
    thumb: 2,
  },
  {
    id: "KyUKProDgJ0",
    channel: "openmovienight",
    source: BUNNY,
    license: "cc",
    title: "Big Buck Bunny: Full Animated Short (HD)",
    description: `A day in the life of Big Buck Bunny, a gentle giant whose quiet morning gets ruined by three troublemaking rodents. Then he gets even.

Big Buck Bunny © copyright 2008, Blender Foundation | www.bigbuckbunny.org
Licensed under the Creative Commons Attribution 3.0 license.

#BigBuckBunny #Animation #ShortFilm`,
    tags: ["big buck bunny", "blender", "animation", "short film", "cartoon", "open movie"],
    category: "Film & Animation",
    published: "2024-06-14T17:00:00Z",
    views: 11_204_557,
    likes: 254_118,
    dislikes: 3_870,
    thumb: 1,
  },
  {
    id: "qspHEl85qQE",
    channel: "orbitdaily",
    source: ARTEMIS_2_LAUNCH,
    short: { start: 25, length: 45 },
    title: "The moment SLS clears the tower 🚀 #artemis #shorts",
    description: `${NASA_CREDIT}`,
    tags: ["shorts", "artemis ii", "rocket launch"],
    category: "Science & Technology",
    published: "2026-11-28T15:00:00Z",
    views: 1_873_005,
    likes: 96_400,
    dislikes: 0,
  },
  {
    id: "uoyIU36y2K8",
    channel: "openmovienight",
    source: BUNNY,
    short: { start: 330, length: 40 },
    title: "When the bullies pick the wrong bunny 🐰 #shorts",
    description: "From Big Buck Bunny © copyright 2008, Blender Foundation | www.bigbuckbunny.org (CC BY 3.0).",
    tags: ["shorts", "big buck bunny", "animation"],
    category: "Film & Animation",
    published: "2026-12-05T20:00:00Z",
    views: 642_118,
    likes: 31_902,
    dislikes: 0,
  },
  {
    id: "3gSOUmM6MMA",
    channel: "openmovienight",
    source: SINTEL,
    short: { start: 170, length: 50 },
    title: "She found a baby dragon 🐉 #sintel #shorts",
    description: "From Sintel © copyright Blender Foundation | durian.blender.org (CC BY 3.0).",
    tags: ["shorts", "sintel", "dragon", "animation"],
    category: "Film & Animation",
    published: "2026-12-09T18:00:00Z",
    views: 88_412,
    likes: 5_310,
    dislikes: 0,
  },
  {
    id: "22p6UXO6BY0",
    channel: "rileycarter",
    source: ARTEMIS_2_ROLLOUT,
    short: { start: 0, length: 12 },
    title: "4 am rollout. Worth it.",
    description: "Artemis II rolling out to the pad. Timelapse: NASA (public domain).",
    tags: ["artemis", "rollout", "timelapse"],
    category: "People & Blogs",
    published: "2026-01-18T11:00:00Z",
    views: 214,
    likes: 19,
    dislikes: 0,
  },
];
