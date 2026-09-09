import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";

const FINANCE_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const role = session.user.systemRole as SystemRole;

  // Access: BOARD_OWNER/COO see all, PROJECT_COORDINATOR only own projects
  if (!FINANCE_ROLES.includes(role) && role !== "PROJECT_COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const project = await prisma.project.findUnique({
    where: { id },
    select: {
      id: true, name: true, status: true, ragStatus: true,
      contractValuePln: true, costBudgetPln: true, targetMarginPct: true,
      hoursBudgetLimit: true, coordinatorId: true,
      phaseBudgets: { select: { phase: true, hoursPlanned: true, costBudgetPln: true } },
      paymentMilestones: {
        select: { id: true, name: true, amountPln: true, status: true, invoiceNumber: true, invoicedAt: true, paidAt: true, dueDays: true, sprintId: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (role === "PROJECT_COORDINATOR" && project.coordinatorId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Aggregate time logs with user cost rates — kept server-side only
  const logsByUser = await prisma.timeLog.groupBy({
    by: ["userId", "ticketId"],
    where: { projectId: id },
    _sum: { loggedHours: true },
  });

  // We need ticketId for phase breakdown — fetch all logs with ticket info
  const allLogs = await prisma.timeLog.findMany({
    where: { projectId: id },
    select: {
      loggedHours: true, userId: true,
      ticket: { select: { id: true } },
    },
  });

  const totalHoursRaw = allLogs.reduce((s, l) => s + l.loggedHours, 0);
  const actualHours = Math.round(totalHoursRaw * 100) / 100;

  // Fetch user cost rates (confidential — aggregate only)
  const userIds = [...new Set(allLogs.map((l) => l.userId))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } }, // deleted users: keep historical rate for cost calculation
    select: { id: true, hourlyCostRatePln: true },
  });
  const rateMap = Object.fromEntries(
    users.map((u) => [u.id, Number(u.hourlyCostRatePln ?? 0)])
  );

  // Build userId→groupedHours for cost calc
  const hoursByUser: Record<string, number> = {};
  for (const log of allLogs) {
    hoursByUser[log.userId] = (hoursByUser[log.userId] ?? 0) + log.loggedHours;
  }
  const actualCostPln = Object.entries(hoursByUser).reduce(
    (sum, [uid, hrs]) => sum + hrs * (rateMap[uid] ?? 0), 0
  );

  const contractValuePln = project.contractValuePln ? Number(project.contractValuePln) : null;
  const costBudgetPln    = project.costBudgetPln    ? Number(project.costBudgetPln)    : null;
  const hoursBudgetLimit = project.hoursBudgetLimit  ?? null;

  const hoursBurnPct = hoursBudgetLimit && hoursBudgetLimit > 0
    ? Math.round((actualHours / hoursBudgetLimit) * 10000) / 100
    : null;

  const currentMarginPln = contractValuePln !== null
    ? Math.round((contractValuePln - actualCostPln) * 100) / 100
    : null;
  const currentMarginPct = contractValuePln && contractValuePln > 0
    ? Math.round((currentMarginPln! / contractValuePln) * 10000) / 100
    : null;

  // EAC: if we have budget and burn, estimate final cost
  const budgetForCpi = costBudgetPln ?? (contractValuePln ? contractValuePln * (1 - (project.targetMarginPct ?? 35) / 100) : null);
  let eacCostPln: number | null = null;
  let eacMarginPln: number | null = null;
  if (budgetForCpi && budgetForCpi > 0 && actualCostPln > 0) {
    const cpi = budgetForCpi / actualCostPln; // cost performance index
    eacCostPln = cpi < 1 && contractValuePln ? Math.round(actualCostPln / (actualCostPln / budgetForCpi) * 100) / 100 : actualCostPln;
    eacMarginPln = contractValuePln !== null ? Math.round((contractValuePln - eacCostPln) * 100) / 100 : null;
  }

  // Phase breakdown (tickets don't currently store phase — we use phaseBudgets as the plan side)
  const phaseBreakdown = project.phaseBudgets.map((pb) => ({
    phase: pb.phase,
    hoursPlanned: pb.hoursPlanned,
    costBudgetPln: pb.costBudgetPln ? Number(pb.costBudgetPln) : null,
    hoursActual: 0, // phase-level actual tracking requires ticket.phase — left for future
    costActual: 0,
    burnPct: null as number | null,
  }));

  // Payment milestone cashflow summary
  const milestones = project.paymentMilestones.map((m) => ({
    ...m,
    amountPln: Number(m.amountPln),
    invoicedAt: m.invoicedAt?.toISOString() ?? null,
    paidAt: m.paidAt?.toISOString() ?? null,
  }));

  const cashflowSummary = {
    paid:      milestones.filter((m) => m.status === "PAID").reduce((s, m) => s + m.amountPln, 0),
    invoiced:  milestones.filter((m) => m.status === "INVOICED").reduce((s, m) => s + m.amountPln, 0),
    toInvoice: milestones.filter((m) => m.status === "TO_INVOICE").reduce((s, m) => s + m.amountPln, 0),
    pending:   milestones.filter((m) => m.status === "PENDING").reduce((s, m) => s + m.amountPln, 0),
    overdue:   milestones.filter((m) => m.status === "OVERDUE").reduce((s, m) => s + m.amountPln, 0),
  };

  return NextResponse.json({
    projectId: project.id,
    projectName: project.name,
    status: project.status,
    ragStatus: project.ragStatus,
    contractValuePln,
    costBudgetPln,
    targetMarginPct: project.targetMarginPct ?? null,
    actualCostPln: Math.round(actualCostPln * 100) / 100,
    actualHours,
    hoursBudgetLimit,
    hoursBurnPct,
    currentMarginPln,
    currentMarginPct,
    eacCostPln,
    eacMarginPln,
    phaseBreakdown,
    paymentMilestones: milestones,
    cashflowSummary,
  });
}
