"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { readApiError } from "@/lib/apiError";
import { TICKET_STATUS_SHORT, TICKET_STATUS_VAR as STATUS_VAR, TICKET_PRIORITY_LABEL, TASKS, ACTION } from "@/constants/dictionary";

const STATUS_OPTIONS = Object.entries(TICKET_STATUS_SHORT).map(([value, label]) => ({ value, label }));

const PRIORITY_OPTIONS = [
  { value: "LOW",      label: TICKET_PRIORITY_LABEL.LOW,      dotVar: "--text-3" },
  { value: "NORMAL",   label: TICKET_PRIORITY_LABEL.NORMAL,   dotVar: "--s-inprog-fg" },
  { value: "HIGH",     label: TICKET_PRIORITY_LABEL.HIGH,     dotVar: "--s-verify-fg" },
  { value: "CRITICAL", label: TICKET_PRIORITY_LABEL.CRITICAL, dotVar: "--s-blocked-fg" },
];

type Note     = { id: string; content: string; createdAt: string; author: { id: string; fullName: string } };
type TimeLog  = { id: string; loggedHours: number; dateLogged: string; description: string | null; user: { fullName: string } };
type Dep      = { blockingTicket?: { id: string; title: string; status: string }; blockedTicket?: { id: string; title: string; status: string } };
type Ticket   = {
  id: string; title: string; description: string | null;
  status: string; priority: string;
  estimatedHours: number | null; deadline: string | null;
  createdAt: string; updatedAt: string;
  project: { id: string; name: string };
  sprint: { name: string; startDate: string; endDate: string } | null;
  assignees: { user: { id: string; fullName: string } }[];
  timeLogs: TimeLog[];
  notes: Note[];
  blockedBy: Dep[];
  blocks: Dep[];
};

// ── Separator used between sections in the right panel ──────────────────────
function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="pt-4" style={{ borderTop: "1px solid var(--border)" }}>
      <p className="ip-label mb-3">{label}</p>
      {children}
    </div>
  );
}

export default function TicketDetailClient({ ticket, canEdit, currentUserId }: {
  ticket: Ticket; canEdit: boolean; currentUserId: string;
}) {
  const router = useRouter();
  const [data, setData] = useState(ticket);
  const [saving, setSaving] = useState(false);

  // Sync local state when server re-renders after router.refresh()
  useEffect(() => { setData(ticket); }, [ticket]);
  const [savedMsg, setSavedMsg] = useState("");

  // Time logger state
  const [logHours, setLogHours] = useState("");
  const [logDesc, setLogDesc] = useState("");
  const [logDate, setLogDate] = useState(new Date().toISOString().split("T")[0]);
  const [postingLog, setPostingLog] = useState(false);
  const [logAlert, setLogAlert] = useState<string | null>(null);

  // Comment state
  const [comment, setComment] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const commentRef = useRef<HTMLTextAreaElement>(null);

  const totalLogged = data.timeLogs.reduce((s, l) => s + l.loggedHours, 0);
  const [bgVar, fgVar] = STATUS_VAR[data.status] ?? STATUS_VAR.BACKLOG;
  const priorityStyle = PRIORITY_OPTIONS.find((p) => p.value === data.priority) ?? PRIORITY_OPTIONS[1];

  // ── Analytics ───────────────────────────────────────────────────────────────
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const isDone = ["APPROVED", "ARCHIVED", "CANCELLED"].includes(data.status);

  const burnPct = data.estimatedHours && data.estimatedHours > 0
    ? (totalLogged / data.estimatedHours) * 100 : null;
  const variance = data.estimatedHours !== null ? totalLogged - data.estimatedHours : null;

  const deadlineDate = data.deadline ? new Date(data.deadline) : null;
  if (deadlineDate) deadlineDate.setHours(0, 0, 0, 0);
  const deadlineDelta = deadlineDate
    ? Math.round((deadlineDate.getTime() - today.getTime()) / 86_400_000) : null;
  const isOverdue = deadlineDelta !== null && deadlineDelta < 0 && !isDone;

  const sprintStart = data.sprint?.startDate ? new Date(data.sprint.startDate) : null;
  if (sprintStart) sprintStart.setHours(0, 0, 0, 0);
  const daysToSprint = sprintStart
    ? Math.round((sprintStart.getTime() - today.getTime()) / 86_400_000) : null;

  const burnColor = burnPct === null ? "var(--text-3)"
    : burnPct >= 100 ? "var(--s-blocked-fg)"
    : burnPct >= 75  ? "var(--s-verify-fg)"
    : "var(--s-done-fg)";
  const burnBg = burnPct === null ? "var(--border)"
    : burnPct >= 100 ? "var(--s-blocked-fg)"
    : burnPct >= 75  ? "var(--s-verify-fg)"
    : "var(--s-done-fg)";

  // Odpowiedź musi być sprawdzona: wcześniej po odrzuconym PATCH-u (403/422)
  // i tak pokazywał się komunikat o zapisaniu, a zmiana cicho znikała.
  async function patch(body: Record<string, unknown>, msg: string) {
    setSaving(true);
    const res = await fetch(`/api/tickets/${data.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);

    if (!res.ok) {
      toast.error(await readApiError(res, "Nie udało się zapisać zmiany."));
      router.refresh();
      return;
    }

    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(""), 2500);
    router.refresh();
  }

  async function submitLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logHours) return;
    setPostingLog(true);
    setLogAlert(null);
    const res = await fetch("/api/timelogs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Fix 5: coerce to number — Zod multipleOf(0.25) requires numeric input, not string
      body: JSON.stringify({ projectId: data.project.id, ticketId: data.id, loggedHours: parseFloat(logHours), description: logDesc || undefined, dateLogged: logDate }),
    });
    const json = await res.json();
    setPostingLog(false);
    if (res.ok) {
      if (json.budgetAlert) setLogAlert(`⚠ Projekt przekroczył ${json.budgetAlert.percent}% budżetu godzinowego.`);
      else setLogAlert(null);
      setLogHours(""); setLogDesc("");
      router.refresh();
    } else {
      setLogAlert(`Błąd: ${typeof json.error === "string" ? json.error : json.error?.message ?? "Nie udało się zalogować czasu."}`);
    }
  }

  async function postComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setPostingComment(true);
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: comment.trim(), relatedTicketId: data.id }),
    });
    setPostingComment(false);
    if (res.ok) { setComment(""); router.refresh(); }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "n" && !["INPUT","TEXTAREA","SELECT"].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        commentRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-full" style={{ color: "var(--text-1)" }}>

      {/* ── Left: title + description + dependencies ──────────────────────── */}
      <div className="flex-1 overflow-y-auto p-8 min-w-0">

        {/* Breadcrumb */}
        <p className="text-xs mb-5" style={{ color: "var(--text-3)" }}>
          <Link href="/tickets" className="hover:opacity-70">Zadania</Link>
          <span className="mx-2">›</span>
          <Link href={`/projects/${data.project.id}`} className="hover:opacity-70">{data.project.id}</Link>
          <span className="mx-2">›</span>
          <span className="font-mono">{data.id}</span>
        </p>

        {/* Status + Priority — inline controls */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {canEdit ? (
            <>
              <select
                value={data.status}
                onChange={(e) => {
                  setData({ ...data, status: e.target.value });
                  patch({ status: e.target.value }, `Status: ${STATUS_OPTIONS.find(s => s.value === e.target.value)?.label}`);
                }}
                className="text-xs px-2.5 py-1 rounded font-medium border-0 cursor-pointer"
                style={{ background: `var(${bgVar})`, color: `var(${fgVar})` }}
              >
                {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <select
                value={data.priority}
                onChange={(e) => {
                  setData({ ...data, priority: e.target.value });
                  patch({ priority: e.target.value }, "Priorytet zaktualizowany");
                }}
                className="text-xs px-2.5 py-1 rounded border-0 cursor-pointer flex items-center gap-1.5"
                style={{ background: "var(--surface-2)", color: "var(--text-2)" }}
              >
                {PRIORITY_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </>
          ) : (
            <>
              <span className="text-xs px-2.5 py-1 rounded font-medium" style={{ background: `var(${bgVar})`, color: `var(${fgVar})` }}>
                {STATUS_OPTIONS.find(s => s.value === data.status)?.label}
              </span>
              <span className="text-xs px-2.5 py-1 rounded" style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
                {priorityStyle.label}
              </span>
            </>
          )}
          {saving && <span className="text-xs" style={{ color: "var(--text-3)" }}>Zapisuję…</span>}
          {savedMsg && <span className="text-xs font-medium" style={{ color: "var(--s-done-fg)" }}>✓ {savedMsg}</span>}
        </div>

        {/* Title */}
        <h1 className="text-xl font-medium mb-4 leading-snug" style={{ color: "var(--text-1)" }}>{data.title}</h1>

        {/* Description */}
        {data.description && (
          <p className="text-sm leading-relaxed mb-6 max-w-2xl" style={{ color: "var(--text-2)" }}>
            {data.description}
          </p>
        )}

        {/* Dependencies */}
        {(data.blockedBy.length > 0 || data.blocks.length > 0) && (
          <div className="ip-surface p-4 mb-6 space-y-2 max-w-2xl">
            <p className="ip-label mb-3">Zależności</p>
            {data.blockedBy.map((d, i) => d.blockingTicket && (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="text-xs px-2 py-0.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>Blokuje mnie</span>
                <Link href={`/tickets/${d.blockingTicket.id}`} className="font-mono text-xs hover:opacity-70" style={{ color: "var(--text-2)" }}>{d.blockingTicket.id}</Link>
                <span className="truncate" style={{ color: "var(--text-2)" }}>{d.blockingTicket.title}</span>
              </div>
            ))}
            {data.blocks.map((d, i) => d.blockedTicket && (
              <div key={i} className="flex items-center gap-2 text-sm">
                <span className="text-xs px-2 py-0.5 rounded" style={{ background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>Blokuje</span>
                <Link href={`/tickets/${d.blockedTicket.id}`} className="font-mono text-xs hover:opacity-70" style={{ color: "var(--text-2)" }}>{d.blockedTicket.id}</Link>
                <span className="truncate" style={{ color: "var(--text-2)" }}>{d.blockedTicket.title}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Right panel: ONE card — właściciel + czas + komentarze ─────────── */}
      <div
        className="w-80 flex flex-col shrink-0 overflow-y-auto"
        style={{ borderLeft: "1px solid var(--border)", background: "var(--surface)" }}
      >
        <div className="p-5 space-y-4">

          {/* Właściciel / Przypisani */}
          <div>
            <p className="ip-label mb-2">Przypisani</p>
            <div className="flex flex-wrap gap-1.5">
              {data.assignees.map((a) => (
                <span key={a.user.id}
                  className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full"
                  style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-xs font-medium"
                    style={{ background: "var(--border-2)", color: "var(--text-1)" }}>
                    {a.user.fullName.charAt(0)}
                  </span>
                  {a.user.fullName}
                </span>
              ))}
              {data.assignees.length === 0 && <span className="text-xs" style={{ color: "var(--text-3)" }}>Brak przypisanych</span>}
            </div>
          </div>

          {/* Metadane */}
          <Section label="Szczegóły">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {[
                { label: "Sprint",     value: data.sprint?.name ?? "—" },
                { label: "Termin",     value: data.deadline ? new Date(data.deadline).toLocaleDateString("pl-PL") : "—" },
                { label: "Szacowane", value: data.estimatedHours ? `${data.estimatedHours.toFixed(1)} h` : "—" },
                { label: "Zalogowane",value: `${totalLogged.toFixed(1)} h` },
              ].map((f) => (
                <div key={f.label}>
                  <p className="text-xs mb-0.5" style={{ color: "var(--text-3)" }}>{f.label}</p>
                  <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{f.value}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* ── Analityka ───────────────────────────────────────────────────── */}
          <Section label="Analityka">

            {/* Kiedy zacząć / sprint */}
            {data.sprint && (
              <div className="mb-3 text-xs p-2.5 rounded-lg" style={{ background: "var(--surface-2)" }}>
                <p className="mb-1" style={{ color: "var(--text-3)" }}>Przypisany cykl</p>
                <p className="font-medium" style={{ color: "var(--text-1)" }}>{data.sprint.name}</p>
                <p style={{ color: "var(--text-3)" }}>
                  {new Date(data.sprint.startDate).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                  {" — "}
                  {new Date(data.sprint.endDate).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                  {daysToSprint !== null && daysToSprint > 0 && (
                    <span className="ml-1.5">· za {daysToSprint} dni</span>
                  )}
                  {daysToSprint !== null && daysToSprint === 0 && (
                    <span className="ml-1.5 font-medium" style={{ color: "var(--s-inprog-fg)" }}>· dziś</span>
                  )}
                  {daysToSprint !== null && daysToSprint < 0 && (
                    <span className="ml-1.5">· trwa</span>
                  )}
                </p>
              </div>
            )}

            {/* Budżet czasu — progress bar */}
            {data.estimatedHours && data.estimatedHours > 0 && (
              <div className="mb-3">
                <div className="flex justify-between text-xs mb-1" style={{ color: "var(--text-3)" }}>
                  <span>Budżet czasu</span>
                  <span style={{ color: burnColor, fontWeight: 600 }}>{burnPct!.toFixed(0)}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full" style={{ background: "var(--border)" }}>
                  <div className="h-1.5 rounded-full transition-all" style={{
                    width: `${Math.min(burnPct!, 100)}%`,
                    background: burnBg,
                  }} />
                </div>
              </div>
            )}

            {/* Tabela metryk */}
            <div className="space-y-0" style={{ borderTop: "1px solid var(--border)" }}>
              {[
                {
                  label: "Szacowane",
                  value: data.estimatedHours ? `${data.estimatedHours.toFixed(1)} h` : "—",
                  color: "var(--text-1)",
                },
                {
                  label: "Zalogowane",
                  value: `${totalLogged.toFixed(1)} h`,
                  color: "var(--text-1)",
                },
                ...(variance !== null ? [{
                  label: "Odchylenie",
                  value: variance === 0
                    ? "0 h"
                    : `${variance > 0 ? "+" : ""}${variance.toFixed(1)} h`,
                  color: variance > 0 ? "var(--s-blocked-fg)" : variance < 0 ? "var(--s-done-fg)" : "var(--text-2)",
                }] : []),
                ...(deadlineDelta !== null ? [{
                  label: "Do terminu",
                  value: isDone
                    ? "Zakończone"
                    : isOverdue
                    ? `${Math.abs(deadlineDelta)} dni po terminie`
                    : deadlineDelta === 0
                    ? "Dziś!"
                    : `${deadlineDelta} dni`,
                  color: isOverdue ? "var(--s-blocked-fg)" : deadlineDelta <= 3 && !isDone ? "var(--s-verify-fg)" : "var(--text-2)",
                }] : []),
              ].map((row) => (
                <div key={row.label} className="flex justify-between items-center text-xs py-2"
                  style={{ borderBottom: "1px solid var(--border)" }}>
                  <span style={{ color: "var(--text-3)" }}>{row.label}</span>
                  <span style={{ color: row.color, fontWeight: 500 }}>{row.value}</span>
                </div>
              ))}
            </div>

          </Section>

          {/* ── Logowanie czasu ─────────────────────────────────────────────── */}
          <Section label="Zaloguj czas">
            {logAlert && (
              <p className="text-xs mb-3 px-2 py-1.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
                {logAlert}
              </p>
            )}
            <form onSubmit={submitLog} className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Godziny *</label>
                  <input
                    required type="number" step="0.25" min="0.25" max="24"
                    value={logHours} onChange={(e) => setLogHours(e.target.value)}
                    placeholder="np. 2.5"
                    className="ip-input text-xs"
                    style={{ padding: "0.375rem 0.5rem" }}
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Data</label>
                  <input
                    type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)}
                    className="ip-input text-xs"
                    style={{ padding: "0.375rem 0.5rem" }}
                  />
                </div>
              </div>
              <input
                value={logDesc} onChange={(e) => setLogDesc(e.target.value)}
                placeholder="Opis (opcjonalnie)"
                className="ip-input text-xs"
                style={{ padding: "0.375rem 0.5rem" }}
              />
              <button type="submit" disabled={postingLog || !logHours} className="ip-btn-primary w-full text-xs">
                {postingLog ? "Zapisuję…" : "Zaloguj"}
              </button>
            </form>

            {/* Historia logów */}
            {data.timeLogs.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {data.timeLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-center justify-between text-xs py-1.5"
                    style={{ borderTop: "1px solid var(--border)" }}>
                    <span style={{ color: "var(--text-3)" }}>{new Date(log.dateLogged).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}</span>
                    <span className="truncate mx-2 flex-1" style={{ color: "var(--text-2)" }}>
                      {log.user.fullName.split(" ")[0]}{log.description ? ` — ${log.description}` : ""}
                    </span>
                    <span className="font-medium font-mono shrink-0" style={{ color: "var(--text-1)" }}>
                      {log.loggedHours.toFixed(1)} h
                    </span>
                  </div>
                ))}
                {data.timeLogs.length > 5 && (
                  <p className="text-xs pt-1" style={{ color: "var(--text-3)" }}>
                    +{data.timeLogs.length - 5} wcześniejszych wpisów
                  </p>
                )}
              </div>
            )}
          </Section>

          {/* ── Komentarze ──────────────────────────────────────────────────── */}
          <Section label={`Komentarze${data.notes.length > 0 ? ` (${data.notes.length})` : ""}`}>
            {/* Wątek */}
            {data.notes.length > 0 && (
              <div className="space-y-3 mb-3">
                {data.notes.map((note) => {
                  const isOwn = note.author.id === currentUserId;
                  return (
                    <div key={note.id} className={`flex gap-2 ${isOwn ? "flex-row-reverse" : ""}`}>
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0 mt-0.5"
                        style={isOwn
                          ? { background: "var(--accent)", color: "var(--accent-fg)" }
                          : { background: "var(--surface-2)", color: "var(--text-2)" }
                        }
                      >
                        {note.author.fullName.charAt(0)}
                      </div>
                      <div className={`flex-1 flex flex-col ${isOwn ? "items-end" : ""}`}>
                        <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>
                          {isOwn ? "Ty" : note.author.fullName}
                          {" · "}
                          {new Date(note.createdAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                        <div
                          className="text-sm px-3 py-2 max-w-full whitespace-pre-wrap leading-snug"
                          style={isOwn
                            ? { background: "var(--accent)", color: "var(--accent-fg)", borderRadius: "10px 10px 2px 10px" }
                            : { background: "var(--surface-2)", color: "var(--text-1)", borderRadius: "10px 10px 10px 2px" }
                          }
                        >
                          {note.content}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pole wpisywania */}
            <form onSubmit={postComment} className="space-y-2">
              <textarea
                ref={commentRef}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) postComment(e as unknown as React.FormEvent);
                }}
                placeholder="Komentarz… (Ctrl+Enter)"
                rows={2}
                className="ip-input resize-none"
                style={{ fontSize: "0.8125rem", padding: "0.5rem 0.625rem" }}
              />
              <button
                type="submit"
                disabled={postingComment || !comment.trim()}
                className="ip-btn-primary w-full text-xs"
              >
                {postingComment ? "Wysyłam…" : "Wyślij"}
              </button>
            </form>
            <p className="text-xs mt-1.5 text-center" style={{ color: "var(--text-3)" }}>
              Skrót: <kbd className="px-1 py-0.5 rounded text-xs" style={{ background: "var(--surface-2)" }}>N</kbd> → nowy komentarz
            </p>
          </Section>

        </div>
      </div>
    </div>
  );
}
