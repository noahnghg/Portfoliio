import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], weight: "variable", axes: ["wdth"], variable: "--font-archivo", display: "swap" });

/**
 * Runs before paint. "js" lets entrances start hidden; "intro" holds the hero back for the opening.
 * The opening only plays at the top of the page, and the timer clears it if the script never loads.
 */
const boot = `(function(c){c.add("js");if(!location.hash){c.add("intro");setTimeout(function(){c.replace("intro","ready")},6500)}})(document.documentElement.classList)`;

export const metadata: Metadata = {
  title: "noahnghg",
  description:
    "Noah Nguyen, software engineer building distributed and AI/ML systems. Applied AI Engineer at OLG, B.Sc. Computer Science at the University of Calgary.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={archivo.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
