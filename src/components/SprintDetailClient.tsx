"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { readApiError } from "@/lib/apiError";
import Link from "next/link";
import FormError from "@/components/FormError";
import {
  TICKET_STATUS_SHORT, TICKET_STATUS_VAR as STATUS_VAR,
  TICKET_PRIORITY_LABEL, PRIORITY_BORDER_COLOR as PRIORITY_BORDER,
  SPRINT_STATUS_LABEL, SPRINT_STATUS_VAR,
} from "@/constants/dictionary";

const PRIORITY_COLOR: Record<string, string> = {
  LOW:      "var(--text-3)",
  NORMAL:   "var(--s-inprog-fg)",
  HIGH:     "var(--s-verify-fg)",
  CRITICAL: "var(--s-blocked-fg)",
};

// ── Types ────────────────────────────────────────────────────────────────────

type TicketBase = {
  id: string; title: string; status: string; priority: string;
  estimatedHours: number | null; loggedHours?: number;
  deadline: string | null;
  project: { id: string; name: string };
  assignees: { user: { id: string; fullName: string } }[];
};
type SprintTicket = TicketBase & {
  sprintTeam: { id: string; name: string } | null;
};
type BacklogTicket = TicketBase;

type TeamCapacity = {
  id: string; teamId: string; totalCapacityHours: number;
  usedCapacityHours: number; pct: number;
  team: {
    id: string; name: string;
    leader: { id: string; fullName: string };
    members: { user: { id: string; fullName: string; systemRole: string } }[];
  };
};

type Sprint = {
  id: string; name: string; status: string;
  startDate: string; endDate: string; year: number; weekNumber: number | null;
  teamCapacities: TeamCapacity[];
  tickets: SprintTicket[];
};

type Team = { id: string; name: string; leader: { id: string; fullName: string }; members: { userId: string }[] };

// ── Capacity Bar ─────────────────────────────────────────────────────────────

function CapacityBar({ tc }: { tc: TeamCapacity }) {
  const pct = Math.min(tc.pct, 100);
  const isOver = tc.pct >= 90;
  const color = tc.pct >= 100 ? "var(--s-blocked-fg)" : tc.pct >= 90 ? "var(--s-verify-fg)" : "var(--s-done-fg)";

  return (
    <div className="mb-3">
      <div className="flex items-center justify-between mb-1">
        <div>
          <span className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{tc.team.name}</span>
          <span className="text-xs ml-2" style={{ color: "var(--text-3)" }}>Lider: {tc.team.leader.fullName}</span>
        </div>
        <span className="text-xs font-semibold" style={{ color }}>
          {tc.usedCapacityHours.toFixed(1)} / {tc.totalCapacityHours.toFixed(1)} h
          {" "}({tc.pct.toFixed(0)}%)
        </span>
      </div>
      <div className="w-full rounded-full h-2" style={{ background: "var(--border)" }}>
        <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
      {isOver && (
        <p className="text-xs mt-1" style={{ color }}>
          {tc.pct >= 100 ? "⚠ Przepełnienie — usuń zadania z tego sprintu." : "⚠ Pojemność powyżej 90% — zbliżasz się do limitu."}
        </p>
      )}
      <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
        {tc.team.members.length} członków · {tc.totalCapacityHours.toFixed(0)}h pojemności łącznie
      </p>
    </div>
  );
}

// ── Ticket Card (Kanban) ──────────────────────────────────────────────────────

function TicketCard({ ticket, sprintId, canManage, onRemoved }: {
  ticket: SprintTicket; sprintId: string; canManage: boolean; onRemoved: () => void;
}) {
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const [bgVar, fgVar] = STATUS_VAR[ticket.status] ?? STATUS_VAR.BACKLOG;

  async function removeFromSprint() {
    setRemoving(true);
    await fetch(`/api/sprints/${sprintId}/tickets/${ticket.id}`, { method: "DELETE" });
    setRemoving(false);
    onRemoved();
  }

  return (
    <div
      className="rounded-lg p-3 group"
      style={{
        background: "var(--surface)",
        border: `1px solid var(--border)`,
        borderLeft: `3px solid ${PRIORITY_BORDER[ticket.priority] ?? "var(--border)"}`,
      }}
    >
      {/* Priority + status */}
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{ticket.id}</span>
        <span className="text-xs px-1.5 py-0.5 rounded font-medium"
          style={{ background: `var(${bgVar})`, color: `var(${fgVar})` }}>
          {TICKET_STATUS_SHORT[ticket.status] ?? ticket.status}
        </span>
      </div>

      {/* Title */}
      <Link href={`/tickets/${ticket.id}`}
        className="block text-sm font-medium leading-snug mb-2 hover:underline line-clamp-2"
        style={{ color: "var(--text-1)" }}>
        {ticket.title}
      </Link>

      {/* Project */}
      <p className="text-xs mb-2" style={{ color: "var(--text-3)" }}>
        {ticket.project.id}
        {ticket.sprintTeam && (
          <span className="ml-2 px-1.5 py-0.5 rounded" style={{ background: "var(--s-inprog)", color: "var(--s-inprog-fg)" }}>
            {ticket.sprintTeam.name}
          </span>
        )}
      </p>

      {/* Hours */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs" style={{ color: ticket.priority === "CRITICAL" ? "var(--s-blocked-fg)" : ticket.priority === "HIGH" ? "var(--s-verify-fg)" : "var(--text-3)" }}>
            {ticket.priority === "CRITICAL" ? "↑↑" : ticket.priority === "HIGH" ? "↑" : ""}{" "}
            {TICKET_PRIORITY_LABEL[ticket.priority]}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-3)" }}>
          {ticket.loggedHours !== undefined && ticket.estimatedHours && (
            <span style={{ color: (ticket.loggedHours / ticket.estimatedHours) > 1 ? "var(--s-blocked-fg)" : "var(--text-3)" }}>
              {ticket.loggedHours.toFixed(1)} / {ticket.estimatedHours}h
            </span>
          )}
          {!ticket.estimatedHours && (
            <span style={{ color: "var(--s-blocked-fg)" }}>⚠ brak estymacji</span>
          )}
        </div>
      </div>

      {/* Assignees */}
      {ticket.assignees.length > 0 && (
        <div className="flex gap-1 mt-2 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
          {ticket.assignees.slice(0, 4).map((a) => (
            <span key={a.user.id} title={a.user.fullName}
              className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
              {a.user.fullName.charAt(0)}
            </span>
          ))}
          {ticket.assignees.length > 4 && (
            <span className="text-xs" style={{ color: "var(--text-3)" }}>+{ticket.assignees.length - 4}</span>
          )}
        </div>
      )}

      {/* Remove from sprint */}
      {canManage && (
        <button onClick={removeFromSprint} disabled={removing}
          className="mt-2 text-xs opacity-0 group-hover:opacity-100 transition-opacity hover:underline"
          style={{ color: "var(--s-blocked-fg)" }}>
          {removing ? "…" : "Usuń ze sprintu"}
        </button>
      )}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

const KANBAN_COLUMNS = ["PLANNED", "IN_PROGRESS", "INTERNAL_REVIEW", "CLIENT_REVIEW", "BLOCKED", "APPROVED"];

export default function SprintDetailClient({ sprint, allTeams, backlogTickets, canManage }: {
  sprint: Sprint;
  allTeams: Team[];
  backlogTickets: BacklogTicket[];
  canManage: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [view, setView] = useState<"backlog" | "board">("board");
  const [addingTeam, setAddingTeam] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [teamError, setTeamError] = useState("");
  const [assignError, setAssignError] = useState("");
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [selectedTeamForTicket, setSelectedTeamForTicket] = useState<Record<string, string>>({});
  const [statusChanging, setStatusChanging] = useState(false);
  const [changingTeamFor, setChangingTeamFor] = useState<string | null>(null);

  const [bgS, fgS] = SPRINT_STATUS_VAR[sprint.status] ?? SPRINT_STATUS_VAR.PLANNED;
  const assignedTeamIds = new Set(sprint.teamCapacities.map((tc) => tc.teamId));
  const unassignedTeams = allTeams.filter((t) => !assignedTeamIds.has(t.id));

  async function addTeamToSprint() {
    if (!selectedTeamId) return;
    setTeamError("");
    const res = await fetch(`/api/sprints/${sprint.id}/teams`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: selectedTeamId }),
    });
    if (!res.ok) { const d = await res.json(); setTeamError(d.error ?? "Błąd"); return; }
    setAddingTeam(false);
    setSelectedTeamId("");
    router.refresh();
  }

  async function assignTicketToSprint(ticketId: string) {
    setAssigningId(ticketId);
    setAssignError("");
    const teamId = selectedTeamForTicket[ticketId];
    const res = await fetch(`/api/sprints/${sprint.id}/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: teamId || undefined }),
    });
    setAssigningId(null);
    if (!res.ok) {
      const d = await res.json();
      setAssignError(d.error ?? "Błąd przypisania");
      return;
    }
    router.refresh();
  }

  async function changeTicketTeam(ticketId: string, teamId: string) {
    setChangingTeamFor(ticketId);
    const res = await fetch(`/api/sprints/${sprint.id}/tickets/${ticketId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: teamId || undefined }),
    });
    setChangingTeamFor(null);
    if (!res.ok) {
      const d = await res.json();
      setAssignError(d.error ?? "Błąd zmiany zespołu.");
      return;
    }
    router.refresh();
  }

  /**
   * Kolejny krok w 8-statusowym cyklu etapu. Wcześniej przycisk znał tylko
   * PLANNED → ACTIVE → CLOSED, więc etap w przeglądzie lub po zatwierdzeniu
   * dostawał niedozwolone przejście i 422.
   */
  const NEXT_STEP: Record<string, { status: string; label: string }> = {
    PLANNED:         { status: "ACTIVE",          label: "▶ Rozpocznij etap" },
    ACTIVE:          { status: "INTERNAL_REVIEW", label: "→ Do przeglądu wewnętrznego" },
    INTERNAL_REVIEW: { status: "CLIENT_REVIEW",   label: "→ Do akceptacji Inwestora" },
    CLIENT_REVIEW:   { status: "APPROVED",        label: "✓ Zatwierdź etap" },
    REVISIONS:       { status: "INTERNAL_REVIEW", label: "→ Poprawki gotowe" },
    APPROVED:        { status: "CLOSED",          label: "✓ Zamknij etap" },
    SUSPENDED:       { status: "ACTIVE",          label: "▶ Wznów etap" },
  };
  const nextStep = NEXT_STEP[sprint.status];

  async function advanceStatus() {
    if (!nextStep) return;
    setStatusChanging(true);
    const res = await fetch(`/api/sprints/${sprint.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStep.status }),
    });
    setStatusChanging(false);
    if (!res.ok) {
      toast.error(await readApiError(res, "Nie udało się zmienić statusu etapu."));
      return;
    }
    router.refresh();
  }

  // Group sprint tickets by project
  const byProject = new Map<string, { name: string; tickets: SprintTicket[] }>();
  for (const t of sprint.tickets) {
    if (!byProject.has(t.project.id)) byProject.set(t.project.id, { name: t.project.name, tickets: [] });
    byProject.get(t.project.id)!.tickets.push(t);
  }

  return (
    <div className="flex h-full" style={{ color: "var(--text-1)" }}>

      {/* ── Left sidebar — Sprint info ─────────────────────────────────── */}
      <aside className="w-72 shrink-0 overflow-y-auto p-5 space-y-5"
        style={{ borderRight: "1px solid var(--border)", background: "var(--surface)" }}>

        {/* Sprint header */}
        <div>
          <p className="ip-label mb-1">Sprint</p>
          <h2 className="text-base font-semibold leading-snug" style={{ color: "var(--text-1)" }}>{sprint.name}</h2>
          <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
            {new Date(sprint.startDate).toLocaleDateString("pl-PL")} – {new Date(sprint.endDate).toLocaleDateString("pl-PL")}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs px-2 py-0.5 rounded font-medium"
              style={{ background: `var(${bgS})`, color: `var(${fgS})` }}>
              {SPRINT_STATUS_LABEL[sprint.status]}
            </span>
            <span className="text-xs" style={{ color: "var(--text-3)" }}>
              {sprint.tickets.length} zadań
            </span>
          </div>
        </div>

        {/* Status advance */}
        {canManage && nextStep && (
          <button onClick={advanceStatus} disabled={statusChanging} className="ip-btn-primary w-full text-xs">
            {statusChanging ? "…" : nextStep.label}
          </button>
        )}

        {/* Team Capacities */}
        <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
          <p className="ip-label mb-3">Pojemność Zespołów</p>
          {sprint.teamCapacities.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-3)" }}>Brak przypisanych zespołów.</p>
          ) : (
            sprint.teamCapacities.map((tc) => <CapacityBar key={tc.id} tc={tc} />)
          )}

          {/* Add team */}
          {canManage && (
            <div className="mt-3">
              {addingTeam ? (
                <div className="space-y-2">
                  <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)} className="ip-input text-xs">
                    <option value="">Wybierz zespół…</option>
                    {unassignedTeams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name} ({t.members.length} os.)</option>
                    ))}
                  </select>
                  {teamError && <p className="text-xs" style={{ color: "var(--s-blocked-fg)" }}>{teamError}</p>}
                  <div className="flex gap-2">
                    <button onClick={addTeamToSprint} disabled={!selectedTeamId} className="ip-btn-primary text-xs flex-1">Dodaj</button>
                    <button onClick={() => setAddingTeam(false)} className="ip-btn-ghost text-xs flex-1">Anuluj</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setAddingTeam(true)} className="ip-btn-ghost w-full text-xs">
                  + Dodaj zespół do sprintu
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* ── Main area ─────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">

        {/* Tab bar + header */}
        <div className="px-6 pt-5 pb-0 sticky top-0 z-10" style={{ background: "var(--bg)", borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-lg font-medium" style={{ color: "var(--text-1)" }}>{sprint.name}</h1>
            {/* View toggle */}
            <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              {(["board", "backlog"] as const).map((v) => (
                <button key={v} onClick={() => setView(v)}
                  className="px-3 py-1.5 text-xs font-medium transition-colors"
                  style={view === v
                    ? { background: "var(--accent)", color: "var(--accent-fg)" }
                    : { background: "var(--surface)", color: "var(--text-3)" }
                  }>
                  {v === "board" ? "⊞ Tablica (Standup)" : "☰ Lista (Backlog)"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6">
          {/* ── VIEW A: Sprint Backlog (Lista) ─────────────────────────── */}
          {view === "backlog" && (
            <div className="space-y-6">
              {/* Sprint tickets grouped by project */}
              {byProject.size > 0 && (
                <section>
                  <p className="ip-label mb-3">Zadania w sprincie — pogrupowane wg projektu</p>
                  {Array.from(byProject.entries()).map(([projectId, { name, tickets }]) => {
                    const projectHours = tickets.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
                    const loggedHours = tickets.reduce((s, t) => s + (t.loggedHours ?? 0), 0);
                    return (
                      <div key={projectId} className="mb-5">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{projectId}</span>
                            <span className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{name}</span>
                          </div>
                          <span className="text-xs" style={{ color: "var(--text-3)" }}>
                            {loggedHours.toFixed(1)} / {projectHours.toFixed(1)} h
                          </span>
                        </div>
                        <div className="ip-surface overflow-hidden">
                          <table className="w-full text-sm">
                            <thead>
                              <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "120px" }}>ID</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)" }}>Tytuł</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "90px" }}>Priorytet</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "100px" }}>Status</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "80px" }}>Estymacja</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "80px" }}>Zalog.</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "130px" }}>Zespół ↓</th>
                                <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "80px" }}>Wykon.</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tickets.map((t) => {
                                const [bgV, fgV] = STATUS_VAR[t.status] ?? STATUS_VAR.BACKLOG;
                                const overSpent = t.loggedHours && t.estimatedHours && t.loggedHours > t.estimatedHours;
                                return (
                                  <tr key={t.id} style={{ borderBottom: "1px solid var(--border)" }}>
                                    <td className="px-3 py-2">
                                      <Link href={`/tickets/${t.id}`} className="text-xs font-mono hover:underline" style={{ color: "var(--text-3)" }}>
                                        {t.id}
                                      </Link>
                                    </td>
                                    <td className="px-3 py-2">
                                      <Link href={`/tickets/${t.id}`} className="text-sm font-medium hover:underline line-clamp-1" style={{ color: "var(--text-1)" }}>
                                        {t.title}
                                      </Link>
                                    </td>
                                    <td className="px-3 py-2">
                                      <span className="text-xs font-semibold" style={{ color: PRIORITY_COLOR[t.priority] }}>
                                        {t.priority === "CRITICAL" ? "↑↑ " : t.priority === "HIGH" ? "↑ " : ""}
                                        {TICKET_PRIORITY_LABEL[t.priority]}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2">
                                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: `var(${bgV})`, color: `var(${fgV})` }}>
                                        {TICKET_STATUS_SHORT[t.status]}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 text-xs" style={{ color: t.estimatedHours ? "var(--text-1)" : "var(--s-blocked-fg)" }}>
                                      {t.estimatedHours ? `${t.estimatedHours}h` : "⚠ brak"}
                                    </td>
                                    <td className="px-3 py-2 text-xs" style={{ color: overSpent ? "var(--s-blocked-fg)" : "var(--text-2)" }}>
                                      {(t.loggedHours ?? 0).toFixed(1)}h
                                    </td>
                                    <td className="px-3 py-1.5">
                                      {canManage && sprint.teamCapacities.length > 0 ? (
                                        <select
                                          value={t.sprintTeam?.id ?? ""}
                                          onChange={(e) => changeTicketTeam(t.id, e.target.value)}
                                          disabled={changingTeamFor === t.id}
                                          style={{
                                            fontSize: "11px",
                                            padding: "3px 6px",
                                            borderRadius: "4px",
                                            border: "1px solid var(--border)",
                                            background: "var(--surface)",
                                            color: t.sprintTeam ? "var(--text-1)" : "var(--text-3)",
                                            cursor: "pointer",
                                            width: "100%",
                                            opacity: changingTeamFor === t.id ? 0.5 : 1,
                                          }}
                                        >
                                          <option value="">— brak zespołu —</option>
                                          {sprint.teamCapacities.map((tc) => (
                                            <option key={tc.teamId} value={tc.teamId}>
                                              {tc.team.name}
                                            </option>
                                          ))}
                                        </select>
                                      ) : (
                                        <span className="text-xs" style={{ color: "var(--text-3)" }}>
                                          {t.sprintTeam?.name ?? "—"}
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      <div className="flex gap-0.5">
                                        {t.assignees.slice(0, 3).map((a) => (
                                          <span key={a.user.id} title={a.user.fullName}
                                            className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold"
                                            style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
                                            {a.user.fullName.charAt(0)}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {/* Backlog — ticket pulling */}
              {canManage && backlogTickets.length > 0 && (
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <p className="ip-label">Backlog — zadania bez sprintu</p>
                    <span className="text-xs px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--text-3)" }}>
                      {backlogTickets.length} zadań
                    </span>
                  </div>

                  <FormError message={assignError} hint="Sprawdź pojemność zespołu lub dodaj estymację do zadania." />

                  <div className="ip-surface overflow-hidden mt-3">
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                          <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)" }}>ID / Tytuł</th>
                          <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "80px" }}>Priorytet</th>
                          <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "70px" }}>Godz.</th>
                          <th className="text-left px-3 py-2 text-xs" style={{ color: "var(--text-3)", width: "150px" }}>Zespół</th>
                          <th className="px-3 py-2" style={{ width: "100px" }} />
                        </tr>
                      </thead>
                      <tbody>
                        {backlogTickets.map((t) => (
                          <tr key={t.id} style={{ borderBottom: "1px solid var(--border)" }}>
                            <td className="px-3 py-2">
                              <p className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{t.id}</p>
                              <Link href={`/tickets/${t.id}`} className="text-sm font-medium hover:underline line-clamp-1" style={{ color: "var(--text-1)" }}>
                                {t.title}
                              </Link>
                              <p className="text-xs" style={{ color: "var(--text-3)" }}>{t.project.id} — {t.project.name}</p>
                            </td>
                            <td className="px-3 py-2">
                              <span className="text-xs font-semibold" style={{ color: PRIORITY_COLOR[t.priority] }}>
                                {TICKET_PRIORITY_LABEL[t.priority]}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs" style={{ color: t.estimatedHours ? "var(--text-1)" : "var(--s-blocked-fg)" }}>
                              {t.estimatedHours ? `${t.estimatedHours}h` : "⚠ brak"}
                            </td>
                            <td className="px-3 py-2">
                              <select
                                value={selectedTeamForTicket[t.id] ?? ""}
                                onChange={(e) => setSelectedTeamForTicket((prev) => ({ ...prev, [t.id]: e.target.value }))}
                                className="ip-input text-xs"
                                style={{ padding: "0.25rem 0.375rem" }}
                              >
                                <option value="">Bez zespołu</option>
                                {sprint.teamCapacities.map((tc) => (
                                  <option key={tc.teamId} value={tc.teamId}>
                                    {tc.team.name} ({(tc.totalCapacityHours - tc.usedCapacityHours).toFixed(0)}h wolnych)
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2">
                              <button
                                onClick={() => assignTicketToSprint(t.id)}
                                disabled={assigningId === t.id || !t.estimatedHours}
                                className="ip-btn-primary text-xs"
                                style={{ padding: "0.25rem 0.625rem" }}
                                title={!t.estimatedHours ? "Dodaj estymację przed planowaniem" : ""}
                              >
                                {assigningId === t.id ? "…" : "→ Sprint"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ── VIEW B: Kanban Board (Tablica) ─────────────────────────── */}
          {view === "board" && (
            <div>
              {sprint.tickets.length === 0 ? (
                <div className="ip-surface p-12 text-center">
                  <p className="text-sm" style={{ color: "var(--text-3)" }}>
                    Brak zadań w tym sprincie. Przejdź do widoku "Lista" aby dodać zadania z Backlogu.
                  </p>
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-4">
                  {KANBAN_COLUMNS.map((status) => {
                    const colTickets = sprint.tickets.filter((t) => t.status === status);
                    const [bgV, fgV] = STATUS_VAR[status] ?? STATUS_VAR.BACKLOG;
                    return (
                      <div key={status} className="flex-shrink-0 w-60">
                        <div className="flex items-center justify-between mb-2 px-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: `var(${fgV})` }} />
                            <span className="text-xs font-medium" style={{ color: "var(--text-2)" }}>
                              {TICKET_STATUS_SHORT[status]}
                            </span>
                          </div>
                          <span className="text-xs" style={{ color: "var(--text-3)" }}>{colTickets.length}</span>
                        </div>
                        <div className="rounded-lg p-2 space-y-2 min-h-16" style={{ background: `var(${bgV})` }}>
                          {colTickets.map((ticket) => (
                            <TicketCard
                              key={ticket.id}
                              ticket={ticket}
                              sprintId={sprint.id}
                              canManage={canManage}
                              onRemoved={() => router.refresh()}
                            />
                          ))}
                          {colTickets.length === 0 && (
                            <p className="text-xs text-center py-4" style={{ color: "var(--text-3)", opacity: 0.4 }}>—</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
