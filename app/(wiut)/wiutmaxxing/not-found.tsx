import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-white/60 uppercase">404</p>
        <h1 className="mt-3 text-5xl font-semibold tracking-[-0.04em] sm:text-7xl">Not on the board.</h1>
        <Link href="/wiutmaxxing" className="mt-8 inline-block bg-white px-5 py-2.5 text-sm font-semibold text-blue uppercase tracking-[0.08em]">
          Back to the leaderboard
        </Link>
      </div>
    </main>
  );
}
