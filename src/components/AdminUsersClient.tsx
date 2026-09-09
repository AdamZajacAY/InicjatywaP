"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormError, { FieldHint } from "@/components/FormError";
import { ROLE_LABEL, ROLE_DESCRIPTION } from "@/constants/dictionary";

const ROLES = [
  "BOARD_OWNER", "COO", "BD_LEADER", "PROJECT_COORDINATOR", "ARCHITECT", "QUALITY_CONTROLLER",
] as const;

type User = {
  id: string; fullName: string; email: string; systemRole: string;
  hourlyCostRatePln: number | null; dailyCapacityHours: number;
  isActive: boolean; createdAt: string;
};

function RoleBadge({ role }: { role: string }) {
  return (
    <span className="text-xs px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
      {ROLE_LABEL[role] ?? role}
    </span>
  );
}

function CreateUserForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState({
    fullName: "", email: "", systemRole: "ARCHITECT",
    hourlyCostRatePln: "", dailyCapacityHours: "6.5",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ name: string; email: string; tempPassword: string } | null>(null);
  const [touched, setTouched] = useState(false);

  const fieldErrors = {
    fullName: touched && !form.fullName.trim() ? "Imię i Nazwisko jest wymagane." : "",
    email: touched && !form.email.trim() ? "Adres e-mail jest wymagany." : "",
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!form.fullName.trim() || !form.email.trim()) return;
    setSaving(true);
    setError("");

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    setSaving(false);
    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? "Nie udało się utworzyć konta.");
      return;
    }

    setCreated({ name: data.user.fullName, email: data.user.email, tempPassword: data.tempPassword });
    onCreated();
  }

  if (created) {
    return (
      <div className="ip-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="text-lg">✓</span>
          <p className="font-medium" style={{ color: "var(--s-done-fg)" }}>Konto utworzone pomyślnie</p>
        </div>
        <div className="p-4 rounded-lg space-y-2" style={{ background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>
          <p className="text-sm font-semibold">Tymczasowe hasło — przekaż pracownikowi jednorazowo:</p>
          <p className="text-lg font-mono font-bold tracking-widest">{created.tempPassword}</p>
          <p className="text-xs opacity-75">
            Pracownik: {created.name} ({created.email})<br />
            Po zalogowaniu powinien zmienić hasło w ustawieniach.<br />
            <span className="font-medium">To hasło nie zostanie wyświetlone ponownie.</span>
          </p>
        </div>
        <button
          onClick={() => setCreated(null)}
          className="ip-btn-primary"
        >
          Dodaj kolejnego pracownika
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="ip-surface p-5 space-y-5">
      <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>Nowe konto pracownika</p>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="ip-label block mb-1.5">Imię i Nazwisko *</label>
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="np. Katarzyna Nowak"
            className="ip-input"
            style={fieldErrors.fullName ? { borderColor: "var(--s-blocked-fg)" } : undefined}
          />
          <FieldHint error={fieldErrors.fullName} message="Tylko litery i myślnik — bez cyfr." />
        </div>
        <div>
          <label className="ip-label block mb-1.5">Służbowy e-mail *</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="k.nowak@inicjatywaprojektowa.pl"
            className="ip-input"
            style={fieldErrors.email ? { borderColor: "var(--s-blocked-fg)" } : undefined}
          />
          <FieldHint error={fieldErrors.email} message="Musi być unikalny w systemie." />
        </div>
        <div className="col-span-2">
          <label className="ip-label block mb-1.5">Rola w systemie *</label>
          <select
            value={form.systemRole}
            onChange={(e) => setForm({ ...form, systemRole: e.target.value })}
            className="ip-input"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r]} — {ROLE_DESCRIPTION[r]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="ip-label block mb-1.5">Stawka godzinowa kosztowa (PLN)</label>
          <input
            type="number" min="0" step="0.01"
            value={form.hourlyCostRatePln}
            onChange={(e) => setForm({ ...form, hourlyCostRatePln: e.target.value })}
            placeholder="np. 85.00"
            className="ip-input"
          />
          <FieldHint message="Koszt rbh dla firmy. Widoczny tylko dla Zarządu i COO." />
        </div>
        <div>
          <label className="ip-label block mb-1.5">Dostępność dzienna (h)</label>
          <input
            type="number" min="1" max="12" step="0.5"
            value={form.dailyCapacityHours}
            onChange={(e) => setForm({ ...form, dailyCapacityHours: e.target.value })}
            className="ip-input"
          />
          <FieldHint message="Domyślnie 6,5h efektywnej pracy dziennie." />
        </div>
      </div>

      <FormError message={error} />

      <button type="submit" disabled={saving} className="ip-btn-primary">
        {saving ? "Tworzę konto…" : "Utwórz konto"}
      </button>
    </form>
  );
}

function EditRoleRow({ user, onUpdated, currentUserId }: { user: User; onUpdated: () => void; currentUserId: string }) {
  const [role, setRole] = useState(user.systemRole);
  const [rate, setRate] = useState(user.hourlyCostRatePln ? String(user.hourlyCostRatePln) : "");
  const [active, setActive] = useState(user.isActive);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const isDirty = role !== user.systemRole || rate !== String(user.hourlyCostRatePln ?? "") || active !== user.isActive;

  async function save() {
    setSaving(true);
    setError("");
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemRole: role, hourlyCostRatePln: rate || null, isActive: active }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json();
      setError(d.error ?? "Błąd zapisu.");
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    onUpdated();
  }

  return (
    <div className="py-4" style={{ borderBottom: "1px solid var(--border)" }}>
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
          style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
          {user.fullName.charAt(0)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <p className="font-medium text-sm" style={{ color: "var(--text-1)" }}>{user.fullName}</p>
            {!user.isActive && (
              <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
                Nieaktywny
              </span>
            )}
          </div>
          <p className="text-xs" style={{ color: "var(--text-3)" }}>{user.email}</p>
        </div>

        {/* Role select */}
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="ip-input text-xs"
          style={{ width: "200px", padding: "0.375rem 0.5rem" }}
        >
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>

        {/* Hourly rate */}
        <input
          type="number" min="0" step="0.01"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          placeholder="PLN/h"
          className="ip-input text-xs"
          style={{ width: "90px", padding: "0.375rem 0.5rem" }}
        />

        {/* Active toggle */}
        <label className="flex items-center gap-1.5 text-xs cursor-pointer shrink-0" style={{ color: "var(--text-3)" }}>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            disabled={user.id === currentUserId}
            className="accent-blue-600"
          />
          Aktywny
        </label>

        {/* Save */}
        {isDirty && (
          <button onClick={save} disabled={saving} className="ip-btn-primary text-xs shrink-0"
            style={{ padding: "0.375rem 0.75rem" }}>
            {saving ? "…" : "Zapisz"}
          </button>
        )}
        {saved && <span className="text-xs shrink-0" style={{ color: "var(--s-done-fg)" }}>✓</span>}
      </div>
      {error && <p className="mt-2 text-xs px-3 py-1.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>{error}</p>}
    </div>
  );
}

// ── GDPR Panel ────────────────────────────────────────────────────────────────

function GdprPanel({ users, currentUserId }: { users: User[]; currentUserId: string }) {
  const [selectedUserId, setSelectedUserId] = useState("");
  const [reason,         setReason]         = useState("");
  const [busy,           setBusy]           = useState(false);
  const [msg,            setMsg]            = useState("");
  const [error,          setError]          = useState("");
  const router = useRouter();

  async function exportData(userId: string) {
    window.open(`/api/gdpr/export?userId=${userId}`, "_blank");
  }

  async function anonymize() {
    if (!selectedUserId || !reason.trim()) {
      setError("Wybierz użytkownika i podaj powód anonimizacji."); return;
    }
    if (!confirm(`Czy na pewno chcesz zanonimizować dane użytkownika?\nTej operacji nie można cofnąć.`)) return;
    setBusy(true); setError(""); setMsg("");
    const res = await fetch("/api/gdpr/anonymize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: selectedUserId, reason }),
    });
    setBusy(false);
    if (res.ok) {
      setMsg("Dane zostały zanonimizowane zgodnie z RODO Art. 17.");
      setSelectedUserId(""); setReason("");
      router.refresh();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Błąd anonimizacji.");
    }
  }

  return (
    <div className="ip-surface p-5 space-y-4">
      <div>
        <p className="text-sm font-semibold mb-0.5" style={{ color: "var(--text-1)" }}>Panel RODO</p>
        <p className="text-xs" style={{ color: "var(--text-3)" }}>
          Eksport danych (Art. 20) i anonimizacja (Art. 17) — tylko Zarząd.
        </p>
      </div>

      {/* Export section */}
      <div>
        <p className="ip-label mb-2">Eksport danych użytkownika (Art. 20)</p>
        <div className="flex gap-2 flex-wrap">
          <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}
            className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", flex: 1, minWidth: 200 }}>
            <option value="">Wybierz użytkownika…</option>
            {users.filter((u) => u.id !== currentUserId).map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>
            ))}
          </select>
          <button type="button"
            onClick={() => selectedUserId && exportData(selectedUserId)}
            disabled={!selectedUserId}
            className="ip-btn-primary text-xs">
            Pobierz JSON
          </button>
          <a href="/api/gdpr/export" download
            className="ip-btn-primary text-xs flex items-center">
            Eksport własnych danych
          </a>
        </div>
      </div>

      {/* Anonymize section */}
      <div style={{ borderTop: "1px solid var(--border)", paddingTop: "1rem" }}>
        <p className="ip-label mb-2">Anonimizacja danych (Art. 17 — prawo do bycia zapomnianym)</p>
        <div className="space-y-2">
          <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}
            className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: "100%" }}>
            <option value="">Wybierz użytkownika do anonimizacji…</option>
            {users.filter((u) => u.id !== currentUserId).map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>
            ))}
          </select>
          <input value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder="Powód anonimizacji (wymagany — podstawa prawna, wniosek osoby)"
            className="ip-input text-xs" style={{ padding: "0.3rem 0.5rem", width: "100%" }} />
          {error && <p className="text-xs" style={{ color: "var(--s-blocked-fg)" }}>{error}</p>}
          {msg   && <p className="text-xs" style={{ color: "var(--s-done-fg)" }}>{msg}</p>}
          <button type="button" onClick={anonymize} disabled={busy || !selectedUserId}
            className="text-xs px-3 py-1.5 rounded font-medium"
            style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)", border: "1px solid var(--s-blocked-fg)" }}>
            {busy ? "Anonimizuję…" : "Anonimizuj dane (nieodwracalne)"}
          </button>
        </div>
        <p className="text-xs mt-2" style={{ color: "var(--text-3)" }}>
          ⚠ Operacja usuwa PII (imię, email) ale zachowuje logi czasu pracy dla celów rozliczeniowych.
        </p>
      </div>
    </div>
  );
}

export default function AdminUsersClient({ users: initial, currentUserId, isBoardOwner = false }: { users: User[]; currentUserId: string; isBoardOwner?: boolean }) {
  const router = useRouter();
  const [users, setUsers] = useState(initial);
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: "var(--text-3)" }}>
          {users.filter(u => u.isActive).length} aktywnych · {users.length} łącznie
        </p>
        <button onClick={() => setShowCreate((v) => !v)} className="ip-btn-primary">
          {showCreate ? "Anuluj" : "+ Nowy pracownik"}
        </button>
      </div>

      {showCreate && (
        <CreateUserForm onCreated={() => { setShowCreate(false); router.refresh(); }} />
      )}

      <div className="ip-surface px-5">
        {/* Table header */}
        <div className="flex items-center gap-4 py-2.5" style={{ borderBottom: "1px solid var(--border)" }}>
          <div className="w-9 shrink-0" />
          <p className="ip-label flex-1">Pracownik</p>
          <p className="ip-label" style={{ width: "200px" }}>Rola w systemie</p>
          <p className="ip-label" style={{ width: "90px" }}>PLN/h</p>
          <p className="ip-label" style={{ width: "70px" }}>Status</p>
          <div style={{ width: "60px" }} />
        </div>

        {users.map((user) => (
          <EditRoleRow
            key={user.id}
            user={user}
            currentUserId={currentUserId}
            onUpdated={() => router.refresh()}
          />
        ))}
      </div>

      {isBoardOwner && (
        <GdprPanel users={users} currentUserId={currentUserId} />
      )}
    </div>
  );
}
