"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { readApiError } from "@/lib/apiError";
import { PROJECT_PHASE_LABEL, SPRINT_STATUS_LABEL, SPRINT_STATUS_VAR } from "@/constants/dictionary";

export type ProjectStage = {
  id: string;
  name: string;
  status: string;
  startDate: string;
  endDate: string;
  ticketCount: number;
};

export type ProjectPhase = {
  phase: string;
  hoursPlanned: number;
  costBudgetPln: number | null;
};

/**
 * Dozwolone następne statusy etapu — lustro mapy z `/api/sprints/[id]`.
 * Dzięki temu lista wyboru nie proponuje przejść, które API odrzuci.
 */
const NEXT_STATUS: Record<string, string[]> = {
  PLANNED:         ["ACTIVE", "SUSPENDED", "CLOSED"],
  ACTIVE:          ["INTERNAL_REVIEW", "SUSPENDED", "CLOSED"],
  INTERNAL_REVIEW: ["CLIENT_REVIEW", "REVISIONS", "ACTIVE", "SUSPENDED"],
  CLIENT_REVIEW:   ["APPROVED", "REVISIONS", "SUSPENDED"],
  REVISIONS:       ["INTERNAL_REVIEW", "CLIENT_REVIEW", "ACTIVE", "SUSPENDED"],
  APPROVED:        ["CLOSED", "REVISIONS"],
  SUSPENDED:       ["PLANNED", "ACTIVE", "CLOSED"],
  CLOSED:          [],
};

const ALL_PHASES = Object.keys(PROJECT_PHASE_LABEL);

function fmt(d: string) {
  return new Date(d).toLocaleDateString("pl-PL", { day: "2-digit", month: "short" });
}

/** ISO z bazy → wartość pola <input type="date"> (RRRR-MM-DD). */
function toDateInput(d: string) {
  return d.slice(0, 10);
}

/** 1 zadanie · 2 zadania · 5 zadań · 22 zadania */
function tasksLabel(n: number) {
  if (n === 1) return "1 zadanie";
  const last = n % 10, lastTwo = n % 100;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} zadania`;
  return `${n} zadań`;
}

export default function ProjectStagesPanel({
  projectId, stages, phases, currentPhase, canEdit,
}: {
  projectId: string;
  stages: ProjectStage[];
  phases: ProjectPhase[];
  currentPhase: string | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [addingStage, setAddingStage] = useState(false);
  const [addingPhase, setAddingPhase] = useState(false);
  const [stageForm, setStageForm] = useState({ name: "", startDate: "", endDate: "" });
  const [phaseForm, setPhaseForm] = useState({ phase: "", hoursPlanned: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", startDate: "", endDate: "" });
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function call(url: string, init: RequestInit, fallback: string, ok: string) {
    setBusy(true);
    const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
    setBusy(false);
    if (!res.ok) {
      toast.error(await readApiError(res, fallback));
      return false;
    }
    toast.success(ok);
    router.refresh();
    return true;
  }

  async function addStage(e: React.FormEvent) {
    e.preventDefault();
    if (!stageForm.name.trim() || !stageForm.startDate || !stageForm.endDate) {
      toast.error("Nazwa etapu oraz obie daty są wymagane.");
      return;
    }
    const done = await call("/api/sprints", {
      method: "POST",
      body: JSON.stringify({ ...stageForm, projectId }),
    }, "Nie udało się dodać etapu.", "Etap dodany.");
    if (done) { setStageForm({ name: "", startDate: "", endDate: "" }); setAddingStage(false); }
  }

  async function changeStageStatus(id: string, status: string) {
    await call(`/api/sprints/${id}`, { method: "PATCH", body: JSON.stringify({ status }) },
      "Nie udało się zmienić statusu etapu.", "Status etapu zmieniony.");
  }

  function startEdit(stage: ProjectStage) {
    setDeletingId(null);
    setEditingId(stage.id);
    setEditForm({ name: stage.name, startDate: toDateInput(stage.startDate), endDate: toDateInput(stage.endDate) });
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const name = editForm.name.trim();
    if (name.length < 2 || !editForm.startDate || !editForm.endDate) {
      toast.error("Nazwa etapu (min. 2 znaki) oraz obie daty są wymagane.");
      return;
    }
    if (editForm.endDate < editForm.startDate) {
      toast.error("Data zakończenia nie może być wcześniejsza niż data rozpoczęcia.");
      return;
    }
    const done = await call(`/api/sprints/${editingId}`, {
      method: "PATCH",
      body: JSON.stringify({ name, startDate: editForm.startDate, endDate: editForm.endDate }),
    }, "Nie udało się zapisać zmian etapu.", "Etap zaktualizowany.");
    if (done) setEditingId(null);
  }

  function askRemove(stage: ProjectStage) {
    setEditingId(null);
    if (stage.ticketCount === 0) {
      if (confirm(`Usunąć etap „${stage.name}"?`)) void removeStage(stage, false);
      return;
    }
    // Etap z zadaniami — pytamy w wierszu, co zrobić z zadaniami.
    setDeletingId(stage.id);
  }

  async function removeStage(stage: ProjectStage, withTickets: boolean) {
    const done = await call(`/api/sprints/${stage.id}${withTickets ? "?withTickets=1" : ""}`, { method: "DELETE" },
      "Nie udało się usunąć etapu.",
      withTickets ? `Etap usunięty razem z zadaniami (${tasksLabel(stage.ticketCount)}).` : "Etap usunięty.");
    if (done) setDeletingId(null);
  }

  async function addPhase(e: React.FormEvent) {
    e.preventDefault();
    if (!phaseForm.phase) { toast.error("Wybierz fazę projektu."); return; }
    const done = await call(`/api/projects/${projectId}/phases`, {
      method: "POST",
      body: JSON.stringify({ phase: phaseForm.phase, hoursPlanned: phaseForm.hoursPlanned || 0 }),
    }, "Nie udało się dodać fazy.", "Faza dodana.");
    if (done) { setPhaseForm({ phase: "", hoursPlanned: "" }); setAddingPhase(false); }
  }

  async function setLeadingPhase(phase: string) {
    await call(`/api/projects/${projectId}/phases/${phase}`, {
      method: "PATCH", body: JSON.stringify({ setAsCurrent: true }),
    }, "Nie udało się zmienić fazy wiodącej.", "Faza wiodąca zmieniona.");
  }

  async function removePhase(phase: string) {
    if (!confirm(`Usunąć fazę „${PROJECT_PHASE_LABEL[phase] ?? phase}" z projektu?`)) return;
    await call(`/api/projects/${projectId}/phases/${phase}`, { method: "DELETE" },
      "Nie udało się usunąć fazy.", "Faza usunięta.");
  }

  const unusedPhases = ALL_PHASES.filter((p) => !phases.some((x) => x.phase === p));

  return (
    <div className="space-y-5 mb-6">

      {/* ── Fazy projektu ────────────────────────────────────────────────── */}
      <section className="ip-surface p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-1)" }}>
              Fazy projektu <span style={{ color: "var(--text-3)", fontWeight: 400 }}>({phases.length})</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
              Projekt może prowadzić kilka faz naraz (np. PB + PW). Faza wiodąca decyduje o etykiecie na liście projektów.
            </p>
          </div>
          {canEdit && unusedPhases.length > 0 && !addingPhase && (
            <button onClick={() => setAddingPhase(true)} className="ip-btn-ghost text-xs" disabled={busy}>
              + Dodaj fazę
            </button>
          )}
        </div>

        {phases.length === 0 ? (
          <p className="text-xs py-3" style={{ color: "var(--text-3)" }}>
            Brak faz. Dodaj fazę, aby móc planować budżet godzinowy w rozbiciu na Koncepcję / PB / PW / Nadzór.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {phases.map((p) => {
              const leading = p.phase === currentPhase;
              return (
                <li key={p.phase} className="flex items-center gap-3 py-1.5"
                  style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="ip-badge" style={{
                    background: leading ? "var(--s-inprog)" : "transparent",
                    color: leading ? "var(--s-inprog-fg)" : "var(--text-2)",
                    border: leading ? "none" : "1px solid var(--border)",
                    fontWeight: leading ? 600 : 400,
                  }}>
                    {PROJECT_PHASE_LABEL[p.phase] ?? p.phase}
                  </span>
                  {leading && <span className="text-xs" style={{ color: "var(--text-3)" }}>wiodąca</span>}
                  <span className="text-xs ml-auto" style={{ color: "var(--text-3)" }}>
                    {p.hoursPlanned > 0 ? `${p.hoursPlanned} h plan` : "brak planu godzin"}
                  </span>
                  {canEdit && !leading && (
                    <button onClick={() => setLeadingPhase(p.phase)} disabled={busy}
                      className="text-xs hover:underline" style={{ color: "var(--accent)" }}>
                      ustaw wiodącą
                    </button>
                  )}
                  {canEdit && (
                    <button onClick={() => removePhase(p.phase)} disabled={busy}
                      className="text-xs hover:underline" style={{ color: "var(--s-blocked-fg)" }}>
                      usuń
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && addingPhase && (
          <form onSubmit={addPhase} className="flex gap-2 items-end flex-wrap mt-3">
            <div>
              <label className="ip-label block mb-1">Faza</label>
              <select value={phaseForm.phase} onChange={(e) => setPhaseForm((f) => ({ ...f, phase: e.target.value }))}
                className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 200 }}>
                <option value="">Wybierz…</option>
                {unusedPhases.map((p) => <option key={p} value={p}>{PROJECT_PHASE_LABEL[p]}</option>)}
              </select>
            </div>
            <div>
              <label className="ip-label block mb-1">Plan godzin</label>
              <input type="number" min="0" value={phaseForm.hoursPlanned}
                onChange={(e) => setPhaseForm((f) => ({ ...f, hoursPlanned: e.target.value }))}
                placeholder="np. 200" className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 110 }} />
            </div>
            <button type="submit" disabled={busy} className="ip-btn-primary text-xs">Dodaj</button>
            <button type="button" onClick={() => setAddingPhase(false)} className="text-xs" style={{ color: "var(--text-3)" }}>
              Anuluj
            </button>
          </form>
        )}
      </section>

      {/* ── Etapy (sprinty projektowe) ───────────────────────────────────── */}
      <section className="ip-surface p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-1)" }}>
              Etapy projektu <span style={{ color: "var(--text-3)", fontWeight: 400 }}>({stages.length})</span>
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>
              Np. „Projekt koncepcyjny", „Analiza chłonności". Etapy można dodawać, edytować i usuwać przez cały czas trwania projektu.
            </p>
          </div>
          {canEdit && !addingStage && (
            <button onClick={() => setAddingStage(true)} className="ip-btn-ghost text-xs" disabled={busy}>
              + Nowy etap
            </button>
          )}
        </div>

        {stages.length === 0 ? (
          <p className="text-xs py-3" style={{ color: "var(--text-3)" }}>
            Brak etapów przypisanych do tego projektu.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {stages.map((st) => {
              const [bg, fg] = SPRINT_STATUS_VAR[st.status] ?? ["--s-todo", "--s-todo-fg"];
              const nextOptions = NEXT_STATUS[st.status] ?? [];

              if (canEdit && editingId === st.id) {
                return (
                  <li key={st.id} className="py-2" style={{ borderBottom: "1px solid var(--border)" }}>
                    <form onSubmit={saveEdit} className="flex gap-2 items-end flex-wrap">
                      <div>
                        <label className="ip-label block mb-1">Nazwa etapu</label>
                        <input value={editForm.name} autoFocus
                          onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: 260 }} />
                      </div>
                      <div>
                        <label className="ip-label block mb-1">Od</label>
                        <input type="date" value={editForm.startDate}
                          onChange={(e) => setEditForm((f) => ({ ...f, startDate: e.target.value }))}
                          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem" }} />
                      </div>
                      <div>
                        <label className="ip-label block mb-1">Do</label>
                        <input type="date" value={editForm.endDate}
                          onChange={(e) => setEditForm((f) => ({ ...f, endDate: e.target.value }))}
                          className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem" }} />
                      </div>
                      <button type="submit" disabled={busy} className="ip-btn-primary text-xs">Zapisz</button>
                      <button type="button" onClick={() => setEditingId(null)} className="text-xs" style={{ color: "var(--text-3)" }}>
                        Anuluj
                      </button>
                    </form>
                  </li>
                );
              }

              return (
                <li key={st.id} className="flex items-center gap-3 py-2 flex-wrap"
                  style={{ borderBottom: "1px solid var(--border)" }}>
                  <span className="text-sm font-medium" style={{ color: "var(--text-1)" }}>{st.name}</span>
                  <span className="text-xs" style={{ color: "var(--text-3)" }}>
                    {fmt(st.startDate)} – {fmt(st.endDate)}
                  </span>
                  <span className="text-xs" style={{ color: "var(--text-3)" }}>· {st.ticketCount} zad.</span>
                  <span className="ip-badge ml-auto" style={{ background: `var(${bg})`, color: `var(${fg})` }}>
                    {SPRINT_STATUS_LABEL[st.status] ?? st.status}
                  </span>
                  {canEdit && nextOptions.length > 0 && (
                    <select value="" disabled={busy}
                      onChange={(e) => e.target.value && changeStageStatus(st.id, e.target.value)}
                      className="ip-input text-xs" style={{ padding: "0.2rem 0.4rem", width: 150 }}>
                      <option value="">Zmień status…</option>
                      {nextOptions.map((n) => (
                        <option key={n} value={n}>{SPRINT_STATUS_LABEL[n] ?? n}</option>
                      ))}
                    </select>
                  )}
                  {canEdit && (
                    <button onClick={() => startEdit(st)} disabled={busy}
                      className="text-xs hover:underline" style={{ color: "var(--accent)" }}>
                      edytuj
                    </button>
                  )}
                  {canEdit && (
                    <button onClick={() => askRemove(st)} disabled={busy}
                      className="text-xs hover:underline" style={{ color: "var(--s-blocked-fg)" }}>
                      usuń
                    </button>
                  )}

                  {canEdit && deletingId === st.id && (
                    <div className="w-full mt-2 p-3 rounded" style={{ border: "1px solid var(--s-blocked-fg)" }}>
                      <p className="text-xs mb-2" style={{ color: "var(--text-1)" }}>
                        Etap „{st.name}" ma {tasksLabel(st.ticketCount)}. Co zrobić z zadaniami?
                      </p>
                      <p className="text-xs mb-3" style={{ color: "var(--text-3)" }}>
                        Usunięcie razem z zadaniami jest nieodwracalne — znikną też komentarze do tych zadań.
                        Zalogowane godziny zostaną w projekcie, bez przypisania do zadania.
                      </p>
                      <div className="flex gap-2 flex-wrap">
                        <button onClick={() => removeStage(st, true)} disabled={busy}
                          className="ip-btn-primary text-xs" style={{ background: "var(--s-blocked-fg)" }}>
                          Usuń etap razem z zadaniami
                        </button>
                        <button onClick={() => removeStage(st, false)} disabled={busy} className="ip-btn-ghost text-xs">
                          Usuń etap, zadania przenieś do puli
                        </button>
                        <button onClick={() => setDeletingId(null)} className="text-xs" style={{ color: "var(--text-3)" }}>
                          Anuluj
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {canEdit && addingStage && (
          <form onSubmit={addStage} className="flex gap-2 items-end flex-wrap mt-3">
            <div>
              <label className="ip-label block mb-1">Nazwa etapu</label>
              <input value={stageForm.name} onChange={(e) => setStageForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="np. Analiza chłonności" className="ip-input text-xs"
                style={{ padding: "0.3rem 0.5rem", width: 220 }} />
            </div>
            <div>
              <label className="ip-label block mb-1">Od</label>
              <input type="date" value={stageForm.startDate}
                onChange={(e) => setStageForm((f) => ({ ...f, startDate: e.target.value }))}
                className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem" }} />
            </div>
            <div>
              <label className="ip-label block mb-1">Do</label>
              <input type="date" value={stageForm.endDate}
                onChange={(e) => setStageForm((f) => ({ ...f, endDate: e.target.value }))}
                className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem" }} />
            </div>
            <button type="submit" disabled={busy} className="ip-btn-primary text-xs">Dodaj etap</button>
            <button type="button" onClick={() => setAddingStage(false)} className="text-xs" style={{ color: "var(--text-3)" }}>
              Anuluj
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
