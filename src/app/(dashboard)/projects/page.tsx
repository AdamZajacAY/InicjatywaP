import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import type { SystemRole } from "@/lib/types";
import { PROJECT_PHASE_LABEL, PROJECT_STATUS_LABEL } from "@/constants/dictionary";
import { projectScopeWhere } from "@/lib/projectAccess";

// Style dla wszystkich 13 statusów cyklu PMO. Poprzednia mapa opisywała usunięte
// 5-wartościowe słownictwo (PLANNING/ACTIVE/…), więc plakietka statusu była pusta,
// a każdy wiersz dostawał kolor „planowania".
const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  INQUIRY:          { bg: "var(--s-todo)",    fg: "var(--s-todo-fg)" },
  PRICING:          { bg: "var(--s-todo)",    fg: "var(--s-todo-fg)" },
  NEGOTIATION:      { bg: "var(--s-verify)",  fg: "var(--s-verify-fg)" },
  CONTRACTED:       { bg: "var(--s-inprog)",  fg: "var(--s-inprog-fg)" },
  CONCEPT:          { bg: "var(--s-inprog)",  fg: "var(--s-inprog-fg)" },
  BUILDING_PERMIT:  { bg: "var(--s-review)",  fg: "var(--s-review-fg)" },
  AWAITING_PERMIT:  { bg: "var(--s-verify)",  fg: "var(--s-verify-fg)" },
  EXECUTIVE_DESIGN: { bg: "var(--s-review)",  fg: "var(--s-review-fg)" },
  TENDER:           { bg: "var(--s-verify)",  fg: "var(--s-verify-fg)" },
  CONSTRUCTION:     { bg: "var(--s-done)",    fg: "var(--s-done-fg)" },
  ON_HOLD:          { bg: "var(--s-stopped)", fg: "var(--s-stopped-fg)" },
  CLOSED_COMPLETED: { bg: "var(--s-done)",    fg: "var(--s-done-fg)" },
  CLOSED_RESIGNED:  { bg: "var(--s-blocked)", fg: "var(--s-blocked-fg)" },
};

export default async function ProjectsPage() {
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;
  // Architekt prowadzący i architekt z przypisanym zadaniem też widzą swój projekt
  const where = projectScopeWhere(role, session!.user.id);

  const projects = await prisma.project.findMany({
    where,
    include: {
      coordinator: { select: { fullName: true } },
      leadArchitect: { select: { fullName: true } },
      company: { select: { name: true } },
      phaseBudgets: { select: { phase: true }, orderBy: { createdAt: "asc" } },
      _count: { select: { tickets: true, sprints: true } },
    },
    orderBy: [{ status: "asc" }, { id: "asc" }],
  });

  const canCreate = ["BOARD_OWNER", "COO"].includes(role);
  const ACTIVE_STATUSES = ["CONCEPT", "BUILDING_PERMIT", "AWAITING_PERMIT", "EXECUTIVE_DESIGN", "TENDER", "CONSTRUCTION"];
  const active   = projects.filter((p) => ACTIVE_STATUSES.includes(p.status));
  const planning = projects.filter((p) => ["INQUIRY", "PRICING", "NEGOTIATION", "CONTRACTED"].includes(p.status));
  const other    = projects.filter((p) => !ACTIVE_STATUSES.includes(p.status) && !["INQUIRY","PRICING","NEGOTIATION","CONTRACTED"].includes(p.status));

  return (
    <div style={{ padding: "32px", maxWidth: "1100px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: "28px" }}>
        <div>
          <p className="ip-label" style={{ marginBottom: "4px" }}>Portfolio</p>
          <h1 style={{ fontSize: "20px", fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-1)" }}>Projekty</h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "12px", color: "var(--text-3)" }}>{projects.length} opracowań</span>
          {canCreate && <Link href="/projects/new" className="ip-btn-primary">+ Nowy projekt</Link>}
        </div>
      </div>

      {projects.length === 0 && (
        <div className="ip-surface" style={{ padding: "48px", textAlign: "center" }}>
          <p style={{ fontSize: "14px", color: "var(--text-3)" }}>Brak projektów.</p>
        </div>
      )}

      {[
        { label: "Aktywne", items: active },
        { label: "Planowanie", items: planning },
        { label: "Pozostałe", items: other },
      ].filter((g) => g.items.length > 0).map((group) => (
        <section key={group.label} style={{ marginBottom: "24px" }}>
          <p className="ip-label" style={{ marginBottom: "8px" }}>{group.label}</p>
          <div className="ip-surface" style={{ overflow: "hidden" }}>
            <table className="ip-table">
              <thead>
                <tr>
                  <th style={{ width: "120px" }}>ID</th>
                  <th>Projekt</th>
                  <th style={{ width: "120px" }}>Status</th>
                  <th style={{ width: "200px" }}>Fazy</th>
                  <th style={{ width: "180px" }}>Prowadzący</th>
                  <th style={{ width: "70px", textAlign: "right" }}>Zadania</th>
                  <th style={{ width: "90px", textAlign: "right" }}>Limit h</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((p) => {
                  const s = STATUS_STYLE[p.status] ?? { bg: "var(--s-todo)", fg: "var(--s-todo-fg)" };
                  // Projekt może prowadzić kilka faz naraz — pokazujemy wszystkie,
                  // wiodącą (`currentPhase`) wyróżniamy pogrubieniem.
                  const phases = p.phaseBudgets.length > 0
                    ? p.phaseBudgets.map((pb) => pb.phase)
                    : p.currentPhase ? [p.currentPhase] : [];
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/projects/${p.id}`} style={{ fontFamily: "monospace", fontSize: "11px", color: "var(--text-3)", textDecoration: "none", display: "block" }}>
                          {p.id}
                        </Link>
                      </td>
                      <td>
                        <Link href={`/projects/${p.id}`} style={{ textDecoration: "none", display: "block" }}>
                          <span style={{ fontSize: "14px", fontWeight: 500, color: "var(--text-1)" }}>{p.name}</span>
                          {p.company && <span style={{ fontSize: "11px", color: "var(--text-3)", marginLeft: "8px" }}>{p.company.name}</span>}
                        </Link>
                      </td>
                      <td>
                        <span className="ip-badge" style={{ background: s.bg, color: s.fg }}>
                          {PROJECT_STATUS_LABEL[p.status] ?? p.status}
                        </span>
                      </td>
                      <td style={{ fontSize: "12px", color: "var(--text-3)" }}>
                        {phases.length === 0 ? "—" : (
                          <span style={{ display: "inline-flex", gap: "4px", flexWrap: "wrap" }}>
                            {phases.map((ph) => (
                              <span key={ph} className="ip-badge" style={{
                                background: ph === p.currentPhase ? "var(--s-inprog)" : "var(--surface-2, transparent)",
                                color: ph === p.currentPhase ? "var(--s-inprog-fg)" : "var(--text-3)",
                                border: ph === p.currentPhase ? "none" : "1px solid var(--border)",
                                fontWeight: ph === p.currentPhase ? 600 : 400,
                              }}>
                                {PROJECT_PHASE_LABEL[ph] ?? ph}
                              </span>
                            ))}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: "12px", color: "var(--text-2)" }}>
                        {p.coordinator.fullName}
                        {p.leadArchitect && p.leadArchitect.fullName !== p.coordinator.fullName && (
                          <span style={{ display: "block", fontSize: "11px", color: "var(--text-3)" }}>
                            arch. {p.leadArchitect.fullName}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: "12px", color: "var(--text-3)", textAlign: "right" }}>{p._count.tickets}</td>
                      <td style={{ fontSize: "12px", color: "var(--text-3)", textAlign: "right", fontFamily: "monospace" }}>
                        {p.hoursBudgetLimit ? `${p.hoursBudgetLimit}h` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
