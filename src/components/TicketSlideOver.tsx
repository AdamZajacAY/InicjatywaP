"use client";

import { useState, useEffect } from "react";
import FormError from "@/components/FormError";
import { readApiError } from "@/lib/apiError";
import { TICKET_STATUS_SHORT } from "@/constants/dictionary";

// Fix 4: STATUS_OPTIONS and STATUS_COLOR updated to 11-status PMO cycle
// Uses TICKET_STATUS_SHORT labels from dictionary for consistency
const STATUS_OPTIONS = Object.entries(TICKET_STATUS_SHORT).map(([value, label]) => ({ value, label }));

const PRIORITY_OPTIONS = [
  { value: "LOW",      label: "↓ Niski",       color: "text-gray-500" },
  { value: "NORMAL",   label: "→ Normalny",    color: "text-blue-600" },
  { value: "HIGH",     label: "↑ Wysoki",      color: "text-orange-500" },
  { value: "CRITICAL", label: "↑↑ Krytyczny",  color: "text-red-600" },
];

const STATUS_COLOR: Record<string, string> = {
  BACKLOG:             "bg-gray-100 text-gray-600",
  PLANNED:             "bg-gray-100 text-gray-600",
  IN_PROGRESS:         "bg-blue-100 text-blue-700",
  BLOCKED:             "bg-red-100 text-red-700",
  INTERNAL_REVIEW:     "bg-purple-100 text-purple-700",
  INTERNAL_REVISIONS:  "bg-orange-100 text-orange-700",
  CLIENT_REVIEW:       "bg-orange-100 text-orange-700",
  CLIENT_REVISIONS:    "bg-red-100 text-red-600",
  APPROVED:            "bg-green-100 text-green-700",
  ARCHIVED:            "bg-green-50 text-green-600",
  CANCELLED:           "bg-gray-200 text-gray-500",
};

type User = { id: string; fullName: string; systemRole: string };
type Sprint = { id: string; name: string; weekNumber?: number; status?: string; isActive?: boolean; startDate?: string };
type Ticket = {
  id: string; title: string; description?: string | null; status: string; priority: string;
  deadline: string | null; estimatedHours: number | null;
  sprintId?: string | null;
  blockedBy?: { blockingTicketId: string }[];
  assignees: { user: { id: string; fullName: string } }[];
};

type Props = {
  open: boolean;
  ticket: Ticket | null;
  projectId: string;
  sprints: Sprint[];
  users: User[];
  allTickets: Ticket[];
  currentUserId: string;
  canEdit: boolean;
  onClose: () => void;
};

export default function TicketSlideOver({
  open, ticket, projectId, sprints, users, allTickets, currentUserId, canEdit, onClose,
}: Props) {
  const isNew = !ticket;

  const [form, setForm] = useState({
    title: "",
    description: "",
    status: "BACKLOG",
    priority: "NORMAL",
    estimatedHours: "",
    deadline: "",
    sprintId: "",
    assigneeIds: [] as string[],
    blockedByIds: [] as string[],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Populate form when editing existing ticket
  useEffect(() => {
    if (ticket) {
      setForm({
        title: ticket.title,
        description: ticket.description ?? "",
        status: ticket.status,
        priority: ticket.priority,
        estimatedHours: ticket.estimatedHours ? String(ticket.estimatedHours) : "",
        deadline: ticket.deadline ? ticket.deadline.split("T")[0] : "",
        // Zerowanie tych pól przy otwarciu edycji kasowało powiązania zadania —
        // etap i zależności znikały po każdym zapisie.
        sprintId: ticket.sprintId ?? "",
        assigneeIds: ticket.assignees.map((a) => a.user.id),
        blockedByIds: ticket.blockedBy?.map((b) => b.blockingTicketId) ?? [],
      });
    } else {
      setForm({ title: "", description: "", status: "BACKLOG", priority: "NORMAL", estimatedHours: "", deadline: "", sprintId: "", assigneeIds: [], blockedByIds: [] });
    }
    setError("");
  }, [ticket, open]);

  function set(field: string, value: unknown) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleAssignee(userId: string) {
    setForm((prev) => ({
      ...prev,
      assigneeIds: prev.assigneeIds.includes(userId)
        ? prev.assigneeIds.filter((id) => id !== userId)
        : [...prev.assigneeIds, userId],
    }));
  }

  function toggleBlocked(ticketId: string) {
    setForm((prev) => ({
      ...prev,
      blockedByIds: prev.blockedByIds.includes(ticketId)
        ? prev.blockedByIds.filter((id) => id !== ticketId)
        : [...prev.blockedByIds, ticketId],
    }));
  }

  async function handleSave() {
    if (!form.title.trim()) {
      setError("Tytuł zadania jest wymagany. Podaj krótką, konkretną nazwę pracy do wykonania.");
      return;
    }
    setSaving(true);
    setError("");

    if (isNew) {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description || undefined,
          projectId,
          sprintId: form.sprintId || undefined,
          status: form.status,
          priority: form.priority,
          estimatedHours: form.estimatedHours ? parseFloat(form.estimatedHours) : undefined,
          deadline: form.deadline || undefined,
          assigneeIds: form.assigneeIds,
        }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Nie udało się zapisać zadania."));
        setSaving(false);
        return;
      }
    } else {
      const res = await fetch(`/api/tickets/${ticket!.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description || null,
          status: form.status,
          priority: form.priority,
          estimatedHours: form.estimatedHours ? parseFloat(form.estimatedHours) : null,
          deadline: form.deadline || null,
          sprintId: form.sprintId || null,
          // Bez tych dwóch pól zmiany przypisań i zależności były po cichu gubione.
          assigneeIds: form.assigneeIds,
          blockedByIds: form.blockedByIds,
        }),
      });
      if (!res.ok) {
        setError(await readApiError(res, "Nie udało się zaktualizować zadania."));
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    onClose();
  }

  if (!open) return null;

  // Fix 4: safe fallback — legacy tickets may have old status values not in OPTIONS
  const currentStatus = STATUS_OPTIONS.find((s) => s.value === form.status) ?? STATUS_OPTIONS[0];
  const currentPriority = PRIORITY_OPTIONS.find((p) => p.value === form.priority) ?? PRIORITY_OPTIONS[1];

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-[560px] bg-white shadow-2xl z-50 flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            {!isNew && <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{ticket!.id}</span>}
            <span className="text-sm font-semibold text-gray-700">{isNew ? "Nowe zadanie" : "Edytuj zadanie"}</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-light transition">✕</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">

          {/* Title */}
          <div className="px-6 pt-5 pb-3">
            {canEdit ? (
              <textarea
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Tytuł zadania..."
                rows={2}
                className="w-full text-lg font-semibold text-gray-900 placeholder-gray-300 resize-none outline-none border-b-2 border-transparent focus:border-blue-500 transition pb-1"
              />
            ) : (
              <h2 className="text-lg font-semibold text-gray-900">{form.title}</h2>
            )}
          </div>

          {/* Status + Priority pills */}
          <div className="px-6 pb-4 flex gap-2 flex-wrap">
            {canEdit ? (
              <>
                <select value={form.status} onChange={(e) => set("status", e.target.value)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium cursor-pointer border-0 ${STATUS_COLOR[form.status]}`}>
                  {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                <select value={form.priority} onChange={(e) => set("priority", e.target.value)}
                  className={`text-xs px-3 py-1.5 rounded-full font-medium cursor-pointer border border-gray-200 bg-white ${currentPriority.color}`}>
                  {PRIORITY_OPTIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </>
            ) : (
              <>
                <span className={`text-xs px-3 py-1.5 rounded-full font-medium ${STATUS_COLOR[form.status]}`}>{currentStatus.label}</span>
                <span className={`text-xs px-3 py-1.5 rounded-full font-medium border border-gray-200 ${currentPriority.color}`}>{currentPriority.label}</span>
              </>
            )}
          </div>

          <div className="px-6 space-y-5 pb-6">

            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">Opis</label>
              <textarea
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Opisz zadanie..."
                rows={3}
                disabled={!canEdit}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:bg-gray-50"
              />
            </div>

            {/* Hours + Deadline */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Szacowane godziny</label>
                <input
                  type="number" step="0.5" min="0" value={form.estimatedHours}
                  onChange={(e) => set("estimatedHours", e.target.value)}
                  placeholder="np. 8"
                  disabled={!canEdit}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Deadline</label>
                <input
                  type="date" value={form.deadline}
                  onChange={(e) => set("deadline", e.target.value)}
                  disabled={!canEdit}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
                />
              </div>
            </div>

            {/* Sprint — globalne cykle 2026 */}
            {sprints.length > 0 && (
              <div>
                <label className="ip-label block mb-1.5">Cykl (Sprint)</label>
                <select
                  value={form.sprintId}
                  onChange={(e) => set("sprintId", e.target.value)}
                  disabled={!canEdit}
                  className="ip-input disabled:opacity-50"
                  style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem" }}
                >
                  <option value="">Bez przypisania do sprintu</option>
                  {/* Aktualny sprint na górze */}
                  {sprints.filter((s) => s.status === "ACTIVE" || s.isActive).map((s) => (
                    <option key={s.id} value={s.id}>▶ {s.name} (aktualny)</option>
                  ))}
                  {/* Pozostałe */}
                  {sprints.filter((s) => s.status !== "ACTIVE" && !s.isActive).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Assignees */}
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-2">
                Przypisani ({form.assigneeIds.length})
              </label>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {users.map((user) => {
                  const selected = form.assigneeIds.includes(user.id);
                  return (
                    <label key={user.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition ${selected ? "bg-blue-50 border border-blue-200" : "hover:bg-gray-50 border border-transparent"}`}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => canEdit && toggleAssignee(user.id)}
                        disabled={!canEdit}
                        className="accent-blue-600"
                      />
                      <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600 shrink-0">
                        {user.fullName.charAt(0)}
                      </div>
                      <span className="text-sm text-gray-700">{user.fullName}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Blocked by */}
            {allTickets.filter((t) => t.id !== ticket?.id).length > 0 && (
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-2">
                  Zablokowany przez ({form.blockedByIds.length})
                </label>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {allTickets.filter((t) => t.id !== ticket?.id).map((t) => {
                    const selected = form.blockedByIds.includes(t.id);
                    return (
                      <label key={t.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition text-sm ${selected ? "bg-red-50 border border-red-200" : "hover:bg-gray-50 border border-transparent"}`}>
                        <input type="checkbox" checked={selected} onChange={() => canEdit && toggleBlocked(t.id)}
                          disabled={!canEdit} className="accent-red-500" />
                        <span className="font-mono text-xs text-gray-400">{t.id}</span>
                        <span className="text-gray-700 truncate">{t.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <FormError message={error} />
          </div>
        </div>

        {/* Footer */}
        {canEdit && (
          <div className="px-6 py-4 border-t border-gray-200 flex gap-3">
            <button onClick={onClose}
              className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm hover:bg-gray-50 transition">
              Anuluj
            </button>
            <button onClick={handleSave} disabled={saving}
              className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition">
              {saving ? "Zapisuję..." : isNew ? "Utwórz zadanie" : "Zapisz zmiany"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
