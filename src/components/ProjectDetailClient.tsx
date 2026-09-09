"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import TicketSlideOver from "@/components/TicketSlideOver";
import NoteForm from "@/components/NoteForm";
import ProjectFinancePanel from "@/components/ProjectFinancePanel";
import ProjectStagesPanel from "@/components/ProjectStagesPanel";
import type { ProjectStage, ProjectPhase } from "@/components/ProjectStagesPanel";
import { readApiError } from "@/lib/apiError";
import { TIME } from "@/constants/dictionary";

// Fix 1: 13-statusowy cykl życia projektu PMO
const STATUS_OPTIONS = [
  { value: "INQUIRY",          label: "Zapytanie",               color: "bg-gray-100 text-gray-600" },
  { value: "PRICING",          label: "Wycena",                  color: "bg-gray-100 text-gray-600" },
  { value: "NEGOTIATION",      label: "Negocjacje",              color: "bg-yellow-100 text-yellow-700" },
  { value: "CONTRACTED",       label: "Umowa podpisana",         color: "bg-blue-100 text-blue-700" },
  { value: "CONCEPT",          label: "Koncepcja",               color: "bg-indigo-100 text-indigo-700" },
  { value: "BUILDING_PERMIT",  label: "Projekt Budowlany (PB)",  color: "bg-violet-100 text-violet-700" },
  { value: "AWAITING_PERMIT",  label: "Oczekiwanie na decyzję",  color: "bg-orange-100 text-orange-700" },
  { value: "EXECUTIVE_DESIGN", label: "Projekt Wykonawczy (PW)", color: "bg-purple-100 text-purple-700" },
  { value: "TENDER",           label: "Przetarg",                color: "bg-cyan-100 text-cyan-700" },
  { value: "CONSTRUCTION",     label: "Realizacja / Nadzór",     color: "bg-green-100 text-green-800" },
  { value: "ON_HOLD",          label: "Wstrzymany",              color: "bg-yellow-100 text-yellow-800" },
  { value: "CLOSED_COMPLETED", label: "Zamknięty — Zrealizowany",color: "bg-emerald-100 text-emerald-800" },
  { value: "CLOSED_RESIGNED",  label: "Zamknięty — Rezygnacja",  color: "bg-red-100 text-red-700" },
];

const PHASE_OPTIONS = [
  { value: "",                         label: "Nie określono" },
  { value: "CONCEPT",                  label: "Koncepcja" },
  { value: "BUILDING_PERMIT_DESIGN",   label: "Projekt budowlany (PB)" },
  { value: "EXECUTIVE_DESIGN",         label: "Projekt wykonawczy (PW)" },
  { value: "AUTHOR_SUPERVISION",       label: "Nadzór autorski" },
];

// Fix 2: 11-statusowy cykl zadania PMO
const TICKET_STATUS_COLOR: Record<string, string> = {
  BACKLOG:             "bg-gray-100 text-gray-600",
  PLANNED:             "bg-slate-100 text-slate-600",
  IN_PROGRESS:         "bg-blue-100 text-blue-700",
  BLOCKED:             "bg-red-100 text-red-700",
  INTERNAL_REVIEW:     "bg-purple-100 text-purple-700",
  INTERNAL_REVISIONS:  "bg-orange-100 text-orange-700",
  CLIENT_REVIEW:       "bg-amber-100 text-amber-700",
  CLIENT_REVISIONS:    "bg-rose-100 text-rose-700",
  APPROVED:            "bg-green-100 text-green-700",
  ARCHIVED:            "bg-emerald-100 text-emerald-700",
  CANCELLED:           "bg-gray-200 text-gray-500",
};

const TICKET_STATUS_LABEL: Record<string, string> = {
  BACKLOG:             "Backlog",
  PLANNED:             "Planowane",
  IN_PROGRESS:         "W Realizacji",
  BLOCKED:             "Zablokowane",
  INTERNAL_REVIEW:     "Przegląd",
  INTERNAL_REVISIONS:  "Poprawki",
  CLIENT_REVIEW:       "Ak. Inwestora",
  CLIENT_REVISIONS:    "Pop. Inwestora",
  APPROVED:            "Zatwierdzone",
  ARCHIVED:            "Zarchiwizowane",
  CANCELLED:           "Anulowane",
};

const PRIORITY_COLOR: Record<string, string> = {
  LOW: "text-gray-400", NORMAL: "text-blue-500", HIGH: "text-orange-500", CRITICAL: "text-red-600",
};
const PRIORITY_LABEL: Record<string, string> = {
  LOW: "↓ Niski", NORMAL: "→ Normalny", HIGH: "↑ Wysoki", CRITICAL: "↑↑ Krytyczny",
};

type User = { id: string; fullName: string; systemRole: string };
type Sprint = { id: string; name: string; startDate: string; endDate: string };
type Ticket = {
  id: string; title: string; description?: string | null; status: string; priority: string; deadline: string | null; estimatedHours: number | null;
  // sprintId musi dojechać do panelu bocznego — bez niego każdy zapis odpinał
  // zadanie od etapu.
  sprintId?: string | null;
  assignees: { user: { id: string; fullName: string } }[];
};
type Note = { id: string; content: string; createdAt: string; author: { fullName: string } };
type Project = {
  id: string; name: string; status: string; currentPhase: string | null;
  leadArchitectId: string | null;
  leadArchitect: { id: string; fullName: string } | null;
  contractValuePln: number | null;
  hoursBudgetLimit: number | null; startDate: string | null; deadline: string | null;
  cloudDriveLink: string | null;
  coordinator: { id: string; fullName: string };
  company: { id: string; name: string } | null;
  lead: { id: string; title: string } | null;
  sprints: Sprint[];
  projectSprints: ProjectStage[];
  phaseBudgets: ProjectPhase[];
  tickets: Ticket[];
  notes: Note[];
};

function toNum(v: number | null): number {
  return v ?? 0;
}

function EditableField({ label, value, onSave, type = "text", placeholder = "" }: {
  label: string; value: string; onSave: (v: string) => void; type?: string; placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (editing) {
    return (
      <div>
        <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">{label}</p>
        <input
          type={type}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          autoFocus
          className="w-full text-sm border-b-2 border-blue-500 outline-none py-0.5 bg-transparent text-gray-800 dark:text-slate-100"
          onBlur={() => { setEditing(false); if (draft !== value) onSave(draft); }}
          onKeyDown={(e) => { if (e.key === "Enter") { setEditing(false); if (draft !== value) onSave(draft); } if (e.key === "Escape") { setEditing(false); setDraft(value); } }}
        />
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">{label}</p>
      <p
        className="text-sm text-gray-800 dark:text-slate-200 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 hover:underline decoration-dashed transition"
        onClick={() => { setDraft(value); setEditing(true); }}
        title="Kliknij aby edytować"
      >
        {value || <span className="text-gray-400 dark:text-slate-500 italic">{placeholder || "Kliknij aby edytować"}</span>}
      </p>
    </div>
  );
}

type KPI = {
  timeVariancePct: number | null;
  deadlineDelta: number | null;  // negative = ahead, positive = delayed
  realLaborCost: number | null;
  marginPct: number | null;
  loggedHours: number;
};

export default function ProjectDetailClient({
  project, users, loggedHours, canEdit, canReassign, currentUserId, kpi, isFinance,
}: {
  project: Project; users: User[]; loggedHours: number; canEdit: boolean;
  /** Zmiana Koordynatora / Architekta Prowadzącego — zastrzeżona dla KP i wyżej. */
  canReassign?: boolean;
  currentUserId: string; kpi?: KPI; isFinance?: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState(project);
  const [ticketSlideOver, setTicketSlideOver] = useState<{ open: boolean; ticket: Ticket | null }>({ open: false, ticket: null });
  const [activeTab, setActiveTab] = useState<"tasks" | "finance">("tasks");

  const showFinanceTab = isFinance || canEdit; // BOARD_OWNER, COO, PROJECT_COORDINATOR

  const budgetPct = data.hoursBudgetLimit
    ? Math.min(100, (loggedHours / data.hoursBudgetLimit) * 100)
    : null;

  /**
   * Zapis pola projektu z optymistycznym podglądem.
   * Wcześniej odpowiedź nie była w ogóle sprawdzana: 403/422 przechodziło w ciszy,
   * a `router.refresh()` cofał wartość bez żadnego komunikatu.
   */
  async function patch(body: Record<string, unknown>, rollback?: Partial<Project>) {
    const res = await fetch(`/api/projects/${data.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      if (rollback) setData((prev) => ({ ...prev, ...rollback }));
      toast.error(await readApiError(res, "Nie udało się zapisać zmiany."));
      return;
    }
    router.refresh();
  }

  function updateLocal(fields: Partial<Project>) {
    setData((prev) => ({ ...prev, ...fields }));
  }

  /** Optymistyczna zmiana + zapis z automatycznym cofnięciem przy błędzie. */
  function save(fields: Partial<Project>, body?: Record<string, unknown>) {
    const rollback = Object.fromEntries(
      Object.keys(fields).map((k) => [k, data[k as keyof Project]])
    ) as Partial<Project>;
    updateLocal(fields);
    patch(body ?? (fields as Record<string, unknown>), rollback);
  }

  const status = STATUS_OPTIONS.find((s) => s.value === data.status) ?? STATUS_OPTIONS[0];

  return (
    <div className="flex h-full">
      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-8">

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{data.id}</span>
            {data.lead && (
              <span className="text-xs text-gray-400">· z leada: <span className="font-mono">{data.lead.id}</span></span>
            )}
          </div>

          {/* Editable title */}
          {canEdit ? (
            <EditableField
              label=""
              value={data.name}
              onSave={(v) => save({ name: v })}
              placeholder="Nazwa projektu"
            />
          ) : (
            <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">{data.name}</h1>
          )}
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">{data.coordinator.fullName} · {data.company?.name ?? "Brak klienta"}</p>
        </div>

        {/* ── KPI strip ─────────────────────────────────────────────────────── */}
        {kpi && (
          <div className="grid grid-cols-3 gap-3 mb-2">
            {/* Time Variance */}
            {kpi.timeVariancePct !== null && (
              <div className="ip-surface p-4">
                <p className="ip-label mb-2">{TIME.timeVariance}</p>
                <p
                  className="text-2xl font-light"
                  style={{
                    color: kpi.timeVariancePct < 80 ? "var(--s-done-fg)" :
                           kpi.timeVariancePct <= 100 ? "var(--s-verify-fg)" : "var(--s-blocked-fg)",
                  }}
                >
                  {kpi.timeVariancePct.toFixed(0)}%
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
                  {kpi.loggedHours.toFixed(1)} / {data.hoursBudgetLimit} h
                </p>
                <div className="w-full rounded-full h-1 mt-2" style={{ background: "var(--border)" }}>
                  <div
                    className="h-1 rounded-full"
                    style={{
                      width: `${Math.min(100, kpi.timeVariancePct)}%`,
                      background: kpi.timeVariancePct < 80 ? "var(--s-done-fg)" :
                                  kpi.timeVariancePct <= 100 ? "var(--s-verify-fg)" : "var(--s-blocked-fg)",
                    }}
                  />
                </div>
              </div>
            )}

            {/* Schedule Performance */}
            {kpi.deadlineDelta !== null && (
              <div className="ip-surface p-4">
                <p className="ip-label mb-2">{TIME.schedulePerf}</p>
                <p
                  className="text-2xl font-light"
                  style={{ color: kpi.deadlineDelta <= 0 ? "var(--s-done-fg)" : "var(--s-blocked-fg)" }}
                >
                  {kpi.deadlineDelta <= 0
                    ? `${Math.abs(kpi.deadlineDelta)} dni przed`
                    : `${kpi.deadlineDelta} dni opóźnienia`}
                </p>
                <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
                  Deadline: {data.deadline ? new Date(data.deadline).toLocaleDateString("pl-PL") : "—"}
                </p>
              </div>
            )}

            {/* Profit Margin — tylko dla ról finansowych */}
            {isFinance && kpi.marginPct !== null && (
              <div className="ip-surface p-4">
                <p className="ip-label mb-2">Marża projektu</p>
                <p
                  className="text-2xl font-light"
                  style={{
                    color: kpi.marginPct > 20 ? "var(--s-done-fg)" :
                           kpi.marginPct >= 0 ? "var(--s-verify-fg)" : "var(--s-blocked-fg)",
                  }}
                >
                  {kpi.marginPct.toFixed(1)}%
                </p>
                {kpi.realLaborCost !== null && (
                  <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
                    Koszt pracy: {kpi.realLaborCost.toLocaleString("pl-PL")} PLN
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab switcher */}
        {showFinanceTab && (
          <div className="flex gap-1 mb-5" style={{ borderBottom: "1px solid var(--border)" }}>
            {[
              { id: "tasks",   label: `Zadania (${data.tickets.length})` },
              { id: "finance", label: "Finanse" },
            ].map((tab) => (
              <button key={tab.id}
                onClick={() => setActiveTab(tab.id as "tasks" | "finance")}
                className="px-4 py-2 text-sm font-medium transition-colors"
                style={{
                  color: activeTab === tab.id ? "var(--accent)" : "var(--text-3)",
                  borderBottom: activeTab === tab.id ? "2px solid var(--accent)" : "2px solid transparent",
                  marginBottom: -1,
                }}>
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Etapy + fazy — widoczne na karcie projektu */}
        {activeTab === "tasks" && (
          <ProjectStagesPanel
            projectId={data.id}
            stages={data.projectSprints ?? []}
            phases={data.phaseBudgets ?? []}
            currentPhase={data.currentPhase}
            canEdit={canEdit}
          />
        )}

        {/* Tickets tab */}
        {activeTab === "tasks" && <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-gray-800 dark:text-slate-200">
              Zadania <span className="text-gray-400 dark:text-slate-500 font-normal text-sm">({data.tickets.length})</span>
            </h2>
            {canEdit && (
              <button
                onClick={() => setTicketSlideOver({ open: true, ticket: null })}
                className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-700 transition"
              >
                + Nowe zadanie
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
            {data.tickets.length === 0 ? (
              <div className="py-12 text-center text-gray-400 dark:text-slate-500 text-sm">
                Brak zadań — kliknij &quot;Nowe zadanie&quot; aby dodać pierwsze
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-700/50">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-32">ID</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400">Tytuł</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-28">Status</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-24">Priorytet</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-28">Termin</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-28">Przypisani</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-gray-500 dark:text-slate-400 w-16">Godz.</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tickets.map((ticket) => (
                    <tr key={ticket.id}
                      className="border-b border-gray-50 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/50 cursor-pointer transition"
                      onClick={() => setTicketSlideOver({ open: true, ticket })}>
                      <td className="px-4 py-3 font-mono text-xs text-gray-400 dark:text-slate-500">{ticket.id}</td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-slate-100">{ticket.title}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TICKET_STATUS_COLOR[ticket.status]}`}>
                          {TICKET_STATUS_LABEL[ticket.status]}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-xs font-semibold ${PRIORITY_COLOR[ticket.priority]}`}>
                        {PRIORITY_LABEL[ticket.priority]}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 dark:text-slate-400">
                        {ticket.deadline ? new Date(ticket.deadline).toLocaleDateString("pl-PL") : "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-slate-300">
                        {ticket.assignees.map((a) => a.user.fullName.split(" ")[0]).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 dark:text-slate-400">
                        {ticket.estimatedHours ? `${ticket.estimatedHours}h` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>}

        {/* Finance tab */}
        {activeTab === "finance" && showFinanceTab && (
          <ProjectFinancePanel projectId={data.id} canEdit={canEdit} />
        )}

        {/* Notes / Comments — visible on tasks tab */}
        {activeTab === "tasks" && (
          <NoteForm
            relatedProjectId={data.id}
            existingNotes={data.notes}
          />
        )}
      </div>

      {/* Right sidebar — project metadata */}
      <aside className="w-72 border-l border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-y-auto p-6 space-y-5 shrink-0">
        <h3 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Szczegóły projektu</h3>

        {/* Status */}
        <div>
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-1.5">Status</p>
          {canEdit ? (
            <select value={data.status}
              onChange={(e) => save({ status: e.target.value })}
              className={`text-xs px-2 py-1 rounded-full font-medium border-0 cursor-pointer ${status.color}`}>
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          ) : (
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${status.color}`}>{status.label}</span>
          )}
        </div>

        {/* Phase */}
        <div>
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-1.5">Faza</p>
          {canEdit ? (
            <select value={data.currentPhase ?? ""}
              onChange={(e) => save({ currentPhase: e.target.value || null })}
              className="w-full text-sm border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-2 py-1.5 text-gray-700">
              {PHASE_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          ) : (
            <p className="text-sm text-gray-700 dark:text-slate-200">
              {PHASE_OPTIONS.find((p) => p.value === data.currentPhase)?.label ?? "Nie określono"}
            </p>
          )}
        </div>

        {/* PM */}
        <div>
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Kierownik projektu</p>
          <p className="text-sm text-gray-800 dark:text-slate-200">{data.coordinator.fullName}</p>
        </div>

        {/* Architekt prowadzący — ma pełne prawa edycji tego projektu */}
        <div>
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-1.5">Architekt prowadzący</p>
          {canReassign ? (
            <select
              value={data.leadArchitectId ?? ""}
              onChange={(e) => {
                const id = e.target.value || null;
                const user = users.find((u) => u.id === id);
                save(
                  { leadArchitectId: id, leadArchitect: user ? { id: user.id, fullName: user.fullName } : null },
                  { leadArchitectId: id },
                );
              }}
              className="w-full text-sm border border-gray-200 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 rounded-lg px-2 py-1.5 text-gray-700"
            >
              <option value="">Nie przypisano</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </select>
          ) : (
            <p className="text-sm text-gray-800 dark:text-slate-200">{data.leadArchitect?.fullName ?? "—"}</p>
          )}
        </div>

        {/* Company */}
        <div>
          <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Klient</p>
          <p className="text-sm text-gray-800 dark:text-slate-200">{data.company?.name ?? "—"}</p>
        </div>

        <div className="border-t border-gray-100 dark:border-slate-700 pt-4 space-y-4">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Harmonogram</h3>
          {canEdit ? (
            <>
              <EditableField label="Data rozpoczęcia" value={data.startDate ? data.startDate.split("T")[0] : ""} type="date"
                onSave={(v) => save({ startDate: v || null })} />
              <EditableField label="Deadline" value={data.deadline ? data.deadline.split("T")[0] : ""} type="date"
                onSave={(v) => save({ deadline: v || null })} />
            </>
          ) : (
            <>
              <div><p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Data rozpoczęcia</p><p className="text-sm text-gray-800 dark:text-slate-200">{data.startDate ? new Date(data.startDate).toLocaleDateString("pl-PL") : "—"}</p></div>
              <div><p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Deadline</p><p className="text-sm text-gray-800 dark:text-slate-200">{data.deadline ? new Date(data.deadline).toLocaleDateString("pl-PL") : "—"}</p></div>
            </>
          )}
        </div>

        <div className="border-t border-gray-100 dark:border-slate-700 pt-4 space-y-4">
          <h3 className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Finanse</h3>
          {canEdit ? (
            <>
              <EditableField label="Wartość kontraktu (PLN)" value={toNum(data.contractValuePln) ? String(toNum(data.contractValuePln)) : ""} type="number" placeholder="np. 150000"
                onSave={(v) => save({ contractValuePln: v ? parseFloat(v) : null })} />
              <EditableField label="Limit godzin (h)" value={data.hoursBudgetLimit ? String(data.hoursBudgetLimit) : ""} type="number" placeholder="np. 400"
                onSave={(v) => save({ hoursBudgetLimit: v ? parseInt(v) : null })} />
            </>
          ) : (
            <>
              <div><p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Wartość kontraktu</p><p className="text-sm text-gray-800 dark:text-slate-200">{toNum(data.contractValuePln) ? `${toNum(data.contractValuePln).toLocaleString("pl-PL")} PLN` : "—"}</p></div>
              <div><p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Limit godzin</p><p className="text-sm text-gray-800 dark:text-slate-200">{data.hoursBudgetLimit ? `${data.hoursBudgetLimit} h` : "—"}</p></div>
            </>
          )}

          {budgetPct !== null && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-400 dark:text-slate-500">{TIME.burnRate}</span>
                <span className={budgetPct >= 80 ? "text-red-600 dark:text-red-400 font-semibold" : "text-gray-500 dark:text-slate-400"}>
                  {loggedHours.toFixed(1)} / {data.hoursBudgetLimit} h
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-1.5">
                <div className={`h-1.5 rounded-full ${budgetPct >= 80 ? "bg-red-500" : "bg-blue-500"}`} style={{ width: `${budgetPct}%` }} />
              </div>
              {budgetPct >= 80 && <p className="text-xs text-red-500 dark:text-red-400 mt-1">⚠ Przekroczono 80% budżetu</p>}
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 dark:border-slate-700 pt-4">
          {canEdit ? (
            <EditableField label="Link do folderu w chmurze" value={data.cloudDriveLink ?? ""} placeholder="https://drive.google.com/..."
              onSave={(v) => save({ cloudDriveLink: v || null })} />
          ) : data.cloudDriveLink ? (
            <div>
              <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">Folder w chmurze</p>
              <a href={data.cloudDriveLink} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                ☁ Otwórz folder
              </a>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Ticket Slide-Over */}
      <TicketSlideOver
        open={ticketSlideOver.open}
        ticket={ticketSlideOver.ticket}
        projectId={data.id}
        sprints={data.sprints}
        users={users}
        allTickets={data.tickets}
        currentUserId={currentUserId}
        canEdit={canEdit}
        onClose={() => { setTicketSlideOver({ open: false, ticket: null }); router.refresh(); }}
      />
    </div>
  );
}
