import PageSuspense from "@/components/PageSuspense";
import ProductCard from "@/components/shopping/ProductCard";
import Unavailable from "@/components/Unavailable";
import { channelProducts } from "@/lib/shopping";
import { channelFromParam } from "../../data";

async function Store({ params }: PageProps<"/[handle]/store">) {
  const channel = await channelFromParam((await params).handle);
  if (!channel) return <Unavailable />;
  const products = await channelProducts(channel.id);
  if (!products.length) return <p className="py-20 text-center text-base text-muted">This channel doesn&apos;t have any products.</p>;
  return (
    <div className="pt-6">
      <h2 translate="no" className="mb-4 text-base font-medium">{products[0].store.name}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4 gap-y-8">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  );
}

export default function ChannelStore(props: PageProps<"/[handle]/store">) {
  return (
    <PageSuspense>
      <Store {...props} />
    </PageSuspense>
  );
}
