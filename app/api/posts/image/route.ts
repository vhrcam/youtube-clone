import { saveImage } from "@/lib/media";
import { viewer } from "@/lib/session";

const MAX = 16 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];

const refuse = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await viewer();
  if (!user?.channel) return refuse("Sign in first", 401);
  const type = req.headers.get("content-type") ?? "";
  if (!TYPES.includes(type)) return refuse("Use a JPG, PNG, GIF or WEBP image");
  if (Number(req.headers.get("content-length")) > MAX) return refuse("Images can be up to 16 MB");
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > MAX) return refuse("Images can be up to 16 MB");
  const media = await saveImage(bytes, user.ownerId, { width: 1600, height: 1600, animated: type === "image/gif" }).catch(() => null);
  return media ? Response.json({ id: media.id }) : refuse("We couldn't read that image");
}
