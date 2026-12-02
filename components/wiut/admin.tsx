"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  deleteModule,
  deleteStudent,
  logout,
  moveModule,
  saveModule,
  saveModuleScores,
  saveStudent,
  startNewRound,
  type BoardResult,
} from "@/app/(wiut)/wiutmaxxing/actions";
import { Flag, Label, Move, pad, Select, when } from "@/components/wiut/bits";
import { COUNTRIES, countryName } from "@/lib/wiut/countries";
import {
  cleanLinkedin,
  cleanRoom,
  cleanScore,
  cleanTelegram,
  finalWeight,
  formatMark,
  grade,
  moduleMark,
  overallMark,
  countryOf,
  rankBoard,
  REGIONS,
  whereFrom,
  type Board,
  type Module,
  type Student,
} from "@/lib/wiut/grading";
import { cn } from "@/lib/utils";

type Tab = "students" | "modules" | "scores" | "arrows";
const TABS: { id: Tab; label: string }[] = [
  { id: "students", label: "Students" },
  { id: "modules", label: "Modules" },
  { id: "scores", label: "Scores" },
  { id: "arrows", label: "Arrows" },
];

type Status = { kind: "ok" | "error"; text: string } | null;
type Run = (action: () => Promise<BoardResult>, done?: string, after?: (board: Board) => void) => void;

// ---------------------------------------------------------------------------
// Shared pieces

const input =
  "w-full border-b border-white/45 bg-transparent py-1.5 text-[17px] outline-none transition-colors placeholder:text-white/30 focus:border-white";
const button = {
  primary:
    "bg-white px-5 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-blue uppercase transition-opacity hover:opacity-90 disabled:opacity-50",
  ghost:
    "border border-white/40 px-5 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:border-white disabled:opacity-50",
  quiet: "text-[12px] font-semibold tracking-[0.12em] text-white/60 uppercase transition-colors hover:text-white disabled:opacity-40",
};

function Field({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <Label className="text-white/60">{label}</Label>
      <span className="mt-1 block">{children}</span>
      {hint && <span className="mt-1.5 block text-[12px] text-white/55">{hint}</span>}
    </label>
  );
}

/** One row in a left-hand list: white when selected, like the game menu. */
function ListRow({
  active,
  onClick,
  children,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 border-b px-2 text-left transition-colors",
        active ? "border-white bg-white text-black" : "border-white/12 hover:bg-white/[0.07]",
        className,
      )}
    >
      {children}
    </button>
  );
}

function PanelTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="border-b border-white/60 pb-4">
      <Label className="text-white/60">{eyebrow}</Label>
      <h2 className="mt-2 text-[clamp(1.9rem,3.6vw,3rem)] leading-[0.95] font-semibold tracking-[-0.045em] break-words">
        {title}
      </h2>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function WiutAdmin({ initial, storage }: { initial: Board; storage: "ok" | "missing" | "local" }) {
  const [board, setBoard] = useState(initial);
  const [tab, setTab] = useState<Tab>(initial.modules.length === 0 ? "modules" : "students");
  const [status, setStatus] = useState<Status>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (status?.kind !== "ok") return;
    const id = window.setTimeout(() => setStatus(null), 2400);
    return () => window.clearTimeout(id);
  }, [status]);

  const run: Run = (action, done = "Saved", after) => {
    setStatus(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setBoard(result.board);
        setStatus({ kind: "ok", text: done });
        after?.(result.board);
      } else {
        setStatus({ kind: "error", text: result.error });
      }
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1400px] flex-col px-4 pt-6 pb-24 sm:px-8 sm:pt-10 lg:px-12">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <Label className="text-white/60">WIUTmaxxing · Admin</Label>
          <h1 className="mt-2 text-[clamp(2.6rem,8vw,6.5rem)] leading-[0.86] font-semibold tracking-[-0.055em]">Settings</h1>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/wiutmaxxing" className={button.quiet}>
            View board ↗
          </Link>
          <form action={logout}>
            <button type="submit" className={button.quiet}>
              Log out
            </button>
          </form>
        </div>
      </header>

      {storage !== "ok" && (
        <p className="mt-6 max-w-2xl bg-white px-3 py-2 text-[13px] text-black">
          {storage === "missing"
            ? "No database is connected, so nothing can be saved. In Vercel open Storage → Neon and connect it to this project, then redeploy."
            : "Running locally without a database: changes are saved to the .data folder on this computer."}
        </p>
      )}

      <nav aria-label="Settings" className="mt-8 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={cn(
                "border px-3 py-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase transition-colors",
                tab === t.id ? "border-white bg-white text-blue" : "border-white/25 text-white/75 hover:border-white/60 hover:text-white",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-8 flex-1">
        {tab === "students" && <StudentsTab board={board} run={run} pending={pending} goToModules={() => setTab("modules")} />}
        {tab === "modules" && <ModulesTab board={board} run={run} pending={pending} />}
        {tab === "scores" && <ScoresTab board={board} run={run} pending={pending} goToModules={() => setTab("modules")} />}
        {tab === "arrows" && <ArrowsTab board={board} run={run} pending={pending} />}
      </div>

      {/* save status */}
      <div aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-20 -translate-x-1/2">
        {pending && <p className="bg-white px-4 py-2 text-[12px] font-semibold tracking-[0.12em] text-blue uppercase">Saving…</p>}
        {!pending && status && (
          <p
            className={cn(
              "pointer-events-auto max-w-[90vw] px-4 py-2 text-[13px] font-semibold",
              status.kind === "ok" ? "bg-white text-blue" : "bg-down text-white",
            )}
          >
            {status.text}
          </p>
        )}
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Students

function StudentsTab({ board, run, pending, goToModules }: { board: Board; run: Run; pending: boolean; goToModules: () => void }) {
  const [selected, setSelected] = useState<string | "new">(board.students.length === 0 ? "new" : "");
  const [query, setQuery] = useState("");
  const rows = useMemo(() => rankBoard(board), [board]);
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => `${r.student.name} ${whereFrom(r.student)}`.toLowerCase().includes(q));
  const student = board.students.find((s) => s.id === selected) ?? null;
  const current = selected === "new" ? "new" : student ? student.id : null;

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="min-w-0">
        <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
          <Label>Students</Label>
          <Label className="text-white/55 tnum">{board.students.length}</Label>
        </div>
        <ListRow active={current === "new"} onClick={() => setSelected("new")}>
          <span className="w-8 text-center text-lg leading-none">+</span>
          <span className="text-[15px] font-semibold">Add a student</span>
        </ListRow>
        {board.students.length > 6 && (
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, room or region…"
            aria-label="Search students"
            className={cn(input, "mt-3 mb-1 text-[15px]")}
          />
        )}
        <ul>
          {shown.map((r) => (
            <li key={r.student.id}>
              <ListRow active={current === r.student.id} onClick={() => setSelected(r.student.id)}>
                <span className={cn("w-8 text-center text-[13px] font-semibold tnum", current === r.student.id ? "text-blue" : "text-white/60")}>
                  {pad(r.rank)}
                </span>
                <span className="min-w-0 flex-1 py-1.5">
                  <span className="flex items-center gap-2 text-[15px] leading-tight font-medium">
                    <Flag code={countryOf(r.student)} name={countryName(countryOf(r.student))} />
                    <span className="truncate">{r.student.name}</span>
                  </span>
                  {whereFrom(r.student) && (
                    <span className={cn("block truncate text-[11px] leading-tight", current === r.student.id ? "text-black/55" : "text-white/55")}>
                      {whereFrom(r.student)}
                    </span>
                  )}
                </span>
                <span className="text-[15px] font-semibold tnum">{formatMark(r.mark)}</span>
              </ListRow>
            </li>
          ))}
        </ul>
      </section>

      <section className="min-w-0">
        {current ? (
          <StudentEditor
            key={current}
            board={board}
            student={student}
            run={run}
            pending={pending}
            goToModules={goToModules}
            onCreated={(id) => setSelected(id)}
            onDeleted={() => setSelected("new")}
          />
        ) : (
          <p className="text-[clamp(1.6rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.03em] text-white/45">
            Pick a student to edit their name and scores, or add a new one.
          </p>
        )}
      </section>
    </div>
  );
}

type Draft = Record<string, { midterm: string; final: string }>;

/** The "Other country…" choice in the From dropdown. */
const OTHER = "__other";

function toDraft(board: Board, student: Student | null): Draft {
  return Object.fromEntries(
    board.modules.map((m) => {
      const s = student?.scores[m.id];
      return [m.id, { midterm: s?.midterm?.toString() ?? "", final: s?.final?.toString() ?? "" }];
    }),
  );
}

function StudentEditor({
  board,
  student,
  run,
  pending,
  goToModules,
  onCreated,
  onDeleted,
}: {
  board: Board;
  student: Student | null;
  run: Run;
  pending: boolean;
  goToModules: () => void;
  onCreated: (id: string) => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(student?.name ?? "");
  const [room, setRoom] = useState(student?.room ?? "");
  // "From": a region of Uzbekistan, or OTHER and then a country
  const [from, setFrom] = useState(student?.region ?? (student?.country && student.country !== "UZ" ? OTHER : ""));
  const [country, setCountry] = useState(student?.country && student.country !== "UZ" ? student.country : "");
  const [linkedin, setLinkedin] = useState(student?.linkedin ?? "");
  const [telegram, setTelegram] = useState(student?.telegram ? `@${student.telegram}` : "");
  const linkedinBad = cleanLinkedin(linkedin) === null;
  const telegramBad = cleanTelegram(telegram) === null;
  const [draft, setDraft] = useState<Draft>(() => toDraft(board, student));
  const preview: Student = {
    id: student?.id ?? "preview",
    name,
    createdAt: "",
    scores: Object.fromEntries(
      Object.entries(draft).map(([id, s]) => [id, { midterm: cleanScore(s.midterm), final: cleanScore(s.final) }]),
    ),
  };
  const overall = overallMark(board.modules, preview);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const isNew = !student;
    run(() => saveStudent({
          id: student?.id,
          name,
          room,
          region: from === OTHER ? "" : from,
          country: from === OTHER ? country : "",
          linkedin,
          telegram,
          scores: draft,
        }), isNew ? `${name.trim()} added` : "Saved", (b) => {
      if (isNew) {
        const created = b.students.find((s) => s.name.toLowerCase() === name.trim().replace(/\s+/g, " ").toLowerCase());
        if (created) onCreated(created.id);
      }
    });
  }

  function remove() {
    if (!student || !window.confirm(`Remove ${student.name} from the board?`)) return;
    run(() => deleteStudent(student.id), `${student.name} removed`, onDeleted);
  }

  const set = (id: string, key: "midterm" | "final", value: string) =>
    setDraft((d) => ({ ...d, [id]: { ...d[id], [key]: value } }));

  return (
    <form onSubmit={save}>
      <PanelTitle eyebrow={student ? "Edit student" : "New student"} title={name.trim() || "Full name"} />

      <div className="mt-6">
        <Field label="Full name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
            autoFocus={!student}
            placeholder="e.g. Avliyokhonov Saidmajid"
            className={input}
          />
        </Field>
        <div className="mt-6 grid grid-cols-[7rem_minmax(0,1fr)] gap-6">
          <Field label="Room">
            <input
              value={room}
              onChange={(e) => setRoom(cleanRoom(e.target.value))}
              maxLength={10}
              placeholder="402A"
              autoComplete="off"
              className={cn(input, "uppercase tnum")}
            />
          </Field>
          <Field label="From">
            <span className="flex items-center gap-3">
              <Flag code={from === OTHER ? country || undefined : from ? "UZ" : undefined} name={from === OTHER ? countryName(country) : "Uzbekistan"} />
              <Select value={from} onChange={setFrom} className="w-full text-[17px]" aria-label="Region">
                <option value="">Not set</option>
                <optgroup label="Uzbekistan">
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </optgroup>
                <option value={OTHER}>Other country…</option>
              </Select>
            </span>
          </Field>
        </div>
        {from === OTHER && (
          <div className="mt-6">
            <Field label="Country">
              <Select value={country} onChange={setCountry} className="w-full text-[17px]" aria-label="Country" required>
                <option value="" disabled>
                  Choose a country
                </option>
                {COUNTRIES.filter(([code]) => code !== "UZ").map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Field label="LinkedIn" hint={linkedinBad ? <span className="font-semibold text-white">Paste the profile link, like linkedin.com/in/username</span> : undefined}>
            <input
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="linkedin.com/in/username"
              autoComplete="off"
              inputMode="url"
              aria-invalid={linkedinBad || undefined}
              className={cn(input, "text-[15px]", linkedinBad && "border-down")}
            />
          </Field>
          <Field label="Telegram" hint={telegramBad ? <span className="font-semibold text-white">Use @username or a t.me link</span> : undefined}>
            <input
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder="@username"
              autoComplete="off"
              aria-invalid={telegramBad || undefined}
              className={cn(input, "text-[15px]", telegramBad && "border-down")}
            />
          </Field>
        </div>
      </div>

      <div className="mt-10">
        <div className="grid grid-cols-[minmax(0,1fr)_4.2rem_4.2rem_3.6rem] items-baseline gap-x-4 border-b border-white/60 pb-2">
          <Label>Module</Label>
          <Label className="text-center">Mid</Label>
          <Label className="text-center">Final</Label>
          <Label className="text-right">Mark</Label>
        </div>
        {board.modules.length === 0 ? (
          <p className="py-5 text-[15px] text-white/70">
            No modules yet.{" "}
            <button type="button" onClick={goToModules} className="font-semibold underline underline-offset-4">
              Add modules first
            </button>{" "}
            to enter scores.
          </p>
        ) : (
          board.modules.map((m) => {
            const r = moduleMark(m, preview.scores[m.id]);
            return (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_4.2rem_4.2rem_3.6rem] items-center gap-x-4 border-b border-white/12 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold">{m.code}</p>
                  <p className="text-[11px] text-white/55 tnum">
                    {m.midterm}% / {finalWeight(m)}%
                  </p>
                </div>
                <ScoreInput value={draft[m.id]?.midterm ?? ""} onChange={(v) => set(m.id, "midterm", v)} disabled={m.midterm === 0} label={`${m.code} midterm`} />
                <ScoreInput value={draft[m.id]?.final ?? ""} onChange={(v) => set(m.id, "final", v)} disabled={finalWeight(m) === 0} label={`${m.code} final`} />
                <p className="text-right text-[17px] font-semibold tnum">{formatMark(r.mark)}</p>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-6 flex items-end justify-between gap-6">
        <div>
          <Label className="text-white/60">Overall</Label>
          <p className="mt-1 text-6xl leading-[0.9] font-semibold tracking-[-0.05em] tnum">{formatMark(overall.mark)}</p>
        </div>
        <p className="pb-1 text-right text-[15px] font-semibold">
          {grade(overall.mark).label}
          {overall.provisional && <span className="block text-[12px] font-normal text-white/55">provisional</span>}
        </p>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !name.trim() || linkedinBad || telegramBad} className={button.primary}>
          {student ? "Save" : "Add to the board"}
        </button>
        {student && (
          <button type="button" onClick={remove} disabled={pending} className={button.ghost}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

function ScoreInput({
  value,
  onChange,
  disabled,
  label,
  onEnter,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label: string;
  onEnter?: () => void;
  className?: string;
}) {
  const bad = value !== "" && (Number.isNaN(Number(value)) || Number(value) < 0 || Number(value) > 100);
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      max={100}
      step="any"
      value={disabled ? "" : value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) {
          e.preventDefault();
          onEnter();
        }
      }}
      disabled={disabled}
      aria-label={label}
      aria-invalid={bad || undefined}
      placeholder={disabled ? "n/a" : "—"}
      className={cn(
        "w-full border-b bg-transparent py-1 text-center text-[17px] font-medium outline-none tnum transition-colors placeholder:text-white/30 focus:border-white focus:bg-white/[0.08] disabled:border-transparent",
        bad ? "border-down text-down" : "border-white/45",
        className,
      )}
    />
  );
}

// ---------------------------------------------------------------------------
// Modules

function ModulesTab({ board, run, pending }: { board: Board; run: Run; pending: boolean }) {
  const [selected, setSelected] = useState<string>(board.modules[0]?.id ?? "new");
  const mod = board.modules.find((m) => m.id === selected) ?? null;
  const current = mod ? mod.id : "new";

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="min-w-0">
        <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
          <Label>Modules</Label>
          <Label className="text-white/55">Mid / Final · Credits</Label>
        </div>
        <ListRow active={current === "new"} onClick={() => setSelected("new")}>
          <span className="w-6 text-center text-lg leading-none">+</span>
          <span className="text-[15px] font-semibold">Add a module</span>
        </ListRow>
        <ul>
          {board.modules.map((m, i) => {
            const active = current === m.id;
            return (
              <li key={m.id} className="relative">
                <ListRow active={active} onClick={() => setSelected(m.id)} className="pr-20">
                  <span className="w-6" />
                  <span className="min-w-0 flex-1 truncate text-[15px]">
                    <span className="font-semibold">{m.code}</span>
                    {m.name && <span className={cn("ml-2", active ? "text-black/55" : "text-white/55")}>{m.name}</span>}
                  </span>
                  <span className={cn("text-[13px] tnum", active ? "text-black/70" : "text-white/70")}>
                    {m.midterm} / {finalWeight(m)} · {m.credits}
                  </span>
                </ListRow>
                <span className={cn("absolute inset-y-0 right-1 flex items-center", active ? "text-blue" : "text-white/70")}>
                  <button type="button" aria-label={`Move ${m.code} up`} disabled={pending || i === 0} onClick={() => run(() => moveModule(m.id, -1), "Moved")} className="grid size-8 place-items-center hover:opacity-70 disabled:opacity-25">
                    ↑
                  </button>
                  <button type="button" aria-label={`Move ${m.code} down`} disabled={pending || i === board.modules.length - 1} onClick={() => run(() => moveModule(m.id, 1), "Moved")} className="grid size-8 place-items-center hover:opacity-70 disabled:opacity-25">
                    ↓
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[12px] leading-relaxed text-white/55">
          The order here is the order of the tabs on the board.
        </p>
      </section>

      <section className="min-w-0">
        <ModuleEditor
          key={current}
          board={board}
          mod={mod}
          run={run}
          pending={pending}
          onSaved={(id) => setSelected(id)}
          onDeleted={() => setSelected("new")}
        />
      </section>
    </div>
  );
}

function ModuleEditor({
  board,
  mod,
  run,
  pending,
  onSaved,
  onDeleted,
}: {
  board: Board;
  mod: Module | null;
  run: Run;
  pending: boolean;
  onSaved: (id: string) => void;
  onDeleted: () => void;
}) {
  const [code, setCode] = useState(mod?.code ?? "");
  const [name, setName] = useState(mod?.name ?? "");
  const [midterm, setMidterm] = useState(mod?.midterm ?? 40);
  const [credits, setCredits] = useState(String(mod?.credits ?? 20));
  const example: Module = { id: "x", code, name, midterm, credits: 1 };
  const exampleMark = moduleMark(example, { midterm: 80, final: 70 }).mark;
  const withScores = mod ? board.students.filter((s) => s.scores[mod.id]).length : 0;

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(
      () => saveModule({ id: mod?.id, code, name, midterm, credits: Number(credits) }),
      mod ? "Saved" : `${code.trim()} added`,
      (b) => {
        const saved = b.modules.find((m) => m.code.toLowerCase() === code.trim().toLowerCase());
        if (saved) onSaved(saved.id);
      },
    );
  }

  function remove() {
    if (!mod) return;
    const warning = withScores
      ? `Delete ${mod.code}? The scores of ${withScores} student${withScores === 1 ? "" : "s"} in it will be deleted too.`
      : `Delete ${mod.code}?`;
    if (!window.confirm(warning)) return;
    run(() => deleteModule(mod.id), `${mod.code} deleted`, onDeleted);
  }

  return (
    <form onSubmit={save}>
      <PanelTitle eyebrow={mod ? "Edit module" : "New module"} title={code.trim() || "Module"} />

      <div className="mt-6 grid gap-6 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <Field label="Short name">
          <input value={code} onChange={(e) => setCode(e.target.value)} required maxLength={16} placeholder="QM" autoFocus={!mod} className={input} />
        </Field>
        <Field label="Full name (optional)">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Quantitative Methods" className={input} />
        </Field>
      </div>

      <div className="mt-10">
        <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
          <Label>Weighting</Label>
          <Label className="text-white/55 tnum">
            {midterm}% + {100 - midterm}% = 100%
          </Label>
        </div>
        <div className="grid grid-cols-2 gap-6 pt-5">
          <div>
            <Label className="text-white/60">Midterm</Label>
            <p className="mt-1 text-5xl font-semibold tracking-[-0.05em] tnum">{midterm}%</p>
          </div>
          <div className="text-right">
            <Label className="text-white/60">Final</Label>
            <p className="mt-1 text-5xl font-semibold tracking-[-0.05em] tnum">{100 - midterm}%</p>
          </div>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={midterm}
          onChange={(e) => setMidterm(Number(e.target.value))}
          aria-label="Midterm weight"
          className="mt-4 w-full accent-white"
        />
        <div className="mt-3 flex items-center gap-3">
          <Label className="text-white/60">Exact</Label>
          <input
            type="number"
            min={0}
            max={100}
            value={midterm}
            onChange={(e) => setMidterm(Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))))}
            aria-label="Midterm weight, exact percent"
            className="w-16 border-b border-white/45 bg-transparent py-1 text-center text-[15px] outline-none tnum focus:border-white"
          />
          <span className="text-[13px] text-white/55">% midterm. Set 0 or 100 for a module with one exam.</span>
        </div>
        <p className="mt-5 text-[13px] text-white/70 tnum">
          Example: midterm 80, final 70 → <span className="font-semibold text-white">{formatMark(exampleMark)}</span>
        </p>
      </div>

      <div className="mt-10 max-w-[14rem]">
        <Field label="Credits" hint="Bigger modules count more in the overall mark. Same credits everywhere = a plain average.">
          <input type="number" min={1} max={240} value={credits} onChange={(e) => setCredits(e.target.value)} required className={cn(input, "tnum")} />
        </Field>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || !code.trim()} className={button.primary}>
          {mod ? "Save" : "Add module"}
        </button>
        {mod && (
          <button type="button" onClick={remove} disabled={pending} className={button.ghost}>
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Scores: one module, everyone at once

function ScoresTab({ board, run, pending, goToModules }: { board: Board; run: Run; pending: boolean; goToModules: () => void }) {
  const [moduleId, setModuleId] = useState(board.modules[0]?.id ?? "");
  const mod = board.modules.find((m) => m.id === moduleId) ?? board.modules[0] ?? null;

  if (!mod) {
    return (
      <p className="max-w-2xl text-[clamp(1.6rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.03em] text-white/45">
        No modules yet.{" "}
        <button type="button" onClick={goToModules} className="text-white underline underline-offset-4">
          Add one
        </button>{" "}
        to enter its scores here.
      </p>
    );
  }
  if (board.students.length === 0) {
    return (
      <p className="max-w-2xl text-[clamp(1.6rem,3vw,2.4rem)] leading-tight font-semibold tracking-[-0.03em] text-white/45">
        No students yet. Add them in the Students tab first.
      </p>
    );
  }
  return <ScoreSheet key={mod.id + (board.updatedAt ?? "")} board={board} mod={mod} run={run} pending={pending} onModule={setModuleId} />;
}

function ScoreSheet({
  board,
  mod,
  run,
  pending,
  onModule,
}: {
  board: Board;
  mod: Module;
  run: Run;
  pending: boolean;
  onModule: (id: string) => void;
}) {
  const students = useMemo(() => [...board.students].sort((a, b) => a.name.localeCompare(b.name)), [board.students]);
  const [draft, setDraft] = useState<Draft>(() =>
    Object.fromEntries(
      students.map((s) => {
        const sc = s.scores[mod.id];
        return [s.id, { midterm: sc?.midterm?.toString() ?? "", final: sc?.final?.toString() ?? "" }];
      }),
    ),
  );
  const [query, setQuery] = useState("");
  const sheet = useRef<HTMLDivElement>(null);
  const shown = students.filter((s) => `${s.name} ${whereFrom(s)}`.toLowerCase().includes(query.trim().toLowerCase()));

  const changed = students.filter((s) => {
    const sc = s.scores[mod.id];
    const d = draft[s.id];
    return cleanScore(d.midterm) !== (sc?.midterm ?? null) || cleanScore(d.final) !== (sc?.final ?? null);
  });
  const dirty = changed.length > 0;

  // don't lose typed scores by closing the tab
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function switchModule(id: string) {
    if (id === mod.id) return;
    if (dirty && !window.confirm("You have unsaved scores in this module. Switch anyway and lose them?")) return;
    onModule(id);
  }

  function save() {
    run(
      () => saveModuleScores(mod.id, changed.map((s) => ({ studentId: s.id, ...draft[s.id] }))),
      `${changed.length} ${changed.length === 1 ? "result" : "results"} saved in ${mod.code}`,
    );
  }

  /** Enter jumps to the same column in the next row, for fast typing down a list. */
  function next(studentId: string, column: "midterm" | "final") {
    const i = shown.findIndex((s) => s.id === studentId);
    const target = shown[i + 1];
    if (!target) return;
    sheet.current?.querySelector<HTMLInputElement>(`[data-cell="${target.id}-${column}"] input`)?.focus();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1">
        {board.modules.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => switchModule(m.id)}
            aria-pressed={m.id === mod.id}
            className={cn(
              "border px-3 py-1.5 text-[12px] font-semibold tracking-[0.08em] uppercase transition-colors",
              m.id === mod.id ? "border-white bg-white text-blue" : "border-white/25 text-white/75 hover:border-white/60",
            )}
          >
            {m.code}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div ref={sheet} className="min-w-0">
          <div className="flex items-end justify-between gap-4">
            <div>
              <Label className="text-white/60">Enter results</Label>
              <h2 className="mt-1 text-4xl font-semibold tracking-[-0.045em]">
                {mod.code}
                {mod.name && <span className="ml-3 text-xl font-medium tracking-[-0.02em] text-white/55">{mod.name}</span>}
              </h2>
            </div>
            {students.length > 6 && (
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                aria-label="Search students"
                className={cn(input, "max-w-[11rem] text-[15px]")}
              />
            )}
          </div>

          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_4.2rem_4.2rem_3.6rem] items-baseline gap-x-3 border-b border-white/60 pb-2 sm:gap-x-5">
            <Label>Student</Label>
            <Label className="text-center">Mid {mod.midterm}%</Label>
            <Label className="text-center">Fin {finalWeight(mod)}%</Label>
            <Label className="text-right">Mark</Label>
          </div>
          {shown.map((s) => {
            const d = draft[s.id];
            const r = moduleMark(mod, { midterm: cleanScore(d.midterm), final: cleanScore(d.final) });
            const isChanged = changed.includes(s);
            return (
              <div
                key={s.id}
                className={cn(
                  "grid grid-cols-[minmax(0,1fr)_4.2rem_4.2rem_3.6rem] items-center gap-x-3 border-b border-white/12 py-2 sm:gap-x-5",
                  isChanged && "bg-white/[0.07]",
                )}
              >
                <p className="flex min-w-0 items-center gap-2 pl-1 text-[15px] font-medium">
                  <span className="truncate">{s.name}</span>
                  {isChanged && <span className="size-1.5 shrink-0 rounded-full bg-white" title="Changed" />}
                </p>
                <span data-cell={`${s.id}-midterm`}>
                  <ScoreInput
                    value={d.midterm}
                    onChange={(v) => setDraft((x) => ({ ...x, [s.id]: { ...x[s.id], midterm: v } }))}
                    onEnter={() => next(s.id, "midterm")}
                    disabled={mod.midterm === 0}
                    label={`${s.name} midterm`}
                  />
                </span>
                <span data-cell={`${s.id}-final`}>
                  <ScoreInput
                    value={d.final}
                    onChange={(v) => setDraft((x) => ({ ...x, [s.id]: { ...x[s.id], final: v } }))}
                    onEnter={() => next(s.id, "final")}
                    disabled={finalWeight(mod) === 0}
                    label={`${s.name} final`}
                  />
                </span>
                <p className="text-right text-[17px] font-semibold tnum">{formatMark(r.mark)}</p>
              </div>
            );
          })}
          <p className="mt-4 text-[12px] text-white/55">Press Enter to jump down a row. Leave a box empty if that exam isn&apos;t in yet.</p>
        </div>

        <aside className="min-w-0">
          <div className="lg:sticky lg:top-10">
            <Label className="text-white/60">Unsaved</Label>
            <p className="mt-1 text-7xl leading-[0.9] font-semibold tracking-[-0.06em] tnum">{changed.length}</p>
            <p className="mt-2 text-[14px] text-white/65">
              {dirty ? `${changed.length === 1 ? "result" : "results"} changed in ${mod.code}.` : "Everything here is saved."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={save} disabled={pending || !dirty} className={button.primary}>
                Save {mod.code}
              </button>
            </div>
            <p className="mt-6 max-w-sm text-[12px] leading-relaxed text-white/55">
              Mark = midterm × {mod.midterm}% + final × {finalWeight(mod)}%. With only one exam in, the mark is that exam&apos;s
              score until the other arrives.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Arrows

function ArrowsTab({ board, run, pending }: { board: Board; run: Run; pending: boolean }) {
  const rows = useMemo(() => rankBoard(board), [board]);
  const since = when(board.baseline?.at);
  const moved = rows.filter((r) => r.move || r.isNew);

  function reset() {
    if (!window.confirm("Reset every arrow to zero? The current table becomes the new reference.")) return;
    run(() => startNewRound(), "New round started");
  }

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="max-w-xl">
        <PanelTitle eyebrow="Ups and downs" title="How the arrows work" />
        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-white/80">
          <p>
            The green and red arrows show how many places each student moved since the last update. When you add a student or
            change scores, everyone who got pushed down sees a red arrow, and whoever climbed sees a green one.
          </p>
          <p>
            Edits made within 3 hours of each other count as one update. So you can type in a whole exam one by one and the arrows
            still compare with the table from before that exam.
          </p>
          <p>Each module tab has its own arrows too.</p>
        </div>
        <div className="mt-8 border-t border-white/60 pt-5">
          <Label className="text-white/60">Comparing with</Label>
          <p className="mt-1 text-3xl font-semibold tracking-[-0.03em]">{since ?? "Nothing yet"}</p>
          <button type="button" onClick={reset} disabled={pending || rows.every((r) => r.rank == null)} className={cn(button.ghost, "mt-6")}>
            Start a new round now
          </button>
          <p className="mt-3 text-[12px] text-white/55">Sets every arrow back to zero, e.g. right before you enter a new exam.</p>
        </div>
      </section>

      <section className="min-w-0">
        <div className="flex items-baseline justify-between border-b border-white/60 pb-2">
          <Label>Moves right now</Label>
          <Label className="text-white/55 tnum">{moved.length}</Label>
        </div>
        {moved.length === 0 ? (
          <p className="py-5 text-[15px] text-white/60">No one has moved since {since ?? "the start"}.</p>
        ) : (
          <ul>
            {moved.map((r) => (
              <li key={r.student.id} className="grid grid-cols-[2.2rem_3rem_minmax(0,1fr)_3.4rem] items-center gap-x-3 border-b border-white/12 py-2.5">
                <span className="text-[14px] font-semibold tnum text-white/70">{pad(r.rank)}</span>
                <Move move={r.move} isNew={r.isNew} />
                <span className="truncate text-[15px] font-medium">{r.student.name}</span>
                <span className="text-right text-[15px] font-semibold tnum">{formatMark(r.mark)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
