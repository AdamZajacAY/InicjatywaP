"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  DragOverlay,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { toast } from "sonner";
import type { SystemRole } from "@/lib/types";
import {
  TICKET_STATUS_SHORT, TICKET_STATUS_VAR as STATUS_VAR,
  TICKET_PRIORITY_LABEL, PRIORITY_BORDER_COLOR as PRIORITY_BORDER,
} from "@/constants/dictionary";

const COLUMNS = [
  { status: "BACKLOG",        var: "--s-todo",    varFg: "--s-todo-fg" },
  { status: "IN_PROGRESS", var: "--s-inprog",  varFg: "--s-inprog-fg" },
  { status: "INTERNAL_REVIEW",      var: "--s-review",  varFg: "--s-review-fg" },
  { status: "CLIENT_REVIEW",      var: "--s-verify",  varFg: "--s-verify-fg" },
  { status: "BLOCKED",     var: "--s-blocked", varFg: "--s-blocked-fg" },
  { status: "APPROVED",        var: "--s-done",    varFg: "--s-done-fg" },
];

const PRIORITY_DOT: Record<string, string> = {
  LOW:      "var(--text-3)",
  NORMAL:   "var(--s-inprog-fg)",
  HIGH:     "var(--s-verify-fg)",
  CRITICAL: "var(--s-blocked-fg)",
};

type Ticket = {
  id: string;
  title: string;
  status: string;
  priority: string;
  deadline: Date | string | null;
  assignees: { user: { id: string; fullName: string } }[];
  project: { id: string; name: string };
};

// ── Draggable ticket card ─────────────────────────────────────────────────────

function TicketCard({ ticket, isDragging = false }: { ticket: Ticket; isDragging?: boolean }) {
  const router = useRouter();
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: ticket.id });

  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;
  const isOverdue = ticket.deadline && new Date(ticket.deadline) < new Date();
  const pDot = PRIORITY_DOT[ticket.priority] ?? PRIORITY_DOT.NORMAL;
  const pLabel = TICKET_PRIORITY_LABEL[ticket.priority] ?? ticket.priority;
  const borderColor = PRIORITY_BORDER[ticket.priority] ?? "var(--border)";

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, borderLeft: `3px solid ${borderColor}`, opacity: isDragging ? 0.4 : 1 }}
      className="rounded-md p-3 cursor-grab active:cursor-grabbing select-none"
      {...listeners}
      {...attributes}
      aria-label={`Zadanie: ${ticket.title}, Priorytet: ${pLabel}`}
      onClick={() => router.push(`/tickets/${ticket.id}`)}
      onKeyDown={(e) => { if (e.key === "Enter") router.push(`/tickets/${ticket.id}`); }}
      role="button"
      tabIndex={0}
    >
      <p className="text-xs font-mono mb-1" style={{ color: "var(--text-3)" }}>{ticket.id}</p>
      <p className="text-sm font-medium leading-snug line-clamp-2 mb-2.5" style={{ color: "var(--text-1)" }}>
        {ticket.title}
      </p>
      <p className="text-xs truncate mb-2" style={{ color: "var(--text-3)" }}>{ticket.project.name}</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: pDot }} />
          <span className="text-xs" style={{ color: "var(--text-3)" }}>{pLabel}</span>
        </div>
        {ticket.deadline && (
          <span className="text-xs font-medium" style={{ color: isOverdue ? "var(--s-blocked-fg)" : "var(--text-3)" }}>
            {isOverdue ? "⚠ " : ""}{new Date(ticket.deadline).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
          </span>
        )}
      </div>
      {ticket.assignees.length > 0 && (
        <div className="flex items-center gap-1 mt-2 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
          {ticket.assignees.slice(0, 3).map((a) => (
            <span key={a.user.id} title={a.user.fullName}
              className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-medium"
              style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
              {a.user.fullName.charAt(0)}
            </span>
          ))}
          {ticket.assignees.length > 3 && (
            <span className="text-xs" style={{ color: "var(--text-3)" }}>+{ticket.assignees.length - 3}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ── Droppable column ──────────────────────────────────────────────────────────

function Column({ col, tickets, isOver, userRole }: {
  col: typeof COLUMNS[number];
  tickets: Ticket[];
  isOver: boolean;
  userRole: SystemRole;
}) {
  const { setNodeRef } = useDroppable({ id: col.status });

  return (
    <div className="flex-shrink-0 w-60" role="region" aria-label={`Kolumna: ${TICKET_STATUS_SHORT[col.status]}`}>
      <div className="flex items-center justify-between mb-2 px-1">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: `var(${col.varFg})` }} />
          <span className="text-xs font-medium" style={{ color: "var(--text-2)" }}>
            {TICKET_STATUS_SHORT[col.status] ?? col.status}
          </span>
        </div>
        <span className="text-xs" style={{ color: "var(--text-3)" }}>{tickets.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className="rounded-lg p-2 space-y-2 min-h-24 transition-all"
        style={{
          background: `var(${col.var})`,
          outline: isOver ? `2px solid var(${col.varFg})` : "none",
        }}
        aria-dropeffect="move"
      >
        {tickets.map((ticket) => (
          <div key={ticket.id} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "6px" }}>
            <TicketCard ticket={ticket} />
          </div>
        ))}
        {tickets.length === 0 && (
          <p className="text-xs text-center py-6" style={{ color: "var(--text-3)", opacity: 0.4 }}>—</p>
        )}
      </div>
    </div>
  );
}

// ── Main KanbanBoard ──────────────────────────────────────────────────────────

export default function KanbanBoard({ tickets: initial, userRole }: { tickets: Ticket[]; userRole: SystemRole }) {
  const router = useRouter();
  const [tickets, setTickets] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);

  const canDrag = !["QUALITY_CONTROLLER", "BD_LEADER"].includes(userRole);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor) // pełna dostępność klawiaturowa
  );

  const visibleColumns = userRole === "QUALITY_CONTROLLER"
    ? COLUMNS.filter((c) => c.status === "CLIENT_REVIEW")
    : COLUMNS;

  const moveTicket = useCallback(async (ticketId: string, newStatus: string) => {
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket || ticket.status === newStatus) return;

    const prevStatus = ticket.status;
    setTickets((prev) => prev.map((t) => t.id === ticketId ? { ...t, status: newStatus } : t));

    const res = await fetch(`/api/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });

    if (!res.ok) {
      // Rollback optimistic update
      setTickets((prev) => prev.map((t) => t.id === ticketId ? { ...t, status: prevStatus } : t));
      const data = await res.json().catch(() => ({}));
      toast.error(data.error ?? "Nie udało się zmienić statusu zadania.");
    } else {
      toast.success(`Status zmieniony na: ${TICKET_STATUS_SHORT[newStatus]}`);
      router.refresh();
    }
  }, [tickets, router]);

  function handleDragStart({ active }: DragStartEvent) {
    setActiveId(active.id as string);
  }

  function handleDragOver({ over }: DragOverEvent) {
    setOverColumn(over ? String(over.id) : null);
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    setOverColumn(null);
    if (over && active.id !== over.id) {
      const newStatus = String(over.id);
      if (COLUMNS.some((c) => c.status === newStatus)) {
        moveTicket(String(active.id), newStatus);
      }
    }
  }

  const activeTicket = tickets.find((t) => t.id === activeId);

  return (
    <div>
      <DndContext
        sensors={canDrag ? sensors : []}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-3 overflow-x-auto pb-4" role="list">
          {visibleColumns.map((col) => (
            <Column
              key={col.status}
              col={col}
              tickets={tickets.filter((t) => t.status === col.status)}
              isOver={overColumn === col.status}
              userRole={userRole}
            />
          ))}
        </div>

        {/* Drag overlay — karta "unosząca się" podczas przeciągania */}
        <DragOverlay>
          {activeTicket && (
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "6px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", width: "224px", opacity: 0.95 }}>
              <TicketCard ticket={activeTicket} isDragging />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {canDrag && (
        <p className="text-xs mt-2" style={{ color: "var(--text-3)" }}>
          Przeciągnij kartę lub użyj klawiatury: <kbd style={{ background: "var(--surface-2)", padding: "0 4px", borderRadius: "3px" }}>Space</kbd> — chwyt,{" "}
          <kbd style={{ background: "var(--surface-2)", padding: "0 4px", borderRadius: "3px" }}>←→</kbd> — przesuń,{" "}
          <kbd style={{ background: "var(--surface-2)", padding: "0 4px", borderRadius: "3px" }}>Enter</kbd> — upuść,{" "}
          <kbd style={{ background: "var(--surface-2)", padding: "0 4px", borderRadius: "3px" }}>Esc</kbd> — anuluj
        </p>
      )}
    </div>
  );
}
