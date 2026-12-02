"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { Bar, Label, Move, pad } from "@/components/wiut/bits";
import { formatMark, regionLeague, type Board, type RegionStanding } from "@/lib/wiut/grading";
import { DOT_SPACING, MAP_HEIGHT, MAP_REGIONS, ROW_HEIGHT } from "@/lib/wiut/uz-map";
import { cn } from "@/lib/utils";

const EASE = [0.21, 0.47, 0.32, 0.98] as const;

// The view box leaves room around the country for the labels of the small
// eastern regions, which sit outside the map with a thin line to their region.
const VIEW = { x: -16, y: -40, w: 1140, h: MAP_HEIGHT + 70 };

/** Where a region's label goes when its region is too small to hold it. */
const CALLOUTS: Record<string, [number, number]> = {
  "Tashkent City": [705, 205],
  "Tashkent Region": [858, 168],
  Namangan: [1010, 250],
  Andijan: [1078, 350],
  Fergana: [1000, 500],
  Syrdarya: [828, 520],
  Khorezm: [250, 470],
  Samarkand: [498, 618],
};

/** Labels that stay inside their region, but not quite at its centre. */
const NUDGE: Record<string, [number, number]> = {
  Jizzakh: [700, 382],
};

const DOT_R = DOT_SPACING * 0.4;

/** One SVG path per region: each run of dots is a dashed line with round caps. */
function regionPath(runs: number[]) {
  let d = "";
  for (let i = 0; i < runs.length; i += 3) {
    const [row, c0, c1] = [runs[i], runs[i + 1], runs[i + 2]];
    const x = c0 * DOT_SPACING + (row % 2 ? DOT_SPACING / 2 : 0) + DOT_SPACING / 4;
    const y = row * ROW_HEIGHT + DOT_SPACING / 4;
    d += `M${x.toFixed(2)} ${y.toFixed(2)}h${((c1 - c0) * DOT_SPACING + 0.01).toFixed(2)}`;
  }
  return d;
}

const PATHS = Object.fromEntries(Object.entries(MAP_REGIONS).map(([name, r]) => [name, regionPath(r.runs)]));

// red → amber → green, the same red and green as the arrows
const STOPS = [
  [255, 77, 87],
  [245, 185, 58],
  [31, 196, 107],
];
function heat(t: number) {
  const x = Math.max(0, Math.min(1, t)) * 2;
  const [a, b] = x <= 1 ? [STOPS[0], STOPS[1]] : [STOPS[1], STOPS[2]];
  const u = x <= 1 ? x : x - 1;
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * u));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}
const EMPTY = "rgb(255 255 255 / 0.22)";

/**
 * The region league: Uzbekistan as a field of dots, each region coloured by
 * the average overall mark of its students, from red (lowest) to green (best).
 */
export function RegionLeague({ board, onShowRegion }: { board: Board; onShowRegion: (region: string) => void }) {
  const league = useMemo(() => regionLeague(board), [board]);
  const byName = useMemo(() => new Map(league.map((r) => [r.region, r])), [league]);
  const ranked = league.filter((r) => r.rank != null);

  // Colours are relative: the best region is the greenest, the lowest the
  // reddest. Half by place in the table, half by the average itself, so close
  // averages still look different and a big lead still shows as one.
  const avgs = ranked.map((r) => r.avg!);
  const lo = Math.min(...avgs);
  const hi = Math.max(...avgs);
  const last = Math.max(...ranked.map((r) => r.rank!));
  const relative = ranked.length > 1 && hi - lo >= 1;
  const colorOf = (r: RegionStanding | undefined) => {
    if (r?.avg == null) return EMPTY;
    if (!relative) return heat((r.avg - 40) / 45);
    const byRank = last > 1 ? (last - r.rank!) / (last - 1) : 1;
    return heat(0.5 * byRank + 0.5 * ((r.avg - lo) / (hi - lo)));
  };

  const [picked, setPicked] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const selected = byName.get(picked ?? "") ?? ranked[0] ?? league[0];
  // hovering a region fades the others; the selected one is marked by its label
  const focus = hovered;
  const current = hovered ?? selected?.region ?? null;

  const mapRef = useRef<HTMLDivElement>(null);
  const shown = useInView(mapRef, { once: true, amount: 0.25 });

  if (!board.students.some((s) => s.region)) return null;

  return (
    <section aria-labelledby="region-league" className="relative mt-28 sm:mt-40">
      <Label className="text-white/60">Region league</Label>
      <h2 id="region-league" className="mt-3 max-w-4xl text-[clamp(2.4rem,7vw,6rem)] leading-[0.88] font-semibold tracking-[-0.055em]">
        Which region runs the dorm?
      </h2>
      <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/70">
        Every region of Uzbekistan, ranked by the average overall mark of its students. The greener the dots, the better the
        region is doing. Every new mark can turn a region red.
      </p>

      <div className="mt-10 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        {/* the map */}
        <div ref={mapRef} className="min-w-0">
          <svg
            viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
            role="img"
            aria-label="Map of Uzbekistan's regions coloured by average mark"
            className="block h-auto w-full overflow-visible select-none"
            onPointerLeave={() => setHovered(null)}
          >
            {league.map((r) => {
              const map = MAP_REGIONS[r.region];
              if (!map) return null;
              const dim = focus != null && focus !== r.region;
              const delay = shown ? (map.label[0] / 1000) * 0.9 : 0;
              const lead = r.rank === 1;
              return (
                <g key={r.region}>
                  <path
                    d={PATHS[r.region]}
                    fill="none"
                    stroke={shown ? colorOf(r) : "rgb(255 255 255 / 0.14)"}
                    strokeWidth={DOT_R * 2}
                    strokeLinecap="round"
                    strokeDasharray={`0 ${DOT_SPACING}`}
                    style={{
                      color: colorOf(r),
                      opacity: dim ? 0.28 : 1,
                      transition: `stroke 0.9s ${EASE_CSS} ${delay}s, opacity 0.3s ease`,
                    }}
                    className={cn(lead && shown && relative && "wiut-lead")}
                  />
                  {/* a solid, invisible copy to catch the pointer between the dots */}
                  <path
                    d={PATHS[r.region]}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={DOT_SPACING * 1.25}
                    strokeLinecap="round"
                    pointerEvents="stroke"
                    className="cursor-pointer"
                    onPointerEnter={() => setHovered(r.region)}
                    onClick={() => setPicked(r.region)}
                  />
                </g>
              );
            })}

            {/* Tashkent City is three dots: give it a ring so it can be found */}
            <circle
              cx={MAP_REGIONS["Tashkent City"].label[0]}
              cy={MAP_REGIONS["Tashkent City"].label[1]}
              r={DOT_SPACING * 2.1}
              fill="none"
              stroke={colorOf(byName.get("Tashkent City"))}
              strokeWidth={1.4}
              opacity={focus != null && focus !== "Tashkent City" ? 0.3 : 1}
              className="pointer-events-none transition-opacity"
            />

            {/* labels */}
            {league.map((r) => (
              <RegionLabel
                key={r.region}
                standing={r}
                color={colorOf(r)}
                active={current === r.region}
                dim={focus != null && focus !== r.region}
                onEnter={() => setHovered(r.region)}
                onClick={() => setPicked(r.region)}
              />
            ))}
          </svg>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <div className="flex items-center gap-3 text-[12px] text-white/70 tnum">
              <span>{relative ? formatMark(lo) : "Low"}</span>
              <span className="h-1.5 w-40 sm:w-56" style={{ background: `linear-gradient(90deg, ${heat(0)}, ${heat(0.5)}, ${heat(1)})` }} />
              <span>{relative ? formatMark(hi) : "High"}</span>
              <span className="ml-3 inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: EMPTY }} /> No marks yet
              </span>
            </div>
            <p className="text-[10px] text-white/40">Map data © OpenStreetMap contributors, via geoBoundaries</p>
          </div>
        </div>

        {/* the selected region */}
        <div className="min-w-0">
          <div className="lg:sticky lg:top-10">
            <AnimatePresence mode="wait" initial={false}>
              {selected && (
                <motion.div
                  key={selected.region}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <RegionDetail standing={selected} league={ranked} color={colorOf(selected)} onShowRegion={onShowRegion} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* all regions */}
      <div className="mt-14">
        <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
          <Label>Region standings</Label>
          <Label className="text-white/55 tnum">{ranked.length}/14 ranked</Label>
        </div>
        <div className="grid grid-cols-[2.2rem_3rem_minmax(0,1fr)_3.6rem] items-center gap-x-3 py-2 text-[10px] font-semibold tracking-[0.16em] text-white/45 uppercase sm:grid-cols-[2.6rem_3rem_minmax(0,1fr)_minmax(0,1fr)_9rem_4rem]">
          <span>Pos</span>
          <span>+/-</span>
          <span>Region</span>
          <span className="hidden sm:block">Best student</span>
          <span className="hidden sm:block" />
          <span className="text-right">Avg</span>
        </div>
        <ol>
          {league.map((r) => {
            const active = selected?.region === r.region;
            const best = r.ranked[0];
            return (
              <li key={r.region}>
                <button
                  type="button"
                  onClick={() => setPicked(r.region)}
                  onPointerEnter={() => setHovered(r.region)}
                  onPointerLeave={() => setHovered(null)}
                  aria-pressed={active}
                  className={cn(
                    "grid min-h-12 w-full grid-cols-[2.2rem_3rem_minmax(0,1fr)_3.6rem] items-center gap-x-3 border-b px-1 text-left transition-colors sm:grid-cols-[2.6rem_3rem_minmax(0,1fr)_minmax(0,1fr)_9rem_4rem]",
                    active ? "border-white bg-white text-black" : "border-white/12 hover:bg-white/[0.07]",
                  )}
                >
                  <span className={cn("text-[15px] font-semibold tnum", active ? "text-blue" : "text-white/75")}>{pad(r.rank)}</span>
                  <span>
                    <Move move={r.move} isNew={r.isNew} />
                  </span>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: colorOf(r) === EMPTY && active ? "rgb(0 0 0 / 0.15)" : colorOf(r) }} />
                    <span className="truncate text-[15px] font-medium">{r.region}</span>
                    <span className={cn("shrink-0 text-[11px] tnum", active ? "text-black/50" : "text-white/50")}>
                      {r.count} {r.count === 1 ? "student" : "students"}
                    </span>
                  </span>
                  <span className={cn("hidden truncate text-[13px] sm:block", active ? "text-black/70" : "text-white/70")}>
                    {best ? `${best.student.name} · ${formatMark(best.mark)}` : "—"}
                  </span>
                  <span className={cn("hidden sm:block", active ? "text-blue" : "text-white")}>
                    <Bar value={r.avg} />
                  </span>
                  <span className="text-right text-[17px] font-semibold tnum">{formatMark(r.avg)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

const EASE_CSS = "cubic-bezier(0.21, 0.47, 0.32, 0.98)";

function RegionLabel({
  standing,
  color,
  active,
  dim,
  onEnter,
  onClick,
}: {
  standing: RegionStanding;
  color: string;
  active: boolean;
  dim: boolean;
  onEnter: () => void;
  onClick: () => void;
}) {
  const map = MAP_REGIONS[standing.region];
  if (!map) return null;
  const [ax, ay] = map.label;
  const callout = CALLOUTS[standing.region];
  const [x, y] = callout ?? NUDGE[standing.region] ?? [ax, ay];
  const big = !callout && map.dots > 1000;
  const size = big ? 54 : callout ? 36 : 40;
  const halo = { paintOrder: "stroke", stroke: "#083d8b", strokeWidth: size * 0.16, strokeLinejoin: "round" } as const;
  return (
    <g
      onPointerEnter={onEnter}
      onClick={onClick}
      className="cursor-pointer"
      style={{ opacity: dim ? 0.35 : 1, transition: "opacity 0.3s ease" }}
    >
      {callout && (
        <>
          <line x1={ax} y1={ay} x2={x} y2={y + 8} stroke="white" strokeOpacity={0.45} strokeWidth={1} />
          <circle cx={ax} cy={ay} r={2.6} fill="white" />
        </>
      )}
      {/* on phones only the rank fits */}
      <g className="md:hidden">
        <circle cx={x} cy={y} r={26} fill={active ? "white" : "#083d8b"} stroke={color} strokeWidth={3} />
        <text x={x} y={y + 10} textAnchor="middle" fontSize={28} fontWeight={600} fill={active ? "#083d8b" : "white"} className="tnum">
          {standing.rank ?? "–"}
        </text>
      </g>
      <g className="hidden md:inline">
        <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight={600} letterSpacing={-size * 0.05} fill="white" style={halo} className="tnum">
          {formatMark(standing.avg)}
        </text>
        <text
          x={x}
          y={y + size * 0.42 + 6}
          textAnchor="middle"
          fontSize={13.5}
          fontWeight={600}
          letterSpacing={1.8}
          fill="white"
          fillOpacity={active ? 1 : 0.75}
          style={{ ...halo, strokeWidth: 3 }}
        >
          {standing.rank != null ? `#${standing.rank} ` : ""}
          {standing.region.toUpperCase()}
        </text>
        {active && <rect x={x - 24} y={y + size * 0.42 + 16} width={48} height={3} fill={color} />}
      </g>
    </g>
  );
}

function RegionDetail({
  standing,
  league,
  color,
  onShowRegion,
}: {
  standing: RegionStanding;
  league: RegionStanding[];
  color: string;
  onShowRegion: (region: string) => void;
}) {
  const i = league.findIndex((r) => r.region === standing.region);
  const above = i > 0 ? league[i - 1] : null;
  const below = i >= 0 && i < league.length - 1 ? league[i + 1] : null;
  let race: string | null = null;
  if (standing.avg != null) {
    if (i === 0 && below?.avg != null) race = `Leads ${below.region} by ${formatMark(Math.round((standing.avg - below.avg) * 10) / 10)}`;
    else if (above?.avg != null) {
      const gap = Math.round((above.avg - standing.avg) * 10) / 10;
      race = gap === 0 ? `Level with ${above.region}` : `${formatMark(gap)} behind ${above.region}`;
    }
  }
  return (
    <div>
      <div className="flex items-center gap-3">
        <Label className="text-white/60 tnum">
          {standing.rank != null ? `Region ${pad(standing.rank)} of ${league.length}` : "Not ranked yet"}
        </Label>
        <Move move={standing.move} isNew={standing.isNew} />
      </div>
      <h3 className="mt-3 border-b border-white/60 pb-4 text-[clamp(2rem,4vw,3.4rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
        {standing.region}
      </h3>

      <div className="mt-6 flex items-end justify-between gap-6">
        <div>
          <Label className="text-white/60">Average</Label>
          <p className="mt-1 flex items-center gap-4 text-[clamp(4rem,7vw,6.5rem)] leading-[0.85] font-semibold tracking-[-0.06em] tnum">
            {formatMark(standing.avg)}
            <span className="size-4 rounded-full" style={{ background: color }} aria-hidden="true" />
          </p>
        </div>
        <p className="pb-1 text-right text-[13px] text-white/65 tnum">
          {standing.ranked.length} of {standing.count} with marks
        </p>
      </div>
      {race && <p className="mt-4 text-[15px] font-semibold">{race}</p>}

      {standing.ranked.length > 0 ? (
        <div className="mt-8">
          <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
            <Label>Carrying the region</Label>
            <Label className="text-white/55">Board pos · Mark</Label>
          </div>
          <ul>
            {standing.ranked.slice(0, 3).map((r, n) => (
              <li key={r.student.id} className="flex items-center gap-3 border-b border-white/12 py-2.5">
                <span className="w-5 text-[13px] font-semibold text-white/55 tnum">{n + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{r.student.name}</span>
                <span className="text-[12px] text-white/55 tnum">#{r.rank}</span>
                <span className="w-12 text-right text-[15px] font-semibold tnum">{formatMark(r.mark)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-8 text-[15px] text-white/65">
          {standing.count > 0 ? `No marks yet from ${standing.region}.` : `Nobody from ${standing.region} on the board yet.`}
        </p>
      )}

      {standing.count > 0 && (
        <button
          type="button"
          onClick={() => onShowRegion(standing.region)}
          className="mt-8 bg-white px-5 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-blue uppercase transition-opacity hover:opacity-90"
        >
          See {standing.count === 1 ? "them" : `all ${standing.count}`} in the standings ↑
        </button>
      )}
    </div>
  );
}
