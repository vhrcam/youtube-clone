export type Source = { nasa: string; size: "large" | "medium" } | { archive: string; file: string } | { commons: string; height?: number };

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
  icon?: "music" | "sports" | "shopping" | "movies";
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
  fresh?: number;
  views: number;
  likes: number;
  dislikes: number;
  captions?: boolean;
  short?: { start: number; length: number };
  cuts?: [start: number, length: number][];
  thumb?: 1 | 2 | 3;
  license?: "cc";
  live?: boolean;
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
  {
    id: "UC0Gj1oFXpLKq5AGMj0hVhXw",
    handle: "aboveearth",
    name: "Above Earth",
    email: "aboveearth@example.com",
    first: "Nora",
    last: "Lindqvist",
    description: "Our planet from 400 km up. Timelapses, storms and city lights filmed from the International Space Station, from NASA's public archive.",
    verified: true,
    subscribers: 286_000,
    created: "2017-06-02",
    country: "Sweden",
    links: [{ title: "NASA Image and Video Library", url: "https://images.nasa.gov" }],
    avatar: { video: "eMUSL_bzDr8", at: 60 },
    banner: { video: "eDLZ9048quc", at: 200 },
  },
  {
    id: "UCnr_Cm0hNHK-7vCAMo-tYJQ",
    handle: "deepfield",
    name: "Deep Field",
    email: "deepfield@example.com",
    first: "Felix",
    last: "Okafor",
    description: "Telescopes, galaxies and the instruments that see them. Short explainers built from NASA's public footage.",
    verified: true,
    subscribers: 731_000,
    created: "2016-02-14",
    country: "United Kingdom",
    avatar: { video: "nYsVeeK7GzI", at: 40 },
    banner: { video: "3O2FoyNgAtc", at: 90 },
  },
  {
    id: "UC6QDB7eOMQ2wOWWT7dVxQSw",
    handle: "redplanetfiles",
    name: "Red Planet Files",
    email: "redplanetfiles@example.com",
    first: "Inés",
    last: "Moreau",
    description: "Everything Mars: rovers, helicopters and the science of the red planet.",
    subscribers: 158_000,
    created: "2019-08-20",
    country: "France",
    avatar: { video: "KxIQg3YKCKw", at: 30 },
    banner: { video: "KxIQg3YKCKw", at: 75 },
  },
  {
    id: "UCQXK2MGUnQC7uxN0thchMxw",
    handle: "flightline",
    name: "Flight Line",
    email: "flightline@example.com",
    first: "Cal",
    last: "Brennan",
    description: "Experimental aircraft, flight tests and the people who fly them.",
    subscribers: 94_300,
    created: "2018-11-05",
    country: "United States",
    avatar: { video: "LwGL1-5IjAA", at: 50 },
    banner: { video: "LwGL1-5IjAA", at: 120 },
  },
  {
    id: "UCmhVOdr8f6nrecLBicSJn3t",
    handle: "openstage",
    name: "Open Stage",
    email: "openstage@example.com",
    first: "Kofi",
    last: "Mensah",
    description:
      "Live sets, recitals and gala nights, filmed from the front row. Every performance here was shared under a Creative Commons license by the people who filmed it.\n\nNew uploads every week.",
    verified: true,
    subscribers: 486_000,
    created: "2016-11-02",
    country: "Ghana",
    links: [{ title: "Wikimedia Commons", url: "https://commons.wikimedia.org" }],
    avatar: { video: "vUrgV9W-Or1", at: 40 },
    banner: { video: "WtpBIig6TDN", at: 60 },
  },
  {
    id: "UCRjuxYKU8qMlmsIHEuu5ktf",
    handle: "freeplay",
    name: "Free Play",
    email: "freeplay@example.com",
    first: "Nico",
    last: "Vogt",
    description: "Open-source games, played start to finish. Mazes, mods and new releases from Minetest, now called Luanti.",
    subscribers: 128_000,
    created: "2019-06-21",
    country: "Germany",
    links: [{ title: "Luanti", url: "https://www.luanti.org" }],
    avatar: { video: "U6uvUBuzz1m", at: 120 },
    banner: { video: "SVry9l-EHxk", at: 40 },
  },
  {
    id: "UCVq7ZYV3hVQuxYWlohsd9GV",
    handle: "matchdayarchive",
    name: "Matchday Archive",
    email: "matchdayarchive@example.com",
    first: "Pieter",
    last: "de Graaf",
    description:
      "Football and basketball from the newsreel era. Match footage from the Netherlands, 1923 to 1958, from the weekly Polygoon newsreels.",
    verified: true,
    subscribers: 312_000,
    created: "2014-08-30",
    country: "Netherlands",
    links: [{ title: "Netherlands Institute for Sound & Vision", url: "https://www.beeldengeluid.nl" }],
    avatar: { video: "YBd3ZBE-KMs", at: 60 },
    banner: { video: "hCAsUPu27r2", at: 30 },
  },
  {
    id: "UC1_WIeGEeN5BBgkfcG7um_C",
    handle: "runwayarchive",
    name: "Runway Archive",
    email: "runwayarchive@example.com",
    first: "Celine",
    last: "Moreau",
    description: "Fashion shows from the 1930s and 40s: Paris houses, menswear and jewelry, as the newsreels saw them.",
    subscribers: 74_300,
    created: "2018-02-14",
    country: "France",
    links: [{ title: "Netherlands Institute for Sound & Vision", url: "https://www.beeldengeluid.nl" }],
    avatar: { video: "EkQJem5m-PQ", at: 20 },
    banner: { video: "JIBaz2P5u08", at: 20 },
  },
  {
    id: "UCLRVxyQuoBp2GxcXQgVF71d",
    handle: "spacedesk",
    name: "Space Desk",
    email: "spacedesk@example.com",
    first: "Ruth",
    last: "Okafor",
    description:
      "Space news without the hype. Station updates, mission news and what to look for in the night sky, built from NASA's public footage.",
    verified: true,
    subscribers: 905_000,
    created: "2013-05-06",
    country: "United States",
    links: [{ title: "NASA Image and Video Library", url: "https://images.nasa.gov" }],
    avatar: { video: "A513ft69PIF", at: 20 },
    banner: { video: "nZ1Ka9QhWRu", at: 30 },
  },
  {
    id: "UCMv90JtCFj0qCsoXqWfQl-P",
    handle: "planettalk",
    name: "Planet Talk",
    email: "planettalk@example.com",
    first: "Ines",
    last: "Duarte",
    description: "Long conversations about space science with the people who do it. New episodes every other week.",
    subscribers: 58_200,
    created: "2020-04-01",
    country: "United States",
    links: [{ title: "NASA Image and Video Library", url: "https://images.nasa.gov" }],
    avatar: { video: "l5EZbb-XhaZ", at: 30 },
    banner: { video: "ROFMgl8ycCp", at: 60 },
  },
  {
    id: "UClgRkhTL3_hImCAmdLfDE4g",
    handle: "moviesandtv",
    name: "Movies & TV",
    email: "movies@topics.example.com",
    first: "Movies",
    last: "",
    description: "Classic films to buy, rent or watch free with ads.",
    verified: true,
    subscribers: 1_840_000,
    created: "2015-03-17",
    icon: "movies",
  },
  {
    id: "UC-9-kyTW8ZkZNDHQJ6FgpwQ",
    handle: "music",
    name: "Music",
    email: "music@topics.example.com",
    first: "Music",
    last: "",
    description: "Music on YouTube, from new releases to live performances.",
    subscribers: 2_140_000,
    created: "2013-09-26",
    icon: "music",
  },
  {
    id: "UCEgdi0XIXXZ-qJOFPf4JSKw",
    handle: "sports",
    name: "Sports",
    email: "sports@topics.example.com",
    first: "Sports",
    last: "",
    description: "Highlights, classic matches and live sports on YouTube.",
    subscribers: 1_020_000,
    created: "2013-09-26",
    icon: "sports",
  },
  {
    id: "UCkYQyvc_i9hXEo4xic9Hh2g",
    handle: "shopping",
    name: "Shopping",
    email: "shopping@topics.example.com",
    first: "Shopping",
    last: "",
    description: "Reviews, unboxings and products from creators you watch.",
    subscribers: 386_000,
    created: "2020-11-10",
    icon: "shopping",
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
const BUNNY = { archive: "BBB-1080Pp", file: "1080.mp4" } as const;
const EARTH_VIEWS = { nasa: "Earth Views from the International Space Station", size: "large" } as const;
const FRANKLIN = { nasa: "Expedition_69_Space_Station_Flies_Over_Hurricane_Franklin_Replay", size: "large" } as const;
const HURRICANES = { nasa: "GSFC_20171004_m12738_RapidIntensification", size: "large" } as const;
const WEBB = { nasa: "James_Webb_Space_Telescope__An_Overview_1080", size: "large" } as const;
const WEBB_FACTS = { nasa: "12395-Top_Ten_JWST_Facts_H264", size: "large" } as const;
const WEBB_WAIT = { nasa: "12987-Worth_the_Wait", size: "large" } as const;
const INGENUITY = { nasa: "JPL-20240201-TECHf-0001-Mars Report Ingenuity", size: "large" } as const;
const INGENUITY_4 = { nasa: "JPL-20210430-TECHs-0002-Ingenuity 4th Flight Recap", size: "large" } as const;
const PERSEVERANCE = { nasa: "JPL-20210218-M2020f-0003-Perseverance Landing Wrap v2", size: "large" } as const;
const X59 = { nasa: "AFRC-2026-14579-X-59_Flight2_B-Roll_V2_3-20-26", size: "large" } as const;
const ARTEMIS_3_CORE = { nasa: "KSC-20260428-RV-FMX01_Artemis_III_Core_Stage_Arrival_at_VAB_Timelapse-WON_M20626_1", size: "large" } as const;
const COSMOS = { archive: "CosmosLaundromatFirstCycle", file: "Cosmos Laundromat - First Cycle (1080p).mp4" } as const;
const CAMINANDES = { archive: "Caminandes2GranDillama", file: "02_gran_dillama_1080p.mp4" } as const;
const SHERLOCK_JR = { archive: "sherlockjr1924_201909", file: "Sherlock Jr. - Buster Keaton (1924) HD [720p].mp4" } as const;
const TRIP_TO_THE_MOON = { archive: "ATripToTheMoon20Fps", file: "TripToTheMoon20Fps.mp4" } as const;
const TRAIN_ROBBERY = { archive: "TheGreatTrainRobbery1903", file: "TheGreatTrainRobbery1903.mp4" } as const;
const SPRING = { archive: "spring_blenderopenmovie", file: "Spring - Blender Open Movie - YouTube.mkv" } as const;

const POLYGOON = "Footage: Polygoon Hollands Nieuws newsreel, Netherlands Institute for Sound & Vision, via Wikimedia Commons (public domain).";
const POLYGOON_CC = "Footage: Polygoon Hollands Nieuws newsreel, Netherlands Institute for Sound & Vision (Open Beelden), via Wikimedia Commons, CC BY-SA 3.0 NL.";
const commons = (who: string, license: string) => `Video by ${who}, via Wikimedia Commons, ${license}.`;

const AKOTOWAA_SET = { commons: "Akotowaa at the Vim Concert.ogv" } as const;
const AKOTOWAA = { commons: "Akotowaa performing at the Vim Concert.ogv" } as const;
const VIM_BAND = { commons: "Ghanaian musicians performing at the Vim Concert (2).ogv" } as const;
const BEETHOVEN = { commons: "Chicago Chamber Music Workshop Final Concert - Beethoven Trio No 1 in G.webm" } as const;
const CSARDAS = { commons: "Erkel Ferenc- Bánk bán – Csárdás.webm" } as const;
const PADADA = { commons: "Captain Darling - Padada (Live @ Roxxity).ogv" } as const;
const GLITCH = { commons: "Glitch by Wuzzy (Minetest), Beginning 2023.01.29 - 12.00.21.02.webm" } as const;
const CAVE_MAZE = { commons: "Labyrinth Minetest 5.6.1 Labyrinth cave hard 2023.01.06 - 12.34.16.05.webm" } as const;
const FIRST_MINUTES = { commons: "Minetest 5.6.1 2022.12.27 - 18.35.07.05, erste 8 Minuten, Teil 1 von 2.webm" } as const;
const LUANTI = { commons: "Luanti 5.10 Cambios y Novedades-Luanti.webm" } as const;
const CLUB_MAZE = { commons: "Labyrinth Minetest 5.6.1 Labyrinth club medium 2023.01.06 - 12.46.09.07.webm" } as const;
const NL_SCOTLAND = { commons: "INTERNATIONALE VOETBALWEDSTRIJD NEDERLAND - SCHOTLAND-PGM4011519.webm" } as const;
const NL_BELGIUM = { commons: "VOETBALWEDSTRIJD NEDERLAND-BELGIE-PGM4011601.webm" } as const;
const OLYMPIC_STADIUM = { commons: "INTERNATIONAAL VOETBAL-PGM4011542.webm" } as const;
const SCHOOL_FOOTBALL = { commons: "SCHOOLVOETBAL-PGM4011516.webm" } as const;
const GLOBETROTTERS = { commons: "The Harlem Globetrotters in Scheveningen.ogv" } as const;
const GERMANY_1923 = { commons: "Voetbalwedstrijd duitsland - holland-30257.ogv" } as const;
const CARLTON_GOWNS = { commons: "PARIJSE MODESHOW IN HET CARLTON HOTEL-PGM4011561.webm" } as const;
const MENSWEAR = { commons: "HERENMODESHOW-PGM4011554.webm" } as const;
const LANVIN = { commons: "MODESHOW-PGM4011598.webm" } as const;
const CARVAN = { commons: "Modeshow van het Franse huis Carvan in het Victoria Hotel-PGM4012029.webm" } as const;
const JEWELRY = { commons: "SHOW VAN ANTIEKE- EN MODERNE SIERADEN-PGM4011952.webm" } as const;

export const VIDEOS: SeedVideo[] = [
  {
    id: "qT8sKf3WzJU",
    channel: "moviesandtv",
    source: SHERLOCK_JR,
    title: "Sherlock Jr.",
    description: `A shy projectionist studies to be a detective, falls asleep at work and walks straight into the film he's showing.

Directed by and starring Buster Keaton, with Kathryn McGuire and Joe Keaton. Released in 1924 and now in the public domain in the United States.`,
    tags: ["sherlock jr", "buster keaton", "silent film", "comedy", "classic film", "movie"],
    category: "Film & Animation",
    published: "2026-11-20T17:00:00Z",
    views: 214_307,
    likes: 9_842,
    dislikes: 61,
  },
  {
    id: "bL5nYc9RxPo",
    channel: "moviesandtv",
    source: SHERLOCK_JR,
    cuts: [[895, 8], [1112, 8], [1652, 6], [2202, 10], [2414, 8]],
    title: "Sherlock Jr. (1924) - Trailer",
    description: "Buster Keaton dreams himself into the movies. Buy or rent Sherlock Jr. on YouTube.",
    tags: ["sherlock jr", "buster keaton", "trailer", "silent film"],
    category: "Film & Animation",
    published: "2026-11-13T17:00:00Z",
    views: 88_512,
    likes: 3_190,
    dislikes: 18,
  },
  {
    id: "e7HdMv2GkZs",
    channel: "moviesandtv",
    source: TRIP_TO_THE_MOON,
    title: "A Trip to the Moon",
    description: `Six astronomers climb into a shell, get fired from a giant cannon and land right in the Moon's eye.

Directed by Georges Méliès in 1902 and shown here tinted, at 20 frames per second.
Print: archive.org/details/ATripToTheMoon20Fps, Creative Commons Attribution 3.0.`,
    tags: ["a trip to the moon", "georges melies", "silent film", "science fiction", "classic film", "movie"],
    category: "Film & Animation",
    published: "2026-12-11T17:00:00Z",
    views: 131_076,
    likes: 6_204,
    dislikes: 27,
  },
  {
    id: "Wf4tJq6NaXi",
    channel: "moviesandtv",
    source: TRIP_TO_THE_MOON,
    cuts: [[262, 7], [342, 8], [398, 7], [470, 7], [576, 7]],
    title: "A Trip to the Moon (1902) - Trailer",
    description: "The film that put a rocket in the Moon's eye. Buy or rent A Trip to the Moon on YouTube.",
    tags: ["a trip to the moon", "georges melies", "trailer", "silent film"],
    category: "Film & Animation",
    published: "2026-12-04T17:00:00Z",
    views: 52_940,
    likes: 2_377,
    dislikes: 9,
  },
  {
    id: "u3PzRk8LsBc",
    channel: "moviesandtv",
    source: TRAIN_ROBBERY,
    title: "The Great Train Robbery",
    description: `Four bandits hold up a train, and a posse rides out after them.

Directed by Edwin S. Porter in 1903 and now in the public domain.`,
    tags: ["the great train robbery", "edwin s porter", "western", "silent film", "classic film", "movie"],
    category: "Film & Animation",
    published: "2026-10-02T16:00:00Z",
    views: 97_455,
    likes: 3_018,
    dislikes: 35,
  },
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
  {
    id: "eMUSL_bzDr8",
    channel: "aboveearth",
    source: EARTH_VIEWS,
    captions: true,
    title: "Earth From the Space Station: 3 Minutes of Calm",
    description: `Clouds, coastlines and city lights rolling past the cupola window of the International Space Station. No narration, just the view.

${NASA_CREDIT}

#Earth #ISS #Timelapse`,
    tags: ["earth", "iss", "international space station", "timelapse", "space", "relaxing"],
    category: "Science & Technology",
    published: "2025-08-14T15:00:00Z",
    views: 1_903_448,
    likes: 64_210,
    dislikes: 512,
    thumb: 2,
  },
  {
    id: "eDLZ9048quc",
    channel: "aboveearth",
    source: FRANKLIN,
    captions: true,
    live: true,
    title: "Flying Over Hurricane Franklin: Live View From the ISS",
    description: `The space station passes right over the eye of Hurricane Franklin in the Atlantic. This is the full pass as it was streamed live.

${NASA_CREDIT}

#Hurricane #ISS #Weather`,
    tags: ["hurricane", "hurricane franklin", "iss", "storm", "earth", "weather"],
    category: "Science & Technology",
    published: "2023-08-30T12:00:00Z",
    views: 640_517,
    likes: 18_330,
    dislikes: 240,
    thumb: 2,
  },
  {
    id: "x-9Vl0Yg4BU",
    channel: "aboveearth",
    source: HURRICANES,
    title: "Watch Three Hurricanes Explode in Strength From Space",
    description: `Satellite views of a run of storms that went from weak to major hurricanes in about a day, and why rapid intensification is so hard to forecast.

${NASA_CREDIT}

#Hurricane #Satellite #Weather`,
    tags: ["hurricane", "rapid intensification", "satellite", "storm", "weather", "earth"],
    category: "Science & Technology",
    published: "2024-09-10T18:00:00Z",
    views: 410_022,
    likes: 9_874,
    dislikes: 133,
    thumb: 2,
  },
  {
    id: "nYsVeeK7GzI",
    channel: "deepfield",
    source: WEBB,
    captions: true,
    title: "The James Webb Space Telescope, Explained in 3 Minutes",
    description: `What Webb is, why its mirror is gold, and how it sees the first galaxies in infrared, all in under three minutes.

${NASA_CREDIT}

#JWST #Webb #Astronomy`,
    tags: ["james webb space telescope", "jwst", "webb", "telescope", "astronomy", "space"],
    category: "Science & Technology",
    published: "2024-03-02T16:00:00Z",
    views: 2_704_381,
    likes: 97_105,
    dislikes: 1_020,
    thumb: 2,
  },
  {
    id: "3O2FoyNgAtc",
    channel: "deepfield",
    source: WEBB_FACTS,
    captions: true,
    title: "10 Facts About the Webb Telescope You Didn't Know",
    description: `From the size of the sunshield to how cold the instruments run: ten things about Webb that surprised us.

${NASA_CREDIT}

#JWST #Webb #Space`,
    tags: ["webb", "jwst", "telescope facts", "astronomy", "space"],
    category: "Science & Technology",
    published: "2024-11-19T17:30:00Z",
    views: 1_102_664,
    likes: 41_870,
    dislikes: 390,
    thumb: 2,
  },
  {
    id: "KxIQg3YKCKw",
    channel: "redplanetfiles",
    source: INGENUITY,
    captions: true,
    title: "Ingenuity's Most Extreme Flights on Mars",
    description: `The little helicopter that was supposed to fly five times ended up flying 72. These are its boldest flights.

${NASA_CREDIT}

#Mars #Ingenuity #NASA`,
    tags: ["mars", "ingenuity", "helicopter", "perseverance", "nasa", "space"],
    category: "Science & Technology",
    published: "2024-02-03T15:00:00Z",
    views: 870_219,
    likes: 30_455,
    dislikes: 288,
    thumb: 2,
  },
  {
    id: "fulHtnaYYTo",
    channel: "redplanetfiles",
    source: PERSEVERANCE,
    captions: true,
    title: "Touchdown on Mars: Perseverance Landing in 60 Seconds",
    description: `Mission control the moment Perseverance confirmed touchdown in Jezero Crater on February 18, 2021.

${NASA_CREDIT}

#Mars #Perseverance #NASA`,
    tags: ["mars", "perseverance", "landing", "jezero crater", "nasa", "rover"],
    category: "Science & Technology",
    published: "2021-02-19T14:00:00Z",
    views: 4_208_733,
    likes: 151_220,
    dislikes: 1_870,
    thumb: 2,
  },
  {
    id: "LwGL1-5IjAA",
    channel: "flightline",
    source: X59,
    captions: true,
    title: "X-59 Second Flight: NASA's Quiet Supersonic Jet Takes Off (4K)",
    description: `B-roll from the X-59's second test flight: taxi, takeoff, chase plane views and landing.

${NASA_CREDIT}

#X59 #Aviation #FlightTest`,
    tags: ["x-59", "quesst", "supersonic", "aviation", "flight test", "nasa"],
    category: "Autos & Vehicles",
    published: "2026-03-27T16:00:00Z",
    views: 1_315_904,
    likes: 48_002,
    dislikes: 410,
    thumb: 2,
  },
  {
    id: "Dbgn53hDrZU",
    channel: "orbitdaily",
    source: ARTEMIS_3_CORE,
    title: "Artemis III Core Stage Arrives at the VAB (Timelapse)",
    description: `The core stage for Artemis III rolls from the barge into the Vehicle Assembly Building, sped up.

${NASA_CREDIT}

#ArtemisIII #Timelapse #KennedySpaceCenter`,
    tags: ["artemis iii", "core stage", "vab", "timelapse", "sls", "nasa"],
    category: "Science & Technology",
    published: "2026-04-29T13:00:00Z",
    views: 520_377,
    likes: 21_004,
    dislikes: 150,
    thumb: 2,
  },
  {
    id: "5RhGQJBL_DY",
    channel: "openmovienight",
    source: COSMOS,
    license: "cc",
    title: "Cosmos Laundromat: First Cycle (Full Short Film)",
    description: `On a desolate island, a suicidal sheep named Franck meets a quirky salesman who offers him the gift of a lifetime.

Cosmos Laundromat © Blender Foundation | gooseberry.blender.org
Released under the Creative Commons Attribution 4.0 license.

#CosmosLaundromat #ShortFilm #Animation`,
    tags: ["cosmos laundromat", "blender", "short film", "animation", "open movie"],
    category: "Film & Animation",
    published: "2025-05-20T19:00:00Z",
    views: 3_311_090,
    likes: 120_455,
    dislikes: 2_010,
    thumb: 2,
  },
  {
    id: "cgkG14Wmqzk",
    channel: "openmovienight",
    source: CAMINANDES,
    license: "cc",
    title: "Caminandes 2: Gran Dillama",
    description: `Koro the llama wants the grass on the other side of the fence, and nothing in Patagonia is going to stop him.

Caminandes © Blender Foundation | caminandes.com
Released under the Creative Commons Attribution 3.0 license.

#Caminandes #Animation #Llama`,
    tags: ["caminandes", "llama", "blender", "animation", "cartoon", "short film"],
    category: "Film & Animation",
    published: "2025-09-12T17:00:00Z",
    views: 1_804_330,
    likes: 77_215,
    dislikes: 640,
    thumb: 2,
  },
  {
    id: "Aw7lXET9Pmk",
    channel: "openmovienight",
    source: SPRING,
    license: "cc",
    title: "Spring: Blender Open Movie (Full Film)",
    description: `A shepherd girl and her dog face ancient spirits to keep the cycle of life going.

Spring © Blender Animation Studio | cloud.blender.org/spring
Released under the Creative Commons Attribution 4.0 license.

#Spring #Blender #ShortFilm`,
    tags: ["spring", "blender", "short film", "animation", "open movie"],
    category: "Film & Animation",
    published: "2025-12-01T18:00:00Z",
    views: 2_204_718,
    likes: 95_330,
    dislikes: 880,
    thumb: 2,
  },
  {
    id: "ZSnEHpJ7-ZA",
    channel: "aboveearth",
    source: EARTH_VIEWS,
    short: { start: 60, length: 40 },
    title: "One orbit, 40 seconds 🌍 #iss #shorts",
    description: `${NASA_CREDIT}`,
    tags: ["shorts", "earth", "iss"],
    category: "Science & Technology",
    published: "2026-12-03T16:00:00Z",
    views: 402_118,
    likes: 22_970,
    dislikes: 0,
  },
  {
    id: "Lhmk1TE6Kjc",
    channel: "deepfield",
    source: WEBB_WAIT,
    short: { start: 0, length: 31 },
    title: "Was it worth the wait? 🔭 #webb #shorts",
    description: `${NASA_CREDIT}`,
    tags: ["shorts", "webb", "jwst"],
    category: "Science & Technology",
    published: "2026-11-30T17:00:00Z",
    views: 1_208_445,
    likes: 70_118,
    dislikes: 0,
  },
  {
    id: "n-zQv9Dfaqg",
    channel: "redplanetfiles",
    source: INGENUITY_4,
    short: { start: 0, length: 34 },
    title: "A helicopter. On Mars. 🚁 #shorts",
    description: `${NASA_CREDIT}`,
    tags: ["shorts", "mars", "ingenuity"],
    category: "Science & Technology",
    published: "2026-12-02T15:00:00Z",
    views: 2_590_006,
    likes: 140_552,
    dislikes: 0,
  },
  {
    id: "3X0puplv_Ss",
    channel: "flightline",
    source: X59,
    short: { start: 20, length: 40 },
    title: "NASA's quiet supersonic jet 👀 #x59 #shorts",
    description: `${NASA_CREDIT}`,
    tags: ["shorts", "x-59", "aviation"],
    category: "Autos & Vehicles",
    published: "2026-12-07T19:00:00Z",
    views: 318_744,
    likes: 15_207,
    dislikes: 0,
  },
  {
    id: "vUrgV9W-Or1",
    channel: "openstage",
    source: AKOTOWAA_SET,
    title: "Akotowaa: Full Spoken Word Set at the Vim Concert, Accra",
    description: `Ghanaian spoken word artist Akotowaa takes the stage at the Vim Concert at the Alliance Française in Accra, December 23, 2016. The full set, straight from the front row.

${commons("Celestinesucess", "CC BY-SA 4.0")}

#SpokenWord #Akotowaa #LiveMusic`,
    tags: ["akotowaa", "spoken word", "poetry", "live performance", "ghana", "accra"],
    category: "Music",
    published: "2026-11-28T18:00:00Z",
    views: 184_220,
    likes: 9_104,
    dislikes: 96,
    license: "cc",
  },
  {
    id: "t9WbSVEbAcv",
    channel: "openstage",
    source: AKOTOWAA,
    title: "Akotowaa Opens the Vim Concert | Spoken Word, Live",
    description: `The opening poem of the night. Akotowaa at the Vim Concert in Accra, December 2016.

${commons("Celestinesucess", "CC BY-SA 4.0")}`,
    tags: ["akotowaa", "spoken word", "poetry", "live performance", "ghana"],
    category: "Music",
    published: "2026-12-06T18:00:00Z",
    views: 62_417,
    likes: 3_380,
    dislikes: 21,
    license: "cc",
  },
  {
    id: "yOR-RiukC3Y",
    channel: "openstage",
    source: VIM_BAND,
    live: true,
    title: "Live From the Vim Concert: Ghanaian Musicians Jam Session",
    description: `We streamed the late set from the Vim Concert at the Alliance Française in Accra: drums, guitar and keys, no setlist.

${commons("Celestinesucess", "CC BY-SA 4.0")}`,
    tags: ["live music", "jam session", "ghana", "accra", "highlife", "concert"],
    category: "Music",
    published: "2026-12-11T20:00:00Z",
    views: 21_390,
    likes: 1_204,
    dislikes: 9,
    license: "cc",
  },
  {
    id: "atdeUkUFRCQ",
    channel: "openstage",
    source: BEETHOVEN,
    live: true,
    title: "Beethoven: String Trio in G Major, Op. 9 No. 1 (Live Recital)",
    description: `Adagio, then Allegro con brio. Young players from the Chicago Chamber Music Workshop close their final concert with Beethoven's first string trio.

${commons("MidwestYoungArtists", "CC BY 3.0")}

#Beethoven #ChamberMusic #ClassicalMusic`,
    tags: ["beethoven", "string trio", "chamber music", "classical music", "live recital", "violin", "cello"],
    category: "Music",
    published: "2026-12-03T01:00:00Z",
    views: 48_771,
    likes: 2_011,
    dislikes: 14,
    license: "cc",
  },
  {
    id: "WtpBIig6TDN",
    channel: "openstage",
    source: CSARDAS,
    title: "Erkel: Csárdás From Bánk bán | Gala Night at the Pesti Vigadó",
    description: `The csárdás from Ferenc Erkel's opera Bánk bán, performed at a charity gala organized by the Hungarian Academy of Arts at the Pesti Vigadó in Budapest, June 7, 2015.

${commons("Magyar Művészeti Akadémia (MMA)", "CC BY 3.0")}`,
    tags: ["erkel", "bánk bán", "csárdás", "opera", "hungary", "classical music", "dance"],
    category: "Music",
    published: "2026-10-19T17:00:00Z",
    views: 233_508,
    likes: 7_906,
    dislikes: 62,
    license: "cc",
  },
  {
    id: "XqyxR95qa8j",
    channel: "openstage",
    source: PADADA,
    title: "Captain Darling: Padada (Live at Roxxity)",
    description: `Captain Darling playing "Padada" live at Roxxity, September 2007. Small room, loud amps.

${commons("Pieter1983", "CC BY-SA 3.0")}`,
    tags: ["captain darling", "padada", "live", "indie rock", "concert"],
    category: "Music",
    published: "2025-07-02T19:00:00Z",
    views: 18_934,
    likes: 702,
    dislikes: 11,
    license: "cc",
  },
  {
    id: "us-S_rx7jm8",
    channel: "openstage",
    source: AKOTOWAA,
    short: { start: 12, length: 28 },
    title: "The line that stopped the room",
    description: `${commons("Celestinesucess", "CC BY-SA 4.0")}`,
    tags: ["shorts", "spoken word", "akotowaa"],
    category: "Music",
    published: "2026-12-12T16:00:00Z",
    views: 402_116,
    likes: 31_250,
    dislikes: 0,
    license: "cc",
  },
  {
    id: "U6uvUBuzz1m",
    channel: "freeplay",
    source: GLITCH,
    title: "Glitch: The Strangest Puzzle Game in Minetest | Full Opening",
    description: `Glitch drops you into a tube of broken data and lets you figure out the rest. Here's the opening, from the first fall to the first characters.

Glitch is a game by Wuzzy for Minetest (now Luanti), with music by Visager.
${commons("PantheraLeo1359531", "CC BY 4.0")}

#Minetest #Luanti #Glitch`,
    tags: ["minetest", "luanti", "glitch", "wuzzy", "puzzle game", "open source games", "gameplay"],
    category: "Gaming",
    published: "2026-12-09T15:00:00Z",
    views: 96_043,
    likes: 4_870,
    dislikes: 38,
    license: "cc",
  },
  {
    id: "C5ylRImKSpK",
    channel: "freeplay",
    source: CAVE_MAZE,
    title: "Can I Escape the Hardest Cave Maze? (Minetest Labyrinth)",
    description: `The cave maze on hard, in one run. No map, no torches beyond what the mod gives you.

Labyrinth is a game by ExeVirus, played in Minetest (now Luanti).
${commons("PantheraLeo1359531", "CC BY-SA 4.0")}`,
    tags: ["minetest", "luanti", "labyrinth", "maze", "cave", "gameplay", "open source games"],
    category: "Gaming",
    published: "2026-11-21T15:00:00Z",
    views: 141_502,
    likes: 6_190,
    dislikes: 77,
    license: "cc",
  },
  {
    id: "0cuxLTR7DnP",
    channel: "freeplay",
    source: FIRST_MINUTES,
    title: "Minetest: The First Five Minutes in a Brand-New World",
    description: `A fresh world with no mods: punching trees, the first tools and the first night. Recorded in 8K at 60 fps.

${commons("PantheraLeo1359531", "CC BY-SA 3.0")}`,
    tags: ["minetest", "luanti", "survival", "first night", "gameplay", "open source games", "8k"],
    category: "Gaming",
    published: "2026-08-14T15:00:00Z",
    views: 402_788,
    likes: 15_340,
    dislikes: 211,
    license: "cc",
  },
  {
    id: "c7GPfX5m3Iy",
    channel: "freeplay",
    source: LUANTI,
    title: "Luanti 5.10: What's New (Minetest Has a New Name)",
    description: `Minetest is now Luanti. A quick tour of what changed in version 5.10. Narration in Spanish.

${commons("Tux Animados", "CC BY 3.0")}`,
    tags: ["luanti", "minetest", "update", "patch notes", "open source games", "linux"],
    category: "Gaming",
    published: "2026-11-30T15:00:00Z",
    views: 77_310,
    likes: 3_902,
    dislikes: 25,
    license: "cc",
  },
  {
    id: "SVry9l-EHxk",
    channel: "freeplay",
    source: CLUB_MAZE,
    title: "Speedrunning the Club Maze | Minetest Labyrinth (Medium)",
    description: `Medium difficulty, club theme, no wrong turns (almost).

${commons("PantheraLeo1359531", "CC BY-SA 4.0")}`,
    tags: ["minetest", "luanti", "labyrinth", "speedrun", "maze", "gameplay"],
    category: "Gaming",
    published: "2026-12-13T15:00:00Z",
    views: 12_644,
    likes: 811,
    dislikes: 4,
    license: "cc",
  },
  {
    id: "ETzUnn0v8hp",
    channel: "freeplay",
    source: CAVE_MAZE,
    short: { start: 75, length: 30 },
    title: "Lost in a pitch-black maze",
    description: `${commons("PantheraLeo1359531", "CC BY-SA 4.0")}`,
    tags: ["shorts", "minetest", "maze"],
    category: "Gaming",
    published: "2026-12-10T15:00:00Z",
    views: 288_019,
    likes: 19_870,
    dislikes: 0,
    license: "cc",
  },
  {
    id: "YBd3ZBE-KMs",
    channel: "matchdayarchive",
    source: NL_SCOTLAND,
    title: "Netherlands vs Scotland, 1938 | Newsreel Highlights",
    description: `The Netherlands host Scotland in May 1938, filmed for the Polygoon weekly newsreel. Packed stands, heavy boots and a leather ball.

${POLYGOON}`,
    tags: ["football", "soccer", "netherlands", "scotland", "1938", "newsreel", "history"],
    category: "Sports",
    published: "2026-12-12T12:00:00Z",
    views: 58_120,
    likes: 2_410,
    dislikes: 18,
  },
  {
    id: "hCAsUPu27r2",
    channel: "matchdayarchive",
    source: NL_BELGIUM,
    title: "Netherlands vs Belgium Jubilee Match, 1939",
    description: `A jubilee match between the Netherlands and Belgium in December 1939, months into the war in Europe.

${POLYGOON}`,
    tags: ["football", "soccer", "netherlands", "belgium", "1939", "newsreel", "history"],
    category: "Sports",
    published: "2026-11-25T12:00:00Z",
    views: 91_407,
    likes: 3_366,
    dislikes: 21,
  },
  {
    id: "2Si5rHh7iyL",
    channel: "matchdayarchive",
    source: OLYMPIC_STADIUM,
    title: "International Friendly at the Olympic Stadium, Amsterdam (1938)",
    description: `An international practice match at Amsterdam's Olympic Stadium, October 1938.

${POLYGOON}`,
    tags: ["football", "soccer", "amsterdam", "olympic stadium", "1938", "newsreel"],
    category: "Sports",
    published: "2026-10-02T12:00:00Z",
    views: 36_819,
    likes: 1_120,
    dislikes: 6,
  },
  {
    id: "ycVgrDAMVWV",
    channel: "matchdayarchive",
    source: SCHOOL_FOOTBALL,
    title: "School Football in Haarlem, 1938",
    description: `Schoolkids take the pitch in Haarlem, April 1938. Same game, much shorter players.

${POLYGOON}`,
    tags: ["football", "soccer", "haarlem", "kids", "1938", "newsreel"],
    category: "Sports",
    published: "2026-12-14T12:00:00Z",
    views: 8_902,
    likes: 640,
    dislikes: 2,
  },
  {
    id: "ZuTqM8DHU0z",
    channel: "matchdayarchive",
    source: GLOBETROTTERS,
    title: "The Harlem Globetrotters Come to Scheveningen (1958)",
    description: `The Harlem Globetrotters play an exhibition in Scheveningen in July 1958, tricks included.

${POLYGOON_CC}`,
    tags: ["basketball", "harlem globetrotters", "scheveningen", "1958", "newsreel"],
    category: "Sports",
    published: "2026-09-18T12:00:00Z",
    views: 214_066,
    likes: 9_870,
    dislikes: 44,
  },
  {
    id: "wsKLurKow5J",
    channel: "matchdayarchive",
    source: GERMANY_1923,
    title: "Germany vs Netherlands, 1923: One of the Oldest Match Films",
    description: `A friendly international between Germany and the Netherlands in May 1923, one of the oldest surviving films of the fixture.

${POLYGOON_CC}`,
    tags: ["football", "soccer", "germany", "netherlands", "1923", "newsreel", "silent film"],
    category: "Sports",
    published: "2026-06-07T12:00:00Z",
    views: 127_310,
    likes: 4_960,
    dislikes: 33,
  },
  {
    id: "uoC0UUdhgAo",
    channel: "matchdayarchive",
    source: NL_SCOTLAND,
    short: { start: 40, length: 25 },
    title: "This 1938 crowd was unreal",
    description: `${POLYGOON}`,
    tags: ["shorts", "football", "1938"],
    category: "Sports",
    published: "2026-12-08T12:00:00Z",
    views: 351_440,
    likes: 22_015,
    dislikes: 0,
  },
  {
    id: "JIBaz2P5u08",
    channel: "runwayarchive",
    source: CARLTON_GOWNS,
    title: "Paris Evening Gowns at the Carlton Hotel, 1939",
    description: `Models show evening gowns and coats from a Paris collection at the Carlton Hotel in Amsterdam, February 1939.

${POLYGOON}`,
    tags: ["fashion show", "evening gowns", "paris fashion", "1930s fashion", "vintage fashion", "runway"],
    category: "Howto & Style",
    published: "2026-12-10T14:00:00Z",
    views: 33_608,
    likes: 2_190,
    dislikes: 8,
  },
  {
    id: "rO-6BFf-n-g",
    channel: "runwayarchive",
    source: MENSWEAR,
    title: "A 1939 Menswear Show: Bellboys, Judges and Tailcoats",
    description: `A men's fashion show in January 1939, from a bellboy's uniform to a judge's robes.

${POLYGOON}`,
    tags: ["menswear", "fashion show", "1930s fashion", "vintage fashion", "tailoring"],
    category: "Howto & Style",
    published: "2026-11-16T14:00:00Z",
    views: 52_911,
    likes: 3_044,
    dislikes: 12,
  },
  {
    id: "EkQJem5m-PQ",
    channel: "runwayarchive",
    source: LANVIN,
    title: "Jeanne Lanvin's Paris Collection in Amsterdam, 1939",
    description: `The Paris house of Jeanne Lanvin shows its collection at the Carlton Hotel in Amsterdam, November 1939.

${POLYGOON}`,
    tags: ["lanvin", "jeanne lanvin", "fashion show", "paris fashion", "1930s fashion", "haute couture"],
    category: "Howto & Style",
    published: "2026-12-01T14:00:00Z",
    views: 71_205,
    likes: 4_410,
    dislikes: 15,
  },
  {
    id: "rYK-l9hopOq",
    channel: "runwayarchive",
    source: CARVAN,
    title: "Paris Couture Lands at Schiphol, Spring 1949",
    description: `Models from the French house of Carven (spelled Carvan in the newsreel) land at Schiphol and show the new collection at the Victoria Hotel, March 1949.

${POLYGOON}`,
    tags: ["fashion show", "carven", "1940s fashion", "vintage fashion", "spring collection"],
    category: "Howto & Style",
    published: "2026-10-27T14:00:00Z",
    views: 19_427,
    likes: 1_006,
    dislikes: 5,
  },
  {
    id: "HXBITGGwKFY",
    channel: "runwayarchive",
    source: JEWELRY,
    title: "Antique and Modern Jewelry on the Runway, 1947",
    description: `A fashion show in Scheveningen pairs antique pieces with modern jewelry, September 1947.

${POLYGOON}`,
    tags: ["jewelry", "fashion show", "1940s fashion", "vintage fashion", "accessories"],
    category: "Howto & Style",
    published: "2026-09-05T14:00:00Z",
    views: 27_803,
    likes: 1_390,
    dislikes: 7,
  },
  {
    id: "A513ft69PIF",
    channel: "spacedesk",
    source: { nasa: "jcs2022m000044_Space to Ground_444_221021", size: "large" },
    title: "Splashdown! A Crew Comes Home | Station News",
    description: `A crew returns from the International Space Station, plus the rest of the week in orbit. Footage from October 2022.

${NASA_CREDIT}`,
    tags: ["space station", "iss", "splashdown", "space news", "nasa"],
    category: "News & Politics",
    published: "2026-12-12T21:00:00Z",
    views: 88_412,
    likes: 3_820,
    dislikes: 31,
  },
  {
    id: "gtIYO4dwVSq",
    channel: "spacedesk",
    source: { nasa: "jcs2023m000007_Space to Ground_457_230127", size: "large" },
    title: "Meet Crew-6, the Next Crew Bound for the Station | Station News",
    description: `Crew-6 gets ready to launch to the International Space Station, and the rest of the week in orbit. Footage from January 2023.

${NASA_CREDIT}`,
    tags: ["space station", "iss", "crew-6", "space news", "nasa", "spacex"],
    category: "News & Politics",
    published: "2026-12-05T21:00:00Z",
    views: 64_190,
    likes: 2_755,
    dislikes: 19,
  },
  {
    id: "w2GCudaAkZ9",
    channel: "spacedesk",
    source: { nasa: "jcs2022m000046_Space to Ground_446_221104", size: "large" },
    title: "Science Hitches a Ride to Orbit | Station News",
    description: `New experiments head to the International Space Station, and the rest of the week in orbit. Footage from November 2022.

${NASA_CREDIT}`,
    tags: ["space station", "iss", "science", "space news", "nasa"],
    category: "News & Politics",
    published: "2026-11-28T21:00:00Z",
    views: 41_377,
    likes: 1_640,
    dislikes: 12,
  },
  {
    id: "bAVlrVof61H",
    channel: "spacedesk",
    source: { nasa: "jcs2022m000026_Space to Ground_426_220617", size: "large" },
    title: "One Million Hours in Orbit | Station News",
    description: `A big milestone for the International Space Station, and the rest of the week in orbit. Footage from June 2022.

${NASA_CREDIT}`,
    tags: ["space station", "iss", "milestone", "space news", "nasa"],
    category: "News & Politics",
    published: "2026-11-21T21:00:00Z",
    views: 52_096,
    likes: 2_104,
    dislikes: 16,
  },
  {
    id: "nZ1Ka9QhWRu",
    channel: "spacedesk",
    source: { nasa: "JPL-20261130-WHATSUf-0001-Whats_Up_December_2026", size: "large" },
    title: "What's Up in the Night Sky: December 2026",
    description: `Planets, meteors and the best things to look for after dark this month.

${NASA_CREDIT}`,
    tags: ["skywatching", "night sky", "astronomy", "december", "meteor shower", "planets"],
    category: "Science & Technology",
    published: "2026-12-01T15:00:00Z",
    views: 133_480,
    likes: 7_031,
    dislikes: 40,
  },
  {
    id: "l5EZbb-XhaZ",
    channel: "planettalk",
    source: { nasa: "NHQ_2020_1030_Gravity Assist_Steven Dick", size: "medium" },
    title: "The History of the Future, With Steven Dick | Planet Talk",
    description: `Historian Steven Dick on how we imagine the future of exploration, and what history says about where we go next.

Conversation from NASA's Gravity Assist podcast. ${NASA_CREDIT}`,
    tags: ["podcast", "space history", "astrobiology", "interview", "nasa"],
    category: "Science & Technology",
    published: "2026-11-24T13:00:00Z",
    views: 21_904,
    likes: 1_088,
    dislikes: 9,
  },
  {
    id: "ROFMgl8ycCp",
    channel: "planettalk",
    source: { nasa: "Gravity Assist Listening to the Universe", size: "large" },
    title: "Listening to the Universe: Turning Space Data Into Sound | Planet Talk",
    description: `What does a galaxy sound like? How scientists turn telescope data into sound, and what they hear.

Conversation from NASA's Gravity Assist podcast. ${NASA_CREDIT}`,
    tags: ["podcast", "sonification", "astronomy", "interview", "nasa"],
    category: "Science & Technology",
    published: "2026-12-08T13:00:00Z",
    views: 34_617,
    likes: 1_942,
    dislikes: 11,
  },
  {
    id: "O6xGB_z9A_g",
    channel: "planettalk",
    source: { nasa: "NHQ_2020_0814_Gravity Assist_Kennda Lynch", size: "medium" },
    title: "Looking for Life in Ancient Lakes, With Kennda Lynch | Planet Talk",
    description: `Astrobiologist Kennda Lynch on dried-up lakes on Earth and Mars, and what they could tell us about life beyond Earth.

Conversation from NASA's Gravity Assist podcast. ${NASA_CREDIT}`,
    tags: ["podcast", "astrobiology", "mars", "interview", "nasa"],
    category: "Science & Technology",
    published: "2026-11-10T13:00:00Z",
    views: 18_355,
    likes: 902,
    dislikes: 6,
  },
  {
    id: "8FJUX6oSKjU",
    channel: "aboveearth",
    source: { nasa: "jsc2024m000130_Expedition_71_International_Space_Station_Flyover_of_Hurricane_Beryl_240701", size: "medium" },
    captions: true,
    title: "Flying Over Hurricane Beryl From the Space Station",
    description: `The space station's outside cameras looked straight down into Hurricane Beryl as it churned across the Caribbean in July 2024. You can see the eye, the spiral bands and how fast the station crosses the whole storm.

${NASA_CREDIT}

#Hurricane #Earth #ISS`,
    tags: ["hurricane", "beryl", "iss", "earth", "weather", "space station", "storm"],
    category: "Science & Technology",
    published: "",
    fresh: 2,
    views: 41_208,
    likes: 2_114,
    dislikes: 17,
  },
  {
    id: "nxpHMbEypzk",
    channel: "aboveearth",
    source: { nasa: "jsc2024m000174_Cameras_On_The_International_Space_Station_Capture_New_Views_Of_Hurricane_Milton-241009", size: "medium" },
    captions: true,
    title: "Hurricane Milton From Orbit, Pass by Pass",
    description: `Several passes over Hurricane Milton in October 2024, stitched together from the space station's external cameras. Watch the eye tighten between passes.

${NASA_CREDIT}

#Hurricane #Earth #Weather`,
    tags: ["hurricane", "milton", "iss", "earth", "weather", "storm", "orbit"],
    category: "Science & Technology",
    published: "",
    fresh: 5,
    views: 63_917,
    likes: 3_046,
    dislikes: 29,
  },
  {
    id: "8P8X3iBjsqo",
    channel: "redplanetfiles",
    source: { nasa: "JPL-20231227-M2020f-0001-Perseverance Rover Zooms in on Ancient Mars River", size: "large" },
    captions: true,
    title: "Perseverance Zooms In on an Ancient Mars River",
    description: `Perseverance looked across Jezero Crater at layered rock left behind by a fast-moving river billions of years ago. The mission team walks through what the layers say about water on early Mars.

${NASA_CREDIT}

#Mars #Perseverance #Space`,
    tags: ["mars", "perseverance", "rover", "jezero", "river", "geology", "nasa"],
    category: "Science & Technology",
    published: "",
    fresh: 1,
    views: 18_402,
    likes: 1_377,
    dislikes: 9,
  },
  {
    id: "XQFXVbPvUb0",
    channel: "redplanetfiles",
    source: { nasa: "JPL-20230516-M2020f-0002-Sounds of Mars NoVoiceOver", size: "medium" },
    title: "What Mars Sounds Like (No Narration)",
    description: `Perseverance carries microphones, so we can hear Mars: the wind, the rover's own wheels and the laser zapping rocks. Sound travels differently in the thin, cold air, and you can hear the difference.

${NASA_CREDIT}

#Mars #Sound #Perseverance`,
    tags: ["mars", "sounds of mars", "perseverance", "microphone", "audio", "wind"],
    category: "Science & Technology",
    published: "",
    fresh: 4,
    views: 27_355,
    likes: 1_920,
    dislikes: 14,
  },
  {
    id: "wZw_7Zxd5lY",
    channel: "flightline",
    source: { nasa: "NHQ20251231ARMD01", size: "large" },
    captions: true,
    title: "X-59 First Flight: The Team Looks Back",
    description: `The people who built and flew NASA's X-59 quiet supersonic aircraft talk about getting it into the air for the first time, and what comes next for quieter sonic booms.

${NASA_CREDIT}

#X59 #Aviation #Supersonic`,
    tags: ["x-59", "quesst", "supersonic", "aviation", "first flight", "nasa", "aircraft"],
    category: "Science & Technology",
    published: "",
    fresh: 3,
    views: 9_841,
    likes: 806,
    dislikes: 5,
  },
];

export const PLAYLISTS: { id: string; channel: string; title: string; description: string; videos: string[]; format?: "podcast" | "course"; cover?: Frame }[] = [
  {
    id: "PLcFNCViW8rzUTeNY5hzkyiih1M4xZ4gYo",
    channel: "orbitdaily",
    title: "Artemis Program",
    description: "Every Artemis launch, rollout and recap on the channel, in order.",
    videos: ["ZSXkXAGHHEs", "sOqwTc0K1K4", "PkzECtjYeng", "93Zbzh1KQUc", "Dbgn53hDrZU"],
  },
  {
    id: "PLt4mfHTpfW5L093t3SLKMLmK37iQ__y7L",
    channel: "orbitdaily",
    title: "Launch Day",
    description: "Liftoffs only.",
    videos: ["93Zbzh1KQUc", "ZSXkXAGHHEs"],
  },
  {
    id: "PLuQmpHMpLngtexYL4cErMcNo0Gj5Q8Pv_",
    channel: "openmovienight",
    title: "Blender Open Movies",
    description: "The full open movies from the Blender Foundation, free to watch and share.",
    videos: ["N2RXDGmFj2g", "KyUKProDgJ0", "5RhGQJBL_DY", "cgkG14Wmqzk", "Aw7lXET9Pmk"],
  },
  {
    id: "PLZCDkMLbZessgjzGRK0dt2QLmcVNH4pv3",
    channel: "deepfield",
    title: "Webb, Explained",
    description: "Short explainers about the James Webb Space Telescope.",
    videos: ["nYsVeeK7GzI", "3O2FoyNgAtc"],
  },
  {
    id: "PLf3li2nTnP0_8EA9MAFPyhGHvwrGEw5_4",
    channel: "redplanetfiles",
    title: "Mars 2020 Mission",
    description: "Perseverance and Ingenuity, from landing to the last flight.",
    videos: ["fulHtnaYYTo", "KxIQg3YKCKw"],
  },
  {
    id: "PLY6Qu_cHS0t8oxwdeTpGAg4OPvPB3lNhM",
    channel: "planettalk",
    title: "Planet Talk",
    description: "Long conversations about space science with the people who do it.",
    videos: ["O6xGB_z9A_g", "l5EZbb-XhaZ", "ROFMgl8ycCp"],
    format: "podcast",
    cover: { video: "l5EZbb-XhaZ", at: 300 },
  },
  {
    id: "PLnrez3nDF9zaF8AnA0HYtLI5JOaoFH5Vn",
    channel: "deepfield",
    title: "Webb Telescope Basics",
    description: "A short course on the James Webb Space Telescope: what it is, how it unfolded in space and what it sees.",
    videos: ["nYsVeeK7GzI", "3O2FoyNgAtc"],
    format: "course",
  },
  {
    id: "PLhczKlo4i3x9F_WJN11sJz-strOwEtT87",
    channel: "aboveearth",
    title: "Earth Science From Orbit",
    description: "How the view from the space station helps us understand our planet, from calm oceans to the strongest storms.",
    videos: ["eMUSL_bzDr8", "x-9Vl0Yg4BU", "eDLZ9048quc"],
    format: "course",
  },
  {
    id: "PLnpVyA6LEIbdQZYIk2fUYD1WcLZQX_pbQ",
    channel: "openstage",
    title: "Live at the Vim Concert",
    description: "Every set we filmed at the Vim Concert in Accra.",
    videos: ["vUrgV9W-Or1", "t9WbSVEbAcv", "yOR-RiukC3Y"],
  },
];

export type Frame = { video: string; at: number };
export type SeedPost = { id: string; channel: string; text: string; daysAgo: number; likes: number; images?: Frame[]; video?: string; poll?: string[]; answer?: number; explanation?: string };

export const POSTS: SeedPost[] = [
  {
    id: "pQx7Vt2mYk9ZrB4sLw8NcEhA",
    channel: "orbitdaily",
    text: "Artemis II on the pad, from dusk to moonrise. Which one is your wallpaper? #artemis",
    daysAgo: 1,
    likes: 5_640,
    images: [70, 120, 150, 205].map((at) => ({ video: "sOqwTc0K1K4", at })),
  },
  {
    id: "Hc3JfW6uTn1XoGd5RyKq0vMb",
    channel: "aboveearth",
    text: "Pick the view we should film a full orbit of.",
    daysAgo: 2,
    likes: 3_120,
    poll: ["Clouds on the coast", "The whole horizon", "Desert from above", "Orbital sunrise"],
    images: [30, 55, 130, 175].map((at) => ({ video: "eMUSL_bzDr8", at })),
  },
  {
    id: "Zk8PsD2aUe6LgVx4CmTb9iQn",
    channel: "deepfield",
    text: "How far from Earth does Webb work?",
    daysAgo: 1,
    likes: 4_480,
    poll: ["400 km", "36,000 km", "384,000 km", "1.5 million km"],
    answer: 3,
    explanation: "Webb circles a point about four times farther away than the Moon, where its sunshield can block the Sun, Earth and Moon all at once.",
  },
  {
    id: "_MzFk9WG8geureXef1VUTmAo",
    channel: "orbitdaily",
    text: "Which launch angle do you want next?",
    daysAgo: 2,
    likes: 4_210,
    poll: ["Pad camera", "Causeway, slowed down", "Onboard views", "Press site wide shot"],
  },
  {
    id: "SgEgUJ5XHuWWJEVKmLKASjkd",
    channel: "orbitdaily",
    text: "Artemis III core stage just rolled into the VAB. Full timelapse is up now 👇",
    daysAgo: 9,
    likes: 2_874,
    video: "Dbgn53hDrZU",
  },
  {
    id: "Ys4pPGDHELnjs_c0_ZYiJNgB",
    channel: "openmovienight",
    text: "Spring is up in full. Watch the opening two minutes with the sound on, trust us.",
    daysAgo: 12,
    likes: 1_506,
    images: [{ video: "Aw7lXET9Pmk", at: 95 }],
  },
  {
    id: "kAxvkehqWHeSQwNn_GYcTzcA",
    channel: "openmovienight",
    text: "Next movie night pick?",
    daysAgo: 4,
    likes: 980,
    poll: ["Sintel again", "Cosmos Laundromat", "Caminandes", "Big Buck Bunny"],
  },
  {
    id: "1M2GvCLK4nfhy7inrfpBm7-1",
    channel: "deepfield",
    text: "Webb sees in infrared, which is why its mirror is coated in a thin layer of gold. About 48 grams of it, spread across 18 segments.",
    daysAgo: 6,
    likes: 7_302,
    images: [{ video: "nYsVeeK7GzI", at: 60 }],
  },
  {
    id: "JRCvQ462kLYsKS3Vs5dm91CU",
    channel: "aboveearth",
    text: "Sunrise from the cupola. The station sees 16 of these every day.",
    daysAgo: 3,
    likes: 3_655,
    images: [{ video: "eMUSL_bzDr8", at: 120 }],
  },
  {
    id: "jjv5OJuEJc0e3YZBBLLIbxbY",
    channel: "redplanetfiles",
    text: "Ingenuity was built to fly 5 times. It flew 72. What should the next Mars helicopter carry?",
    daysAgo: 7,
    likes: 2_041,
    poll: ["A better camera", "A weather station", "Sample containers"],
  },
  {
    id: "LAV06Jw-lJfKXKaNLytTaNgI",
    channel: "flightline",
    text: "The X-59 is designed to turn a sonic boom into a quiet thump. Second flight footage is on the channel now.",
    daysAgo: 10,
    likes: 1_198,
    video: "LwGL1-5IjAA",
  },
  {
    id: "IJzuOogL36waw_8_iYsYlUMC",
    channel: "spacedesk",
    text: "A crew is home, new science is on board and the station keeps adding milestones. This week's station recap is up now.",
    daysAgo: 3,
    likes: 1_842,
    video: "A513ft69PIF",
  },
  {
    id: "FuUKVjmHJVs-C3m8Oc6vyEH-",
    channel: "spacedesk",
    text: "What should we cover more of next year?",
    daysAgo: 6,
    likes: 926,
    poll: ["Space station news", "Launches", "Skywatching", "Mars missions"],
  },
];
