import path from "node:path";
import sharp from "sharp";
import { run } from "../../lib/db";
import { saveImage, UPLOADS } from "../../lib/media";

const WATERMARKS: Record<string, "end" | "entire"> = { orbitdaily: "end", openmovienight: "end", spacedesk: "entire", deepfield: "end" };

export async function seedWatermarks() {
  let added = 0;
  for (const [handle, mode] of Object.entries(WATERMARKS)) {
    const { rows } = await run("select c.id, c.user_id, c.watermark_id, m.path from channels c join media m on m.id = c.avatar_id where c.handle = ?", [handle]);
    const c = rows[0];
    if (!c || c.watermark_id) continue;
    const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="150"><circle cx="75" cy="75" r="75"/></svg>');
    const round = await sharp(path.join(UPLOADS, c.path as string)).resize(150, 150).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    const media = await saveImage(round, c.user_id as string, { width: 150, height: 150, alpha: true }, "seed/watermarks");
    await run("update channels set watermark_id = ?, watermark_mode = ? where id = ?", [media.id, mode, c.id]);
    added++;
  }
  console.log(`watermarks: ${added} new`);
}
