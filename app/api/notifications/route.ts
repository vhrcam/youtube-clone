import { listNotifications, unseenCount } from "@/lib/notifications";
import { viewer } from "@/lib/session";

export async function GET(req: Request) {
  const me = await viewer();
  if (!me) return Response.json({ error: "Sign in" }, { status: 401 });
  if (new URL(req.url).searchParams.get("count")) return Response.json({ unseen: await unseenCount(me.id) });
  return Response.json({ items: await listNotifications(me.id), unseen: await unseenCount(me.id) });
}
