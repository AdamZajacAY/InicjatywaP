"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SystemRole } from "@/lib/types";

const COMPANY_TYPE_LABEL: Record<string, string> = {
  DEVELOPER: "Deweloper",
  GENERAL_CONTRACTOR: "Generalny Wykonawca",
  PUBLIC_INSTITUTION: "Instytucja Publiczna",
  SUBCONTRACTOR: "Branżysta",
  SUPPLIER: "Dostawca",
};

type Contact = {
  id: string; fullName: string; position: string;
  phone: string | null; email: string | null; gdprConsent: boolean;
};

type Company = {
  id: string; name: string; taxId: string | null; companyType: string;
  accountManager: { id: string; fullName: string } | null;
  contacts: Contact[];
  _count: { leads: number; projects: number };
};

type BdUser = { id: string; fullName: string };

type Props = { companies: Company[]; bdUsers: BdUser[]; userRole: SystemRole };

function ContactRow({ contact, onDelete, canEdit }: { contact: Contact; onDelete: (id: string) => void; canEdit: boolean }) {
  return (
    <div className="flex items-center gap-4 py-2.5 px-3 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition group">
      <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-xs font-bold text-blue-700 dark:text-blue-300 shrink-0">
        {contact.fullName.charAt(0)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-slate-100">{contact.fullName}</p>
        <p className="text-xs text-gray-400 dark:text-slate-500">{contact.position}</p>
      </div>
      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-slate-400">
        {contact.email && <a href={`mailto:${contact.email}`} className="hover:text-blue-600">{contact.email}</a>}
        {contact.phone && <span>{contact.phone}</span>}
        <span title="Zgoda RODO" className={contact.gdprConsent ? "text-green-600" : "text-gray-300 dark:text-slate-600"}>
          {contact.gdprConsent ? "✓ RODO" : "RODO"}
        </span>
      </div>
      {canEdit && (
        <button onClick={() => onDelete(contact.id)}
          className="opacity-0 group-hover:opacity-100 text-xs text-red-400 hover:text-red-600 transition ml-2">
          Usuń
        </button>
      )}
    </div>
  );
}

function AddContactForm({ companyId, onSaved }: { companyId: string; onSaved: () => void }) {
  const [form, setForm] = useState({ fullName: "", position: "", phone: "", email: "", gdprConsent: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, companyId }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Błąd zapisu kontaktu.");
      return;
    }
    setForm({ fullName: "", position: "", phone: "", email: "", gdprConsent: false });
    onSaved();
  }

  return (
    <form onSubmit={submit} className="mt-3 p-3 rounded-lg space-y-2" style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-semibold mb-2" style={{ color: "var(--text-2)" }}>Dodaj kontakt</p>
      <div className="grid grid-cols-2 gap-2">
        <input required placeholder="Imię i Nazwisko *" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
        <input placeholder="Stanowisko" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}
          className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
        <input placeholder="Telefon (+48…)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="ip-input text-xs" style={{ padding: "0.375rem 0.5rem" }} />
      </div>
      <label className="flex items-center gap-2 text-xs" style={{ color: "var(--text-3)" }}>
        <input type="checkbox" checked={form.gdprConsent} onChange={(e) => setForm({ ...form, gdprConsent: e.target.checked })} className="accent-blue-600" />
        Zgoda RODO na kontakt B2B
      </label>
      {error && <p className="text-xs px-2 py-1.5 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>{error}</p>}
      <button type="submit" disabled={saving} className="ip-btn-primary text-xs">
        {saving ? "Zapisuję…" : "Dodaj kontakt"}
      </button>
    </form>
  );
}

function AddCompanyForm({ bdUsers, onSaved }: { bdUsers: BdUser[]; onSaved: () => void }) {
  const [form, setForm] = useState({ name: "", companyType: "DEVELOPER", taxId: "", accountManagerId: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, taxId: form.taxId || undefined, accountManagerId: form.accountManagerId || undefined }),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Błąd zapisu firmy.");
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={submit} className="ip-surface p-5 mb-4 space-y-4">
      <p className="text-sm font-medium" style={{ color: "var(--text-1)" }}>Nowa firma</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="ip-label block mb-1">Nazwa firmy *</label>
          <input required placeholder="np. Echo Investment" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="ip-input" />
        </div>
        <div>
          <label className="ip-label block mb-1">Typ firmy</label>
          <select value={form.companyType} onChange={(e) => setForm({ ...form, companyType: e.target.value })} className="ip-input">
            {Object.entries(COMPANY_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="ip-label block mb-1">NIP (opcjonalnie)</label>
          <input placeholder="10 cyfr, np. 5261040828" value={form.taxId}
            onChange={(e) => setForm({ ...form, taxId: e.target.value })}
            className="ip-input" />
          <p className="text-xs mt-1" style={{ color: "var(--text-3)" }}>Zostanie zwalidowany (suma kontrolna).</p>
        </div>
        <div className="col-span-2">
          <label className="ip-label block mb-1">Lider Relacji (Account Manager)</label>
          <select value={form.accountManagerId} onChange={(e) => setForm({ ...form, accountManagerId: e.target.value })} className="ip-input">
            <option value="">Nie przypisano</option>
            {bdUsers.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
          </select>
        </div>
      </div>
      {error && (
        <p className="text-xs px-3 py-2 rounded" style={{ background: "var(--s-blocked)", color: "var(--s-blocked-fg)" }}>
          {error}
        </p>
      )}
      <button type="submit" disabled={saving} className="ip-btn-primary">
        {saving ? "Zapisuję…" : "Dodaj firmę"}
      </button>
    </form>
  );
}

export default function CompanyList({ companies: initial, bdUsers, userRole }: Props) {
  const router = useRouter();
  const [companies, setCompanies] = useState(initial);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAddContact, setShowAddContact] = useState<string | null>(null);
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [search, setSearch] = useState("");

  const canEdit = ["BOARD_OWNER", "COO", "BD_LEADER"].includes(userRole);

  function refresh() { router.refresh(); }

  async function deleteContact(id: string) {
    if (!confirm("Usunąć kontakt?")) return;
    await fetch(`/api/contacts/${id}`, { method: "DELETE" });
    refresh();
  }

  const filtered = companies.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.taxId?.includes(search)
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center gap-3">
        <input
          placeholder="Szukaj firm..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border border-gray-300 dark:border-slate-600 dark:bg-slate-800 rounded-lg px-3 py-2 text-sm w-64"
        />
        {canEdit && (
          <button onClick={() => setShowAddCompany((v) => !v)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition ml-auto">
            + Dodaj firmę
          </button>
        )}
      </div>

      {showAddCompany && canEdit && (
        <AddCompanyForm bdUsers={bdUsers} onSaved={() => { setShowAddCompany(false); refresh(); }} />
      )}

      {/* Company cards */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-gray-400 dark:text-slate-500 text-sm">
            Brak firm — dodaj pierwszą klikając &quot;Dodaj firmę&quot;
          </div>
        )}
        {filtered.map((company) => {
          const isExpanded = expanded === company.id;
          return (
            <div key={company.id} className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl overflow-hidden">
              {/* Company header */}
              <div
                className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-750 transition"
                onClick={() => setExpanded(isExpanded ? null : company.id)}
              >
                <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-sm font-bold text-gray-600 dark:text-slate-300 shrink-0">
                  {company.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-gray-900 dark:text-slate-100">{company.name}</p>
                    <span className="text-xs text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                      {COMPANY_TYPE_LABEL[company.companyType] ?? company.companyType}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    {company.taxId && <span className="text-xs text-gray-400 dark:text-slate-500">NIP: {company.taxId}</span>}
                    {company.accountManager && <span className="text-xs text-gray-400 dark:text-slate-500">Opiekun: {company.accountManager.fullName}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-400 dark:text-slate-500 shrink-0">
                  <span>{company.contacts.length} kontaktów</span>
                  <span>{company._count.leads} leadów</span>
                  <span>{company._count.projects} projektów</span>
                  <span className="text-gray-300 dark:text-slate-600">{isExpanded ? "▲" : "▼"}</span>
                </div>
              </div>

              {/* Contacts (expanded) */}
              {isExpanded && (
                <div className="border-t border-gray-100 dark:border-slate-700 px-5 pb-4 pt-3">
                  {company.contacts.length > 0 ? (
                    <div className="space-y-1 mb-2">
                      {company.contacts.map((contact) => (
                        <ContactRow key={contact.id} contact={contact} canEdit={canEdit} onDelete={deleteContact} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400 dark:text-slate-500 py-2">Brak kontaktów</p>
                  )}

                  {canEdit && (
                    showAddContact === company.id ? (
                      <AddContactForm companyId={company.id} onSaved={() => { setShowAddContact(null); refresh(); }} />
                    ) : (
                      <button onClick={() => setShowAddContact(company.id)}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline mt-1">
                        + Dodaj kontakt
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
