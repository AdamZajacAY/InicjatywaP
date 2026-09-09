"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormError, { FieldHint } from "@/components/FormError";
import { readApiError } from "@/lib/apiError";
import { PROJECT_PHASE_LABEL } from "@/constants/dictionary";

type User = { id: string; fullName: string; systemRole: string };
type Company = { id: string; name: string; companyType: string };

export default function NewProjectForm({ users, companies }: { users: User[]; companies: Company[] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    coordinatorId: "",
    leadArchitectId: "",
    companyId: "",
    currentPhase: "",
    contractValuePln: "",
    hoursBudgetLimit: "",
    startDate: "",
    deadline: "",
    cloudDriveLink: "",
  });

  // Field-level validation errors (shown on submit attempt)
  const [touched, setTouched] = useState(false);

  const fieldErrors = {
    name: touched && !form.name.trim() ? "Nazwa projektu jest wymagana." : "",
    coordinatorId: touched && !form.coordinatorId ? "Wybierz Kierownika Projektu — bez niego projekt nie może zostać utworzony." : "",
    deadline: touched && form.startDate && form.deadline && form.deadline < form.startDate
      ? "Deadline nie może być wcześniejszy niż data rozpoczęcia." : "",
    hoursBudgetLimit: touched && form.hoursBudgetLimit && Number(form.hoursBudgetLimit) <= 0
      ? "Limit godzin musi być liczbą większą od zera." : "",
  };

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!form.name.trim() || !form.coordinatorId) return;
    if (form.startDate && form.deadline && form.deadline < form.startDate) return;

    setError("");
    setSaving(true);

    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        coordinatorId: form.coordinatorId,
        leadArchitectId: form.leadArchitectId || undefined,
        companyId: form.companyId || undefined,
        currentPhase: form.currentPhase || undefined,
        contractValuePln: form.contractValuePln || undefined,
        hoursBudgetLimit: form.hoursBudgetLimit || undefined,
        startDate: form.startDate || undefined,
        deadline: form.deadline || undefined,
        cloudDriveLink: form.cloudDriveLink || undefined,
      }),
    });

    setSaving(false);

    if (!res.ok) {
      setError(await readApiError(res, "Nie udało się zapisać projektu. Spróbuj ponownie."));
      return;
    }

    const project = await res.json();
    router.push(`/projects/${project.id}`);
  }

  const managers = users.filter((u) => ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"].includes(u.systemRole));

  return (
    <form onSubmit={handleSubmit} className="ip-surface p-6 space-y-5">

      <div>
        <label className="ip-label block mb-1.5">Nazwa projektu *</label>
        <input
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="np. Osiedle Słoneczna — Projekt Budowlany"
          className="ip-input"
          style={fieldErrors.name ? { borderColor: "var(--s-blocked-fg)" } : undefined}
        />
        <FieldHint error={fieldErrors.name} message="Używaj formatu: Nazwa Inwestycji — Etap." />
      </div>

      <div>
        <label className="ip-label block mb-1.5">Kierownik Projektu (Owner) *</label>
        <select
          value={form.coordinatorId}
          onChange={(e) => set("coordinatorId", e.target.value)}
          className="ip-input"
          style={fieldErrors.coordinatorId ? { borderColor: "var(--s-blocked-fg)" } : undefined}
        >
          <option value="">Wybierz osobę…</option>
          {managers.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
        </select>
        <FieldHint
          error={fieldErrors.coordinatorId}
          message="Właściciel projektu — odpowiada za budżet, harmonogram i rozliczenie."
        />
      </div>

      <div>
        <label className="ip-label block mb-1.5">Architekt Prowadzący</label>
        <select value={form.leadArchitectId} onChange={(e) => set("leadArchitectId", e.target.value)} className="ip-input">
          <option value="">Ten sam co Kierownik Projektu</option>
          {users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
        </select>
        <FieldHint message="Prowadzi projekt merytorycznie. Ma pełne prawa edycji projektu, etapów i zadań — nawet jeśli projekt założył kto inny." />
      </div>

      <div>
        <label className="ip-label block mb-1.5">Klient / Firma</label>
        <select value={form.companyId} onChange={(e) => set("companyId", e.target.value)} className="ip-input">
          <option value="">Brak / do ustalenia</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {companies.length === 0 && (
          <FieldHint message="Brak firm w systemie. Dodaj najpierw firmę w module CRM → Firmy." />
        )}
      </div>

      <div>
        <label className="ip-label block mb-1.5">Etap projektu</label>
        <select value={form.currentPhase} onChange={(e) => set("currentPhase", e.target.value)} className="ip-input">
          <option value="">Nie określono</option>
          {Object.entries(PROJECT_PHASE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="ip-label block mb-1.5">Wartość kontraktu (PLN)</label>
          <input type="number" min="0" value={form.contractValuePln}
            onChange={(e) => set("contractValuePln", e.target.value)}
            placeholder="np. 150 000" className="ip-input" />
          <FieldHint message="Całkowite wynagrodzenie z umowy." />
        </div>
        <div>
          <label className="ip-label block mb-1.5">Budżet czasu — limit (h)</label>
          <input type="number" min="0" value={form.hoursBudgetLimit}
            onChange={(e) => set("hoursBudgetLimit", e.target.value)}
            placeholder="np. 400" className="ip-input"
            style={fieldErrors.hoursBudgetLimit ? { borderColor: "var(--s-blocked-fg)" } : undefined} />
          <FieldHint error={fieldErrors.hoursBudgetLimit} message="Maksymalna pula godzin — podstawa Burn Rate." />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="ip-label block mb-1.5">Data rozpoczęcia</label>
          <input type="date" value={form.startDate}
            onChange={(e) => set("startDate", e.target.value)} className="ip-input" />
        </div>
        <div>
          <label className="ip-label block mb-1.5">Deadline główny</label>
          <input type="date" value={form.deadline}
            onChange={(e) => set("deadline", e.target.value)} className="ip-input"
            style={fieldErrors.deadline ? { borderColor: "var(--s-blocked-fg)" } : undefined} />
          <FieldHint error={fieldErrors.deadline} />
        </div>
      </div>

      <div>
        <label className="ip-label block mb-1.5">Link do folderu w chmurze</label>
        <input type="url" value={form.cloudDriveLink}
          onChange={(e) => set("cloudDriveLink", e.target.value)}
          placeholder="https://drive.google.com/…" className="ip-input" />
        <FieldHint message="Ścieżka do folderu z plikami CAD/BIM na serwerze lub Dysku Google." />
      </div>

      <FormError message={error} hint="Sprawdź poprawność danych i spróbuj ponownie." />

      <div className="flex gap-3 pt-1">
        <button type="button" onClick={() => router.back()} className="ip-btn-ghost flex-1">Anuluj</button>
        <button type="submit" disabled={saving} className="ip-btn-primary flex-1">
          {saving ? "Tworzę projekt…" : "Utwórz projekt"}
        </button>
      </div>
    </form>
  );
}
