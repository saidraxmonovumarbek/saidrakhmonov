import { countryName } from "@/lib/wiut/countries";

/**
 * WIUTmaxxing: the data and the maths. Pure functions, used by both the
 * public board and the admin side, so what you see while editing is exactly
 * what everyone else sees after saving.
 */

export type Module = {
  id: string;
  /** Short name shown on tabs, e.g. "QM". */
  code: string;
  /** Full name, e.g. "Quantitative Methods". Optional. */
  name: string;
  /** Midterm weight in percent; the final is the rest (100 - midterm). */
  midterm: number;
  /** Credits, for weighting modules against each other in the overall mark (WIUT style). */
  credits: number;
};

/** The 14 regions of Uzbekistan: 12 viloyats, Karakalpakstan and Tashkent city. */
export const REGIONS = [
  "Tashkent City",
  "Tashkent Region",
  "Andijan",
  "Bukhara",
  "Fergana",
  "Jizzakh",
  "Kashkadarya",
  "Khorezm",
  "Namangan",
  "Navoiy",
  "Samarkand",
  "Surkhandarya",
  "Syrdarya",
  "Karakalpakstan",
] as const;

/** "402a" -> "402A": rooms are shown in capitals, without spaces. */
export function cleanRoom(value: unknown) {
  return String(value ?? "").replace(/\s+/g, "").toUpperCase().slice(0, 10);
}

/** Where a student is from, as a flag code: "UZ" for every region of Uzbekistan. */
export function countryOf(student: Pick<Student, "region" | "country">) {
  return student.region ? "UZ" : student.country || undefined;
}

/** "Samarkand" for Uzbek students, "China" for others. */
export function placeOf(student: Pick<Student, "region" | "country">) {
  return student.region || countryName(student.country);
}

/** "402A · Samarkand", or whichever of the two is set. */
export function whereFrom(student: Pick<Student, "room" | "region" | "country">) {
  return [student.room, placeOf(student)].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------------------
// Profile links. Both accept whatever people paste and keep one clean form;
// null means "that doesn't look right", "" means empty.

/** "linkedin.com/in/jane", "https://www.linkedin.com/in/jane/" or "jane" -> "https://www.linkedin.com/in/jane". */
export function cleanLinkedin(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/linkedin\.com/i.test(raw)) {
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!/(^|\.)linkedin\.com$/i.test(url.hostname)) return null;
      const path = url.pathname.replace(/\/+$/, "");
      if (!/^\/(in|pub|company)\/[^/]+/i.test(path) || path.length > 120) return null;
      return `https://www.linkedin.com${path}`;
    } catch {
      return null;
    }
  }
  return /^[A-Za-z0-9_%-]{3,100}$/.test(raw) ? `https://www.linkedin.com/in/${raw}` : null;
}

/** "@jane", "jane", "t.me/jane" or "https://t.me/jane" -> "jane". */
export function cleanTelegram(value: unknown): string | null {
  const raw = String(value ?? "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?(t\.me|telegram\.me)\//i, "")
    .replace(/^@/, "")
    .replace(/\/+$/, "");
  if (!raw) return "";
  return /^[A-Za-z0-9_]{4,32}$/.test(raw) ? raw : null;
}

export type Score = { midterm: number | null; final: number | null };

export type Student = {
  id: string;
  name: string;
  /** Dorm room, e.g. "402A". Optional. */
  room?: string;
  /** One of REGIONS, for students from Uzbekistan. Optional. */
  region?: string;
  /** ISO country code, e.g. "CN". Implied "UZ" when a region is set. Optional. */
  country?: string;
  /** Full LinkedIn profile URL. Optional. */
  linkedin?: string;
  /** Telegram username without the @. Optional. */
  telegram?: string;
  /** Scores by module id. A missing module means no results yet. */
  scores: Record<string, Score>;
  createdAt: string;
};

/** Ranks at one moment, used to draw the up / down arrows: by view ("overall" or a module id), then by student id. */
export type Snapshot = { at: string; ranks: Record<string, Record<string, number>> };

export type Board = {
  modules: Module[];
  students: Student[];
  /** The arrows compare today's ranks with this one. */
  baseline: Snapshot | null;
  /** When anything last changed. */
  updatedAt: string | null;
};

export const emptyBoard = (): Board => ({ modules: [], students: [], baseline: null, updatedAt: null });

// ---------------------------------------------------------------------------
// Marks

const round1 = (n: number) => Math.round(n * 10) / 10;

export function finalWeight(mod: Module) {
  return 100 - mod.midterm;
}

export type ModuleMark = {
  /** Weighted mark so far, 0–100, or null with no results. */
  mark: number | null;
  /** True while a component that counts is still missing. */
  provisional: boolean;
};

/**
 * One module's mark: midterm × its weight + final × its weight. While only
 * one exam has been sat, the mark so far is that exam's score (the weights of
 * what is in, scaled up to 100%), shown as provisional.
 */
export function moduleMark(mod: Module, score: Score | undefined): ModuleMark {
  const parts: [number | null, number][] = [
    [score?.midterm ?? null, mod.midterm],
    [score?.final ?? null, finalWeight(mod)],
  ];
  let total = 0;
  let weight = 0;
  let missing = false;
  for (const [value, w] of parts) {
    if (w <= 0) continue;
    if (value == null) {
      missing = true;
      continue;
    }
    total += value * w;
    weight += w;
  }
  if (weight === 0) return { mark: null, provisional: false };
  return { mark: round1(total / weight), provisional: missing };
}

/** Overall mark: the average of module marks, weighted by credits (like a WIUT year average). */
export function overallMark(modules: Module[], student: Student): ModuleMark & { count: number } {
  let total = 0;
  let weight = 0;
  let count = 0;
  let provisional = false;
  for (const m of modules) {
    const r = moduleMark(m, student.scores[m.id]);
    if (r.mark == null) continue;
    const w = m.credits > 0 ? m.credits : 1;
    total += r.mark * w;
    weight += w;
    count++;
    provisional ||= r.provisional;
  }
  if (weight === 0) return { mark: null, provisional: false, count: 0 };
  return { mark: round1(total / weight), provisional: provisional || count < modules.length, count };
}

/** WIUT classification bands. */
export function grade(mark: number | null): { short: string; label: string } {
  if (mark == null) return { short: "—", label: "No results yet" };
  if (mark >= 70) return { short: "1st", label: "First" };
  if (mark >= 60) return { short: "2:1", label: "Upper second" };
  if (mark >= 50) return { short: "2:2", label: "Lower second" };
  if (mark >= 40) return { short: "3rd", label: "Third" };
  return { short: "F", label: "Fail" };
}

// ---------------------------------------------------------------------------
// Ranking

export type Row = {
  student: Student;
  rank: number | null;
  mark: number | null;
  provisional: boolean;
  /** Places gained (+) or lost (-) since the baseline; null when new or unranked. */
  move: number | null;
  isNew: boolean;
};

/**
 * The table for one view: "overall" or a module id. Equal marks share a rank
 * (1, 2, 2, 4), like a real league table. Students with no marks sit at the
 * bottom without a rank.
 */
export function rankBoard(board: Board, view: "overall" | string = "overall"): Row[] {
  const mod = view === "overall" ? null : board.modules.find((m) => m.id === view);
  const rows = board.students.map((student) => {
    const r = mod ? moduleMark(mod, student.scores[mod.id]) : overallMark(board.modules, student);
    return { student, mark: r.mark, provisional: r.provisional };
  });
  rows.sort((a, b) => {
    if (a.mark == null && b.mark == null) return a.student.name.localeCompare(b.student.name);
    if (a.mark == null) return 1;
    if (b.mark == null) return -1;
    return b.mark - a.mark || a.student.name.localeCompare(b.student.name);
  });
  let rank = 0;
  let last: number | null = null;
  return rows.map((row, i) => {
    if (row.mark == null) return { ...row, rank: null, move: null, isNew: false };
    if (row.mark !== last) rank = i + 1;
    last = row.mark;
    const then = board.baseline?.ranks[view];
    const before = then?.[row.student.id];
    const isNew = then != null && before == null;
    return { ...row, rank, move: before != null ? before - rank : null, isNew };
  });
}

/** Every view's ranks right now, to keep as the next baseline. Empty when nobody has a mark. */
export function currentRanks(board: Board): Snapshot["ranks"] {
  const out: Snapshot["ranks"] = {};
  for (const view of ["overall", ...board.modules.map((m) => m.id)]) {
    const ranks: Record<string, number> = {};
    for (const row of rankBoard(board, view)) if (row.rank != null) ranks[row.student.id] = row.rank;
    if (Object.keys(ranks).length > 0) out[view] = ranks;
  }
  const regions: Record<string, number> = {};
  for (const r of regionLeague(board)) if (r.rank != null) regions[r.region] = r.rank;
  if (Object.keys(regions).length > 0) out[REGIONS_VIEW] = regions;
  return out;
}

// ---------------------------------------------------------------------------
// The region league: Uzbekistan's regions against each other

/** Key of the region ranks in a Snapshot (next to "overall" and the module ids). */
export const REGIONS_VIEW = "regions";

export type RegionStanding = {
  region: string;
  /** Students from the region with a mark, best first. */
  ranked: Row[];
  /** Everyone from the region, with or without marks. */
  count: number;
  /** Average overall mark of the ranked students. */
  avg: number | null;
  rank: number | null;
  move: number | null;
  isNew: boolean;
};

/**
 * Every region of Uzbekistan, ranked by the average overall mark of its
 * students. Regions with no marks yet come last, unranked.
 */
export function regionLeague(board: Board): RegionStanding[] {
  const rows = rankBoard(board);
  const table = REGIONS.map((region) => {
    const all = rows.filter((r) => r.student.region === region);
    const ranked = all.filter((r) => r.mark != null);
    const avg = ranked.length ? round1(ranked.reduce((sum, r) => sum + r.mark!, 0) / ranked.length) : null;
    return { region, ranked, count: all.length, avg };
  });
  table.sort((a, b) => {
    if (a.avg == null || b.avg == null) return a.avg == null ? (b.avg == null ? 0 : 1) : -1;
    return b.avg - a.avg || b.ranked.length - a.ranked.length || a.region.localeCompare(b.region);
  });
  const then = board.baseline?.ranks[REGIONS_VIEW];
  let rank = 0;
  let last: number | null = null;
  return table.map((t, i) => {
    if (t.avg == null) return { ...t, rank: null, move: null, isNew: false };
    if (t.avg !== last) rank = i + 1;
    last = t.avg;
    const before = then?.[t.region];
    return { ...t, rank, move: before != null ? before - rank : null, isNew: then != null && before == null };
  });
}

// ---------------------------------------------------------------------------
// Checking what the admin sends

export function cleanScore(value: unknown): number | null {
  if (value === "" || value == null) return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(100, Math.max(0, round1(n)));
}

export function formatMark(mark: number | null) {
  if (mark == null) return "—";
  return Number.isInteger(mark) ? String(mark) : mark.toFixed(1);
}
