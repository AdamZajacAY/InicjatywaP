"use client";

import { useState, useEffect } from "react";

type DashboardRow = {
  id: string; name: string; status: string; ragStatus: string;
  contractValuePln: number | null; actualCostPln: number;
  currentMarginPct: number | null; hoursBurnPct: number | null;
  pendingInvoices: number; overdueInvoices: number;
};
type Kpi = { totalContract: number; totalCost: number; avgMarginPct: number; highBurnCount: number };

type ProjectDetail = {
  projectId: string; projectName: string; contractValuePln: number | null;
  actualCostPln: number; actualHours: number; hoursBudgetLimit: number | null;
  hoursBurnPct: number | null; currentMarginPln: number | null;
  currentMarginPct: number | null; eacCostPln: number | null; eacMarginPln: number | null;
  cashflowSummary: { paid: number; invoiced: number; toInvoice: number; pending: number; overdue: number };
  paymentMilestones: { id: string; name: string; amountPln: number; status: string }[];
};

function formatPln(val: number | null): string {
  if (val === null) return "—";
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(val);
}

function MarginBadge({ pct }: { pct: number | null }) {
  if (pct === null) return <span style={{ color: "var(--text-3)" }}>—</span>;
  const color = pct > 30 ? "var(--s-done-fg)" : pct > 15 ? "var(--s-verify-fg)" : "var(--s-blocked-fg)";
  return <span style={{ color, fontWeight: 600 }}>{pct.toFixed(1)}%</span>;
}

function RagBadge({ status }: { status: string }) {
  const cfg = {
    GREEN: { bg: "var(--s-done)",    fg: "var(--s-done-fg)",    label: "Green" },
    AMBER: { bg: "var(--s-verify)",  fg: "var(--s-verify-fg)",  label: "Amber" },
    RED:   { bg: "var(--s-blocked)", fg: "var(--s-blocked-fg)", label: "Red"   },
  }[status] ?? { bg: "var(--surface-2)", fg: "var(--text-3)", label: status };
  return (
    <span className="text-xs px-2 py-0.5 rounded-full font-medium"
      style={{ background: cfg.bg, color: cfg.fg }}>
      {cfg.label}
    </span>
  );
}

function ProjectModal({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const [data, setData] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/finances/project/${projectId}`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d: ProjectDetail) => { if (!cancelled) { setData(d); setLoading(false); } })
      .catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [projectId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="w-[600px] max-h-[80vh] overflow-y-auto rounded-xl shadow-2xl p-6"
        style={{ background: "var(--bg)", color: "var(--text-1)" }}
        onClick={(e) => e.stopPropagation()}>

        <div className="flex justify-between items-center mb-5">
          <h2 className="text-base font-semibold">{projectId} — Dane Finansowe</h2>
          <button onClick={onClose} className="text-xl font-light" style={{ color: "var(--text-3)" }}>✕</button>
        </div>

        {loading && <p className="text-sm text-center py-8" style={{ color: "var(--text-3)" }}>Ładuję…</p>}
        {data && (
          <div className="space-y-5">
            {/* KPI grid */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Wartość umowy",    value: formatPln(data.contractValuePln) },
                { label: "Koszt rzeczywisty",value: formatPln(data.actualCostPln) },
                { label: "Marża bieżąca",    value: data.currentMarginPct !== null ? `${data.currentMarginPct.toFixed(1)}%` : "—" },
                { label: "Burn godzin",      value: data.hoursBurnPct !== null ? `${data.hoursBurnPct.toFixed(0)}%` : "—" },
                { label: "Prognoza kosztu (EAC)", value: formatPln(data.eacCostPln) },
                { label: "Prognoza marży (EAC)",  value: data.eacMarginPln !== null ? formatPln(data.eacMarginPln) : "—" },
              ].map((f) => (
                <div key={f.label} className="p-3 rounded-lg" style={{ background: "var(--surface)" }}>
                  <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>{f.label}</p>
                  <p className="text-sm font-semibold">{f.value}</p>
                </div>
              ))}
            </div>

            {/* Cashflow */}
            <div>
              <p className="ip-label mb-2">Cashflow płatności</p>
              <div className="grid grid-cols-4 gap-2 text-xs text-center">
                {[
                  { label: "Zapłacone",       val: data.cashflowSummary.paid,      color: "var(--s-done-fg)" },
                  { label: "Zafakturowane",   val: data.cashflowSummary.invoiced,  color: "var(--s-inprog-fg)" },
                  { label: "Do faktury",       val: data.cashflowSummary.toInvoice, color: "var(--s-verify-fg)" },
                  { label: "Oczekujące",       val: data.cashflowSummary.pending,   color: "var(--text-3)" },
                ].map((c) => (
                  <div key={c.label} className="p-2 rounded" style={{ background: "var(--surface)" }}>
                    <p style={{ color: c.color, fontWeight: 600 }}>{formatPln(c.val)}</p>
                    <p style={{ color: "var(--text-3)" }}>{c.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Milestones */}
            {data.paymentMilestones.length > 0 && (
              <div>
                <p className="ip-label mb-2">Kamienie Milowe</p>
                <div className="space-y-1.5">
                  {data.paymentMilestones.map((m) => {
                    const statusLabel: Record<string, string> = {
                      PENDING: "Oczekuje", TO_INVOICE: "Do faktury",
                      INVOICED: "Zafakturowane", PAID: "Zapłacone", OVERDUE: "Przeterminowane",
                    };
                    return (
                      <div key={m.id} className="flex justify-between items-center text-sm px-3 py-2 rounded"
                        style={{ background: "var(--surface)" }}>
                        <span>{m.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs" style={{ color: "var(--text-2)" }}>
                            {formatPln(m.amountPln)}
                          </span>
                          <span className="text-xs" style={{ color: "var(--text-3)" }}>
                            {statusLabel[m.status] ?? m.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CfoOverview({ dashboard, kpi }: { dashboard: DashboardRow[]; kpi: Kpi }) {
  const [selectedProject, setSelectedProject] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      {/* Portfolio KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: "Wartość portfela", value: formatPln(kpi.totalContract), sub: "aktywne projekty" },
          { label: "Koszt YTD",        value: formatPln(kpi.totalCost),     sub: "rzeczywisty koszt rbh" },
          { label: "Śr. marża portfela", value: `${kpi.avgMarginPct.toFixed(1)}%`, sub: "projekty z umową" },
          { label: "Burn > 80%",       value: String(kpi.highBurnCount),    sub: "projektów w ryzyku" },
        ].map((card) => (
          <div key={card.label} className="ip-surface p-4">
            <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>{card.label}</p>
            <p className="text-2xl font-bold mb-0.5" style={{ color: "var(--text-1)" }}>{card.value}</p>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Projects table */}
      <div className="ip-surface overflow-hidden">
        <div className="px-5 py-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
          <h2 className="text-sm font-semibold" style={{ color: "var(--text-2)" }}>
            Aktywne projekty — {dashboard.length}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {["ID", "Nazwa", "Wartość umowy", "Koszt rzecz.", "Marża %", "Burn h", "RAG", "Faktury"].map((h) => (
                  <th key={h} className="text-left text-xs px-4 py-2.5 font-medium" style={{ color: "var(--text-3)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dashboard.map((row) => (
                <tr key={row.id}
                  className="cursor-pointer transition-colors"
                  style={{ borderBottom: "1px solid var(--border)" }}
                  onClick={() => setSelectedProject(row.id)}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "")}>
                  <td className="px-4 py-2.5 font-mono text-xs" style={{ color: "var(--text-3)" }}>{row.id}</td>
                  <td className="px-4 py-2.5 font-medium max-w-[200px] truncate">{row.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{formatPln(row.contractValuePln)}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{formatPln(row.actualCostPln)}</td>
                  <td className="px-4 py-2.5"><MarginBadge pct={row.currentMarginPct} /></td>
                  <td className="px-4 py-2.5 text-xs">
                    {row.hoursBurnPct !== null ? (
                      <span style={{
                        color: row.hoursBurnPct >= 80 ? "var(--s-blocked-fg)"
                          : row.hoursBurnPct >= 60 ? "var(--s-verify-fg)" : "var(--text-2)",
                        fontWeight: row.hoursBurnPct >= 80 ? 600 : 400,
                      }}>
                        {row.hoursBurnPct.toFixed(0)}%
                      </span>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-2.5"><RagBadge status={row.ragStatus} /></td>
                  <td className="px-4 py-2.5 text-xs">
                    {row.overdueInvoices > 0 && (
                      <span className="mr-1 px-1.5 py-0.5 rounded text-xs"
                        style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
                        {row.overdueInvoices} po term.
                      </span>
                    )}
                    {row.pendingInvoices > 0 && (
                      <span className="px-1.5 py-0.5 rounded text-xs"
                        style={{ background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>
                        {row.pendingInvoices} do FV
                      </span>
                    )}
                    {row.overdueInvoices === 0 && row.pendingInvoices === 0 && (
                      <span style={{ color: "var(--text-3)" }}>—</span>
                    )}
                  </td>
                </tr>
              ))}
              {dashboard.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-sm" style={{ color: "var(--text-3)" }}>
                    Brak aktywnych projektów
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedProject && (
        <ProjectModal projectId={selectedProject} onClose={() => setSelectedProject(null)} />
      )}
    </div>
  );
}
