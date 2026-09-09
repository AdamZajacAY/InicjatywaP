"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CrmPipeline from "@/components/CrmPipeline";
import CrmLeadCard from "@/components/CrmLeadCard";
import CompanyList from "@/components/CompanyList";
import CrmAnalytics from "@/components/CrmAnalytics";
import type { SystemRole } from "@/lib/types";
import { LEAD_STATUS_LABEL, CRM } from "@/constants/dictionary";

const STAGE_LABEL = LEAD_STATUS_LABEL;

const STAGE_VAR: Record<string, [string, string]> = {
  INQUIRY:        ["--s-todo",    "--s-todo-fg"],
  CONTACT_MADE:   ["--s-todo",    "--s-todo-fg"],
  ANALYSIS:       ["--s-inprog",  "--s-inprog-fg"],
  PRICING:        ["--s-review",  "--s-review-fg"],
  OFFER_SENT:     ["--s-verify",  "--s-verify-fg"],
  NEGOTIATION:    ["--s-verify",  "--s-verify-fg"],
  WON:            ["--s-done",    "--s-done-fg"],
  LOST:           ["--s-blocked", "--s-blocked-fg"],
  SUSPENDED:      ["--s-stopped", "--s-stopped-fg"],
};

const STAGE_VAR_FALLBACK: [string, string] = ["--s-todo", "--s-todo-fg"];

type Lead = {
  id: string; title: string; status: string;
  estimatedValuePln: number | { toNumber(): number } | null;
  estimatedHoursBudget: number | null;
  winProbabilityPercent: number | null;
  expectedDecisionDate: Date | string | null;
  company: { id: string; name: string; companyType: string };
  mainContact: { id: string; fullName: string; position: string } | null;
  project?: { id: string } | null;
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

function toNum(v: Lead["estimatedValuePln"]): number {
  if (!v) return 0;
  if (typeof v === "number") return v;
  return v.toNumber();
}

type Tab = "pipeline" | "list" | "companies" | "analytics";
type CrmData = Parameters<typeof CrmAnalytics>[0]["data"];

export default function CrmTabs({ leads, companies, bdUsers, userRole, currentUserId, analyticsData }: {
  leads: Lead[];
  companies: Company[];
  bdUsers: BdUser[];
  userRole: SystemRole;
  currentUserId: string;
  analyticsData?: CrmData;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("pipeline");
  const [sortKey, setSortKey] = useState<"id" | "title" | "company" | "status" | "value" | "prob" | "date">("id");
  const [sortAsc, setSortAsc] = useState(true);
  const [filterStatus, setFilterStatus] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  const TABS: { key: Tab; label: string }[] = [
    { key: "pipeline",  label: CRM.pipeline },
    { key: "list",      label: CRM.leads },
    { key: "companies", label: CRM.companies },
    ...(analyticsData ? [{ key: "analytics" as Tab, label: "Analityka" }] : []),
  ];

  function handleSort(key: typeof sortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(true); }
  }

  const filtered = filterStatus ? leads.filter((l) => l.status === filterStatus) : leads;

  const sorted = [...filtered].sort((a, b) => {
    let va: string | number = "", vb: string | number = "";
    if (sortKey === "id")      { va = a.id; vb = b.id; }
    if (sortKey === "title")   { va = a.title.toLowerCase(); vb = b.title.toLowerCase(); }
    if (sortKey === "company") { va = a.company.name.toLowerCase(); vb = b.company.name.toLowerCase(); }
    if (sortKey === "status")  { va = a.status; vb = b.status; }
    if (sortKey === "value")   { va = toNum(a.estimatedValuePln); vb = toNum(b.estimatedValuePln); }
    if (sortKey === "prob")    { va = a.winProbabilityPercent ?? 0; vb = b.winProbabilityPercent ?? 0; }
    if (sortKey === "date") {
      va = a.expectedDecisionDate ? new Date(a.expectedDecisionDate).getTime() : 0;
      vb = b.expectedDecisionDate ? new Date(b.expectedDecisionDate).getTime() : 0;
    }
    if (va < vb) return sortAsc ? -1 : 1;
    if (va > vb) return sortAsc ? 1 : -1;
    return 0;
  });

  function SortBtn({ k, label }: { k: typeof sortKey; label: string }) {
    const active = sortKey === k;
    return (
      <button onClick={() => handleSort(k)} className="flex items-center gap-1"
        style={{ color: active ? "var(--text-1)" : "var(--text-3)" }}>
        <span>{label}</span>
        {active && <span className="text-xs">{sortAsc ? "↑" : "↓"}</span>}
      </button>
    );
  }

  return (
    <div>
      {/* Tab bar */}
      <div className="flex gap-0 mb-6" style={{ borderBottom: "1px solid var(--border)" }}>
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className="px-4 py-2 text-sm font-medium transition -mb-px"
            style={activeTab === tab.key
              ? { color: "var(--text-1)", borderBottom: "2px solid var(--accent)" }
              : { color: "var(--text-3)", borderBottom: "2px solid transparent" }
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "pipeline" && (
        <CrmPipeline leads={leads} companies={companies} userRole={userRole} currentUserId={currentUserId} />
      )}

      {/* ── Lista leadów ──────────────────────────────────────────────────── */}
      {activeTab === "list" && (
        <div>
          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="ip-input text-xs"
              style={{ width: "auto", padding: "0.375rem 0.75rem" }}
            >
              <option value="">Wszystkie etapy</option>
              {Object.entries(STAGE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <p className="text-xs ml-auto" style={{ color: "var(--text-3)" }}>
              {sorted.length} z {leads.length} leadów
            </p>
          </div>

          <div className="ip-surface overflow-hidden">
            {sorted.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm" style={{ color: "var(--text-3)" }}>Brak leadów pasujących do filtrów.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                    <th className="text-left px-4 py-2.5 w-28"><SortBtn k="id" label="ID" /></th>
                    <th className="text-left px-4 py-2.5"><SortBtn k="title" label="Tytuł szansy" /></th>
                    <th className="text-left px-4 py-2.5 w-36"><SortBtn k="company" label="Firma" /></th>
                    <th className="text-left px-4 py-2.5 w-36"><SortBtn k="status" label="Etap" /></th>
                    <th className="text-left px-4 py-2.5 w-28"><SortBtn k="value" label="Wartość PLN" /></th>
                    <th className="text-left px-4 py-2.5 w-16"><SortBtn k="prob" label="%" /></th>
                    <th className="text-left px-4 py-2.5 w-28"><SortBtn k="date" label="Data decyzji" /></th>
                    <th className="text-left px-4 py-2.5 w-32">
                      <span className="ip-label">Kontakt</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((lead) => {
                    const [bgVar, fgVar] = STAGE_VAR[lead.status] ?? STAGE_VAR_FALLBACK;
                    const isSigned = lead.status === "WON";

                    return (
                      <tr
                        key={lead.id}
                        className="transition-opacity hover:opacity-70 cursor-pointer"
                        style={{ borderBottom: "1px solid var(--border)" }}
                        onClick={() => setSelectedLead(lead)}
                      >
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--text-3)" }}>{lead.id}</td>
                        <td className="px-4 py-3 font-medium" style={{ color: "var(--text-1)" }}>
                          {lead.title}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: "var(--text-2)" }}>
                          {lead.company.name}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-xs px-2 py-0.5 rounded font-medium"
                            style={{ background: `var(${bgVar})`, color: `var(${fgVar})` }}
                          >
                            {STAGE_LABEL[lead.status] ?? lead.status}
                          </span>
                          {isSigned && lead.project && (
                            <span
                              className="ml-1.5 text-xs px-1.5 py-0.5 rounded cursor-pointer hover:opacity-70"
                              style={{ background: "var(--surface-2)", color: "var(--text-3)" }}
                              onClick={(e) => { e.stopPropagation(); router.push(`/projects/${lead.project!.id}`); }}
                            >
                              {lead.project.id}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium" style={{ color: "var(--text-1)" }}>
                          {toNum(lead.estimatedValuePln) > 0
                            ? toNum(lead.estimatedValuePln).toLocaleString("pl-PL")
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: "var(--text-2)" }}>
                          {lead.winProbabilityPercent != null ? `${lead.winProbabilityPercent}%` : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: "var(--text-3)" }}>
                          {lead.expectedDecisionDate
                            ? new Date(lead.expectedDecisionDate).toLocaleDateString("pl-PL")
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: "var(--text-2)" }}>
                          {lead.mainContact
                            ? <span>{lead.mainContact.fullName}<br /><span style={{ color: "var(--text-3)" }}>{lead.mainContact.position}</span></span>
                            : "—"
                          }
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {selectedLead && (
            <CrmLeadCard
              lead={selectedLead}
              companies={companies}
              canEdit={userRole === "BOARD_OWNER" || userRole === "COO" || userRole === "BD_LEADER"}
              onClose={() => setSelectedLead(null)}
              onSaved={() => { setSelectedLead(null); router.refresh(); }}
            />
          )}
        </div>
      )}

      {activeTab === "companies" && (
        <CompanyList companies={companies} bdUsers={bdUsers} userRole={userRole} />
      )}

      {activeTab === "analytics" && analyticsData && (
        <CrmAnalytics data={analyticsData} />
      )}
    </div>
  );
}
