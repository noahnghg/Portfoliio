import type { Metadata, Viewport } from "next";
import { Archivo, Newsreader } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], weight: "variable", variable: "--font-archivo", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], weight: "variable", axes: ["opsz"], variable: "--font-newsreader", display: "swap" });

/**
 * Runs before paint. "js" lets entrances start hidden; "intro" holds the hero back for the opening.
 * The opening only plays at the top of the page, and the timer clears it if the script never loads.
 */
const boot = `(function(c){c.add("js");if(!location.hash){c.add("intro");setTimeout(function(){c.replace("intro","ready")},13000)}})(document.documentElement.classList)`;

export const metadata: Metadata = {
  title: "Noah Nguyen, software engineer",
  description:
    "Noah Nguyen, software engineer building distributed and AI/ML systems. Applied AI Engineer at OLG, B.Sc. Computer Science at the University of Calgary.",
};

export const viewport: Viewport = { themeColor: "#030d26", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${newsreader.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
