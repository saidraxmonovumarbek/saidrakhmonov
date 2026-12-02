import type { Metadata } from "next";
import { Albert_Sans } from "next/font/google";
import Link from "next/link";
import "./(site)/globals.css";

// Addresses that match no page at all. The site has two root layouts (the
// personal site and /wiutmaxxing), so this page brings its own <html>.
const display = Albert_Sans({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Not found",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} antialiased`}>
      <body className="grid min-h-dvh place-items-center px-4">
        <div data-panel className="card w-full max-w-xl px-6 py-24 text-center">
          <p className="font-mono text-xs tracking-[0.18em] text-lilac">404</p>
          <h1 className="mt-4 text-6xl font-medium tracking-[-0.05em]">Lost in the current</h1>
          <p className="mx-auto mt-4 max-w-sm text-muted">
            This page does not exist, or it drifted off. Let&apos;s get you back.
          </p>
          <Link href="/" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-[#0c0915]">
            ← Back home
          </Link>
        </div>
      </body>
    </html>
  );
}
