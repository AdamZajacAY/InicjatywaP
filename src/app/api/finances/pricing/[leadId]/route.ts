import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { SystemRole } from "@/lib/types";

const PRICING_ROLES: SystemRole[] = ["BOARD_OWNER", "COO"];

export async function GET(_req: Request, { params }: { params: Promise<{ leadId: string }> }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const role = session.user.systemRole as SystemRole;
  if (!PRICING_ROLES.includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { leadId } = await params;

  const scenarios = await prisma.pricingScenario.findMany({
    where: { leadId, isActive: true },
    include: {
      phases: {
        include: { lines: { orderBy: { roleLabel: "asc" } } },
        orderBy: { phase: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Strip hourlyRatePln — never expose to client
  const serialized = scenarios.map((s) => ({
    id: s.id, name: s.name, isActive: s.isActive,
    targetMarginPct: s.targetMarginPct, overheadPct: s.overheadPct,
    totalCostPln:  Number(s.totalCostPln),
    totalPricePln: Number(s.totalPricePln),
    notes: s.notes, leadId: s.leadId,
    createdAt: s.createdAt.toISOString(),
    phases: s.phases.map((ph) => ({
      id: ph.id, phase: ph.phase,
      phaseCostPln: Number(ph.phaseCostPln),
      lines: ph.lines.map((l) => ({
        id: l.id, userId: l.userId, roleLabel: l.roleLabel,
        hoursPlanned: l.hoursPlanned,
        lineCostPln:  Number(l.lineCostPln),
        // hourlyRatePln intentionally omitted
      })),
    })),
  }));

  return NextResponse.json(serialized);
}
