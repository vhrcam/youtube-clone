import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import NoChannel from "@/components/studio/NoChannel";
import ProductTable from "@/components/studio/ProductTable";
import { run } from "@/lib/db";
import { viewer } from "@/lib/session";
import { studioProducts } from "@/lib/shopping";

export const metadata: Metadata = { title: "Shopping" };

async function Shopping() {
  const me = await viewer();
  if (!me?.channel) return <NoChannel />;
  const { rows } = await run("select partner, currency from channels where id = ?", [me.channel.id]);
  const partner = rows[0]?.partner === "partner";
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[25px] font-medium">Shopping</h1>
      <div className="mt-4 flex border-b border-studio-border">
        <span className="flex h-12 items-center border-b-[3px] border-[#cc0000] px-6 text-[15px] font-medium">Products</span>
      </div>
      {partner ? (
        <ProductTable products={await studioProducts(me.channel.id)} currency={(rows[0]?.currency as string) ?? "USD"} />
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <Icon name="shopping" size={96} className="text-muted" />
          <p className="mt-6 text-[15px]">Shopping is part of the YouTube Partner Program</p>
          <p className="mt-1 text-[13px] text-muted">Join the program to feature products in your videos and open a Store tab.</p>
          <Link href="/studio/earn" className="mt-6 flex h-9 items-center rounded-sm bg-blue px-4 text-sm font-medium text-white uppercase">
            Go to Earn
          </Link>
        </div>
      )}
    </div>
  );
}

export default function StudioShopping() {
  return (
    <Suspense>
      <Shopping />
    </Suspense>
  );
}
