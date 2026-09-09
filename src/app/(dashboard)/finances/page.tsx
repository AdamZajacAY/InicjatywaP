import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { TicketStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";
import FinancesClient from "@/components/finances/FinancesClient";

const ACTIVE_STATUSES = [
  "CONTRACTED", "CONCEPT", "BUILDING_PERMIT", "AWAITING_PERMIT",
  "EXECUTIVE_DESIGN", "TENDER", "CONSTRUCTION",
] as const;

export default async function FinancesPage() {
  const session = await auth();
  const role = session!.user.systemRole as SystemRole;
  const isFinance = ["BOARD_OWNER", "COO"].includes(role);
  const isBdLeader = role === "BD_LEADER";

  // Projects for TimeLogger — scoped by role
  const projectsForLog = await prisma.project.findMany({
    where: role === "PROJECT_COORDINATOR"
      ? { coordinatorId: session!.user.id, status: { in: [...ACTIVE_STATUSES] } }
      : role === "ARCHITECT"
      ? { status: { in: [...ACTIVE_STATUSES] }, tickets: { some: { assignees: { some: { userId: session!.user.id } } } } }
      : { status: { in: [...ACTIVE_STATUSES] } },
    select: { id: true, name: true, hoursBudgetLimit: true },
    orderBy: { id: "asc" },
  });

  // Tickets for TimeLogger
  const ticketsForLog = await prisma.ticket.findMany({
    where: role === "ARCHITECT"
      ? { assignees: { some: { userId: session!.user.id } }, status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] } }
      : { status: { notIn: [TicketStatus.APPROVED, TicketStatus.CANCELLED] } },
    select: { id: true, title: true, projectId: true },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  // Recent time logs
  const recentLogs = await prisma.timeLog.findMany({
    where: isFinance ? {} : { userId: session!.user.id },
    include: {
      user: { select: { fullName: true } },
      project: { select: { id: true, name: true } },
      ticket: { select: { id: true, title: true } },
    },
    orderBy: { dateLogged: "desc" },
    take: 30,
  });

  // CFO dashboard data — only for finance roles
  let cfoDashboard: {
    id: string; name: string; status: string; ragStatus: string;
    contractValuePln: number | null; actualCostPln: number;
    currentMarginPct: number | null; hoursBurnPct: number | null;
    pendingInvoices: number; overdueInvoices: number;
  }[] = [];
  let portfolioKpi = { totalContract: 0, totalCost: 0, avgMarginPct: 0, highBurnCount: 0 };

  if (isFinance) {
    const projects = await prisma.project.findMany({
      where: { status: { in: [...ACTIVE_STATUSES] } },
      select: {
        id: true, name: true, status: true, ragStatus: true,
        contractValuePln: true, costBudgetPln: true, targetMarginPct: true, hoursBudgetLimit: true,
        paymentMilestones: { select: { status: true } },
      },
    });

    const projectIds = projects.map((p) => p.id);
    const logsByProject = await prisma.timeLog.groupBy({
      by: ["projectId", "userId"],
      where: { projectId: { in: projectIds } },
      _sum: { loggedHours: true },
    });

    const userIds = [...new Set(logsByProject.map((l) => l.userId))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, hourlyCostRatePln: true },
    });
    const rateMap = Object.fromEntries(users.map((u) => [u.id, Number(u.hourlyCostRatePln ?? 0)]));

    const projectStats: Record<string, { hours: number; cost: number }> = {};
    for (const row of logsByProject) {
      if (!projectStats[row.projectId]) projectStats[row.projectId] = { hours: 0, cost: 0 };
      const hrs = Number(row._sum.loggedHours ?? 0);
      projectStats[row.projectId].hours += hrs;
      projectStats[row.projectId].cost  += hrs * (rateMap[row.userId] ?? 0);
    }

    cfoDashboard = projects.map((p) => {
      const stats       = projectStats[p.id] ?? { hours: 0, cost: 0 };
      const contractVal = p.contractValuePln ? Number(p.contractValuePln) : null;
      const actualCost  = Math.round(stats.cost  * 100) / 100;
      const actualHours = stats.hours;
      const budgetLimit = p.hoursBudgetLimit ?? null;
      const hoursBurnPct = budgetLimit && budgetLimit > 0
        ? Math.round((actualHours / budgetLimit) * 10000) / 100 : null;
      const currentMarginPct = contractVal && contractVal > 0
        ? Math.round(((contractVal - actualCost) / contractVal) * 10000) / 100 : null;
      return {
        id: p.id, name: p.name, status: p.status, ragStatus: p.ragStatus,
        contractValuePln: contractVal, actualCostPln: actualCost,
        currentMarginPct, hoursBurnPct,
        pendingInvoices: p.paymentMilestones.filter((m) => m.status === "TO_INVOICE").length,
        overdueInvoices: p.paymentMilestones.filter((m) => m.status === "OVERDUE").length,
      };
    }).sort((a, b) => {
      const o = { RED: 0, AMBER: 1, GREEN: 2 } as Record<string, number>;
      const d = (o[a.ragStatus] ?? 2) - (o[b.ragStatus] ?? 2);
      return d !== 0 ? d : (b.hoursBurnPct ?? 0) - (a.hoursBurnPct ?? 0);
    });

    const withContract = cfoDashboard.filter((p) => p.contractValuePln);
    portfolioKpi = {
      totalContract: withContract.reduce((s, p) => s + (p.contractValuePln ?? 0), 0),
      totalCost:     cfoDashboard.reduce((s, p) => s + p.actualCostPln, 0),
      avgMarginPct:  withContract.length > 0
        ? withContract.reduce((s, p) => s + (p.currentMarginPct ?? 0), 0) / withContract.length : 0,
      highBurnCount: cfoDashboard.filter((p) => (p.hoursBurnPct ?? 0) >= 80).length,
    };
  }

  // Milestones for the milestones tab
  const allMilestones = isFinance || role === "PROJECT_COORDINATOR"
    ? await prisma.paymentMilestone.findMany({
        where: role === "PROJECT_COORDINATOR"
          ? { project: { coordinatorId: session!.user.id } }
          : {},
        include: {
          project: { select: { id: true, name: true } },
          sprint:  { select: { id: true, name: true } },
        },
        orderBy: [{ status: "asc" }, { createdAt: "asc" }],
      })
    : [];

  // Leads for pricing calculator — only BOARD_OWNER/COO per spec
  const leadsForPricing = isFinance
    ? await prisma.lead.findMany({
        where: { status: { in: ["ANALYSIS", "PRICING", "OFFER_SENT", "NEGOTIATION"] } },
        select: { id: true, title: true, status: true, estimatedValuePln: true },
        orderBy: { updatedAt: "desc" },
      })
    : [];

  // Active users for pricing line picker — only for BOARD_OWNER/COO (rates are server-side)
  const activeUsersForPricing = isFinance
    ? await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, fullName: true, systemRole: true },
        orderBy: { fullName: "asc" },
      })
    : [];

  // Active sprints for milestone creation
  const activeSprints = await prisma.sprint.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { startDate: "asc" },
  });

  return (
    <FinancesClient
      role={role}
      isFinance={isFinance}
      isBdLeader={isBdLeader}
      projectsForLog={projectsForLog}
      ticketsForLog={ticketsForLog}
      recentLogs={recentLogs.map((l) => ({
        ...l,
        dateLogged: l.dateLogged.toISOString(),
        createdAt: l.createdAt.toISOString(),
      }))}
      cfoDashboard={cfoDashboard}
      portfolioKpi={portfolioKpi}
      allMilestones={allMilestones.map((m) => ({
        ...m,
        amountPln: Number(m.amountPln),
        invoicedAt: m.invoicedAt?.toISOString() ?? null,
        paidAt:     m.paidAt?.toISOString()     ?? null,
        createdAt:  m.createdAt.toISOString(),
        updatedAt:  m.updatedAt.toISOString(),
      }))}
      leadsForPricing={leadsForPricing.map((l) => ({
        ...l,
        estimatedValuePln: l.estimatedValuePln ? Number(l.estimatedValuePln) : null,
      }))}
      activeUsersForPricing={activeUsersForPricing}
      activeSprints={activeSprints}
      currentUserId={session!.user.id}
    />
  );
}
