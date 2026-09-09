import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin";
import { TicketStatus, ProjectStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!isAdmin(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const now = new Date();

  // ── Week boundaries (Mon–Sun) ──────────────────────────────────────────────
  const day = now.getDay(); // 0=Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const [
    activeProjects,
    allTimeLogs,
    weekTimeLogs,
    bottleneckCounts,
    activeUsers,
    rateMap,
  ] = await Promise.all([
    // Fix 1: include ALL active project stages — CONCEPT through CONSTRUCTION
    prisma.project.findMany({
      where: { status: { in: [ProjectStatus.CONTRACTED, ProjectStatus.CONCEPT, ProjectStatus.BUILDING_PERMIT, ProjectStatus.AWAITING_PERMIT, ProjectStatus.EXECUTIVE_DESIGN, ProjectStatus.TENDER, ProjectStatus.CONSTRUCTION] } },
      select: {
        id: true, name: true,
        contractValuePln: true,
        hoursBudgetLimit: true,
        deadline: true,
        timeLogs: { select: { loggedHours: true, userId: true } },
      },
    }),

    // All time logs for active projects (for labor cost calc)
    prisma.timeLog.findMany({
      where: { project: { status: { in: [ProjectStatus.CONTRACTED, ProjectStatus.CONCEPT, ProjectStatus.BUILDING_PERMIT, ProjectStatus.AWAITING_PERMIT, ProjectStatus.EXECUTIVE_DESIGN, ProjectStatus.TENDER, ProjectStatus.CONSTRUCTION] } } },
      select: { loggedHours: true, userId: true, projectId: true },
    }),

    // This week's logged hours (utilization)
    prisma.timeLog.aggregate({
      where: { dateLogged: { gte: monday, lte: sunday } },
      _sum: { loggedHours: true },
    }),

    // Bottleneck ticket counts
    prisma.ticket.groupBy({
      by: ["status"],
      where: { status: { in: [TicketStatus.BLOCKED, TicketStatus.CLIENT_REVIEW] } },
      _count: true,
    }),

    // Active employee count (for utilization denominator)
    prisma.user.count({
      where: { isActive: true, systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] } },
    }),

    // Hourly cost rates map
    prisma.user.findMany({
      where: { hourlyCostRatePln: { not: null } },
      select: { id: true, hourlyCostRatePln: true },
    }),
  ]);

  const rates = new Map(rateMap.map((u) => [u.id, Number(u.hourlyCostRatePln)]));

  // ── 1. WIP — Wartość Zakontraktowana ───────────────────────────────────────
  const wip = activeProjects.reduce((sum, p) => sum + Number(p.contractValuePln ?? 0), 0);

  // ── 2. Marżowość Portfela ──────────────────────────────────────────────────
  const realLaborCost = allTimeLogs.reduce((sum, log) => {
    const rate = rates.get(log.userId) ?? 0;
    return sum + log.loggedHours * rate;
  }, 0);
  const portfolioMargin = wip > 0
    ? ((wip - realLaborCost) / wip) * 100
    : null;

  // ── 3. Burn Rate Alerts (> 80% budżetu godzin) ────────────────────────────
  const burnRateAlerts = activeProjects
    .filter((p) => p.hoursBudgetLimit && p.hoursBudgetLimit > 0)
    .map((p) => {
      const logged = p.timeLogs.reduce((s, l) => s + l.loggedHours, 0);
      const pct = (logged / p.hoursBudgetLimit!) * 100;
      return { projectId: p.id, name: p.name, pct, logged, budget: p.hoursBudgetLimit! };
    })
    .filter((p) => p.pct >= 80)
    .sort((a, b) => b.pct - a.pct);

  // ── 4. Utylizacja Zespołu (ten tydzień) ───────────────────────────────────
  const weekLogged = Number(weekTimeLogs._sum.loggedHours ?? 0);
  const maxCapacity = activeUsers * 6.5 * 5; // 5 dni roboczych
  const utilization = maxCapacity > 0 ? (weekLogged / maxCapacity) * 100 : 0;

  // ── 5. Wąskie Gardła ──────────────────────────────────────────────────────
  const blocked = bottleneckCounts.find((b) => b.status === TicketStatus.BLOCKED)?._count ?? 0;
  const verify  = bottleneckCounts.find((b) => b.status === TicketStatus.CLIENT_REVIEW)?._count ?? 0;

  // ── 6. Odchylenie Harmonogramów ───────────────────────────────────────────
  const delayed = activeProjects
    .filter((p) => p.deadline && new Date(p.deadline) < now)
    .map((p) => ({
      id: p.id,
      name: p.name,
      daysLate: Math.round((now.getTime() - new Date(p.deadline!).getTime()) / 86_400_000),
    }))
    .sort((a, b) => b.daysLate - a.daysLate);

  const scheduleVariancePct = activeProjects.length > 0
    ? (delayed.length / activeProjects.length) * 100
    : 0;

  return NextResponse.json({
    wip: { value: wip, projectCount: activeProjects.length },
    portfolioMargin: { pct: portfolioMargin, laborCost: realLaborCost, contractValue: wip },
    burnRateAlerts,
    utilization: {
      pct: Math.min(utilization, 150), // cap display at 150%
      weekLogged,
      maxCapacity,
      weekLabel: `${monday.toLocaleDateString("pl-PL", { day: "numeric", month: "short" })} – ${sunday.toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}`,
    },
    bottlenecks: { blocked, verify, total: blocked + verify },
    schedule: {
      delayedCount: delayed.length,
      activeCount: activeProjects.length,
      variancePct: scheduleVariancePct,
      delayed: delayed.slice(0, 5),
    },
  });
}
