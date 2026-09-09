"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import FormError from "@/components/FormError";
import { ROLE_LABEL } from "@/constants/dictionary";

type Member = { user: { id: string; fullName: string; systemRole: string } };
type AssignedProject = { project: { id: string; name: string; status: string } };
type Team = {
  id: string; name: string; updatedAt?: string;
  leaderId?: string | null;
  leader?: { id: string; fullName: string } | null;
  members: Member[];
  projects?: AssignedProject[];
  _count: { projects: number };
};
type User = { id: string; fullName: string; systemRole: string };

// Only users who can be a team leader (PROJECT_COORDINATOR or higher)
const LEADER_ROLES = ["BOARD_OWNER", "COO", "PROJECT_COORDINATOR"];
type Project = { id: string; name: string };

function UserMultiSelect({ users, selected, onChange }: {
  users: User[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  function toggle(id: string) {
    onChange(selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id]);
  }

  return (
    <div className="space-y-1 max-h-52 overflow-y-auto rounded-lg p-2" style={{ border: "1px solid var(--border)", background: "var(--surface)" }}>
      {users.map((user) => {
        const checked = selected.includes(user.id);
        return (
          <label key={user.id}
            className="flex items-center gap-3 px-2 py-1.5 rounded cursor-pointer transition-colors"
            style={{ background: checked ? "var(--s-inprog)" : "transparent" }}>
            <input type="checkbox" checked={checked} onChange={() => toggle(user.id)} className="accent-blue-600" />
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{ background: "var(--border-2)", color: "var(--text-1)" }}>
              {user.fullName.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-sm" style={{ color: checked ? "var(--s-inprog-fg)" : "var(--text-1)" }}>{user.fullName}</p>
              <p className="text-xs" style={{ color: checked ? "var(--s-inprog-fg)" : "var(--text-3)", opacity: 0.8 }}>
                {ROLE_LABEL[user.systemRole] ?? user.systemRole}
              </p>
            </div>
          </label>
        );
      })}
    </div>
  );
}

function CreateTeamForm({ users, onCreated }: { users: User[]; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);

  const eligibleLeaders = users.filter((u) => LEADER_ROLES.includes(u.systemRole));

  const fieldErrors = {
    name:    touched && !name.trim()    ? "Nazwa zespołu jest wymagana."                              : "",
    leader:  touched && !leaderId       ? "Lider Zespołu jest wymagany — wybierz Koordynatora."       : "",
    members: touched && selectedIds.length === 0 ? "Wybierz co najmniej jednego członka zespołu."    : "",
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!name.trim() || !leaderId || selectedIds.length === 0) return;
    setSaving(true);
    setError("");
    const res = await fetch("/api/admin/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, leaderId, userIds: selectedIds }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setError(d.error ?? "Błąd zapisu."); return; }
    setName(""); setLeaderId(""); setSelectedIds([]);
    onCreated();
  }

  return (
    <form onSubmit={submit} className="ip-surface p-5 space-y-4">
      <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>Nowy zespół</p>

      {/* Nazwa */}
      <div>
        <label className="ip-label block mb-1.5">Nazwa zespołu *</label>
        <input
          value={name} onChange={(e) => setName(e.target.value)}
          placeholder="np. Zespół Konkursowy, Projekt Wykonawczy Wola"
          className="ip-input"
          style={fieldErrors.name ? { borderColor: "var(--s-blocked-fg)" } : undefined}
        />
        {fieldErrors.name && <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>{fieldErrors.name}</p>}
      </div>

      {/* Lider Zespołu — WYMAGANY */}
      <div>
        <label className="ip-label block mb-1.5">
          Lider Zespołu (Koordynator) *
        </label>
        <select
          value={leaderId}
          onChange={(e) => setLeaderId(e.target.value)}
          className="ip-input"
          style={fieldErrors.leader ? { borderColor: "var(--s-blocked-fg)" } : undefined}
        >
          <option value="">Wybierz Koordynatora Projektu…</option>
          {eligibleLeaders.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName} — {ROLE_LABEL[u.systemRole] ?? u.systemRole}
            </option>
          ))}
        </select>
        {fieldErrors.leader && (
          <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>{fieldErrors.leader}</p>
        )}
        {eligibleLeaders.length === 0 && (
          <p className="text-xs mt-1 px-3 py-2 rounded" style={{ background: "var(--s-verify)", color: "var(--s-verify-fg)" }}>
            Brak użytkowników z rolą Koordynatora. Zmień rolę pracownika w sekcji Pracownicy przed tworzeniem zespołu.
          </p>
        )}
        {leaderId && (
          <p className="text-xs mt-1" style={{ color: "var(--s-done-fg)" }}>
            ✓ Lider ponosi pełną odpowiedzialność za projekty tego zespołu i jako jedyny może zamykać zadania.
          </p>
        )}
      </div>

      {/* Członkowie */}
      <div>
        <label className="ip-label block mb-1.5">
          Członkowie zespołu * ({selectedIds.length} wybranych)
        </label>
        <UserMultiSelect users={users} selected={selectedIds} onChange={setSelectedIds} />
        {fieldErrors.members && (
          <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>{fieldErrors.members}</p>
        )}
      </div>

      <FormError message={error} />

      <button
        type="submit"
        disabled={saving || eligibleLeaders.length === 0}
        className="ip-btn-primary"
      >
        {saving ? "Tworzę zespół…" : "Utwórz zespół"}
      </button>
    </form>
  );
}

function TeamCard({ team, users, projects, onUpdated }: {
  team: Team; users: User[]; projects: Project[]; onUpdated: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(team.name);
  const [editLeaderId, setEditLeaderId] = useState(team.leaderId ?? "");
  const [selectedIds, setSelectedIds] = useState<string[]>(team.members.map((m) => m.user.id));
  const eligibleLeaders = users.filter((u) => LEADER_ROLES.includes(u.systemRole));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [assignProject, setAssignProject] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [unassigningId, setUnassigningId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [assignResult, setAssignResult] = useState<string | null>(null);

  async function saveEdit() {
    if (!name.trim() || !editLeaderId || selectedIds.length === 0) {
      setError("Nazwa, Lider Zespołu i co najmniej jeden członek są wymagane.");
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/admin/teams/${team.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, leaderId: editLeaderId, userIds: selectedIds }),
    });
    setSaving(false);
    if (!res.ok) { const d = await res.json(); setError(d.error ?? "Błąd zapisu."); return; }
    setEditing(false);
    onUpdated();
  }

  async function deleteTeam() {
    if (!confirm(`Usunąć zespół „${team.name}"? Członkowie nie zostaną usunięci z systemu.`)) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/teams/${team.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) { const d = await res.json(); setError(d.error ?? "Błąd usuwania."); return; }
    onUpdated();
  }

  async function unassignProject(projectId: string, projectName: string) {
    if (!confirm(`Odpiąć projekt „${projectName}" od zespołu „${team.name}"?`)) return;
    setUnassigningId(projectId);
    setError("");
    const res = await fetch(`/api/admin/teams/${team.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId }),
    });
    setUnassigningId(null);
    if (!res.ok) { const d = await res.json(); setError(d.error ?? "Błąd odpinania."); return; }
    onUpdated();
  }

  async function assignToProject() {
    if (!assignProject) return;
    setAssigning(true);
    setAssignResult(null);
    const res = await fetch(`/api/admin/teams/${team.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: assignProject }),
    });
    setAssigning(false);
    const d = await res.json();
    if (!res.ok) { setError(d.error ?? "Błąd przypisania."); return; }
    setAssignResult(`✓ Zespół przypisany do projektu. ${d.assignedUsers} pracowników uzyska dostęp.`);
    setAssignProject("");
    router.refresh();
  }

  return (
    <div className="ip-surface p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0">
          {editing ? (
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="ip-input text-base font-medium mb-2" />
          ) : (
            <h3 className="text-base font-medium" style={{ color: "var(--text-1)" }}>{team.name}</h3>
          )}
          {/* Leader display / edit */}
          {editing ? (
            <div className="mb-2">
              <label className="ip-label block mb-1">Lider Zespołu *</label>
              <select
                value={editLeaderId}
                onChange={(e) => setEditLeaderId(e.target.value)}
                className="ip-input text-xs"
                style={{ padding: "0.375rem 0.5rem", borderColor: !editLeaderId ? "var(--s-blocked-fg)" : undefined }}
              >
                <option value="">Wybierz Koordynatora…</option>
                {eligibleLeaders.map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName} — {ROLE_LABEL[u.systemRole] ?? u.systemRole}</option>
                ))}
              </select>
              {!editLeaderId && <p className="text-xs mt-1" style={{ color: "var(--s-blocked-fg)" }}>Lider jest wymagany.</p>}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ background: "var(--s-inprog)", color: "var(--s-inprog-fg)" }}>
                Lider
              </span>
              <span className="text-xs" style={{ color: "var(--text-2)" }}>
                {team.leader?.fullName ?? eligibleLeaders.find((u) => u.id === team.leaderId)?.fullName ?? "—"}
              </span>
            </div>
          )}
          <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>
            {team.members.length} członków · {team._count.projects} projektów
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing((v) => !v)}
            className="ip-btn-ghost text-xs"
            style={{ padding: "0.25rem 0.625rem" }}
          >
            {editing ? "Anuluj" : "Edytuj"}
          </button>
          <button
            onClick={deleteTeam}
            disabled={deleting}
            className="text-xs transition-opacity hover:opacity-70"
            style={{ color: "var(--s-blocked-fg)" }}
          >
            {deleting ? "…" : "Usuń"}
          </button>
        </div>
      </div>

      {/* Members */}
      {editing ? (
        <div className="mb-4">
          <label className="ip-label block mb-1.5">Członkowie ({selectedIds.length})</label>
          <UserMultiSelect users={users} selected={selectedIds} onChange={setSelectedIds} />
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {team.members.map((m) => (
            <span key={m.user.id}
              className="flex items-center gap-1.5 text-xs px-2 py-1 rounded-full"
              style={{ background: "var(--surface-2)", color: "var(--text-2)" }}>
              <span className="w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: "var(--border-2)", color: "var(--text-1)" }}>
                {m.user.fullName.charAt(0)}
              </span>
              {m.user.fullName}
            </span>
          ))}
        </div>
      )}

      {editing && (
        <button onClick={saveEdit} disabled={saving} className="ip-btn-primary mb-4">
          {saving ? "Zapisuję…" : "Zapisz zmiany"}
        </button>
      )}

      {/* Assigned projects + unassign */}
      {!editing && (
        <div className="pt-3" style={{ borderTop: "1px solid var(--border)" }}>

          {/* Lista przypisanych projektów */}
          {(team.projects ?? []).length > 0 && (
            <div className="mb-4">
              <p className="ip-label mb-2">Przypisane projekty ({team.projects?.length})</p>
              <div className="space-y-1.5">
                {(team.projects ?? []).map(({ project: p }) => (
                  <div key={p.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg"
                    style={{ background: "var(--surface-2)" }}>
                    <div className="min-w-0">
                      <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{p.id}</span>
                      <span className="text-sm ml-2 font-medium truncate" style={{ color: "var(--text-1)" }}>{p.name}</span>
                    </div>
                    <button
                      onClick={() => unassignProject(p.id, p.name)}
                      disabled={unassigningId === p.id}
                      className="text-xs ml-3 shrink-0 hover:underline transition-opacity"
                      style={{ color: "var(--s-blocked-fg)" }}
                    >
                      {unassigningId === p.id ? "…" : "Odepnij"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Przypisz nowy projekt */}
          <p className="ip-label mb-2">Przypisz do projektu</p>
          <div className="flex gap-2">
            <select
              value={assignProject}
              onChange={(e) => setAssignProject(e.target.value)}
              className="ip-input text-xs flex-1"
              style={{ padding: "0.375rem 0.5rem" }}
            >
              <option value="">Wybierz projekt…</option>
              {projects
                .filter((p) => !(team.projects ?? []).some((ap) => ap.project.id === p.id))
                .map((p) => <option key={p.id} value={p.id}>{p.id} — {p.name}</option>)}
            </select>
            <button
              onClick={assignToProject}
              disabled={!assignProject || assigning}
              className="ip-btn-primary text-xs shrink-0"
              style={{ padding: "0.375rem 0.75rem" }}
            >
              {assigning ? "…" : "Przypisz →"}
            </button>
          </div>
          {assignResult && (
            <p className="text-xs mt-2 font-medium" style={{ color: "var(--s-done-fg)" }}>{assignResult}</p>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs px-3 py-1.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>{error}</p>}
    </div>
  );
}

export default function AdminTeamsClient({ teams, users, projects }: {
  teams: Team[]; users: User[]; projects: Project[];
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-sm" style={{ color: "var(--text-3)" }}>{teams.length} zespołów</p>
        <button onClick={() => setShowCreate((v) => !v)} className="ip-btn-primary">
          {showCreate ? "Anuluj" : "+ Nowy zespół"}
        </button>
      </div>

      {showCreate && (
        <CreateTeamForm users={users} onCreated={() => { setShowCreate(false); router.refresh(); }} />
      )}

      <div className="grid gap-4">
        {teams.length === 0 && !showCreate && (
          <div className="ip-surface p-10 text-center">
            <p className="text-sm" style={{ color: "var(--text-3)" }}>
              Brak zespołów. Kliknij „Nowy zespół" aby zdefiniować pierwszy.
            </p>
          </div>
        )}
        {teams.map((team) => (
          <TeamCard key={team.id} team={team} users={users} projects={projects} onUpdated={() => router.refresh()} />
        ))}
      </div>
    </div>
  );
}
