import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

const icon = (name: string, size: number) => ({ src: `/icons/${name}-${size}.png`, sizes: `${size}x${size}`, type: "image/png" });
const shortcut = (name: string, url: string, picture: string) => ({ name, url, icons: [icon(picture, 512)] });

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND,
    short_name: BRAND,
    start_url: "/",
    scope: "/",
    display: "minimal-ui",
    background_color: "#FFFFFF",
    theme_color: "#FF0033",
    icons: [icon("icon", 144), icon("icon", 192), icon("icon", 512), { ...icon("monochrome", 16), purpose: "monochrome" }, { ...icon("monochrome", 32), purpose: "monochrome" }],
    shortcuts: [shortcut("Subscriptions", "/feed/subscriptions", "subscriptions"), shortcut("Shorts", "/shorts", "shorts"), shortcut("Search", "/results", "search")],
  };
}
