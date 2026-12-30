import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import KeepInView from "@/components/KeepInView";
import Translate from "@/components/Translate";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });

export const metadata: Metadata = {
  title: { default: BRAND, template: `%s - ${BRAND}` },
  description: "Enjoy the videos and music you love, upload original content, and share it all with friends, family, and the world on YouTube.",
};

const SETUP = `(function(){try{var l=document.cookie.match(/(?:^|; )hl=([\\w-]+)/);if(l)document.documentElement.lang=l[1];var m=document.cookie.match(/(?:^|; )theme=([^;]*)/);var t=m?m[1]:"device";if(t==="dark"||(t==="device"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");if(localStorage.getItem("guide-mini")==="1")document.documentElement.classList.add("guide-mini")}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={roboto.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SETUP }} />
        <link rel="search" type="application/opensearchdescription+xml" href="/opensearch?locale=en_US" title={BRAND} />
      </head>
      <body className="min-h-screen font-sans">
        {children}
        <KeepInView />
        <Translate />
      </body>
    </html>
  );
}
