/**
 * KPI Service — oblicza wszystkie wskaźniki P1 bezpośrednio z Prisma.
 * Wywoływany z Server Component, nie przez HTTP fetch.
 */
import { prisma } from "@/lib/prisma";
import { TicketStatus, LeadStatus, ProjectStatus } from "@/lib/types";

// Statusy projektów uznawanych za "aktywne" w PMO (mają budżet, zadania, są realizowane)
const ACTIVE_PROJECT_STATUSES = [
  ProjectStatus.CONCEPT, ProjectStatus.BUILDING_PERMIT, ProjectStatus.AWAITING_PERMIT,
  ProjectStatus.EXECUTIVE_DESIGN, ProjectStatus.TENDER, ProjectStatus.CONSTRUCTION,
];

type AlarmLevel = "ok" | "warn" | "critical";

function alarm(value: number, warnAt: number, critAt: number, lowerIsBetter = false): AlarmLevel {
  if (lowerIsBetter) {
    if (value >= critAt) return "critical";
    if (value >= warnAt) return "warn";
    return "ok";
  }
  if (value <= critAt) return "critical";
  if (value <= warnAt) return "warn";
  return "ok";
}

export type KpiData = {
  generatedAt: string;
  alerts: { area: string; kpi: string; level: AlarmLevel; message: string; action: string; owner: string }[];
  sprzedaz: {
    winRate: { value: number | null; alarm: AlarmLevel; unit: string };
    salesCycle: { value: number | null; alarm: AlarmLevel; unit: string };
    pipelineValue: { value: number; weighted: number; unit: string };
    pipelineCoverage: { value: number | null; alarm: AlarmLevel; unit: string };
    nrr: { value: number | null; alarm: AlarmLevel; unit: string };
    leadCounts: { won: number; lost: number; active: number; total: number };
  };
  projekt: {
    sprintVelocity: { value: number | null; capacity: number | null; alarm: AlarmLevel; unit: string };
    onTimeRate: { value: number | null; alarm: AlarmLevel; unit: string };
    avgBurnPct: { value: number | null; alarm: AlarmLevel; unit: string; burnAlerts: { id: string; name: string; pct: number }[] };
    avgScopeCreep: { value: number | null; alarm: AlarmLevel; unit: string; byProject: { id: string; name: string; creep: number }[] };
    rejectionRate: { value: number | null; alarm: AlarmLevel; unit: string; blockedCount: number; doneCount: number };
    teamUtilization: { value: number | null; alarm: AlarmLevel; unit: string; weekLogged: number; maxCapacity: number };
  };
  finanse: {
    grossMargin: { value: number | null; alarm: AlarmLevel; unit: string; laborCost: number; contractValue: number };
    revenueGrowth: { value: number | null; alarm: AlarmLevel; unit: string };
    rule40: { value: number | null; alarm: AlarmLevel };
    activeProjectsCount: number;
  };
};

export async function computeKpi(): Promise<KpiData> {
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd   = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  weekStart.setHours(0, 0, 0, 0);

  const [
    activeProjects,
    allProjects,
    allLeads,
    timeLogs,
    rateUsers,
    activeSprints,
    tickets,
    companies,
    activeUserCount,
  ] = await Promise.all([
    // Fix 2: include ALL active project stages (CONCEPT through CONSTRUCTION)
    prisma.project.findMany({
      where: { status: { in: ACTIVE_PROJECT_STATUSES } },
      select: {
        id: true, name: true, contractValuePln: true,
        hoursBudgetLimit: true, startDate: true, deadline: true,
        timeLogs: { select: { loggedHours: true, userId: true } },
        tickets: { select: { id: true, status: true, createdAt: true } },
      },
    }),
    prisma.project.findMany({
      select: { id: true, status: true, deadline: true, contractValuePln: true, startDate: true },
    }),
    prisma.lead.findMany({
      select: {
        id: true, status: true, estimatedValuePln: true,
        estimatedHoursBudget: true, winProbabilityPercent: true,
        companyId: true, createdAt: true, expectedDecisionDate: true, updatedAt: true,
      },
    }),
    prisma.timeLog.findMany({
      where: { dateLogged: { gte: threeMonthsAgo } },
      select: { loggedHours: true, userId: true, projectId: true, dateLogged: true },
    }),
    prisma.user.findMany({
      where: { hourlyCostRatePln: { not: null } },
      select: { id: true, hourlyCostRatePln: true },
    }),
    prisma.sprint.findMany({
      where: { status: "ACTIVE" },
      select: {
        startDate: true, endDate: true,
      },
    }),
    prisma.ticket.findMany({
      select: { id: true, status: true, updatedAt: true },
    }),
    prisma.company.findMany({
      select: { id: true, projects: { select: { id: true } } },
    }),
    prisma.user.count({
      where: { isActive: true, systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] } },
    }),
  ]);

  const rates = new Map(rateUsers.map((u) => [u.id, Number(u.hourlyCostRatePln)]));

  // ── SPRZEDAŻ ──────────────────────────────────────────────────────────────

  const won  = allLeads.filter((l) => l.status === LeadStatus.WON).length;
  const lost = allLeads.filter((l) => l.status === LeadStatus.LOST).length;
  const winRate = (won + lost) > 0 ? (won / (won + lost)) * 100 : null;

  const closedLeads = allLeads.filter((l) => l.status === LeadStatus.WON || l.status === LeadStatus.LOST);
  const avgCycleDays = closedLeads.length > 0
    ? Math.round(closedLeads.reduce((s, l) => {
        const end = l.expectedDecisionDate ?? l.updatedAt;
        return s + (new Date(end).getTime() - new Date(l.createdAt).getTime()) / 86_400_000;
      }, 0) / closedLeads.length)
    : null;

  const activeStages = [LeadStatus.INQUIRY, LeadStatus.CONTACT_MADE, LeadStatus.PRICING, LeadStatus.OFFER_SENT, LeadStatus.NEGOTIATION];
  const activeLeads = allLeads.filter((l) => activeStages.includes(l.status as typeof activeStages[number]));
  const pipelineValue  = activeLeads.reduce((s, l) => s + Number(l.estimatedValuePln ?? 0), 0);
  const weightedPipeline = activeLeads.reduce((s, l) => s + Number(l.estimatedValuePln ?? 0) * ((l.winProbabilityPercent ?? 50) / 100), 0);

  const activeContractValue = activeProjects.reduce((s, p) => s + Number(p.contractValuePln ?? 0), 0);
  const pipelineCoverage = activeContractValue > 0 ? weightedPipeline / activeContractValue : null;

  const multiProjectCompanies = companies.filter((c) => c.projects.length > 1).length;
  const nrr = companies.length > 0 ? (multiProjectCompanies / companies.length) * 100 : null;

  // ── PROJEKT ────────────────────────────────────────────────────────────────

  let sprintVelocity: number | null = null;
  let sprintCapacity: number | null = null;
  if (activeSprints.length > 0) {
    const sprint = activeSprints[0];
    const cap = 0; // teamCapacities not loaded in this query - simplified
    const logged = timeLogs.filter((l) => {
      const d = new Date(l.dateLogged);
      return d >= new Date(sprint.startDate) && d <= new Date(sprint.endDate);
    }).reduce((s, l) => s + l.loggedHours, 0);
    sprintVelocity = cap > 0 ? (logged / cap) * 100 : null;
    sprintCapacity = cap;
  }

  const activeCount = allProjects.filter((p) => ACTIVE_PROJECT_STATUSES.includes(p.status as never)).length;
  const delayedCount = allProjects.filter((p) => ACTIVE_PROJECT_STATUSES.includes(p.status as never) && p.deadline && new Date(p.deadline) < now).length;
  const onTimeRate = activeCount > 0 ? ((activeCount - delayedCount) / activeCount) * 100 : null;

  const projectsWithBudget = activeProjects.filter((p) => p.hoursBudgetLimit && p.hoursBudgetLimit > 0);
  const burnData = projectsWithBudget.map((p) => {
    const logged = p.timeLogs.reduce((s, l) => s + l.loggedHours, 0);
    const pct = (logged / p.hoursBudgetLimit!) * 100;
    return { id: p.id, name: p.name, pct };
  });
  const avgBurnPct = burnData.length > 0 ? burnData.reduce((s, b) => s + b.pct, 0) / burnData.length : null;
  const burnAlerts = burnData.filter((b) => b.pct >= 80).sort((a, b) => b.pct - a.pct);

  const scopeCreepProjects = activeProjects.map((p) => {
    if (!p.startDate) return { id: p.id, name: p.name, creep: 0 };
    const cutoff = new Date(new Date(p.startDate).getTime() + 30 * 86_400_000);
    const all = p.tickets.length;
    const late = p.tickets.filter((t) => new Date(t.createdAt) > cutoff).length;
    return { id: p.id, name: p.name, creep: all > 0 ? (late / all) * 100 : 0 };
  });
  const avgScopeCreep = scopeCreepProjects.length > 0
    ? scopeCreepProjects.reduce((s, p) => s + p.creep, 0) / scopeCreepProjects.length
    : null;

  const doneThisMonth    = tickets.filter((t) => t.status === TicketStatus.APPROVED    && new Date(t.updatedAt) >= thisMonthStart).length;
  const blockedThisMonth = tickets.filter((t) => t.status === TicketStatus.BLOCKED && new Date(t.updatedAt) >= thisMonthStart).length;
  const rejectionRate = (doneThisMonth + blockedThisMonth) > 0
    ? (blockedThisMonth / (doneThisMonth + blockedThisMonth)) * 100
    : null;

  const weekLogged = timeLogs.filter((l) => new Date(l.dateLogged) >= weekStart).reduce((s, l) => s + l.loggedHours, 0);
  const maxWeekCapacity = activeUserCount * 6.5 * 5;
  const teamUtilization = maxWeekCapacity > 0 ? (weekLogged / maxWeekCapacity) * 100 : null;

  // ── FINANSE ────────────────────────────────────────────────────────────────

  const totalLaborCost = timeLogs.reduce((s, l) => s + l.loggedHours * (rates.get(l.userId) ?? 0), 0);
  const grossMargin = activeContractValue > 0
    ? ((activeContractValue - totalLaborCost) / activeContractValue) * 100
    : null;

  const contractsThisMonth = allProjects.filter((p) => p.startDate && new Date(p.startDate) >= thisMonthStart).reduce((s, p) => s + Number(p.contractValuePln ?? 0), 0);
  const contractsLastMonth = allProjects.filter((p) => p.startDate && new Date(p.startDate) >= lastMonthStart && new Date(p.startDate) <= lastMonthEnd).reduce((s, p) => s + Number(p.contractValuePln ?? 0), 0);
  const revenueGrowthRate = contractsLastMonth > 0 ? ((contractsThisMonth - contractsLastMonth) / contractsLastMonth) * 100 : null;
  const rule40 = revenueGrowthRate != null && grossMargin != null ? revenueGrowthRate + grossMargin : null;

  // ── ALERTY P1 ─────────────────────────────────────────────────────────────

  const alerts: KpiData["alerts"] = [];
  if (winRate !== null && winRate < 25) alerts.push({ area: "Sprzedaż", kpi: "Win Rate", level: "critical", message: `Win Rate ${winRate.toFixed(1)}% < 25%`, action: "Analiza przyczyn odrzuceń z BD_LEADER — pricing lub targeting?", owner: "BD_LEADER / COO" });
  if (avgCycleDays !== null && avgCycleDays > 90) alerts.push({ area: "Sprzedaż", kpi: "Cycle Length", level: "warn", message: `Cykl ${avgCycleDays} dni > 90`, action: "Przegląd etapu OFFER_PREPARATION — gdzie jest wąskie gardło?", owner: "BD_LEADER" });
  if (pipelineCoverage !== null && pipelineCoverage < 1.5) alerts.push({ area: "Sprzedaż", kpi: "Pipeline Coverage", level: "warn", message: `Coverage ${(pipelineCoverage * 100).toFixed(0)}% < 150%`, action: "Intensyfikacja BD — generowanie nowych leadów", owner: "BD_LEADER" });
  if (onTimeRate !== null && onTimeRate < 70) alerts.push({ area: "Projekt", kpi: "On-time Delivery", level: "critical", message: `${onTimeRate.toFixed(0)}% w terminie < 70%`, action: "Audyt planowania — które projekty są opóźnione i dlaczego?", owner: "COO" });
  if (avgBurnPct !== null && avgBurnPct > 85) alerts.push({ area: "Projekt", kpi: "Budget Burn", level: "warn", message: `Śr. burn ${avgBurnPct.toFixed(0)}% > 85%`, action: `${burnAlerts.length} projektów wymaga renegocjacji`, owner: "PROJECT_COORDINATOR" });
  if (avgScopeCreep !== null && avgScopeCreep > 20) alerts.push({ area: "Projekt", kpi: "Scope Creep", level: "warn", message: `Scope creep ${avgScopeCreep.toFixed(0)}% > 20%`, action: "Formalizacja change requestów", owner: "PROJECT_COORDINATOR" });
  if (teamUtilization !== null && teamUtilization > 90) alerts.push({ area: "Projekt", kpi: "Utilization", level: "warn", message: `Utylizacja ${teamUtilization.toFixed(0)}% > 90%`, action: "Przegląd obciążenia — rozważyć rekrutację", owner: "COO" });
  if (grossMargin !== null && grossMargin < 30) alerts.push({ area: "Finanse", kpi: "Gross Margin", level: "critical", message: `Marża ${grossMargin.toFixed(1)}% < 30%`, action: "Weryfikacja stawek i efektywności pracy", owner: "BOARD_OWNER" });
  if (rule40 !== null && rule40 < 40) alerts.push({ area: "Finanse", kpi: "Rule of 40", level: "warn", message: `Rule of 40 = ${rule40.toFixed(0)} < 40`, action: "Optymalizacja marży lub przyspieszenie wzrostu", owner: "BOARD_OWNER" });

  return {
    generatedAt: now.toISOString(),
    alerts,
    sprzedaz: {
      winRate: { value: winRate, alarm: winRate !== null ? alarm(winRate, 25, 20) : "ok", unit: "%" },
      salesCycle: { value: avgCycleDays, alarm: avgCycleDays !== null ? alarm(avgCycleDays, 90, 120, true) : "ok", unit: "dni" },
      pipelineValue: { value: pipelineValue, weighted: weightedPipeline, unit: "PLN" },
      pipelineCoverage: { value: pipelineCoverage, alarm: pipelineCoverage !== null ? alarm(pipelineCoverage, 1.5, 1.0) : "ok", unit: "x" },
      nrr: { value: nrr, alarm: nrr !== null ? alarm(nrr, 30, 20) : "ok", unit: "%" },
      leadCounts: { won, lost, active: activeLeads.length, total: allLeads.length },
    },
    projekt: {
      sprintVelocity: { value: sprintVelocity, capacity: sprintCapacity, alarm: sprintVelocity !== null ? alarm(sprintVelocity, 60, 40) : "ok", unit: "%" },
      onTimeRate: { value: onTimeRate, alarm: onTimeRate !== null ? alarm(onTimeRate, 70, 60) : "ok", unit: "%" },
      avgBurnPct: { value: avgBurnPct, alarm: avgBurnPct !== null ? alarm(avgBurnPct, 85, 100, true) : "ok", unit: "%", burnAlerts },
      avgScopeCreep: { value: avgScopeCreep, alarm: avgScopeCreep !== null ? alarm(avgScopeCreep, 20, 35, true) : "ok", unit: "%", byProject: scopeCreepProjects.filter((p) => p.creep > 0) },
      rejectionRate: { value: rejectionRate, alarm: rejectionRate !== null ? alarm(rejectionRate, 15, 30, true) : "ok", unit: "%", blockedCount: blockedThisMonth, doneCount: doneThisMonth },
      teamUtilization: { value: teamUtilization, alarm: teamUtilization !== null ? (teamUtilization > 90 ? "warn" : teamUtilization < 50 ? "warn" : "ok") : "ok", unit: "%", weekLogged, maxCapacity: maxWeekCapacity },
    },
    finanse: {
      grossMargin: { value: grossMargin, alarm: grossMargin !== null ? alarm(grossMargin, 30, 20) : "ok", unit: "%", laborCost: totalLaborCost, contractValue: activeContractValue },
      revenueGrowth: { value: revenueGrowthRate, alarm: revenueGrowthRate !== null ? alarm(revenueGrowthRate, 5, 0) : "ok", unit: "%" },
      rule40: { value: rule40, alarm: rule40 !== null ? alarm(rule40, 40, 20) : "ok" },
      activeProjectsCount: activeProjects.length,
    },
  };
}
