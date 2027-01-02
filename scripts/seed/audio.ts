export type SeedTrack = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  mood: string;
  bpm: number;
  vocals?: boolean;
  free?: boolean;
  archive: string;
  file: string;
  added: string;
};

export type SeedEffect = {
  id: string;
  title: string;
  category: string;
  url: string;
  added: string;
};

const KEVIN: [string, string, string, string, number, string, string][] = [
  ["realizer", "Realizer", "Dance & Electronic", "Bright", 125, "realizer-by-kevin-macleod", "realizer-by-kevin-macleod.mp3"],
  ["sonatina-c-minor", "Sonatina in C Minor", "Classical", "Dramatic", 150, "sonatina-in-c-minor-by-kevin-macleod-from-filmmusic-io", "sonatina-in-c-minor-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["covert-affair", "Covert Affair", "Jazz & Blues", "Dark", 68, "covert-affair-by-kevin-macleod-from-filmmusic-io", "covert-affair-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["verano-sensual", "Verano Sensual", "Jazz & Blues", "Romantic", 103, "verano-sensual-by-kevin-macleod", "verano-sensual-by-kevin-macleod.mp3"],
  ["whiskey-mississippi", "Whiskey on the Mississippi", "Jazz & Blues", "Happy", 90, "whiskey-on-the-mississippi-by-kevin-macleod", "whiskey-on-the-mississippi-by-kevin-macleod.mp3"],
  ["come-play-with-me", "Come Play with Me", "Cinematic", "Dark", 93, "come-play-with-me-by-kevin-macleod", "come-play-with-me-by-kevin-macleod.mp3"],
  ["monkeys-spinning", "Monkeys Spinning Monkeys", "Children's", "Happy", 144, "monkeys-spinning-monkeys", "Monkeys Spinning Monkeys.mp3"],
  ["radio-martini", "Radio Martini", "Jazz & Blues", "Funky", 118, "radio-martini", "Radio Martini.mp3"],
  ["local-forecast", "Local Forecast", "Jazz & Blues", "Calm", 93, "local-forecast-by-kevin-macleod", "local-forecast-by-kevin-macleod.mp3"],
  ["gymnopedie-1", "Gymnopedie No. 1", "Classical", "Calm", 77, "gymnopedie-no-1-by-kevin-macleod", "gymnopedie-no-1-by-kevin-macleod.mp3"],
  ["pixelland", "Pixelland", "Dance & Electronic", "Happy", 230, "pixelland-by-kevin-macleod", "4222-pixelland-by-kevin-macleod.mp3"],
  ["killing-time", "Killing Time", "Dance & Electronic", "Calm", 100, "killing-time-by-kevin-macleod-from-filmmusic-io", "killing-time-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["modern-jazz-samba", "Modern Jazz Samba", "Jazz & Blues", "Bright", 85, "modern-jazz-samba-by-kevin-macleod", "modern-jazz-samba-by-kevin-macleod.mp3"],
  ["wholesome", "Wholesome", "Cinematic", "Inspirational", 128, "wholesome-by-kevin-macleod", "wholesome-by-kevin-macleod.mp3"],
  ["the-descent", "The Descent", "Cinematic", "Sad", 103, "the-descent-by-kevin-macleod", "the-descent-by-kevin-macleod.mp3"],
  ["study-and-relax", "Study and Relax", "Ambient", "Calm", 72, "5764studyandrelaxbykevinmacleod", "5764-study-and-relax-by-kevin-macleod.mp3"],
  ["disco-medusae", "Disco Medusae", "Dance & Electronic", "Funky", 115, "3652discomedusaebykevinmacleod", "3652-disco-medusae-by-kevin-macleod.mp3"],
];

const FREE: [string, string, string, string, string, number, string, string][] = [
  ["roller-fever", "Roller Fever", "Loyalty Freak Music", "Dance & Electronic", "Funky", 130, "LoyaltyFreakMusic-ROLLERDISCODANCEDANCE", "Loyalty Freak Music - ROLLER DISCO DANCE DANCE - 01 Roller Fever.mp3"],
  ["go-to-the-picnic", "Go to the Picnic", "Loyalty Freak Music", "Country & Folk", "Happy", 93, "LoyaltyFreakMusicPOSITIVEATTITUDE20170920175908839", "Loyalty_Freak_Music_-_01_-_Go_to_the_Picnic.mp3"],
  ["maxi-metal", "Maxi Metal", "Loyalty Freak Music", "Rock", "Angry", 140, "LoyaltyFreakMusicHYPERMETAL2017122060804395", "LoyaltyFreakMusic-HyperMetal-02MaxiMetal.mp3"],
  ["sunglasses", "Sunglasses", "Loyalty Freak Music", "R&B & Soul", "Calm", 88, "LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON", "Loyalty Freak Music - INSTRUMENTAL R&B BEATS TO SING OR RAP ON - 01 Sunglasses.mp3"],
  ["friend-to-friend", "Friend to Friend", "Loyalty Freak Music", "Hip Hop & Rap", "Bright", 130, "LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON", "Loyalty Freak Music - INSTRUMENTAL R&B BEATS TO SING OR RAP ON - 02 Friend to friend.mp3"],
  ["i-hope-youre-happy", "I Hope You're Happy", "Loyalty Freak Music", "Ambient", "Sad", 77, "loyalty-freak-music-lofi-ambient-songs", "Loyalty Freak Music - LOFI AMBIENT SONGS ! - 07 I hope you're happy.mp3"],
  ["winters-chillwave", "Winter's Chillwave", "Loyalty Freak Music", "Holiday", "Calm", 140, "loyalty-freak-music-holiday-season-songs", "Loyalty Freak Music - HOLIDAY SEASON SONGS !! - 01 Winter's Chillwave.mp3"],
  ["lorage-et-laventure", "L'orage et l'aventure", "Komiku", "Cinematic", "Dramatic", 100, "Komikuitstimeforadventure", "Komiku_-_15_-_Lorage_et_laventure.mp3"],
];

const day = (n: number) => new Date(Date.UTC(2026, 11, 1) - n * 86_400_000).toISOString().slice(0, 10);

export const TRACKS: SeedTrack[] = [
  ...KEVIN.map(([id, title, genre, mood, bpm, archive, file], i) => ({ id, title, artist: "Kevin MacLeod", genre, mood, bpm, vocals: id === "come-play-with-me", archive, file, added: day(i * 23) })),
  ...FREE.map(([id, title, artist, genre, mood, bpm, archive, file], i) => ({ id, title, artist, genre, mood, bpm, free: true, archive, file, added: day(i * 31 + 9) })),
];

const NPS = "https://www.nps.gov/nps-audiovideo/legacy/mp3/imr/avElement/";

const EFFECTS_LIST: [string, string, string, string][] = [
  ["wolf-pack-howl", "Wolf Pack Howling", "Animals", "yell-YELLWolvesDec252013.mp3"],
  ["elk-bugle", "Elk Bugle", "Animals", "yell-ElkBugle1.mp3"],
  ["bison-bellow", "Bison Bellowing", "Animals", "YELL-BisonRut-JenniferJerrett.mp3"],
  ["coyotes", "Coyotes Yipping", "Animals", "yell-Coyotes.mp3"],
  ["raven-calls", "Raven Calls", "Animals", "yell-RavenBlackSandBasin.mp3"],
  ["canada-geese", "Canada Geese Honking", "Animals", "yell-YELLCAGE20160914T04ms.mp3"],
  ["chorus-frogs", "Chorus Frogs at Night", "Animals", "yell-ChorusFrogs.mp3"],
  ["grizzly-bear", "Grizzly Bear Vocalizations", "Animals", "yell-YELLGrizzlyBearVocalizations20160520Android1.mp3"],
  ["dawn-birdsong", "Dawn Birdsong", "Ambiences", "yell-YELLDawnChorus.mp3"],
  ["wildfire", "Wildfire Crackling", "Ambiences", "yell-YELLMapleFire20160814T04ms3.mp3"],
  ["thunder", "Thunder Rolling", "Weather", "yell-Thunderandbirds140704.mp3"],
  ["geyser-eruption", "Geyser Eruption", "Water", "yell-OldFaithful11162014.mp3"],
  ["mud-pot", "Bubbling Mud Pot", "Water", "yell-FountainPaintPot.mp3"],
  ["lake-ice", "Lake Ice Singing", "Water", "yell-YellowstoneLakeSings.mp3"],
  ["horseback-riders", "Horseback Riders on a Trail", "Transportation", "yell-YELLhorsebackriders20150616T06.mp3"],
  ["snowmobile", "Snowmobile Passing", "Transportation", "yell-YELLsnowmobile.mp3"],
];

export const EFFECTS: SeedEffect[] = EFFECTS_LIST.map(([id, title, category, file], i) => ({
  id,
  title,
  category,
  url: NPS + file,
  added: day(i * 17 + 5),
}));
