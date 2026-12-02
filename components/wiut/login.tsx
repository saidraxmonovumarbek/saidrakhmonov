"use client";

import { useActionState } from "react";
import { login } from "@/app/(wiut)/wiutmaxxing/actions";
import { Label } from "@/components/wiut/bits";

export function WiutLogin({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="grid min-h-dvh items-center px-5 sm:px-12">
      <form action={action} className="w-full max-w-md">
        <Label className="text-white/60">WIUTmaxxing</Label>
        <h1 className="mt-2 text-[clamp(3rem,9vw,6rem)] leading-[0.86] font-semibold tracking-[-0.055em]">Admin</h1>
        {!configured && (
          <p className="mt-6 bg-white px-3 py-2 text-[13px] text-black">
            No password is set. Add <code className="font-semibold">ADMIN_PASSWORD</code> to the environment variables and redeploy.
          </p>
        )}
        <label htmlFor="password" className="mt-10 block">
          <Label className="text-white/60">Password</Label>
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
          className="mt-1 w-full border-b border-white/50 bg-transparent py-2 text-2xl outline-none focus:border-white"
        />
        {state?.error && (
          <p role="alert" className="mt-3 text-[14px] font-medium text-white">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-8 bg-white px-6 py-3 text-[12px] font-semibold tracking-[0.12em] text-blue uppercase disabled:opacity-60"
        >
          {pending ? "Checking…" : "Enter"}
        </button>
      </form>
    </main>
  );
}
