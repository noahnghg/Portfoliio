import type { Metadata } from "next";
import { Inter, Inter_Tight, IBM_Plex_Mono, Mrs_Saint_Delafield } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body", display: "swap" });
const interTight = Inter_Tight({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });
const signature = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--font-signature", display: "swap" });

export const metadata: Metadata = {
  title: "noahnghg",
  description:
    "Noah Nguyen — Software Engineer building distributed and AI/ML systems. Applied AI Engineer at OLG, B.Sc. Computer Science at the University of Calgary.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Flag JS before paint so scroll-reveal content starts hidden only when it can be revealed. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className={`${inter.variable} ${interTight.variable} ${plexMono.variable} ${signature.variable}`}>
        {children}
      </body>
    </html>
  );
}
