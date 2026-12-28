import { createClient } from "@libsql/client";

const db = createClient({ url: process.env.DATABASE_URL || "file:local.db", timeout: 5000 });

const PEOPLE = ["avathompson", "diegoramos", "ethanbrooks", "graceliu", "hanakim", "jordanellis", "lenafischer", "liamoconnor", "marcusbell", "mayachen", "noahpatel", "owengallagher", "priyaraman", "samrivera", "sofiaalvarez", "zoemartin"];

type Line = [at: number, who: string, text: string, amount?: number];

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
    [96, "hanakim", "Sending love from Seoul, thank you for streaming this 💙", 500],
    [262, "marcusbell", "", 100],
    [455, "priyaraman", "Coffee's on me for the next pass ☕", 200],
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
    [130, "sofiaalvarez", "This band deserves a world tour. Thank you for streaming!", 1000],
    [205, "noahpatel", "Ghana to the world 🇬🇭🔥", 2000],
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
    [240, "lenafischer", "Bravo to all three of them, what a performance.", 500],
  ],
};

type Note = [hoursAgo: number, who: string, text: string, likes: number, amount?: number];

const COMMENTS: Record<string, Note[]> = {
  "Big Buck Bunny: Full Animated Short (HD)": [
    [310, "graceliu", "Every time I rewatch this I notice something new in the background. The butterfly scene still gets me.", 1240],
    [120, "diegoramos", "Blender made this in 2008 and it still looks great. Thank you for keeping these open movies easy to find.", 318, 499],
    [96, "hanakim", "the three bullies get exactly what they deserve 😂", 902],
    [30, "noahpatel", "Showing this to my kids tonight, they loved Sintel last week.", 87, 199],
    [6, "owengallagher", "The fur still holds up so well", 45],
  ],
  "Sintel: Full Short Film (Blender Foundation)": [
    [400, "lenafischer", "That ending. I was not ready.", 2100],
    [150, "marcusbell", "The score alone is worth it. Thank you for uploading the full film in HD.", 260, 999],
    [72, "sofiaalvarez", "Scales 🐉💔", 640],
    [20, "priyaraman", "I watch this every year and cry every year", 410],
  ],
  "Artemis II Liftoff in Slow Motion: Causeway Camera (4K)": [
    [200, "ethanbrooks", "The shock diamonds in slow motion are unreal.", 780],
    [90, "mayachen", "Watched this launch from the causeway in person. This brought it all back. Thank you Orbit Daily!", 512, 4999],
    [48, "liamoconnor", "Four people on top of that. Incredible.", 330],
    [12, "zoemartin", "The sound in this clip is perfect", 120, 199],
  ],
  "Touchdown on Mars: Perseverance Landing in 60 Seconds": [
    [500, "samrivera", "Seven minutes of terror in 60 seconds. Great edit.", 1500],
    [140, "jordanellis", "Still the coolest landing footage ever recorded. Thanks for putting it together.", 220, 499],
    [26, "avathompson", "the dust kicking up under the sky crane 😮", 610],
  ],
  "Earth From the Space Station: 3 Minutes of Calm": [
    [260, "hanakim", "I put this on when I can't sleep. Thank you for this.", 980, 199],
    [110, "graceliu", "No music, no talking, just Earth. Perfect.", 455],
    [8, "diegoramos", "the city lights at the end", 140],
  ],
  "Minetest: The First Five Minutes in a Brand-New World": [
    [180, "owengallagher", "Didn't know Minetest looked this good now", 230],
    [60, "liamoconnor", "Your seed picks are always so good. Here's to the next world!", 96, 999],
    [14, "zoemartin", "first five minutes and already found a cave, classic", 180],
  ],
};

async function seedComments(channels: Map<string, string>, users: Map<string, string>) {
  const now = Date.now();
  let added = 0;
  for (const [title, notes] of Object.entries(COMMENTS)) {
    const video = (await db.execute("select id, channel_id, published_at from videos where title = ? and status = 'ready'", [title])).rows[0];
    if (!video) {
      console.log(`skip: ${title} isn't seeded yet`);
      continue;
    }
    for (const [i, [hours, who, text, likes, amount]] of notes.entries()) {
      const channel = channels.get(who);
      if (!channel) continue;
      const id = `cm${video.id}${i}`;
      const at = Math.max(Number(video.published_at) + 3600_000, now - hours * 3600_000);
      const r = await db.execute("insert or ignore into comments (id, video_id, channel_id, text, likes, status, super_amount, created_at) values (?, ?, ?, ?, ?, 'published', ?, ?)", [
        id,
        video.id,
        channel,
        text,
        likes,
        amount ?? null,
        at,
      ]);
      if (!r.rowsAffected) continue;
      added++;
      await db.execute("update videos set comment_count = comment_count + 1 where id = ?", [video.id]);
      if (amount) {
        await db.execute("insert or ignore into purchases (id, user_id, kind, item, amount, currency, channel_id, video_id, created_at) values (?, ?, 'super_thanks', 'Super Thanks', ?, 'USD', ?, ?, ?)", [
          `p${id}`,
          users.get(who)!,
          amount,
          video.channel_id,
          video.id,
          at,
        ]);
      }
    }
  }
  console.log(`comments: ${added} added`);
}

type Quiz = [at: number, question: string, answers: string[], correct: number, explanation: string];

const QUIZZES: Record<string, Quiz[]> = {
  "Artemis I Launch Recap: Back to the Moon After 50 Years": [
    [20, "Which rocket launched Artemis I?", ["Saturn V", "Space Launch System", "Falcon Heavy", "Starship"], 1, "NASA's Space Launch System flew for the first time on this mission."],
    [76, "How many astronauts were on board?", ["None", "Two", "Three", "Four"], 0, "Artemis I was a test flight without a crew. Artemis II was the first to carry astronauts."],
    [115, "What is the spacecraft on top of the rocket called?", ["Dragon", "Starliner", "Orion"], 2, ""],
  ],
  "The James Webb Space Telescope, Explained in 3 Minutes": [
    [60, "What kind of light does Webb mainly see?", ["Infrared", "Ultraviolet", "X-rays", "Radio waves"], 0, "Infrared light passes through dust and reaches us from the earliest galaxies."],
    [130, "How far from Earth is Webb?", ["About 400 km", "About 384,000 km", "About 1.5 million km"], 2, "That's roughly four times as far away as the Moon."],
  ],
};

async function seedQuizzes(users: Map<string, string>) {
  let added = 0;
  for (const [title, quizzes] of Object.entries(QUIZZES)) {
    const video = (await db.execute("select id, published_at from videos where title = ? and status = 'ready'", [title])).rows[0];
    if (!video) {
      console.log(`skip: ${title} isn't seeded yet`);
      continue;
    }
    const at = Number(video.published_at);
    for (const [i, [time, question, answers, correct, explanation]] of quizzes.entries()) {
      const id = `qz${video.id}${i}`;
      const r = await db.execute("insert or ignore into video_quizzes (id, video_id, at, question, answers, correct, explanation, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)", [
        id,
        video.id,
        time,
        question,
        JSON.stringify(answers),
        correct,
        explanation,
        at,
      ]);
      if (!r.rowsAffected) continue;
      added++;
      for (const [k, user] of [...users.values()].entries()) {
        const choice = (k * 7 + i * 3) % 10 < 3 ? (correct + 1 + (k % (answers.length - 1))) % answers.length : correct;
        await db.execute("insert or ignore into video_quiz_answers (quiz_id, user_id, choice, created_at) values (?, ?, ?, ?)", [id, user, choice, at + (k + 1) * 3600_000]);
      }
    }
  }
  console.log(`quizzes: ${added} added`);
}

async function main() {
  const channels = new Map<string, string>();
  const users = new Map<string, string>();
  for (const r of (await db.execute(`select id, handle, user_id from channels where handle in (${PEOPLE.map(() => "?").join(", ")})`, PEOPLE)).rows) {
    channels.set(r.handle as string, r.id as string);
    users.set(r.handle as string, r.user_id as string);
  }

  let added = 0;
  for (const [title, lines] of Object.entries(CHATS)) {
    const video = (await db.execute("select id, channel_id, live_started_at, duration from videos where title = ? and live = 'ended'", [title])).rows[0];
    if (!video) {
      console.log(`skip: ${title} isn't seeded yet`);
      continue;
    }
    const start = Number(video.live_started_at);
    for (const [i, [at, who, text, amount]] of lines.entries()) {
      const channel = who === "owner" ? (video.channel_id as string) : channels.get(who);
      if (!channel || at > Number(video.duration)) continue;
      const id = `sc${video.id}${i}`;
      const r = await db.execute("insert or ignore into live_chat (id, video_id, channel_id, text, kind, amount, created_at) values (?, ?, ?, ?, ?, ?, ?)", [
        id,
        video.id,
        channel,
        text,
        amount ? "super_chat" : "text",
        amount ?? null,
        start + at * 1000,
      ]);
      added += r.rowsAffected;
      if (amount && r.rowsAffected) {
        await db.execute("insert or ignore into purchases (id, user_id, kind, item, amount, currency, channel_id, video_id, created_at) values (?, ?, 'super_chat', 'Super Chat', ?, 'USD', ?, ?, ?)", [
          `p${id}`,
          users.get(who)!,
          amount,
          video.channel_id,
          video.id,
          start + at * 1000,
        ]);
      }
    }
  }
  console.log(`live chat: ${added} messages added`);
  await seedComments(channels, users);
  await seedQuizzes(users);
}

void main();
