"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SystemRole } from "@/lib/types";
import { LEAD_STATUS_LABEL, CRM, ACTION } from "@/constants/dictionary";
import FormError from "@/components/FormError";
import CrmLeadCard from "@/components/CrmLeadCard";
import { toast } from "sonner";

// 7-etapowy pipeline zgodny z procesem sprzedaży Inicjatywy Projektowej
const STAGES = [
  { status: "INQUIRY",         bgVar: "--s-todo",    fgVar: "--s-todo-fg",    step: 1 },
  { status: "CONTACT_MADE", bgVar: "--s-inprog",  fgVar: "--s-inprog-fg",  step: 2 },
  { status: "PRICING",     bgVar: "--s-review",  fgVar: "--s-review-fg",  step: 3 },
  { status: "OFFER_SENT",            bgVar: "--s-verify",  fgVar: "--s-verify-fg",  step: 4 },
  { status: "NEGOTIATION",              bgVar: "--s-done",    fgVar: "--s-done-fg",    step: 5 },
  { status: "WON",       bgVar: "--s-done",    fgVar: "--s-done-fg",    step: 6 },
  { status: "LOST",              bgVar: "--s-blocked", fgVar: "--s-blocked-fg", step: 7 },
];


type Lead = {
  id: string;
  title: string;
  status: string;
  estimatedValuePln: number | { toNumber(): number } | null;
  estimatedHoursBudget: number | null;
  winProbabilityPercent: number | null;
  // Pole jest w danych z /crm i wymagane przez CrmLeadCard — jego brak w tym
  // typie blokował kompilację produkcyjną.
  expectedDecisionDate: string | Date | null;
  company: { id: string; name: string; companyType: string };
  mainContact: { id: string; fullName: string; position: string } | null;
  project?: { id: string } | null;
};

type Company = {
  id: string;
  name: string;
  companyType: string;
  contacts: { id: string; fullName: string; position: string; phone: string | null; email: string | null }[];
};

function toNum(v: Lead["estimatedValuePln"]): number {
  if (!v) return 0;
  if (typeof v === "number") return v;
  return v.toNumber();
}

export default function CrmPipeline({
  leads, companies, userRole, currentUserId,
}: {
  leads: Lead[];
  companies: Company[];
  userRole: SystemRole;
  currentUserId: string;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    title: "", companyId: "", estimatedValuePln: "",
    estimatedHoursBudget: "", winProbabilityPercent: "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [movingId, setMovingId] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<{ id: string; msg: string } | null>(null);
  const [automation, setAutomation] = useState<{ leadId: string; projectId: string } | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const canEdit = ["BOARD_OWNER", "COO", "BD_LEADER"].includes(userRole);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    const res = await fetch("/api/crm/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      setFormError(data.error ?? "Nie udało się zapisać szansy sprzedaży.");
      return;
    }
    setShowForm(false);
    setFormData({ title: "", companyId: "", estimatedValuePln: "", estimatedHoursBudget: "", winProbabilityPercent: "" });
    router.refresh();
  }

  async function moveLead(id: string, status: string) {
    setMovingId(id);
    setMoveError(null);
    const res = await fetch(`/api/crm/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setMovingId(null);

    if (!res.ok) {
      const data = await res.json();
      setMoveError({ id, msg: data.error ?? "Nie udało się zmienić etapu." });
      toast.error(data.error ?? "Nie udało się zmienić etapu szansy.");
      return;
    }
    if (status === "WON") {
      const json = await res.json();
      if (json.createdProject) {
        setAutomation({ leadId: id, projectId: json.createdProject.id });
        toast.success(`Umowa podpisana! Projekt ${json.createdProject.id} został automatycznie utworzony.`);
      }
    } else {
      toast.success(`Etap zmieniony na: ${LEAD_STATUS_LABEL[status] ?? status}`);
    }
    router.refresh();
  }

  const totalPipeline = leads
    .filter((l) => !["LOST", "WON"].includes(l.status))
    .reduce((sum, l) => sum + toNum(l.estimatedValuePln), 0);

  const signedValue = leads
    .filter((l) => l.status === "WON")
    .reduce((sum, l) => sum + toNum(l.estimatedValuePln), 0);

  return (
    <div className="space-y-5">
      {/* ── Automacja toast ── */}
      {automation && (
        <div
          className="flex items-center justify-between px-4 py-3 rounded-lg text-sm"
          style={{ background: "var(--s-done)", color: "var(--s-done-fg)", border: "1px solid var(--border)" }}
        >
          <span>✓ Umowa podpisana — projekt IP został automatycznie utworzony.</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`/projects/${automation.projectId}`)}
              className="text-xs font-medium underline"
            >
              Otwórz projekt →
            </button>
            <button onClick={() => setAutomation(null)} className="opacity-60 hover:opacity-100">✕</button>
          </div>
        </div>
      )}

      {/* ── KPI bar ── */}
      <div className="flex items-center gap-4">
        <div className="ip-surface px-4 py-3 flex-1">
          <p className="ip-label mb-1">Lejek Szans (aktywny)</p>
          <p className="text-lg font-medium" style={{ color: "var(--text-1)" }}>{totalPipeline.toLocaleString("pl-PL")} PLN</p>
        </div>
        <div className="ip-surface px-4 py-3 flex-1">
          <p className="ip-label mb-1">Podpisane umowy</p>
          <p className="text-lg font-medium" style={{ color: "var(--s-done-fg)" }}>{signedValue.toLocaleString("pl-PL")} PLN</p>
        </div>
        <div className="ip-surface px-4 py-3 flex-1">
          <p className="ip-label mb-1">Szans Sprzedaży</p>
          <p className="text-lg font-medium" style={{ color: "var(--text-1)" }}>{leads.filter(l => l.status !== "LOST").length}</p>
        </div>
        {canEdit && (
          <button onClick={() => setShowForm(true)} className="ip-btn-primary shrink-0">+ {CRM.newLead}</button>
        )}
      </div>

      {/* ── Formularz nowego leada ── */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl p-6 shadow-2xl" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <h2 className="text-base font-medium mb-5" style={{ color: "var(--text-1)" }}>Nowa {CRM.lead}</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="ip-label mb-1 block">Tytuł *</label>
                <input required value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="np. Budynek Wola — koncepcja"
                  className="ip-input" />
              </div>
              <div>
                <label className="ip-label mb-1 block">Firma *</label>
                <select required value={formData.companyId} onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                  className="ip-input">
                  <option value="">Wybierz firmę…</option>
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="ip-label mb-1 block">Wartość PLN</label>
                  <input type="number" value={formData.estimatedValuePln}
                    onChange={(e) => setFormData({ ...formData, estimatedValuePln: e.target.value })}
                    placeholder="0" className="ip-input" />
                </div>
                <div>
                  <label className="ip-label mb-1 block">Godziny</label>
                  <input type="number" value={formData.estimatedHoursBudget}
                    onChange={(e) => setFormData({ ...formData, estimatedHoursBudget: e.target.value })}
                    placeholder="0" className="ip-input" />
                </div>
                <div>
                  <label className="ip-label mb-1 block">Szansa %</label>
                  <input type="number" min="0" max="100" value={formData.winProbabilityPercent}
                    onChange={(e) => setFormData({ ...formData, winProbabilityPercent: e.target.value })}
                    placeholder="50" className="ip-input" />
                </div>
              </div>
              {companies.length === 0 && (
                <p className="text-xs px-3 py-2 rounded" style={{ background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>
                  Brak firm w systemie. Przed dodaniem szansy przejdź do zakładki Firmy i dodaj klienta.
                </p>
              )}
              <FormError message={formError} hint="Sprawdź czy wybrałeś firmę i podałeś tytuł szansy." />
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setShowForm(false); setFormError(""); }} className="ip-btn-ghost flex-1">Anuluj</button>
                <button type="submit" disabled={saving || companies.length === 0} className="ip-btn-primary flex-1">
                  {saving ? "Zapisuję…" : "Dodaj szansę"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Kanban board ── */}
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.status === stage.status);
          const stageValue = stageLeads.reduce((sum, l) => sum + toNum(l.estimatedValuePln), 0);
          const nextStage = STAGES.find((s) => s.step === stage.step + 1 && s.status !== "LOST");
          const isLost = stage.status === "LOST";

          return (
            <div key={stage.status} className="flex-shrink-0 w-56">
              {/* Column header */}
              <div className="flex items-center justify-between mb-2 px-1">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: `var(${stage.fgVar})` }} />
                  <span className="text-xs font-medium" style={{ color: "var(--text-2)" }}>{LEAD_STATUS_LABEL[stage.status] ?? stage.status}</span>
                </div>
                <span className="text-xs" style={{ color: "var(--text-3)" }}>{stageLeads.length}</span>
              </div>

              {/* Column */}
              <div className="rounded-lg p-2 space-y-2 min-h-20" style={{ background: `var(${stage.bgVar})` }}>
                {stageValue > 0 && (
                  <p className="text-xs px-1 pb-1" style={{ color: `var(${stage.fgVar})`, opacity: 0.8 }}>
                    {stageValue.toLocaleString("pl-PL")} PLN
                  </p>
                )}

                {stageLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-md p-3"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                  >
                    <div className="cursor-pointer" onClick={() => setSelectedLead(lead)}>
                      <p className="text-xs font-mono mb-0.5" style={{ color: "var(--text-3)" }}>{lead.id}</p>
                      <p className="text-sm font-medium leading-snug" style={{ color: "var(--text-1)" }}>{lead.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>{lead.company.name}</p>
                      {lead.mainContact && (
                        <p className="text-xs" style={{ color: "var(--text-3)" }}>{lead.mainContact.fullName}</p>
                      )}
                      {toNum(lead.estimatedValuePln) > 0 && (
                        <p className="text-xs font-medium mt-1.5" style={{ color: "var(--text-2)" }}>
                          {toNum(lead.estimatedValuePln).toLocaleString("pl-PL")} PLN
                          {lead.winProbabilityPercent ? ` · ${lead.winProbabilityPercent}%` : ""}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    {canEdit && !isLost && (
                      <div className="flex flex-wrap gap-1.5 mt-2 pt-2" style={{ borderTop: "1px solid var(--border)" }}>
                        {/* Następny etap */}
                        {nextStage && (
                          <button
                            onClick={() => moveLead(lead.id, nextStage.status)}
                            disabled={movingId === lead.id}
                            className="text-xs px-2 py-0.5 rounded transition-opacity disabled:opacity-40"
                            style={{ background: `var(${nextStage.bgVar})`, color: `var(${nextStage.fgVar})` }}
                          >
                            {movingId === lead.id ? "…" : `→ ${LEAD_STATUS_LABEL[nextStage.status] ?? nextStage.status}`}
                          </button>
                        )}
                        {/* Oznacz jako przegrany */}
                        {stage.status !== "WON" && (
                          <button
                            onClick={() => moveLead(lead.id, "LOST")}
                            disabled={movingId === lead.id}
                            className="text-xs px-2 py-0.5 rounded transition-opacity disabled:opacity-40"
                            style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}
                          >
                            Przegrany
                          </button>
                        )}
                        {/* Link do auto-stworzonego projektu */}
                        {stage.status === "WON" && lead.project && (
                          <button
                            onClick={() => router.push(`/projects/${lead.project!.id}`)}
                            className="text-xs px-2 py-0.5 rounded transition-opacity"
                            style={{ background: "var(--s-done)", color: "var(--s-done-fg)" }}
                          >
                            Projekt →
                          </button>
                        )}
                      </div>
                    )}
                    {/* Błąd zmiany etapu */}
                    {moveError?.id === lead.id && (
                      <div className="mt-2 text-xs px-2 py-1.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
                        {moveError.msg}
                        <button onClick={() => setMoveError(null)} className="ml-2 opacity-60">✕</button>
                      </div>
                    )}
                  </div>
                ))}

                {stageLeads.length === 0 && (
                  <p className="text-xs text-center py-5" style={{ color: "var(--text-3)", opacity: 0.4 }}>—</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedLead && (
        <CrmLeadCard
          lead={selectedLead}
          companies={companies}
          canEdit={canEdit}
          onClose={() => setSelectedLead(null)}
          onSaved={() => { setSelectedLead(null); router.refresh(); }}
        />
      )}
    </div>
  );
}
