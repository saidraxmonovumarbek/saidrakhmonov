"use client";

import { AnimatePresence, LayoutGroup, motion, useInView } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LinkedinIcon, TelegramIcon } from "@/components/icons";
import { Bar, Flag, Key, Label, Move, pad, Select, when } from "@/components/wiut/bits";
import { RegionLeague } from "@/components/wiut/region-map";
import { countryName } from "@/lib/wiut/countries";
import {
  finalWeight,
  formatMark,
  grade,
  moduleMark,
  countryOf,
  placeOf,
  rankBoard,
  REGIONS,
  whereFrom,
  type Board,
  type Row,
} from "@/lib/wiut/grading";
import { cn } from "@/lib/utils";

const EASE = [0.21, 0.47, 0.32, 0.98] as const;

/**
 * The public board, laid out like a game's settings screen: tabs across the
 * top, the standings on the left, the selected student on the right, and big
 * type straight on the blue with no cards.
 */
export function Leaderboard({ board }: { board: Board }) {
  const router = useRouter();
  const views = useMemo(() => [{ id: "overall", code: "Overall" }, ...board.modules], [board.modules]);
  const [view, setView] = useState("overall");
  const activeView = views.some((v) => v.id === view) ? view : "overall";
  // "From" filter: "all", "c:UZ" (a whole country) or "r:Samarkand" (a region of Uzbekistan)
  const [region, setRegion] = useState("all");
  const origins = useMemo(() => {
    const byCountry = new Map<string, number>();
    const byRegion = new Map<string, number>();
    for (const s of board.students) {
      const c = countryOf(s);
      if (c) byCountry.set(c, (byCountry.get(c) ?? 0) + 1);
      if (s.region) byRegion.set(s.region, (byRegion.get(s.region) ?? 0) + 1);
    }
    return {
      uz: byCountry.get("UZ") ?? 0,
      regions: REGIONS.filter((r) => byRegion.has(r)).map((r) => ({ value: `r:${r}`, name: r, count: byRegion.get(r)! })),
      countries: [...byCountry]
        .filter(([c]) => c !== "UZ")
        .map(([c, count]) => ({ value: `c:${c}`, name: countryName(c), count }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [board.students]);
  const filters = [
    ...(origins.uz ? [{ value: "c:UZ", name: "Uzbekistan" }] : []),
    ...origins.regions,
    ...origins.countries,
  ];
  const activeRegion = filters.some((f) => f.value === region) ? region : "all";
  const activeName = filters.find((f) => f.value === activeRegion)?.name;
  // positions stay the real ones on the whole board; the filter only hides rows
  const rows = useMemo(() => {
    const all = rankBoard(board, activeView);
    if (activeRegion === "all") return all;
    const [kind, value] = [activeRegion.slice(0, 1), activeRegion.slice(2)];
    return all.filter((r) => (kind === "r" ? r.student.region === value : countryOf(r.student) === value));
  }, [board, activeView, activeRegion]);
  const byModule = useMemo(
    () => Object.fromEntries(board.modules.map((m) => [m.id, rankBoard(board, m.id)])),
    [board],
  );
  const overall = useMemo(() => rankBoard(board, "overall"), [board]);

  const [picked, setPicked] = useState<string | null>(null);
  // on phones the details open under a row only when you tap it (tap again to close)
  const [opened, setOpened] = useState<string | null>(null);
  const selectedId = rows.some((r) => r.student.id === picked) ? picked : (rows[0]?.student.id ?? null);
  const selected = rows.find((r) => r.student.id === selectedId) ?? null;
  const listRef = useRef<HTMLOListElement>(null);
  // the big background number belongs to the standings: hide it over the region league
  const regionsRef = useRef<HTMLDivElement>(null);
  const atRegions = useInView(regionsRef, { amount: 0.15 });

  // live: pick up new results without a reload
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && router.refresh();
    const id = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router]);

  // ↑ ↓ move through the standings, ← → switch tabs
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const i = views.findIndex((v) => v.id === activeView);
        const next = views[(i + (e.key === "ArrowRight" ? 1 : -1) + views.length) % views.length];
        setView(next.id);
        e.preventDefault();
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length > 0) {
        const i = rows.findIndex((r) => r.student.id === selectedId);
        const next = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
        setPicked(next.student.id);
        listRef.current
          ?.querySelector<HTMLElement>(`[data-id="${next.student.id}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        e.preventDefault();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [views, activeView, rows, selectedId]);

  const ranked = rows.filter((r) => r.rank != null).length;
  const updated = when(board.updatedAt);
  const since = when(board.baseline?.at);
  const viewName = activeView === "overall" ? "Overall" : (board.modules.find((m) => m.id === activeView)?.code ?? "");

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col px-4 pt-6 pb-8 sm:px-8 sm:pt-10 lg:px-12">
      {/* the big number floating behind everything */}
      <div aria-hidden="true" className="transition-opacity duration-500" style={{ opacity: atRegions ? 0 : 1 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${activeView}-${selected?.rank ?? "x"}`}
            aria-hidden="true"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -40 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="pointer-events-none fixed right-[-0.06em] bottom-[-0.2em] -z-0 text-[42vw] leading-none font-semibold tracking-[-0.08em] text-white/[0.055] tnum select-none lg:text-[30vw]"
          >
            {selected?.rank != null ? pad(selected.rank) : ""}
          </motion.div>
        </AnimatePresence>
      </div>

      <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <Label className="text-white/60">CIFS · Dormitory league</Label>
          <h1 className="mt-2 text-[clamp(2.6rem,8vw,6.5rem)] leading-[0.86] font-semibold tracking-[-0.055em]">
            WIUTmaxxing
          </h1>
        </div>
        <div className="flex flex-col items-start gap-1 text-[13px] text-white/70 sm:items-end">
          {updated && (
            <span className="inline-flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-up opacity-60" />
                <span className="relative size-2 rounded-full bg-up" />
              </span>
              Live · updated {updated}
            </span>
          )}
          <span className="tnum">
            {board.students.length} students · {board.modules.length} {board.modules.length === 1 ? "module" : "modules"}
          </span>
        </div>
      </header>

      {/* tabs */}
      <nav aria-label="Views" className="relative mt-8 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max items-center gap-1">
          <span className="mr-1 hidden lg:inline-flex"><Key>←</Key></span>
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              aria-pressed={v.id === activeView}
              className={cn(
                "border px-3 py-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase transition-colors",
                v.id === activeView
                  ? "border-white bg-white text-blue"
                  : "border-white/25 text-white/75 hover:border-white/60 hover:text-white",
              )}
            >
              {v.code}
            </button>
          ))}
          <span className="ml-1 hidden lg:inline-flex"><Key>→</Key></span>
        </div>
      </nav>

      {filters.length > 0 && (
        <div className="relative mt-4 flex items-center gap-3">
          <Label className="text-white/60">From</Label>
          <Select
            value={activeRegion}
            onChange={setRegion}
            aria-label="Filter by region or country"
            className="min-w-[13rem] text-[14px] font-medium"
          >
            <option value="all">Everywhere</option>
            {origins.uz > 0 && (
              <optgroup label="Uzbekistan">
                <option value="c:UZ">All of Uzbekistan ({origins.uz})</option>
                {origins.regions.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.name} ({r.count})
                  </option>
                ))}
              </optgroup>
            )}
            {origins.countries.length > 0 && (
              <optgroup label="Other countries">
                {origins.countries.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.name} ({c.count})
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
          {activeRegion !== "all" && (
            <button
              type="button"
              onClick={() => setRegion("all")}
              className="text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase transition-colors hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {board.students.length === 0 ? (
        <Empty />
      ) : (
        <div className="relative mt-8 grid flex-1 gap-x-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* standings */}
          <section id="standings" aria-label={`${viewName} standings`} className="min-w-0 scroll-mt-6">
            <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
              <Label>
                {viewName} standings{activeName && <span className="text-white/60"> · {activeName}</span>}
              </Label>
              <Label className="text-white/55 tnum">
                {activeRegion === "all" ? `${ranked}/${rows.length} ranked` : `${rows.length} ${rows.length === 1 ? "student" : "students"}`}
              </Label>
            </div>
            <div className="grid grid-cols-[2.2rem_3rem_minmax(0,1fr)_3.4rem] items-center gap-x-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-white/45 uppercase sm:grid-cols-[2.6rem_3rem_minmax(0,1fr)_7rem_3.6rem_2.4rem]">
              <span>Pos</span>
              <span>+/-</span>
              <span>Student</span>
              <span className="hidden sm:block" />
              <span className="text-right">Mark</span>
              <span className="hidden text-right sm:block">Gr</span>
            </div>
            <LayoutGroup>
              <ol ref={listRef} className="relative">
                {rows.map((row) => (
                  <motion.li
                    key={row.student.id}
                    layout="position"
                    transition={{ duration: 0.45, ease: EASE }}
                    data-id={row.student.id}
                  >
                    <StandingRow
                      row={row}
                      active={row.student.id === selectedId}
                      onSelect={() => {
                        setPicked(row.student.id);
                        setOpened((o) => (o === row.student.id ? null : row.student.id));
                      }}
                    />
                    {/* on phones the details open right under the row */}
                    <AnimatePresence initial={false}>
                      {row.student.id === opened && (
                        <motion.div
                          key="detail"
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.35, ease: EASE }}
                          className="overflow-hidden lg:hidden"
                        >
                          <div className="px-1 pt-6 pb-10">
                            <Detail row={overall.find((r) => r.student.id === row.student.id) ?? row} board={board} byModule={byModule} total={overall.length} />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                ))}
              </ol>
            </LayoutGroup>
            {since && (
              <p className="mt-5 text-[12px] text-white/55">
                Arrows show places gained or lost since the update of {since}.
              </p>
            )}
          </section>

          {/* the selected student, on wide screens */}
          <aside className="relative hidden lg:block">
            <div className="sticky top-10">
              <AnimatePresence mode="wait" initial={false}>
                {selected && (
                  <motion.div
                    key={selected.student.id}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ duration: 0.3, ease: EASE }}
                  >
                    <Detail row={overall.find((r) => r.student.id === selected.student.id) ?? selected} board={board} byModule={byModule} total={overall.length} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </aside>
        </div>
      )}

      <div ref={regionsRef}>
        <RegionLeague
          board={board}
          onShowRegion={(name) => {
            setView("overall");
            setRegion(`r:${name}`);
            document.getElementById("standings")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        />
      </div>

      <footer className="relative mt-12 flex flex-wrap items-center justify-between gap-4 text-[11px] font-semibold tracking-[0.14em] text-white/55 uppercase">
        <span>Marks follow the WIUT scheme · just for fun</span>
        <span className="hidden items-center gap-5 lg:flex">
          <span className="inline-flex items-center gap-2"><Key>↑</Key><Key>↓</Key> Select</span>
          <span className="inline-flex items-center gap-2"><Key>←</Key><Key>→</Key> Module</span>
        </span>
      </footer>
    </div>
  );
}

function StandingRow({ row, active, onSelect }: { row: Row; active: boolean; onSelect: () => void }) {
  const g = grade(row.mark);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "group grid min-h-12 w-full grid-cols-[2.2rem_3rem_minmax(0,1fr)_3.4rem] items-center gap-x-3 border-b px-1 text-left transition-colors duration-200 sm:grid-cols-[2.6rem_3rem_minmax(0,1fr)_7rem_3.6rem_2.4rem]",
        active ? "border-white bg-white text-black" : "border-white/12 text-white hover:bg-white/[0.07]",
      )}
    >
      <span className={cn("text-[15px] font-semibold tnum", active ? "text-blue" : row.rank != null && row.rank <= 3 ? "text-white" : "text-white/70")}>
        {pad(row.rank)}
      </span>
      <span>
        <Move move={row.move} isNew={row.isNew} />
      </span>
      <span className="min-w-0 py-1.5">
        <span className="flex items-center gap-2 text-[15px] leading-tight font-medium tracking-[-0.01em]">
          <Flag code={countryOf(row.student)} name={countryName(countryOf(row.student))} />
          <span className="truncate">{row.student.name}</span>
        </span>
        {whereFrom(row.student) && (
          <span className={cn("block truncate text-[11px] leading-tight tnum", active ? "text-black/50" : "text-white/50")}>
            {whereFrom(row.student)}
          </span>
        )}
      </span>
      <span className={cn("hidden sm:block", active ? "text-blue" : "text-white")}>
        <Bar value={row.mark} />
      </span>
      <span className="text-right text-[16px] font-semibold tnum">
        {formatMark(row.mark)}
        {row.provisional && <span className={cn("align-super text-[9px]", active ? "text-blue" : "text-white/60")} title="Provisional: not every exam is in yet">*</span>}
      </span>
      <span className={cn("hidden text-right text-[11px] font-semibold tnum sm:block", active ? "text-black/55" : "text-white/55")}>{g.short}</span>
    </button>
  );
}

function Detail({ row, board, byModule, total }: { row: Row; board: Board; byModule: Record<string, Row[]>; total: number }) {
  const { student } = row;
  const g = grade(row.mark);
  const place = placeOf(student);
  const code = countryOf(student);
  // their place among students from the same region (or the same country, from abroad)
  const regionPlace = useMemo(() => {
    if (!place || row.mark == null) return null;
    const mates = rankBoard(board).filter((r) => placeOf(r.student) === place && r.mark != null);
    const above = mates.filter((r) => r.mark! > row.mark!).length;
    return { rank: above + 1, of: mates.length };
  }, [board, place, row.mark]);
  return (
    <div>
      <div className="flex items-center gap-3">
        <Label className="text-white/60 tnum">
          {row.rank != null ? `Overall rank ${pad(row.rank)} of ${total}` : "Not ranked yet"}
        </Label>
        <Move move={row.move} isNew={row.isNew} />
      </div>
      <div className="mt-3 border-b border-white/60 pb-4">
        <h2 className="text-[clamp(2rem,4.2vw,3.6rem)] leading-[0.95] font-semibold tracking-[-0.045em] text-balance">{student.name}</h2>
        {(student.room || place) && (
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14px] text-white/75">
            {student.room && (
              <span>
                <span className="mr-1.5 text-[11px] font-semibold tracking-[0.16em] text-white/50 uppercase">Room</span>
                <span className="font-semibold tnum">{student.room}</span>
              </span>
            )}
            {place && (
              <span className="inline-flex items-center">
                <span className="mr-1.5 text-[11px] font-semibold tracking-[0.16em] text-white/50 uppercase">{student.region ? "Region" : "Country"}</span>
                <Flag code={code} name={countryName(code)} className="mr-1.5" />
                <span className="font-semibold">{place}</span>
                {regionPlace && regionPlace.of > 1 && <span className="ml-1.5 text-white/55 tnum">· #{regionPlace.rank} of {regionPlace.of} here</span>}
              </span>
            )}
          </p>
        )}
        {(student.linkedin || student.telegram) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {student.linkedin && (
              <a
                href={student.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-white px-3.5 py-2 text-[12px] font-semibold tracking-[0.1em] text-blue uppercase transition-opacity hover:opacity-90"
              >
                <LinkedinIcon className="size-3.5" aria-hidden="true" />
                LinkedIn
              </a>
            )}
            {student.telegram && (
              <a
                href={`https://t.me/${student.telegram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-white/50 px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:border-white"
              >
                <TelegramIcon className="size-3.5" aria-hidden="true" />
                @{student.telegram}
              </a>
            )}
          </div>
        )}
      </div>

      <div className="mt-6 flex items-end justify-between gap-6">
        <div>
          <Label className="text-white/60">Overall</Label>
          <p className="mt-1 text-[clamp(4rem,8vw,7rem)] leading-[0.85] font-semibold tracking-[-0.06em] tnum">
            {formatMark(row.mark)}
          </p>
        </div>
        <div className="pb-1 text-right">
          <p className="text-2xl font-semibold tracking-[-0.03em]">{g.label}</p>
          <p className="mt-1 text-[13px] text-white/65">
            {row.mark == null ? "Waiting for results" : row.provisional ? "Provisional · more results to come" : "All results in"}
          </p>
        </div>
      </div>

      {board.modules.length > 0 && (
        <div className="mt-10">
          <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
            <Label>Modules</Label>
            <Label className="text-white/55">Mid · Final · Mark</Label>
          </div>
          <ul>
            {board.modules.map((m) => {
              const score = student.scores[m.id];
              const r = moduleMark(m, score);
              const place = byModule[m.id]?.find((x) => x.student.id === student.id);
              return (
                <li key={m.id} className="border-b border-white/12 py-3.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold">
                        {m.code}
                        {m.name && <span className="ml-2 font-normal text-white/60">{m.name}</span>}
                      </p>
                      <p className="mt-0.5 text-[12px] text-white/60 tnum">
                        {m.midterm > 0 && <>Mid {score?.midterm ?? "—"} <span className="text-white/40">({m.midterm}%)</span></>}
                        {m.midterm > 0 && finalWeight(m) > 0 && <span className="mx-1.5 text-white/30">·</span>}
                        {finalWeight(m) > 0 && <>Final {score?.final ?? "—"} <span className="text-white/40">({finalWeight(m)}%)</span></>}
                        {place?.rank != null && <span className="ml-2 text-white/40">· #{place.rank} in {m.code}</span>}
                      </p>
                    </div>
                    <p className="shrink-0 text-xl font-semibold tnum">
                      {formatMark(r.mark)}
                      {r.provisional && <span className="align-super text-[10px] text-white/60">*</span>}
                    </p>
                  </div>
                  <Bar value={r.mark} className="mt-2.5 text-white" />
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[12px] leading-relaxed text-white/50">
            Module mark = midterm × its weight + final × its weight. Overall = average of module marks, weighted by credits.
            {" "}* = provisional, counting only the exams sat so far.
          </p>
        </div>
      )}
    </div>
  );
}

function Empty() {
  return (
    <div className="relative mt-16 max-w-3xl">
      <p className="text-[clamp(2rem,5vw,4rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
        The board is empty.
        <br />
        <span className="text-white/45">Results land after the first exam.</span>
      </p>
    </div>
  );
}
