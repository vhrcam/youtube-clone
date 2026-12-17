import sharp from "sharp";

const SIZE = 800;

const shadow = (x: number, y: number, w: number, h: number, r: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter></defs><rect x="${x + 6}" y="${y + 14}" width="${w}" height="${h}" rx="${r}" fill="rgba(0,0,0,0.28)" filter="url(#s)"/></svg>`,
  );

export async function poster(frame: Buffer) {
  const [w, h] = [450, 600];
  const art = await sharp(frame).resize(w - 40, h - 40, { fit: "cover" }).toBuffer();
  const x = (SIZE - w) / 2;
  const y = (SIZE - h) / 2;
  return sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: "#e8e2d8" } })
    .composite([
      { input: shadow(x, y, w, h, 2), top: 0, left: 0 },
      { input: { create: { width: w, height: h, channels: 3, background: "#fbfaf7" } }, top: y, left: x },
      { input: art, top: y + 20, left: x + 20 },
    ])
    .jpeg({ quality: 88 })
    .toBuffer();
}

export async function sticker(logo: Buffer) {
  const d = 500;
  const inner = 452;
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${inner}" height="${inner}"><circle cx="${inner / 2}" cy="${inner / 2}" r="${inner / 2}" fill="#fff"/></svg>`);
  const art = await sharp(logo).resize(inner, inner, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  const ring = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${d}" height="${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2}" fill="#ffffff"/></svg>`);
  const x = (SIZE - d) / 2;
  return sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: "#f1f1f1" } })
    .composite([
      { input: shadow(x, x, d, d, d / 2), top: 0, left: 0 },
      { input: ring, top: x, left: x },
      { input: art, top: x + (d - inner) / 2, left: x + (d - inner) / 2 },
    ])
    .jpeg({ quality: 88 })
    .toBuffer();
}

const TEE = "M262 150 L338 118 C362 160 438 160 462 118 L538 150 L670 262 L604 350 L548 312 L548 700 L252 700 L252 312 L196 350 L130 262 Z";

export async function tee(frame: Buffer, color: string) {
  const shirt = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}"><defs><filter id="s"><feGaussianBlur stdDeviation="10"/></filter><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0.10"/><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></linearGradient></defs><path d="${TEE}" transform="translate(4 12)" fill="rgba(0,0,0,0.25)" filter="url(#s)"/><path d="${TEE}" fill="${color}"/><path d="${TEE}" fill="url(#g)"/><path d="M338 118 C362 160 438 160 462 118" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="6"/></svg>`,
  );
  const print = await sharp(frame).resize(210, 210, { fit: "cover" }).toBuffer();
  return sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: "#f4f4f4" } })
    .composite([
      { input: shirt, top: 0, left: 0 },
      { input: print, top: 262, left: 295 },
    ])
    .jpeg({ quality: 88 })
    .toBuffer();
}
