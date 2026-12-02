import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { WiutAdmin } from "@/components/wiut/admin";
import { WiutLogin } from "@/components/wiut/login";
import { isAdmin, passwordConfigured } from "@/lib/auth";
import { readBoard } from "@/lib/wiut/data";
import { hasDatabase } from "@/lib/store";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <Gate />
    </Suspense>
  );
}

/** The login for everyone, the controls for you. */
async function Gate() {
  await connection(); // cookies and env are read on every visit
  if (!(await isAdmin())) return <WiutLogin configured={passwordConfigured()} />;
  const board = await readBoard();
  const storage = hasDatabase() ? "ok" : process.env.VERCEL ? "missing" : "local";
  return <WiutAdmin initial={board} storage={storage} />;
}
