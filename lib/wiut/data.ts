import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hasDatabase, readDoc, writeDoc } from "@/lib/store";
import { currentRanks, emptyBoard, type Board } from "@/lib/wiut/grading";

export const BOARD_TAG = "wiutmaxxing";
const KEY = "wiutmaxxing";

/**
 * Edits that come within this long of each other count as one update: the
 * arrows on the board compare with the ranks from before the first of them.
 * So entering a whole exam's results one student at a time still shows how
 * the table moved because of that exam, not because of the last click.
 */
const ROUND_GAP_MS = 3 * 60 * 60 * 1000;

function normalise(saved: Partial<Board> | null): Board {
  const base = emptyBoard();
  if (!saved || typeof saved !== "object") return base;
  return {
    modules: Array.isArray(saved.modules) ? saved.modules : base.modules,
    students: Array.isArray(saved.students) ? saved.students : base.students,
    baseline: saved.baseline ?? null,
    updatedAt: saved.updatedAt ?? null,
  };
}

/** Straight from the database, for the admin side. */
export async function readBoard(): Promise<Board> {
  try {
    return normalise(await readDoc<Board>(KEY));
  } catch (error) {
    if (hasDatabase()) throw error;
    return emptyBoard();
  }
}

/** The public board: cached, refreshed at once when you save (and at most a minute old anyway). */
export async function getBoard(): Promise<Board> {
  "use cache";
  cacheTag(BOARD_TAG);
  cacheLife("minutes");
  return readBoard();
}

/**
 * Apply a change and save it. Takes care of the baseline for the arrows:
 * the first change after a quiet spell keeps the ranks from before it.
 */
export async function changeBoard(change: (board: Board) => Board | string): Promise<Board | string> {
  const before = await readBoard();
  const now = new Date();
  const quiet = !before.updatedAt || now.getTime() - new Date(before.updatedAt).getTime() > ROUND_GAP_MS;
  const result = change(structuredClone(before));
  if (typeof result === "string") return result;
  const after: Board = { ...result, updatedAt: now.toISOString() };
  const touchedBaseline = JSON.stringify(result.baseline) !== JSON.stringify(before.baseline);
  if (quiet && !touchedBaseline && Object.keys(currentRanks(before)).length > 0) {
    after.baseline = { at: before.updatedAt ?? now.toISOString(), ranks: currentRanks(before) };
  }
  await writeDoc(KEY, after);
  return after;
}
