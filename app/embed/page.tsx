import type { Metadata } from "next";
import Embed from "./Embed";

export const metadata: Metadata = { title: "YouTube" };

export default function EmbedPage({ searchParams }: PageProps<"/embed">) {
  return <Embed searchParams={searchParams} />;
}
