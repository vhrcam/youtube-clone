import { run } from "../../lib/db";
import { saveImage } from "../../lib/media";
import type { Frame } from "./catalog";

const HOUR = 3_600_000;

type Note = { on: string; by: string; hours: number; text: string; likes?: number; held?: true; hearted?: true; re?: number };

const COMMENTS: Note[] = [
  { on: "93Zbzh1KQUc", by: "marcusbell", hours: 0.3, text: "Do you happen to have the raw audio from this one? Great tips in the last video btw", likes: 2 },
  { on: "93Zbzh1KQUc", by: "avathompson", hours: 0.8, text: "Big fan 🎉 this channel got me into rockets", likes: 5 },
  { on: "93Zbzh1KQUc", by: "samrivera", hours: 3, text: "Thank you for explaining the hold at T-10, I finally understand why it's there", likes: 11 },
  { on: "93Zbzh1KQUc", by: "priyaraman", hours: 6, text: "What lens did you use for the close-up?", likes: 34 },
  { on: "93Zbzh1KQUc", by: "orbitdaily", hours: 5, text: "A 600mm with a 2x extender, about 8 km away.", likes: 41, re: 3 },
  { on: "93Zbzh1KQUc", by: "priyaraman", hours: 4, text: "8 km and it still looks like that, wow", likes: 6, re: 3 },
  { on: "Dbgn53hDrZU", by: "noahpatel", hours: 9, text: "Is this the same barge they used for the shuttle tanks?", likes: 19 },
  { on: "Dbgn53hDrZU", by: "owengallagher", hours: 14, text: "The scale of that building never stops being amazing", likes: 27, hearted: true },
  { on: "Dbgn53hDrZU", by: "lenafischer", hours: 20, text: "Part 2 with the stacking please!", likes: 15 },
  { on: "Dbgn53hDrZU", by: "diegoramos", hours: 26, text: "The music is way too loud compared to the narration", likes: 8 },
  { on: "sOqwTc0K1K4", by: "graceliu", hours: 30, text: "That moonrise shot is perfect. Any chance of a wallpaper version?", likes: 52 },
  { on: "sOqwTc0K1K4", by: "ethanbrooks", hours: 41, text: "Watched this with my grandfather, who worked on Apollo. He loved it.", likes: 210, hearted: true },
  { on: "sOqwTc0K1K4", by: "sofiaalvarez", hours: 50, text: "A bit slow in the middle, but the ending is worth it", likes: 4 },
  { on: "PkzECtjYeng", by: "zoemartin", hours: 60, text: "I've watched this trailer about 20 times now. So excited!", likes: 88 },
  { on: "PkzECtjYeng", by: "liamoconnor", hours: 70, text: "@spacedesk has the full crew interview if anyone wants more", likes: 9 },
  { on: "PkzECtjYeng", by: "jordanellis", hours: 82, text: "Is there a version of this without the voiceover?", likes: 3 },
  { on: "qspHEl85qQE", by: "hanakim", hours: 5, text: "The way it just goes 🚀🚀", likes: 73 },
  { on: "qspHEl85qQE", by: "mayachen", hours: 11, text: "How is it so quiet from this distance?", likes: 12 },
  { on: "qspHEl85qQE", by: "marcusbell", hours: 28, text: "Best angle of the launch, hands down", likes: 31 },
  { on: "ZSXkXAGHHEs", by: "graceliu", hours: 16, text: "@rileycarter was right about the causeway, best view on the coast", likes: 7 },
  { on: "ZSXkXAGHHEs", by: "sofiaalvarez", hours: 90, text: "The splashdown part gave me chills", likes: 45 },
  { on: "_MzFk9WG8geureXef1VUTmAo", by: "ethanbrooks", hours: 7, text: "Whichever one has the loudest sound", likes: 6 },
  { on: "pQx7Vt2mYk9ZrB4sLw8NcEhA", by: "priyaraman", hours: 13, text: "The third one! Will you sell prints?", likes: 18 },
  { on: "93Zbzh1KQUc", by: "diegoramos", hours: 2, text: "Full-length mirror of this is on my page www.launch-clips.example", held: true },
  { on: "Dbgn53hDrZU", by: "jordanellis", hours: 12, text: "People who think this is boring are morons", held: true },
  { on: "sOqwTc0K1K4", by: "liamoconnor", hours: 33, text: "Buy cheap telescopes here https://telescopes.example/deal", held: true },
];

const LESSONS: Note[] = [
  { on: "Webb Telescope Basics", by: "mayachen", hours: 52, text: "Finished both lessons in one evening. The sunshield part finally makes sense to me", likes: 14, hearted: true },
  { on: "Webb Telescope Basics", by: "noahpatel", hours: 31, text: "Will there be a lesson about how the mirrors line up?", likes: 9 },
  { on: "Webb Telescope Basics", by: "deepfield", hours: 27, text: "Yes, that one is next.", likes: 12, re: 1 },
  { on: "Earth Science From Orbit", by: "graceliu", hours: 76, text: "Using this with my 8th graders this week, thank you!", likes: 21, hearted: true },
  { on: "Earth Science From Orbit", by: "owengallagher", hours: 19, text: "Which lesson should I start with if I only have 10 minutes?", likes: 4 },
];

type Entry = { id: string; in: string; by: string; hours: number; text: string; likes?: number; held?: true; poll?: string[]; votes?: number[]; image?: Frame };

const POSTS: Entry[] = [
  { id: "communityOrbit0000000001", in: "orbitdaily", by: "hanakim", hours: 3, text: "Made it to the causeway for the first time last night. Totally worth the 4 am alarm.", likes: 164, image: { video: "sOqwTc0K1K4", at: 150 } },
  { id: "communityOrbit0000000002", in: "orbitdaily", by: "marcusbell", hours: 9, text: "Where do you all watch launches from?", likes: 58, poll: ["The causeway", "Titusville", "Couch, volume up", "Never seen one in person"], votes: [84, 61, 240, 133] },
  { id: "communityOrbit0000000003", in: "orbitdaily", by: "zoemartin", hours: 22, text: "Reading list for anyone waiting on the next launch:\n\n• Carrying the Fire\n• Failure Is Not an Option\n• The Right Stuff\n\nWhat would you add?", likes: 97 },
  { id: "communityOrbit0000000004", in: "orbitdaily", by: "graceliu", hours: 47, text: "My daughter built a cardboard SLS after watching the trailer. It has already flown twice.", likes: 321 },
  { id: "communityOrbit0000000005", in: "orbitdaily", by: "liamoconnor", hours: 5, text: "Selling launch viewing tickets, message me at www.launch-seats.example", held: true },
  { id: "communityOrbit0000000006", in: "orbitdaily", by: "diegoramos", hours: 11, text: "Anyone who missed the livestream is an idiot lol", held: true },
  { id: "communityMovie0000000001", in: "openmovienight", by: "sofiaalvarez", hours: 8, text: "Rewatched Sintel with the lights off. Still not over it.", likes: 76 },
  { id: "communityMovie0000000002", in: "openmovienight", by: "noahpatel", hours: 31, text: "Which short should we vote for next?", likes: 34, poll: ["Spring", "Cosmos Laundromat", "Agent 327"], votes: [61, 48, 72] },
];

const PEOPLE = [
  ["orbitdaily", "samrivera", "manager"],
  ["orbitdaily", "mayachen", "moderator"],
  ["orbitdaily", "ethanbrooks", "approved"],
  ["openmovienight", "hanakim", "moderator"],
];

const people = async () => new Map((await run("select id, handle, user_id from channels")).rows.map((r) => [r.handle as string, { id: r.id as string, userId: r.user_id as string }]));

const COLUMN = { videos: "video_id", posts: "post_id", playlists: "playlist_id" };

async function addComments(notes: Note[], prefix: string) {
  const channels = await people();
  const now = Date.now();
  const targets = new Map<string, keyof typeof COLUMN>();
  for (const [i, c] of notes.entries()) {
    if (!c.on) continue;
    const table = c.on.startsWith("PL") ? "playlists" : c.on.length > 11 ? "posts" : "videos";
    const { rowsAffected } = await run(
      `insert or ignore into comments (id, ${COLUMN[table]}, parent_id, channel_id, text, likes, status, hearted_at, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`${prefix}${i}`, c.on, c.re == null ? null : `${prefix}${c.re}`, channels.get(c.by)!.id, c.text, c.likes ?? 0, c.held ? "held" : "published", c.hearted ? now : null, now - c.hours * HOUR],
    );
    if (rowsAffected && c.re != null) await run("update comments set reply_count = reply_count + 1 where id = ?", [`${prefix}${c.re}`]);
    targets.set(c.on, table);
  }
  for (const [id, table] of targets) {
    await run(`update ${table} set comment_count = (select count(*) from comments where ${COLUMN[table]} = ?1 and status = 'published') where id = ?1`, [id]);
  }
}

export async function seedLessons() {
  const { rows } = await run("select id, title from playlists where format = 'course'");
  const courses = new Map(rows.map((r) => [r.title as string, r.id as string]));
  await addComments(LESSONS.map((c) => ({ ...c, on: courses.get(c.on) ?? "" })), "cl");
  console.log(`courses: ${LESSONS.length} comments`);
}

export async function seedCommunity(grab: (frame: Frame) => Promise<Buffer>) {
  const channels = await people();
  const now = Date.now();
  await run("update channels set community_on = 1 where handle in ('orbitdaily', 'openmovienight', 'freeplay')");
  for (const [owner, person, role] of PEOPLE) {
    await run("insert or ignore into channel_people (channel_id, person_id, role, created_at) values (?, ?, ?, ?)", [channels.get(owner)!.id, channels.get(person)!.id, role, now]);
  }

  await addComments(COMMENTS, "cs");
  await seedLessons();

  for (const p of POSTS) {
    if ((await run("select 1 from posts where id = ?", [p.id])).rows.length) continue;
    const author = channels.get(p.by)!;
    const image = p.image ? (await saveImage(await grab(p.image), author.userId, { width: 1280, height: 1280 }, "seed/posts")).id : null;
    await run("insert into posts (id, channel_id, community_id, status, text, image_id, images, poll, likes, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [
      p.id,
      author.id,
      channels.get(p.in)!.id,
      p.held ? "held" : "published",
      p.text,
      image,
      image && JSON.stringify([image]),
      p.poll ? JSON.stringify({ options: p.poll, base: p.votes }) : null,
      p.likes ?? 0,
      now - p.hours * HOUR,
    ]);
  }
  console.log(`community: ${COMMENTS.length} comments, ${POSTS.length} viewer posts`);
}
