"use client";

import { useEffect, useState } from "react";
import { LEAD_STATUS_LABEL } from "@/constants/dictionary";
import FormError from "@/components/FormError";

type Lead = {
  id: string;
  title: string;
  status: string;
  estimatedValuePln: number | { toNumber(): number } | null;
  estimatedHoursBudget: number | null;
  winProbabilityPercent: number | null;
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

type CrmLeadCardProps = {
  lead: Lead;
  companies: Company[];
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
};

function toNum(v: Lead["estimatedValuePln"]): number {
  if (!v) return 0;
  if (typeof v === "number") return v;
  return v.toNumber();
}

export default function CrmLeadCard({ lead, companies, canEdit, onClose, onSaved }: CrmLeadCardProps) {
  const [formData, setFormData] = useState({
    title: lead.title,
    status: lead.status,
    estimatedValuePln: lead.estimatedValuePln != null ? String(toNum(lead.estimatedValuePln)) : "",
    estimatedHoursBudget: lead.estimatedHoursBudget != null ? String(lead.estimatedHoursBudget) : "",
    winProbabilityPercent: lead.winProbabilityPercent != null ? String(lead.winProbabilityPercent) : "",
    mainContactId: lead.mainContact?.id ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setFormData({
      title: lead.title,
      status: lead.status,
      estimatedValuePln: lead.estimatedValuePln != null ? String(toNum(lead.estimatedValuePln)) : "",
      estimatedHoursBudget: lead.estimatedHoursBudget != null ? String(lead.estimatedHoursBudget) : "",
      winProbabilityPercent: lead.winProbabilityPercent != null ? String(lead.winProbabilityPercent) : "",
      mainContactId: lead.mainContact?.id ?? "",
    });
    setFormError("");
  }, [lead]);

  const contacts = companies.find((c) => c.id === lead.company.id)?.contacts ?? [];

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFormError("");

    const payload: Record<string, unknown> = {
      title: formData.title,
      status: formData.status,
      estimatedValuePln: formData.estimatedValuePln === "" ? null : Number(formData.estimatedValuePln),
      estimatedHoursBudget: formData.estimatedHoursBudget === "" ? null : Number(formData.estimatedHoursBudget),
      winProbabilityPercent: formData.winProbabilityPercent === "" ? null : Number(formData.winProbabilityPercent),
      mainContactId: formData.mainContactId || null,
    };

    const res = await fetch(`/api/crm/leads/${lead.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setSaving(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setFormError(data?.error ?? "Nie udało się zaktualizować leada.");
      return;
    }

    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 p-4 overflow-y-auto">
      <div className="mx-auto w-full max-w-2xl rounded-xl p-6 shadow-2xl" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] mb-1" style={{ color: "var(--text-3)" }}>Lead</p>
            <h2 className="text-xl font-semibold" style={{ color: "var(--text-1)" }}>{lead.title}</h2>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>
              {lead.company.name} · {lead.id}
            </p>
          </div>
          <button onClick={onClose} className="text-sm opacity-70 hover:opacity-100">✕</button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="ip-label mb-1 block">Tytuł</label>
              <input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              />
            </div>
            <div>
              <label className="ip-label mb-1 block">Etap</label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              >
                {Object.entries(LEAD_STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="ip-label mb-1 block">Wartość PLN</label>
              <input
                type="number"
                min="0"
                value={formData.estimatedValuePln}
                onChange={(e) => setFormData({ ...formData, estimatedValuePln: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              />
            </div>
            <div>
              <label className="ip-label mb-1 block">Godziny</label>
              <input
                type="number"
                min="0"
                value={formData.estimatedHoursBudget}
                onChange={(e) => setFormData({ ...formData, estimatedHoursBudget: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              />
            </div>
            <div>
              <label className="ip-label mb-1 block">Szansa %</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formData.winProbabilityPercent}
                onChange={(e) => setFormData({ ...formData, winProbabilityPercent: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              />
            </div>
          </div>

          <div>
            <label className="ip-label mb-1 block">Kontakt</label>
            {contacts.length > 0 ? (
              <select
                value={formData.mainContactId}
                onChange={(e) => setFormData({ ...formData, mainContactId: e.target.value })}
                className="ip-input"
                disabled={!canEdit}
              >
                <option value="">Brak przypisanego kontaktu</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>{contact.fullName} · {contact.position}</option>
                ))}
              </select>
            ) : (
              <p className="text-xs" style={{ color: "var(--text-3)" }}>
                Brak kontaktów dla tej firmy. Dodaj kontakt na stronie firmy, aby przypisać go do leada.
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="ip-label mb-1 block">Data ostatniej decyzji</p>
              <p className="text-sm" style={{ color: "var(--text-2)" }}>
                {lead.expectedDecisionDate
                  ? new Date(lead.expectedDecisionDate).toLocaleDateString("pl-PL")
                  : "Brak"
                }
              </p>
            </div>
            {lead.project && (
              <div>
                <p className="ip-label mb-1 block">Projekt</p>
                <button
                  type="button"
                  onClick={() => window.location.assign(`/projects/${lead.project!.id}`)}
                  className="ip-btn-ghost text-sm"
                >
                  Otwórz projekt {lead.project.id}
                </button>
              </div>
            )}
          </div>

          <FormError message={formError} hint="Sprawdź poprawność danych i spróbuj ponownie." />

          <div className="flex flex-wrap gap-3 justify-end pt-2">
            <button type="button" onClick={onClose} className="ip-btn-ghost">Zamknij</button>
            <button type="submit" disabled={!canEdit || saving} className="ip-btn-primary">
              {saving ? "Zapisuję…" : "Zapisz zmiany"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
