"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, isAdmin, passwordConfigured, startSession } from "@/lib/auth";
import { BOARD_TAG, changeBoard, readBoard } from "@/lib/wiut/data";
import { isCountry } from "@/lib/wiut/countries";
import { cleanLinkedin, cleanRoom, cleanScore, cleanTelegram, currentRanks, REGIONS, type Board, type Module, type Score } from "@/lib/wiut/grading";

export type BoardResult = { ok: true; board: Board } | { ok: false; error: string };

const LOGGED_OUT: BoardResult = { ok: false, error: "You were logged out. Refresh the page and log in again." };
const newId = () => randomUUID().replace(/-/g, "").slice(0, 12);
const text = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

async function run(change: (board: Board) => Board | string): Promise<BoardResult> {
  if (!(await isAdmin())) return LOGGED_OUT;
  try {
    const result = await changeBoard(change);
    if (typeof result === "string") return { ok: false, error: result };
    updateTag(BOARD_TAG);
    return { ok: true, board: result };
  } catch (error) {
    if (error instanceof Error && error.message === "NO_DATABASE") {
      return { ok: false, error: "No database is connected yet. In Vercel, open Storage → Neon and connect it to this project." };
    }
    console.error(error);
    return { ok: false, error: "Could not save. Check your connection and try again." };
  }
}

// ---------------------------------------------------------------------------
// Login

export async function login(_: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  if (!passwordConfigured()) return { error: "No password is set yet (ADMIN_PASSWORD)." };
  if (!checkPassword(String(form.get("password") ?? ""))) {
    await new Promise((r) => setTimeout(r, 700)); // slow down guessing
    return { error: "Wrong password." };
  }
  await startSession();
  redirect("/wiutmaxxing/admin");
}

export async function logout() {
  await endSession();
  redirect("/wiutmaxxing");
}

export async function loadBoard(): Promise<BoardResult> {
  if (!(await isAdmin())) return LOGGED_OUT;
  return { ok: true, board: await readBoard() };
}

// ---------------------------------------------------------------------------
// Modules

export type ModuleInput = { id?: string; code: string; name: string; midterm: number; credits: number };

export async function saveModule(input: ModuleInput): Promise<BoardResult> {
  return run((board) => {
    const code = text(input.code, 16);
    if (!code) return "Give the module a short name, like QM.";
    const midterm = Math.round(Number(input.midterm));
    if (!Number.isFinite(midterm) || midterm < 0 || midterm > 100) return "The midterm weight must be between 0 and 100%.";
    const credits = Math.round(Number(input.credits));
    if (!Number.isFinite(credits) || credits < 1 || credits > 240) return "Credits must be a number from 1 to 240.";
    const clash = board.modules.find((m) => m.code.toLowerCase() === code.toLowerCase() && m.id !== input.id);
    if (clash) return `There is already a module called ${clash.code}.`;
    const mod: Module = { id: input.id || newId(), code, name: text(input.name, 80), midterm, credits };
    const at = board.modules.findIndex((m) => m.id === mod.id);
    if (at >= 0) board.modules[at] = mod;
    else board.modules.push(mod);
    return board;
  });
}

export async function deleteModule(id: string): Promise<BoardResult> {
  return run((board) => {
    board.modules = board.modules.filter((m) => m.id !== id);
    for (const s of board.students) delete s.scores[id];
    return board;
  });
}

export async function moveModule(id: string, by: -1 | 1): Promise<BoardResult> {
  return run((board) => {
    const i = board.modules.findIndex((m) => m.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= board.modules.length) return board;
    [board.modules[i], board.modules[j]] = [board.modules[j], board.modules[i]];
    return board;
  });
}

// ---------------------------------------------------------------------------
// Students

export type StudentInput = {
  id?: string;
  name: string;
  room?: string;
  region?: string;
  country?: string;
  linkedin?: string;
  telegram?: string;
  scores: Record<string, { midterm: unknown; final: unknown }> };

function cleanScores(board: Board, scores: StudentInput["scores"]): Record<string, Score> {
  const out: Record<string, Score> = {};
  for (const m of board.modules) {
    const s = scores?.[m.id];
    if (!s) continue;
    const score = { midterm: cleanScore(s.midterm), final: cleanScore(s.final) };
    if (score.midterm != null || score.final != null) out[m.id] = score;
  }
  return out;
}

export async function saveStudent(input: StudentInput): Promise<BoardResult> {
  return run((board) => {
    const name = text(input.name, 80);
    if (!name) return "Write the student's full name.";
    const clash = board.students.find((s) => s.name.toLowerCase() === name.toLowerCase() && s.id !== input.id);
    if (clash) return `${clash.name} is already on the board.`;
    const room = cleanRoom(input.room);
    if (room && !/^[0-9A-Z-]+$/.test(room)) return "Write the room with numbers and letters only, like 402A.";
    const region = (REGIONS as readonly string[]).includes(input.region ?? "") ? input.region : undefined;
    const country = region ? "UZ" : isCountry(input.country) ? input.country : undefined;
    const linkedin = cleanLinkedin(input.linkedin);
    if (linkedin === null) return "That LinkedIn link doesn't look right. Paste the profile link, like linkedin.com/in/username.";
    const telegram = cleanTelegram(input.telegram);
    if (telegram === null) return "That Telegram username doesn't look right. Use @username or a t.me link.";
    const profile = { name, room: room || undefined, region, country, linkedin: linkedin || undefined, telegram: telegram || undefined };
    const existing = board.students.find((s) => s.id === input.id);
    const scores = cleanScores(board, input.scores);
    if (existing) {
      Object.assign(existing, profile, { scores });
    } else {
      board.students.push({ id: newId(), ...profile, scores, createdAt: new Date().toISOString() });
    }
    return board;
  });
}

export async function deleteStudent(id: string): Promise<BoardResult> {
  return run((board) => {
    board.students = board.students.filter((s) => s.id !== id);
    return board;
  });
}

/** One module's results for many students at once (after an exam). */
export async function saveModuleScores(
  moduleId: string,
  entries: { studentId: string; midterm: unknown; final: unknown }[],
): Promise<BoardResult> {
  return run((board) => {
    if (!board.modules.some((m) => m.id === moduleId)) return "That module no longer exists.";
    const byId = new Map(board.students.map((s) => [s.id, s]));
    for (const e of entries) {
      const student = byId.get(e.studentId);
      if (!student) continue;
      const score = { midterm: cleanScore(e.midterm), final: cleanScore(e.final) };
      if (score.midterm == null && score.final == null) delete student.scores[moduleId];
      else student.scores[moduleId] = score;
    }
    return board;
  });
}

// ---------------------------------------------------------------------------
// Arrows

/** Make today's table the new reference: every arrow goes back to zero. */
export async function startNewRound(): Promise<BoardResult> {
  return run((board) => {
    board.baseline = { at: new Date().toISOString(), ranks: currentRanks(board) };
    return board;
  });
}
