import { cn } from "@/lib/utils";

/** ▲ 3 / ▼ 2 / – / NEW, like a league table on TV. */
export function Move({ move, isNew, className }: { move: number | null; isNew?: boolean; className?: string }) {
  const base = "inline-flex h-5 min-w-9 items-center justify-center gap-0.5 px-1.5 text-[11px] font-semibold tnum leading-none";
  if (isNew) {
    return (
      <span className={cn(base, "bg-white/0 text-current ring-1 ring-current ring-inset", className)} title="New on the board">
        NEW
      </span>
    );
  }
  if (move == null || move === 0) {
    return (
      <span className={cn(base, "text-current opacity-45", className)} title={move === 0 ? "No change" : undefined}>
        –
      </span>
    );
  }
  const up = move > 0;
  return (
    <span
      className={cn(base, up ? "bg-up text-white" : "bg-down text-white", className)}
      title={up ? `Up ${move} place${move === 1 ? "" : "s"}` : `Down ${-move} place${move === -1 ? "" : "s"}`}
    >
      <svg viewBox="0 0 10 10" className={cn("size-2", !up && "rotate-180")} aria-hidden="true">
        <path d="M5 1.5 9.5 8.5h-9z" fill="currentColor" />
      </svg>
      {Math.abs(move)}
      <span className="sr-only">{up ? " up" : " down"}</span>
    </span>
  );
}

/** A thin settings-style slider showing a mark out of 100. */
export function Bar({ value, className }: { value: number | null; className?: string }) {
  return (
    <span className={cn("relative block h-[5px] w-full bg-current/20", className)} aria-hidden="true">
      <span
        className="absolute inset-y-0 left-0 bg-current transition-[width] duration-500 ease-out"
        style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }}
      />
    </span>
  );
}

/** Small uppercase label, the voice of a settings screen. */
export function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[11px] font-semibold tracking-[0.16em] uppercase", className)}>{children}</p>;
}

/** A key cap for the hint bar at the bottom. */
export function Key({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-grid h-5 min-w-5 place-items-center rounded-full border border-current/60 px-1 text-[10px] font-semibold leading-none">
      {children}
    </span>
  );
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Same output on the server and in every browser: always Tashkent time. */
export function when(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : DATE.format(d);
}

export const pad = (rank: number | null) => (rank == null ? "–" : String(rank).padStart(2, "0"));

/** A native dropdown in the board's style: an underline, white text on the blue. */
export function Select({
  value,
  onChange,
  children,
  className,
  ...rest
}: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "onChange"> & { onChange: (value: string) => void }) {
  return (
    <span className={cn("relative inline-block", className)}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer appearance-none border-b border-white/45 bg-transparent py-1.5 pr-7 text-inherit outline-none transition-colors hover:border-white focus:border-white [&>option]:bg-[#083d8b] [&>option]:text-white"
        {...rest}
      >
        {children}
      </select>
      <svg viewBox="0 0 10 10" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-1 size-2.5 -translate-y-1/2">
        <path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

/** A small country flag (SVGs in public/wiutmaxxing/flags, so they look the same on every computer). */
export function Flag({ code, name, className }: { code: string | undefined; name?: string; className?: string }) {
  if (!code) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs, nothing to optimise
    <img
      src={`/wiutmaxxing/flags/${code.toLowerCase()}.svg`}
      alt={name ?? code}
      title={name}
      width={18}
      height={12}
      loading="lazy"
      className={cn("inline-block h-3 w-[18px] shrink-0 object-cover shadow-[0_0_0_1px_rgb(0_0_0/0.12)]", className)}
    />
  );
}
