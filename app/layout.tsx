import type { Metadata } from "next";
import { Inter, Bricolage_Grotesque, Mrs_Saint_Delafield } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: "variable", axes: ["opsz"], variable: "--font-bricolage", display: "swap" });
const signature = Mrs_Saint_Delafield({ subsets: ["latin"], weight: "400", variable: "--font-signature", display: "swap" });

export const metadata: Metadata = {
  title: "noahnghg",
  description:
    "Noah Nguyen, software engineer building distributed and AI/ML systems. Applied AI Engineer at OLG, B.Sc. Computer Science at the University of Calgary.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${bricolage.variable} ${signature.variable}`}>
      <head>
        {/* Flag JS before paint so reveal content starts hidden only when it can be revealed. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
