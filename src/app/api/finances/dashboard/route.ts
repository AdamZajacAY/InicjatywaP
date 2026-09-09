import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";

const ACTIVE_STATUSES = [
  "CONTRACTED", "CONCEPT", "BUILDING_PERMIT", "AWAITING_PERMIT",
  "EXECUTIVE_DESIGN", "TENDER", "CONSTRUCTION",
] as const;

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!["BOARD_OWNER", "COO"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const projects = await prisma.project.findMany({
    where: { status: { in: [...ACTIVE_STATUSES] } },
    select: {
      id: true, name: true, status: true, ragStatus: true,
      contractValuePln: true, costBudgetPln: true, targetMarginPct: true, hoursBudgetLimit: true,
      paymentMilestones: { select: { status: true } },
    },
  });

  const projectIds = projects.map((p) => p.id);

  // Time logs grouped by project + user (for cost calc)
  const logsByProject = await prisma.timeLog.groupBy({
    by: ["projectId", "userId"],
    where: { projectId: { in: projectIds } },
    _sum: { loggedHours: true },
  });

  // Fetch all user rates for cost calc — aggregate only, never expose raw rates
  const userIds = [...new Set(logsByProject.map((l) => l.userId))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, hourlyCostRatePln: true },
  });
  const rateMap = Object.fromEntries(
    users.map((u) => [u.id, Number(u.hourlyCostRatePln ?? 0)])
  );

  // Build per-project cost + hours
  const projectStats: Record<string, { hours: number; cost: number }> = {};
  for (const row of logsByProject) {
    if (!projectStats[row.projectId]) projectStats[row.projectId] = { hours: 0, cost: 0 };
    const hrs = Number(row._sum.loggedHours ?? 0);
    projectStats[row.projectId].hours += hrs;
    projectStats[row.projectId].cost  += hrs * (rateMap[row.userId] ?? 0);
  }

  const result = projects.map((p) => {
    const stats        = projectStats[p.id] ?? { hours: 0, cost: 0 };
    const contractVal  = p.contractValuePln ? Number(p.contractValuePln)  : null;
    const budgetLimit  = p.hoursBudgetLimit ?? null;
    const actualCost   = Math.round(stats.cost  * 100) / 100;
    const actualHours  = Math.round(stats.hours * 100) / 100;

    const hoursBurnPct = budgetLimit && budgetLimit > 0
      ? Math.round((actualHours / budgetLimit) * 10000) / 100
      : null;

    const currentMarginPct = contractVal && contractVal > 0
      ? Math.round(((contractVal - actualCost) / contractVal) * 10000) / 100
      : null;

    // EAC cost estimate
    const costBudget = p.costBudgetPln
      ? Number(p.costBudgetPln)
      : contractVal && p.targetMarginPct ? contractVal * (1 - p.targetMarginPct / 100) : null;
    let eacCostPln: number | null = null;
    if (costBudget && costBudget > 0 && actualCost > 0 && actualCost > costBudget) {
      eacCostPln = Math.round((actualCost / (actualCost / costBudget)) * 100) / 100;
    }

    const pending   = p.paymentMilestones.filter((m) => m.status === "TO_INVOICE").length;
    const overdue   = p.paymentMilestones.filter((m) => m.status === "OVERDUE").length;

    return {
      id: p.id,
      name: p.name,
      status: p.status,
      ragStatus: p.ragStatus,
      contractValuePln: contractVal,
      actualCostPln: actualCost,
      currentMarginPct,
      hoursBurnPct,
      eacCostPln,
      pendingInvoices: pending,
      overdueInvoices: overdue,
    };
  });

  // Sort: RED ragStatus first, then AMBER, then by hoursBurnPct desc
  result.sort((a, b) => {
    const ragOrder = { RED: 0, AMBER: 1, GREEN: 2 } as Record<string, number>;
    const ragDiff = (ragOrder[a.ragStatus] ?? 2) - (ragOrder[b.ragStatus] ?? 2);
    if (ragDiff !== 0) return ragDiff;
    return (b.hoursBurnPct ?? 0) - (a.hoursBurnPct ?? 0);
  });

  return NextResponse.json(result);
}
