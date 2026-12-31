import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "This page isn't available" };
export const instant = false;

export default function Missing() {
  notFound();
}
