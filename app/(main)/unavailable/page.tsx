import type { Metadata } from "next";
import Unavailable from "@/components/Unavailable";

export const metadata: Metadata = { title: "This page isn't available" };

export default function UnavailablePage() {
  return <Unavailable />;
}
