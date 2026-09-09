"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { readApiError } from "@/lib/apiError";

type CashflowSummary = { paid: number; invoiced: number; toInvoice: number; pending: number; overdue: number };
type Milestone = { id: string; name: string; amountPln: number; status: string; invoicedAt: string | null; paidAt: string | null; dueDays: number | null };
type FinanceData = {
  contractValuePln: number | null; costBudgetPln: number | null;
  actualCostPln: number; actualHours: number;
  hoursBudgetLimit: number | null; hoursBurnPct: number | null;
  currentMarginPln: number | null; currentMarginPct: number | null;
  eacCostPln: number | null; eacMarginPln: number | null;
  paymentMilestones: Milestone[];
  cashflowSummary: CashflowSummary;
};

function formatPln(val: number | null): string {
  if (val === null) return "—";
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(val);
}

const MILESTONE_STATUS_LABEL: Record<string, string> = {
  PENDING: "Oczekuje", TO_INVOICE: "Do faktury",
  INVOICED: "Zafakturowane", PAID: "Zapłacone", OVERDUE: "Przeterminowane",
};
const MILESTONE_STATUS_COLOR: Record<string, { fg: string }> = {
  PENDING:    { fg: "var(--text-3)" },
  TO_INVOICE: { fg: "var(--s-verify-fg)" },
  INVOICED:   { fg: "var(--s-inprog-fg)" },
  PAID:       { fg: "var(--s-done-fg)" },
  OVERDUE:    { fg: "var(--s-blocked-fg)" },
};

function AddMilestoneInline({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || !amount) { setErr("Nazwa i kwota są wymagane."); return; }
    setSaving(true);
    const res = await fetch("/api/finances/milestones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, name, amountPln: parseFloat(amount) }),
    });
    setSaving(false);
    if (res.ok) onDone();
    else setErr(await readApiError(res, "Nie udało się dodać kamienia milowego."));
  }

  return (
    <form onSubmit={submit} className="flex gap-2 items-end flex-wrap mt-2">
      <div>
        <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Nazwa</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Zaliczka"
          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 160 }} />
      </div>
      <div>
        <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Kwota (PLN)</label>
        <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)}
          placeholder="50000" className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 100 }} />
      </div>
      <button type="submit" disabled={saving} className="ip-btn-primary text-xs">
        {saving ? "…" : "Dodaj"}
      </button>
      <button type="button" onClick={onDone} className="text-xs" style={{ color: "var(--text-3)" }}>Anuluj</button>
      {err && <p className="text-xs w-full" style={{ color: "var(--s-blocked-fg)" }}>{err}</p>}
    </form>
  );
}

export default function ProjectFinancePanel({ projectId, canEdit }: { projectId: string; canEdit: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<FinanceData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAddMilestone, setShowAddMilestone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Bez sprawdzenia `r.ok` payload błędu (np. 403) lądował w stanie jako
    // FinanceData i zakładka wywalała się na `.toFixed()` po `undefined`.
    (async () => {
      const res = await fetch(`/api/finances/project/${projectId}`);
      if (cancelled) return;
      if (!res.ok) {
        setLoadError(await readApiError(res, "Nie udało się pobrać danych finansowych."));
        setLoading(false);
        return;
      }
      setData(await res.json());
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [projectId]);

  if (loading) return (
    <div className="ip-surface p-5">
      <p className="text-sm text-center py-4" style={{ color: "var(--text-3)" }}>Ładuję dane finansowe…</p>
    </div>
  );
  if (loadError) return (
    <div className="ip-surface p-5">
      <p className="text-sm text-center py-4" style={{ color: "var(--s-blocked-fg)" }}>{loadError}</p>
    </div>
  );
  if (!data) return null;

  const costBurnPct = data.costBudgetPln && data.costBudgetPln > 0
    ? Math.min(100, (data.actualCostPln / data.costBudgetPln) * 100) : null;

  return (
    <div className="space-y-4">
      {/* Mini KPI cards */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Wartość umowy",     value: formatPln(data.contractValuePln) },
          { label: "Koszt rzeczywisty", value: formatPln(data.actualCostPln) },
          {
            label: "Marża bieżąca",
            value: data.currentMarginPct !== null ? `${data.currentMarginPct.toFixed(1)}%` : "—",
            color: data.currentMarginPct === null ? "var(--text-1)"
              : data.currentMarginPct > 30 ? "var(--s-done-fg)"
              : data.currentMarginPct > 15 ? "var(--s-verify-fg)"
              : "var(--s-blocked-fg)",
          },
          {
            label: "Burn godzin",
            value: data.hoursBurnPct !== null ? `${data.hoursBurnPct.toFixed(0)}%` : "—",
            color: data.hoursBurnPct === null ? "var(--text-1)"
              : data.hoursBurnPct < 75 ? "var(--s-done-fg)"
              : data.hoursBurnPct < 90 ? "var(--s-verify-fg)"
              : "var(--s-blocked-fg)",
          },
        ].map((card) => (
          <div key={card.label} className="ip-surface p-4">
            <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>{card.label}</p>
            <p className="text-sm font-bold" style={{ color: card.color ?? "var(--text-1)" }}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Cost progress bar */}
      {costBurnPct !== null && (
        <div className="ip-surface p-4">
          <div className="flex justify-between text-xs mb-1.5">
            <span style={{ color: "var(--text-3)" }}>Budżet kosztowy</span>
            <span style={{
              color: costBurnPct >= 90 ? "var(--s-blocked-fg)" : costBurnPct >= 75 ? "var(--s-verify-fg)" : "var(--s-done-fg)",
              fontWeight: 600,
            }}>
              {formatPln(data.actualCostPln)} / {formatPln(data.costBudgetPln)}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full" style={{ background: "var(--border)" }}>
            <div className="h-1.5 rounded-full transition-all" style={{
              width: `${costBurnPct}%`,
              background: costBurnPct >= 90 ? "var(--s-blocked-fg)"
                : costBurnPct >= 75 ? "var(--s-verify-fg)" : "var(--s-done-fg)",
            }} />
          </div>
        </div>
      )}

      {/* EAC */}
      {(data.eacCostPln || data.eacMarginPln) && (
        <div className="ip-surface p-4">
          <p className="ip-label mb-2">Prognoza końcowa (EAC)</p>
          <div className="flex gap-6">
            <div>
              <p className="text-xs mb-0.5" style={{ color: "var(--text-3)" }}>Prognoza kosztu</p>
              <p className="text-sm font-semibold">{formatPln(data.eacCostPln)}</p>
            </div>
            <div>
              <p className="text-xs mb-0.5" style={{ color: "var(--text-3)" }}>Prognoza marży</p>
              <p className="text-sm font-semibold">{formatPln(data.eacMarginPln)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Payment milestones */}
      <div className="ip-surface overflow-hidden">
        <div className="flex justify-between items-center px-5 py-3.5" style={{ borderBottom: "1px solid var(--border)" }}>
          <p className="text-sm font-semibold" style={{ color: "var(--text-2)" }}>
            Kamienie Milowe ({data.paymentMilestones.length})
          </p>
          <div className="flex items-center gap-3">
            {canEdit && (
              <button onClick={() => setShowAddMilestone(!showAddMilestone)}
                className="text-xs" style={{ color: "var(--accent)" }}>
                {showAddMilestone ? "Anuluj" : "+ Dodaj"}
              </button>
            )}
            <Link href="/finances" className="text-xs" style={{ color: "var(--text-3)" }}>
              Pełny widok →
            </Link>
          </div>
        </div>

        {showAddMilestone && (
          <div className="px-5 py-3" style={{ borderBottom: "1px solid var(--border)" }}>
            <AddMilestoneInline
              projectId={projectId}
              onDone={() => {
                setShowAddMilestone(false);
                setLoading(true);
                fetch(`/api/finances/project/${projectId}`)
                  .then((r) => r.json())
                  .then((d) => { setData(d); setLoading(false); });
                router.refresh();
              }}
            />
          </div>
        )}

        {data.paymentMilestones.length === 0 ? (
          <p className="text-sm text-center py-6" style={{ color: "var(--text-3)" }}>
            Brak kamieni milowych. Dodaj pierwszy.
          </p>
        ) : (
          <div>
            {data.paymentMilestones.map((m) => {
              const st = MILESTONE_STATUS_COLOR[m.status] ?? { fg: "var(--text-3)" };
              return (
                <div key={m.id} className="flex justify-between items-center px-5 py-3 text-sm"
                  style={{ borderBottom: "1px solid var(--border)" }}>
                  <div>
                    <p style={{ color: "var(--text-1)" }}>{m.name}</p>
                    <p className="text-xs mt-0.5" style={{ color: st.fg }}>
                      {MILESTONE_STATUS_LABEL[m.status] ?? m.status}
                    </p>
                  </div>
                  <p className="font-mono text-xs font-semibold" style={{ color: "var(--text-1)" }}>
                    {formatPln(m.amountPln)}
                  </p>
                </div>
              );
            })}

            {/* Cashflow summary */}
            <div className="px-5 py-3 grid grid-cols-3 gap-3 text-xs text-center"
              style={{ borderTop: "1px solid var(--border)", background: "var(--surface-2)" }}>
              {[
                { label: "Zapłacone",     val: data.cashflowSummary.paid,      fg: "var(--s-done-fg)" },
                { label: "Zafakturowane", val: data.cashflowSummary.invoiced,  fg: "var(--s-inprog-fg)" },
                { label: "Do faktury",    val: data.cashflowSummary.toInvoice, fg: "var(--s-verify-fg)" },
              ].map((c) => (
                <div key={c.label}>
                  <p style={{ color: c.fg, fontWeight: 600 }}>{formatPln(c.val)}</p>
                  <p style={{ color: "var(--text-3)" }}>{c.label}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
