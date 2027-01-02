import AllowGifts from "@/components/channel/AllowGifts";
import PageSuspense from "@/components/PageSuspense";
import { run } from "@/lib/db";
import { viewer } from "@/lib/session";
import ChannelHome from "../page";
import { channelFromParam } from "../../data";

async function Prompt({ params }: { params: PageProps<"/[handle]/allow_gifts">["params"] }) {
  const [channel, me] = await Promise.all([params.then((p) => channelFromParam(p.handle)), viewer()]);
  if (!channel) return null;
  const allowed = me ? Boolean((await run("select allow_gifts from users where id = ?", [me.id])).rows[0]?.allow_gifts) : false;
  return <AllowGifts channel={{ name: channel.name, handle: channel.handle }} signedIn={Boolean(me)} allowed={allowed} />;
}

export default function ChannelAllowGifts(props: PageProps<"/[handle]/allow_gifts">) {
  return (
    <>
      <ChannelHome {...props} />
      <PageSuspense>
        <Prompt params={props.params} />
      </PageSuspense>
    </>
  );
}
