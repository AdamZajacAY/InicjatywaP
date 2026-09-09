"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import KanbanBoard from "@/components/KanbanBoard";
import type { SystemRole } from "@/lib/types";
import { TICKET_STATUS_SHORT, TICKET_STATUS_VAR as STATUS_VAR, TICKET_PRIORITY_LABEL, TASKS, ACTION } from "@/constants/dictionary";

const STATUS_LABEL = TICKET_STATUS_SHORT;

const PRIORITY_DOT: Record<string, string> = {
  LOW: "--text-3", NORMAL: "--s-inprog-fg", HIGH: "--s-verify-fg", CRITICAL: "--s-blocked-fg",
};
const PRIORITY_LABEL = TICKET_PRIORITY_LABEL;

type Ticket = {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline: Date | string | null;
  estimatedHours?: number | null;
  assignees: { user: { id: string; fullName: string } }[];
  project: { id: string; name: string };
};

type Props = {
  tickets: Ticket[];
  userRole: SystemRole;
};

type SortKey = "id" | "title" | "status" | "priority" | "deadline" | "project";

export default function TicketsView({ tickets, userRole }: Props) {
  const router = useRouter();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [sortKey, setSortKey] = useState<SortKey>("id");
  const [sortAsc, setSortAsc] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(true); }
  }

  const filtered = tickets.filter((t) => {
    if (filterStatus && t.status !== filterStatus) return false;
    if (filterPriority && t.priority !== filterPriority) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    let va: string | number = "", vb: string | number = "";
    if (sortKey === "id")       { va = a.id; vb = b.id; }
    if (sortKey === "title")    { va = a.title.toLowerCase(); vb = b.title.toLowerCase(); }
    if (sortKey === "status")   { va = a.status; vb = b.status; }
    if (sortKey === "priority") { va = a.priority; vb = b.priority; }
    if (sortKey === "project")  { va = a.project.name.toLowerCase(); vb = b.project.name.toLowerCase(); }
    if (sortKey === "deadline") {
      va = a.deadline ? new Date(a.deadline).getTime() : 0;
      vb = b.deadline ? new Date(b.deadline).getTime() : 0;
    }
    if (va < vb) return sortAsc ? -1 : 1;
    if (va > vb) return sortAsc ? 1 : -1;
    return 0;
  });

  function SortBtn({ k, label }: { k: SortKey; label: string }) {
    const active = sortKey === k;
    return (
      <button
        onClick={() => handleSort(k)}
        className="flex items-center gap-1 text-left"
        style={{ color: active ? "var(--text-1)" : "var(--text-3)" }}
      >
        <span>{label}</span>
        {active && <span className="text-xs">{sortAsc ? "↑" : "↓"}</span>}
      </button>
    );
  }

  return (
    <div>
      {/* Controls */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        {/* View toggle */}
        <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
          {(["kanban", "list"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className="px-3 py-1.5 text-xs font-medium transition-colors"
              style={view === v
                ? { background: "var(--accent)", color: "var(--accent-fg)" }
                : { background: "var(--surface)", color: "var(--text-3)" }
              }
            >
              {v === "kanban" ? "⊞ Kanban" : "☰ Lista"}
            </button>
          ))}
        </div>

        {/* Filters — only in list view */}
        {view === "list" && (
          <>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="ip-input text-xs"
              style={{ width: "auto", padding: "0.375rem 0.75rem" }}
            >
              <option value="">Wszystkie statusy</option>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="ip-input text-xs"
              style={{ width: "auto", padding: "0.375rem 0.75rem" }}
            >
              <option value="">Wszystkie priorytety</option>
              {Object.entries(PRIORITY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </>
        )}

        <p className="text-xs ml-auto" style={{ color: "var(--text-3)" }}>
          {view === "list" ? `${sorted.length} z ${tickets.length}` : `${tickets.length}`} zadań
        </p>
      </div>

      {/* Kanban view */}
      {view === "kanban" && (
        <KanbanBoard tickets={tickets} userRole={userRole} />
      )}

      {/* List view */}
      {view === "list" && (
        <div className="ip-surface overflow-hidden">
          {sorted.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm" style={{ color: "var(--text-3)" }}>Brak zadań pasujących do filtrów.</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                  <th className="text-left px-4 py-2.5 w-36">
                    <SortBtn k="id" label="ID" />
                  </th>
                  <th className="text-left px-4 py-2.5">
                    <SortBtn k="title" label="Tytuł" />
                  </th>
                  <th className="text-left px-4 py-2.5 w-28">
                    <SortBtn k="status" label="Status" />
                  </th>
                  <th className="text-left px-4 py-2.5 w-24">
                    <SortBtn k="priority" label="Priorytet" />
                  </th>
                  <th className="text-left px-4 py-2.5 w-36">
                    <SortBtn k="project" label="Projekt" />
                  </th>
                  <th className="text-left px-4 py-2.5 w-28">
                    <SortBtn k="deadline" label="Termin" />
                  </th>
                  <th className="text-left px-4 py-2.5 w-32">
                    <span className="ip-label">Przypisani</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((ticket) => {
                  const [bgVar, fgVar] = STATUS_VAR[ticket.status] ?? STATUS_VAR.BACKLOG;
                  const dotVar = PRIORITY_DOT[ticket.priority] ?? "--text-3";
                  const isOverdue = ticket.deadline && new Date(ticket.deadline) < new Date() && ticket.status !== "APPROVED";

                  return (
                    <tr
                      key={ticket.id}
                      onClick={() => router.push(`/tickets/${ticket.id}`)}
                      className="cursor-pointer transition-opacity hover:opacity-70"
                      style={{ borderBottom: "1px solid var(--border)" }}
                    >
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-3)" }}>
                        {ticket.id}
                      </td>
                      <td className="px-4 py-3 font-medium" style={{ color: "var(--text-1)" }}>
                        {ticket.title}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="text-xs px-2 py-0.5 rounded font-medium"
                          style={{ background: `var(${bgVar})`, color: `var(${fgVar})` }}
                        >
                          {STATUS_LABEL[ticket.status] ?? ticket.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: `var(${dotVar})` }} />
                          <span className="text-xs" style={{ color: "var(--text-2)" }}>
                            {PRIORITY_LABEL[ticket.priority] ?? ticket.priority}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "var(--text-3)" }}>
                        {ticket.project.name}
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: isOverdue ? "var(--s-blocked-fg)" : "var(--text-3)" }}>
                        {ticket.deadline
                          ? new Date(ticket.deadline).toLocaleDateString("pl-PL")
                          : "—"}
                        {isOverdue && " ⚠"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {ticket.assignees.slice(0, 3).map((a) => (
                            <span
                              key={a.user.id}
                              title={a.user.fullName}
                              className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium"
                              style={{ background: "var(--surface-2)", color: "var(--text-2)", border: "1px solid var(--border)" }}
                            >
                              {a.user.fullName.charAt(0)}
                            </span>
                          ))}
                          {ticket.assignees.length > 3 && (
                            <span className="text-xs" style={{ color: "var(--text-3)" }}>+{ticket.assignees.length - 3}</span>
                          )}
                          {ticket.assignees.length === 0 && (
                            <span className="text-xs" style={{ color: "var(--text-3)" }}>—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
