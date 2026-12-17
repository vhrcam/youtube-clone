import { createClient } from "@libsql/client";

const db = createClient({ url: process.env.DATABASE_URL || "file:local.db" });

const PEOPLE = ["avathompson", "diegoramos", "ethanbrooks", "graceliu", "hanakim", "jordanellis", "lenafischer", "liamoconnor", "marcusbell", "mayachen", "noahpatel", "owengallagher", "priyaraman", "samrivera", "sofiaalvarez", "zoemartin"];

type Line = [at: number, who: string, text: string];

const CHATS: Record<string, Line[]> = {
  "Flying Over Hurricane Franklin: Live View From the ISS": [
    [4, "owner", "We're live! The station is coming up on Franklin now, stick around for the eye."],
    [9, "mayachen", "just in time 🙌"],
    [15, "noahpatel", "hello from Lagos"],
    [22, "graceliu", "the clouds look like cotton from up there"],
    [31, "diegoramos", "how high is the station right now?"],
    [38, "owner", "About 420 km up, moving at roughly 28,000 km/h."],
    [52, "hanakim", "28,000?? that's wild"],
    [70, "ethanbrooks", "is that the eye at the top of the frame"],
    [84, "samrivera", "not yet, give it a minute"],
    [112, "zoemartin", "the spiral bands are so clear"],
    [140, "liamoconnor", "THERE IT IS"],
    [146, "mayachen", "the eye 😮"],
    [151, "priyaraman", "goosebumps"],
    [170, "lenafischer", "you can see right down into it"],
    [205, "marcusbell", "stay safe to everyone on Bermuda tonight"],
    [240, "owengallagher", "what category was it at this point?"],
    [252, "owner", "Category 4 during this pass, peak winds near 240 km/h."],
    [300, "avathompson", "the sun glint on the ocean is beautiful"],
    [360, "jordanellis", "this is the best stream on the platform rn"],
    [420, "sofiaalvarez", "sunset line coming up on the left"],
    [470, "graceliu", "the terminator line!! 🌅"],
    [510, "noahpatel", "thanks for streaming this"],
    [540, "owner", "Thanks for watching, everyone. Full pass is up as a replay."],
  ],
  "Live From the Vim Concert: Ghanaian Musicians Jam Session": [
    [3, "owner", "Late set from the Vim Concert in Accra, no setlist tonight 🥁"],
    [8, "noahpatel", "Ghana stand up 🇬🇭"],
    [14, "sofiaalvarez", "the drums already 🔥"],
    [27, "marcusbell", "that bassline"],
    [41, "hanakim", "joining from Seoul, this is so good"],
    [58, "diegoramos", "the guitarist is in another world"],
    [74, "avathompson", "what's the name of this tune?"],
    [83, "owner", "They're improvising this one, it doesn't have a name yet."],
    [101, "liamoconnor", "keys solo coming"],
    [120, "priyaraman", "I can't stop dancing at my desk"],
    [146, "jordanellis", "the crowd clap on the off beat 👏"],
    [170, "zoemartin", "sound quality is great"],
    [198, "owengallagher", "can we get a full album please"],
    [222, "mayachen", "best 4 minutes of my week"],
    [250, "owner", "Thank you all for being here! More sets coming soon."],
  ],
  "Beethoven: String Trio in G Major, Op. 9 No. 1 (Live Recital)": [
    [5, "owner", "Welcome! The trio is tuning, Adagio starts in a moment."],
    [12, "lenafischer", "one of my favorite trios"],
    [26, "ethanbrooks", "the cello tone is gorgeous"],
    [48, "graceliu", "so calm"],
    [77, "samrivera", "what year did he write this?"],
    [86, "lenafischer", "published 1798 I think"],
    [120, "priyaraman", "the violin is so clean"],
    [160, "avathompson", "here comes the Allegro"],
    [205, "marcusbell", "this tempo!!"],
    [260, "hanakim", "they're so young and so good"],
    [318, "zoemartin", "listening while I study, perfect"],
    [370, "owengallagher", "the viola part doesn't get enough credit"],
    [430, "jordanellis", "👏👏👏"],
    [480, "mayachen", "bravo!"],
    [515, "owner", "Thank you for listening with us tonight."],
  ],
};

async function main() {
  const channels = new Map<string, string>();
  for (const r of (await db.execute(`select id, handle from channels where handle in (${PEOPLE.map(() => "?").join(", ")})`, PEOPLE)).rows) channels.set(r.handle as string, r.id as string);

  let added = 0;
  for (const [title, lines] of Object.entries(CHATS)) {
    const video = (await db.execute("select id, channel_id, live_started_at, duration from videos where title = ? and live = 'ended'", [title])).rows[0];
    if (!video) {
      console.log(`skip: ${title} isn't seeded yet`);
      continue;
    }
    const start = Number(video.live_started_at);
    for (const [i, [at, who, text]] of lines.entries()) {
      const channel = who === "owner" ? (video.channel_id as string) : channels.get(who);
      if (!channel || at > Number(video.duration)) continue;
      const r = await db.execute("insert or ignore into live_chat (id, video_id, channel_id, text, created_at) values (?, ?, ?, ?, ?)", [
        `sc${video.id}${i}`,
        video.id,
        channel,
        text,
        start + at * 1000,
      ]);
      added += r.rowsAffected;
    }
  }
  console.log(`live chat: ${added} messages added`);
}

void main();
