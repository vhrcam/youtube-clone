import { run } from "../../lib/db";
import { publishFeed, readFeed, submitFeed } from "../../lib/podcasts";
import { jobsIdle } from "../../lib/transcode";

const FEEDS = [
  {
    handle: "planettalk",
    url: "https://feeds.megaphone.fm/NATIONALAERONAUTICSANDSPACEADMINISTRATION1776343825",
    credit: "Audio: NASA, Houston We Have a Podcast (public domain). NASA does not endorse this channel.",
  },
];

const EPISODES = 3;

export async function seedPodcasts() {
  for (const f of FEEDS) {
    const { rows } = await run("select c.id, c.user_id, (select count(*) from podcast_feeds p where p.channel_id = c.id and p.url = ?) have from channels c where c.handle = ?", [f.url, f.handle]);
    const c = rows[0];
    if (!c || Number(c.have)) continue;
    const [channel, user] = [c.id as string, c.user_id as string];
    const feed = await readFeed(channel, f.url);
    const since = "error" in feed ? 0 : (feed.episodes.map((e) => e.published).sort((a, b) => b - a)[EPISODES] ?? 0);
    const result = await submitFeed(channel, user, f.url, { since, paid: false });
    console.log("error" in result ? `podcast ${f.handle}: ${result.error}` : `podcast ${f.handle}: ${result.title}, ${result.episodes} episodes`);
    await jobsIdle();
    if ("id" in result) await publishFeed(channel, user, result.id);
  }
  for (const f of FEEDS)
    await run(
      `update videos set description = description || ? where description not like ? and id in (
         select e.video_id from podcast_episodes e join podcast_feeds p on p.id = e.feed_id join channels c on c.id = p.channel_id where c.handle = ? and p.url = ?)`,
      [`\n\n${f.credit}`, `%${f.credit}%`, f.handle, f.url],
    );
}
