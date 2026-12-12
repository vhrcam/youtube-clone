import { viewer } from "@/lib/session";
import { guideSubscriptions } from "@/lib/subscriptions";
import GuideFrame from "./GuideFrame";

export default async function Guide() {
  const me = await viewer();
  const subs = me ? await guideSubscriptions(me.id) : [];
  return <GuideFrame signedIn={Boolean(me)} subs={subs} />;
}
