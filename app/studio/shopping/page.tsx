import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import PageSuspense from "@/components/PageSuspense";
import { Only } from "@/components/studio/Access";
import { TermsButton } from "@/components/studio/EarnActions";
import NoAccess from "@/components/studio/NoAccess";
import ProductTable from "@/components/studio/ProductTable";
import { primary, tab, tabs } from "@/components/studio/styles";
import { access } from "@/lib/access";
import { run } from "@/lib/db";
import { studioProducts } from "@/lib/shopping";

export const metadata: Metadata = { title: "Shopping" };

async function Shopping() {
  const me = await access("view");
  if (!me) return <NoAccess />;
  const { rows } = await run("select partner, commerce_terms_at, currency from channels where id = ?", [me.channel.id]);
  const partner = rows[0]?.partner === "partner";
  return (
    <div className="px-8 pt-6 pb-10">
      <h1 className="text-[32px] leading-10 font-bold">Shopping</h1>
      <div className={`${tabs} mt-4`}>
        <span className={tab(true)}>Products</span>
      </div>
      {partner && rows[0].commerce_terms_at ? (
        <ProductTable products={await studioProducts(me.channel.id)} currency={(rows[0]?.currency as string) ?? "USD"} />
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <Icon name="shopping" size={96} className="text-muted" />
          <p className="mt-6 text-base">{partner ? "Feature products in your videos and open a Store tab" : "Shopping is part of the YouTube Partner Program"}</p>
          <p className="mt-1 mb-6 text-sm text-muted">{partner ? "Review the Commerce Product Module to get started." : "Join the program to feature products in your videos and open a Store tab."}</p>
          {partner ? (
            <Only ability="manage">
              <TermsButton kind="commerce" />
            </Only>
          ) : (
            <Link href="/studio/earn" className={primary}>
              Go to Earn
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function StudioShopping() {
  return (
    <PageSuspense>
      <Shopping />
    </PageSuspense>
  );
}
