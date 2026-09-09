"use client";

import { useState } from "react";
import type { SystemRole } from "@/lib/types";
import TimeLogger from "@/components/TimeLogger";
import CfoOverview from "./CfoOverview";
import MilestonesTab from "./MilestonesTab";
import PricingTab from "./PricingTab";

type Project = { id: string; name: string; hoursBudgetLimit: number | null };
type Ticket  = { id: string; title: string; projectId: string };
type RecentLog = {
  id: string; loggedHours: number; dateLogged: string; description: string | null;
  user: { fullName: string }; project: { id: string; name: string };
  ticket: { id: string; title: string } | null;
};
type CfoDashboardRow = {
  id: string; name: string; status: string; ragStatus: string;
  contractValuePln: number | null; actualCostPln: number;
  currentMarginPct: number | null; hoursBurnPct: number | null;
  pendingInvoices: number; overdueInvoices: number;
};
type Milestone = {
  id: string; name: string; amountPln: number; status: string;
  invoiceNumber: string | null; invoicedAt: string | null; paidAt: string | null;
  dueDays: number | null; notes: string | null; sprintId: string | null;
  projectId: string; createdAt: string; updatedAt: string;
  project: { id: string; name: string };
  sprint: { id: string; name: string } | null;
};
type Lead = { id: string; title: string; status: string; estimatedValuePln: number | null };
type Sprint = { id: string; name: string };
export type ActiveUser = { id: string; fullName: string; systemRole: string };

type Props = {
  role: SystemRole;
  isFinance: boolean;
  isBdLeader: boolean;
  projectsForLog: Project[];
  ticketsForLog: Ticket[];
  recentLogs: RecentLog[];
  cfoDashboard: CfoDashboardRow[];
  portfolioKpi: { totalContract: number; totalCost: number; avgMarginPct: number; highBurnCount: number };
  allMilestones: Milestone[];
  leadsForPricing: Lead[];
  activeUsersForPricing: ActiveUser[];
  activeSprints: Sprint[];
  currentUserId: string;
};

export default function FinancesClient({
  role, isFinance,
  projectsForLog, ticketsForLog, recentLogs,
  cfoDashboard, portfolioKpi, allMilestones,
  leadsForPricing, activeUsersForPricing, activeSprints,
}: Props) {
  const showCfo        = isFinance;
  const showPricing    = isFinance;            // BOARD_OWNER / COO only per spec
  const showMilestones = isFinance || role === "PROJECT_COORDINATOR";

  const tabs = [
    ...(showCfo        ? [{ id: "overview",   label: "Przegląd" }]          : []),
    ...(showMilestones ? [{ id: "milestones", label: "Kamienie Milowe" }]    : []),
    { id: "time", label: "Mój Czas" },
    ...(showPricing    ? [{ id: "pricing",    label: "Wycena" }]             : []),
  ];

  const [activeTab, setActiveTab] = useState(tabs[0].id);

  return (
    <div className="h-full flex flex-col" style={{ color: "var(--text-1)" }}>
      {/* Header */}
      <div className="px-8 pt-7 pb-0 shrink-0">
        <h1 className="text-xl font-semibold mb-1" style={{ color: "var(--text-1)" }}>Finanse</h1>
        <p className="text-sm mb-5" style={{ color: "var(--text-3)" }}>
          Budżety, koszty, kamienie milowe i wycena projektów
        </p>

        <div className="flex gap-1" style={{ borderBottom: "1px solid var(--border)" }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="px-4 py-2 text-sm font-medium transition-colors"
              style={{
                color: activeTab === tab.id ? "var(--accent)" : "var(--text-3)",
                borderBottom: activeTab === tab.id ? "2px solid var(--accent)" : "2px solid transparent",
                marginBottom: -1,
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        {activeTab === "overview" && showCfo && (
          <CfoOverview dashboard={cfoDashboard} kpi={portfolioKpi} />
        )}

        {activeTab === "milestones" && showMilestones && (
          <MilestonesTab
            milestones={allMilestones}
            projects={projectsForLog}
            sprints={activeSprints}
          />
        )}

        {activeTab === "time" && (
          <div className="space-y-6 max-w-2xl">
            <TimeLogger projects={projectsForLog} tickets={ticketsForLog} />
            <div className="ip-surface p-5">
              <h2 className="text-sm font-semibold mb-4" style={{ color: "var(--text-2)" }}>Ostatnie wpisy</h2>
              <div className="space-y-0">
                {recentLogs.map((log) => (
                  <div key={log.id} className="flex items-center gap-3 text-sm py-2.5"
                    style={{ borderBottom: "1px solid var(--border)" }}>
                    <span className="text-xs shrink-0 w-20" style={{ color: "var(--text-3)" }}>
                      {new Date(log.dateLogged).toLocaleDateString("pl-PL")}
                    </span>
                    <span className="text-xs font-mono shrink-0" style={{ color: "var(--text-3)" }}>
                      {log.project.id}
                    </span>
                    <span className="flex-1 truncate" style={{ color: "var(--text-2)" }}>
                      {log.ticket?.title ?? log.description ?? "—"}
                    </span>
                    <span className="font-semibold shrink-0 font-mono text-xs" style={{ color: "var(--text-1)" }}>
                      {log.loggedHours.toFixed(1)} h
                    </span>
                  </div>
                ))}
                {recentLogs.length === 0 && (
                  <p className="text-sm py-4 text-center" style={{ color: "var(--text-3)" }}>Brak wpisów</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "pricing" && showPricing && (
          <PricingTab leads={leadsForPricing} users={activeUsersForPricing} />
        )}
      </div>
    </div>
  );
}
