import type { Metadata, Viewport } from "next";
import { Google_Sans_Flex } from "next/font/google";
import "./wiut.css";

// Fallback for OpenAI Sans (loaded in wiut.css), in case its CDN refuses.
const fallback = Google_Sans_Flex({ variable: "--font-gsf", subsets: ["latin"], display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "WIUTmaxxing", template: "%s · WIUTmaxxing" },
  description: "The live leaderboard of CIFS students in the dorm. Every exam, every module, every rank.",
  // real names and marks: keep the board out of search engines
  robots: { index: false, follow: false },
  openGraph: {
    title: "WIUTmaxxing",
    description: "The live leaderboard of CIFS students in the dorm.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#083d8b",
  colorScheme: "dark",
};

/** Its own root layout: nothing from the rest of the site is loaded here. */
export default function WiutLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fallback.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
