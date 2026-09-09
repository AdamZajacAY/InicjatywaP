import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { canAccess } from "@/lib/rbac";
import { LeadStatus } from "@/lib/types";
import type { SystemRole } from "@/lib/types";
import CrmTabs from "@/components/CrmTabs";
import { isAdmin } from "@/lib/admin";

const PIPELINE_ACTIVE = [
  LeadStatus.INQUIRY, LeadStatus.CONTACT_MADE,
  LeadStatus.PRICING, LeadStatus.OFFER_SENT, LeadStatus.NEGOTIATION,
];
const HIGH_PROB = [LeadStatus.PRICING, LeadStatus.OFFER_SENT, LeadStatus.NEGOTIATION];

export default async function CrmPage() {
  const session = await auth();
  if (!canAccess(session!.user.systemRole as SystemRole, "crm")) redirect("/dashboard");

  const role = session!.user.systemRole as SystemRole;
  const showAnalytics = isAdmin(role) || role === "BD_LEADER";

  const [leads, companies, bdUsers, allLeads, activeStaff] = await Promise.all([
    prisma.lead.findMany({
      include: {
        company: { select: { id: true, name: true, companyType: true } },
        mainContact: { select: { id: true, fullName: true, position: true } },
        project: { select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.company.findMany({
      include: {
        accountManager: { select: { id: true, fullName: true } },
        contacts: { orderBy: { fullName: "asc" } },
        _count: { select: { leads: true, projects: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.findMany({
      where: { isActive: true, systemRole: { in: ["BOARD_OWNER", "COO", "BD_LEADER"] } },
      select: { id: true, fullName: true },
      orderBy: { fullName: "asc" },
    }),
    // For analytics — all leads with financial fields
    showAnalytics ? prisma.lead.findMany({
      select: {
        id: true, status: true, estimatedValuePln: true, estimatedHoursBudget: true,
        winProbabilityPercent: true, createdAt: true, expectedDecisionDate: true, updatedAt: true,
      },
    }) : Promise.resolve([]),
    showAnalytics ? prisma.user.count({
      where: { isActive: true, systemRole: { in: ["ARCHITECT", "PROJECT_COORDINATOR", "COO", "BOARD_OWNER"] } },
    }) : Promise.resolve(0),
  ]);

  const serializedLeads = leads.map((l) => ({
    ...l,
    estimatedValuePln: l.estimatedValuePln ? Number(l.estimatedValuePln) : null,
    expectedDecisionDate: l.expectedDecisionDate?.toISOString() ?? null,
    createdAt: l.createdAt.toISOString(),
    updatedAt: l.updatedAt.toISOString(),
  }));

  // ── Compute analytics server-side ────────────────────────────────────────
  let analyticsData = undefined;
  if (showAnalytics && allLeads.length >= 0) {
    const active = allLeads.filter((l) => PIPELINE_ACTIVE.includes(l.status as typeof PIPELINE_ACTIVE[number]));
    const pipelineValue = active.reduce((s, l) => s + Number(l.estimatedValuePln ?? 0), 0);
    const weightedPipeline = active.reduce((s, l) => {
      return s + Number(l.estimatedValuePln ?? 0) * ((l.winProbabilityPercent ?? 50) / 100);
    }, 0);
    const won  = allLeads.filter((l) => l.status === LeadStatus.WON).length;
    const lost = allLeads.filter((l) => l.status === LeadStatus.LOST).length;
    const winRate = (won + lost) > 0 ? (won / (won + lost)) * 100 : null;

    const highProb = allLeads.filter((l) => HIGH_PROB.includes(l.status as typeof HIGH_PROB[number]));
    const capacityHours = highProb.reduce((s, l) => s + (l.estimatedHoursBudget ?? 0), 0);
    const weeklyCapacity = activeStaff * 6.5 * 5;
    const weeksOfWork = weeklyCapacity > 0 ? capacityHours / weeklyCapacity : null;

    const closed = allLeads.filter((l) => l.status === LeadStatus.WON || l.status === LeadStatus.LOST);
    let avgCycleDays: number | null = null;
    if (closed.length > 0) {
      const totalDays = closed.reduce((s, l) => {
        const end = l.expectedDecisionDate ?? l.updatedAt;
        return s + (new Date(end).getTime() - new Date(l.createdAt).getTime()) / 86_400_000;
      }, 0);
      avgCycleDays = Math.round(totalDays / closed.length);
    }

    const STATUS_ORDER = [
      LeadStatus.INQUIRY, LeadStatus.CONTACT_MADE,
      LeadStatus.PRICING, LeadStatus.OFFER_SENT,
      LeadStatus.NEGOTIATION, LeadStatus.WON, LeadStatus.LOST,
    ];
    const countsMap = new Map<string, number>();
    for (const l of allLeads) countsMap.set(l.status, (countsMap.get(l.status) ?? 0) + 1);
    const total = allLeads.length;
    const funnelDistribution = STATUS_ORDER
      .map((s) => ({ status: s, count: countsMap.get(s) ?? 0, pct: total > 0 ? ((countsMap.get(s) ?? 0) / total) * 100 : 0 }))
      .filter((s) => s.count > 0 || PIPELINE_ACTIVE.includes(s.status as typeof PIPELINE_ACTIVE[number]));

    analyticsData = {
      pipelineValue,
      weightedPipeline,
      winRate: { pct: winRate, won, lost, total: won + lost },
      capacityLoad: { hours: capacityHours, weeklyCapacity, weeksOfWork, highProbCount: highProb.length },
      salesCycle: { avgDays: avgCycleDays, closedCount: closed.length },
      funnelDistribution,
      summary: { total, active: active.length, won, lost },
    };
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <p className="ip-label mb-1">CRM</p>
        <h1 className="text-2xl font-medium" style={{ color: "var(--text-1)" }}>Sprzedaż i relacje</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>
          {leads.length} szans sprzedaży · {companies.length} firm
        </p>
      </div>
      <CrmTabs
        leads={serializedLeads}
        companies={companies}
        bdUsers={bdUsers}
        userRole={role}
        currentUserId={session!.user.id}
        analyticsData={analyticsData}
      />
    </div>
  );
}
