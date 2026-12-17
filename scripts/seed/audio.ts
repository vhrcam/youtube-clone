export type SeedTrack = {
  id: string;
  title: string;
  artist: string;
  genre: string;
  mood: string;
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

const KEVIN: [string, string, string, string, string, string][] = [
  ["realizer", "Realizer", "Dance & Electronic", "Bright", "realizer-by-kevin-macleod", "realizer-by-kevin-macleod.mp3"],
  ["sonatina-c-minor", "Sonatina in C Minor", "Classical", "Dramatic", "sonatina-in-c-minor-by-kevin-macleod-from-filmmusic-io", "sonatina-in-c-minor-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["covert-affair", "Covert Affair", "Jazz & Blues", "Dark", "covert-affair-by-kevin-macleod-from-filmmusic-io", "covert-affair-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["verano-sensual", "Verano Sensual", "Jazz & Blues", "Romantic", "verano-sensual-by-kevin-macleod", "verano-sensual-by-kevin-macleod.mp3"],
  ["whiskey-mississippi", "Whiskey on the Mississippi", "Jazz & Blues", "Happy", "whiskey-on-the-mississippi-by-kevin-macleod", "whiskey-on-the-mississippi-by-kevin-macleod.mp3"],
  ["come-play-with-me", "Come Play with Me", "Cinematic", "Dark", "come-play-with-me-by-kevin-macleod", "come-play-with-me-by-kevin-macleod.mp3"],
  ["monkeys-spinning", "Monkeys Spinning Monkeys", "Children's", "Happy", "monkeys-spinning-monkeys", "Monkeys Spinning Monkeys.mp3"],
  ["radio-martini", "Radio Martini", "Jazz & Blues", "Funky", "radio-martini", "Radio Martini.mp3"],
  ["local-forecast", "Local Forecast", "Jazz & Blues", "Calm", "local-forecast-by-kevin-macleod", "local-forecast-by-kevin-macleod.mp3"],
  ["gymnopedie-1", "Gymnopedie No. 1", "Classical", "Calm", "gymnopedie-no-1-by-kevin-macleod", "gymnopedie-no-1-by-kevin-macleod.mp3"],
  ["pixelland", "Pixelland", "Dance & Electronic", "Happy", "pixelland-by-kevin-macleod", "4222-pixelland-by-kevin-macleod.mp3"],
  ["killing-time", "Killing Time", "Dance & Electronic", "Calm", "killing-time-by-kevin-macleod-from-filmmusic-io", "killing-time-by-kevin-macleod-from-filmmusic-io.mp3"],
  ["modern-jazz-samba", "Modern Jazz Samba", "Jazz & Blues", "Bright", "modern-jazz-samba-by-kevin-macleod", "modern-jazz-samba-by-kevin-macleod.mp3"],
  ["wholesome", "Wholesome", "Cinematic", "Inspirational", "wholesome-by-kevin-macleod", "wholesome-by-kevin-macleod.mp3"],
  ["the-descent", "The Descent", "Cinematic", "Sad", "the-descent-by-kevin-macleod", "the-descent-by-kevin-macleod.mp3"],
  ["study-and-relax", "Study and Relax", "Ambient", "Calm", "5764studyandrelaxbykevinmacleod", "5764-study-and-relax-by-kevin-macleod.mp3"],
  ["disco-medusae", "Disco Medusae", "Dance & Electronic", "Funky", "3652discomedusaebykevinmacleod", "3652-disco-medusae-by-kevin-macleod.mp3"],
];

const day = (n: number) => new Date(Date.UTC(2026, 11, 1) - n * 86_400_000).toISOString().slice(0, 10);

export const TRACKS: SeedTrack[] = KEVIN.map(([id, title, genre, mood, archive, file], i) => ({
  id,
  title,
  artist: "Kevin MacLeod",
  genre,
  mood,
  archive,
  file,
  added: day(i * 23),
}));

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
