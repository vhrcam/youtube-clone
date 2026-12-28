import { Suspense } from "react";
import ChannelGrid from "@/components/channel/ChannelGrid";

async function Content({ params, searchParams }: PageProps<"/[handle]/shorts">) {
  const [{ handle }, { sort }] = await Promise.all([params, searchParams]);
  return <ChannelGrid handle={handle} sortParam={sort} kind="shorts" />;
}

export default function ChannelShorts(props: PageProps<"/[handle]/shorts">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
