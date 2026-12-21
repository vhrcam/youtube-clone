import { clipCount } from "@/lib/clips";
import { viewer } from "@/lib/session";
import { guideSubscriptions } from "@/lib/subscriptions";
import GuideFrame from "./GuideFrame";

export default async function Guide() {
  const me = await viewer();
  const [subs, clips] = me ? await Promise.all([guideSubscriptions(me.id), me.channel ? clipCount(me.channel.id) : 0]) : [[], 0];
  return <GuideFrame signedIn={Boolean(me)} premium={Boolean(me?.premium)} subs={subs} hasClips={clips > 0} />;
}
