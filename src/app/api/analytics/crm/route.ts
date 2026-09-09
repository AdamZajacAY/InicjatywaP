import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { LeadStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";

const PIPELINE_ACTIVE = [
  LeadStatus.INQUIRY,
  LeadStatus.CONTACT_MADE,
  LeadStatus.PRICING,
  LeadStatus.OFFER_SENT,
  LeadStatus.NEGOTIATION,
];

const HIGH_PROB_STAGES = [
  LeadStatus.PRICING,
  LeadStatus.OFFER_SENT,
  LeadStatus.NEGOTIATION,
];

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session.user.systemRole as SystemRole, "crm")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const allLeads = await prisma.lead.findMany({
    select: {
      id: true,
      status: true,
      estimatedValuePln: true,
      estimatedHoursBudget: true,
      winProbabilityPercent: true,
      createdAt: true,
      expectedDecisionDate: true,
      updatedAt: true,
    },
  });

  // ── 1. Wartość Lejka (aktywne szanse) ─────────────────────────────────────
  const activeLeads = allLeads.filter((l) => PIPELINE_ACTIVE.includes(l.status as typeof PIPELINE_ACTIVE[number]));
  const pipelineValue = activeLeads.reduce((s, l) => s + Number(l.estimatedValuePln ?? 0), 0);

  // ── 2. Ważona Wartość Lejka ────────────────────────────────────────────────
  const weightedPipeline = activeLeads.reduce((s, l) => {
    const val = Number(l.estimatedValuePln ?? 0);
    const prob = (l.winProbabilityPercent ?? 50) / 100;
    return s + val * prob;
  }, 0);

  // ── 3. Współczynnik Zwycięstw ─────────────────────────────────────────────
  const won  = allLeads.filter((l) => l.status === LeadStatus.WON).length;
  const lost = allLeads.filter((l) => l.status === LeadStatus.LOST).length;
  const winRate = (won + lost) > 0 ? (won / (won + lost)) * 100 : null;

  // ── 4. Prognozowane Obciążenie (capacity load) ────────────────────────────
  const highProbLeads = allLeads.filter((l) => HIGH_PROB_STAGES.includes(l.status as typeof HIGH_PROB_STAGES[number]));
  const capacityLoad = highProbLeads.reduce((s, l) => s + (l.estimatedHoursBudget ?? 0), 0);

  // Team weekly capacity: count active staff * 6.5h * 5 days (from users table)
  const activeStaff = await prisma.user.count({
    where: { isActive: true, systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] } },
  });
  const weeklyCapacity = activeStaff * 6.5 * 5;
  const weeksOfWork = weeklyCapacity > 0 ? capacityLoad / weeklyCapacity : null;

  // ── 5. Średni Czas Cyklu Sprzedaży ────────────────────────────────────────
  const closedLeads = allLeads.filter((l) =>
    l.status === LeadStatus.WON || l.status === LeadStatus.LOST
  );
  let avgCycleDays: number | null = null;
  if (closedLeads.length > 0) {
    const totalDays = closedLeads.reduce((s, l) => {
      const end = l.expectedDecisionDate ?? l.updatedAt;
      return s + (new Date(end).getTime() - new Date(l.createdAt).getTime()) / 86_400_000;
    }, 0);
    avgCycleDays = Math.round(totalDays / closedLeads.length);
  }

  // ── 6. Rozkład Lejka ──────────────────────────────────────────────────────
  const STATUS_ORDER = [
    LeadStatus.INQUIRY,
    LeadStatus.CONTACT_MADE,
    LeadStatus.PRICING,
    LeadStatus.OFFER_SENT,
    LeadStatus.NEGOTIATION,
    LeadStatus.WON,
    LeadStatus.LOST,
  ];

  const countsMap = new Map<string, number>();
  for (const lead of allLeads) {
    countsMap.set(lead.status, (countsMap.get(lead.status) ?? 0) + 1);
  }
  const total = allLeads.length;
  const funnelDistribution = STATUS_ORDER
    .map((status) => ({
      status,
      count: countsMap.get(status) ?? 0,
      pct: total > 0 ? ((countsMap.get(status) ?? 0) / total) * 100 : 0,
    }))
    .filter((s) => s.count > 0 || PIPELINE_ACTIVE.includes(s.status as typeof PIPELINE_ACTIVE[number]));

  return NextResponse.json({
    pipelineValue,
    weightedPipeline,
    winRate: { pct: winRate, won, lost, total: won + lost },
    capacityLoad: {
      hours: capacityLoad,
      weeklyCapacity,
      weeksOfWork,
      highProbCount: highProbLeads.length,
    },
    salesCycle: {
      avgDays: avgCycleDays,
      closedCount: closedLeads.length,
    },
    funnelDistribution,
    summary: {
      total: allLeads.length,
      active: activeLeads.length,
      won,
      lost,
    },
  });
}
