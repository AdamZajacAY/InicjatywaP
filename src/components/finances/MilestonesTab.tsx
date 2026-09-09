"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Milestone = {
  id: string; name: string; amountPln: number; status: string;
  invoiceNumber: string | null; invoicedAt: string | null; paidAt: string | null;
  dueDays: number | null; notes: string | null;
  project: { id: string; name: string };
  sprint: { id: string; name: string } | null;
};
type Project = { id: string; name: string; hoursBudgetLimit: number | null };
type Sprint  = { id: string; name: string };

const STATUS_ORDER = ["TO_INVOICE", "OVERDUE", "INVOICED", "PENDING", "PAID"];
const STATUS_LABEL: Record<string, string> = {
  PENDING:    "Oczekuje",
  TO_INVOICE: "Do faktury",
  INVOICED:   "Zafakturowane",
  PAID:       "Zapłacone",
  OVERDUE:    "Przeterminowane",
};
const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  PENDING:    { bg: "var(--surface-2)",  fg: "var(--text-3)" },
  TO_INVOICE: { bg: "var(--s-verify)",   fg: "var(--s-verify-fg)" },
  INVOICED:   { bg: "var(--s-inprog)",   fg: "var(--s-inprog-fg)" },
  PAID:       { bg: "var(--s-done)",     fg: "var(--s-done-fg)" },
  OVERDUE:    { bg: "var(--s-blocked)",  fg: "var(--s-blocked-fg)" },
};

function formatPln(val: number): string {
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(val);
}

function InvoiceForm({ milestone, onDone }: { milestone: Milestone; onDone: () => void }) {
  const [num, setNum]   = useState(milestone.invoiceNumber ?? "");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      const res = await fetch(`/api/finances/milestones/${milestone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "INVOICED",
          invoiceNumber: num || null,
          invoicedAt: new Date(date).toISOString(),
        }),
      });
      if (!res.ok) {
        const d = await res.json() as { error?: string };
        setError(d.error ?? "Błąd zapisu."); return;
      }
      onDone();
    } catch {
      setError("Błąd sieci. Sprawdź połączenie.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 flex gap-2 flex-wrap items-end">
      <div>
        <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Nr faktury</label>
        <input value={num} onChange={(e) => setNum(e.target.value)} placeholder="FV/2026/001"
          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 140 }} />
      </div>
      <div>
        <label className="block text-xs mb-1" style={{ color: "var(--text-3)" }}>Data wystawienia</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem" }} />
      </div>
      {error && <p className="w-full text-xs" style={{ color: "var(--s-blocked-fg)" }}>{error}</p>}
      <button type="submit" disabled={saving} className="ip-btn-primary text-xs">
        {saving ? "Zapisuję…" : "Zatwierdź"}
      </button>
      <button type="button" onClick={onDone} className="text-xs" style={{ color: "var(--text-3)" }}>Anuluj</button>
    </form>
  );
}

function AddMilestoneForm({ projects, sprints, onDone }: {
  projects: Project[]; sprints: Sprint[]; onDone: () => void;
}) {
  const [form, setForm] = useState({ projectId: "", name: "", amountPln: "", dueDays: "", sprintId: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.projectId || !form.name || !form.amountPln) {
      setError("Projekt, nazwa i kwota są wymagane.");
      return;
    }
    setSaving(true);
    const res = await fetch("/api/finances/milestones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: form.projectId,
        name: form.name,
        amountPln: parseFloat(form.amountPln),
        dueDays: form.dueDays ? parseInt(form.dueDays) : null,
        sprintId: form.sprintId || null,
      }),
    });
    setSaving(false);
    if (res.ok) onDone();
    else { const d = await res.json(); setError(d.error ?? "Błąd"); }
  }

  return (
    <form onSubmit={submit} className="ip-surface p-4 space-y-3 mb-6">
      <p className="text-sm font-semibold" style={{ color: "var(--text-2)" }}>Nowy kamień milowy</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="ip-label block mb-1">Projekt *</label>
          <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }}>
            <option value="">Wybierz projekt</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.id} — {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="ip-label block mb-1">Nazwa *</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="np. Zaliczka, Odbiór PB" className="ip-input text-xs"
            style={{ padding: "0.375rem 0.5rem" }} />
        </div>
        <div>
          <label className="ip-label block mb-1">Kwota (PLN) *</label>
          <input type="number" step="0.01" min="0" value={form.amountPln}
            onChange={(e) => setForm({ ...form, amountPln: e.target.value })}
            placeholder="50000" className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
        </div>
        <div>
          <label className="ip-label block mb-1">Termin płatności (dni)</label>
          <input type="number" min="0" value={form.dueDays}
            onChange={(e) => setForm({ ...form, dueDays: e.target.value })}
            placeholder="14" className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
        </div>
        {sprints.length > 0 && (
          <div className="col-span-2">
            <label className="ip-label block mb-1">Sprint (opcjonalnie)</label>
            <select value={form.sprintId} onChange={(e) => setForm({ ...form, sprintId: e.target.value })}
              className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }}>
              <option value="">Bez powiązania ze sprintem</option>
              {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
      </div>
      {error && <p className="text-xs" style={{ color: "var(--s-blocked-fg)" }}>{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="ip-btn-primary text-xs">{saving ? "Zapisuję…" : "Dodaj"}</button>
        <button type="button" onClick={onDone} className="text-xs" style={{ color: "var(--text-3)" }}>Anuluj</button>
      </div>
    </form>
  );
}

export default function MilestonesTab({ milestones, projects, sprints }: {
  milestones: Milestone[];
  projects: Project[];
  sprints: Sprint[];
}) {
  const router = useRouter();
  const [invoicingId, setInvoicingId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  async function markPaid(id: string) {
    try {
      const res = await fetch(`/api/finances/milestones/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PAID", paidAt: new Date().toISOString() }),
      });
      if (res.ok) router.refresh();
    } catch { /* network error — silently ignore, UI stays unchanged */ }
  }

  const sorted = [...milestones].sort((a, b) =>
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
  );

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex justify-between items-center">
        <h2 className="text-sm font-semibold" style={{ color: "var(--text-2)" }}>
          Kamienie Milowe — {milestones.length}
        </h2>
        <button onClick={() => setShowAdd(!showAdd)} className="ip-btn-primary text-xs">
          {showAdd ? "Anuluj" : "+ Dodaj kamień"}
        </button>
      </div>

      {showAdd && (
        <AddMilestoneForm projects={projects} sprints={sprints}
          onDone={() => { setShowAdd(false); router.refresh(); }} />
      )}

      <div className="ip-surface overflow-hidden">
        {sorted.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: "var(--text-3)" }}>
            Brak kamieni milowych. Dodaj pierwszy.
          </p>
        ) : (
          <div className="divide-y" style={{ "--tw-divide-opacity": 1 } as React.CSSProperties}>
            {sorted.map((m) => {
              const st = STATUS_STYLE[m.status] ?? { bg: "var(--surface-2)", fg: "var(--text-3)" };
              return (
                <div key={m.id} className="px-5 py-4"
                  style={{ background: m.status === "OVERDUE" ? "var(--s-blocked)" : "" }}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>
                          {m.project.id}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                          style={{ background: st.bg, color: st.fg }}>
                          {STATUS_LABEL[m.status] ?? m.status}
                        </span>
                        {m.sprint && (
                          <span className="text-xs" style={{ color: "var(--text-3)" }}>{m.sprint.name}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{m.name}</p>
                      {m.invoiceNumber && (
                        <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>FV: {m.invoiceNumber}</p>
                      )}
                      {invoicingId === m.id && (
                        <InvoiceForm milestone={m}
                          onDone={() => { setInvoicingId(null); router.refresh(); }} />
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold font-mono" style={{ color: "var(--text-1)" }}>
                        {formatPln(m.amountPln)}
                      </p>
                      {m.dueDays && (
                        <p className="text-xs" style={{ color: "var(--text-3)" }}>{m.dueDays} dni płatności</p>
                      )}
                      {m.status === "TO_INVOICE" && invoicingId !== m.id && (
                        <button onClick={() => setInvoicingId(m.id)}
                          className="mt-1 text-xs ip-btn-primary" style={{ padding: "0.2rem 0.6rem" }}>
                          Wystaw FV
                        </button>
                      )}
                      {m.status === "INVOICED" && (
                        <button onClick={() => markPaid(m.id)}
                          className="mt-1 text-xs" style={{ color: "var(--s-done-fg)", fontWeight: 600 }}>
                          Oznacz zapłacone
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
