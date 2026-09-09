"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormError from "@/components/FormError";
import { TIME } from "@/constants/dictionary";

type Project = { id: string; name: string };
type Ticket = { id: string; title: string; projectId: string };

export default function TimeLogger({ projects, tickets }: { projects: Project[]; tickets: Ticket[] }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [loggedHours, setLoggedHours] = useState("");
  const [description, setDescription] = useState("");
  const [dateLogged, setDateLogged] = useState(new Date().toISOString().split("T")[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [budgetAlert, setBudgetAlert] = useState<{ projectId: string; percent: number } | null>(null);
  const [saved, setSaved] = useState(false);

  const filteredTickets = tickets.filter((t) => !projectId || t.projectId === projectId);

  const hours = parseFloat(loggedHours);
  const hoursError = loggedHours && (isNaN(hours) || hours <= 0 || hours > 24)
    ? "Podaj wartość od 0,25 do 24 godzin. Krok co 0,25 (np. 1.5 = 1 godz. 30 min)."
    : "";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (hoursError) return;
    setSaving(true);
    setError("");
    setBudgetAlert(null);
    setSaved(false);

    const res = await fetch("/api/timelogs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, ticketId: ticketId || undefined, loggedHours, description, dateLogged }),
    });

    const data = await res.json();
    setSaving(false);

    if (!res.ok) {
      setError(data.error ?? "Nie udało się zapisać wpisu. Spróbuj ponownie.");
      return;
    }

    if (data.budgetAlert) setBudgetAlert(data.budgetAlert);
    setLoggedHours("");
    setDescription("");
    setTicketId("");
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    router.refresh();
  }

  return (
    <div className="ip-surface p-5">
      <h2 className="text-sm font-semibold mb-4" style={{ color: "var(--text-1)" }}>
        {TIME.logHours}
      </h2>

      {/* Ostrzeżenie o przekroczeniu budżetu */}
      {budgetAlert && (
        <FormError
          variant="warning"
          message={`Projekt ${budgetAlert.projectId} osiągnął ${budgetAlert.percent}% puli godzin.`}
          hint="Przekroczenie 80% budżetu czasowego — poinformuj Kierownika Projektu lub COO."
        />
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4 mt-4">
        <div>
          <label className="ip-label block mb-1">Projekt *</label>
          <select required value={projectId}
            onChange={(e) => { setProjectId(e.target.value); setTicketId(""); }}
            className="ip-input">
            <option value="">Wybierz projekt…</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.id} — {p.name}</option>)}
          </select>
          {projects.length === 0 && (
            <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>
              Brak aktywnych projektów przypisanych do Twojego konta.
            </p>
          )}
        </div>

        <div>
          <label className="ip-label block mb-1">Zadanie (opcjonalne)</label>
          <select value={ticketId} onChange={(e) => setTicketId(e.target.value)}
            disabled={!projectId} className="ip-input" style={{ opacity: !projectId ? 0.5 : 1 }}>
            <option value="">Ogólne / bez zadania</option>
            {filteredTickets.map((t) => <option key={t.id} value={t.id}>{t.id} — {t.title}</option>)}
          </select>
          {projectId && filteredTickets.length === 0 && (
            <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
              Ten projekt nie ma aktywnych zadań.
            </p>
          )}
        </div>

        <div>
          <label className="ip-label block mb-1">Zaraportowany czas *</label>
          <input required type="number" step="0.25" min="0.25" max="24"
            value={loggedHours} onChange={(e) => setLoggedHours(e.target.value)}
            placeholder="np. 2.5"
            className="ip-input"
            style={hoursError ? { borderColor: "var(--s-blocked-fg)" } : undefined} />
          {hoursError
            ? <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>{hoursError}</p>
            : <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>Krok co 0,25 — np. 1.75 = 1 godz. 45 min.</p>
          }
        </div>

        <div>
          <label className="ip-label block mb-1">Data</label>
          <input type="date" value={dateLogged}
            onChange={(e) => setDateLogged(e.target.value)} className="ip-input"
            max={new Date().toISOString().split("T")[0]} />
          <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
            Nie można logować czasu z przyszłości.
          </p>
        </div>

        <div className="col-span-2">
          <label className="ip-label block mb-1">Opis (opcjonalny)</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder="Np. Rzuty kondygnacji, koordynacja z branżystą…"
            className="ip-input" />
        </div>

        <div className="col-span-2 space-y-3">
          <FormError message={error} hint="Sprawdź czy wybrałeś projekt i podałeś prawidłową liczbę godzin." />
          {saved && (
            <p className="text-xs font-medium" style={{ color: "var(--s-done-fg)" }}>
              ✓ Godziny zapisane pomyślnie.
            </p>
          )}
          <button type="submit" disabled={saving || !!hoursError}
            className="ip-btn-primary">
            {saving ? "Zapisuję…" : TIME.logHours}
          </button>
        </div>
      </form>
    </div>
  );
}
