import { run } from "../../lib/db";

const MOVIES = [
  { video: "qT8sKf3WzJU", trailer: "bL5nYc9RxPo", year: 1924, rating: "Not rated", genre: "Comedy", rent: 399, buy: 999 },
  { video: "e7HdMv2GkZs", trailer: "Wf4tJq6NaXi", year: 1902, rating: "Not rated", genre: "Science fiction", rent: 299, buy: 599 },
  { video: "u3PzRk8LsBc", trailer: null, year: 1903, rating: "Not rated", genre: "Western", rent: null, buy: null },
];

export async function seedMovies() {
  const { rows } = await run("select id from videos where status = 'ready'");
  const ready = new Set(rows.map((r) => r.id as string));
  const list = MOVIES.filter((m) => ready.has(m.video));
  for (const m of list) {
    await run(
      `insert into movies (video_id, year, rating, genre, rent, buy, trailer_id) values (?, ?, ?, ?, ?, ?, ?)
       on conflict (video_id) do update set year = excluded.year, rating = excluded.rating, genre = excluded.genre, rent = excluded.rent, buy = excluded.buy, trailer_id = excluded.trailer_id`,
      [m.video, m.year, m.rating, m.genre, m.rent, m.buy, m.trailer && ready.has(m.trailer) ? m.trailer : null],
    );
  }
  console.log(`movies: ${list.length}`);
}
