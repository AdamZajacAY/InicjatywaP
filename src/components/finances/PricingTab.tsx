"use client";

import { useState, useEffect } from "react";
import type { ActiveUser } from "./FinancesClient";

// ── Types ─────────────────────────────────────────────────────────────────────

type Lead = { id: string; title: string; status: string; estimatedValuePln: number | null };
type PhaseKey = "CONCEPT" | "BUILDING_PERMIT_DESIGN" | "EXECUTIVE_DESIGN" | "AUTHOR_SUPERVISION";

type DraftLine = { key: string; userId: string; roleLabel: string; hoursPlanned: number };
type DraftPhase = { phase: PhaseKey; lines: DraftLine[]; open: boolean };

type SavedLine  = { id: string; userId: string | null; roleLabel: string; hoursPlanned: number; lineCostPln: number };
type SavedPhase = { id: string; phase: PhaseKey; phaseCostPln: number; lines: SavedLine[] };
type SavedScenario = {
  id: string; name: string; targetMarginPct: number; overheadPct: number;
  totalCostPln: number; totalPricePln: number; createdAt: string;
  phases: SavedPhase[];
};

// ── Constants ─────────────────────────────────────────────────────────────────

const PHASES: { key: PhaseKey; label: string }[] = [
  { key: "CONCEPT",                label: "Koncepcja" },
  { key: "BUILDING_PERMIT_DESIGN", label: "Projekt Budowlany" },
  { key: "EXECUTIVE_DESIGN",       label: "Projekt Wykonawczy" },
  { key: "AUTHOR_SUPERVISION",     label: "Nadzór Autorski" },
];

const LEAD_STATUS_LABEL: Record<string, string> = {
  ANALYSIS: "W analizie", PRICING: "Wycena",
  OFFER_SENT: "Oferta wysłana", NEGOTIATION: "Negocjacje",
};

const ROLE_LABEL: Record<string, string> = {
  BOARD_OWNER: "Zarząd", COO: "COO", BD_LEADER: "Lider BD",
  PROJECT_COORDINATOR: "Koordynator", ARCHITECT: "Architekt",
  QUALITY_CONTROLLER: "QC",
};

let _lineId = 0;
const genKey = () => `l-${++_lineId}`;
const emptyPhases = (): DraftPhase[] => PHASES.map((p) => ({ phase: p.key, lines: [], open: false }));

function formatPln(v: number) {
  return new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN", maximumFractionDigits: 0 }).format(v);
}

// ── Line row ──────────────────────────────────────────────────────────────────

function LineRow({ line, users, onChange, onRemove }: {
  line: DraftLine; users: ActiveUser[];
  onChange: (l: DraftLine) => void; onRemove: () => void;
}) {
  return (
    <div className="flex gap-2 items-center py-1.5 flex-wrap">
      <select
        value={line.userId}
        onChange={(e) => {
          const uid = e.target.value;
          const u = users.find((u) => u.id === uid);
          onChange({ ...line, userId: uid, roleLabel: u ? `${u.fullName}` : line.roleLabel });
        }}
        className="ip-input text-xs" style={{ padding: "0.25rem 0.4rem", width: 210 }}
      >
        <option value="">— rola ręczna —</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.fullName} · {ROLE_LABEL[u.systemRole] ?? u.systemRole}
          </option>
        ))}
      </select>

      {/* Manual label shown when no user selected */}
      {line.userId === "" && (
        <input value={line.roleLabel} onChange={(e) => onChange({ ...line, roleLabel: e.target.value })}
          placeholder="Nazwa roli" className="ip-input text-xs"
          style={{ padding: "0.25rem 0.4rem", width: 130 }} />
      )}

      <div className="flex items-center gap-1">
        <input type="number" min="1" max="9999" value={line.hoursPlanned || ""}
          onChange={(e) => onChange({ ...line, hoursPlanned: parseInt(e.target.value) || 0 })}
          placeholder="0" className="ip-input text-xs font-mono"
          style={{ padding: "0.25rem 0.4rem", width: 65, textAlign: "right" }} />
        <span className="text-xs" style={{ color: "var(--text-3)" }}>h</span>
      </div>

      <span className="text-xs ml-1" style={{ color: "var(--text-3)", minWidth: 90 }}>
        koszt po zapisie
      </span>

      <button type="button" onClick={onRemove} className="text-sm ml-auto"
        style={{ color: "var(--s-blocked-fg)" }} title="Usuń">✕</button>
    </div>
  );
}

// ── Phase accordion ───────────────────────────────────────────────────────────

function PhaseAccordion({ ph, users, onChange }: {
  ph: DraftPhase; users: ActiveUser[];
  onChange: (ph: DraftPhase) => void;
}) {
  const phLabel = PHASES.find((p) => p.key === ph.phase)?.label ?? ph.phase;
  const totalH  = ph.lines.reduce((s, l) => s + (l.hoursPlanned || 0), 0);

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--border)" }}>
      <button type="button" onClick={() => onChange({ ...ph, open: !ph.open })}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-left transition-colors"
        style={{ background: ph.open ? "var(--surface)" : "var(--bg)" }}>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: "var(--text-3)" }}>{ph.open ? "▼" : "▶"}</span>
          <span style={{ color: "var(--text-1)" }}>{phLabel}</span>
          {ph.lines.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: "var(--surface-2)", color: "var(--text-3)" }}>
              {ph.lines.length} os.
            </span>
          )}
        </div>
        <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>
          {totalH > 0 ? `${totalH} h` : ph.lines.length === 0 ? "pusta" : ""}
        </span>
      </button>

      {ph.open && (
        <div className="px-4 pb-3 pt-2" style={{ borderTop: "1px solid var(--border)", background: "var(--surface)" }}>
          {ph.lines.length > 0 && (
            <div className="flex gap-2 pb-1 text-xs mb-0.5" style={{ color: "var(--text-3)" }}>
              <span style={{ width: 210 }}>Pracownik / Rola</span>
              <span style={{ width: 130 }}>Etykieta</span>
              <span style={{ width: 65, textAlign: "right" }}>Godz.</span>
            </div>
          )}

          {ph.lines.map((l, i) => (
            <LineRow key={l.key} line={l} users={users}
              onChange={(updated) => {
                const lines = [...ph.lines]; lines[i] = updated;
                onChange({ ...ph, lines });
              }}
              onRemove={() => onChange({ ...ph, lines: ph.lines.filter((_, idx) => idx !== i) })} />
          ))}

          <button type="button"
            onClick={() => onChange({ ...ph, lines: [...ph.lines, { key: genKey(), userId: "", roleLabel: "", hoursPlanned: 0 }] })}
            className="mt-2 text-xs font-medium" style={{ color: "var(--accent)" }}>
            + Dodaj osobę do fazy
          </button>
        </div>
      )}
    </div>
  );
}

// ── Saved scenario card ───────────────────────────────────────────────────────

function ScenarioCard({ s }: { s: SavedScenario }) {
  const [expanded, setExpanded] = useState(false);
  const rawCost   = s.totalCostPln / (1 + s.overheadPct / 100);
  const marginPln = s.totalPricePln - s.totalCostPln;

  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
      {/* Header */}
      <div className="flex justify-between items-start p-4" style={{ background: "var(--surface)" }}>
        <div>
          <p className="text-sm font-semibold mb-0.5" style={{ color: "var(--text-1)" }}>{s.name}</p>
          <p className="text-xs" style={{ color: "var(--text-3)" }}>
            Marża {s.targetMarginPct}% · Narzut {s.overheadPct}%
            · {new Date(s.createdAt).toLocaleDateString("pl-PL")}
          </p>
        </div>
        <div className="text-right shrink-0 ml-4">
          <p className="text-lg font-bold" style={{ color: "var(--accent)" }}>{formatPln(s.totalPricePln)}</p>
          <p className="text-xs" style={{ color: "var(--text-3)" }}>Cena ofertowa</p>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-4 text-xs text-center py-2"
        style={{ borderTop: "1px solid var(--border)", background: "var(--bg)" }}>
        {[
          { label: "Koszt rbh",  val: formatPln(rawCost) },
          { label: "z narzutem", val: formatPln(s.totalCostPln) },
          { label: "Marża PLN",  val: formatPln(marginPln) },
          { label: "Marża %",    val: `${s.targetMarginPct}%` },
        ].map((c) => (
          <div key={c.label} className="px-2 py-1">
            <p style={{ color: "var(--text-3)" }}>{c.label}</p>
            <p className="font-semibold mt-0.5" style={{ color: "var(--text-2)" }}>{c.val}</p>
          </div>
        ))}
      </div>

      {/* Expandable breakdown */}
      <div style={{ borderTop: "1px solid var(--border)" }}>
        <button type="button" onClick={() => setExpanded(!expanded)}
          className="w-full text-xs px-4 py-2 text-left transition-colors"
          style={{ color: "var(--text-3)", background: "var(--bg)" }}>
          {expanded ? "▲ Ukryj breakdown faz" : `▶ Breakdown (${s.phases.length} fazy/faz)`}
        </button>

        {expanded && s.phases.map((ph) => (
          <div key={ph.id} style={{ borderTop: "1px solid var(--border)" }}>
            <div className="flex justify-between items-center px-4 py-2"
              style={{ background: "var(--surface-2)" }}>
              <p className="text-xs font-semibold" style={{ color: "var(--text-2)" }}>
                {PHASES.find((p) => p.key === ph.phase)?.label ?? ph.phase}
              </p>
              <p className="text-xs font-bold font-mono" style={{ color: "var(--text-1)" }}>
                {formatPln(ph.phaseCostPln)}
              </p>
            </div>
            {ph.lines.map((l) => (
              <div key={l.id} className="flex justify-between items-center px-4 py-1.5 text-xs"
                style={{ background: "var(--bg)", borderTop: "1px solid var(--border)" }}>
                <span style={{ color: "var(--text-2)" }}>{l.roleLabel}</span>
                <div className="flex gap-4 items-center">
                  <span style={{ color: "var(--text-3)" }}>{l.hoursPlanned} h</span>
                  <span className="font-mono font-semibold" style={{ color: "var(--text-1)" }}>
                    {formatPln(l.lineCostPln)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function PricingTab({ leads, users }: { leads: Lead[]; users: ActiveUser[] }) {
  const [selectedLead,    setSelectedLead]    = useState("");
  const [scenarioName,    setScenarioName]    = useState("Wariant Bazowy");
  const [targetMarginPct, setTargetMarginPct] = useState(35);
  const [overheadPct,     setOverheadPct]     = useState(20);
  const [phases,          setPhases]          = useState<DraftPhase[]>(emptyPhases);
  const [notes,           setNotes]           = useState("");
  const [saving,          setSaving]          = useState(false);
  const [error,           setError]           = useState("");
  const [scenarios,       setScenarios]       = useState<SavedScenario[]>([]);
  const [loadingScenarios, setLoadingScenarios] = useState(false);

  const totalHours = phases.reduce((s, ph) => s + ph.lines.reduce((ls, l) => ls + (l.hoursPlanned || 0), 0), 0);
  const usedPhases = phases.filter((p) => p.lines.length > 0);
  const lead       = leads.find((l) => l.id === selectedLead);

  useEffect(() => {
    if (!selectedLead) { setScenarios([]); return; }
    setLoadingScenarios(true);
    fetch(`/api/finances/pricing/${selectedLead}`)
      .then((r) => r.json())
      .then((d: unknown) => {
        setScenarios(Array.isArray(d) ? (d as SavedScenario[]) : []);
        setLoadingScenarios(false);
      });
  }, [selectedLead]);

  function reset() {
    setScenarioName("Wariant Bazowy"); setTargetMarginPct(35);
    setOverheadPct(20); setPhases(emptyPhases()); setNotes(""); setError("");
  }

  function updatePhase(i: number, ph: DraftPhase) {
    setPhases((prev) => prev.map((p, idx) => (idx === i ? ph : p)));
  }

  async function save() {
    if (!selectedLead) { setError("Wybierz Lead."); return; }
    if (usedPhases.length === 0) { setError("Dodaj co najmniej jedną osobę do dowolnej fazy."); return; }

    for (const ph of usedPhases) {
      for (const l of ph.lines) {
        if (!l.roleLabel.trim()) { setError("Wypełnij etykietę roli dla każdej linii."); return; }
        if ((l.hoursPlanned || 0) <= 0) { setError(`Liczba godzin musi być > 0 (${l.roleLabel}).`); return; }
      }
    }

    setSaving(true); setError("");
    const res = await fetch("/api/finances/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadId: selectedLead, name: scenarioName || "Scenariusz",
        targetMarginPct, overheadPct, notes: notes || null,
        phases: usedPhases.map((ph) => ({
          phase: ph.phase,
          lines: ph.lines.map((l) => ({
            userId:       l.userId || null,
            roleLabel:    l.roleLabel,
            hoursPlanned: l.hoursPlanned,
            // No rate — server fetches from User.hourlyCostRatePln
          })),
        })),
      }),
    });
    setSaving(false);

    if (res.ok) {
      const saved = await res.json() as SavedScenario;
      setScenarios((prev) => [saved, ...prev]);
      reset();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Błąd zapisu.");
    }
  }

  return (
    <div className="space-y-6 max-w-5xl">

      {/* ── Form row ──────────────────────────────────────────────────────── */}
      <div className="flex gap-6 items-start">

        {/* Left: form */}
        <div className="flex-1 min-w-0 space-y-4">

          {/* Lead + params */}
          <div className="ip-surface p-5 space-y-4">
            <h2 className="text-sm font-semibold" style={{ color: "var(--text-2)" }}>Nowy scenariusz wyceny</h2>

            <div>
              <label className="ip-label block mb-1.5">Lead / Szansa sprzedażowa *</label>
              <select value={selectedLead}
                onChange={(e) => { setSelectedLead(e.target.value); reset(); }}
                className="ip-input" style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem" }}>
                <option value="">Wybierz lead…</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.id} — {l.title}
                    {l.estimatedValuePln ? ` (CRM: ${formatPln(l.estimatedValuePln)})` : ""}
                    {" · "}{LEAD_STATUS_LABEL[l.status] ?? l.status}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <label className="ip-label block mb-1.5">Nazwa scenariusza</label>
                <input value={scenarioName} onChange={(e) => setScenarioName(e.target.value)}
                  className="ip-input" style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem" }} />
              </div>
              <div>
                <label className="ip-label block mb-1.5">Marża docelowa %</label>
                <input type="number" min="1" max="99" value={targetMarginPct}
                  onChange={(e) => setTargetMarginPct(parseInt(e.target.value) || 35)}
                  className="ip-input font-mono" style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem" }} />
              </div>
              <div>
                <label className="ip-label block mb-1.5">Narzut ogólny %</label>
                <input type="number" min="0" max="100" value={overheadPct}
                  onChange={(e) => setOverheadPct(parseInt(e.target.value) || 0)}
                  className="ip-input font-mono" style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem" }} />
              </div>
            </div>
          </div>

          {/* Phase accordion */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <p className="text-sm font-medium" style={{ color: "var(--text-2)" }}>
                Fazy projektu
                {usedPhases.length > 0 && (
                  <span className="ml-2 text-xs font-normal" style={{ color: "var(--text-3)" }}>
                    {usedPhases.length} aktywnych · {totalHours} h
                  </span>
                )}
              </p>
              <button type="button" onClick={reset} className="text-xs" style={{ color: "var(--text-3)" }}>
                Wyczyść wszystko
              </button>
            </div>

            <div className="space-y-2">
              {phases.map((ph, i) => (
                <PhaseAccordion key={ph.phase} ph={ph} users={users}
                  onChange={(updated) => updatePhase(i, updated)} />
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="ip-label block mb-1.5">Uwagi (opcjonalnie)</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
              rows={2} placeholder="Założenia, ryzyka, ograniczenia…"
              className="ip-input" style={{ padding: "0.375rem 0.5rem", fontSize: "0.8125rem", resize: "vertical" }} />
          </div>

          {error && (
            <p className="text-xs px-3 py-2 rounded"
              style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
              {error}
            </p>
          )}

          <div className="flex gap-3 items-center">
            <button type="button" onClick={save} disabled={saving || !selectedLead}
              className="ip-btn-primary">
              {saving ? "Przeliczam i zapisuję…" : "Przelicz i zapisz scenariusz"}
            </button>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>
              Stawki rbh pobierane server-side — nie widoczne w UI
            </p>
          </div>
        </div>

        {/* Right: sticky summary sidebar */}
        <div className="w-72 shrink-0 sticky top-4 space-y-3">
          <div className="ip-surface p-4">
            <p className="text-sm font-semibold mb-3" style={{ color: "var(--text-2)" }}>Podgląd (godziny)</p>

            {usedPhases.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-3)" }}>
                Dodaj osoby do faz, aby zobaczyć podgląd.
              </p>
            ) : (
              <>
                {usedPhases.map((ph) => {
                  const phH = ph.lines.reduce((s, l) => s + (l.hoursPlanned || 0), 0);
                  return (
                    <div key={ph.phase} className="mb-2">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium" style={{ color: "var(--text-2)" }}>
                          {PHASES.find((p) => p.key === ph.phase)?.label}
                        </span>
                        <span className="font-mono" style={{ color: "var(--text-3)" }}>{phH} h</span>
                      </div>
                      {ph.lines.map((l, i) => (
                        <div key={i} className="flex justify-between text-xs py-0.5 pl-2">
                          <span className="truncate mr-1" style={{ color: "var(--text-3)" }}>
                            {l.roleLabel || "—"}
                          </span>
                          <span className="font-mono shrink-0" style={{ color: "var(--text-3)" }}>
                            {l.hoursPlanned || 0} h
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })}

                <div className="pt-3 mt-1" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="flex justify-between text-sm font-semibold">
                    <span style={{ color: "var(--text-2)" }}>Razem</span>
                    <span className="font-mono" style={{ color: "var(--text-1)" }}>{totalHours} h</span>
                  </div>
                  <p className="text-xs mt-2" style={{ color: "var(--text-3)" }}>
                    Marża {targetMarginPct}% · Narzut {overheadPct}%
                  </p>
                  <p className="text-xs mt-1 italic" style={{ color: "var(--text-3)" }}>
                    Koszt i cena — wyliczone po zapisie
                  </p>
                </div>
              </>
            )}
          </div>

          {lead?.estimatedValuePln && (
            <div className="ip-surface p-4">
              <p className="text-xs mb-1" style={{ color: "var(--text-3)" }}>Szacunek w CRM</p>
              <p className="text-sm font-bold" style={{ color: "var(--text-1)" }}>
                {formatPln(lead.estimatedValuePln)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Saved scenarios ────────────────────────────────────────────────── */}
      {selectedLead && (
        <div>
          <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--text-2)" }}>
            Zapisane scenariusze dla tego leada
          </h3>
          {loadingScenarios && (
            <p className="text-sm" style={{ color: "var(--text-3)" }}>Ładuję…</p>
          )}
          {!loadingScenarios && scenarios.length === 0 && (
            <p className="text-sm" style={{ color: "var(--text-3)" }}>
              Brak scenariuszy. Wypełnij formularz i kliknij &quot;Przelicz i zapisz&quot;.
            </p>
          )}
          <div className="space-y-4">
            {scenarios.map((s) => <ScenarioCard key={s.id} s={s} />)}
          </div>
        </div>
      )}
    </div>
  );
}
