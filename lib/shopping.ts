import "server-only";
import { type Scope, scopeOf } from "./analytics";
import { run } from "./db";
import { mediaUrl } from "./media";
import { restrictedFilter } from "./restricted";
import { CARD_COLUMNS, progressColumn, PUBLIC, toCard, type VideoCard } from "./videos";

export type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  image: string | null;
  url: string | null;
  store: { name: string; handle: string; avatar: string | null };
};

const PRODUCT_COLUMNS = `p.id, p.title, p.description, p.price_cents, p.currency, p.image_id, p.url, c.name store_name, c.handle store_handle, c.avatar_id store_avatar`;

function toProduct(r: Record<string, unknown>): Product {
  return {
    id: r.id as string,
    title: r.title as string,
    description: r.description as string,
    price: Number(r.price_cents) / 100,
    currency: r.currency as string,
    image: mediaUrl(r.image_id as string | null),
    url: (r.url as string | null) ?? null,
    store: { name: `${r.store_name} Store`, handle: r.store_handle as string, avatar: mediaUrl(r.store_avatar as string | null) },
  };
}

export async function videoProducts(videoId: string): Promise<Product[]> {
  const { rows } = await run(
    `select ${PRODUCT_COLUMNS} from video_products vp join products p on p.id = vp.product_id join channels c on c.id = p.channel_id
     where vp.video_id = ? order by vp.position, p.created_at`,
    [videoId],
  );
  return rows.map(toProduct);
}

export async function channelProducts(channelId: string): Promise<Product[]> {
  const { rows } = await run(`select ${PRODUCT_COLUMNS} from products p join channels c on c.id = p.channel_id where p.channel_id = ? order by p.created_at desc`, [channelId]);
  return rows.map(toProduct);
}

export async function productCount(channelId: string) {
  const { rows } = await run("select count(*) n from products where channel_id = ?", [channelId]);
  return Number(rows[0]?.n ?? 0);
}

export async function trendingProducts(limit: number): Promise<Product[]> {
  const { rows } = await run(
    `select ${PRODUCT_COLUMNS}, (select coalesce(sum(v.views), 0) from video_products vp join videos v on v.id = vp.video_id where vp.product_id = p.id) reach
     from products p join channels c on c.id = p.channel_id order by reach desc limit ?`,
    [limit],
  );
  return rows.map(toProduct);
}

export async function shoppableVideos(viewerId: string | null, limit: number): Promise<VideoCard[]> {
  const { rows } = await run(
    `select ${CARD_COLUMNS}, ${progressColumn(viewerId)} position from videos v join channels c on c.id = v.channel_id
     where ${PUBLIC} and v.is_short = 0 and ${await restrictedFilter()} and exists (select 1 from video_products vp where vp.video_id = v.id)
     order by v.views desc limit ?`,
    [limit],
  );
  return rows.map(toCard);
}

export type StudioProduct = Product & { tagged: number; createdAt: number };

export async function studioProducts(channelId: string): Promise<StudioProduct[]> {
  const { rows } = await run(
    `select ${PRODUCT_COLUMNS}, p.created_at, (select count(*) from video_products vp where vp.product_id = p.id) tagged
     from products p join channels c on c.id = p.channel_id where p.channel_id = ? order by p.created_at desc`,
    [channelId],
  );
  return rows.map((r) => ({ ...toProduct(r), tagged: Number(r.tagged), createdAt: Number(r.created_at) }));
}

export async function topProducts(scope: Scope, from: number, to: number) {
  const [where, ids] = scopeOf(scope);
  const { rows } = await run(
    `select ${PRODUCT_COLUMNS}, sum(x.clicked) clicks from element_stats x join videos v on v.id = x.video_id join products p on x.element_id = 'product:' || p.id join channels c on c.id = p.channel_id
     where ${where} and x.day >= ? and x.day < ? group by p.id having clicks > 0 order by clicks desc limit 5`,
    [...ids, from, to],
  );
  return rows.map((r) => ({ ...toProduct(r), clicks: Number(r.clicks) }));
}
